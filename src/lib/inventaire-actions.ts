'use server'

import { prisma } from './prisma'
import { choisirFamilles } from './tirage-inventaire'
import { revalidatePath } from 'next/cache'

const NB_LIGNES_MAX = 10
const MOIS_ANTI_REPETITION = 6

// Les lignes sont renvoyées selon leur ordre explicite, puis par identifiant pour les anciens enregistrements.
// Sans tri explicite, PostgreSQL les renvoie dans l'ordre physique, qui change dès qu'une ligne est
// modifiée : les lignes sautaient de place après chaque saisie de quantité.
const LIGNES_ORDONNEES = { lignes: { orderBy: [{ ordre: 'asc' as const }, { id: 'asc' as const }] } }

/**
 * Génère l'inventaire tournant. Port de la macro VBA `GenererInventaire`, avec une différence :
 * la règle des 6 mois est une PRÉFÉRENCE et non plus un blocage.
 *
 * - familles jamais comptées en priorité, puis celles comptées il y a plus de 6 mois
 * - si ça ne suffit pas, on complète avec les familles les plus anciennement comptées
 * => l'inventaire proposé n'est jamais vide, et toutes les références tournent.
 */
export async function genererInventaire() {
  const references = await prisma.referenceCatalogue.findMany({
    where: { emplacement: { not: null } },
  })

  if (references.length === 0) {
    throw new Error(
      "Aucune référence avec emplacement en base. As-tu bien importé le catalogue de l'inventaire tournant ?"
    )
  }

  // Date du dernier passage de chaque famille
  const passages = await prisma.familleHistorique.groupBy({
    by: ['famille'],
    _max: { date: true },
  })
  const dernierPassage = new Map<string, Date>()
  for (const p of passages) {
    if (p._max.date) dernierPassage.set(p.famille, p._max.date)
  }

  const { lignes, familles, nbRepeteesAvantDelai } = choisirFamilles(
    references,
    dernierPassage,
    { nbLignesMax: NB_LIGNES_MAX, moisAntiRepetition: MOIS_ANTI_REPETITION }
  )

  // Inventaire + historique enregistrés ensemble (tout ou rien)
  const [inventaire] = await prisma.$transaction([
    prisma.inventaireTournant.create({
      data: {
        type: 'TOURNANT',
        lignes: {
          create: lignes.map((l) => ({
            code: l.code,
            libelle: l.libelle,
            emplacement: l.emplacement,
            service: l.service,
          })),
        },
      },
      include: LIGNES_ORDONNEES,
    }),
    prisma.familleHistorique.createMany({
      data: familles.map((famille) => ({ famille })),
    }),
  ])

  revalidatePath('/inventaire')
  return { inventaire, nbRepeteesAvantDelai }
}


/**
 * Génère l'inventaire exhaustif de fin d'année.
 * Toutes les références ayant un emplacement sont incluses, sans tirage aléatoire.
 * Tri : zone (premier bloc de l'emplacement), emplacement complet, puis code.
 * Le tri numérique permet par exemple C10, C20, C100 dans l'ordre naturel.
 */
export async function genererInventaireFinAnnee() {
  const references = await prisma.referenceCatalogue.findMany({
    where: { emplacement: { not: null } },
  })

  if (references.length === 0) {
    throw new Error(
      "Aucune référence avec emplacement en base. Vérifie que le catalogue d'inventaire est importé."
    )
  }

  const comparerNaturel = (a: string, b: string) =>
    a.localeCompare(b, 'fr', { numeric: true, sensitivity: 'base' })

  references.sort((a, b) => {
    const emplacementA = (a.emplacement ?? '').trim()
    const emplacementB = (b.emplacement ?? '').trim()
    const zoneA = emplacementA.split(/\s+/)[0] ?? ''
    const zoneB = emplacementB.split(/\s+/)[0] ?? ''

    return (
      comparerNaturel(zoneA, zoneB) ||
      comparerNaturel(emplacementA, emplacementB) ||
      comparerNaturel(a.code, b.code)
    )
  })

  const inventaire = await prisma.inventaireTournant.create({
    data: {
      type: 'FIN_ANNEE',
      lignes: {
        create: references.map((reference, index) => ({
          ordre: index,
          code: reference.code,
          libelle: reference.libelle,
          emplacement: reference.emplacement,
          service: reference.service,
        })),
      },
    },
    include: LIGNES_ORDONNEES,
  })

  revalidatePath('/inventaire-fin-annee')
  return inventaire
}

export async function dernierInventaireFinAnnee() {
  return prisma.inventaireTournant.findFirst({
    where: { type: 'FIN_ANNEE' },
    orderBy: { date: 'desc' },
    include: LIGNES_ORDONNEES,
  })
}

export async function historiqueInventairesFinAnnee() {
  return prisma.inventaireTournant.findMany({
    where: { type: 'FIN_ANNEE' },
    orderBy: { date: 'desc' },
    include: LIGNES_ORDONNEES,
  })
}

export async function ajouterLigneManuelleFinAnnee(codeSaisi: string) {
  const code = codeSaisi.trim().toUpperCase()
  if (!code) throw new Error('Merci de saisir un code.')

  const reference = await prisma.referenceCatalogue.findUnique({ where: { code } })
  if (!reference) throw new Error(`Référence "${code}" introuvable dans le catalogue.`)

  let inventaire = await prisma.inventaireTournant.findFirst({
    where: { type: 'FIN_ANNEE' },
    orderBy: { date: 'desc' },
    include: LIGNES_ORDONNEES,
  })

  if (!inventaire) {
    inventaire = await prisma.inventaireTournant.create({
      data: { type: 'FIN_ANNEE' },
      include: LIGNES_ORDONNEES,
    })
  }

  if (inventaire.lignes.some((ligne) => ligne.code === code)) {
    throw new Error(`"${code}" est déjà dans l'inventaire de fin d'année.`)
  }

  const comparerNaturel = (a: string, b: string) =>
    a.localeCompare(b, 'fr', { numeric: true, sensitivity: 'base' })
  const emplacementSaisi = (reference.emplacement ?? 'ZZZ').trim()
  const zoneSaisie = emplacementSaisi.split(/\s+/)[0] ?? 'ZZZ'
  const position = inventaire.lignes.findIndex((ligne) => {
    const emplacementLigne = (ligne.emplacement ?? 'ZZZ').trim()
    const zoneLigne = emplacementLigne.split(/\s+/)[0] ?? 'ZZZ'
    return (
      comparerNaturel(zoneSaisie, zoneLigne) < 0 ||
      (comparerNaturel(zoneSaisie, zoneLigne) === 0 &&
        (comparerNaturel(emplacementSaisi, emplacementLigne) < 0 ||
          (comparerNaturel(emplacementSaisi, emplacementLigne) === 0 &&
            comparerNaturel(reference.code, ligne.code) < 0)))
    )
  })
  const ordreInsertion = position === -1 ? inventaire.lignes.length : position

  await prisma.$transaction([
    prisma.ligneInventaireTournant.updateMany({
      where: { inventaireId: inventaire.id, ordre: { gte: ordreInsertion } },
      data: { ordre: { increment: 1 } },
    }),
    prisma.ligneInventaireTournant.create({
      data: {
        inventaireId: inventaire.id,
        ordre: ordreInsertion,
        code: reference.code,
        libelle: reference.libelle,
        emplacement: reference.emplacement,
        service: reference.service,
      },
    }),
  ])

  revalidatePath('/inventaire-fin-annee')
}

export async function dernierInventaire() {
  return prisma.inventaireTournant.findFirst({
    where: { type: 'TOURNANT' },
    orderBy: { date: 'desc' },
    include: LIGNES_ORDONNEES,
  })
}

export async function historiqueInventaires() {
  return prisma.inventaireTournant.findMany({
    where: { type: 'TOURNANT' },
    orderBy: { date: 'desc' },
    include: LIGNES_ORDONNEES,
  })
}

export async function ajouterLigneManuelle(codeSaisi: string) {
  const code = codeSaisi.trim().toUpperCase()

  if (!code) {
    throw new Error('Merci de saisir un code.')
  }

  const reference = await prisma.referenceCatalogue.findUnique({ where: { code } })

  if (!reference) {
    throw new Error(`Référence "${code}" introuvable dans le catalogue.`)
  }

  // Réutilise l'inventaire en cours s'il y en a un, sinon en crée un nouveau
  // (permet de démarrer un inventaire 100% manuel, sans tirage aléatoire).
  let inventaire = await prisma.inventaireTournant.findFirst({
    where: { type: 'TOURNANT' },
    orderBy: { date: 'desc' },
    include: LIGNES_ORDONNEES,
  })

  if (!inventaire) {
    inventaire = await prisma.inventaireTournant.create({
      data: { type: 'TOURNANT' },
      include: LIGNES_ORDONNEES,
    })
  }

  const dejaPresente = inventaire.lignes.some((l) => l.code === code)
  if (dejaPresente) {
    throw new Error(`"${code}" est déjà dans l'inventaire en cours.`)
  }

  await prisma.ligneInventaireTournant.create({
    data: {
      inventaireId: inventaire.id,
      code: reference.code,
      libelle: reference.libelle,
      emplacement: reference.emplacement,
      service: reference.service,
    },
  })

  revalidatePath('/inventaire')
  revalidatePath('/inventaire-fin-annee')
}

export async function nouvelInventaireManuel() {
  const inventaire = await prisma.inventaireTournant.create({ data: { type: 'TOURNANT' } })
  revalidatePath('/inventaire')
  return inventaire
}

export async function listerUtilisateurs() {
  return prisma.user.findMany({ where: { actif: true }, orderBy: { name: 'asc' } })
}

export async function definirCompteur(inventaireId: string, nom: string) {
  await prisma.inventaireTournant.update({
    where: { id: inventaireId },
    data: { compteParNom: nom === '' ? null : nom },
  })
  revalidatePath('/inventaire')
  revalidatePath('/inventaire-fin-annee')
}

export async function enregistrerComptage(input: {
  ligneId: string
  quantiteComptee: number | null
  quantiteDispo: number | null
}) {
  await prisma.ligneInventaireTournant.update({
    where: { id: input.ligneId },
    data: {
      quantiteComptee: input.quantiteComptee,
      quantiteDispo: input.quantiteDispo,
      dateComptage: input.quantiteComptee !== null ? new Date() : null,
    },
  })
  revalidatePath('/inventaire')
  revalidatePath('/inventaire-fin-annee')
}

export async function rechercherLignesParCode(codeSaisi: string) {
  const code = codeSaisi.trim().toUpperCase()

  if (!code) return []

  return prisma.ligneInventaireTournant.findMany({
    where: { code: { contains: code, mode: 'insensitive' } },
    include: { inventaire: true },
    orderBy: { inventaire: { date: 'desc' } },
  })
}

export async function supprimerLigne(ligneId: string) {
  await prisma.ligneInventaireTournant.delete({ where: { id: ligneId } })
  revalidatePath('/inventaire')
  revalidatePath('/inventaire-fin-annee')
}
