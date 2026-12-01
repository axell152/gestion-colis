import { NextRequest, NextResponse } from 'next/server'
import { creerSauvegarde, verifierCode } from '@/lib/sauvegarde'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'
export const maxDuration = 60

// POST (et non GET) pour que le code de sécurité ne passe jamais dans l'adresse.
export async function POST(request: NextRequest) {
  const verif = verifierCode(request.headers.get('x-code'))
  if (!verif.ok) {
    return NextResponse.json({ message: verif.message }, { status: 401 })
  }

  try {
    const { buffer, nomFichier, comptes } = await creerSauvegarde()
    return new NextResponse(new Uint8Array(buffer), {
      headers: {
        'Content-Type': 'application/gzip',
        'Content-Disposition': `attachment; filename="${nomFichier}"`,
        'X-Nom-Fichier': nomFichier,
        'X-Comptes': JSON.stringify(comptes),
        'Cache-Control': 'no-store',
      },
    })
  } catch {
    return NextResponse.json({ message: 'Erreur technique lors de la création de la sauvegarde.' }, { status: 500 })
  }
}
