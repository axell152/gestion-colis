import { NextRequest, NextResponse } from 'next/server'
import { restaurerSauvegarde, verifierCode } from '@/lib/sauvegarde'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'
export const maxDuration = 60

export async function POST(request: NextRequest) {
  const verif = verifierCode(request.headers.get('x-code'))
  if (!verif.ok) {
    return NextResponse.json({ ok: false, message: verif.message }, { status: 401 })
  }

  // Garde-fou côté serveur, en plus de la confirmation affichée à l'écran
  if (request.headers.get('x-confirmation') !== 'RESTAURER') {
    return NextResponse.json({ ok: false, message: 'Confirmation manquante : tape RESTAURER.' }, { status: 400 })
  }

  try {
    const fichier = Buffer.from(await request.arrayBuffer())
    if (fichier.length === 0) {
      return NextResponse.json({ ok: false, message: 'Aucun fichier reçu.' }, { status: 400 })
    }
    const resultat = await restaurerSauvegarde(fichier)
    return NextResponse.json(resultat, { status: resultat.ok ? 200 : 422 })
  } catch {
    return NextResponse.json({ ok: false, message: 'Erreur technique lors de la restauration.' }, { status: 500 })
  }
}
