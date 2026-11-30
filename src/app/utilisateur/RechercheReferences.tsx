'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import {
  rechercherReferences,
  modifierReference,
  type ReferenceCatalogueInfo,
} from '@/lib/reference-actions'

const champClass =
  'w-full px-3 py-2 text-base rounded-lg border border-[#D9D2C4] bg-white text-[#1A1A1A] placeholder-[#ADA695] focus:outline-none focus:border-[#005B9E] focus:ring-2 focus:ring-[#005B9E]/20'

function LigneReference({ reference }: { reference: ReferenceCatalogueInfo }) {
  const [libelle, setLibelle] = useState(reference.libelle)
  const [emplacement, setEmplacement] = useState(reference.emplacement ?? '')
  const [service, setService] = useState(reference.service ?? '')
  const [majColis, setMajColis] = useState(true)
  const [resultat, setResultat] = useState<{ ok: boolean; message: string } | null>(null)
  const [isPending, startTransition] = useTransition()
  const router = useRouter()

  const libelleModifie = libelle.trim() !== reference.libelle

  const enregistrer = () => {
    setResultat(null)
    startTransition(async () => {
      const r = await modifierReference({
        code: reference.code,
        libelle,
        emplacement,
        service,
        majColis,
      })
      setResultat(r)
      if (r.ok) router.refresh()
    })
  }

  return (
    <div className="rounded-xl border border-[#EAE4D9] bg-white p-3 space-y-2">
      <p className="text-sm font-bold text-[#1A1A1A]">{reference.code}</p>

      <input
        value={libelle}
        onChange={(e) => setLibelle(e.target.value)}
        placeholder="Libellé"
        className={champClass}
      />

      <div className="flex gap-2">
        <input
          value={emplacement}
          onChange={(e) => setEmplacement(e.target.value.toUpperCase())}
          placeholder="Emplacement (vide = hors inventaire)"
          className={champClass}
        />
        <select
          value={service}
          onChange={(e) => setService(e.target.value)}
          className={`${champClass} max-w-[7rem]`}
        >
          <option value="">Service</option>
          <option value="CLO">CLO</option>
          <option value="NEG">NEG</option>
          <option value="PLA">PLA</option>
        </select>
      </div>

      {libelleModifie && (
        <label className="flex items-center gap-2 text-xs text-[#1A1A1A]">
          <input type="checkbox" checked={majColis} onChange={(e) => setMajColis(e.target.checked)} />
          Mettre aussi à jour la désignation des colis déjà en stock
        </label>
      )}

      <div className="flex items-center gap-3">
        <button
          onClick={enregistrer}
          disabled={isPending}
          className="px-4 py-2 text-sm font-semibold rounded-lg bg-[#1A1A1A] text-white active:scale-[0.98] disabled:opacity-50"
        >
          {isPending ? '...' : 'Enregistrer'}
        </button>
        {resultat && (
          <p className={`text-sm font-medium ${resultat.ok ? 'text-[#2E7D32]' : 'text-[#C00000]'}`}>
            {resultat.message}
          </p>
        )}
      </div>
    </div>
  )
}

export default function RechercheReferences() {
  const [terme, setTerme] = useState('')
  const [resultats, setResultats] = useState<ReferenceCatalogueInfo[] | null>(null)
  const [isPending, startTransition] = useTransition()

  const chercher = () => {
    startTransition(async () => {
      setResultats(await rechercherReferences(terme))
    })
  }

  return (
    <div className="max-w-xl mt-3 space-y-3">
      <div className="flex gap-2">
        <input
          value={terme}
          onChange={(e) => setTerme(e.target.value.toUpperCase())}
          onKeyDown={(e) => {
            if (e.key === 'Enter') chercher()
          }}
          placeholder="Rechercher un code ou un libellé (2 caractères min.)"
          className="flex-1 px-4 py-3 text-base rounded-xl border border-[#D9D2C4] bg-white text-[#1A1A1A] placeholder-[#ADA695] focus:outline-none focus:border-[#005B9E] focus:ring-2 focus:ring-[#005B9E]/20"
        />
        <button
          onClick={chercher}
          disabled={isPending}
          className="px-4 py-3 text-base font-semibold rounded-xl bg-[#1A1A1A] text-white active:scale-[0.98] disabled:opacity-50"
        >
          {isPending ? '...' : 'Chercher'}
        </button>
      </div>

      {resultats !== null && resultats.length === 0 && (
        <p className="text-sm text-[#ADA695]">Aucune référence trouvée.</p>
      )}
      {resultats !== null && resultats.length === 20 && (
        <p className="text-xs text-[#ADA695]">20 premiers résultats : précise ta recherche pour affiner.</p>
      )}

      {resultats?.map((r) => (
        <LigneReference key={r.code} reference={r} />
      ))}
    </div>
  )
}
