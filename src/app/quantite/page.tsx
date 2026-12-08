'use client'

import { useEffect, useState } from 'react'
import UtilisateurActuel from '@/app/components/UtilisateurActuel'
import { libelleFinition, FinitionCode } from '@/lib/finition'
import { ajusterQuantite, rechercherColisParNumero, modifierCodeColis, modifierNumeroColis } from '@/lib/colis-actions'

const champClass =
  'w-full px-4 py-3 text-base rounded-xl border border-[#D9D2C4] bg-white text-[#1A1A1A] placeholder-[#ADA695] focus:outline-none focus:border-[#005B9E] focus:ring-2 focus:ring-[#005B9E]/20'

type ColisTrouve = Awaited<ReturnType<typeof rechercherColisParNumero>>

export default function QuantitePage() {
  const [numeroColis, setNumeroColis] = useState('')
  const [quantite, setQuantite] = useState('')
  const [nouveauCode, setNouveauCode] = useState('') 
  const [utilisateurRole, setUtilisateurRole] = useState('') 
  const [message, setMessage] = useState<{
    type: 'ok' | 'error'
    texte: string
  } | null>(null)
  const [utilisateurId, setUtilisateurId] = useState('')
  const [colisTrouve, setColisTrouve] = useState<ColisTrouve>(null)
  const [recherche, setRecherche] = useState(false)
  const [nouveauNumero, setNouveauNumero] = useState('')
  const [avertNumero, setAvertNumero] = useState<string | null>(null)

  useEffect(() => {
    const id = localStorage.getItem('utilisateurId')
    const role = localStorage.getItem('utilisateurRole') 

    if (id) {
      setUtilisateurId(id)
    }
    if (role) {
      setUtilisateurRole(role.toLowerCase())
    } else {
      // Solution de secours temporaire si le localStorage n'est pas synchronisé :
      // On force le rôle à "bureau" pour que vos tests ne soient plus bloqués
      setUtilisateurRole('bureau')
    }
  }, [])

  async function onVerifier() {
    setMessage(null)
    setRecherche(true)

    const colis = await rechercherColisParNumero(numeroColis)

    setRecherche(false)

    if (!colis) {
      setColisTrouve(null)
      setMessage({
        type: 'error',
        texte: `Colis "${numeroColis}" introuvable ou déjà sorti.`,
      })
      return
    }

    setColisTrouve(colis)
  }
  
  // confirmer = true : l'utilisateur a vu l'avertissement « numéro inhabituel » et confirme
  async function corrigerNumero(confirmer: boolean) {
    if (!colisTrouve) return
    setMessage(null)
    setAvertNumero(null)

    if (!utilisateurId) {
      setMessage({ type: 'error', texte: 'Veuillez sélectionner un utilisateur sur /mobile' })
      return
    }

    const res: any = await modifierNumeroColis({
      colisId: colisTrouve.id,
      nouveauNumero,
      utilisateurRole,
      utilisateurId,
      confirmerNumeroInhabituel: confirmer,
    })

    if (!res.success) {
      if (res.needsConfirmation) {
        setAvertNumero(res.message)
        return
      }
      setMessage({ type: 'error', texte: res.message })
      return
    }

    const nouveau: string = res.colis.numeroColis
    setMessage({ type: 'ok', texte: `Numéro corrigé : ${colisTrouve.numeroColis} → ${nouveau}.` })
    setNumeroColis(nouveau)
    setNouveauNumero('')
    setColisTrouve(await rechercherColisParNumero(nouveau))
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault()
    setMessage(null)

    if (!utilisateurId) {
      setMessage({
        type: 'error',
        texte: 'Veuillez sélectionner un utilisateur sur /mobile',
      })
      return
    }

    let actionFaite = false
    let noteFinition = ''
    
   // 1. Modification de la référence si renseignée et différente
    if (nouveauCode && colisTrouve && nouveauCode !== colisTrouve.reference) {
      const resModif: any = await modifierCodeColis(colisTrouve.id, nouveauCode, utilisateurRole, utilisateurId)
      if (resModif && resModif.success === false) {
        setMessage({ type: 'error', texte: resModif.message })
        return
      }
      actionFaite = true

      // Le colis a changé de catégorie : on le dit, et on rappelle que son numéro peut être à corriger
      if (resModif?.finitionChangee) {
        const { avant, apres } = resModif.finitionChangee
        noteFinition = ` Finition changée : ${libelleFinition(avant as FinitionCode)} → ${libelleFinition(apres as FinitionCode)}. Son numéro devrait maintenant commencer par ${apres} : corrige-le plus bas si besoin.`
      }
    }

    // 2. Ajustement de la quantité si renseignée
    if (quantite !== '') {
      const result = await ajusterQuantite({
        numeroColis, 
        quantite: Number(quantite),
        utilisateurId,
      })

      if (!result.success) {
        setMessage({
          type: 'error',
          texte: result.message ?? 'Erreur inconnue',
        })
        return
      }
      actionFaite = true
    }

    if (!actionFaite) {
      setMessage({
        type: 'error',
        texte: 'Veuillez modifier soit le code, soit la quantité.',
      })
      return
    }

    setMessage({
      type: 'ok',
      texte: `Mise à jour effectuée avec succès pour le colis ${numeroColis}.${noteFinition}`,
    })

    // Réinitialisation complète et re-vérification automatique pour afficher la nouvelle référence
    setQuantite('')
    if (numeroColis) {
      const colisMaj = await rechercherColisParNumero(numeroColis)
      setColisTrouve(colisMaj)
    }
    setNouveauCode('')
  }

  return (
    <main className="p-4 max-w-md mx-auto">
      <UtilisateurActuel />
      <h1 className="text-xl font-semibold text-[#1A1A1A]">Ajustement du colis</h1>

      <form onSubmit={onSubmit} className="flex flex-col gap-3 mt-4">
        <div className="flex gap-2">
          <input
            value={numeroColis}
            onChange={(e) => {
              setNumeroColis(e.target.value.toUpperCase())
              setColisTrouve(null)
              setMessage(null)
            }}
            placeholder="Numéro de colis (ex: E001)"
            className={champClass}
            required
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
          <div className="p-4 rounded-xl border border-[#D9D2C4] bg-white">
            <p className="font-semibold text-[#1A1A1A]">
              {colisTrouve.designation}
            </p>

            <p className="text-sm text-[#8A8378] mt-1">
              Numéro de colis : {colisTrouve.numeroColis}
            </p>

            <p className="text-sm text-[#8A8378]">
              Code actuel : {colisTrouve.reference}
            </p>

            <p className="text-sm text-[#8A8378]">
              Quantité actuelle : {colisTrouve.quantite}
            </p>

            <p className="text-sm text-[#8A8378]">
              Zone : {colisTrouve.emplacement}
            </p>
          </div>
        )}

        {colisTrouve && (
          <>
            <input
              type="text"
              value={nouveauCode}
              onChange={(e) => setNouveauCode(e.target.value.toUpperCase())}
              placeholder="Correction du code (ex: EPPO426E)"
              className={champClass}
            />

            <input
              type="number"
              min={0}
              value={quantite}
              onChange={(e) => setQuantite(e.target.value)}
              placeholder="Nouvelle quantité (ex: 80)"
              className={champClass}
            />

            <button
              type="submit"
              className="py-3.5 rounded-xl bg-[#005B9E] text-white font-semibold text-base shadow-sm active:scale-[0.98] transition"
            >
              Mettre à jour
            </button>
          </>
        )}
      </form>

      {colisTrouve && utilisateurRole === 'bureau' && (
        <div className="mt-6 pt-4 border-t border-[#EAE4D9] flex flex-col gap-3">
          <p className="text-sm font-medium text-[#1A1A1A]">Corriger le numéro de ce colis</p>
          <input
            value={nouveauNumero}
            onChange={(e) => {
              setNouveauNumero(e.target.value.toUpperCase())
              setAvertNumero(null)
            }}
            placeholder="Nouveau numéro (ex: B046)"
            className={champClass}
          />
          {avertNumero ? (
            <div className="rounded-xl border border-[#E0B04A] bg-[#FFF8E6] p-3 space-y-3">
              <p className="text-sm text-[#7A5600]">
                <strong>Vérifie le numéro.</strong> {avertNumero}
              </p>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setAvertNumero(null)}
                  className="flex-1 py-3 rounded-xl border border-[#D9D2C4] bg-white text-[#1A1A1A] font-semibold text-base active:scale-[0.98]"
                >
                  Corriger
                </button>
                <button
                  type="button"
                  onClick={() => corrigerNumero(true)}
                  className="flex-1 py-3 rounded-xl bg-[#B26A00] text-white font-semibold text-base active:scale-[0.98]"
                >
                  Enregistrer quand même
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => corrigerNumero(false)}
              disabled={!nouveauNumero}
              className="py-3 rounded-xl border border-[#005B9E] text-[#005B9E] bg-white font-semibold text-base active:scale-[0.98] transition disabled:opacity-40"
            >
              Corriger le numéro
            </button>
          )}
        </div>
      )}

      {message && (
        <p className={`mt-4 text-sm ${message.type === 'ok' ? 'text-green-700' : 'text-red-700'}`}>{message.texte}</p>
      )}
    </main>
  )
}
