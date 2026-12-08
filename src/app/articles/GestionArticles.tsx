'use client'

import { useMemo, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import {
  modifierReference,
  supprimerReference,
  definirFamille,
  retirerFamille,
  type ReferenceCatalogueInfo,
} from '@/lib/reference-actions'
import { extrairePrefixe, familleEffective } from '@/lib/famille'

const champClass =
  'w-full min-w-0 px-3 py-2 text-base rounded-lg border border-[#D9D2C4] bg-white text-[#1A1A1A] placeholder-[#ADA695] focus:outline-none focus:border-[#005B9E] focus:ring-2 focus:ring-[#005B9E]/20'

const PAS = 50

type Message = { ok: boolean; message: string }
type Filtre = 'tous' | 'seuls' | 'manuelles'

type Article = ReferenceCatalogueInfo & {
  fam: string // famille réellement utilisée (choisie à la main, sinon automatique)
  manuelle: boolean
}

/* ------------------------------------------------------------------ */
/* Une ligne d'article, avec son panneau de modification              */
/* ------------------------------------------------------------------ */

function LigneArticle({
  article,
  nbDansFamille,
  coche,
  ouvert,
  onCocher,
  onOuvrir,
  onSupprimee,
}: {
  article: Article
  nbDansFamille: number
  coche: boolean
  ouvert: boolean
  onCocher: () => void
  onOuvrir: () => void
  onSupprimee: (message: string) => void
}) {
  const [libelle, setLibelle] = useState(article.libelle)
  const [emplacement, setEmplacement] = useState(article.emplacement ?? '')
  const [service, setService] = useState(article.service ?? '')
  const [famille, setFamille] = useState(article.famille ?? '')
  const [majColis, setMajColis] = useState(true)
  const [resultat, setResultat] = useState<Message | null>(null)
  const [isPending, startTransition] = useTransition()
  const router = useRouter()

  const enInventaire = !!article.emplacement
  const libelleModifie = libelle.trim() !== article.libelle
  const familleAuto = extrairePrefixe(article.code)

  const enregistrer = () => {
    setResultat(null)
    startTransition(async () => {
      const r = await modifierReference({
        code: article.code,
        libelle,
        emplacement,
        service,
        majColis,
        famille,
      })
      setResultat(r)
      if (r.ok) router.refresh()
    })
  }

  const supprimer = () => {
    const confirme = window.confirm(
      `Supprimer définitivement l'article ${article.code} (${article.libelle}) du catalogue ?\n\nLes colis déjà sortis et l'historique ne sont pas touchés.`
    )
    if (!confirme) return
    setResultat(null)
    startTransition(async () => {
      const r = await supprimerReference(article.code)
      if (r.ok) {
        onSupprimee(r.message)
        router.refresh()
      } else {
        setResultat(r)
      }
    })
  }

  return (
    <div
      className={`rounded-xl border bg-white p-3 ${
        coche ? 'border-[#005B9E] ring-1 ring-[#005B9E]/30' : 'border-[#EAE4D9]'
      }`}
    >
      <div className="flex items-start gap-3">
        <input
          type="checkbox"
          checked={coche}
          onChange={onCocher}
          aria-label={`Sélectionner ${article.code}`}
          className="mt-1 h-5 w-5 shrink-0 accent-[#005B9E]"
        />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-baseline gap-x-2">
            <span className="text-sm font-bold text-[#1A1A1A]">{article.code}</span>
            {enInventaire ? (
              <span className="text-xs text-[#ADA695]">
                {article.emplacement} · {article.service}
              </span>
            ) : (
              <span className="text-xs text-[#ADA695]">hors inventaire tournant</span>
            )}
          </div>
          <p className="text-sm text-[#1A1A1A] break-words">{article.libelle}</p>
          {enInventaire && (
            <p className="text-xs mt-1">
              <span className="text-[#ADA695]">Famille </span>
              <span className="font-semibold text-[#1A1A1A]">{article.fam}</span>
              <span className="text-[#ADA695]">
                {' '}
                · {nbDansFamille === 1 ? 'seul' : `${nbDansFamille} articles`}
              </span>
              {article.manuelle && (
                <span className="ml-2 rounded bg-[#FFF1D6] px-1.5 py-0.5 text-[10px] font-semibold text-[#7A5600]">
                  choisie
                </span>
              )}
            </p>
          )}
        </div>
        <button
          type="button"
          onClick={onOuvrir}
          className="shrink-0 px-3 py-1.5 text-sm font-semibold rounded-lg border border-[#D9D2C4] text-[#1A1A1A] bg-white active:scale-[0.98]"
        >
          {ouvert ? 'Fermer' : 'Modifier'}
        </button>
      </div>

      {ouvert && (
        <div className="mt-3 pt-3 border-t border-[#EAE4D9] space-y-2">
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
              className={`${champClass} flex-1`}
            />
            <select
              value={service}
              onChange={(e) => setService(e.target.value)}
              className={`${champClass.replace('w-full', '')} w-28 shrink-0`}
            >
              <option value="">Service</option>
              <option value="CLO">CLO</option>
              <option value="NEG">NEG</option>
              <option value="PLA">PLA</option>
            </select>
          </div>

          <div>
            <input
              value={famille}
              onChange={(e) => setFamille(e.target.value.toUpperCase())}
              placeholder={`Famille (vide = automatique : ${familleAuto})`}
              className={champClass}
            />
            <p className="text-xs text-[#ADA695] mt-1">
              Vide, l&apos;article suit sa famille automatique ({familleAuto}).
            </p>
          </div>

          {libelleModifie && (
            <label className="flex items-center gap-2 text-xs text-[#1A1A1A]">
              <input type="checkbox" checked={majColis} onChange={(e) => setMajColis(e.target.checked)} />
              Mettre aussi à jour la désignation des colis déjà en stock
            </label>
          )}

          <div className="flex flex-wrap items-center gap-3">
            <button
              onClick={enregistrer}
              disabled={isPending}
              className="px-4 py-2 text-sm font-semibold rounded-lg bg-[#1A1A1A] text-white active:scale-[0.98] disabled:opacity-50"
            >
              {isPending ? '...' : 'Enregistrer'}
            </button>
            <button
              onClick={supprimer}
              disabled={isPending}
              className="px-4 py-2 text-sm font-semibold rounded-lg border border-[#C00000] text-[#C00000] bg-white active:scale-[0.98] disabled:opacity-50"
            >
              Supprimer
            </button>
            {resultat && (
              <p
                className={`w-full text-sm font-medium ${resultat.ok ? 'text-[#2E7D32]' : 'text-[#C00000]'}`}
              >
                {resultat.message}
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* La liste complète                                                   */
/* ------------------------------------------------------------------ */

export default function GestionArticles({ references }: { references: ReferenceCatalogueInfo[] }) {
  const [terme, setTerme] = useState('')
  const [filtre, setFiltre] = useState<Filtre>('tous')
  const [limite, setLimite] = useState(PAS)
  const [selection, setSelection] = useState<Set<string>>(new Set())
  const [ouvertCode, setOuvertCode] = useState<string | null>(null)
  const [nomFamille, setNomFamille] = useState('')
  const [message, setMessage] = useState<Message | null>(null)
  const [isPending, startTransition] = useTransition()
  const router = useRouter()

  const articles: Article[] = useMemo(
    () =>
      references.map((r) => ({
        ...r,
        fam: familleEffective(r),
        manuelle: !!r.famille?.trim(),
      })),
    [references]
  )

  // Taille de chaque famille = nombre d'articles de l'inventaire tournant qui la composent
  // (seuls les articles avec un emplacement sont tirés dans les inventaires).
  const tailleFamille = useMemo(() => {
    const m = new Map<string, number>()
    for (const a of articles) {
      if (a.emplacement) m.set(a.fam, (m.get(a.fam) ?? 0) + 1)
    }
    return m
  }, [articles])

  const resultats = useMemo(() => {
    const jetons = terme.toLowerCase().split(/\s+/).filter(Boolean)
    return articles.filter((a) => {
      if (filtre === 'seuls' && !(a.emplacement && (tailleFamille.get(a.fam) ?? 0) === 1)) return false
      if (filtre === 'manuelles' && !a.manuelle) return false
      const texte = `${a.code} ${a.libelle} ${a.emplacement ? a.fam : ''}`.toLowerCase()
      return jetons.every((j) => texte.includes(j))
    })
  }, [articles, terme, filtre, tailleFamille])

  const affiches = resultats.slice(0, limite)

  // Suggestions de noms de famille : celles déjà choisies + celles des articles cochés
  const suggestions = useMemo(() => {
    const s = new Set<string>()
    for (const a of articles) if (a.manuelle) s.add(a.fam)
    for (const a of articles) if (selection.has(a.code)) s.add(a.fam)
    return Array.from(s).sort()
  }, [articles, selection])

  const basculer = (code: string) =>
    setSelection((ancienne) => {
      const n = new Set(ancienne)
      if (n.has(code)) n.delete(code)
      else n.add(code)
      return n
    })

  const toutCocherAffiches = () =>
    setSelection((ancienne) => {
      const n = new Set(ancienne)
      affiches.forEach((a) => n.add(a.code))
      return n
    })

  const executer = (action: () => Promise<Message>) => {
    setMessage(null)
    startTransition(async () => {
      const r = await action()
      setMessage(r)
      if (r.ok) {
        setSelection(new Set())
        setNomFamille('')
        router.refresh()
      }
    })
  }

  const nbCoches = selection.size
  const codes = Array.from(selection)

  return (
    <section className="mt-6">
      <div className="flex flex-col gap-2 sm:flex-row">
        <input
          value={terme}
          onChange={(e) => {
            setTerme(e.target.value)
            setLimite(PAS)
          }}
          placeholder="Rechercher un code, un libellé ou une famille"
          className="w-full sm:flex-1 min-w-0 px-4 py-3 text-base rounded-xl border border-[#D9D2C4] bg-white text-[#1A1A1A] placeholder-[#ADA695] focus:outline-none focus:border-[#005B9E] focus:ring-2 focus:ring-[#005B9E]/20"
        />
        <select
          value={filtre}
          onChange={(e) => {
            setFiltre(e.target.value as Filtre)
            setLimite(PAS)
          }}
          className="w-full sm:w-auto shrink-0 px-3 py-3 text-base rounded-xl border border-[#D9D2C4] bg-white text-[#1A1A1A]"
        >
          <option value="tous">Tous</option>
          <option value="seuls">Seuls dans leur famille</option>
          <option value="manuelles">Familles choisies</option>
        </select>
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-sm text-[#ADA695]">
        <span>
          {resultats.length} article{resultats.length > 1 ? 's' : ''}
          {resultats.length !== articles.length && ` sur ${articles.length}`}
        </span>
        <span className="flex gap-3">
          {affiches.length > 0 && (
            <button type="button" onClick={toutCocherAffiches} className="font-semibold text-[#005B9E]">
              Cocher les {affiches.length} affichés
            </button>
          )}
          {nbCoches > 0 && (
            <button type="button" onClick={() => setSelection(new Set())} className="font-semibold text-[#005B9E]">
              Tout décocher
            </button>
          )}
        </span>
      </div>

      {message && (
        <p className={`mt-3 text-sm font-medium ${message.ok ? 'text-[#2E7D32]' : 'text-[#C00000]'}`}>
          {message.message}
        </p>
      )}

      <div className="mt-3 space-y-2">
        {affiches.map((a) => (
          <LigneArticle
            key={a.code}
            article={a}
            nbDansFamille={tailleFamille.get(a.fam) ?? 1}
            coche={selection.has(a.code)}
            ouvert={ouvertCode === a.code}
            onCocher={() => basculer(a.code)}
            onOuvrir={() => setOuvertCode(ouvertCode === a.code ? null : a.code)}
            onSupprimee={(m) => {
              setMessage({ ok: true, message: m })
              setSelection((s) => {
                const n = new Set(s)
                n.delete(a.code)
                return n
              })
              setOuvertCode(null)
            }}
          />
        ))}

        {resultats.length === 0 && <p className="text-sm text-[#ADA695]">Aucun article trouvé.</p>}

        {resultats.length > affiches.length && (
          <button
            type="button"
            onClick={() => setLimite((l) => l + PAS)}
            className="w-full py-3 rounded-xl border border-[#D9D2C4] bg-white text-[#1A1A1A] font-semibold text-base active:scale-[0.98]"
          >
            Afficher {Math.min(PAS, resultats.length - affiches.length)} de plus
          </button>
        )}
      </div>

      {/* Barre de regroupement : collée en bas de l'écran dès qu'un article est coché */}
      {nbCoches > 0 && (
        <div className="sticky bottom-0 mt-4 -mx-4 px-4 py-3 bg-white border-t border-[#D9D2C4] shadow-[0_-4px_12px_rgba(0,0,0,0.06)] space-y-2">
          <p className="text-sm font-semibold text-[#1A1A1A]">
            {nbCoches} article{nbCoches > 1 ? 's' : ''} sélectionné{nbCoches > 1 ? 's' : ''}
          </p>
          <input
            list="familles-suggerees"
            value={nomFamille}
            onChange={(e) => setNomFamille(e.target.value.toUpperCase())}
            placeholder="Nom de la famille (ex : EPBSLB)"
            className={champClass}
          />
          <datalist id="familles-suggerees">
            {suggestions.map((s) => (
              <option key={s} value={s} />
            ))}
          </datalist>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={isPending || !nomFamille.trim()}
              onClick={() => executer(() => definirFamille({ codes, famille: nomFamille }))}
              className="flex-1 py-3 rounded-xl bg-[#005B9E] text-white font-semibold text-base active:scale-[0.98] disabled:opacity-40"
            >
              {isPending ? '...' : 'Réunir dans cette famille'}
            </button>
            <button
              type="button"
              disabled={isPending}
              onClick={() => executer(() => retirerFamille(codes))}
              className="flex-1 py-3 rounded-xl border border-[#D9D2C4] bg-white text-[#1A1A1A] font-semibold text-base active:scale-[0.98] disabled:opacity-40"
            >
              Remettre en automatique
            </button>
          </div>
        </div>
      )}
    </section>
  )
}
