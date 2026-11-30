'use server'

import { prisma } from './prisma'
import { revalidatePath } from 'next/cache'

type Resultat = { ok: boolean; message: string }

const ROLES = ['PREPARATEUR', 'BUREAU'] as const
type RoleUtilisateur = (typeof ROLES)[number]

// Il doit toujours rester au moins une personne BUREAU active, sinon plus personne ne peut gérer l'app.
async function ilResteUnAutreBureau(idExclu: string) {
  const n = await prisma.user.count({
    where: { role: 'BUREAU', actif: true, id: { not: idExclu } },
  })
  return n > 0
}

/** Modifie le nom et/ou le rôle d'une personne. */
export async function modifierUtilisateur(input: {
  id: string
  name: string
  role: string
}): Promise<Resultat> {
  const name = input.name.trim()
  if (!name) return { ok: false, message: 'Le nom ne peut pas être vide.' }
  if (!(ROLES as readonly string[]).includes(input.role)) {
    return { ok: false, message: 'Rôle invalide.' }
  }
  const role = input.role as RoleUtilisateur

  try {
    const user = await prisma.user.findUnique({ where: { id: input.id } })
    if (!user) return { ok: false, message: 'Personne introuvable.' }

    if (user.role === 'BUREAU' && user.actif && role !== 'BUREAU' && !(await ilResteUnAutreBureau(user.id))) {
      return { ok: false, message: 'Impossible : il doit rester au moins une personne BUREAU.' }
    }

    await prisma.user.update({ where: { id: input.id }, data: { name, role } })
    revalidatePath('/utilisateur')
    return {
      ok: true,
      message:
        user.role !== role
          ? 'Enregistré. Si cette personne est connectée, elle doit changer d’utilisateur pour que son nouveau rôle soit pris en compte.'
          : 'Enregistré.',
    }
  } catch {
    return { ok: false, message: 'Erreur technique lors de la modification.' }
  }
}

/**
 * Supprime une personne.
 * - Sans mouvement dans l'historique : suppression définitive.
 * - Avec des mouvements : on ne peut pas la supprimer sans casser l'historique, donc on la RETIRE
 *   (actif = false) : elle disparaît des listes de connexion mais reste visible dans l'historique.
 */
export async function supprimerUtilisateur(id: string): Promise<Resultat> {
  try {
    const user = await prisma.user.findUnique({ where: { id } })
    if (!user) return { ok: false, message: 'Personne introuvable.' }

    if (user.role === 'BUREAU' && user.actif && !(await ilResteUnAutreBureau(user.id))) {
      return { ok: false, message: 'Impossible : il doit rester au moins une personne BUREAU.' }
    }

    const nbMouvements = await prisma.mouvement.count({ where: { utilisateurId: id } })

    if (nbMouvements === 0) {
      await prisma.user.delete({ where: { id } })
      revalidatePath('/utilisateur')
      return { ok: true, message: `${user.name} a été supprimé.` }
    }

    await prisma.user.update({ where: { id }, data: { actif: false } })
    revalidatePath('/utilisateur')
    return {
      ok: true,
      message: `${user.name} a ${nbMouvements} mouvement(s) dans l’historique : il est retiré des listes mais conservé dans l’historique.`,
    }
  } catch {
    return { ok: false, message: 'Erreur technique lors de la suppression.' }
  }
}

/** Remet dans les listes une personne précédemment retirée. */
export async function reactiverUtilisateur(id: string): Promise<Resultat> {
  try {
    await prisma.user.update({ where: { id }, data: { actif: true } })
    revalidatePath('/utilisateur')
    return { ok: true, message: 'Réactivé.' }
  } catch {
    return { ok: false, message: 'Erreur technique lors de la réactivation.' }
  }
}
