
'use client'

import { useState } from 'react'

export default function FiltreZoneFinAnnee({
  zones,
  total,
}: {
  zones: string[]
  total: number
}) {
  const [zone, setZone] = useState('')
  const [nombre, setNombre] = useState(total)

  const filtrer = (nouvelleZone: string) => {
    setZone(nouvelleZone)

    const lignes = Array.from(
      document.querySelectorAll<HTMLTableRowElement>(
        '.inventaire-fin-annee-print [data-inv-row="true"]'
      )
    )

    let visibles = 0

    lignes.forEach((ligne) => {
      const afficher = !nouvelleZone || ligne.dataset.zone === nouvelleZone
      ligne.classList.toggle('zone-filtre-masque', !afficher)
      if (afficher) visibles++
    })

    const entetes = Array.from(
      document.querySelectorAll<HTMLTableRowElement>(
        '.inventaire-fin-annee-print [data-inv-zone]'
      )
    )

    entetes.forEach((entete) => {
      const afficher = !nouvelleZone || entete.dataset.invZone === nouvelleZone
      entete.classList.toggle('zone-filtre-masque', !afficher)
    })

    setNombre(visibles)
  }

  return (
    <>
      <style>{`
        @media screen {
          .zone-filtre-masque {
            display: none !important;
          }
        }
      `}</style>

      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-[#EAE4D9] bg-[#FAF8F4] p-3 print:hidden">
        <label className="text-sm font-semibold text-[#1A1A1A]">
          Filtrer par zone
          <select
            value={zone}
            onChange={(e) => filtrer(e.target.value)}
            className="ml-2 rounded-lg border border-[#D9D2C4] bg-white px-3 py-2 text-sm"
          >
            <option value="">Toutes les zones</option>
            {zones.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
        </label>

        <span className="text-sm text-[#6B7280]">
          {nombre} / {total} références affichées
        </span>
      </div>
    </>
  )
}
