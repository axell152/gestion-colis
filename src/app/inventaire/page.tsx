import Link from 'next/link'
import { dernierInventaire, historiqueInventaires, listerUtilisateurs } from '@/lib/inventaire-actions'
import BoutonGenerer from './BoutonGenerer'
import AjouterLigneManuelle from './AjouterLigneManuelle'
import BoutonImprimer from './BoutonImprimer'
import SelectionneurCompteur from './SelectionneurCompteur'
import RechercheProduit from './RechercheProduit'
import FeuilleInventaire from './FeuilleInventaire'
import { surstockParCode } from '@/lib/surstock'
import { libelleDepot } from '@/lib/site'

export const dynamic = 'force-dynamic'

// Le titre de la page devient le nom proposé par défaut quand on enregistre la feuille en PDF
export async function generateMetadata() {
  return { title: `Inventaire tournant - ${libelleDepot()}` }
}

export default async function InventairePage() {
  const inventaire = await dernierInventaire()
  const historique = await historiqueInventaires()
  const utilisateurs = await listerUtilisateurs()
  const depot = libelleDepot()
  const surstock = inventaire ? await surstockParCode(inventaire.lignes.map((l) => l.code)) : {}

  return (
    <main className="max-w-6xl mx-auto px-4 py-6 space-y-6">
      <div className="print:hidden">
        <h1 className="text-xl font-bold text-[#1A1A1A]">Inventaire tournant</h1>
        <p className="text-sm text-[#ADA695]">{depot}</p>
      </div>

      <div className="flex flex-wrap items-center gap-3 print:hidden">
        <BoutonGenerer dejaUnInventaire={inventaire !== null} />
        {inventaire && (
          <>
            <BoutonImprimer
              mode="comptage"
              titre={`Inventaire tournant - ${depot} - ${inventaire.date.toISOString().slice(0, 10)} - comptage`}
            >
              🖨️ Imprimer pour le comptage
            </BoutonImprimer>
            <BoutonImprimer
              mode="regule"
              titre={`Inventaire tournant - ${depot} - ${inventaire.date.toISOString().slice(0, 10)} - régularisation`}
            >
              📄 Imprimer pour la régularisation
            </BoutonImprimer>
          </>
        )}
      </div>

      {inventaire && (
        <div className="print:hidden">
          <SelectionneurCompteur
            inventaireId={inventaire.id}
            compteurActuel={inventaire.compteParNom}
            utilisateurs={utilisateurs}
          />
        </div>
      )}

      <div className="print:hidden">
        <AjouterLigneManuelle />
      </div>

      {inventaire && (
        <div className="space-y-2">
          <p className="text-sm text-[#ADA695] print:hidden">
            Généré le {inventaire.date.toLocaleDateString('fr-FR')} — {inventaire.lignes.length} référence(s)
          </p>
          <FeuilleInventaire inventaire={inventaire} depot={depot} surstock={surstock} />
        </div>
      )}

      {historique.length > 1 && (
        <div className="space-y-2 print:hidden">
          <h2 className="text-base font-semibold text-[#1A1A1A]">Historique des inventaires</h2>
          <ul className="divide-y divide-[#F5F1EA] rounded-xl border border-[#EAE4D9]">
            {historique.slice(1).map((inv) => (
              <li key={inv.id} className="px-3 py-2 text-sm">
                <Link
                  href={`/inventaire/historique/${inv.id}`}
                  className="flex justify-between hover:text-[#005B9E]"
                >
                  <span>{inv.date.toLocaleDateString('fr-FR')}</span>
                  <span className="text-[#ADA695]">{inv.lignes.length} référence(s)</span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="space-y-2 print:hidden">
        <h2 className="text-base font-semibold text-[#1A1A1A]">Rechercher un produit compté</h2>
        <RechercheProduit />
      </div>
    </main>
  )
}
