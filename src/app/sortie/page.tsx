'use client'

import { useEffect, useState } from 'react'
import { sortirColis, annulerSortie, rechercherColisParNumero } from '@/lib/colis-actions'
import UtilisateurActuel from '@/app/components/UtilisateurActuel'

const champClass =
  'w-full px-4 py-3 text-base rounded-xl border border-[#D9D2C4] bg-white text-[#1A1A1A] placeholder-[#ADA695] focus:outline-none focus:border-[#005B9E] focus:ring-2 focus:ring-[#005B9E]/20'

type ColisTrouve = Awaited<ReturnType<typeof rechercherColisParNumero>>

export default function SortiePage() {
  const [numeroColis, setNumeroColis] = useState('')
  const [colisTrouve, setColisTrouve] = useState<ColisTrouve>(null)
  const [recherche, setRecherche] = useState(false)
  const [message, setMessage] = useState<{ type: 'ok' | 'error'; texte: string } | null>(null)
  const [utilisateurId, setUtilisateurId] = useState('')
  const [derniereSortie, setDerniereSortie] = useState<string | null>(null)

  useEffect(() => {
    const id = localStorage.getItem('utilisateurId')

    if (id) {
      setUtilisateurId(id)
    }
  }, [])

  function onChangeNumero(valeur: string) {
    setNumeroColis(valeur.toUpperCase())
    setColisTrouve(null)
    setMessage(null)
    setDerniereSortie(null)
  }

  async function onVerifier() {
    setMessage(null)
    setRecherche(true)

    const colis = await rechercherColisParNumero(numeroColis)

    setRecherche(false)

    if (!colis) {
      setColisTrouve(null)
      setMessage({ type: 'error', texte: `Colis "${numeroColis}" introuvable ou déjà sorti.` })
      return
    }

    setColisTrouve(colis)
  }

  async function onConfirmer() {
    if (!utilisateurId) {
      setMessage({ type: 'error', texte: 'Veuillez sélectionner un utilisateur sur /mobile' })
      return
    }

    const result = await sortirColis({ numeroColis, utilisateurId })

    if (!result.success) {
      setMessage({ type: 'error', texte: result.message ?? 'Erreur inconnue' })
      return
    }

    setMessage({ type: 'ok', texte: `Colis ${numeroColis} sorti du stock.` })
    setDerniereSortie(numeroColis)
    setNumeroColis('')
    setColisTrouve(null)
  }

  async function onAnnuler() {
    if (!derniereSortie) return

    const result = await annulerSortie({ numeroColis: derniereSortie, utilisateurId })

    if (!result.success) {
      setMessage({ type: 'error', texte: result.message ?? 'Erreur inconnue' })
      return
    }

    setMessage({ type: 'ok', texte: `Sortie du colis ${derniereSortie} annulée : il est de nouveau en stock.` })
    setDerniereSortie(null)
  }

  return (
    <main className="p-4 max-w-md mx-auto">
      <UtilisateurActuel />
      <h1 className="text-xl font-semibold text-[#1A1A1A]">Sortie de stock</h1>

      <div className="flex gap-2 mt-4">
        <input
          value={numeroColis}
          onChange={(e) => onChangeNumero(e.target.value)}
          placeholder="Numéro de colis (ex: E001)"
          className={champClass}
        />

        <button
          type="button"
          onClick={onVerifier}
          disabled={!numeroColis || recherche}
          className="px-5 rounded-xl bg-[#005B9E] text-white font-semibold text-base shadow-sm active:scale-[0.98] transition disabled:opacity-40"
        >
          Vérifier
        </button>
      </div>

      {colisTrouve && (
        <div className="mt-4 p-4 rounded-xl border border-[#D9D2C4] bg-white">
          <p className="font-semibold text-[#1A1A1A]">{colisTrouve.designation}</p>
          <p className="text-sm text-[#8A8378] mt-1">
            Code : {colisTrouve.reference} · Quantité : {colisTrouve.quantite} · Zone : {colisTrouve.emplacement}
          </p>

          <button
            onClick={onConfirmer}
            className="w-full mt-4 py-3.5 rounded-xl bg-[#005B9E] text-white font-semibold text-base shadow-sm active:scale-[0.98] transition"
          >
            Confirmer la sortie de ce colis
          </button>
        </div>
      )}

      {message && (
        <p className={`mt-4 text-sm ${message.type === 'ok' ? 'text-green-700' : 'text-red-700'}`}>{message.texte}</p>
      )}

      {derniereSortie && message?.type === 'ok' && (
        <button
          onClick={onAnnuler}
          className="w-full mt-3 py-3 rounded-xl border border-[#C00000] text-[#C00000] bg-white font-semibold text-base active:scale-[0.98] transition"
        >
          Erreur ? Annuler la sortie de {derniereSortie}
        </button>
      )}
    </main>
  )
}
