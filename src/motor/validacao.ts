/**
 * A validação de entrada — `spec 03 §7`.
 *
 * Ela existe porque três achados publicados na análise do G1 nasceram de arquivo mal
 * formado. **A validação não é conveniência: é a defesa contra publicar número falso.**
 *
 * Os dois comportamentos que mais importam, e que este arquivo implementa literalmente:
 *
 *   CA13 · um E3 com `#REF!` em `CONTRATO SANKHYA` AVISA e segue; com `#REF!` nas duas
 *          colunas fixas, INFORMA e segue; **nunca recusa**.
 *   CA14 · um ICCID em notação científica é RECUSADO, não truncado.
 */

import {
  COD_EMPRESA_PLUS,
  PREFIXO_ORGANIZACAO_FORA_DE_ESCOPO,
  type DefinicaoInsumo,
} from './insumos'
import {
  competencia,
  DIAGNOSTICOS_QUE_BLOQUEIAM,
  diagnosticaICCID,
  ehREF,
  formataData,
  normalizaCNPJ,
  parseData,
  parseDecimal,
  vazio,
  type DiagnosticoICCID,
} from './normalizacao'
import type { Achado, ChavesExtraidas, LeituraBruta, Medida } from './tipos'

export interface ContextoRodada {
  /** `YYYY-MM`, escolhido antes do upload. Não é inferido do arquivo. */
  mesReferencia: string
}

export interface SaidaValidacao {
  achados: Achado[]
  medidas: Medida[]
  chaves: ChavesExtraidas
}

const AMOSTRA = 5

/** Como cada forma de dano do ICCID se explica ao usuário, em três palavras. */
const LEGENDA: Record<DiagnosticoICCID, string> = {
  ok: 'íntegro',
  vazio: 'vazio',
  notacao_cientifica: 'notação científica',
  era_numero: 'chegou como número, e parece válido',
  tamanho_errado: 'não tem 19 dígitos',
  prefixo_desconhecido: 'prefixo fora dos dois conhecidos',
  nao_numerico: 'tem caractere que não é dígito',
}

export function valida(
  insumo: DefinicaoInsumo,
  leitura: LeituraBruta,
  ctx: ContextoRodada,
): SaidaValidacao {
  const achados: Achado[] = []
  const medidas: Medida[] = []
  const chaves: ChavesExtraidas = {}
  const { colunas, linhas } = leitura
  const total = linhas.length

  const temColuna = (nome: string) => colunas.some((c) => c.trim() === nome)

  // -- 1 · Colunas obrigatórias ------------------------------------------------
  const faltando = insumo.colunasObrigatorias.filter((c) => !temColuna(c))
  for (const c of faltando) {
    achados.push({
      regra: 'spec 03 §7 · coluna ausente',
      resultado: 'BLOQUEIA',
      mensagem: `O arquivo não tem a coluna \`${c}\`. Ele foi extraído com o filtro certo?`,
      acao:
        insumo.codigo === 'E1' && c === 'CNPJ'
          ? 'O export de contratos tem duas versões, com e sem CNPJ. A v1 exige a COM — reextraia com a coluna.'
          : 'Confira o filtro da extração e reexporte.',
    })
  }

  for (const c of insumo.colunasDesejaveis ?? []) {
    if (!temColuna(c)) {
      achados.push({
        regra: 'coluna desejável ausente',
        resultado: 'AVISA',
        mensagem: `A coluna \`${c}\` não veio. O motor roda sem ela, com menos sinal.`,
      })
    }
  }

  medidas.push({ rotulo: 'Linhas de dado', valor: total, denominador: leitura.linhasBrutas })
  medidas.push({
    rotulo: 'Colunas',
    valor: colunas.length,
    denominador: colunas.length,
    semPercentual: true,
  })

  /** NM10 — a exclusão da DoTelematics, aplicada a tudo que vira chave da rodada. */
  const noEscopo = (l: Record<string, string>) =>
    !(l['ORGANIZACAO'] ?? '').trim().toUpperCase().startsWith(PREFIXO_ORGANIZACAO_FORA_DE_ESCOPO)

  // -- 2 · Rodapé de totais (NM3) ---------------------------------------------
  if (leitura.rodapeDescartado) {
    achados.push({
      regra: 'NM3 · rodapé',
      resultado: 'INFORMA',
      mensagem: 'Última linha parece um total — desconsiderada.',
    })
  }

  // -- 3 · ICCID (NM1) — o bloqueio duro --------------------------------------
  if (insumo.colunaICCID && temColuna(insumo.colunaICCID)) {
    const col = insumo.colunaICCID
    const numericas = new Set(leitura.numericas[col] ?? [])
    const distintos = new Set<string>()

    // Uma passada só sobre as linhas. No arquivo real são 212.366 — reprocessar a coluna
    // uma vez por diagnóstico custaria quatro varreduras para produzir a mesma contagem.
    const porDiag = new Map<DiagnosticoICCID, { n: number; amostra: string[] }>()
    linhas.forEach((l, i) => {
      const bruto = (l[col] ?? '').trim()
      const d = diagnosticaICCID(bruto, numericas.has(i))
      if (d === 'ok' || d === 'prefixo_desconhecido') distintos.add(bruto)
      if (d === 'ok') return
      const e = porDiag.get(d) ?? { n: 0, amostra: [] }
      e.n++
      if (e.amostra.length < AMOSTRA) e.amostra.push(bruto || '(vazio)')
      porDiag.set(d, e)
    })

    const nDanificados = DIAGNOSTICOS_QUE_BLOQUEIAM.reduce(
      (s, d) => s + (porDiag.get(d)?.n ?? 0),
      0,
    )

    if (nDanificados > 0) {
      // A amostra traz UM exemplo de cada forma de dano, não cinco da mesma. O caso que
      // chegou como número é o que precisa aparecer: o texto dele parece um ICCID válido,
      // de 19 dígitos — e os quatro últimos já são zeros inventados pelo ponto flutuante.
      const amostra = DIAGNOSTICOS_QUE_BLOQUEIAM.flatMap((d) => {
        const e = porDiag.get(d)
        return e ? [`${e.amostra[0]}  ← ${LEGENDA[d]}${e.n > 1 ? ` (×${e.n})` : ''}`] : []
      })
      achados.push({
        regra: 'NM1 · CA14 · ICCID danificado',
        resultado: 'BLOQUEIA',
        mensagem: `${nDanificados} ICCIDs vieram danificados pelo Excel.`,
        amostra,
        acao:
          'Formate a coluna como TEXTO antes de abrir a planilha. A notação científica destrói os quatro últimos dígitos e é irreversível — não dá para consertar depois.',
      })
    }

    const semPrefixo = porDiag.get('prefixo_desconhecido')
    if (semPrefixo) {
      achados.push({
        regra: 'NM1 · prefixo fora dos dois conhecidos',
        resultado: 'AVISA',
        mensagem: `${semPrefixo.n} ICCIDs com 19 dígitos e prefixo diferente de 89556 e 89882.`,
        amostra: semPrefixo.amostra,
      })
    }

    const vazios = porDiag.get('vazio')?.n ?? 0
    if (vazios > 0) {
      achados.push({
        regra: 'NM1 · ICCID vazio',
        resultado: 'AVISA',
        mensagem: `${vazios} linhas sem ICCID — elas não entram em nenhum cruzamento por linha.`,
      })
    }

    medidas.push({
      rotulo: 'ICCIDs distintos',
      valor: distintos.size,
      denominador: total,
      nota:
        distintos.size < total - vazios
          ? `${total - vazios - distintos.size} repetições: contar por linha conta o mesmo chip mais de uma vez.`
          : undefined,
    })
    chaves.iccids = distintos
  }

  // -- 4 · CNPJ (NM2) ----------------------------------------------------------
  if (insumo.colunaCNPJ && temColuna(insumo.colunaCNPJ)) {
    const col = insumo.colunaCNPJ
    let mascarados = 0
    let invalidos = 0
    let vaziosCnpj = 0
    const distintos = new Set<string>()
    const amostraInvalida: string[] = []

    for (const l of linhas) {
      const v = l[col] ?? ''
      if (vazio(v)) {
        vaziosCnpj++
        continue
      }
      const n = normalizaCNPJ(v)
      if (!n.valor) {
        invalidos++
        if (amostraInvalida.length < AMOSTRA) amostraInvalida.push(v)
        continue
      }
      if (n.vinhaMascarado) mascarados++
      distintos.add(n.valor)
    }

    medidas.push({
      rotulo: 'CNPJs distintos, normalizados',
      valor: distintos.size,
      denominador: total,
      semPercentual: true,
      nota: mascarados
        ? `${mascarados} vieram mascarados. Sem a NM2 o join literal casaria ZERO clientes.`
        : 'Vieram crus, 14 dígitos. O outro lado vem mascarado — a NM2 é o que faz os dois casarem.',
    })
    if (vaziosCnpj > 0) {
      achados.push({
        regra: 'NM2 · CNPJ vazio',
        resultado: 'AVISA',
        mensagem: `${vaziosCnpj} de ${total} linhas sem CNPJ. O CNPJ é metade da chave do cliente.`,
      })
    }
    if (invalidos > 0) {
      achados.push({
        regra: 'NM2 · CNPJ ilegível',
        resultado: 'AVISA',
        mensagem: `${invalidos} CNPJs não reduziram a 14 dígitos.`,
        amostra: amostraInvalida,
      })
    }
    chaves.cnpjs = distintos
  }

  // -- 5 · #REF! nas colunas que sempre vêm assim (NM6) ------------------------
  const fixasComREF = (insumo.colunasRefEsperado ?? []).filter(
    (c) => temColuna(c) && linhas.some((l) => ehREF(l[c])),
  )
  if (fixasComREF.length > 0) {
    const n = linhas.filter((l) => fixasComREF.every((c) => ehREF(l[c]))).length
    achados.push({
      regra: 'spec 03 §7 · CA13 · #REF! nas colunas fixas',
      resultado: 'INFORMA',
      mensagem: `\`${fixasComREF.join('` e `')}\` vêm \`#REF!\` em ${n} de ${total} linhas. Estas duas colunas vêm sempre assim. Não são usadas.`,
    })
  }

  // -- 6 · #REF! na coluna que desliga o cruzamento por contrato ---------------
  if (insumo.colunaRefBloqueante && temColuna(insumo.colunaRefBloqueante)) {
    const col = insumo.colunaRefBloqueante
    const colData = insumo.colunasData?.[0]
    const comREF = linhas.filter((l) => ehREF(l[col]))
    if (comREF.length > 0) {
      // Bloco CONTÍGUO a partir de uma data de corte — nunca lista fixa de meses.
      // Uma lista de meses deixaria passar as linhas do mês em que a operação voltou
      // a preencher a coluna.
      let corte: Date | null = null
      const porMes = new Map<string, { ref: number; total: number }>()
      if (colData) {
        for (const l of comREF) {
          const d = parseData(l[colData])
          if (d && (!corte || d < corte)) corte = d
        }
        for (const l of linhas) {
          const d = parseData(l[colData])
          if (!d) continue
          const k = competencia(d)
          const e = porMes.get(k) ?? { ref: 0, total: 0 }
          e.total++
          if (ehREF(l[col])) e.ref++
          porMes.set(k, e)
        }
      }
      const pct = ((comREF.length / total) * 100).toFixed(1)
      const desde = corte ? ` a partir de ${formataData(corte)}` : ''
      // O mês em que o corte cai é parcial por definição — não é a operação voltando a
      // preencher. Os que interessam são os DEPOIS dele: é neles que uma detecção por
      // lista fixa de meses deixaria linha boa passar como ilegível.
      const mesDoCorte = corte ? competencia(corte) : ''
      const parciais = [...porMes.entries()]
        .filter(([k, e]) => e.ref > 0 && e.ref < e.total && k > mesDoCorte)
        .map(([k, e]) => `${k}: ${e.ref} de ${e.total}`)

      achados.push({
        regra: 'spec 03 §7 · CA13 · #REF! em CONTRATO SANKHYA',
        resultado: 'AVISA',
        mensagem: `${comREF.length} linhas (${pct}%) sem contrato legível${desde}. O cruzamento por contrato fica desligado nesse bloco.`,
        amostra: parciais.length
          ? [`Meses parcialmente preenchidos — a operação voltou a preencher: ${parciais.join(' · ')}`]
          : undefined,
      })

      medidas.push({
        rotulo: 'Linhas com contrato legível',
        valor: total - comREF.length,
        denominador: total,
        nota: 'O que está fora deste denominador não é divergência — é o `#REF!`.',
      })
    }
  }

  // -- 7 · Datas (NM5) ---------------------------------------------------------
  for (const col of insumo.colunasData ?? []) {
    if (!temColuna(col)) continue
    let naoReconhecidas = 0
    let preenchidas = 0
    const amostra: string[] = []
    for (const l of linhas) {
      const v = l[col] ?? ''
      if (vazio(v) || ehREF(v)) continue
      preenchidas++
      if (!parseData(v)) {
        naoReconhecidas++
        if (amostra.length < AMOSTRA) amostra.push(v)
      }
    }
    if (naoReconhecidas > 0) {
      achados.push({
        regra: 'NM5 · data ilegível',
        resultado: 'AVISA',
        mensagem: `${naoReconhecidas} datas não reconhecidas em \`${col}\`.`,
        amostra,
      })
    }
    medidas.push({
      rotulo: `Cobertura de \`${col}\``,
      valor: preenchidas - naoReconhecidas,
      denominador: total,
      nota:
        preenchidas < total
          ? `${total - preenchidas} células vazias. A célula vazia é a string vazia — um teste de nulo devolveria cobertura de 100%.`
          : undefined,
    })
  }

  // -- 8 · Empresa e escopo (NM10) ---------------------------------------------
  if (temColuna('Cod. Empresa')) {
    const fora = linhas.filter((l) => !vazio(l['Cod. Empresa']) && l['Cod. Empresa'].trim() !== COD_EMPRESA_PLUS)
    if (fora.length > 0) {
      achados.push({
        regra: 'spec 03 §7 · empresa',
        resultado: 'INFORMA',
        mensagem: `O arquivo traz ${fora.length} linhas de outra empresa.`,
      })
    }
  }
  if (temColuna('ORGANIZACAO')) {
    const fora = linhas.filter((l) =>
      (l['ORGANIZACAO'] ?? '').trim().toUpperCase().startsWith(PREFIXO_ORGANIZACAO_FORA_DE_ESCOPO),
    )
    achados.push({
      regra: 'NM10 · DoTelematics',
      resultado: 'INFORMA',
      mensagem:
        fora.length > 0
          ? `${fora.length} linhas excluídas por não serem Plus (\`ORGANIZACAO\` começa com \`${PREFIXO_ORGANIZACAO_FORA_DE_ESCOPO}\`).`
          : `Nenhuma linha fora de escopo. A fronteira é a organização na 1NCE, nunca o CNPJ — filtrar por CNPJ derrubaria linha Plus junto.`,
    })
    medidas.push({
      rotulo: 'Linhas no escopo Plus',
      valor: total - fora.length,
      denominador: total,
    })
  }

  // -- 9 · Invariante do E1 ----------------------------------------------------
  if (insumo.codigo === 'E1' && temColuna('Qtd. Atual')) {
    let ok = 0
    let checadas = 0
    for (const l of linhas) {
      const a = parseDecimal(l['Qtd. Atual'])
      const p = parseDecimal(l['Qtd. Prevista'])
      const c = parseDecimal(l['Qtd. Cancelada'])
      if (a === null || p === null || c === null) continue
      checadas++
      if (Math.abs(a - (p - c)) < 1e-9) ok++
    }
    medidas.push({
      rotulo: 'Invariante `Atual = Prevista − Cancelada`',
      valor: ok,
      denominador: checadas,
    })
    if (checadas > 0 && ok < checadas) {
      achados.push({
        regra: 'invariante do contrato',
        resultado: 'AVISA',
        mensagem: `${checadas - ok} de ${checadas} itens quebram \`Atual = Prevista − Cancelada\`. No arquivo real ela vale em 2.809 de 2.809 — a quebra sugere export parcial.`,
      })
    }
    chaves.contratos = new Set(
      linhas
        .map((l) => `${normalizaCNPJ(l['CNPJ']).valor ?? '?'}|${(l['Nro. Contrato'] ?? '').trim()}`)
        .filter((k) => !k.endsWith('|')),
    )
  }

  // -- 10 · E2 · os contratos que a plataforma conhece --------------------------
  if (insumo.codigo === 'E2' && temColuna('NUMERO CONTRATO EXTERNO')) {
    // A NM10 entra ANTES da chave. Um contrato da DoTelematics que sobrevivesse até aqui
    // apareceria como `DC02` — "citado pela plataforma e ausente do export" — quando na
    // verdade ele é de outra empresa e nunca deveria estar no export da Plus.
    const doEscopo = linhas.filter(noEscopo)
    const comContrato = new Set<string>()
    let orfas = 0
    for (const l of doEscopo) {
      const nro = (l['NUMERO CONTRATO EXTERNO'] ?? '').trim()
      if (vazio(nro)) {
        orfas++
        continue
      }
      comContrato.add(`${normalizaCNPJ(l['CNPJ']).valor ?? '?'}|${nro}`)
    }
    chaves.contratos = comContrato
    medidas.push({
      rotulo: 'Linhas com número de contrato, no escopo Plus',
      valor: doEscopo.length - orfas,
      denominador: doEscopo.length,
      nota: orfas
        ? `${orfas} órfãs — linha na ARYA sem contrato no ERP. As da faixa 89882 são órfãs por natureza e não contam como defeito.`
        : undefined,
    })
  }

  // -- 11 · E6 · a coluna CANC <MMAA>, casada por PREFIXO ----------------------
  if (insumo.prefixoColunaMes) {
    const colCanc = colunas.find((c) => c.trim().toUpperCase().startsWith(insumo.prefixoColunaMes!))
    if (!colCanc) {
      achados.push({
        regra: 'spec 02 §1 · E6 sem a coluna do CANC',
        resultado: 'BLOQUEIA',
        mensagem: `Nenhuma coluna começa com \`${insumo.prefixoColunaMes}\`. O E6 é o único portador do \`CANC\`, e \`CORRETO = Total − CANC\` é a regra de aceite.`,
        acao: 'Suba a planilha de conferência que tem a coluna do cancelamento do mês.',
      })
    } else {
      const mm = /(\d{2})\s*(\d{2})\s*$/.exec(colCanc.trim())
      const esperado = mesAnterior(ctx.mesReferencia)
      let declarado: string | undefined
      if (mm) declarado = `20${mm[2]}-${mm[1]}`
      chaves.mesDeclarado = declarado

      if (!declarado) {
        achados.push({
          regra: 'E6 · mês não legível no nome da coluna',
          resultado: 'AVISA',
          mensagem: `A coluna \`${colCanc}\` não traz o mês no formato \`MMAA\`. O mês está no nome da coluna, e é assim que o motor sabe de qual competência é o CANC.`,
        })
      } else if (declarado !== esperado) {
        achados.push({
          regra: 'LM6 · recortes diferentes',
          resultado: 'AVISA',
          mensagem: `A coluna é \`${colCanc}\` — competência ${declarado} — e o mês anterior ao de referência é ${esperado}. Comparar recortes diferentes produz divergência que não existe.`,
        })
      } else {
        achados.push({
          regra: 'E6 · competência confere',
          resultado: 'INFORMA',
          mensagem: `Coluna \`${colCanc}\` reconhecida: o \`CANC\` é da competência ${declarado}, que é o mês anterior a ${ctx.mesReferencia}.`,
        })
      }

      const preenchidas = linhas.filter((l) => !vazio(l[colCanc])).length
      medidas.push({
        rotulo: `\`${colCanc}\` preenchida`,
        valor: preenchidas,
        denominador: total,
        nota: 'Branco significa zero, não ausência de dado.',
      })
    }
  }

  return { achados, medidas, chaves }
}

/** `YYYY-MM` do mês anterior. */
export function mesAnterior(mes: string): string {
  const [a, m] = mes.split('-').map(Number)
  const d = new Date(Date.UTC(a, m - 2, 1))
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`
}

/** O pior resultado presente na lista — é ele que decide o estado do arquivo. */
export function pior(achados: Achado[]): 'BLOQUEIA' | 'AVISA' | 'INFORMA' {
  if (achados.some((a) => a.resultado === 'BLOQUEIA')) return 'BLOQUEIA'
  if (achados.some((a) => a.resultado === 'AVISA')) return 'AVISA'
  return 'INFORMA'
}
