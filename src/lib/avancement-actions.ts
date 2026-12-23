'use server'

import { prisma } from './prisma'

/** Avancement de l'inventaire de fin d'année : une ligne est comptée dès que sa quantité comptée est saisie. */
export async function lireAvancement() {
  const inventaire = await prisma.inventaireTournant.findFirst({
    where: { type: 'FIN_ANNEE' },
    orderBy: { date: 'desc' },
    include: { lignes: { select: { emplacement: true, quantiteComptee: true } } },
  })
  const zones = new Map<string, { zone: string; total: number; faites: number }>()
  for (const ligne of inventaire?.lignes ?? []) {
    const zone = (ligne.emplacement ?? 'Sans zone').trim().split(/\s+/)[0]
    const z = zones.get(zone) ?? { zone, total: 0, faites: 0 }
    z.total++
    if (ligne.quantiteComptee !== null) z.faites++
    zones.set(zone, z)
  }
  return Array.from(zones.values()).sort((a, b) => a.zone.localeCompare(b.zone, 'fr', { numeric: true }))
}
