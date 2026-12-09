import { prisma } from './prisma'

/**
 * Colis en surstock d'une référence : les colis EN STOCK qui portent ce code.
 * Utilisé sur l'inventaire tournant pour prévenir, à côté de la ligne, qu'il existe des colis
 * de cette référence en plus de l'emplacement habituel.
 */
export type Surstock = {
  nb: number
  colis: { numeroColis: string; emplacement: string }[]
}

export async function surstockParCode(codes: string[]): Promise<Record<string, Surstock>> {
  const uniques = Array.from(new Set(codes))
  if (uniques.length === 0) return {}

  const colis = await prisma.colis.findMany({
    where: { reference: { in: uniques }, statut: 'EN_STOCK' },
    select: { reference: true, numeroColis: true, emplacement: true },
    orderBy: { numeroColis: 'asc' },
  })

  const resultat: Record<string, Surstock> = {}
  for (const c of colis) {
    const entree = resultat[c.reference] ?? (resultat[c.reference] = { nb: 0, colis: [] })
    entree.nb += 1
    entree.colis.push({ numeroColis: c.numeroColis, emplacement: c.emplacement })
  }
  return resultat
}
