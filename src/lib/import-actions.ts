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
      // Écritures groupées (quelques requêtes, et non une par article), en une seule transaction
      const modifies = JSON.stringify(plan.modifications.map((m) => m.apres))
      const nouveauxLibelles = JSON.stringify(renommes.map((m) => m.apres))
      await prisma.$transaction([
        prisma.referenceCatalogue.createMany({ data: plan.creations }),
        prisma.$executeRaw`
          UPDATE "ReferenceCatalogue" r
          SET libelle = v.libelle, emplacement = v.emplacement, service = v.service, famille = v.famille
          FROM jsonb_to_recordset(${modifies}::jsonb)
            AS v(code text, libelle text, emplacement text, service text, famille text)
          WHERE r.code = v.code`,
        prisma.$executeRaw`
          UPDATE "Colis" c
          SET designation = v.libelle, "updatedAt" = (now() AT TIME ZONE 'UTC')
          FROM jsonb_to_recordset(${nouveauxLibelles}::jsonb) AS v(code text, libelle text)
          WHERE c.reference = v.code AND c.statut = 'EN_STOCK'`,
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
