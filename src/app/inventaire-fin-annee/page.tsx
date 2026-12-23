import Link from 'next/link'
import {
  dernierInventaireFinAnnee,
  historiqueInventairesFinAnnee,
  listerUtilisateurs,
} from '@/lib/inventaire-actions'
import BoutonGenererFinAnnee from './BoutonGenererFinAnnee'
import AjouterLigneFinAnnee from './AjouterLigneFinAnnee'
import ImpressionSelectionFinAnnee from './ImpressionSelectionFinAnnee'
import SelectionneurCompteur from '../inventaire/SelectionneurCompteur'
import RechercheProduit from '../inventaire/RechercheProduit'
import FeuilleInventaire from '../inventaire/FeuilleInventaire'
import { surstockParCode } from '@/lib/surstock'
import { libelleDepot } from '@/lib/site'
import FiltreZoneFinAnnee from './FiltreZoneFinAnnee'
import BoutonActualiser from './BoutonActualiser'
import BoutonAvancement from './BoutonAvancement'

export const dynamic = 'force-dynamic'
export const maxDuration = 60

export async function generateMetadata() {
  return { title: `Inventaire de fin d'année - ${libelleDepot()}` }
}

export default async function InventaireFinAnneePage() {
  const inventaire = await dernierInventaireFinAnnee()
  const historique = await historiqueInventairesFinAnnee()
  const utilisateurs = await listerUtilisateurs()
  const depot = libelleDepot()
  const surstock = inventaire
    ? await surstockParCode(inventaire.lignes.map((ligne) => ligne.code))
    : {}

  const zones = inventaire
  ? Array.from(
      new Set(
        inventaire.lignes.map(
          (ligne) => (ligne.emplacement ?? 'Sans zone').trim().split(/\s+/)[0]
        )
      )
    ).sort((a, b) =>
      a.localeCompare(b, 'fr', { numeric: true, sensitivity: 'base' })
    )
  : []
  
  return (
    <main className="inventaire-fin-annee-print max-w-6xl mx-auto px-4 py-6 space-y-6">
      <div className="print:hidden">
        <h1 className="text-xl font-bold text-[#1A1A1A]">Inventaire de fin d'année</h1>
        <p className="text-sm text-[#ADA695]">{depot}</p>
        <p className="mt-2 text-sm text-[#5B6570]">
          Inventaire exhaustif : toutes les références avec emplacement, regroupées par zone et triées dans l'ordre.
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-3 print:hidden">
        <BoutonGenererFinAnnee dejaUnInventaire={inventaire !== null} />
        {inventaire && <BoutonAvancement />}
        {inventaire && <BoutonActualiser />}
        {inventaire && (
          <ImpressionSelectionFinAnnee
            emplacements={inventaire.lignes.map((ligne) => ligne.emplacement ?? '')}
            depot={depot}
            date={inventaire.date.toISOString().slice(0, 10)}
          />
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
        <AjouterLigneFinAnnee />
      </div>

      {inventaire && (
        <div className="space-y-2">
          <p className="text-sm text-[#ADA695] print:hidden">
            Généré le {inventaire.date.toLocaleDateString('fr-FR')} — {inventaire.lignes.length} référence(s)
          </p>
          {inventaire && (
  <div className="print:hidden">
    <FiltreZoneFinAnnee
      zones={zones}
      total={inventaire.lignes.length}
    />
  </div>
)}
          <FeuilleInventaire
            inventaire={inventaire}
            depot={depot}
            surstock={surstock}
            titre="Inventaire de fin d'année"
            regrouperParZone
          />
        </div>
      )}

      {historique.length > 1 && (
        <div className="space-y-2 print:hidden">
          <h2 className="text-base font-semibold text-[#1A1A1A]">Historique des inventaires de fin d'année</h2>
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
