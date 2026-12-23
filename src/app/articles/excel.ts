import ExcelJS from 'exceljs'
import type { Article, LigneImport } from '@/lib/import-articles'

const COLONNES = ['code', 'libelle', 'emplacement', 'service', 'famille'] as const
const TITRES = ['Code', 'Libellé', 'Emplacement', 'Service', 'Famille']
const ALIAS: Record<string, (typeof COLONNES)[number]> = {
  code: 'code', reference: 'code', libelle: 'libelle', designation: 'libelle',
  emplacement: 'emplacement', service: 'service', famille: 'famille',
  'code article': 'code', article: 'code', 'libelle article': 'libelle', neg: 'service',
}
const normaliser = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase()

export async function lireExcel(contenu: ArrayBuffer): Promise<LigneImport[]> {
  const classeur = new ExcelJS.Workbook()
  await classeur.xlsx.load(contenu)
  const feuille = classeur.worksheets[0]
  if (!feuille) throw new Error('Le fichier ne contient aucune feuille.')

  const rangees: string[][] = []
  feuille.eachRow({ includeEmpty: true }, (rangee) => {
    const cellules: string[] = []
    rangee.eachCell({ includeEmpty: true }, (c, i) => { cellules[i - 1] = c.text ?? '' })
    rangees.push(cellules)
  })
  return versLignes(rangees)
}

export function lireCsv(contenu: ArrayBuffer): LigneImport[] {
  // UTF-8 si possible, sinon l'encodage Windows habituel des exports
  let texte: string
  try {
    texte = new TextDecoder('utf-8', { fatal: true }).decode(contenu)
  } catch {
    texte = new TextDecoder('windows-1252').decode(contenu)
  }
  const entete = texte.split(/\r?\n/, 1)[0]
  const separateur = [';', '\t', ','].find((s) => entete.includes(s)) ?? ';'

  const rangees: string[][] = [[]]
  let champ = ''
  let guillemets = false
  for (let i = 0; i < texte.length; i++) {
    const c = texte[i]
    if (guillemets) {
      if (c !== '"') champ += c
      else if (texte[i + 1] === '"') { champ += '"'; i++ }
      else guillemets = false
    } else if (c === '"' && champ === '') guillemets = true // un " au milieu (pouces) reste du texte
    else if (c === separateur || c === '\n') {
      rangees[rangees.length - 1].push(champ)
      champ = ''
      if (c === '\n') rangees.push([])
    } else if (c !== '\r') champ += c
  }
  rangees[rangees.length - 1].push(champ)
  return versLignes(rangees)
}

function versLignes(rangees: string[][]): LigneImport[] {
  const noms = (rangees[0] ?? []).map((t) => ALIAS[normaliser(t ?? '')])
  if (!noms.includes('code'))
    throw new Error(`Colonne « Code » introuvable. Colonnes lues : ${(rangees[0] ?? []).join(', ')}`)

  // Un export de stock peut répéter un article : les lignes identiques ne comptent qu'une fois
  const vues = new Set<string>()
  const lignes: LigneImport[] = []
  rangees.slice(1).forEach((cellules, n) => {
    const l: LigneImport = { ligne: n + 2, code: '' }
    noms.forEach((nom, i) => { if (nom) l[nom] = (cellules[i] ?? '').trim() })
    const cle = JSON.stringify(COLONNES.map((c) => l[c] ?? ''))
    if (COLONNES.some((c) => l[c]) && !vues.has(cle)) { vues.add(cle); lignes.push(l) }
  })
  return lignes
}

export async function creerExcel(articles: Article[]) {
  const classeur = new ExcelJS.Workbook()
  const feuille = classeur.addWorksheet('Articles', { views: [{ state: 'frozen', ySplit: 1 }] })
  feuille.columns = COLONNES.map((key, i) => ({
    key, header: TITRES[i], width: key === 'libelle' ? 60 : 18, style: { numFmt: '@' },
  }))
  feuille.getRow(1).font = { bold: true }
  articles.forEach((a) => feuille.addRow(a))
  return classeur.xlsx.writeBuffer()
}
