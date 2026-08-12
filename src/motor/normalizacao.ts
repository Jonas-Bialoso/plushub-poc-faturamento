/**
 * As normalizações que tocam a ENTRADA — `spec 03 §1`.
 *
 * Estão aqui só as que a tela F1 precisa: NM1, NM2, NM3, NM5 e NM6. As outras cinco
 * pertencem ao motor de conciliação, que este POC não implementa.
 *
 * Regra transversal (`spec 03 §1.1`): célula vazia é a string vazia, não nulo.
 * Um teste que só cheque nulo devolve verdadeiro para `''` — e uma invariante que não
 * pode falhar não verifica nada.
 */

import { DIGITOS_ICCID, PREFIXOS_ICCID } from './insumos'

/** A regra 2 do CLAUDE.md, numa função só. Testa nulo E string vazia. */
export function vazio(v: string | undefined | null): boolean {
  return v === undefined || v === null || v.trim() === ''
}

/** NM6 — `#REF!` é TEXTO, não nulo. `isna()` devolve zero em coluna 100% `#REF!`. */
export function ehREF(v: string | undefined | null): boolean {
  return !vazio(v) && v!.trim().toUpperCase() === '#REF!'
}

// ---------------------------------------------------------------------------
// NM1 · ICCID
// ---------------------------------------------------------------------------

export type DiagnosticoICCID =
  | 'ok'
  | 'vazio'
  | 'notacao_cientifica'
  | 'era_numero'
  | 'tamanho_errado'
  | 'prefixo_desconhecido'
  | 'nao_numerico'

/**
 * @param texto   o valor como texto formatado
 * @param eraNumero  se a célula original tinha tipo numérico. Um ICCID que chegou como
 *                   número já perdeu os 4 últimos dígitos — `MAX_SAFE_INTEGER` tem 16
 *                   dígitos e o ICCID tem 19. Não há como recuperar.
 */
export function diagnosticaICCID(texto: string, eraNumero = false): DiagnosticoICCID {
  if (vazio(texto)) return 'vazio'
  const t = texto.trim()
  if (/e\s*\+/i.test(t)) return 'notacao_cientifica'
  if (eraNumero) return 'era_numero'
  const digitos = t.replace(/\D/g, '')
  if (digitos.length !== t.length) return 'nao_numerico'
  if (digitos.length !== DIGITOS_ICCID) return 'tamanho_errado'
  if (!PREFIXOS_ICCID.some((p) => digitos.startsWith(p))) return 'prefixo_desconhecido'
  return 'ok'
}

/** Os diagnósticos que BLOQUEIAM — `spec 03 §7`, linha do ICCID. Prefixo não bloqueia. */
export const DIAGNOSTICOS_QUE_BLOQUEIAM: DiagnosticoICCID[] = [
  'notacao_cientifica',
  'era_numero',
  'tamanho_errado',
  'nao_numerico',
]

// ---------------------------------------------------------------------------
// NM2 · CNPJ
// ---------------------------------------------------------------------------

export interface CNPJNormalizado {
  valor: string | null
  /** Verdadeiro quando o original vinha com pontuação — o formato da Sankhya. */
  vinhaMascarado: boolean
  /** Verdadeiro quando foi preciso completar com zeros à esquerda. */
  foiPreenchido: boolean
}

/**
 * A Sankhya entrega `17.672.261/0001-50` (18 caracteres) e a ARYA entrega 14 dígitos crus.
 * O join literal casa ZERO clientes; o normalizado casa 582.
 */
export function normalizaCNPJ(v: string | undefined | null): CNPJNormalizado {
  if (vazio(v)) return { valor: null, vinhaMascarado: false, foiPreenchido: false }
  const bruto = v!.trim()
  const digitos = bruto.replace(/\D/g, '')
  if (digitos.length === 0 || digitos.length > 14) {
    return { valor: null, vinhaMascarado: false, foiPreenchido: false }
  }
  return {
    valor: digitos.padStart(14, '0'),
    vinhaMascarado: digitos.length !== bruto.length,
    foiPreenchido: digitos.length < 14,
  }
}

// ---------------------------------------------------------------------------
// NM5 · Datas
// ---------------------------------------------------------------------------

/**
 * Data com formato explícito. NUNCA `dayfirst` sobre data ISO — foi assim que mês e dia
 * se inverteram. Cada formato reconhecido é testado por um padrão próprio; o que não casar
 * com nenhum vira `null` e é CONTADO, nunca descartado em silêncio.
 */
export function parseData(v: string | undefined | null): Date | null {
  if (vazio(v)) return null
  const t = v!.trim()

  // ISO — ano primeiro, sem ambiguidade possível.
  let m = /^(\d{4})-(\d{2})-(\d{2})/.exec(t)
  if (m) return montaData(+m[1], +m[2], +m[3])

  // dd/mm/yyyy — o formato brasileiro dos exports.
  m = /^(\d{2})\/(\d{2})\/(\d{4})/.exec(t)
  if (m) return montaData(+m[3], +m[2], +m[1])

  // dd/mm/yy
  m = /^(\d{2})\/(\d{2})\/(\d{2})$/.exec(t)
  if (m) return montaData(2000 + +m[3], +m[2], +m[1])

  // `15-APR-26` — o formato do `END_DATE` da 1NCE. Medido: sem este ramo, o parser
  // devolve nulo em 157.762 de 157.762 linhas e o sistema anuncia "cobertura 0%" sobre
  // um arquivo perfeito. É literalmente a NM5 mordendo quem a escreveu.
  m = /^(\d{1,2})-([A-Za-zÇç]{3})-(\d{2}|\d{4})$/.exec(t)
  if (m) {
    const mes = MESES_ABREVIADOS[m[2].toUpperCase()]
    if (mes) {
      const ano = m[3].length === 2 ? 2000 + +m[3] : +m[3]
      return montaData(ano, mes, +m[1])
    }
  }

  // Serial do Excel. A faixa cobre 1990–2100; fora dela, não é data.
  if (/^\d+(\.\d+)?$/.test(t)) {
    const n = Number(t)
    if (n >= 32874 && n <= 73415) {
      const ms = Math.round((n - 25569) * 86400 * 1000)
      const d = new Date(ms)
      return isNaN(d.getTime()) ? null : d
    }
  }

  return null
}

/**
 * Os dois idiomas em que a abreviação de mês chega. O portal da operadora escreve em
 * inglês; planilha montada aqui dentro escreve em português. Aceitar só um dos dois é
 * como parsear com um formato só — descarta metade sem avisar.
 */
const MESES_ABREVIADOS: Record<string, number> = {
  JAN: 1, FEB: 2, MAR: 3, APR: 4, MAY: 5, JUN: 6,
  JUL: 7, AUG: 8, SEP: 9, OCT: 10, NOV: 11, DEC: 12,
  FEV: 2, ABR: 4, MAI: 5, AGO: 8, SET: 9, OUT: 10, DEZ: 12,
}

function montaData(ano: number, mes: number, dia: number): Date | null {
  if (mes < 1 || mes > 12 || dia < 1 || dia > 31) return null
  const d = new Date(Date.UTC(ano, mes - 1, dia))
  // Rejeita 31/02 e afins, que o Date normalizaria em silêncio.
  if (d.getUTCMonth() !== mes - 1 || d.getUTCDate() !== dia) return null
  return d
}

export function formataData(d: Date): string {
  const p = (n: number) => String(n).padStart(2, '0')
  return `${p(d.getUTCDate())}/${p(d.getUTCMonth() + 1)}/${d.getUTCFullYear()}`
}

/** `YYYY-MM` a partir de uma data — a chave de agrupamento por competência. */
export function competencia(d: Date): string {
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`
}

// ---------------------------------------------------------------------------
// NM4 · Decimal com vírgula
// ---------------------------------------------------------------------------

/**
 * O excedente foi lido como R$ 0,00 quando era R$ 552,82.
 *
 * `[F]` E o inverso também morde: o export de contratos vem em formato americano
 * (`1,650.00`). Tratar toda vírgula como separador decimal transformava `1,650.00` em
 * `1.65` — e **25 contratos apareciam quebrando uma invariante que vale em 2.809 de
 * 2.809**. O sistema acusaria "export parcial" num arquivo íntegro, todo mês.
 *
 * A regra que resolve os dois: **quando os dois símbolos aparecem, o decimal é o
 * ÚLTIMO.** Com um só, `.` é decimal e `,` é decimal — mas `.` seguido de exatamente
 * três dígitos, mais de uma vez, é separador de milhar.
 */
export function parseDecimal(v: string | undefined | null): number | null {
  if (vazio(v)) return null
  const t = v!.trim().replace(/[R$\s]/g, '')
  if (t === '' || !/[\d]/.test(t)) return null

  const ultimaVirgula = t.lastIndexOf(',')
  const ultimoPonto = t.lastIndexOf('.')

  let normalizado: string
  if (ultimaVirgula >= 0 && ultimoPonto >= 0) {
    // Os dois presentes: o que vier depois é o decimal, o outro é milhar.
    const decimal = ultimaVirgula > ultimoPonto ? ',' : '.'
    const milhar = decimal === ',' ? '.' : ','
    normalizado = t.split(milhar).join('').replace(decimal, '.')
  } else if (ultimaVirgula >= 0) {
    normalizado = t.replace(/,/g, '.')
  } else if (/^\d{1,3}(\.\d{3})+$/.test(t)) {
    // `1.720` sem casas decimais: é milhar, não 1,72.
    normalizado = t.replace(/\./g, '')
  } else {
    normalizado = t
  }

  const n = Number(normalizado)
  return Number.isFinite(n) ? n : null
}
