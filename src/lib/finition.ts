export const FINITIONS = {
  E: 'Brut',
  B: 'Blanc',
  G: 'Gris',
  A: 'Anodisé',
  N: 'Noir',
  X: 'Autre',
} as const

export type FinitionCode = keyof typeof FINITIONS

/**
 * Déduit le code de finition à partir de la référence.
 * - Dernière lettre connue : "EPPO426E" -> "E" (Brut), "EPL4029B" -> "B" (Blanc)
 * - Référence finissant par un chiffre = produit brut : "EPTRANU4" -> "E" (Brut)
 * - Toute autre lettre finale (ex: "EPECA4LU" -> "U") -> "X" (Autre) : le colis est quand même possible
 *   et apparaît dans la catégorie "Autre" du dispatch.
 */
export function deduireFinition(reference: string): FinitionCode {
  const ref = reference.trim().toUpperCase()
  const dernierCaractere = ref.slice(-1)

  // Produits bruts sans lettre de finition (ex: EPTRANU4, EPTRANU2)
  if (/\d/.test(dernierCaractere)) {
    return 'E'
  }

  if (dernierCaractere in FINITIONS && dernierCaractere !== 'X') {
    return dernierCaractere as FinitionCode
  }

  // Lettre finale inconnue (ou "X") -> catégorie "Autre"
  return 'X'
}

export function libelleFinition(code: FinitionCode): string {
  return FINITIONS[code]
}
