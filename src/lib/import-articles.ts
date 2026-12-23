// Règles de l'import Excel des articles (sans accès à la base, donc testables).
// Case vide = valeur inchangée ; "-" = effacer (emplacement, service, famille).
// En mode « remplacer » (CEGID fait foi), une case vide efface l'emplacement et le service,
// et les articles absents du fichier sont proposés à la suppression.

export type Champs = { libelle: string; emplacement: string | null; service: string | null; famille: string | null }
export type Article = Champs & { code: string }
export type LigneImport = { ligne: number; code: string } & Partial<Record<keyof Champs, string>>

export function planifierImport(existants: Article[], lignes: LigneImport[], remplacer = false) {
  const parCode = new Map(existants.map((a) => [a.code.toUpperCase(), a]))
  const vus = new Set<string>()
  const creations: Article[] = []
  const modifications: { avant: Article; apres: Article }[] = []
  const erreurs: string[] = []
  let inchanges = 0

  for (const l of lignes) {
    const code = l.code.trim().toUpperCase()
    const refuser = (raison: string) => erreurs.push(`Ligne ${l.ligne}${code ? ` (${code})` : ''} : ${raison}`)
    if (!code) { refuser('code manquant'); continue }
    if (/\s/.test(code)) { refuser('le code contient un espace'); continue }
    if (vus.has(code)) { refuser('code présent deux fois dans le fichier'); continue }
    vus.add(code)

    const avant = parCode.get(code)
    const lire = (saisie: string | undefined, actuel: string | null, videEfface = false) => {
      if (videEfface && saisie !== undefined && !saisie.trim()) return null
      const v = (saisie ?? '').trim()
      return v === '' ? actuel : v === '-' ? null : v.toUpperCase().replace(/\s+/g, ' ')
    }
    const libelle = (l.libelle ?? '').trim() || avant?.libelle || ''
    const emplacement = lire(l.emplacement, avant?.emplacement ?? null, remplacer)
    // Sans emplacement, pas de service (même règle que la saisie à la main)
    const service = emplacement ? lire(l.service, avant?.service ?? null, remplacer) : null
    const famille = lire(l.famille, avant?.famille ?? null)?.replace(/ /g, '-') ?? null

    if (!libelle || libelle === '-') { refuser('libellé manquant'); continue }
    const lieuModifie = !avant || emplacement !== avant.emplacement || service !== avant.service
    if (lieuModifie && emplacement && !['CLO', 'NEG', 'PLA'].includes(service ?? '')) {
      refuser('avec un emplacement, le service doit être CLO, NEG ou PLA'); continue
    }
    if (famille && famille !== avant?.famille && !/^[A-Z0-9._-]{1,40}$/.test(famille)) {
      refuser('nom de famille invalide'); continue
    }

    const apres = { code: avant?.code ?? code, libelle, emplacement, service, famille }
    if (!avant) creations.push(apres)
    else if ((['libelle', 'emplacement', 'service', 'famille'] as const).some((c) => apres[c] !== avant[c]))
      modifications.push({ avant, apres })
    else inchanges++
  }
  // Une ligne refusée reste « présente » : son article n'est pas supprimé
  const suppressions = remplacer && vus.size > 0 ? existants.filter((a) => !vus.has(a.code.toUpperCase())) : []
  return { creations, modifications, suppressions, erreurs, inchanges }
}
