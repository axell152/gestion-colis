'use server'

import { revalidatePath } from 'next/cache'
import { prisma } from './prisma'
import { planifierActualisation } from './actualisation-inventaire'

export async function actualiserInventaireFinAnnee() {
  try {
    const inventaire = await prisma.inventaireTournant.findFirst({
      where: { type: 'FIN_ANNEE' },
      orderBy: { date: 'desc' },
      include: { lignes: true },
    })
    if (!inventaire) return { ok: false, message: 'Aucun inventaire de fin d’année en cours.' }

    const references = await prisma.referenceCatalogue.findMany()
    const plan = planifierActualisation(inventaire.lignes, references)
    const anciennes = new Map(inventaire.lignes.map((l) => [l.id, l]))

    const lignes = plan.triees.map((l, ordre) => ({ ...l, ordre }))
    const nouvelles = lignes.flatMap(({ id, code, libelle, emplacement, service, ordre }) =>
      id ? [] : [{ code, libelle, emplacement, service, ordre, inventaireId: inventaire.id }]
    )
    const modifiees = JSON.stringify(
      lignes.filter((l) => {
        const a = l.id ? anciennes.get(l.id) : undefined
        return a && (['libelle', 'emplacement', 'service', 'ordre'] as const).some((c) => a[c] !== l[c])
      })
    )

    // Écritures groupées : les quantités ne figurent dans aucune de ces mises à jour
    await prisma.$transaction([
      // La condition sur les quantités protège une saisie faite au même moment
      prisma.ligneInventaireTournant.deleteMany({
        where: { id: { in: plan.aRetirer }, quantiteComptee: null, quantiteDispo: null },
      }),
      prisma.ligneInventaireTournant.createMany({ data: nouvelles }),
      prisma.$executeRaw`
        UPDATE "LigneInventaireTournant" l
        SET libelle = v.libelle, emplacement = v.emplacement, service = v.service, ordre = v.ordre
        FROM jsonb_to_recordset(${modifiees}::jsonb)
          AS v(id text, libelle text, emplacement text, service text, ordre int)
        WHERE l.id = v.id`,
    ])

    revalidatePath('/inventaire-fin-annee')
    return {
      ok: true,
      message: `Inventaire actualisé : ${plan.nbAjouts} ajout(s), ${plan.deplacees} changement(s) d’emplacement, ${plan.aRetirer.length} retrait(s). Les quantités saisies sont conservées.`,
    }
  } catch {
    return { ok: false, message: 'Erreur technique : l’inventaire n’a pas été modifié.' }
  }
}
