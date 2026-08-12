/**
 * Os arquivos de exemplo.
 *
 * 🔴 **Nenhum dado real do cliente está aqui.** Este POC é público, e os arquivos de
 * `plus-processo/amostras/` são dado pessoal em volume — CNPJ, razão social, endereço,
 * 212 mil ICCIDs e MSISDNs, além de nomes de contato.
 *
 * O que existe aqui é massa sintética gerada por `scripts/gera-exemplos.mjs`, com uma
 * regra: **cada arquivo reproduz uma armadilha real, medida no G1**, no formato e na
 * estrutura do arquivo verdadeiro — cabeçalho na linha 3, rodapé de totais, `#REF!` em
 * bloco, ICCID em notação científica. Os *números* são inventados; as *armadilhas* não.
 */

import type { CodigoInsumo } from './motor/tipos'

export interface Exemplo {
  codigo: CodigoInsumo
  arquivo: string
  rotulo: string
  /** O que este arquivo prova. */
  demonstra: string
  esperado: 'BLOQUEIA' | 'AVISA' | 'INFORMA'
}

export const EXEMPLOS: Exemplo[] = [
  {
    codigo: 'E1',
    arquivo: 'E1-contratos.xls',
    rotulo: 'Export correto',
    demonstra: 'Cabeçalho na linha 3 e rodapé de totais — os dois tratados sem o usuário saber.',
    esperado: 'INFORMA',
  },
  {
    codigo: 'E1',
    arquivo: 'E1-contratos-sem-cnpj.xls',
    rotulo: 'A versão SEM CNPJ',
    demonstra: 'O export tem duas versões. A sem CNPJ passa despercebida e quebra o join.',
    esperado: 'BLOQUEIA',
  },
  {
    codigo: 'E2',
    arquivo: 'E2-inventario.xlsx',
    rotulo: 'Inventário correto',
    demonstra: 'Célula vazia como string vazia, e a cobertura de expiração com denominador.',
    esperado: 'AVISA',
  },
  {
    codigo: 'E2',
    arquivo: 'E2-inventario-iccid-danificado.xlsx',
    rotulo: 'ICCID passado pelo Excel',
    demonstra: 'CA14 — notação científica destrói os 4 últimos dígitos. Recusado, não truncado.',
    esperado: 'BLOQUEIA',
  },
  {
    codigo: 'E3',
    arquivo: 'E3-cancelamentos.xlsx',
    rotulo: 'O arquivo real, com as três anomalias',
    demonstra:
      'CA13 — `#REF!` nas duas colunas fixas informa, `#REF!` em bloco no contrato avisa, e o arquivo NUNCA é recusado.',
    esperado: 'AVISA',
  },
  {
    codigo: 'E6',
    arquivo: 'E6-conferencia.xls',
    rotulo: 'Conferência do mês anterior',
    demonstra: 'A coluna `CANC 0726` casada por prefixo — o mês está no nome da coluna.',
    esperado: 'INFORMA',
  },
  {
    codigo: 'E6',
    arquivo: 'E6-conferencia-mes-errado.xls',
    rotulo: 'Conferência de outra competência',
    demonstra: 'LM6 — comparar recortes diferentes produz divergência que não existe.',
    esperado: 'AVISA',
  },
  {
    codigo: 'E5',
    arquivo: 'E5-1nce.csv',
    rotulo: 'Export da 1NCE',
    demonstra: '`END_DATE` vazio em 100% do lado PPU — e isso está correto.',
    esperado: 'AVISA',
  },
]

export function exemplosDe(codigo: CodigoInsumo): Exemplo[] {
  return EXEMPLOS.filter((e) => e.codigo === codigo)
}

/** Busca o exemplo e devolve um `File`, como se o usuário o tivesse arrastado. */
export async function carregaExemplo(e: Exemplo): Promise<File> {
  const url = `${import.meta.env.BASE_URL}exemplos/${e.arquivo}`
  const resp = await fetch(url)
  if (!resp.ok) throw new Error(`Não consegui carregar o exemplo (${resp.status}).`)
  const blob = await resp.blob()
  return new File([blob], e.arquivo, { type: blob.type })
}
