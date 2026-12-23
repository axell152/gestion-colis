'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { actualiserInventaireFinAnnee } from '@/lib/actualisation-actions'

export default function BoutonActualiser() {
  const [message, setMessage] = useState<{ ok: boolean; message: string } | null>(null)
  const [isPending, startTransition] = useTransition()
  const router = useRouter()

  const actualiser = () => {
    if (!window.confirm('Actualiser les lignes à partir de la liste des articles ? Les quantités saisies sont conservées.'))
      return
    setMessage(null)
    startTransition(async () => {
      const r = await actualiserInventaireFinAnnee()
      setMessage(r)
      if (r.ok) router.refresh()
    })
  }

  return (
    <>
      <button
        type="button"
        onClick={actualiser}
        disabled={isPending}
        className="px-4 py-3 text-base font-semibold rounded-xl bg-[#005B9E] text-white disabled:opacity-50"
      >
        {isPending ? 'Actualisation…' : 'Actualiser les lignes'}
      </button>
      {message && (
        <p className={`w-full text-sm font-medium ${message.ok ? 'text-[#2E7D32]' : 'text-[#C00000]'}`}>
          {message.message}
        </p>
      )}
    </>
  )
}
