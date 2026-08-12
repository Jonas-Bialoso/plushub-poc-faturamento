/// <reference lib="webworker" />
/**
 * O worker de leitura e validação.
 *
 * Existe por uma razão medida: **ler o inventário real leva ~55 s** — mais que o timeout
 * de muitos proxies, e isso ANTES de o motor começar. Rodar isso na thread da interface
 * congelaria a tela e o usuário não saberia se travou. `spec 04 · F6`.
 */

import { INSUMOS_POR_CODIGO } from './insumos'
import { leArquivo } from './leitor'
import type { CodigoInsumo, ResultadoValidacao } from './tipos'
import { pior, valida } from './validacao'

export interface PedidoWorker {
  id: number
  codigo: CodigoInsumo
  nomeArquivo: string
  bytes: number
  dados: ArrayBuffer
  mesReferencia: string
  /** Aba escolhida pelo usuário. Sem ela, o leitor escolhe a que mais reconhece. */
  aba?: string
}

export type RespostaWorker =
  | { id: number; tipo: 'etapa'; etapa: 'lendo' | 'validando' }
  | { id: number; tipo: 'pronto'; resultado: ResultadoValidacao }
  | { id: number; tipo: 'erro'; mensagem: string }

const ctx = self as unknown as DedicatedWorkerGlobalScope

ctx.onmessage = (ev: MessageEvent<PedidoWorker>) => {
  const { id, codigo, nomeArquivo, bytes, dados, mesReferencia, aba } = ev.data
  const t0 = Date.now()
  const insumo = INSUMOS_POR_CODIGO.get(codigo)

  if (!insumo) {
    responde({ id, tipo: 'erro', mensagem: `Insumo desconhecido: ${codigo}` })
    return
  }

  try {
    responde({ id, tipo: 'etapa', etapa: 'lendo' })
    const leitura = leArquivo(dados, nomeArquivo, insumo, aba)

    responde({ id, tipo: 'etapa', etapa: 'validando' })
    const { achados, medidas, chaves } = valida(insumo, leitura, { mesReferencia })

    const veredito = pior(achados)
    const resultado: ResultadoValidacao = {
      codigo,
      arquivo: nomeArquivo,
      bytes,
      estado:
        veredito === 'BLOQUEIA'
          ? 'bloqueado'
          : veredito === 'AVISA'
            ? 'aprovado_com_avisos'
            : 'aprovado',
      achados,
      medidas,
      // As linhas ficam no worker: copiar 212 mil registros de volta pela fronteira do
      // postMessage custaria mais que a leitura. A tela só precisa do resumo.
      leitura: { ...leitura, linhas: [], numericas: {} },
      // O conjunto de ICCIDs também fica — só o tamanho dele virou medida, e a cobertura
      // cruzada da rodada é por contrato.
      chaves: { contratos: chaves.contratos, cnpjs: chaves.cnpjs, mesDeclarado: chaves.mesDeclarado },
      msTotal: Date.now() - t0,
    }
    responde({ id, tipo: 'pronto', resultado })
  } catch (e) {
    responde({
      id,
      tipo: 'erro',
      mensagem: e instanceof Error ? e.message : String(e),
    })
  }
}

function responde(r: RespostaWorker) {
  ctx.postMessage(r)
}
