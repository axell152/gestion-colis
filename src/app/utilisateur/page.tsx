import { prisma } from '@/lib/prisma'
import FormulaireUtilisateur from './FormulaireUtilisateur'
import FormulaireReference from './FormulaireReference'
import RechercheReferences from './RechercheReferences'

export const dynamic = 'force-dynamic'

export default async function UtilisateursPage() {
  const utilisateurs = await prisma.user.findMany({
    orderBy: {
      name: 'asc',
    },
  })

  return (
    <main style={{ padding: 24 }}>
      <h1 className="text-xl font-semibold text-[#1A1A1A]">Utilisateurs</h1>

      <table
        style={{
          borderCollapse: 'collapse',
          width: '100%',
          marginTop: 16,
        }}
      >
        <thead>
          <tr>
            {['Nom', 'Rôle'].map((h) => (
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
          {utilisateurs.map((u) => (
            <tr key={u.id}>
              <td style={{ padding: 8, borderBottom: '1px solid #ddd' }}>
                {u.name}
              </td>

              <td style={{ padding: 8, borderBottom: '1px solid #ddd' }}>
                {u.role}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      
    <FormulaireUtilisateur />

      <section className="mt-10">
        <h2 className="text-xl font-semibold text-[#1A1A1A]">Catalogue des références</h2>
        <p className="text-sm text-[#ADA695] mt-1">
          Les références servent à l&apos;entrée des colis (désignation) et à l&apos;inventaire tournant (si un
          emplacement est renseigné).
        </p>

        <h3 className="text-base font-semibold text-[#1A1A1A] mt-6">Ajouter une référence</h3>
        <FormulaireReference />

        <h3 className="text-base font-semibold text-[#1A1A1A] mt-8">Modifier une référence</h3>
        <RechercheReferences />
      </section>
    </main>
  )
}
