/**
 * Site (dépôt) sur lequel tourne ce déploiement : défini par la variable Vercel SITE_INVENTAIRE.
 * Sans variable, c'est Graveson (comportement d'origine).
 */
export type Site = 'saint-priest' | 'graveson'

export function siteCourant(): Site {
  return process.env.SITE_INVENTAIRE === 'saint-priest' ? 'saint-priest' : 'graveson'
}

/** Libellé affiché sur les écrans et les feuilles imprimées. */
export function libelleDepot(site: Site = siteCourant()): string {
  return site === 'saint-priest' ? 'Dépôt Saint-Priest' : 'Dépôt Graveson'
}
