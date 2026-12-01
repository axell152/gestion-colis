'use client'

import { useRef, useState } from 'react'
import { useRouter } from 'next/navigation'

const champClass =
  'w-full px-4 py-3 text-base rounded-xl border border-[#D9D2C4] bg-white text-[#1A1A1A] placeholder-[#ADA695] focus:outline-none focus:border-[#005B9E] focus:ring-2 focus:ring-[#005B9E]/20'

const LIBELLES: Record<string, string> = {
  users: 'personnes',
  references: 'références',
  colis: 'colis',
  mouvements: 'mouvements',
  inventaires: 'inventaires',
  lignes: 'lignes d’inventaire',
  familles: 'familles tirées',
}

type Message = { ok: boolean; texte: string }

function resume(comptes: Record<string, number>) {
  return Object.entries(comptes)
    .map(([cle, n]) => `${n} ${LIBELLES[cle] ?? cle}`)
    .join(', ')
}

export default function Sauvegarde() {
  const [code, setCode] = useState('')
  const [fichier, setFichier] = useState<File | null>(null)
  const [confirmation, setConfirmation] = useState('')
  const [enCours, setEnCours] = useState<'sauvegarde' | 'restauration' | null>(null)
  const [msgSauvegarde, setMsgSauvegarde] = useState<Message | null>(null)
  const [msgRestauration, setMsgRestauration] = useState<Message | null>(null)
  const inputFichier = useRef<HTMLInputElement>(null)
  const router = useRouter()

  const telecharger = async () => {
    setMsgSauvegarde(null)
    setEnCours('sauvegarde')
    try {
      const res = await fetch('/api/sauvegarde', { method: 'POST', headers: { 'x-code': code } })
      if (!res.ok) {
        const j = await res.json().catch(() => null)
        setMsgSauvegarde({ ok: false, texte: j?.message ?? 'Erreur lors de la sauvegarde.' })
        return
      }
      const nom = res.headers.get('x-nom-fichier') ?? 'sauvegarde.json.gz'
      const comptes = JSON.parse(res.headers.get('x-comptes') ?? '{}')
      const url = URL.createObjectURL(await res.blob())
      const a = document.createElement('a')
      a.href = url
      a.download = nom
      document.body.appendChild(a)
      a.click()
      a.remove()
      URL.revokeObjectURL(url)
      setMsgSauvegarde({ ok: true, texte: `Sauvegarde téléchargée (${nom}) : ${resume(comptes)}.` })
    } catch {
      setMsgSauvegarde({ ok: false, texte: 'Erreur de connexion pendant la sauvegarde.' })
    } finally {
      setEnCours(null)
    }
  }

  const restaurer = async () => {
    if (!fichier) return
    const confirme = window.confirm(
      'Cette action REMPLACE toutes les données actuelles du site par celles du fichier. Tout ce qui a été saisi depuis cette sauvegarde sera perdu. Continuer ?'
    )
    if (!confirme) return

    setMsgRestauration(null)
    setEnCours('restauration')
    try {
      const res = await fetch('/api/restauration', {
        method: 'POST',
        headers: {
          'x-code': code,
          'x-confirmation': confirmation,
          'content-type': 'application/octet-stream',
        },
        body: await fichier.arrayBuffer(),
      })
      const j = await res.json().catch(() => null)
      if (!res.ok || !j?.ok) {
        setMsgRestauration({ ok: false, texte: j?.message ?? 'Erreur lors de la restauration.' })
        return
      }
      setMsgRestauration({ ok: true, texte: `Restauration terminée : ${resume(j.comptes ?? {})}.` })
      setFichier(null)
      setConfirmation('')
      if (inputFichier.current) inputFichier.current.value = ''
      router.refresh()
    } catch {
      setMsgRestauration({ ok: false, texte: 'Erreur de connexion pendant la restauration.' })
    } finally {
      setEnCours(null)
    }
  }

  const peutRestaurer = !!fichier && confirmation === 'RESTAURER' && code !== '' && enCours === null

  return (
    <div className="max-w-xl mt-3 space-y-6">
      <div className="space-y-2">
        <label className="block text-sm font-medium text-[#1A1A1A]">Code de sécurité</label>
        <input
          type="password"
          value={code}
          onChange={(e) => setCode(e.target.value)}
          placeholder="Code défini dans Vercel (SAUVEGARDE_CODE)"
          className={champClass}
          autoComplete="off"
        />
        <p className="text-xs text-[#ADA695]">
          Demandé pour toute sauvegarde ou restauration : il évite que quelqu’un d’autre puisse télécharger ou
          effacer les données.
        </p>
      </div>

      <div className="rounded-xl border border-[#EAE4D9] bg-white p-4 space-y-3">
        <h3 className="text-base font-semibold text-[#1A1A1A]">Télécharger une sauvegarde</h3>
        <p className="text-sm text-[#ADA695]">
          Un seul fichier avec tout le contenu du site : colis, mouvements, références, inventaires, historique et
          personnes. À conserver dans un dossier sécurisé de la société.
        </p>
        <button
          onClick={telecharger}
          disabled={enCours !== null || code === ''}
          className="px-5 py-3 rounded-xl bg-[#005B9E] text-white font-semibold text-base active:scale-[0.98] transition disabled:opacity-40"
        >
          {enCours === 'sauvegarde' ? '...' : 'Télécharger la sauvegarde'}
        </button>
        {msgSauvegarde && (
          <p className={`text-sm font-medium ${msgSauvegarde.ok ? 'text-[#2E7D32]' : 'text-[#C00000]'}`}>
            {msgSauvegarde.texte}
          </p>
        )}
      </div>

      <div className="rounded-xl border border-[#E8C4C4] bg-[#FFFAFA] p-4 space-y-3">
        <h3 className="text-base font-semibold text-[#C00000]">Restaurer une sauvegarde</h3>
        <p className="text-sm text-[#1A1A1A]">
          <strong>Attention :</strong> la restauration remplace toutes les données actuelles du site par celles du
          fichier. Télécharge d’abord une sauvegarde de l’état actuel si tu as un doute. Seule une sauvegarde du
          même site est acceptée.
        </p>
        <input
          ref={inputFichier}
          type="file"
          accept=".gz,.json"
          onChange={(e) => setFichier(e.target.files?.[0] ?? null)}
          className="block w-full text-sm text-[#1A1A1A]"
        />
        <input
          value={confirmation}
          onChange={(e) => setConfirmation(e.target.value)}
          placeholder="Tape RESTAURER pour confirmer"
          className={champClass}
          autoComplete="off"
        />
        <button
          onClick={restaurer}
          disabled={!peutRestaurer}
          className="px-5 py-3 rounded-xl bg-[#C00000] text-white font-semibold text-base active:scale-[0.98] transition disabled:opacity-40"
        >
          {enCours === 'restauration' ? 'Restauration en cours...' : 'Restaurer cette sauvegarde'}
        </button>
        {msgRestauration && (
          <p className={`text-sm font-medium ${msgRestauration.ok ? 'text-[#2E7D32]' : 'text-[#C00000]'}`}>
            {msgRestauration.texte}
          </p>
        )}
      </div>
    </div>
  )
}
