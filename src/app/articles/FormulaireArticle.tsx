'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { ajouterReference } from '@/lib/reference-actions'
import { extrairePrefixe } from '@/lib/famille'
import { deduireFinition, libelleFinition } from '@/lib/finition'

const champClass =
  'w-full px-4 py-3 text-base rounded-xl border border-[#D9D2C4] bg-white text-[#1A1A1A] placeholder-[#ADA695] focus:outline-none focus:border-[#005B9E] focus:ring-2 focus:ring-[#005B9E]/20'

export default function FormulaireArticle() {
  const [code, setCode] = useState('')
  const [libelle, setLibelle] = useState('')
  const [emplacement, setEmplacement] = useState('')
  const [service, setService] = useState('')
  const [famille, setFamille] = useState('')
  const [resultat, setResultat] = useState<{ ok: boolean; message: string } | null>(null)
  const [isPending, startTransition] = useTransition()
  const router = useRouter()

  const codeNettoye = code.trim()
  const familleAuto = codeNettoye ? extrairePrefixe(codeNettoye) : ''

  // Catégorie du dispatch déduite de la dernière lettre du code (E, B, G, A, N, sinon "Autre")
  const finition = codeNettoye ? deduireFinition(codeNettoye) : null

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    setResultat(null)
    startTransition(async () => {
      const r = await ajouterReference({ code, libelle, emplacement, service, famille })
      setResultat(r)
      if (r.ok) {
        setCode('')
        setLibelle('')
        setEmplacement('')
        setService('')
        setFamille('')
        router.refresh()
      }
    })
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-3 max-w-sm mt-4">
      <input
        value={code}
        onChange={(e) => setCode(e.target.value.toUpperCase())}
        placeholder="Code (ex : EPPACO26B)"
        className={champClass}
        required
      />
      {finition && (
        <p className="text-xs text-[#ADA695] -mt-1">
          Catégorie dispatch : <span className="font-semibold text-[#1A1A1A]">{libelleFinition(finition)}</span>
        </p>
      )}

      <input
        value={libelle}
        onChange={(e) => setLibelle(e.target.value)}
        placeholder="Libellé / désignation"
        className={champClass}
        required
      />

      <p className="text-xs text-[#ADA695] mt-1">
        Inventaire tournant (facultatif) : laisse vide si l&apos;article n&apos;en fait pas partie.
      </p>
      <input
        value={emplacement}
        onChange={(e) => setEmplacement(e.target.value.toUpperCase())}
        placeholder="Emplacement (ex : A60 110)"
        className={champClass}
      />

      <select
        value={service}
        onChange={(e) => setService(e.target.value)}
        className={champClass}
        required={emplacement.trim() !== ''}
      >
        <option value="">Service…</option>
        <option value="CLO">CLO</option>
        <option value="NEG">NEG</option>
        <option value="PLA">PLA</option>
      </select>

      <input
        value={famille}
        onChange={(e) => setFamille(e.target.value.toUpperCase())}
        placeholder="Famille (facultatif)"
        className={champClass}
      />
      {codeNettoye && (
        <p className="text-xs text-[#ADA695] -mt-1">
          {famille.trim() ? (
            <>
              Famille choisie : <span className="font-semibold text-[#1A1A1A]">{famille.trim()}</span>
            </>
          ) : (
            <>
              Famille automatique : <span className="font-semibold text-[#1A1A1A]">{familleAuto}</span>
            </>
          )}
        </p>
      )}

      <button
        type="submit"
        disabled={isPending}
        className="py-3.5 rounded-xl bg-[#005B9E] text-white font-semibold text-base shadow-sm active:scale-[0.98] transition disabled:opacity-50"
      >
        {isPending ? '...' : "Ajouter l'article"}
      </button>

      {resultat && (
        <p className={`text-sm font-medium ${resultat.ok ? 'text-[#2E7D32]' : 'text-[#C00000]'}`}>
          {resultat.message}
        </p>
      )}
    </form>
  )
}
