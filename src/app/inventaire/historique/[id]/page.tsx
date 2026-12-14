import Link from 'next/link'
import { Fragment } from 'react'
import { notFound } from 'next/navigation'
import { prisma } from '@/lib/prisma'
import { libelleDepot } from '@/lib/site'
import BoutonImprimer from '../../BoutonImprimer'
import { EnTeteFeuille, StyleImpression } from '../../FeuilleInventaire'

export const dynamic = 'force-dynamic'

export async function generateMetadata() {
  return { title: `Historique inventaire - ${libelleDepot()}` }
}

export default async function HistoriqueInventaireDetailPage({
  params,
}: {
  params: { id: string }
}) {
  const inventaire = await prisma.inventaireTournant.findUnique({
    where: { id: params.id },
    include: { lignes: { orderBy: { id: 'asc' } } },
  })

  if (!inventaire) {
    notFound()
  }

  const depot = libelleDepot()
  const titreInventaire = inventaire.type === 'FIN_ANNEE' ? "Inventaire de fin d'année" : 'Inventaire tournant'
  const retourHref = inventaire.type === 'FIN_ANNEE' ? '/inventaire-fin-annee' : '/inventaire'

  return (
    <main className="max-w-6xl mx-auto px-4 py-6 space-y-6">
      <StyleImpression orientation="landscape" />

      <Link href={retourHref} className="text-sm text-[#005B9E] underline print:hidden">
        ← Retour à l'inventaire
      </Link>

      <div className="flex flex-wrap items-start justify-between gap-3 print:hidden">
        <div>
          <h1 className="text-xl font-bold text-[#1A1A1A]">
            {titreInventaire} du {inventaire.date.toLocaleDateString('fr-FR')}
          </h1>
          <p className="text-sm text-[#ADA695]">{depot}</p>
        </div>
        <BoutonImprimer mode="regule" titre={`${titreInventaire} - ${depot} - ${inventaire.date.toISOString().slice(0, 10)}`}>
          🖨️ Imprimer les résultats
        </BoutonImprimer>
      </div>

      <EnTeteFeuille
        depot={depot}
        date={inventaire.date}
        compteParNom={inventaire.compteParNom}
        nbReferences={inventaire.lignes.length}
        titre={titreInventaire}
      />

      <div className="overflow-x-auto rounded-xl border border-[#EAE4D9] print:overflow-visible print:rounded-none print:border-0">
        <table className="w-full print:border-collapse print:border print:border-black">
          <thead className="bg-[#F5F1EA] text-left text-xs uppercase text-[#ADA695] print:bg-gray-200 print:text-black">
            <tr>
              <th className="px-3 py-2 print:border print:border-black">Code</th>
              <th className="px-3 py-2 print:border print:border-black">Libellé</th>
              <th className="px-3 py-2 print:border print:border-black">Emplacement</th>
              <th className="px-3 py-2 print:border print:border-black">Service</th>
              <th className="px-2 py-2 print:border print:border-black">Q. comptée</th>
              <th className="px-2 py-2 print:border print:border-black">Q. dispo</th>
              <th className="px-3 py-2 text-center print:border print:border-black">Écart</th>
              <th className="px-3 py-2 print:border print:border-black">Compté par</th>
              <th className="px-3 py-2 print:border print:border-black">Date</th>
            </tr>
          </thead>
          <tbody>
            {inventaire.lignes.map((ligne, index) => {
              const zone = (ligne.emplacement ?? 'Sans zone').trim().split(/\s+/)[0]
              const zonePrecedente = index > 0
                ? (inventaire.lignes[index - 1].emplacement ?? 'Sans zone').trim().split(/\s+/)[0]
                : null
              const difference =
                ligne.quantiteComptee !== null && ligne.quantiteDispo !== null
                  ? ligne.quantiteComptee - ligne.quantiteDispo
                  : null

              const differenceClass =
                difference === null
                  ? 'text-[#ADA695]'
                  : difference < 0
                    ? 'text-[#C00000] font-bold'
                    : difference > 0
                      ? 'text-[#0046C8] font-bold'
                      : 'text-[#1A1A1A] font-semibold'

              return (
                <Fragment key={ligne.id}>
                  {inventaire.type === 'FIN_ANNEE' && zone !== zonePrecedente && (
                    <tr className="bg-[#EAF1F6] print:bg-gray-200">
                      <td colSpan={9} className="px-3 py-2 text-sm font-bold text-[#153B59] print:border print:border-black print:text-black">
                        ZONE {zone}
                      </td>
                    </tr>
                  )}
                <tr className="border-b border-[#F5F1EA] print:break-inside-avoid">
                  <td className="px-3 py-2 text-sm font-medium whitespace-nowrap print:border print:border-gray-500 print:text-black">{ligne.code}</td>
                  <td className="px-3 py-2 text-sm whitespace-nowrap print:border print:border-gray-500 print:text-black">{ligne.libelle}</td>
                  <td className="px-3 py-2 text-sm text-[#ADA695] whitespace-nowrap print:border print:border-gray-500 print:text-black">{ligne.emplacement}</td>
                  <td className="px-3 py-2 text-sm text-[#ADA695] whitespace-nowrap print:border print:border-gray-500 print:text-black">{ligne.service}</td>
                  <td className="px-2 py-2 text-sm text-center print:border print:border-gray-500 print:text-black">{ligne.quantiteComptee ?? '—'}</td>
                  <td className="px-2 py-2 text-sm text-center print:border print:border-gray-500 print:text-black">{ligne.quantiteDispo ?? '—'}</td>
                  <td className={`px-3 py-2 text-sm text-center ${differenceClass}`}>
                    {difference !== null ? difference : '—'}
                  </td>
                  <td className="px-3 py-2 text-sm text-[#ADA695] whitespace-nowrap print:border print:border-gray-500 print:text-black">
                    {ligne.compteParNom ?? '—'}
                  </td>
                  <td className="px-3 py-2 text-sm text-[#ADA695] whitespace-nowrap print:border print:border-gray-500 print:text-black">
                    {ligne.dateComptage ? new Date(ligne.dateComptage).toLocaleString('fr-FR') : '—'}
                  </td>
                </tr>
                </Fragment>
              )
            })}
          </tbody>
        </table>
      </div>

    </main>
  )
}
