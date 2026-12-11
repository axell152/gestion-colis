'use client'

import { useMemo, useState } from 'react'

type Props = {
  emplacements: string[]
  depot: string
  date: string
}

const champClass =
  'w-full rounded-lg border border-[#D9D2C4] bg-white px-3 py-2 text-base text-[#1A1A1A] focus:border-[#005B9E] focus:outline-none focus:ring-2 focus:ring-[#005B9E]/20'

function extraireZone(emplacement: string) {
  return emplacement.trim().split(/\s+/)[0] || 'Sans zone'
}

function extraireNumero(emplacement: string): number | null {
  const morceaux = emplacement.trim().split(/\s+/)
  if (morceaux.length < 2) return null
  const valeur = morceaux[morceaux.length - 1]
  return /^\d+$/.test(valeur) ? Number(valeur) : null
}

export default function ImpressionSelectionFinAnnee({ emplacements, depot, date }: Props) {
  const zones = useMemo(
    () => Array.from(new Set(emplacements.filter(Boolean).map(extraireZone))).sort((a, b) =>
      a.localeCompare(b, 'fr', { numeric: true, sensitivity: 'base' }),
    ),
    [emplacements],
  )
  const [zone, setZone] = useState(zones[0] ?? '')
  const [debut, setDebut] = useState('')
  const [fin, setFin] = useState('')
  const [erreur, setErreur] = useState('')

  const imprimer = (mode: 'comptage' | 'regule') => {
    setErreur('')
    if (!zone) {
      setErreur('Aucune zone disponible dans cet inventaire.')
      return
    }

    const numeroDebut = debut.trim() === '' ? null : Number(debut)
    const numeroFin = fin.trim() === '' ? null : Number(fin)
    if ((numeroDebut !== null && (!Number.isInteger(numeroDebut) || numeroDebut < 0)) ||
        (numeroFin !== null && (!Number.isInteger(numeroFin) || numeroFin < 0))) {
      setErreur('Les bornes doivent être des nombres entiers positifs.')
      return
    }
    if (numeroDebut !== null && numeroFin !== null && numeroDebut > numeroFin) {
      setErreur('La borne « de » doit être inférieure ou égale à la borne « à ».')
      return
    }

    const lignes = Array.from(document.querySelectorAll<HTMLTableRowElement>('[data-inv-row="true"]'))
    let nombreVisible = 0
    for (const ligne of lignes) {
      const emplacement = ligne.dataset.emplacement ?? ''
      const numero = extraireNumero(emplacement)
      const correspondZone = (ligne.dataset.zone ?? '') === zone
      const correspondDebut = numeroDebut === null || (numero !== null && numero >= numeroDebut)
      const correspondFin = numeroFin === null || (numero !== null && numero <= numeroFin)
      const visible = correspondZone && correspondDebut && correspondFin
      ligne.style.display = visible ? '' : 'none'
      if (visible) nombreVisible++
    }

    for (const entete of Array.from(document.querySelectorAll<HTMLTableRowElement>('[data-inv-zone]'))) {
      entete.style.display = entete.dataset.invZone === zone ? '' : 'none'
    }

    if (nombreVisible === 0) {
      for (const ligne of lignes) ligne.style.display = ''
      for (const entete of Array.from(document.querySelectorAll<HTMLTableRowElement>('[data-inv-zone]'))) entete.style.display = ''
      setErreur('Aucune référence ne correspond à cette zone et à ces bornes. Vérifie les numéros saisis.')
      return
    }

    const compteur = document.querySelector<HTMLElement>('[data-inv-count]')
    const ancienCompteur = compteur?.textContent ?? ''
    if (compteur) compteur.textContent = `${nombreVisible} référence${nombreVisible > 1 ? 's' : ''}`

    const ancienTitre = document.title
    const borneTitre = debut || fin
      ? ` - ${zone} ${debut || 'début'} à ${zone} ${fin || 'fin'}`
      : ` - ${zone}`
    document.title = `Inventaire fin d'année - ${depot} - ${date}${borneTitre} - ${mode}`
    document.body.dataset.impression = mode

    const nettoyer = () => {
      for (const ligne of lignes) ligne.style.display = ''
      for (const entete of Array.from(document.querySelectorAll<HTMLTableRowElement>('[data-inv-zone]'))) entete.style.display = ''
      if (compteur) compteur.textContent = ancienCompteur
      delete document.body.dataset.impression
      document.title = ancienTitre
      window.removeEventListener('afterprint', nettoyer)
    }
    window.addEventListener('afterprint', nettoyer)
    window.print()
  }

  return (
    <div className="w-full space-y-3 rounded-xl border border-[#EAE4D9] bg-[#FAF8F4] p-3">
      <div>
        <p className="text-sm font-semibold text-[#1A1A1A]">Choisir les emplacements à imprimer</p>
        <p className="mt-1 text-xs text-[#6B7280]">
          Choisis une zone, puis indique éventuellement une plage de numéros. Laisse les bornes vides pour imprimer toute la zone.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <label className="text-sm font-medium text-[#374151]">
          Zone
          <select className={`${champClass} mt-1`} value={zone} onChange={(e) => setZone(e.target.value)}>
            {zones.map((item) => <option key={item} value={item}>{item}</option>)}
          </select>
        </label>
        <label className="text-sm font-medium text-[#374151]">
          De (numéro)
          <input className={`${champClass} mt-1`} type="number" min="0" step="1" inputMode="numeric" placeholder="Ex. 100" value={debut} onChange={(e) => setDebut(e.target.value)} />
        </label>
        <label className="text-sm font-medium text-[#374151]">
          À (numéro)
          <input className={`${champClass} mt-1`} type="number" min="0" step="1" inputMode="numeric" placeholder="Ex. 190" value={fin} onChange={(e) => setFin(e.target.value)} />
        </label>
      </div>

      <p className="rounded-lg bg-white px-3 py-2 text-sm text-[#153B59]">
        Sélection : <strong>{zone || '—'}</strong>{debut || fin ? <> — de <strong>{debut || 'début'}</strong> à <strong>{fin || 'fin'}</strong></> : ' — toute la zone'}
      </p>

      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={() => imprimer('comptage')} className="rounded-xl bg-[#005B9E] px-4 py-3 text-sm font-semibold text-white active:scale-[0.98]">
          🖨️ Imprimer cette sélection (comptage)
        </button>
        <button type="button" onClick={() => imprimer('regule')} className="rounded-xl border border-[#1A1A1A] bg-white px-4 py-3 text-sm font-semibold text-[#1A1A1A] active:scale-[0.98]">
          📄 Imprimer cette sélection (régularisation)
        </button>
      </div>
      {erreur && <p role="alert" className="text-sm font-medium text-[#C00000]">{erreur}</p>}
    </div>
  )
}
