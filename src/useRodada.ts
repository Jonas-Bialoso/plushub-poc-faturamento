/**
 * O estado da rodada — `spec 04 · F6`.
 *
 * Os estados são explícitos porque a leitura do arquivo real leva ~55 s: sem estado, o
 * usuário não sabe se travou. Neste POC a rodada vive só no navegador; no produto ela é
 * um registro versionado por `(cod_empresa, mes)`.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { INSUMOS } from './motor/insumos'
import type { CodigoInsumo, ResultadoValidacao } from './motor/tipos'
import type { PedidoWorker, RespostaWorker } from './motor/leitor.worker'
import LeitorWorker from './motor/leitor.worker?worker'

export type Etapa = 'lendo' | 'validando'

export interface EstadoRodada {
  mesReferencia: string
  resultados: Partial<Record<CodigoInsumo, ResultadoValidacao>>
  etapas: Partial<Record<CodigoInsumo, Etapa>>
  erros: Partial<Record<CodigoInsumo, string>>
  /** Códigos cujo arquivo veio da rodada anterior em vez de upload. Só o E1 pode. */
  reaproveitados: Partial<Record<CodigoInsumo, string>>
}

const CHAVE_E1 = 'plushub.poc.e1'

/** Sets não sobrevivem ao JSON — o guardado converte para array e a leitura reidrata. */
type Guardado = {
  mes: string
  resultado: Omit<ResultadoValidacao, 'chaves'> & {
    chaves?: { contratos?: string[]; cnpjs?: string[]; mesDeclarado?: string }
  }
}

export function useRodada() {
  const [mesReferencia, setMesReferencia] = useState('')
  const [resultados, setResultados] = useState<EstadoRodada['resultados']>({})
  const [etapas, setEtapas] = useState<EstadoRodada['etapas']>({})
  const [erros, setErros] = useState<EstadoRodada['erros']>({})
  const [reaproveitados, setReaproveitados] = useState<EstadoRodada['reaproveitados']>({})

  const worker = useRef<Worker | null>(null)
  const pendentes = useRef(new Map<number, CodigoInsumo>())
  const proximoId = useRef(1)
  // O arquivo fica guardado para poder ser relido noutra aba sem novo upload. O buffer
  // vai transferido para o worker e é destruído na origem — o `File` não.
  const arquivos = useRef(new Map<CodigoInsumo, File>())

  useEffect(() => {
    const w = new LeitorWorker()
    worker.current = w
    w.onmessage = (ev: MessageEvent<RespostaWorker>) => {
      const msg = ev.data
      const codigo = pendentes.current.get(msg.id)
      if (!codigo) return

      if (msg.tipo === 'etapa') {
        setEtapas((e) => ({ ...e, [codigo]: msg.etapa }))
        return
      }
      pendentes.current.delete(msg.id)
      setEtapas((e) => {
        const n = { ...e }
        delete n[codigo]
        return n
      })
      if (msg.tipo === 'erro') {
        setErros((x) => ({ ...x, [codigo]: msg.mensagem }))
        return
      }
      setResultados((r) => ({ ...r, [codigo]: msg.resultado }))
      if (codigo === 'E1' && msg.resultado.estado !== 'bloqueado') guardaE1(mesReferencia, msg.resultado)
    }
    return () => {
      w.terminate()
      worker.current = null
    }
  }, [mesReferencia])

  const enviaArquivo = useCallback(
    async (codigo: CodigoInsumo, arquivo: File, aba?: string) => {
      if (!mesReferencia || !worker.current) return
      arquivos.current.set(codigo, arquivo)
      setErros((x) => {
        const n = { ...x }
        delete n[codigo]
        return n
      })
      setResultados((r) => {
        const n = { ...r }
        delete n[codigo]
        return n
      })
      setReaproveitados((r) => {
        const n = { ...r }
        delete n[codigo]
        return n
      })
      setEtapas((e) => ({ ...e, [codigo]: 'lendo' }))

      const id = proximoId.current++
      pendentes.current.set(id, codigo)
      const dados = await arquivo.arrayBuffer()
      const pedido: PedidoWorker = {
        id,
        codigo,
        nomeArquivo: arquivo.name,
        bytes: arquivo.size,
        dados,
        mesReferencia,
        aba,
      }
      // O buffer é transferido, não copiado: 34 MB atravessam a fronteira sem duplicar.
      worker.current.postMessage(pedido, [dados])
    },
    [mesReferencia],
  )

  /** Relê o mesmo arquivo noutra aba. A planilha real de cancelamentos tem nove. */
  const trocaAba = useCallback(
    (codigo: CodigoInsumo, aba: string) => {
      const f = arquivos.current.get(codigo)
      if (f) void enviaArquivo(codigo, f, aba)
    },
    [enviaArquivo],
  )

  const limpa = useCallback((codigo: CodigoInsumo) => {
    arquivos.current.delete(codigo)
    setResultados((r) => {
      const n = { ...r }
      delete n[codigo]
      return n
    })
    setErros((x) => {
      const n = { ...x }
      delete n[codigo]
      return n
    })
    setReaproveitados((r) => {
      const n = { ...r }
      delete n[codigo]
      return n
    })
  }, [])

  /** Só o E1 se reaproveita — `spec 04 · F1`. O E2 é foto do instante. */
  const e1Guardado = useMemo(() => leGuardadoE1(), [])
  const reaproveitaE1 = useCallback(() => {
    const g = leGuardadoE1()
    if (!g) return
    setResultados((r) => ({ ...r, E1: hidrata(g.resultado) }))
    setReaproveitados((r) => ({ ...r, E1: g.mes }))
    setErros((x) => {
      const n = { ...x }
      delete n.E1
      return n
    })
  }, [])

  const faltando = useMemo(
    () =>
      INSUMOS.filter((i) => i.obrigatorio).filter(
        (i) => !resultados[i.codigo] || resultados[i.codigo]!.estado === 'bloqueado',
      ),
    [resultados],
  )

  /**
   * Bloqueio em insumo OPCIONAL não para a rodada — tira o insumo dela.
   *
   * O `E5` real traz 9 ICCIDs danificados em 157 mil, e eles bloqueiam o `E5`, como
   * devem. Parar o fechamento inteiro por causa disso seria trocar um erro silencioso
   * por um travamento — e o que se perde está declarado: sem o `E5` não existe o alerta
   * de linha morta na operadora.
   */
  const opcionaisBloqueados = useMemo(
    () =>
      INSUMOS.filter((i) => !i.obrigatorio).filter(
        (i) => resultados[i.codigo]?.estado === 'bloqueado',
      ),
    [resultados],
  )

  const bloqueados = useMemo(
    () =>
      INSUMOS.filter((i) => i.obrigatorio).filter(
        (i) => resultados[i.codigo]?.estado === 'bloqueado',
      ).length,
    [resultados],
  )

  const ocupado = Object.keys(etapas).length > 0

  return {
    mesReferencia,
    setMesReferencia,
    resultados,
    etapas,
    erros,
    reaproveitados,
    enviaArquivo,
    trocaAba,
    limpa,
    reaproveitaE1,
    e1Guardado,
    faltando,
    bloqueados,
    opcionaisBloqueados,
    ocupado,
  }
}

function guardaE1(mes: string, resultado: ResultadoValidacao) {
  try {
    const g: Guardado = {
      mes,
      resultado: {
        ...resultado,
        chaves: {
          contratos: resultado.chaves?.contratos ? [...resultado.chaves.contratos] : undefined,
          cnpjs: resultado.chaves?.cnpjs ? [...resultado.chaves.cnpjs] : undefined,
          mesDeclarado: resultado.chaves?.mesDeclarado,
        },
      },
    }
    localStorage.setItem(CHAVE_E1, JSON.stringify(g))
  } catch {
    // Guardar o E1 é conveniência. Se o navegador recusar, a rodada segue sem isso.
  }
}

function leGuardadoE1(): Guardado | null {
  try {
    const cru = localStorage.getItem(CHAVE_E1)
    return cru ? (JSON.parse(cru) as Guardado) : null
  } catch {
    return null
  }
}

function hidrata(r: Guardado['resultado']): ResultadoValidacao {
  return {
    ...r,
    chaves: {
      contratos: r.chaves?.contratos ? new Set(r.chaves.contratos) : undefined,
      cnpjs: r.chaves?.cnpjs ? new Set(r.chaves.cnpjs) : undefined,
      mesDeclarado: r.chaves?.mesDeclarado,
    },
  }
}
