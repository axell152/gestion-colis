import LigneComptage from './LigneComptage'
import type { Surstock } from '@/lib/surstock'

type LigneInv = {
  id: string
  code: string
  libelle: string
  emplacement: string | null
  service: string | null
  quantiteComptee: number | null
  quantiteDispo: number | null
  dateComptage: Date | null
}

/**
 * En-tête de la feuille imprimée : visible uniquement à l'impression.
 * Sert aussi pour l'impression d'un ancien inventaire.
 */
export function EnTeteFeuille({
  depot,
  date,
  compteParNom,
  nbReferences,
}: {
  depot: string
  date: Date
  compteParNom: string | null
  nbReferences: number
}) {
  return (
    <div className="hidden print:block mb-3">
      <div className="flex items-end justify-between border-b-2 border-black pb-3">
        <div>
          <p className="text-3xl font-bold leading-none">{depot}</p>
          <p className="mt-2 text-base font-semibold uppercase tracking-widest">Inventaire tournant</p>
        </div>
        <div className="text-right text-sm leading-6">
          <p>
            Date : <strong>{date.toLocaleDateString('fr-FR')}</strong>
          </p>
          <p>
            Compté par : <strong>{compteParNom ?? '________________'}</strong>
          </p>
          <p>
            {nbReferences} référence{nbReferences > 1 ? 's' : ''} à compter
          </p>
        </div>
      </div>
    </div>
  )
}

/** Pied de la feuille imprimée : zones de signature. */
export function PiedFeuille() {
  return (
    <div className="hidden print:flex mt-6 justify-between gap-8 text-sm">
      <p className="flex-1 border-t border-black pt-1">Compté par (nom, signature)</p>
      <p className="flex-1 border-t border-black pt-1">Vérifié par (nom, signature)</p>
    </div>
  )
}

/** Réglages de la page imprimée : A4 (portrait par défaut), marges, couleurs conservées. */
export function StyleImpression({ orientation = 'portrait' }: { orientation?: 'portrait' | 'landscape' }) {
  return (
    <style>{`
      @media print {
        @page { size: A4 ${orientation}; margin: 12mm; }
        html, body { background: #fff !important; }
        * { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
      }
    `}</style>
  )
}

export default function FeuilleInventaire({
  inventaire,
  depot,
  surstock,
}: {
  inventaire: { date: Date; compteParNom: string | null; lignes: LigneInv[] }
  depot: string
  surstock: Record<string, Surstock>
}) {
  return (
    <div>
      <StyleImpression />
      <EnTeteFeuille
        depot={depot}
        date={inventaire.date}
        compteParNom={inventaire.compteParNom}
        nbReferences={inventaire.lignes.length}
      />

      <div className="overflow-x-auto rounded-xl border border-[#EAE4D9] print:overflow-visible print:rounded-none print:border-0">
        <table className="w-full print:table-fixed print:border-collapse print:border print:border-black">
          <thead className="bg-[#F5F1EA] text-left text-xs uppercase text-[#ADA695] print:bg-gray-200 print:text-[10px] print:text-black">
            <tr>
              <th className="px-3 py-2 print:w-[26mm] print:border print:border-black">Code</th>
              <th className="px-3 py-2 print:border print:border-black">Libellé</th>
              <th className="px-3 py-2 print:w-[30mm] print:border print:border-black">Emplacement</th>
              <th className="px-3 py-2 print:w-[19mm] print:border print:border-black">Service</th>
              <th className="px-2 py-2 print:w-[28mm] print:border print:border-black print:text-center">
                <span className="print:hidden">Q. comptée</span>
                <span className="hidden print:inline">Quantité comptée</span>
              </th>
              <th className="px-2 py-2 print:hidden">Q. dispo</th>
              <th className="px-3 py-2 text-center print:hidden">Écart</th>
              <th className="px-3 py-2 print:hidden">Date</th>
              <th className="px-2 py-2 print:hidden"></th>
            </tr>
          </thead>
          <tbody>
            {inventaire.lignes.map((ligne) => (
              <LigneComptage key={ligne.id} ligne={ligne} surstock={surstock[ligne.code]} />
            ))}
          </tbody>
        </table>
      </div>

      <PiedFeuille />
    </div>
  )
}
