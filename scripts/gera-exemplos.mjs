/**
 * Gera a massa sintética de `public/exemplos/`.
 *
 * 🔴 **Regra única e inegociável deste script: nenhum dado real do cliente entra aqui.**
 * Os arquivos de `plus-processo/amostras/` são dado pessoal em volume e este POC é público.
 *
 * O que é copiado do real é a **estrutura e a armadilha** — cabeçalho na linha 3, rodapé
 * de totais, `#REF!` em bloco contíguo no tempo, ICCID passado pelo Excel como número,
 * CNPJ mascarado de um lado e cru do outro. Os valores são inventados.
 *
 *   node scripts/gera-exemplos.mjs
 */

import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import * as XLSX from 'xlsx'

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..')
const SAIDA = join(RAIZ, 'public', 'exemplos')
mkdirSync(SAIDA, { recursive: true })

// Gerador determinístico: rodar duas vezes tem de produzir o mesmo arquivo, senão o
// diff do repositório vira ruído a cada regeneração.
let semente = 20260812
const rnd = () => ((semente = (semente * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff)
const inteiro = (a, b) => a + Math.floor(rnd() * (b - a + 1))
const escolhe = (xs) => xs[inteiro(0, xs.length - 1)]

// --------------------------------------------------------------------------
// O universo compartilhado. Os três arquivos precisam falar dos MESMOS clientes,
// senão a cobertura cruzada não tem o que mostrar.
// --------------------------------------------------------------------------

const PARCEIROS = [
  'RASTRO ALERT MONITORAMENTO LTDA',
  'RASTRO ALERT SERVICOS DE TECNOLOGIA LTDA',
  'SEGTRACK GESTAO DE FROTAS SA',
  'VIA SEGURA BENS VEICULARES LTDA',
  'ALPHA SECURITY PROTECAO VEICULAR LTDA',
  'NORTE CONECTA TELEMETRIA LTDA',
  'PONTO CERTO RASTREAMENTO EIRELI',
  'GUARDIAO SUL ASSOCIACAO DE PROTECAO',
  'TELEMETRIA CAMPINAS LTDA',
  'MOBI FROTA SOLUCOES LTDA',
  'CONECTA LESTE M2M LTDA',
  'SIGA SEGURO RASTREADORES LTDA',
]

/** CNPJ cru, 14 dígitos. A Sankhya vai entregar mascarado; a ARYA, assim. */
const CNPJS = PARCEIROS.map((_, i) => String(10000000000000 + i * 1111111 + 191).padStart(14, '0'))

function mascara(cnpj) {
  return `${cnpj.slice(0, 2)}.${cnpj.slice(2, 5)}.${cnpj.slice(5, 8)}/${cnpj.slice(8, 12)}-${cnpj.slice(12)}`
}

const PLANOS = [
  ['PLUS 5MB TRAD', 'TRADICIONAL', 5],
  ['PLUS 10MB TRAD', 'TRADICIONAL', 10],
  ['PLUS 20MB TRAD', 'TRADICIONAL', 20],
  ['PLUS PPU 50MB', 'PPU', 50],
  ['PLUS PPU 100MB', 'PPU', 100],
]

/** Contratos: alguns em ambos os lados, alguns só num — é isso que a cobertura mede. */
const CONTRATOS = []
for (let i = 0; i < 46; i++) {
  const p = i % PARCEIROS.length
  CONTRATOS.push({
    numero: String(3100 + i),
    parceiro: PARCEIROS[p],
    codParceiro: String(2000 + p),
    cnpj: CNPJS[p],
    plano: PLANOS[i % PLANOS.length],
    aditivoDe: i % 7 === 3 ? String(3100 + i - 1) : '',
    // 4 contratos ficam FORA do inventário: o DC01.
    soNoExport: i >= 42,
  })
}
// Dois números de contrato repetidos sob CNPJ diferente — a colisão que faz o número
// sozinho não servir de chave.
CONTRATOS.push({
  numero: '3105',
  parceiro: PARCEIROS[7],
  codParceiro: '2007',
  cnpj: CNPJS[7],
  plano: PLANOS[2],
  aditivoDe: '',
  soNoExport: false,
})

const ICCID_BASE = 8955610000000000000n
let seqICCID = 0n
function proximoICCID(internacional = false) {
  seqICCID += 1n
  const base = internacional ? 8988210000000000000n : ICCID_BASE
  return String(base + seqICCID * 7n)
}

// --------------------------------------------------------------------------
// E1 · Contratos da Sankhya — cabeçalho na linha 3, rodapé de totais, CNPJ mascarado
// --------------------------------------------------------------------------

const CAB_E1 = [
  'Nro. Contrato',
  'Cód. Parceiro',
  'Parceiro',
  'CNPJ',
  'Cód. Produto',
  'Produto',
  'Qtd. Prevista',
  'Qtd. Cancelada',
  'Qtd. Atual',
  'Vlr. Unit',
  'Valor',
  'Aditivo de',
  'Periodicidade do Faturamento',
  'Cod. Empresa',
  'Situação do Contrato',
]

function linhasE1() {
  const linhas = []
  let totalQtd = 0
  let totalValor = 0
  for (const c of CONTRATOS) {
    const prevista = inteiro(20, 900)
    const cancelada = inteiro(0, Math.floor(prevista * 0.12))
    const atual = prevista - cancelada // a invariante vale em 100% do arquivo real
    const unit = [4.9, 5.5, 5.9, 6.29, 7.4][inteiro(0, 4)]
    // `Valor` é a fonte da verdade: o unitário é arredondado para exibição e diverge.
    const valor = Number((atual * unit).toFixed(2))
    const prePago = c.numero.endsWith('7')
    totalQtd += atual
    totalValor += valor
    linhas.push([
      c.numero,
      c.codParceiro,
      c.parceiro,
      mascara(c.cnpj),
      prePago ? '68' : '6',
      // O `Produto` vem VAZIO nos itens de R$ 0,50 — a linha transferida.
      unit === 4.9 ? '' : `GESTAO DE CONECTIVIDADE ${c.plano[0]}`,
      prevista,
      cancelada,
      atual,
      unit,
      valor,
      c.aditivoDe,
      prePago ? 'Anual' : 'Mensal',
      // Duas linhas de outra empresa — o ERP já é multiempresa.
      c.numero === '3110' || c.numero === '3111' ? '7' : '5',
      'ATIVO',
    ])
  }
  linhas.push([
    '',
    '',
    'TOTAL GERAL',
    '',
    '',
    '',
    '',
    '',
    totalQtd,
    '',
    Number(totalValor.toFixed(2)),
    '',
    '',
    '',
    '',
  ])
  return linhas
}

function montaE1(comCNPJ) {
  const cab = comCNPJ ? CAB_E1 : CAB_E1.filter((c) => c !== 'CNPJ')
  const iCNPJ = CAB_E1.indexOf('CNPJ')
  const corpo = linhasE1().map((l) => (comCNPJ ? l : l.filter((_, i) => i !== iCNPJ)))
  // As duas primeiras linhas são o cabeçalho do relatório do ERP. É por isso que o
  // cabeçalho real está na linha 3 — e ler a partir da linha 1 devolve colunas sem nome.
  return [
    ['PLUS IOT LTDA — Relatório de Contratos', '', '', '', '', ''],
    [`Emitido em 12/08/2026 08:41 — Empresa 5${comCNPJ ? '' : '  (layout sem CNPJ)'}`],
    cab,
    ...corpo,
  ]
}

// --------------------------------------------------------------------------
// E2 · Inventário da ARYA — ICCID como TEXTO, célula vazia como string vazia
// --------------------------------------------------------------------------

const CAB_E2 = [
  'ICCID',
  'MSISDN',
  'CNPJ',
  'RAZAO SOCIAL',
  'NOME FANTASIA',
  'NUMERO CONTRATO EXTERNO',
  'ID PEDIDO',
  'ORGANIZACAO',
  'PLANO',
  'TIPO DO PLANO',
  'DATA DE EXPIRACAO DO SIM',
  'ABERTURA CONEXAO',
  'STATUS BLOQUEIO',
  'STATUS CONEXAO',
]

function linhasE2(danificaICCID) {
  const linhas = []
  const noInventario = CONTRATOS.filter((c) => !c.soNoExport)
  let pedido = 7100

  for (const c of noInventario) {
    const qtd = inteiro(4, 14)
    pedido++
    for (let i = 0; i < qtd; i++) {
      const iccid = proximoICCID()
      const ppu = c.plano[1] === 'PPU'
      linhas.push([
        iccid,
        `5511${inteiro(900000000, 999999999)}`,
        c.cnpj, // cru, 14 dígitos — o outro lado vem mascarado
        c.parceiro,
        c.parceiro.split(' ').slice(0, 2).join(' '),
        c.numero,
        `PED-${pedido}`,
        'PLUS IOT — TRAD',
        c.plano[0],
        c.plano[1],
        // A família PPU quase não tem expiração preenchida, e a célula vazia é a
        // STRING VAZIA. Um teste de nulo publicaria cobertura de 100%.
        ppu ? '' : `2027-${String(inteiro(1, 12)).padStart(2, '0')}-15`,
        rnd() < 0.09 ? '' : `2025-${String(inteiro(1, 12)).padStart(2, '0')}-03`,
        rnd() < 0.03 ? 'BLOQUEADO' : 'DESBLOQUEADO',
        rnd() < 0.4 ? 'ONLINE' : 'OFFLINE',
      ])
    }
  }

  // Órfãs: linha na plataforma sem número de contrato.
  for (let i = 0; i < 22; i++) {
    linhas.push([
      proximoICCID(),
      `5511${inteiro(900000000, 999999999)}`,
      CNPJS[i % CNPJS.length],
      PARCEIROS[i % PARCEIROS.length],
      '',
      '', // é isto que faz dela órfã
      `PED-${7300 + (i % 4)}`,
      'PLUS IOT — TRAD',
      'PLUS 10MB TRAD',
      'TRADICIONAL',
      '2027-05-15',
      '',
      'DESBLOQUEADO',
      'OFFLINE',
    ])
  }

  // Faixa internacional 89882: sem contrato POR NATUREZA. Contá-la como órfã é
  // reportar como defeito uma característica do produto.
  for (let i = 0; i < 6; i++) {
    linhas.push([
      proximoICCID(true),
      '',
      CNPJS[i % CNPJS.length],
      PARCEIROS[i % PARCEIROS.length],
      '',
      '',
      `PED-${7400 + i}`,
      'PLUS IOT — TRAD',
      'PLUS PPU 50MB',
      'PPU',
      '',
      '',
      'DESBLOQUEADO',
      'OFFLINE',
    ])
  }

  // DoTelematics: outra empresa. A fronteira é a ORGANIZACAO, nunca o CNPJ — os
  // clientes dela também são clientes Plus.
  for (let i = 0; i < 9; i++) {
    linhas.push([
      proximoICCID(),
      `5531${inteiro(900000000, 999999999)}`,
      CNPJS[i % 3],
      PARCEIROS[i % 3],
      '',
      String(9800 + i),
      `PED-${7500 + i}`,
      'HP DO BRASIL — TELEMATICS',
      'PLUS 5MB TRAD',
      'TRADICIONAL',
      '2027-02-15',
      '2025-06-03',
      'DESBLOQUEADO',
      'ONLINE',
    ])
  }

  // Contratos que a plataforma cita e o export não traz: o DC02.
  for (let i = 0; i < 5; i++) {
    linhas.push([
      proximoICCID(),
      `5511${inteiro(900000000, 999999999)}`,
      CNPJS[i],
      PARCEIROS[i],
      '',
      String(4900 + i),
      `PED-${7600 + i}`,
      'PLUS IOT — TRAD',
      'PLUS 20MB TRAD',
      'TRADICIONAL',
      '2027-09-15',
      '2025-01-03',
      'DESBLOQUEADO',
      'ONLINE',
    ])
  }

  if (danificaICCID) {
    // As duas formas em que o Excel destrói a chave, e a segunda é a traiçoeira:
    // como número, o texto formatado NÃO parece errado — mas os 4 últimos dígitos
    // já se perderam, porque MAX_SAFE_INTEGER tem 16 dígitos e o ICCID tem 19.
    for (let i = 0; i < 4; i++) {
      const l = [...linhas[i * 9]]
      l[0] = '8.95561E+18'
      linhas.push(l)
    }
    for (let i = 0; i < 3; i++) {
      const l = [...linhas[i * 11 + 1]]
      l[0] = Number(l[0]) // ← entra na planilha com TIPO numérico
      linhas.push(l)
    }
  }

  linhas.push(['TOTAL', '', '', '', '', '', '', '', '', '', '', '', '', String(linhas.length)])
  return linhas
}

// --------------------------------------------------------------------------
// E3 · Cancelamentos — o arquivo mais traiçoeiro dos três
// --------------------------------------------------------------------------

const CAB_E3 = [
  'ICCID',
  'MSISDN',
  'CLIENTE',
  'DATA CANCEL',
  'CONTRATO SANKHYA',
  'NUMERO DO PROTOCOLO',
  'MOVIMENTAÇÃO',
  'PÓS-PAGO PRÉ-PAGO',
  'MOTIVO',
  'RESPONSAVEL',
  '', // ← a 11ª coluna não tem cabeçalho. É ela que carrega HINOVA CANCELOU.
]

/** A data a partir da qual a coluna do contrato virou `#REF!` — um bloco CONTÍGUO. */
const CORTE_REF = new Date(Date.UTC(2026, 4, 4)) // 04/05/2026

function linhasE3() {
  const linhas = []
  const inicio = Date.UTC(2025, 1, 10)
  const fim = Date.UTC(2026, 7, 28)

  for (let i = 0; i < 260; i++) {
    const t = inicio + Math.floor(((fim - inicio) * i) / 260)
    const d = new Date(t)
    const c = CONTRATOS[i % CONTRATOS.length]
    const depoisDoCorte = d >= CORTE_REF
    const agosto = d.getUTCFullYear() === 2026 && d.getUTCMonth() === 7

    // Maio, junho e julho estão 100% #REF!. Agosto está pela metade — a operação
    // voltou a preencher. Uma detecção por lista de meses deixaria agosto passar.
    const ref = depoisDoCorte && (!agosto || rnd() < 0.52)

    linhas.push([
      proximoICCID(),
      `5511${inteiro(900000000, 999999999)}`,
      c.parceiro,
      formataBR(d),
      ref ? '#REF!' : c.numero,
      String(30000 + i),
      '#REF!', // 100% das linhas, no arquivo real
      '#REF!', // idem
      escolhe(['INADIMPLENCIA', 'SOLICITACAO CLIENTE', 'TROCA DE FORNECEDOR', 'FIM DE CONTRATO']),
      escolhe(['HENRIQUE', 'SUPORTE HINOVA', 'HENRIQUE']),
      rnd() < 0.06 ? 'HINOVA CANCELOU' : '',
    ])
  }

  // As 81 células não-data do arquivo real, na mesma forma: dia e mês colados sem
  // barra, e as marcas que alguém digitou no lugar da data.
  for (const ruim of ['2705/2025', '2705/2025', 'x', 'xx', '00/00/0000']) {
    const l = [...linhas[inteiro(0, 200)]]
    l[0] = proximoICCID()
    l[3] = ruim
    linhas.push(l)
  }

  // 150 ICCIDs aparecem 2× no arquivo real: lote reimportado. Contar por linha
  // conta o mesmo chip duas vezes.
  for (let i = 0; i < 8; i++) {
    const l = [...linhas[i * 13]]
    l[5] = '35834'
    linhas.push(l)
  }

  linhas.push(['TOTAL', '', '', '', '', String(linhas.length), '', '', '', '', ''])
  return linhas
}

function formataBR(d) {
  const p = (n) => String(n).padStart(2, '0')
  return `${p(d.getUTCDate())}/${p(d.getUTCMonth() + 1)}/${d.getUTCFullYear()}`
}

// --------------------------------------------------------------------------
// E6 · A conferência do mês anterior — o único portador do CANC
// --------------------------------------------------------------------------

function montaE6(rotuloMes) {
  const cab = ['CNPJ', 'Cód. Parceiro', 'Parceiro', 'Total', 'TTL ARYA', `CANC ${rotuloMes}`, 'CORRETO', 'DIF']
  const linhas = [cab]
  let tTotal = 0
  let tArya = 0

  PARCEIROS.forEach((p, i) => {
    const total = inteiro(60, 2400)
    // O CANC vem preenchido numa minoria dos parceiros — e branco significa ZERO,
    // não ausência de dado.
    const canc = rnd() < 0.35 ? inteiro(1, 90) : ''
    const correto = total - (canc === '' ? 0 : canc)
    const arya = correto + (rnd() < 0.25 ? inteiro(-12, 12) : 0)
    tTotal += total
    tArya += arya
    linhas.push([
      mascara(CNPJS[i]),
      String(2000 + i),
      p,
      total,
      arya,
      canc,
      correto, // CORRETO = Total − CANC. A ARYA não entra nesta conta.
      arya - correto,
    ])
  })

  linhas.push(['', '', 'TOTAL', tTotal, tArya, '', '', ''])
  return linhas
}

// --------------------------------------------------------------------------
// E5 · Export da 1NCE
// --------------------------------------------------------------------------

function montaE5() {
  const linhas = [['ICCID', 'IMSI', 'STATUS', 'END_DATE', 'LABEL']]
  for (let i = 0; i < 180; i++) {
    const ppu = i % 3 === 0
    linhas.push([
      proximoICCID(),
      String(901405000000000 + i),
      rnd() < 0.05 ? 'deactivated' : 'enabled',
      // END_DATE vem VAZIO em 100% do lado PPU, e isso está correto. Do outro lado
      // ele vem em dois formatos — parsear com um só descarta metade em silêncio.
      ppu ? '' : i % 2 === 0 ? '2027-03-31' : '31/03/2027',
      ppu ? 'PPU' : 'CALL OFF',
    ])
  }
  linhas[40][3] = 'n/a'
  linhas[95][3] = 'sem data'
  linhas.push(['TOTAL', '', '', '', String(linhas.length - 1)])
  return linhas
}

// --------------------------------------------------------------------------

function grava(nome, aoa, tipo, formataColunaAComo0 = false) {
  const ws = XLSX.utils.aoa_to_sheet(aoa)

  // O caso que engana de verdade: a célula é numérica, mas o formato é `0` em vez de
  // Geral, então ela EXIBE 19 dígitos e parece um ICCID perfeito. Os quatro últimos já
  // são zeros inventados pelo ponto flutuante — MAX_SAFE_INTEGER tem 16 dígitos.
  // Só o TIPO da célula denuncia, e é por isso que o leitor o consulta.
  if (formataColunaAComo0) {
    const r = XLSX.utils.decode_range(ws['!ref'])
    for (let i = r.s.r; i <= r.e.r; i++) {
      const cel = ws[XLSX.utils.encode_cell({ r: i, c: 0 })]
      if (cel && cel.t === 'n') cel.z = '0'
    }
  }

  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, ws, 'Planilha1')
  const buf = XLSX.write(wb, { bookType: tipo, type: 'buffer' })
  writeFileSync(join(SAIDA, nome), buf)
  console.log(`  ${nome.padEnd(38)} ${aoa.length - 1} linhas`)
}

function gravaCSV(nome, aoa) {
  const ws = XLSX.utils.aoa_to_sheet(aoa)
  // Sem BOM: o BOM entra no nome da primeira coluna e quebra o casamento por nome.
  writeFileSync(join(SAIDA, nome), XLSX.utils.sheet_to_csv(ws), 'utf8')
  console.log(`  ${nome.padEnd(38)} ${aoa.length - 1} linhas`)
}

console.log('Gerando massa sintética — nenhum dado real do cliente:\n')
grava('E1-contratos.xls', montaE1(true), 'biff8')
grava('E1-contratos-sem-cnpj.xls', montaE1(false), 'biff8')
grava('E2-inventario.xlsx', [CAB_E2, ...linhasE2(false)], 'xlsx')
grava('E2-inventario-iccid-danificado.xlsx', [CAB_E2, ...linhasE2(true)], 'xlsx', true)
grava('E3-cancelamentos.xlsx', [CAB_E3, ...linhasE3()], 'xlsx')
grava('E6-conferencia.xls', montaE6('0726'), 'biff8')
grava('E6-conferencia-mes-errado.xls', montaE6('0526'), 'biff8')
gravaCSV('E5-1nce.csv', montaE5())
console.log('\nPronto. Os arquivos ficaram em public/exemplos/.')
