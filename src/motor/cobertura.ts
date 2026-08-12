/**
 * A declaração de cobertura — `spec 03 §5.1` e `spec 04 · F1`.
 *
 * > Toda saída declara a COBERTURA da rodada: quantos contratos o export trouxe, quantos
 * > a plataforma conhece, quantos existem num lado e não no outro. Nenhum percentual
 * > aparece sem o denominador ao lado.
 *
 * É a única falha silenciosa desta arquitetura: um arquivo filtrado produz resultado
 * internamente consistente e globalmente falso, e tudo "fecha".
 */

import type { ResultadoValidacao } from './tipos'

export interface Cobertura {
  noExport: number
  naPlataforma: number
  emAmbos: number
  /** `DC01` — contrato no export, sem linha na ARYA. */
  soNoExport: number
  /** `DC02` — a linha aponta um contrato que o arquivo não traz. */
  soNaPlataforma: number
  exemplosSoNaPlataforma: string[]
}

export function calculaCobertura(
  e1: ResultadoValidacao | undefined,
  e2: ResultadoValidacao | undefined,
): Cobertura | null {
  const a = e1?.chaves?.contratos
  const b = e2?.chaves?.contratos
  if (!a || !b) return null

  let emAmbos = 0
  const soNaPlataforma: string[] = []
  for (const k of b) {
    if (a.has(k)) emAmbos++
    else soNaPlataforma.push(k)
  }

  return {
    noExport: a.size,
    naPlataforma: b.size,
    emAmbos,
    soNoExport: a.size - emAmbos,
    soNaPlataforma: soNaPlataforma.length,
    exemplosSoNaPlataforma: soNaPlataforma.slice(0, 8),
  }
}

/**
 * A frase da `spec 04 · F1`, montada com os números da rodada. Ela é literal de propósito:
 * é assim que o usuário lê a cobertura sem precisar interpretar percentual solto.
 */
export function frase(c: Cobertura): string {
  return `O export trouxe ${c.noExport} contratos. A plataforma conhece ${c.naPlataforma}. Estão num lado e não no outro: ${c.soNoExport + c.soNaPlataforma}.`
}
