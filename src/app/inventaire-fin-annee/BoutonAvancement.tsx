'use client'

import { useRef, useState } from 'react'
import { lireAvancement } from '@/lib/avancement-actions'

type Zone = Awaited<ReturnType<typeof lireAvancement>>[number]

function Barre({ nom, faites, total }: { nom: string; faites: number; total: number }) {
  // Arrondi vers le bas : 100 % seulement quand tout est compté
  const pourcent = total ? Math.floor((faites / total) * 100) : 0
  return (
    <li>
      <div className="flex justify-between gap-3 text-sm">
        <span className="font-semibold">{nom}</span>
        <span>
          {faites} / {total} ({pourcent} %) · reste {total - faites}
        </span>
      </div>
      <div className="mt-1 h-2 rounded-full bg-[#EAE4D9]">
        <div
          className={`h-2 rounded-full ${faites === total ? 'bg-[#2E7D32]' : 'bg-[#005B9E]'}`}
          style={{ width: `${pourcent}%` }}
        />
      </div>
    </li>
  )
}

export default function BoutonAvancement() {
  const fenetre = useRef<HTMLDialogElement>(null)
  const [zones, setZones] = useState<Zone[] | null>(null)
  const [erreur, setErreur] = useState(false)

  const ouvrir = async () => {
    setZones(null)
    setErreur(false)
    fenetre.current?.showModal()
    try {
      setZones(await lireAvancement())
    } catch {
      setErreur(true)
    }
  }

  const somme = (cle: 'faites' | 'total') => (zones ?? []).reduce((n, z) => n + z[cle], 0)

  return (
    <>
      <button
        type="button"
        onClick={ouvrir}
        className="px-4 py-3 text-base font-semibold rounded-xl border border-[#D9D2C4] bg-white text-[#005B9E]"
      >
        Avancement
      </button>
      <dialog
        ref={fenetre}
        className="w-[min(32rem,92vw)] max-h-[85vh] rounded-xl p-5 text-[#1A1A1A] backdrop:bg-black/40 print:hidden"
      >
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold">Avancement par zone</h2>
          <button type="button" onClick={() => fenetre.current?.close()} className="px-3 py-1 font-semibold">
            Fermer
          </button>
        </div>
        {erreur && <p className="mt-3 text-[#C00000]">Impossible de lire l’avancement. Réessayez.</p>}
        {!erreur && !zones && <p className="mt-3">Chargement…</p>}
        {zones && (
          <ul className="mt-3 space-y-3">
            <Barre nom="Total" faites={somme('faites')} total={somme('total')} />
            {zones.map((z) => (
              <Barre key={z.zone} nom={z.zone} faites={z.faites} total={z.total} />
            ))}
          </ul>
        )}
      </dialog>
    </>
  )
}
