'use client'

import { useEffect, useState } from 'react'
import { entrerPlusieursColis } from '@/lib/colis-actions'
import UtilisateurActuel from '@/app/components/UtilisateurActuel'

const champClass =
  'w-full px-4 py-3 text-base rounded-xl border border-[#D9D2C4] bg-white text-[#1A1A1A] placeholder-[#ADA695] focus:outline-none focus:border-[#005B9E] focus:ring-2 focus:ring-[#005B9E]/20'

// Cases d'un colis : même classe pour le numéro et la quantité => exactement la même taille
const champColis =
  'w-full min-w-0 px-3 py-3 text-base rounded-xl border border-[#D9D2C4] bg-white text-[#1A1A1A] placeholder-[#ADA695] focus:outline-none focus:border-[#005B9E] focus:ring-2 focus:ring-[#005B9E]/20'

type LigneColis = { numeroColis: string; quantite: string }

const LIGNE_VIDE: LigneColis = { numeroColis: '', quantite: '' }

export default function EntreePage() {
  const [reference, setReference] = useState('')
  const [emplacement, setEmplacement] = useState('')
  const [colis, setColis] = useState<LigneColis[]>([{ ...LIGNE_VIDE }])
  const [message, setMessage] = useState<{ type: 'ok' | 'error'; texte: string } | null>(null)
  const [utilisateurId, setUtilisateurId] = useState('')
  const [enCours, setEnCours] = useState(false)
  const [avertissement, setAvertissement] = useState<string | null>(null)

  useEffect(() => {
    const id = localStorage.getItem('utilisateurId')

    if (id) {
      setUtilisateurId(id)
    }
  }, [])

  function modifierLigne(index: number, champ: keyof LigneColis, valeur: string) {
    setAvertissement(null)
    setColis((lignes) => lignes.map((l, i) => (i === index ? { ...l, [champ]: valeur } : l)))
  }

  // Un colis de plus : la quantité du précédent est reprise (souvent identique), modifiable
  function ajouterLigne() {
    setColis((lignes) => [...lignes, { numeroColis: '', quantite: lignes[lignes.length - 1]?.quantite ?? '' }])
  }

  function supprimerLigne(index: number) {
    setColis((lignes) => lignes.filter((_, i) => i !== index))
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault()
    await envoyer(false)
  }

  // confirmer = true : l'utilisateur a vu l'avertissement « numéro inhabituel » et enregistre quand même
  async function envoyer(confirmer: boolean) {
    setMessage(null)
    setAvertissement(null)

    if (!utilisateurId) {
      setMessage({
        type: 'error',
        texte: 'Veuillez sélectionner un utilisateur sur /mobile',
      })
      return
    }

    setEnCours(true)
    try {
      const result: any = await entrerPlusieursColis({
        reference,
        emplacement,
        colis: colis.map((l) => ({ numeroColis: l.numeroColis, quantite: Number(l.quantite) })),
        utilisateurId,
        confirmerNumerosInhabituels: confirmer,
      })

      if (!result.success) {
        if (result.needsConfirmation) {
          setAvertissement(result.message)
          return
        }
        setMessage({
          type: 'error',
          texte: result.message ?? 'Erreur inconnue',
        })
        return
      }

      const numeros = colis.map((l) => l.numeroColis.trim().toUpperCase())
      setMessage({
        type: 'ok',
        texte:
          numeros.length === 1
            ? `Colis ${numeros[0]} enregistré en stock.`
            : `${numeros.length} colis enregistrés en stock : ${numeros.join(', ')}.`,
      })
      setReference('')
      setEmplacement('')
      setColis([{ ...LIGNE_VIDE }])
    } catch (err: any) {
      setMessage({ type: 'error', texte: err.message })
    } finally {
      setEnCours(false)
    }
  }

  const quantiteTotale = colis.reduce((somme, l) => somme + (Number(l.quantite) || 0), 0)

  return (
    <main className="p-4 max-w-md mx-auto">
      <UtilisateurActuel />
      <h1 className="text-xl font-semibold text-[#1A1A1A]">Entrée en stock</h1>
      <form onSubmit={onSubmit} className="flex flex-col gap-3 mt-4">
        <input
          value={reference}
          onChange={(e) => {
            setAvertissement(null)
            setReference(e.target.value.toUpperCase())
          }}
          placeholder="Code (ex: EPPO426E)"
          className={champClass}
          required
        />
        <input
          value={emplacement}
          onChange={(e) => setEmplacement(e.target.value.toUpperCase())}
          placeholder="Zone (ex: R10)"
          className={champClass}
          required
        />

        {colis.map((ligne, index) => (
          <div key={index} className="rounded-xl border border-[#EAE4D9] bg-[#FBF9F5] p-3">
            <div className="flex items-center justify-between mb-2">
              <span className="text-sm font-medium text-[#1A1A1A]">
                {colis.length > 1 ? `Colis ${index + 1}` : 'Colis'}
              </span>
              {colis.length > 1 && (
                <button
                  type="button"
                  onClick={() => supprimerLigne(index)}
                  aria-label={`Retirer le colis ${index + 1}`}
                  className="px-2 py-1 text-sm text-[#C00000] active:scale-[0.98]"
                >
                  ✕ Retirer
                </button>
              )}
            </div>
            <div className="grid grid-cols-2 gap-2">
              <input
                value={ligne.numeroColis}
                onChange={(e) => modifierLigne(index, 'numeroColis', e.target.value.toUpperCase())}
                placeholder="N° (ex: E001)"
                className={champColis}
                autoFocus={index > 0}
                required
              />
              <input
                type="number"
                min={1}
                value={ligne.quantite}
                onChange={(e) => modifierLigne(index, 'quantite', e.target.value)}
                placeholder="Qté (ex: 80)"
                className={champColis}
                required
              />
            </div>
          </div>
        ))}

        <button
          type="button"
          onClick={ajouterLigne}
          className="py-3 rounded-xl border border-[#005B9E] text-[#005B9E] bg-white font-semibold text-base active:scale-[0.98] transition"
        >
          + Ajouter un colis de la même référence
        </button>

        {colis.length > 1 && (
          <p className="text-xs text-[#ADA695]">Quantité totale : {quantiteTotale}</p>
        )}

        {avertissement ? (
          <div className="rounded-xl border border-[#E0B04A] bg-[#FFF8E6] p-3 space-y-3">
            <p className="text-sm text-[#7A5600]">
              <strong>Vérifie le numéro.</strong> {avertissement}
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setAvertissement(null)}
                className="flex-1 py-3 rounded-xl border border-[#D9D2C4] bg-white text-[#1A1A1A] font-semibold text-base active:scale-[0.98]"
              >
                Corriger
              </button>
              <button
                type="button"
                onClick={() => envoyer(true)}
                disabled={enCours}
                className="flex-1 py-3 rounded-xl bg-[#B26A00] text-white font-semibold text-base active:scale-[0.98] disabled:opacity-50"
              >
                {enCours ? '...' : 'Enregistrer quand même'}
              </button>
            </div>
          </div>
        ) : (
          <button
            type="submit"
            disabled={enCours}
            className="py-3.5 rounded-xl bg-[#005B9E] text-white font-semibold text-base shadow-sm active:scale-[0.98] transition disabled:opacity-50"
          >
            {enCours
              ? '...'
              : colis.length > 1
                ? `Enregistrer les ${colis.length} colis`
                : "Enregistrer l'entrée"}
          </button>
        )}
      </form>
      {message && (
        <p className={`mt-4 text-sm ${message.type === 'ok' ? 'text-green-700' : 'text-red-700'}`}>{message.texte}</p>
      )}
    </main>
  )
}
