import { prisma } from '@/lib/prisma'
import FormulaireArticle from './FormulaireArticle'
import GestionArticles from './GestionArticles'
import ImportExcel from './ImportExcel'

export const dynamic = 'force-dynamic'
export const maxDuration = 60 // import Excel d'un gros catalogue

export default async function ArticlesPage() {
  const references = await prisma.referenceCatalogue.findMany({
    orderBy: { code: 'asc' },
  })

  return (
    <main className="p-4 max-w-3xl mx-auto">
      <h1 className="text-xl font-semibold text-[#1A1A1A]">Articles</h1>
      <p className="text-sm text-[#ADA695] mt-1">
        Les articles servent à l&apos;entrée des colis (désignation) et, si un emplacement est renseigné, à
        l&apos;inventaire tournant. Les articles d&apos;une même famille sont comptés ensemble.
      </p>

      <details className="mt-4 rounded-xl border border-[#EAE4D9] bg-white p-4">
        <summary className="cursor-pointer text-base font-semibold text-[#005B9E]">+ Ajouter un article</summary>
        <FormulaireArticle />
      </details>

      <details className="mt-3 rounded-xl border border-[#EAE4D9] bg-white p-4">
        <summary className="cursor-pointer text-base font-semibold text-[#005B9E]">Mettre à jour avec un Excel ou un CSV</summary>
        <ImportExcel articles={references} />
      </details>

      <GestionArticles
        references={references.map((r) => ({
          code: r.code,
          libelle: r.libelle,
          emplacement: r.emplacement,
          service: r.service,
          famille: r.famille,
        }))}
      />
    </main>
  )
}
