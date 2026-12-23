'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { importerArticles } from '@/lib/import-actions'
import type { Article, LigneImport } from '@/lib/import-articles'
import { creerExcel, lireCsv, lireExcel } from './excel'

type Bilan = Awaited<ReturnType<typeof importerArticles>>

export default function ImportExcel({ articles }: { articles: Article[] }) {
  const [lignes, setLignes] = useState<LigneImport[] | null>(null)
  const [bilan, setBilan] = useState<Bilan | null>(null)
  const [fait, setFait] = useState(false)
  const [majColis, setMajColis] = useState(true)
  const [erreur, setErreur] = useState('')
  const [isPending, startTransition] = useTransition()
  const router = useRouter()

  const telecharger = async () => {
    const url = URL.createObjectURL(new Blob([await creerExcel(articles)]))
    const lien = document.createElement('a')
    lien.href = url
    lien.download = 'articles.xlsx'
    lien.click()
    URL.revokeObjectURL(url)
  }

  const choisir = (fichier: File) => {
    setBilan(null); setFait(false); setLignes(null); setErreur('')
    startTransition(async () => {
      try {
        const contenu = await fichier.arrayBuffer()
        const lues = /\.csv$/i.test(fichier.name) ? lireCsv(contenu) : await lireExcel(contenu)
        setLignes(lues)
        setBilan(await importerArticles(lues, false, false))
      } catch (e) {
        setErreur(e instanceof Error ? e.message : 'Fichier illisible.')
      }
    })
  }

  const appliquer = () =>
    startTransition(async () => {
      if (!lignes) return
      const r = await importerArticles(lignes, true, majColis)
      setBilan(r)
      if (r.ok) { setFait(true); setLignes(null); router.refresh() }
    })

  return (
    <div className="mt-3 space-y-3 text-sm text-[#1A1A1A]">
      <p>
        Téléchargez la liste, modifiez-la dans Excel, puis importez-la. Une case vide ne change rien, « - » efface
        l’emplacement, le service ou la famille. Les articles absents du fichier sont conservés.
      </p>
      <button type="button" onClick={telecharger} className="px-4 py-2 font-semibold rounded-lg border border-[#D9D2C4]">
        Télécharger la liste (.xlsx)
      </button>
      <label className="block">
        <span className="font-semibold">Fichier à importer (.xlsx ou .csv)</span>
        <input
          type="file"
          accept=".xlsx,.csv"
          disabled={isPending}
          onChange={(e) => { const f = e.target.files?.[0]; if (f) choisir(f); e.target.value = '' }}
          className="mt-1 block w-full"
        />
      </label>

      {isPending && <p>Traitement en cours…</p>}
      {erreur && <p className="text-[#C00000] font-medium">{erreur}</p>}
      {bilan && !bilan.ok && <p className="text-[#C00000] font-medium">{bilan.message}</p>}
      {bilan?.ok && (
        <div className="space-y-2">
          <p className="font-semibold">
            {fait ? 'Import terminé' : 'Aperçu, rien n’est encore modifié'} : {bilan.nbCreations} ajout(s),{' '}
            {bilan.nbModifications} modification(s), {bilan.inchanges} inchangé(s), {bilan.erreurs.length} ligne(s)
            ignorée(s).
          </p>
          {bilan.erreurs.length > 0 && (
            <ul className="max-h-40 overflow-auto text-[#C00000]">
              {bilan.erreurs.map((m) => <li key={m}>{m}</li>)}
            </ul>
          )}
          {!fait && bilan.nbCreations + bilan.nbModifications > 0 && (
            <>
              <label className="flex items-center gap-2">
                <input type="checkbox" checked={majColis} onChange={(e) => setMajColis(e.target.checked)} />
                Mettre aussi à jour la désignation des colis en stock
              </label>
              <button
                type="button"
                onClick={appliquer}
                disabled={isPending || !lignes}
                className="px-4 py-2 font-semibold rounded-lg bg-[#005B9E] text-white disabled:opacity-50"
              >
                Appliquer les changements
              </button>
            </>
          )}
        </div>
      )}
    </div>
  )
}
