import { prisma } from '@/lib/prisma'
import FormulaireUtilisateur from './FormulaireUtilisateur'
import ListeUtilisateurs from './ListeUtilisateurs'
import Sauvegarde from './Sauvegarde'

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

      <ListeUtilisateurs
        utilisateurs={utilisateurs.map((u) => ({ id: u.id, name: u.name, role: u.role, actif: u.actif }))}
      />

      <h2 className="text-base font-semibold text-[#1A1A1A] mt-8">Ajouter une personne</h2>
    <FormulaireUtilisateur />

      <section className="mt-10">
        <h2 className="text-xl font-semibold text-[#1A1A1A]">Sauvegarde et restauration</h2>
        <p className="text-sm text-[#ADA695] mt-1">
          Exporte toutes les données de ce site dans un fichier, et réimporte-les en cas de problème.
        </p>
        <Sauvegarde />
      </section>
    </main>
  )
}
