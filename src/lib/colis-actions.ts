'use server'

import { normaliserTexte } from './normalisation'
import { prisma } from './prisma'
import { Prisma } from '@prisma/client'
import { deduireFinition } from './finition'
import { numeroInhabituel, messageNumeroInhabituel } from './numero-colis'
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

    if (!colisAvant) {
      return { success: false, message: "Colis introuvable." };
    }

    // La finition suit le nouveau code : sans ça, un colis corrigé de EPL4029B en EPL4029G
    // resterait classé en Blanc dans le Dispatch.
    const nouvelleFinition = deduireFinition(referenceNormalisee)

    const colisMisAJour = await prisma.colis.update({
      where: { id: colisId },
      data: {
        reference: referenceNormalisee,
        designation: catalogue.libelle,
        finition: nouvelleFinition,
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
    revalidatePath('/dispatch');
    return {
      success: true,
      colis: colisMisAJour,
      // renseigné seulement si le colis change de catégorie (ex : Blanc -> Gris)
      finitionChangee:
        colisAvant.finition !== nouvelleFinition
          ? { avant: colisAvant.finition as string, apres: nouvelleFinition as string }
          : null,
    };
  } catch (error) {
    console.error("Erreur lors de la modification de la référence du colis :", error);
    return { success: false, message: "Erreur technique lors de la modification de la référence." };
  }
}

/**
 * Corrige le numéro d'un colis (réservé au BUREAU, comme la correction du code).
 * L'ancien et le nouveau numéro sont conservés dans l'historique (mouvement MODIFICATION_NUMERO).
 * Si le nouveau numéro ne respecte pas la convention (lettre de la finition + chiffres),
 * un avertissement est renvoyé : il faut confirmer pour l'enregistrer quand même.
 */
export async function modifierNumeroColis(input: {
  colisId: string
  nouveauNumero: string
  utilisateurRole: string
  utilisateurId: string
  confirmerNumeroInhabituel?: boolean
}) {
  const role = input.utilisateurRole ? input.utilisateurRole.toLowerCase().trim() : ''
  if (role !== 'bureau') {
    return { success: false, message: 'Action non autorisée : seuls les utilisateurs du bureau peuvent corriger un numéro de colis.' }
  }
  if (!input.utilisateurId) {
    return { success: false, message: 'Utilisateur non identifié : sélectionne-le sur /mobile.' }
  }

  const nouveauNumero = normaliserTexte(input.nouveauNumero)
  if (!nouveauNumero) return { success: false, message: 'Le nouveau numéro ne peut pas être vide.' }
  if (/\s/.test(nouveauNumero)) return { success: false, message: 'Le numéro ne doit pas contenir d\'espace.' }

  const colis = await prisma.colis.findUnique({ where: { id: input.colisId } })
  if (!colis) return { success: false, message: 'Colis introuvable.' }

  if (colis.numeroColis === nouveauNumero) {
    return { success: false, message: 'Le nouveau numéro est identique à l\'actuel.' }
  }

  const dejaPris = await prisma.colis.findUnique({ where: { numeroColis: nouveauNumero } })
  if (dejaPris) {
    return { success: false, message: `Le numéro "${nouveauNumero}" est déjà utilisé par un autre colis.` }
  }

  if (numeroInhabituel(nouveauNumero, colis.finition) && !input.confirmerNumeroInhabituel) {
    return {
      success: false,
      needsConfirmation: true,
      message: messageNumeroInhabituel([nouveauNumero], colis.finition),
    }
  }

  try {
    const updated = await prisma.colis.update({
      where: { id: colis.id },
      data: {
        numeroColis: nouveauNumero,
        mouvements: {
          create: {
            type: 'MODIFICATION_NUMERO',
            numeroAvant: colis.numeroColis,
            numeroApres: nouveauNumero,
            emplacementApres: colis.emplacement,
            quantiteApres: colis.quantite,
            utilisateurId: input.utilisateurId,
          },
        },
      },
    })

    revalidatePath('/historique')
    revalidatePath('/dispatch')
    revalidatePath('/quantite')

    return { success: true, colis: updated }
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      return { success: false, message: `Le numéro "${nouveauNumero}" vient d\'être utilisé par un autre colis.` }
    }
    return { success: false, message: 'Erreur technique lors de la correction du numéro.' }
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

/**
 * Entre plusieurs colis d'une même référence en une seule fois (même référence, même zone,
 * un numéro et une quantité par colis). Tout ou rien : si un numéro pose problème, aucun colis
 * n'est enregistré et le message les indique tous d'un coup.
 */
export async function entrerPlusieursColis(input: {
  reference: string
  emplacement: string
  colis: { numeroColis: string; quantite: number }[]
  utilisateurId: string
  /** true = l'utilisateur a vu l'avertissement « numéro inhabituel » et confirme quand même */
  confirmerNumerosInhabituels?: boolean
}) {
  const MAX_COLIS = 50

  if (!input.utilisateurId) {
    return { success: false, message: 'Utilisateur non identifié : sélectionne-le sur /mobile.' }
  }

  const reference = normaliserTexte(input.reference)
  const emplacement = normaliserTexte(input.emplacement)

  if (!reference) return { success: false, message: 'Merci de saisir un code.' }
  if (!emplacement) return { success: false, message: 'Merci de saisir une zone.' }
  if (input.colis.length === 0) return { success: false, message: 'Aucun colis à enregistrer.' }
  if (input.colis.length > MAX_COLIS) {
    return { success: false, message: `Maximum ${MAX_COLIS} colis à la fois.` }
  }

  // Contrôles ligne par ligne
  const lignes: { numeroColis: string; quantite: number }[] = []
  for (let i = 0; i < input.colis.length; i++) {
    const numeroColis = normaliserTexte(input.colis[i].numeroColis)
    const quantite = Number(input.colis[i].quantite)

    if (!numeroColis) {
      return { success: false, message: `Numéro de colis manquant (colis n°${i + 1}).` }
    }
    if (!Number.isInteger(quantite) || quantite < 1) {
      return { success: false, message: `Quantité invalide pour le colis ${numeroColis} (nombre entier, 1 minimum).` }
    }
    lignes.push({ numeroColis, quantite })
  }

  // Numéros saisis plusieurs fois dans la liste
  const numeros = lignes.map((l) => l.numeroColis)
  const repetes = Array.from(new Set(numeros.filter((n, i) => numeros.indexOf(n) !== i)))
  if (repetes.length > 0) {
    return { success: false, message: `Numéro saisi plusieurs fois : ${repetes.join(', ')}.` }
  }

  const catalogue = await prisma.referenceCatalogue.findUnique({ where: { code: reference } })
  if (!catalogue) {
    return { success: false, message: `Référence "${input.reference}" introuvable dans le catalogue.` }
  }

  // Numéros déjà utilisés en base : on les liste tous pour ne pas faire corriger un par un
  const existants = await prisma.colis.findMany({
    where: { numeroColis: { in: numeros } },
    select: { numeroColis: true },
  })
  if (existants.length > 0) {
    return {
      success: false,
      message: `Numéro(s) de colis déjà utilisé(s) : ${existants.map((e) => e.numeroColis).join(', ')}. Aucun colis n'a été enregistré.`,
    }
  }

  const finition = deduireFinition(input.reference)

  // Format du numéro : simple avertissement, confirmable (la convention exacte peut avoir des exceptions)
  const inhabituels = numeros.filter((n) => numeroInhabituel(n, finition))
  if (inhabituels.length > 0 && !input.confirmerNumerosInhabituels) {
    return {
      success: false,
      needsConfirmation: true,
      message: messageNumeroInhabituel(inhabituels, finition),
    }
  }

  try {
    const colis = await prisma.$transaction(
      lignes.map((l) =>
        prisma.colis.create({
          data: {
            reference,
            numeroColis: l.numeroColis,
            designation: catalogue.libelle,
            finition,
            quantite: l.quantite,
            emplacement,
            statut: 'EN_STOCK',
            mouvements: {
              create: {
                type: 'ENTREE',
                emplacementApres: emplacement,
                quantiteApres: l.quantite,
                utilisateurId: input.utilisateurId,
              },
            },
          },
        })
      )
    )

    revalidatePath('/historique')
    revalidatePath('/dispatch')

    return { success: true, colis }
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      return {
        success: false,
        message: 'Un des numéros de colis vient d\'être utilisé par quelqu\'un d\'autre. Aucun colis n\'a été enregistré : réessaie.',
      }
    }
    return { success: false, message: 'Erreur technique lors de l\'enregistrement. Aucun colis n\'a été enregistré.' }
  }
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
