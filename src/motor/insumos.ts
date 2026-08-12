/**
 * Os insumos da Onda 1 — `spec 02 §1`.
 *
 * Cada campo aqui tem procedência. Onde há um número, ele veio da análise do G1 e está
 * marcado com a fonte; onde não há medição, está `undefined` — nunca um chute.
 */

import type { CodigoInsumo } from './tipos'

export interface DefinicaoInsumo {
  codigo: CodigoInsumo
  nome: string
  descricaoCurta: string
  /** Quem gera o arquivo — `doc 28 §4`. */
  quemGera: string
  obrigatorio: boolean
  /** Recomendado sem ser obrigatório: o E5 é a única fonte do `DL04`. */
  recomendado?: boolean
  /** Índice 0-based da linha do cabeçalho. O E1 tem cabeçalho na linha 3. */
  linhaCabecalho: number
  /** Colunas cuja ausência BLOQUEIA — `spec 03 §7`, primeira linha. */
  colunasObrigatorias: string[]
  /** Colunas que o motor usa mas cuja ausência só degrada — AVISA. */
  colunasDesejaveis?: string[]
  /** Colunas que vêm `#REF!` em 100% das linhas e não são usadas — INFORMA e segue. */
  colunasRefEsperado?: string[]
  /** Coluna cujo `#REF!` desliga o cruzamento por contrato no bloco — AVISA e segue. */
  colunaRefBloqueante?: string
  /** A coluna que carrega o ICCID, se houver. Dispara a NM1. */
  colunaICCID?: string
  /** A coluna de CNPJ, se houver. Dispara a NM2. */
  colunaCNPJ?: string
  /** Colunas de data, para a NM5. */
  colunasData?: string[]
  /** Prefixo de coluna casado por prefixo, não por nome exato — o `CANC <MMAA>` do E6. */
  prefixoColunaMes?: string
  /** Pode ser reaproveitado da rodada anterior? Só o E1. `spec 04 · F1`. */
  reaproveitavel: boolean
  /** Por que não é reaproveitável, quando não for. */
  motivoNaoReaproveitavel?: string
  /** Volume medido no G1, para a tela mostrar o que se espera. */
  volumeMedido?: string
  /** Armadilhas conhecidas, exibidas na caixa de upload antes de o usuário errar. */
  armadilhas: string[]
  extensoes: string[]
}

/** Prefixos válidos de ICCID — NM1. Exigir só o nacional rejeita 978 linhas boas. */
export const PREFIXOS_ICCID = ['89556', '89882'] as const
export const DIGITOS_ICCID = 19

/** NM10 — a fronteira da DoTelematics é a organização na 1NCE, nunca o CNPJ. */
export const PREFIXO_ORGANIZACAO_FORA_DE_ESCOPO = 'HP DO'

/** `Cod. Empresa` da Plus IoT — `spec 02 §2`. */
export const COD_EMPRESA_PLUS = '5'

export const INSUMOS: DefinicaoInsumo[] = [
  {
    codigo: 'E1',
    nome: 'Contratos da Sankhya',
    descricaoCurta: 'Export do módulo de contratos do ERP — a versão COM CNPJ.',
    quemGera: 'Joceni (atribuição de fonte única — a confirmar)',
    obrigatorio: true,
    linhaCabecalho: 2,
    colunasObrigatorias: [
      'Nro. Contrato',
      'Cód. Parceiro',
      'Parceiro',
      'Cód. Produto',
      'Qtd. Prevista',
      'Qtd. Cancelada',
      'Qtd. Atual',
      'Valor',
      'Periodicidade do Faturamento',
      'CNPJ',
    ],
    colunasDesejaveis: ['Vlr. Unit', 'Aditivo de', 'Cod. Empresa'],
    colunaCNPJ: 'CNPJ',
    reaproveitavel: true,
    volumeMedido: '2.809 itens × 53 colunas · 2.790 contratos · 592 parceiros',
    armadilhas: [
      'O cabeçalho está na linha 3. Lido a partir da linha 1, o arquivo devolve 54 colunas sem nome.',
      'A última linha é rodapé de totais e é descartada.',
      'O export tem duas versões, com e sem CNPJ. A v1 exige a COM.',
      'O número do contrato não é chave: 72 números aparecem sob mais de um CNPJ.',
    ],
    extensoes: ['.xls', '.xlsx'],
  },
  {
    codigo: 'E2',
    nome: 'Inventário da ARYA',
    descricaoCurta: 'Export da plataforma — a foto do instante.',
    quemGera: 'Henrique',
    obrigatorio: true,
    linhaCabecalho: 0,
    colunasObrigatorias: [
      'ICCID',
      'CNPJ',
      'NUMERO CONTRATO EXTERNO',
      'ID PEDIDO',
      'ORGANIZACAO',
      'PLANO',
    ],
    colunasDesejaveis: [
      'MSISDN',
      'RAZAO SOCIAL',
      'NOME FANTASIA',
      'TIPO DO PLANO',
      'DATA DE EXPIRACAO DO SIM',
      'ABERTURA CONEXAO',
      'STATUS BLOQUEIO',
    ],
    colunaICCID: 'ICCID',
    colunaCNPJ: 'CNPJ',
    colunasData: ['DATA DE EXPIRACAO DO SIM'],
    reaproveitavel: false,
    motivoNaoReaproveitavel:
      'O inventário é foto do instante. Reusar o do mês passado fabrica exatamente a divergência que esta tela existe para prevenir.',
    volumeMedido: '212.366 linhas × 44 colunas · 212.366 ICCIDs distintos, zero duplicata',
    armadilhas: [
      'A célula vazia é a string vazia, não nulo. Um teste que só cheque nulo publica 100% onde há 72,73%.',
      'É uma foto do instante: não contém as linhas canceladas no período.',
      'O cliente aparece em NOME FANTASIA ou em RAZAO SOCIAL — casar só por um perde registro.',
      'STATUS CONEXAO é estado de sessão, não histórico de ativação.',
    ],
    extensoes: ['.xlsx', '.xls', '.csv'],
  },
  {
    codigo: 'E3',
    nome: 'Cancelamentos do mês',
    descricaoCurta: 'Planilha de controle dos cancelamentos executados.',
    quemGera: 'Henrique e/ou Lucka — ver a pergunta aberta abaixo',
    obrigatorio: true,
    linhaCabecalho: 0,
    colunasObrigatorias: ['ICCID', 'DATA CANCEL', 'CONTRATO SANKHYA'],
    colunasDesejaveis: ['NUMERO DO PROTOCOLO'],
    colunasRefEsperado: ['MOVIMENTAÇÃO', 'PÓS-PAGO PRÉ-PAGO'],
    colunaRefBloqueante: 'CONTRATO SANKHYA',
    colunaICCID: 'ICCID',
    colunasData: ['DATA CANCEL'],
    reaproveitavel: false,
    motivoNaoReaproveitavel: 'É o movimento do período — reusar o anterior repete cancelamento já cobrado.',
    volumeMedido: '27.483 linhas × 11 colunas · 27.333 ICCIDs distintos',
    armadilhas: [
      'A 11ª coluna não tem cabeçalho. Qualquer seleção por nome a perde — e é ela que carrega HINOVA CANCELOU.',
      'MOVIMENTAÇÃO e PÓS-PAGO PRÉ-PAGO são #REF! em 27.483 de 27.483 linhas. É o arquivo correto e normal.',
      'CONTRATO SANKHYA vem #REF! num bloco contíguo NO TEMPO — detectar por data de corte, nunca por lista de meses.',
      '150 ICCIDs aparecem duas vezes: contar por linha conta o mesmo chip duas vezes.',
    ],
    extensoes: ['.xlsx', '.xls', '.csv'],
  },
  {
    codigo: 'E6',
    nome: 'Conferência do mês anterior',
    descricaoCurta: 'A planilha do Lucka — o único portador do CANC.',
    quemGera: 'Lucka',
    obrigatorio: true,
    linhaCabecalho: 0,
    colunasObrigatorias: ['CNPJ', 'Parceiro', 'Total'],
    colunasDesejaveis: ['Cód. Parceiro', 'TTL ARYA', 'CORRETO'],
    colunaCNPJ: 'CNPJ',
    prefixoColunaMes: 'CANC',
    reaproveitavel: false,
    motivoNaoReaproveitavel:
      'O CANC é do mês. Reusar a conferência de dois meses atrás cobra de novo um cancelamento já cobrado.',
    volumeMedido: '532 parceiros × 8 colunas · CANC preenchido em 82 de 532',
    armadilhas: [
      'A coluna do cancelamento chama-se CANC <MMAA> — o mês está no nome, e o casamento é por prefixo.',
      'Branco na coluna CANC significa zero, não ausência de dado.',
      'CORRETO = Total − CANC é a regra de aceite, e ela é do cliente. A ARYA não entra nesta conta.',
    ],
    extensoes: ['.xls', '.xlsx'],
  },
  {
    codigo: 'E5',
    nome: 'Export da 1NCE',
    descricaoCurta: 'O estado na operadora — os dois lados.',
    quemGera: 'Henrique',
    obrigatorio: false,
    recomendado: true,
    linhaCabecalho: 0,
    colunasObrigatorias: ['ICCID'],
    colunasDesejaveis: ['STATUS', 'END_DATE', 'IMSI'],
    colunaICCID: 'ICCID',
    colunasData: ['END_DATE'],
    reaproveitavel: false,
    motivoNaoReaproveitavel: 'Também é foto do instante do lado da operadora.',
    volumeMedido: 'cobertura de 94,5% do escopo Plus',
    armadilhas: [
      'END_DATE vem vazio em 100% do lado PPU — e isso está correto.',
      'END_DATE vem em dois formatos. Parsear com um só descarta metade em silêncio.',
      'Sem este arquivo o alerta de maior valor por linha não existe: 3.414 linhas faturadas e mortas na operadora.',
    ],
    extensoes: ['.csv', '.xlsx', '.xls'],
  },
]

export const INSUMOS_POR_CODIGO = new Map(INSUMOS.map((i) => [i.codigo, i]))
