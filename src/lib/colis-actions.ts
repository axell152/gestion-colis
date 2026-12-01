'use server'

import { normaliserTexte } from './normalisation'
import { prisma } from './prisma'
import { Prisma } from '@prisma/client'
import { deduireFinition } from './finition'
import { revalidatePath } from 'next/cache'

export async function modifierCodeColis(colisId: string, nouvelleReference: string, utilisateurRole: string, utilisateurId: string) {
  // On convertit en minuscules pour accepter "BUREAU" ou "bureau"
  const roleNormalize = utilisateurRole ? utilisateurRole.toLowerCase().trim() : ""

  if (roleNormalize !== "bureau") {
    return { success: false, message: "Action non autorisée : seuls les utilisateurs du bureau peuvent modifier la référence." };
  }

  const referenceNormalisee = normaliserTexte(nouvelleReference)

  if (!referenceNormalisee) {
    return { success: false, message: "La nouvelle référence ne peut pas être vide." };
  }

  const catalogue = await prisma.referenceCatalogue.findUnique({
    where: { code: referenceNormalisee },
  })

  if (!catalogue) {
    return { success: false, message: `La référence "${nouvelleReference}" est introuvable dans le catalogue.` };
  }

  try {
    const colisAvant = await prisma.colis.findUnique({ where: { id: colisId } })

    const colisMisAJour = await prisma.colis.update({
      where: { id: colisId },
      data: {
        reference: referenceNormalisee,
        designation: catalogue.libelle,
        mouvements: {
          create: {
            type: 'MODIFICATION_CODE',
            referenceAvant: colisAvant?.reference,
            referenceApres: referenceNormalisee,
            utilisateurId,
          },
        },
      },
    });

    revalidatePath('/quantite');
    revalidatePath('/historique');
    return { success: true, colis: colisMisAJour };
  } catch (error) {
    console.error("Erreur lors de la modification de la référence du colis :", error);
    return { success: false, message: "Erreur technique lors de la modification de la référence." };
  }
}

export async function creerUtilisateur(input: {
  name: string
  role: 'PREPARATEUR' | 'BUREAU'
}) {
  return prisma.user.create({
    data: {
      name: input.name,
      email: `${Date.now()}@local.test`,
      role: input.role,
    },
  })
}

export async function rechercherColisParReference(reference: string) {
  return prisma.colis.findMany({
    where: {
      reference: { equals: normaliserTexte(reference), mode: 'insensitive' },
      statut: 'EN_STOCK',
    },
    orderBy: { createdAt: 'desc' },
  })
}

export async function rechercherColisParNumero(numeroColis: string) {
  const numero = normaliserTexte(numeroColis)

  const colis = await prisma.colis.findUnique({
    where: { numeroColis: numero },
  })

  if (!colis || colis.statut === 'SORTI') {
    return null
  }

  return colis
}

export async function entrerColis(input: {
  reference: string
  numeroColis: string
  emplacement: string
  quantite: number
  utilisateurId: string
}) {
  const reference = normaliserTexte(input.reference)
  const numeroColis = normaliserTexte(input.numeroColis)

  const catalogue = await prisma.referenceCatalogue.findUnique({
    where: { code: reference },
  })

  if (!catalogue) {
    return {
      success: false,
      message: `Référence "${input.reference}" introuvable dans le catalogue.`,
    }
  }

  const finition = deduireFinition(input.reference)

  try {
    const colis = await prisma.colis.create({
      data: {
        reference,
        numeroColis,
        designation: catalogue.libelle,
        finition,
        quantite: input.quantite,
        emplacement: input.emplacement.trim().toUpperCase(),
        statut: 'EN_STOCK',
        mouvements: {
          create: {
            type: 'ENTREE',
            emplacementApres: input.emplacement.trim().toUpperCase(),
            quantiteApres: input.quantite,
            utilisateurId: input.utilisateurId,
          },
        },
      },
    })

    revalidatePath('/historique')
    revalidatePath('/dispatch')

    return {
      success: true,
      colis,
    }
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === 'P2002'
    ) {
      return {
        success: false,
        message: `Le numéro de colis "${input.numeroColis}" est déjà utilisé.`,
      }
    }

    return {
      success: false,
      message: 'Une erreur est survenue.',
    }
  }
}

export async function sortirColis(input: {
  numeroColis: string
  utilisateurId: string
}) {
  const numeroColis = normaliserTexte(input.numeroColis)
  const colis = await prisma.colis.findUnique({
    where: { numeroColis },
  })

  if (!colis) {
    return {
      success: false,
      message: `Le colis "${input.numeroColis}" est introuvable.`,
    }
  }

  if (colis.statut === 'SORTI') {
    return {
      success: false,
      message: `Le colis "${input.numeroColis}" est déjà sorti.`,
    }
  }

  const updated = await prisma.colis.update({
    where: { id: colis.id },
    data: {
      statut: 'SORTI',
      mouvements: {
        create: {
          type: 'SORTIE',
          emplacementAvant: colis.emplacement,
          utilisateurId: input.utilisateurId,
        },
      },
    },
  })

  revalidatePath('/historique')
  revalidatePath('/dispatch')

  return {
    success: true,
    colis: updated,
  }
}

/**
 * Annule la sortie d'un colis : il repasse EN_STOCK avec sa quantité et son emplacement d'origine
 * (une sortie ne les modifie jamais). La sortie d'origine est conservée dans l'historique et un
 * mouvement ANNULATION_SORTIE est ajouté avec le nom de la personne : rien n'est supprimé.
 */
export async function annulerSortie(input: {
  numeroColis: string
  utilisateurId: string
}) {
  const numeroColis = normaliserTexte(input.numeroColis)

  if (!input.utilisateurId) {
    return { success: false, message: 'Utilisateur non identifié : sélectionne-le sur /mobile.' }
  }

  const colis = await prisma.colis.findUnique({ where: { numeroColis } })

  if (!colis) {
    return { success: false, message: `Le colis "${input.numeroColis}" est introuvable.` }
  }

  if (colis.statut !== 'SORTI') {
    return {
      success: false,
      message: `Le colis "${input.numeroColis}" n'est pas sorti : rien à annuler.`,
    }
  }

  const updated = await prisma.colis.update({
    where: { id: colis.id },
    data: {
      statut: 'EN_STOCK',
      mouvements: {
        create: {
          type: 'ANNULATION_SORTIE',
          emplacementApres: colis.emplacement,
          quantiteApres: colis.quantite,
          utilisateurId: input.utilisateurId,
        },
      },
    },
  })

  revalidatePath('/historique')
  revalidatePath('/dispatch')

  return { success: true, colis: updated }
}

export async function deplacerColis(input: {
  numeroColis: string
  nouvelEmplacement: string
  utilisateurId: string
}) {
  const numeroColis = normaliserTexte(input.numeroColis)
  const colis = await prisma.colis.findUnique({
    where: { numeroColis }, 
  })
  if (!colis) {
    return {
      success: false,
      message: `Le colis "${input.numeroColis}" est introuvable.`,
    }
  }

  const updated = await prisma.colis.update({
    where: { id: colis.id },
    data: {
      emplacement: input.nouvelEmplacement.trim().toUpperCase(),
      mouvements: {
        create: {
          type: 'DEPLACEMENT',
          emplacementAvant: colis.emplacement,
          emplacementApres: input.nouvelEmplacement.trim().toUpperCase(),
          utilisateurId: input.utilisateurId,
        },
      },
    },
  })

  revalidatePath('/historique')
  return {
    success: true,
    colis: updated,
  }
}

export async function ajusterQuantite(input: {
  numeroColis: string
  quantite: number
  utilisateurId: string
}) {
  const numeroColis = normaliserTexte(input.numeroColis)

  const colis = await prisma.colis.findUnique({
    where: { numeroColis },
  })

  if (!colis) {
    return {
      success: false,
      message: `Le colis "${numeroColis}" est introuvable.`,
    }
  }

  const updated = await prisma.colis.update({
    where: { id: colis.id },
    data: {
      quantite: input.quantite,
      mouvements: {
        create: {
          type: 'AJUSTEMENT',
          utilisateurId: input.utilisateurId,
          quantiteAvant: colis.quantite,
          quantiteApres: input.quantite,
        },
      },
    },
  })

  revalidatePath('/historique')

  return {
    success: true,
    colis: updated,
  }
}
