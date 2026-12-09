'use client'

import type { ReactNode } from 'react'

const boutonClass =
  'px-4 py-3 text-base font-semibold rounded-xl border border-[#1A1A1A] text-[#1A1A1A] active:scale-[0.98] print:hidden'

/**
 * - comptage : feuille papier pour compter (cases à remplir, surstock signalé)
 * - regule   : résultats pour le service qui régularise (quantité comptée, stock attendu, écart)
 */
export type ModeImpression = 'comptage' | 'regule'

export default function BoutonImprimer({
  mode,
  titre,
  children,
}: {
  mode: ModeImpression
  /** Titre du document : c'est le nom proposé par défaut quand on enregistre la feuille en PDF. */
  titre?: string
  children: ReactNode
}) {
  const imprimer = () => {
    const titreAvant = document.title

    // La feuille choisit ses colonnes d'après cet attribut (voir StyleImpression).
    document.body.dataset.impression = mode
    if (titre) document.title = titre

    const nettoyer = () => {
      delete document.body.dataset.impression
      document.title = titreAvant
      window.removeEventListener('afterprint', nettoyer)
    }
    window.addEventListener('afterprint', nettoyer)

    window.print()
  }

  return (
    <button onClick={imprimer} className={boutonClass}>
      {children}
    </button>
  )
}
