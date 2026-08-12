/**
 * Uma caixa de upload nomeada — `spec 04 · F1`, primeiro item.
 *
 * > O erro mais caro é subir o arquivo errado, e ele é silencioso.
 *
 * Por isso a caixa diz **qual arquivo espera, quem o gera e quais armadilhas ele tem**
 * antes de o usuário soltar o arquivo — não depois.
 */

import { useRef, useState } from 'react'
import type { DefinicaoInsumo } from '../motor/insumos'
import type { ResultadoValidacao } from '../motor/tipos'
import { exemplosDe, carregaExemplo, type Exemplo } from '../exemplos'
import type { Etapa } from '../useRodada'
import { ListaDeAchados, ListaDeMedidas } from './Painel'

interface Props {
  insumo: DefinicaoInsumo
  resultado?: ResultadoValidacao
  etapa?: Etapa
  erro?: string
  reaproveitadoDe?: string
  habilitado: boolean
  podeReaproveitar: boolean
  onArquivo: (a: File) => void
  onTrocaAba: (aba: string) => void
  onLimpar: () => void
  onReaproveitar: () => void
}

export function CaixaUpload({
  insumo,
  resultado,
  etapa,
  erro,
  reaproveitadoDe,
  habilitado,
  podeReaproveitar,
  onArquivo,
  onTrocaAba,
  onLimpar,
  onReaproveitar,
}: Props) {
  const [sobre, setSobre] = useState(false)
  const [armadilhasAbertas, setArmadilhasAbertas] = useState(false)
  const input = useRef<HTMLInputElement>(null)
  const exemplos = exemplosDe(insumo.codigo)

  const estado = etapa ? 'processando' : erro ? 'falhou' : (resultado?.estado ?? 'vazio')

  async function usaExemplo(e: Exemplo) {
    try {
      onArquivo(await carregaExemplo(e))
    } catch (err) {
      console.error(err)
    }
  }

  return (
    <section className={`caixa caixa--${estado}`} aria-labelledby={`t-${insumo.codigo}`}>
      <header className="caixa__topo">
        <div>
          <h3 id={`t-${insumo.codigo}`}>
            <span className="codigo">{insumo.codigo}</span> {insumo.nome}
          </h3>
          <p className="caixa__sub">{insumo.descricaoCurta}</p>
        </div>
        <span className={`selo selo--${insumo.obrigatorio ? 'obrigatorio' : insumo.recomendado ? 'recomendado' : 'opcional'}`}>
          {insumo.obrigatorio ? 'obrigatório' : insumo.recomendado ? 'recomendado' : 'opcional'}
        </span>
      </header>

      <dl className="caixa__meta">
        <div>
          <dt>Quem gera</dt>
          <dd>{insumo.quemGera}</dd>
        </div>
        {insumo.volumeMedido && (
          <div>
            <dt>Volume medido no arquivo real</dt>
            <dd>{insumo.volumeMedido}</dd>
          </div>
        )}
      </dl>

      <button
        type="button"
        className="revelar"
        aria-expanded={armadilhasAbertas}
        onClick={() => setArmadilhasAbertas((v) => !v)}
      >
        {armadilhasAbertas ? '▾' : '▸'} As {insumo.armadilhas.length} armadilhas deste arquivo
      </button>
      {armadilhasAbertas && (
        <ul className="armadilhas">
          {insumo.armadilhas.map((a) => (
            <li key={a}>{a}</li>
          ))}
        </ul>
      )}

      {!resultado && !etapa && (
        <>
          <div
            className={`solta ${sobre ? 'solta--sobre' : ''} ${habilitado ? '' : 'solta--travada'}`}
            onDragOver={(e) => {
              if (!habilitado) return
              e.preventDefault()
              setSobre(true)
            }}
            onDragLeave={() => setSobre(false)}
            onDrop={(e) => {
              e.preventDefault()
              setSobre(false)
              if (!habilitado) return
              const f = e.dataTransfer.files?.[0]
              if (f) onArquivo(f)
            }}
            onClick={() => habilitado && input.current?.click()}
            role="button"
            tabIndex={habilitado ? 0 : -1}
            onKeyDown={(e) => {
              if (habilitado && (e.key === 'Enter' || e.key === ' ')) input.current?.click()
            }}
          >
            <input
              ref={input}
              type="file"
              hidden
              accept={insumo.extensoes.join(',')}
              onChange={(e) => {
                const f = e.target.files?.[0]
                if (f) onArquivo(f)
                e.target.value = ''
              }}
            />
            {habilitado ? (
              <>
                <strong>Arraste o arquivo aqui</strong>
                <span>ou clique para escolher · {insumo.extensoes.join(' · ')}</span>
              </>
            ) : (
              <span>Escolha o mês de referência antes de subir os arquivos.</span>
            )}
          </div>

          {podeReaproveitar && (
            <button type="button" className="reaproveitar" onClick={onReaproveitar}>
              Reaproveitar o {insumo.codigo} da rodada anterior
            </button>
          )}
          {!insumo.reaproveitavel && (
            <p className="nao-reaproveita">
              <strong>Este arquivo nunca se reaproveita.</strong> {insumo.motivoNaoReaproveitavel}
            </p>
          )}

          {exemplos.length > 0 && habilitado && (
            <div className="exemplos">
              <p className="exemplos__titulo">Sem os arquivos em mãos? Use um exemplo sintético:</p>
              {exemplos.map((e) => (
                <button key={e.arquivo} type="button" className={`exemplo exemplo--${e.esperado}`} onClick={() => usaExemplo(e)}>
                  <span className="exemplo__rotulo">{e.rotulo}</span>
                  <span className="exemplo__demonstra">{e.demonstra}</span>
                </button>
              ))}
            </div>
          )}
        </>
      )}

      {etapa && (
        <div className="progresso" role="status">
          <span className="girando" aria-hidden="true" />
          {etapa === 'lendo' ? 'Lendo o arquivo…' : 'Validando a estrutura…'}
          <small>
            No arquivo real esta etapa leva ~55 s. A leitura roda fora da thread da tela — fechar
            esta caixa não cancela nada.
          </small>
        </div>
      )}

      {erro && (
        <div className="erro" role="alert">
          <strong>Não consegui ler o arquivo.</strong>
          <p>{erro}</p>
          <button type="button" onClick={onLimpar}>
            Tentar outro arquivo
          </button>
        </div>
      )}

      {resultado && (
        <div className="resultado">
          <div className="resultado__cabecalho">
            <div>
              <strong className="arquivo">{resultado.arquivo}</strong>
              <span className="detalhe">
                {formataBytes(resultado.bytes)} · aba <code>{resultado.leitura?.aba}</code> ·{' '}
                {resultado.msTotal} ms
              </span>
            </div>
            <button type="button" onClick={onLimpar}>
              Trocar
            </button>
          </div>

          {reaproveitadoDe && (
            <p className="carimbo">E1 reaproveitado da rodada de {reaproveitadoDe}.</p>
          )}

          {(resultado.leitura?.abas.length ?? 0) > 1 && (
            <div className="abas">
              <label htmlFor={`aba-${insumo.codigo}`}>
                O arquivo tem {resultado.leitura!.abas.length} abas. Lendo:
              </label>
              <select
                id={`aba-${insumo.codigo}`}
                value={resultado.leitura!.aba}
                onChange={(e) => onTrocaAba(e.target.value)}
              >
                {resultado.leitura!.abas.map((a) => (
                  <option key={a.nome} value={a.nome}>
                    {a.nome} — {a.casadas} de {a.esperadas} colunas conhecidas
                  </option>
                ))}
              </select>
              <p>
                Escolhida por reconhecer mais colunas deste insumo. Se for a aba errada,
                troque — o arquivo já está carregado e não precisa subir de novo.
              </p>
            </div>
          )}

          <ListaDeMedidas medidas={resultado.medidas} />
          <ListaDeAchados achados={resultado.achados} />
        </div>
      )}
    </section>
  )
}

function formataBytes(n: number): string {
  if (n < 1024) return `${n} B`
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} kB`
  return `${(n / 1024 / 1024).toFixed(1)} MB`
}
