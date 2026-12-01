'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { annulerSortie } from '@/lib/colis-actions'

export default function BoutonAnnulerSortie({ numeroColis }: { numeroColis: string }) {
  const [erreur, setErreur] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()
  const router = useRouter()

  const annuler = () => {
    if (!window.confirm(`Annuler la sortie du colis ${numeroColis} ? Il sera remis en stock.`)) return

    const utilisateurId = localStorage.getItem('utilisateurId') ?? ''
    setErreur(null)

    startTransition(async () => {
      const r = await annulerSortie({ numeroColis, utilisateurId })
      if (!r.success) {
        setErreur(r.message ?? 'Erreur inconnue')
        return
      }
      router.refresh()
    })
  }

  return (
    <div>
      <button
        onClick={annuler}
        disabled={isPending}
        className="px-3 py-1.5 text-xs font-semibold rounded-lg border border-[#C00000] text-[#C00000] bg-white active:scale-[0.98] disabled:opacity-40"
      >
        {isPending ? '...' : 'Annuler la sortie'}
      </button>
      {erreur && <p className="text-xs text-[#C00000] mt-1">{erreur}</p>}
    </div>
  )
}
