import { Fragment } from 'react'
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
  titre = 'Inventaire tournant',
}: {
  depot: string
  date: Date
  compteParNom: string | null
  nbReferences: number
  titre?: string
}) {
  return (
    <div className="hidden print:block mb-3">
      <div className="flex items-end justify-between border-b-2 border-black pb-3">
        <div>
          <p className="text-3xl font-bold leading-none">{depot}</p>
          <p className="mt-2 text-base font-semibold uppercase tracking-widest">
            {titre}
            <span className="imp-regule-inline"> — Résultats du comptage</span>
          </p>
        </div>
        <div className="text-right text-sm leading-6">
          <p>
            Date : <strong>{date.toLocaleDateString('fr-FR')}</strong>
          </p>
          <p>
            Compté par : <strong>{compteParNom ?? '________________'}</strong>
          </p>
          <p>
            <span data-inv-count>{nbReferences} référence{nbReferences > 1 ? 's' : ''}</span>
            <span className="imp-comptage-inline"> à compter</span>
          </p>
        </div>
      </div>
    </div>
  )
}

/** Réglages de la page imprimée : A4 (portrait par défaut), marges, couleurs conservées. */

export function StyleImpression({ orientation = 'portrait' }: { orientation?: 'portrait' | 'landscape' }) {
  return (
    <style>{`
      @media print {
        @page {
          size: A4 ${orientation};
          margin: 8mm;
        }

        html, body {
          background: #fff !important;
          width: 100% !important;
          margin: 0 !important;
          padding: 0 !important;
        }

        .inventaire-fin-annee-print {
          width: 100% !important;
          max-width: none !important;
          margin: 0 !important;
          padding: 0 !important;
        }

        .feuille-inventaire {
          display: block !important;
          width: 100% !important;
          max-width: none !important;
          margin: 0 !important;
          padding: 0 !important;
          box-sizing: border-box !important;
        }

        .feuille-inventaire > div {
          width: 100% !important;
          max-width: none !important;
        }

        .feuille-inventaire table {
          width: 100% !important;
          min-width: 100% !important;
          max-width: 100% !important;
          table-layout: fixed !important;
          box-sizing: border-box !important;
        }

        .feuille-inventaire th,
        .feuille-inventaire td {
          padding: 1.5mm 2mm !important;
          font-size: 9pt !important;
        }

        /* Répartition spécifique à la régularisation */
        body[data-impression="regule"] .feuille-inventaire th:nth-child(1),
        body[data-impression="regule"] .feuille-inventaire td:nth-child(1) {
          width: 14% !important;
        }

        body[data-impression="regule"] .feuille-inventaire th:nth-child(2),
        body[data-impression="regule"] .feuille-inventaire td:nth-child(2) {
          width: 42% !important;
          white-space: normal !important;
        }

        body[data-impression="regule"] .feuille-inventaire th:nth-child(4),
        body[data-impression="regule"] .feuille-inventaire td:nth-child(4) {
          width: 13% !important;
        }

        body[data-impression="regule"] .feuille-inventaire th:nth-child(7),
        body[data-impression="regule"] .feuille-inventaire td:nth-child(7),
        body[data-impression="regule"] .feuille-inventaire th:nth-child(9),
        body[data-impression="regule"] .feuille-inventaire td:nth-child(9) {
          width: 11% !important;
        }

        body[data-impression="regule"] .feuille-inventaire th:nth-child(11),
        body[data-impression="regule"] .feuille-inventaire td:nth-child(11) {
          width: 9% !important;
        }

        * {
          -webkit-print-color-adjust: exact;
          print-color-adjust: exact;
        }

        /* Choix des colonnes */
        .imp-regule {
          display: none !important;
        }

        .imp-regule-inline {
          display: none;
        }

        body[data-impression="regule"] .imp-regule {
          display: table-cell !important;
        }

        body[data-impression="regule"] .imp-regule-inline {
          display: inline;
        }

        body[data-impression="regule"] .imp-comptage {
          display: none !important;
        }

        body[data-impression="regule"] .imp-comptage-inline {
          display: none;
        }

        body[data-impression="regule"] .imp-masque-regule {
          display: none !important;
        }
      }
    `}</style>
  )
}


export default function FeuilleInventaire({
  inventaire,
  depot,
  surstock,
  titre = 'Inventaire tournant',
  regrouperParZone = false,
  orientation = 'portrait',
}: {
  inventaire: { date: Date; compteParNom: string | null; lignes: LigneInv[] }
  depot: string
  surstock: Record<string, Surstock>
  titre?: string
  regrouperParZone?: boolean
  orientation?: 'portrait' | 'landscape'
}) {
  return (
    <div className="feuille-inventaire">
      <StyleImpression orientation={orientation} />
      <EnTeteFeuille
        depot={depot}
        date={inventaire.date}
        compteParNom={inventaire.compteParNom}
        nbReferences={inventaire.lignes.length}
        titre={titre}
      />

      <div className={`overflow-x-auto rounded-xl border border-[#EAE4D9] print:overflow-visible print:rounded-none print:border-0 ${regrouperParZone ? 'w-[calc(100%+120px)] max-w-none' : ''}`}>
        <table className="w-full print:table-fixed print:border-collapse print:border print:border-black">
          <thead className="bg-[#F5F1EA] text-left text-xs uppercase text-[#ADA695] print:bg-gray-200 print:text-[10px] print:text-black">
            <tr>
              <th className="px-3 py-2 print:w-[26mm] print:border print:border-black">Code</th>
              <th className="px-3 py-2 print:border print:border-black">Libellé</th>
              <th className="imp-comptage px-3 py-2 print:w-[30mm] print:border print:border-black">Emplacement</th>
              <th className="px-3 py-2 print:w-[19mm] print:border print:border-black">Service</th>

              {/* À l'écran : saisie. Feuille de comptage : une case à remplir. Feuille de régularisation : les valeurs. */}
              <th className="px-2 py-2 print:hidden">Q. comptée</th>
              <th className="imp-comptage hidden px-2 py-2 text-center print:table-cell print:w-[28mm] print:border print:border-black">
                Quantité comptée
              </th>
              <th className="imp-regule hidden px-2 py-2 text-center print:w-[24mm] print:border print:border-black">Q. comptée</th>

              <th className="px-2 py-2 print:hidden">Q. dispo</th>
              <th className="imp-regule hidden px-2 py-2 text-center print:w-[24mm] print:border print:border-black">Q. dispo</th>

              <th className="px-3 py-2 text-center print:hidden">Écart</th>
              <th className="imp-regule hidden px-2 py-2 text-center print:w-[20mm] print:border print:border-black">Écart</th>

              <th className="px-3 py-2 print:hidden">Date</th>
              <th className="px-2 py-2 print:hidden"></th>
            </tr>
          </thead>
          <tbody>
            {inventaire.lignes.map((ligne, index) => {
              const zone = (ligne.emplacement ?? 'Sans zone').trim().split(/\s+/)[0]
              const zonePrecedente = index > 0
                ? (inventaire.lignes[index - 1].emplacement ?? 'Sans zone').trim().split(/\s+/)[0]
                : null
              return (
                <Fragment key={ligne.id}>
                  {regrouperParZone && zone !== zonePrecedente && (
  <tr data-inv-zone={zone} className="bg-[#EAF1F6] print:bg-gray-200">
    {/* Affichage écran : 13 colonnes */}
    <td colSpan={13} className="px-3 py-2 text-sm font-bold text-[#153B59] print:hidden">
      ZONE {zone}
    </td>

    {/* Impression comptage : 5 colonnes */}
    <td colSpan={5} className="hidden px-3 py-2 text-sm font-bold text-[#153B59] print:table-cell print:border print:border-black print:text-black">
      ZONE {zone}
    </td>

    {/* Impression régularisation : 6 colonnes */}
    <td colSpan={6} className="imp-regule hidden px-3 py-2 text-sm font-bold text-[#153B59] print:border print:border-black print:text-black">
      ZONE {zone}
    </td>
  </tr>
)}
                  <LigneComptage ligne={ligne} surstock={surstock[ligne.code]} />
                </Fragment>
              )
            })}
          </tbody>
        </table>
      </div>

    </div>
  )
}
