/**
 * Convention de numérotation des colis : la lettre de la finition (E, B, G, A, N, X)
 * suivie de chiffres, par exemple B046 pour un colis Blanc. C'est aussi ce que le Dispatch
 * utilise pour proposer les « prochains numéros ».
 */

export function numeroInhabituel(numero: string, finition: string): boolean {
  return !new RegExp(`^${finition}\\d+$`, 'i').test(numero)
}

export function formatAttendu(finition: string): string {
  return `${finition} suivi de chiffres, ex. ${finition}001`
}

export function messageNumeroInhabituel(numeros: string[], finition: string): string {
  const liste = numeros.map((n) => `« ${n} »`).join(', ')
  return numeros.length === 1
    ? `Numéro inhabituel : ${liste}. Pour cette référence, le numéro devrait être ${formatAttendu(finition)}.`
    : `Numéros inhabituels : ${liste}. Pour cette référence, les numéros devraient être ${formatAttendu(finition)}.`
}
