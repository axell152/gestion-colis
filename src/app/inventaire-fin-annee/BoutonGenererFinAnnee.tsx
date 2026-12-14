'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { genererInventaireFinAnnee } from '@/lib/inventaire-actions'

const boutonClass =
  'w-full px-4 py-3 text-base font-semibold rounded-xl bg-[#005B9E] text-white active:scale-[0.98] disabled:opacity-50'

export default function BoutonGenererFinAnnee({ dejaUnInventaire }: { dejaUnInventaire: boolean }) {
  const [isPending, startTransition] = useTransition()
  const [erreur, setErreur] = useState<string | null>(null)
  const router = useRouter()

  const handleClick = () => {
    const message = dejaUnInventaire
      ? "Un inventaire de fin d'année existe déjà. Voulez-vous en générer un nouveau ? L'ancien restera disponible dans l'historique."
      : "Générer l'inventaire complet de fin d'année avec toutes les références ayant un emplacement, classées par zone ?"
    if (!window.confirm(message)) return

    setErreur(null)
    startTransition(async () => {
      try {
        await genererInventaireFinAnnee()
        router.refresh()
      } catch (e) {
        setErreur(e instanceof Error ? e.message : 'Erreur inconnue')
      }
    })
  }

  return (
    <div className="space-y-2">
      <button onClick={handleClick} disabled={isPending} className={boutonClass}>
        {isPending ? 'Génération...' : "Générer l'inventaire de fin d'année"}
      </button>
      {erreur && <p className="text-sm text-[#C00000] font-medium">{erreur}</p>}
    </div>
  )
}
