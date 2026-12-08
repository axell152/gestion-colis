'use server'

import { prisma } from './prisma'
import { normaliserTexte } from './normalisation'
import { revalidatePath } from 'next/cache'

const SERVICES_VALIDES = ['CLO', 'NEG', 'PLA']

export type ReferenceCatalogueInfo = {
  code: string
  libelle: string
  emplacement: string | null
  service: string | null
  famille: string | null // famille choisie à la main ; null = famille automatique
}

type Resultat = { ok: boolean; message: string }

function nettoyerEmplacement(valeur: string) {
  return valeur.trim().toUpperCase().replace(/\s+/g, ' ')
}

/**
 * Nom de famille saisi à la main : majuscules, espaces remplacés par « - », lettres/chiffres/. _ - seulement.
 * Vide = pas de famille choisie (famille automatique).
 */
function normaliserFamille(valeur: string): { ok: true; valeur: string | null } | { ok: false; message: string } {
  const v = valeur.trim().toUpperCase().replace(/\s+/g, '-')
  if (!v) return { ok: true, valeur: null }
  if (v.length > 40) return { ok: false, message: 'Nom de famille trop long (40 caractères maximum).' }
  if (!/^[A-Z0-9._-]+$/.test(v)) {
    return { ok: false, message: 'Nom de famille invalide : lettres, chiffres, point, tiret et underscore uniquement.' }
  }
  return { ok: true, valeur: v }
}

/**
 * Ajoute une nouvelle référence au catalogue.
 * - Le catalogue sert à l'entrée des colis (désignation) ET à l'inventaire tournant.
 * - L'emplacement et le service sont facultatifs : sans emplacement, la référence existe pour
 *   les colis mais n'est pas tirée dans l'inventaire tournant.
 * Renvoie un message plutôt que de lever une erreur (les messages d'erreur sont masqués en production).
 */
export async function ajouterReference(input: {
  code: string
  libelle: string
  emplacement: string
  service: string
  famille?: string
}): Promise<Resultat> {
  const code = normaliserTexte(input.code)
  const libelle = input.libelle.trim()
  const emplacement = nettoyerEmplacement(input.emplacement)
  const service = input.service.trim().toUpperCase()

  if (!code) return { ok: false, message: 'Merci de saisir un code.' }
  if (/\s/.test(code)) return { ok: false, message: 'Le code ne doit pas contenir d’espace.' }
  if (!libelle) return { ok: false, message: 'Merci de saisir un libellé.' }
  if (emplacement && !SERVICES_VALIDES.includes(service)) {
    return { ok: false, message: 'Avec un emplacement, merci de choisir un service (CLO, NEG ou PLA).' }
  }
  const famille = normaliserFamille(input.famille ?? '')
  if (!famille.ok) return { ok: false, message: famille.message }

  try {
    const existante = await prisma.referenceCatalogue.findFirst({
      where: { code: { equals: code, mode: 'insensitive' } },
    })
    if (existante) {
      return {
        ok: false,
        message: `“${existante.code}” existe déjà dans le catalogue. Cherche-la dans la liste ci-dessous pour la modifier.`,
      }
    }

    await prisma.referenceCatalogue.create({
      data: {
        code,
        libelle,
        emplacement: emplacement || null,
        service: emplacement ? service : null,
        famille: famille.valeur,
      },
    })
    revalidatePath('/inventaire')
    revalidatePath('/articles')
    return {
      ok: true,
      message: emplacement
        ? `“${code}” ajoutée. Elle pourra être entrée en colis et sera proposée dans les prochains inventaires.`
        : `“${code}” ajoutée. Elle pourra être entrée en colis (hors inventaire tournant, faute d’emplacement).`,
    }
  } catch {
    return { ok: false, message: 'Erreur technique lors de l’ajout de la référence.' }
  }
}

/** Recherche par code ou libellé (20 résultats max). */
export async function rechercherReferences(terme: string): Promise<ReferenceCatalogueInfo[]> {
  const t = terme.trim()
  if (t.length < 2) return []

  const lignes = await prisma.referenceCatalogue.findMany({
    where: {
      OR: [
        { code: { contains: t, mode: 'insensitive' } },
        { libelle: { contains: t, mode: 'insensitive' } },
      ],
    },
    orderBy: { code: 'asc' },
    take: 20,
  })

  return lignes.map((l) => ({
    code: l.code,
    libelle: l.libelle,
    emplacement: l.emplacement,
    service: l.service,
    famille: l.famille,
  }))
}

/**
 * Modifie le libellé, l'emplacement et/ou le service d'une référence existante.
 * Le code lui-même ne se modifie pas (il est lié aux colis et à l'historique).
 * - Emplacement vidé = la référence sort de l'inventaire tournant (elle reste utilisable pour les colis).
 * - majColis : répercute le nouveau libellé sur la désignation des colis EN STOCK de cette référence
 *   (la désignation est copiée dans chaque colis à son entrée, donc elle ne suit pas toute seule).
 */
export async function modifierReference(input: {
  code: string
  libelle: string
  emplacement: string
  service: string
  majColis: boolean
  /** Absent = famille inchangée ; vide = retour à la famille automatique. */
  famille?: string
}): Promise<Resultat> {
  const libelle = input.libelle.trim()
  const emplacement = nettoyerEmplacement(input.emplacement)
  const service = input.service.trim().toUpperCase()

  if (!libelle) return { ok: false, message: 'Le libellé ne peut pas être vide.' }
  if (emplacement && !SERVICES_VALIDES.includes(service)) {
    return { ok: false, message: 'Avec un emplacement, merci de choisir un service (CLO, NEG ou PLA).' }
  }
  const famille = input.famille === undefined ? null : normaliserFamille(input.famille)
  if (famille && !famille.ok) return { ok: false, message: famille.message }

  try {
    const avant = await prisma.referenceCatalogue.findUnique({ where: { code: input.code } })
    if (!avant) return { ok: false, message: `Référence “${input.code}” introuvable.` }
    const ancienLibelle = avant.libelle

    await prisma.referenceCatalogue.update({
      where: { code: input.code },
      data: {
        libelle,
        emplacement: emplacement || null,
        service: emplacement ? service : null,
        ...(famille && famille.ok ? { famille: famille.valeur } : {}),
      },
    })

    let nbColis = 0
    if (input.majColis && libelle !== ancienLibelle) {
      const r = await prisma.colis.updateMany({
        where: { reference: input.code, statut: 'EN_STOCK' },
        data: { designation: libelle },
      })
      nbColis = r.count
    }

    revalidatePath('/inventaire')
    revalidatePath('/articles')
    return {
      ok: true,
      message:
        nbColis > 0
          ? `Enregistré. Désignation mise à jour sur ${nbColis} colis en stock.`
          : 'Enregistré.',
    }
  } catch {
    return { ok: false, message: 'Erreur technique lors de la modification.' }
  }
}

/**
 * Supprime une référence du catalogue (article arrêté, par exemple).
 * - Refusée tant que des colis de cette référence sont encore EN STOCK : sans elle, plus personne
 *   ne pourrait entrer, corriger ou retrouver proprement ces colis.
 * - Ne touche ni aux colis déjà sortis, ni à l'historique, ni aux inventaires passés : le code et
 *   la désignation y sont recopiés en texte, ils n'ont aucun lien technique avec le catalogue.
 */
export async function supprimerReference(code: string): Promise<Resultat> {
  try {
    const reference = await prisma.referenceCatalogue.findUnique({ where: { code } })
    if (!reference) {
      return { ok: false, message: `Référence “${code}” introuvable (déjà supprimée ?).` }
    }

    const nbEnStock = await prisma.colis.count({
      where: { reference: reference.code, statut: 'EN_STOCK' },
    })
    if (nbEnStock > 0) {
      return {
        ok: false,
        message: `Impossible : ${nbEnStock} colis de “${reference.code}” sont encore en stock. Sors-les du stock d’abord. Pour ne l’exclure que de l’inventaire tournant, vide simplement son emplacement.`,
      }
    }

    await prisma.referenceCatalogue.delete({ where: { code: reference.code } })
    revalidatePath('/inventaire')
    revalidatePath('/articles')
    return { ok: true, message: `“${reference.code}” a été supprimée du catalogue.` }
  } catch {
    return { ok: false, message: 'Erreur technique lors de la suppression de la référence.' }
  }
}

const MAX_ARTICLES_PAR_REGROUPEMENT = 500

/**
 * Réunit les articles choisis dans une même famille d'inventaire.
 * - Les articles d'une même famille sont comptés ensemble, dans le même inventaire.
 * - Écrire le nom d'une famille automatique existante (ex : EPPACOB) y rattache les articles.
 * - L'historique des comptages déjà faits est conservé (voir le tirage d'inventaire).
 */
export async function definirFamille(input: { codes: string[]; famille: string }): Promise<Resultat> {
  const famille = normaliserFamille(input.famille)
  if (!famille.ok) return { ok: false, message: famille.message }
  if (!famille.valeur) {
    return { ok: false, message: 'Merci de saisir un nom de famille (ou utilise « Remettre en automatique »).' }
  }

  const codes = Array.from(new Set(input.codes))
  if (codes.length === 0) return { ok: false, message: 'Aucun article sélectionné.' }
  if (codes.length > MAX_ARTICLES_PAR_REGROUPEMENT) {
    return { ok: false, message: `Maximum ${MAX_ARTICLES_PAR_REGROUPEMENT} articles à la fois.` }
  }

  try {
    const r = await prisma.referenceCatalogue.updateMany({
      where: { code: { in: codes } },
      data: { famille: famille.valeur },
    })
    revalidatePath('/inventaire')
    revalidatePath('/articles')
    return {
      ok: true,
      message:
        r.count === 1
          ? `1 article rattaché à la famille ${famille.valeur}.`
          : `${r.count} articles réunis dans la famille ${famille.valeur}.`,
    }
  } catch {
    return { ok: false, message: 'Erreur technique lors du regroupement.' }
  }
}

/** Remet les articles choisis en famille automatique (déduite de leur code). */
export async function retirerFamille(codes: string[]): Promise<Resultat> {
  const liste = Array.from(new Set(codes))
  if (liste.length === 0) return { ok: false, message: 'Aucun article sélectionné.' }
  if (liste.length > MAX_ARTICLES_PAR_REGROUPEMENT) {
    return { ok: false, message: `Maximum ${MAX_ARTICLES_PAR_REGROUPEMENT} articles à la fois.` }
  }

  try {
    const r = await prisma.referenceCatalogue.updateMany({
      where: { code: { in: liste } },
      data: { famille: null },
    })
    revalidatePath('/inventaire')
    revalidatePath('/articles')
    return {
      ok: true,
      message:
        r.count === 1
          ? '1 article remis en famille automatique.'
          : `${r.count} articles remis en famille automatique.`,
    }
  } catch {
    return { ok: false, message: 'Erreur technique lors de la mise à jour.' }
  }
}
