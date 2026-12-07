import { prisma } from '@/lib/prisma'
import ChampCode from './ChampCode'
import BoutonAnnulerSortie from './BoutonAnnulerSortie'

export const dynamic = 'force-dynamic'

const LABEL_TYPE: Record<string, string> = {
  ENTREE: 'Entrée',
  SORTIE: 'Sortie',
  DEPLACEMENT: 'Déplacement',
  AJUSTEMENT: 'Ajustement',
  MODIFICATION_CODE: 'Modification Code',
  ANNULATION_SORTIE: 'Sortie annulée',
  MODIFICATION_NUMERO: 'Modification n°',
}

const champClass =
  'w-full px-4 py-3 text-base rounded-xl border border-[#D9D2C4] bg-white text-[#1A1A1A] placeholder-[#ADA695] focus:outline-none focus:border-[#005B9E] focus:ring-2 focus:ring-[#005B9E]/20'

export default async function HistoriquePage({
  searchParams,
}: {
  searchParams: {
    type?: string
    utilisateur?: string
    code?: string
    numeroColis?: string
  }
}) {
  const utilisateurs = await prisma.user.findMany({
    orderBy: {
      name: 'asc',
    },
  })

  const mouvements = await prisma.mouvement.findMany({
    where: {
      ...(searchParams.type
        ? { type: searchParams.type as any }
        : {}),
      ...(searchParams.utilisateur
        ? { utilisateurId: searchParams.utilisateur }
        : {}),
      ...(searchParams.code
        ? {
            colis: {
              reference: {
                contains: searchParams.code,
                mode: 'insensitive',
              },
            },
          }
        : {}),
      ...(searchParams.numeroColis
        ? {
            colis: {
              numeroColis: {
                equals: searchParams.numeroColis,
                mode: 'insensitive',
              },
            },
          }
        : {}),
    },
    orderBy: { date: 'desc' },
    take: 200,
    include: { colis: true, utilisateur: true },
  })

  // Le bouton « Annuler la sortie » n'apparaît que sur la sortie qui est le DERNIER mouvement
  // d'un colis toujours sorti (sinon une ancienne sortie pourrait sembler annulable).
  const colisSortis = Array.from(
    new Set(mouvements.filter((m) => m.type === 'SORTIE' && m.colis.statut === 'SORTI').map((m) => m.colisId))
  )
  const derniers = colisSortis.length
    ? await prisma.mouvement.groupBy({
        by: ['colisId'],
        where: { colisId: { in: colisSortis } },
        _max: { date: true },
      })
    : []
  const dernierParColis = new Map(derniers.map((d) => [d.colisId, d._max.date?.getTime()]))
  const sortieAnnulable = (m: (typeof mouvements)[number]) =>
    m.type === 'SORTIE' &&
    m.colis.statut === 'SORTI' &&
    dernierParColis.get(m.colisId) === m.date.getTime()

function detailMouvement(m: (typeof mouvements)[number]) {
    switch (m.type) {
      case 'ENTREE':
        return `Qté : ${m.quantiteApres}`
      case 'SORTIE':
        return `Sorti (${m.emplacementAvant})`
      case 'DEPLACEMENT':
        return `${m.emplacementAvant} → ${m.emplacementApres}`
      case 'AJUSTEMENT':
        return `${m.quantiteAvant} → ${m.quantiteApres}`
      case 'MODIFICATION_CODE':
        return `${m.referenceAvant} → ${m.referenceApres}`
      case 'ANNULATION_SORTIE':
        return `Remis en stock (${m.emplacementApres})`
      case 'MODIFICATION_NUMERO':
        return `${m.numeroAvant} → ${m.numeroApres}`
      default:
        return '—'
    }
  }
  
  return (
    <main className="p-4">
      <div className="max-w-2xl mx-auto">
        <h1 className="text-xl font-semibold text-[#1A1A1A] text-center">
          Historique des mouvements
        </h1>

        {searchParams.numeroColis && (
          <div className="mt-3 flex items-center justify-between px-4 py-2 rounded-xl bg-[#FBEADD] text-sm text-[#B0602A]">
            <span>Historique du colis {searchParams.numeroColis}</span>
            <a href="/historique" className="underline font-semibold">Voir tout</a>
          </div>
        )}
        
        <form
          action="/historique"
          className="flex flex-col gap-3 mt-4"
        >
          <select
            name="type"
            defaultValue={searchParams.type ?? ''}
            className={champClass}
          >
            <option value="">Tous les types</option>
            <option value="ENTREE">Entrée</option>
            <option value="SORTIE">Sortie</option>
            <option value="DEPLACEMENT">Déplacement</option>
            <option value="AJUSTEMENT">Ajustement</option>
            <option value="MODIFICATION_CODE">Modification référence</option>
            <option value="ANNULATION_SORTIE">Sortie annulée</option>
            <option value="MODIFICATION_NUMERO">Modification numéro</option>
          </select>

          <select
            name="utilisateur"
            defaultValue={searchParams.utilisateur ?? ''}
            className={champClass}
          >
            <option value="">Tous les utilisateurs</option>
            {utilisateurs.map((u) => (
              <option key={u.id} value={u.id}>
                {u.name}
              </option>
            ))}
          </select>

          <ChampCode valeurInitiale={searchParams.code ?? ''} />

          <div className="flex gap-3">
            <button
              type="submit"
              className="flex-1 py-3.5 rounded-xl bg-[#005B9E] text-white font-semibold text-base shadow-sm active:scale-[0.98] transition"
            >
              Filtrer
            </button>

            <a
              href="/historique"
              className="flex-1 py-3.5 rounded-xl border border-[#D9D2C4] text-[#1A1A1A] font-semibold text-base text-center active:scale-[0.98] transition"
            >
              Réinitialiser
            </a>
          </div>
        </form>
      </div>

      <div className="mt-6">
        <table style={{ borderCollapse: 'collapse', width: '100%' }}>
          <thead>
            <tr>
              {[
                'Type de mouvement',
                'Code',
                'Libellé',
                'N° Colis',
                'Détail',
                'Utilisateur',
                'Date',
              ].map((h) => (
                <th
                  key={h}
                  style={{
                    textAlign: 'left',
                    borderBottom: '2px solid #333',
                    padding: 8,
                  }}
                >
                  {h}
                </th>
              ))}
            </tr>
          </thead>

          <tbody>
            {mouvements.map((m) => (
              <tr key={m.id}>
                <td style={{ borderBottom: '1px solid #ddd', padding: 8 }}>
                  {LABEL_TYPE[m.type]}
                </td>

                <td style={{ borderBottom: '1px solid #ddd', padding: 8 }}>
                  {m.colis.reference}
                </td>

                <td style={{ borderBottom: '1px solid #ddd', padding: 8 }}>
                  {m.colis.designation}
                </td>

                <td style={{ borderBottom: '1px solid #ddd', padding: 8 }}>
                  {m.colis.numeroColis}
                </td>

                 <td style={{ borderBottom: '1px solid #ddd', padding: 8 }}>
                    {detailMouvement(m)}
                    {sortieAnnulable(m) && (
                      <div className="mt-2">
                        <BoutonAnnulerSortie numeroColis={m.colis.numeroColis} />
                      </div>
                    )}
                 </td>

                <td style={{ borderBottom: '1px solid #ddd', padding: 8 }}>
                  {m.utilisateur.name}
                </td>

                <td style={{ borderBottom: '1px solid #ddd', padding: 8 }}>
                  {m.date.toLocaleDateString('fr-FR')}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </main>
  )
}
