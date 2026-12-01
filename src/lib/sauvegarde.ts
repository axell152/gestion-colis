import { prisma } from './prisma'
import { gzipSync, gunzipSync } from 'zlib'
import { timingSafeEqual } from 'crypto'

/**
 * Sauvegarde / restauration complète de la base du site (colis, mouvements, références, inventaires,
 * historique des familles, personnes), dans un seul fichier compressé (.json.gz).
 *
 * - La restauration REMPLACE tout le contenu de la base, en une seule transaction :
 *   si quelque chose échoue en cours de route, rien n'est modifié.
 * - Le fichier contient le site d'origine : on refuse de restaurer une sauvegarde de Saint-Priest
 *   dans la base de Graveson (et inversement).
 */

export const FORMAT_SAUVEGARDE = 'gestion-colis-sauvegarde'
export const VERSION_SAUVEGARDE = 1

const TAILLE_LOT = 1000

export function siteCourant(): 'saint-priest' | 'graveson' {
  return process.env.SITE_INVENTAIRE === 'saint-priest' ? 'saint-priest' : 'graveson'
}

/**
 * Vérifie le code de sécurité saisi sur la page. L'app n'a pas de connexion par personne :
 * sans ce code, n'importe qui connaissant l'adresse pourrait télécharger ou effacer toute la base.
 * Variable Vercel : SAUVEGARDE_CODE (à défaut, SEED_SECRET).
 */
export function verifierCode(code: string | null | undefined): { ok: boolean; message?: string } {
  const attendu = process.env.SAUVEGARDE_CODE || process.env.SEED_SECRET
  if (!attendu) {
    return {
      ok: false,
      message:
        'Aucun code de sécurité n’est configuré sur ce site. Ajoute la variable SAUVEGARDE_CODE dans Vercel (Settings, Environment Variables), puis redéploie.',
    }
  }
  const a = Buffer.from(code ?? '')
  const b = Buffer.from(attendu)
  if (a.length !== b.length || !timingSafeEqual(a, b)) {
    return { ok: false, message: 'Code de sécurité incorrect.' }
  }
  return { ok: true }
}

// Champs de type date de chaque table (restaurés depuis le texte du fichier)
const DATES = {
  users: [] as string[],
  references: [] as string[],
  colis: ['createdAt', 'updatedAt'],
  mouvements: ['date'],
  inventaires: ['date'],
  lignes: ['dateComptage'],
  familles: ['date'],
}

type Cle = keyof typeof DATES
const CLES = Object.keys(DATES) as Cle[]

export async function creerSauvegarde() {
  const [users, references, colis, mouvements, inventaires, lignes, familles] = await prisma.$transaction([
    prisma.user.findMany(),
    prisma.referenceCatalogue.findMany(),
    prisma.colis.findMany(),
    prisma.mouvement.findMany(),
    prisma.inventaireTournant.findMany(),
    prisma.ligneInventaireTournant.findMany(),
    prisma.familleHistorique.findMany(),
  ])

  const donnees = { users, references, colis, mouvements, inventaires, lignes, familles }
  const comptes = Object.fromEntries(CLES.map((c) => [c, donnees[c].length]))

  const maintenant = new Date()
  const payload = {
    format: FORMAT_SAUVEGARDE,
    version: VERSION_SAUVEGARDE,
    site: siteCourant(),
    creeLe: maintenant.toISOString(),
    comptes,
    donnees,
  }

  const buffer = gzipSync(Buffer.from(JSON.stringify(payload), 'utf8'))
  const horodatage = maintenant.toISOString().slice(0, 16).replace('T', '_').replace(':', 'h')
  return { buffer, nomFichier: `sauvegarde-${siteCourant()}-${horodatage}.json.gz`, comptes }
}

type Resultat = { ok: boolean; message: string; comptes?: Record<string, number> }

function relireDates(lignes: Record<string, unknown>[], champs: string[]) {
  return lignes.map((l) => {
    const copie = { ...l }
    for (const c of champs) {
      const v = copie[c]
      if (v === null || v === undefined) continue
      const d = new Date(v as string)
      if (isNaN(d.getTime())) throw new Error(`Date invalide dans le fichier (${c} : ${String(v)})`)
      copie[c] = d
    }
    return copie
  })
}

export async function restaurerSauvegarde(fichier: Buffer): Promise<Resultat> {
  // 1) Lecture du fichier (compressé ou JSON brut)
  let payload: any
  try {
    const estGzip = fichier.length > 2 && fichier[0] === 0x1f && fichier[1] === 0x8b
    const texte = (estGzip ? gunzipSync(fichier) : fichier).toString('utf8')
    payload = JSON.parse(texte)
  } catch {
    return { ok: false, message: 'Fichier illisible : ce n’est pas une sauvegarde valide.' }
  }

  // 2) Contrôles avant de toucher à la base
  if (!payload || payload.format !== FORMAT_SAUVEGARDE || !payload.donnees) {
    return { ok: false, message: 'Ce fichier n’est pas une sauvegarde de Gestion Colis.' }
  }
  if (typeof payload.version !== 'number' || payload.version > VERSION_SAUVEGARDE) {
    return { ok: false, message: 'Cette sauvegarde provient d’une version plus récente de l’application.' }
  }
  if (payload.site !== siteCourant()) {
    return {
      ok: false,
      message: `Cette sauvegarde vient du site « ${payload.site} » et ce site est « ${siteCourant()} » : restauration refusée pour ne pas mélanger les données.`,
    }
  }
  for (const c of CLES) {
    if (!Array.isArray(payload.donnees[c])) {
      return { ok: false, message: `Sauvegarde incomplète : la table « ${c} » est absente.` }
    }
  }
  if (!payload.donnees.users.some((u: any) => u?.role === 'BUREAU' && u?.actif !== false)) {
    return {
      ok: false,
      message: 'Sauvegarde refusée : elle ne contient aucune personne BUREAU active, plus personne ne pourrait gérer l’application.',
    }
  }

  // 3) Remise des dates sous forme de vraies dates
  let d: Record<Cle, Record<string, unknown>[]>
  try {
    d = Object.fromEntries(CLES.map((c) => [c, relireDates(payload.donnees[c], DATES[c])])) as typeof d
  } catch (e) {
    return { ok: false, message: e instanceof Error ? e.message : 'Données illisibles.' }
  }

  // 4) Remplacement complet en une seule transaction (tout ou rien)
  const lots = <T,>(lignes: T[]) => {
    const r: T[][] = []
    for (let i = 0; i < lignes.length; i += TAILLE_LOT) r.push(lignes.slice(i, i + TAILLE_LOT))
    return r
  }

  try {
    await prisma.$transaction([
      // suppression : d'abord les tables qui dépendent des autres
      prisma.ligneInventaireTournant.deleteMany(),
      prisma.inventaireTournant.deleteMany(),
      prisma.familleHistorique.deleteMany(),
      prisma.mouvement.deleteMany(),
      prisma.colis.deleteMany(),
      prisma.referenceCatalogue.deleteMany(),
      prisma.user.deleteMany(),
      // recréation : d'abord les tables dont les autres dépendent
      ...lots(d.users).map((data) => prisma.user.createMany({ data: data as never })),
      ...lots(d.references).map((data) => prisma.referenceCatalogue.createMany({ data: data as never })),
      ...lots(d.colis).map((data) => prisma.colis.createMany({ data: data as never })),
      ...lots(d.mouvements).map((data) => prisma.mouvement.createMany({ data: data as never })),
      ...lots(d.inventaires).map((data) => prisma.inventaireTournant.createMany({ data: data as never })),
      ...lots(d.lignes).map((data) => prisma.ligneInventaireTournant.createMany({ data: data as never })),
      ...lots(d.familles).map((data) => prisma.familleHistorique.createMany({ data: data as never })),
    ])
  } catch {
    return {
      ok: false,
      message: 'La restauration a échoué : la base n’a pas été modifiée. Le fichier est peut-être endommagé ou incompatible.',
    }
  }

  const comptes = Object.fromEntries(CLES.map((c) => [c, d[c].length]))
  return { ok: true, message: 'Restauration terminée.', comptes }
}
