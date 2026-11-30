'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import {
  modifierUtilisateur,
  supprimerUtilisateur,
  reactiverUtilisateur,
} from '@/lib/utilisateur-actions'

type Utilisateur = { id: string; name: string; role: string; actif: boolean }

const champClass =
  'px-3 py-2 text-base rounded-lg border border-[#D9D2C4] bg-white text-[#1A1A1A] focus:outline-none focus:border-[#005B9E] focus:ring-2 focus:ring-[#005B9E]/20'

function LigneUtilisateur({ utilisateur }: { utilisateur: Utilisateur }) {
  const [name, setName] = useState(utilisateur.name)
  const [role, setRole] = useState(utilisateur.role)
  const [resultat, setResultat] = useState<{ ok: boolean; message: string } | null>(null)
  const [isPending, startTransition] = useTransition()
  const router = useRouter()

  const modifie = name.trim() !== utilisateur.name || role !== utilisateur.role

  const enregistrer = () => {
    setResultat(null)
    startTransition(async () => {
      const r = await modifierUtilisateur({ id: utilisateur.id, name, role })
      setResultat(r)
      if (r.ok) router.refresh()
    })
  }

  const supprimer = () => {
    if (!window.confirm(`Supprimer ${utilisateur.name} ?`)) return
    setResultat(null)
    startTransition(async () => {
      const r = await supprimerUtilisateur(utilisateur.id)
      setResultat(r)
      if (r.ok) router.refresh()
    })
  }

  return (
    <div className="rounded-xl border border-[#EAE4D9] bg-white p-3 space-y-2">
      <div className="flex flex-wrap gap-2">
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          className={`${champClass} flex-1 min-w-[10rem]`}
        />
        <select value={role} onChange={(e) => setRole(e.target.value)} className={champClass}>
          <option value="PREPARATEUR">PREPARATEUR</option>
          <option value="BUREAU">BUREAU</option>
        </select>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <button
          onClick={enregistrer}
          disabled={isPending || !modifie}
          className="px-4 py-2 text-sm font-semibold rounded-lg bg-[#1A1A1A] text-white active:scale-[0.98] disabled:opacity-40"
        >
          {isPending ? '...' : 'Enregistrer'}
        </button>
        <button
          onClick={supprimer}
          disabled={isPending}
          className="px-4 py-2 text-sm font-semibold rounded-lg border border-[#C00000] text-[#C00000] bg-white active:scale-[0.98] disabled:opacity-40"
        >
          Supprimer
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

function LigneArchive({ utilisateur }: { utilisateur: Utilisateur }) {
  const [isPending, startTransition] = useTransition()
  const router = useRouter()

  const reactiver = () => {
    startTransition(async () => {
      const r = await reactiverUtilisateur(utilisateur.id)
      if (r.ok) router.refresh()
    })
  }

  return (
    <div className="flex items-center justify-between rounded-xl border border-[#EAE4D9] bg-[#FBF9F5] px-3 py-2">
      <span className="text-sm text-[#8A8378]">
        {utilisateur.name} <span className="text-xs">({utilisateur.role})</span>
      </span>
      <button
        onClick={reactiver}
        disabled={isPending}
        className="px-3 py-1.5 text-sm font-semibold rounded-lg border border-[#005B9E] text-[#005B9E] bg-white active:scale-[0.98] disabled:opacity-40"
      >
        {isPending ? '...' : 'Réactiver'}
      </button>
    </div>
  )
}

export default function ListeUtilisateurs({ utilisateurs }: { utilisateurs: Utilisateur[] }) {
  const actifs = utilisateurs.filter((u) => u.actif)
  const retires = utilisateurs.filter((u) => !u.actif)

  return (
    <div className="max-w-xl mt-4 space-y-3">
      {actifs.map((u) => (
        <LigneUtilisateur key={u.id} utilisateur={u} />
      ))}

      {retires.length > 0 && (
        <div className="pt-4 space-y-2">
          <p className="text-sm font-semibold text-[#8A8378]">
            Personnes retirées (conservées dans l’historique)
          </p>
          {retires.map((u) => (
            <LigneArchive key={u.id} utilisateur={u} />
          ))}
        </div>
      )}
    </div>
  )
}
