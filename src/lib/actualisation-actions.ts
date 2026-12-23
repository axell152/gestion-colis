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

    await prisma.$transaction([
      // La condition sur les quantités protège une saisie faite au même moment
      prisma.ligneInventaireTournant.deleteMany({
        where: { id: { in: plan.aRetirer }, quantiteComptee: null, quantiteDispo: null },
      }),
      ...plan.triees.flatMap(({ id, code, libelle, emplacement, service }, ordre) => {
        const data = { libelle, emplacement, service, ordre }
        if (!id) return [prisma.ligneInventaireTournant.create({ data: { ...data, code, inventaireId: inventaire.id } })]
        const a = anciennes.get(id)!
        const identique =
          a.libelle === libelle && a.emplacement === emplacement && a.service === service && a.ordre === ordre
        return identique ? [] : [prisma.ligneInventaireTournant.update({ where: { id }, data })]
      }),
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
