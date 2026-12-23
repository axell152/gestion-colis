'use server'

import { revalidatePath } from 'next/cache'
import { prisma } from './prisma'
import { planifierImport, type LigneImport } from './import-articles'

/** appliquer = false : aperçu seulement, rien n'est écrit. Les articles absents du fichier ne sont pas touchés. */
export async function importerArticles(lignes: LigneImport[], appliquer: boolean, majColis: boolean) {
  try {
    const existants = await prisma.referenceCatalogue.findMany()
    const plan = planifierImport(existants, lignes)

    if (appliquer) {
      const renommes = majColis ? plan.modifications.filter((m) => m.avant.libelle !== m.apres.libelle) : []
      // Une seule transaction : en cas d'échec, rien n'est modifié
      await prisma.$transaction([
        prisma.referenceCatalogue.createMany({ data: plan.creations }),
        ...plan.modifications.map(({ apres: { code, ...data } }) =>
          prisma.referenceCatalogue.update({ where: { code }, data })
        ),
        ...renommes.map(({ apres }) =>
          prisma.colis.updateMany({
            where: { reference: apres.code, statut: 'EN_STOCK' },
            data: { designation: apres.libelle },
          })
        ),
      ])
      revalidatePath('/articles')
      revalidatePath('/inventaire')
    }

    return {
      ok: true as const,
      nbCreations: plan.creations.length,
      nbModifications: plan.modifications.length,
      inchanges: plan.inchanges,
      erreurs: plan.erreurs,
    }
  } catch {
    return { ok: false as const, message: 'Erreur technique : aucun article n’a été modifié.' }
  }
}
