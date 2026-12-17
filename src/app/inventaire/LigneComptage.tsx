'use client'

import { useState, useTransition } from 'react'
import { enregistrerComptage, supprimerLigne } from '@/lib/inventaire-actions'
import type { Surstock } from '@/lib/surstock'

const champClass =
  'w-20 px-2 py-2 text-base text-center rounded-lg border border-[#D9D2C4] bg-white text-[#1A1A1A] focus:outline-none focus:border-[#005B9E] focus:ring-2 focus:ring-[#005B9E]/20'

type Ligne = {
  id: string
  code: string
  libelle: string
  emplacement: string | null
  service: string | null
  quantiteComptee: number | null
  quantiteDispo: number | null
  dateComptage: Date | null
}

export default function LigneComptage({ ligne, surstock }: { ligne: Ligne; surstock?: Surstock }) {
  const [comptee, setComptee] = useState<string>(ligne.quantiteComptee?.toString() ?? '')
  const [dispo, setDispo] = useState<string>(ligne.quantiteDispo?.toString() ?? '')
  const [isPending, startTransition] = useTransition()

  const nComptee = comptee === '' ? null : Number(comptee)
  const nDispo = dispo === '' ? null : Number(dispo)
  const difference = nComptee !== null && nDispo !== null
    ? Math.round((nComptee - nDispo) * 10) / 10
    : null

  const sauvegarder = (nouvelleComptee: string, nouvelleDispo: string) => {
    startTransition(() => {
      enregistrerComptage({
        ligneId: ligne.id,
        quantiteComptee: nouvelleComptee === '' ? null : Number(nouvelleComptee),
        quantiteDispo: nouvelleDispo === '' ? null : Number(nouvelleDispo),
      })
    })
  }

  const supprimer = () => {
    if (!window.confirm(`Retirer "${ligne.code}" de l'inventaire ?`)) return
    startTransition(() => {
      supprimerLigne(ligne.id)
    })
  }

  const differenceClass =
    difference === null
      ? 'text-[#ADA695]'
      : difference < 0
        ? 'text-[#C00000] font-bold'
        : difference > 0
          ? 'text-[#0046C8] font-bold'
          : 'text-[#1A1A1A] font-semibold'

  const MAX_COLIS_AFFICHES = 5

  return (
    <tr
      data-inv-row="true"
      data-zone={(ligne.emplacement ?? 'Sans zone').trim().split(/\s+/)[0]}
      data-emplacement={ligne.emplacement ?? ''}
      className="border-b border-[#F5F1EA] print:break-inside-avoid"
    >
      <td className="px-3 py-2 text-sm print:text-xs font-medium whitespace-nowrap align-top print:border print:border-gray-500 print:py-2">
        {ligne.code}
      </td>
      <td className="px-3 py-2 text-sm print:text-xs whitespace-nowrap align-top print:whitespace-normal print:border print:border-gray-500 print:py-2">
        {ligne.libelle}

        {/* Colis en surstock pour cette référence : prévient avant de compter */}
        {surstock && (
          <div className="imp-masque-regule mt-1.5 max-w-md whitespace-normal rounded-md border border-[#E0B04A] bg-[#FFF8E6] px-2 py-1 text-xs text-[#7A5600] print:max-w-none print:border-black print:bg-white print:text-black">
            <p className="font-semibold">Un ou plusieurs colis en surstock pour cette référence</p>
            <p>
              {surstock.nb} colis :{' '}
              {surstock.colis
                .slice(0, MAX_COLIS_AFFICHES)
                .map((c) => `${c.numeroColis} (${c.emplacement})`)
                .join(', ')}
              {surstock.nb > MAX_COLIS_AFFICHES && ` et ${surstock.nb - MAX_COLIS_AFFICHES} autre(s)`}
            </p>
          </div>
        )}
      </td>
      <td className="imp-comptage px-3 py-2 text-sm print:text-xs text-[#ADA695] whitespace-nowrap align-top print:border print:border-gray-500 print:py-2 print:text-black">
        {ligne.emplacement}
      </td>
      <td className="px-3 py-2 text-sm print:text-xs text-[#ADA695] whitespace-nowrap align-top print:border print:border-gray-500 print:py-2 print:text-black">
        {ligne.service}
      </td>

      {/* Q. comptée : champ de saisie à l'écran, ligne vierge à l'impression */}
      <td className="px-2 py-2 print:hidden">
        <input
          type="number"
          inputMode="numeric"
          value={comptee}
          onChange={(e) => setComptee(e.target.value)}
          onBlur={(e) => sauvegarder(e.target.value, dispo)}
          className={champClass}
        />
      </td>
      <td className="imp-comptage hidden px-2 py-2 align-top print:table-cell print:border print:border-gray-500">
        <span className="mx-auto block h-8 w-[22mm] border border-black">&nbsp;</span>
      </td>
      <td className="imp-regule hidden px-2 py-2 text-center text-sm align-top print:border print:border-gray-500 print:py-2">
        {nComptee !== null ? nComptee : '—'}
      </td>

      {/* Q. dispo et écart : absents de la feuille de comptage, présents sur celle de régularisation */}
      <td className="px-2 py-2 print:hidden">
        <input
          type="number"
          inputMode="numeric"
          value={dispo}
          onChange={(e) => setDispo(e.target.value)}
          onBlur={(e) => sauvegarder(comptee, e.target.value)}
          className={champClass}
        />
      </td>
      <td className="imp-regule hidden px-2 py-2 text-center text-sm align-top print:border print:border-gray-500 print:py-2">
        {nDispo !== null ? nDispo : '—'}
      </td>
      <td className={`px-3 py-2 text-sm text-center print:hidden ${differenceClass}`}>
        {difference !== null ? difference.toFixed(1) : '—'}
      </td>
      <td
        className={`imp-regule hidden px-2 py-2 text-center text-sm align-top print:border print:border-gray-500 print:py-2 ${differenceClass}`}
      >
        {difference !== null ? difference.toFixed(1) : '—'}
      </td>

      <td className="px-3 py-2 text-sm text-[#ADA695] whitespace-nowrap print:hidden">
        {ligne.dateComptage ? new Date(ligne.dateComptage).toLocaleString('fr-FR') : '—'}
      </td>

      <td className="px-2 py-2 print:hidden">
        <button
          onClick={supprimer}
          disabled={isPending}
          aria-label="Supprimer cette ligne"
          className="text-[#ADA695] hover:text-[#C00000] disabled:opacity-50"
        >
          🗑
        </button>
      </td>
    </tr>
  )
}
