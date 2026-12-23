// Compare l'inventaire en cours au catalogue (sans accès à la base, donc testable).
// Les quantités ne sont jamais modifiées.

type Ref = { code: string; libelle: string; emplacement: string | null; service: string | null }
type Ligne = Ref & { id: string; ordre: number; quantiteComptee: number | null; quantiteDispo: number | null }

const comparer = (a: string, b: string) => a.localeCompare(b, 'fr', { numeric: true, sensitivity: 'base' })
const lieu = (r: Ref) => (r.emplacement ?? 'ZZZ').trim()
const zone = (r: Ref) => lieu(r).split(/\s+/)[0]

export function planifierActualisation(lignes: Ligne[], references: Ref[]) {
  const parCode = new Map(references.map((r) => [r.code.toUpperCase(), r]))
  const presents = new Set(lignes.map((l) => l.code.toUpperCase()))
  const aRetirer: string[] = []
  const gardees: (Ref & { id?: string })[] = []
  let deplacees = 0

  for (const l of lignes) {
    const ref = parCode.get(l.code.toUpperCase())
    // Article supprimé ou sorti de l'inventaire : retiré seulement si rien n'a été saisi
    const sorti = !ref || (!ref.emplacement && !!l.emplacement)
    if (sorti && l.quantiteComptee === null && l.quantiteDispo === null) { aRetirer.push(l.id); continue }
    if (!ref || sorti) { gardees.push(l); continue }
    if (ref.emplacement !== l.emplacement) deplacees++
    gardees.push({ id: l.id, code: l.code, libelle: ref.libelle, emplacement: ref.emplacement, service: ref.service })
  }

  const ajouts = references.filter((r) => r.emplacement && !presents.has(r.code.toUpperCase()))
  const triees: (Ref & { id?: string })[] = [...gardees, ...ajouts].sort(
    (a, b) => comparer(zone(a), zone(b)) || comparer(lieu(a), lieu(b)) || comparer(a.code, b.code)
  )
  return { triees, aRetirer, deplacees, nbAjouts: ajouts.length }
}
