/**
 * A leitura do arquivo.
 *
 * Três decisões que a `spec` fixa e que este arquivo obedece:
 *
 *  1. **SheetJS, não `exceljs`.** O `exceljs` NÃO lê `.xls` BIFF e falha em silêncio —
 *     devolve lista de planilhas vazia, sem erro. O `E1` e o `E6` são BIFF.
 *  2. **Tudo entra como texto, e vazio é string vazia, não nulo.** É o equivalente em
 *     TypeScript do `dtype=str, keep_default_na=False` do laboratório.
 *  3. **A aba não é a primeira.** `[F]` A planilha real de cancelamentos tem 9 abas e a
 *     que interessa é a 4ª; o export de contratos tem 2. Pegar a primeira lê o arquivo
 *     errado e depois acusa "coluna ausente" num arquivo que está correto.
 *
 * `[F]` No arquivo real, ler é o gargalo: o inventário de 34,2 MB leva ~55 s. É por isso
 * que a leitura roda em worker e a tela mostra estado — nenhuma requisição espera isso.
 */

import * as XLSX from 'xlsx'
import type { DefinicaoInsumo } from './insumos'
import type { LeituraBruta } from './tipos'

/** Nome dado às colunas sem cabeçalho — a 11ª do E3 é uma delas, e ela carrega dado. */
export function nomeDeColunaSemCabecalho(indice: number): string {
  return `Unnamed: ${indice}`
}

/** Colunas que o motor consulta em qualquer insumo, além das declaradas por ele. */
const COLUNAS_TRANSVERSAIS = ['Cod. Empresa', 'ORGANIZACAO']

export function leArquivo(
  dados: ArrayBuffer,
  nomeArquivo: string,
  insumo: DefinicaoInsumo,
  abaEscolhida?: string,
): LeituraBruta {
  const t0 = Date.now()
  const ehCSV = nomeArquivo.toLowerCase().endsWith('.csv')

  const wb = ehCSV
    ? XLSX.read(decodifica(dados), { type: 'string', raw: true, dense: true })
    : XLSX.read(new Uint8Array(dados), { type: 'array', dense: true })

  if (!wb.SheetNames.length) {
    throw new Error(
      'O arquivo não trouxe nenhuma planilha. Se for um `.xls` antigo, confirme que não foi renomeado a partir de outro formato.',
    )
  }

  const esperadas = colunasEsperadas(insumo)
  const abas = wb.SheetNames.map((nome) => ({
    nome,
    casadas: pontua(wb.Sheets[nome], insumo, esperadas),
    esperadas: esperadas.length,
  }))

  // A aba escolhida pelo usuário manda. Sem escolha, vale a que reconhece mais colunas
  // esperadas; empate resolve pela ordem do arquivo.
  const aba =
    abaEscolhida && wb.SheetNames.includes(abaEscolhida)
      ? abaEscolhida
      : [...abas].sort((a, b) => b.casadas - a.casadas)[0].nome

  const ws = wb.Sheets[aba]
  const matriz = XLSX.utils.sheet_to_json<string[]>(ws, {
    header: 1,
    raw: false,
    defval: '',
    blankrows: true,
  })

  const inicio = ws['!ref'] ? XLSX.utils.decode_range(ws['!ref']).s.r : 0
  const linhaCab = insumo.linhaCabecalho

  if (matriz.length <= linhaCab) {
    throw new Error(
      `A aba "${aba}" tem ${matriz.length} linhas e o cabeçalho deste insumo está na linha ${linhaCab + 1}.`,
    )
  }

  const colunas = (matriz[linhaCab] ?? []).map((c, i) => {
    const nome = String(c ?? '').trim()
    return nome === '' ? nomeDeColunaSemCabecalho(i) : nome
  })

  // Só as colunas que o motor consulta viram objeto. No inventário real isso é a
  // diferença entre materializar 212.366 × 14 e 212.366 × 44 — e a segunda derruba a
  // aba do navegador por falta de memória antes de chegar a validar qualquer coisa.
  const interesse: number[] = []
  colunas.forEach((nome, i) => {
    if (
      esperadas.includes(nome) ||
      COLUNAS_TRANSVERSAIS.includes(nome) ||
      (insumo.prefixoColunaMes && nome.toUpperCase().startsWith(insumo.prefixoColunaMes)) ||
      nome.startsWith('Unnamed: ')
    ) {
      interesse.push(i)
    }
  })

  // Linhas de dado, guardando o índice real na planilha para poder consultar o TIPO da célula.
  const candidatas: { valores: string[]; linhaPlanilha: number }[] = []
  for (let i = linhaCab + 1; i < matriz.length; i++) {
    const valores = matriz[i] ?? []
    if (valores.every((v) => String(v ?? '').trim() === '')) continue
    candidatas.push({ valores, linhaPlanilha: inicio + i })
  }

  const linhasBrutas = candidatas.length

  // NM3 · Descartar a última linha de todo export tabular. É incondicional: sem isso,
  // 316.892 parece duplicação e é `dado + rodapé`.
  let rodapeDescartado = false
  if (candidatas.length > 0) {
    candidatas.pop()
    rodapeDescartado = true
  }

  const linhas = candidatas.map(({ valores }) => {
    const r: Record<string, string> = {}
    for (const c of interesse) r[colunas[c]] = String(valores[c] ?? '').trim()
    return r
  })

  // O tipo original das células de chave. Um ICCID que chegou como número já perdeu os
  // quatro últimos dígitos, e o texto formatado não denuncia isso quando o formato é `0`.
  const numericas: Record<string, number[]> = {}
  for (const col of [insumo.colunaICCID, insumo.colunaCNPJ].filter(Boolean) as string[]) {
    const c = colunas.findIndex((n) => n === col)
    if (c < 0) continue
    const indices: number[] = []
    candidatas.forEach(({ linhaPlanilha }, i) => {
      const cel = celula(ws, linhaPlanilha, c)
      if (cel && cel.t === 'n') indices.push(i)
    })
    if (indices.length) numericas[col] = indices
  }

  return {
    colunas,
    linhas,
    linhasBrutas,
    rodapeDescartado,
    numericas,
    aba,
    abas,
    msLeitura: Date.now() - t0,
  }
}

/** As colunas que este insumo declara conhecer — a régua para pontuar as abas. */
function colunasEsperadas(insumo: DefinicaoInsumo): string[] {
  return [
    ...insumo.colunasObrigatorias,
    ...(insumo.colunasDesejaveis ?? []),
    ...(insumo.colunasRefEsperado ?? []),
    ...(insumo.colunaRefBloqueante ? [insumo.colunaRefBloqueante] : []),
    ...(insumo.colunasData ?? []),
  ].filter((c, i, a) => a.indexOf(c) === i)
}

/** Quantas colunas esperadas esta aba tem na linha de cabeçalho declarada pelo insumo. */
function pontua(ws: XLSX.WorkSheet, insumo: DefinicaoInsumo, esperadas: string[]): number {
  if (!ws || !ws['!ref']) return 0
  const r = XLSX.utils.decode_range(ws['!ref'])
  const linha = r.s.r + insumo.linhaCabecalho
  if (linha > r.e.r) return 0
  let n = 0
  for (let c = r.s.c; c <= r.e.c; c++) {
    const cel = celula(ws, linha, c)
    const v = cel ? String(cel.w ?? cel.v ?? '').trim() : ''
    if (v && esperadas.includes(v)) n++
    if (insumo.prefixoColunaMes && v.toUpperCase().startsWith(insumo.prefixoColunaMes)) n++
  }
  return n
}

/** Acesso à célula que funciona nos dois modos de planilha do SheetJS — denso e esparso. */
function celula(ws: XLSX.WorkSheet, r: number, c: number): XLSX.CellObject | undefined {
  const denso = ws['!data'] as XLSX.CellObject[][] | undefined
  if (denso) return denso[r]?.[c]
  return ws[XLSX.utils.encode_cell({ r, c })] as XLSX.CellObject | undefined
}

/**
 * CSV brasileiro chega em UTF-8 ou em Windows-1252. Decodificar com o errado transforma
 * `MOVIMENTAÇÃO` em outra coisa — e o casamento de coluna por nome passa a falhar.
 */
function decodifica(buf: ArrayBuffer): string {
  const utf8 = new TextDecoder('utf-8', { fatal: false }).decode(buf)
  // O BOM entra no nome da primeira coluna e faz o casamento por nome falhar em silêncio.
  const semBOM = (s: string) => (s.charCodeAt(0) === 0xfeff ? s.slice(1) : s)
  if (!utf8.includes('�')) return semBOM(utf8)
  try {
    return semBOM(new TextDecoder('windows-1252').decode(buf))
  } catch {
    return semBOM(utf8)
  }
}
