/**
 * O painel de validação — `spec 04 · F1`, terceiro item.
 *
 * > É a defesa contra publicar número falso.
 *
 * Duas regras de apresentação, e as duas vêm da spec:
 *  · nenhum percentual aparece sem o denominador ao lado (`03 §5.1`);
 *  · o resultado é um dos três — BLOQUEIA, AVISA, INFORMA — nunca "erro" genérico (`03 §7`).
 */

import type { Achado, Medida } from '../motor/tipos'

const ORDEM = { BLOQUEIA: 0, AVISA: 1, INFORMA: 2 } as const

export function ListaDeAchados({ achados }: { achados: Achado[] }) {
  if (achados.length === 0) return null
  const ordenados = [...achados].sort((a, b) => ORDEM[a.resultado] - ORDEM[b.resultado])
  return (
    <ul className="achados">
      {ordenados.map((a, i) => (
        <li key={`${a.regra}-${i}`} className={`achado achado--${a.resultado}`}>
          <div className="achado__topo">
            <span className="achado__tag">{a.resultado}</span>
            <span className="achado__regra">{a.regra}</span>
          </div>
          <p className="achado__msg">{a.mensagem}</p>
          {a.amostra && a.amostra.length > 0 && (
            <p className="achado__amostra">
              {a.amostra.map((v, j) => (
                <code key={j}>{v}</code>
              ))}
            </p>
          )}
          {a.acao && <p className="achado__acao">{a.acao}</p>}
        </li>
      ))}
    </ul>
  )
}

export function ListaDeMedidas({ medidas }: { medidas: Medida[] }) {
  if (medidas.length === 0) return null
  return (
    <ul className="medidas">
      {medidas.map((m, i) => (
        <li key={i}>
          <span className="medidas__rotulo" dangerouslySetInnerHTML={{ __html: codigos(m.rotulo) }} />
          <span className="medidas__valor">
            <strong>{m.valor.toLocaleString('pt-BR')}</strong>
            <span className="medidas__den"> de {m.denominador.toLocaleString('pt-BR')}</span>
            {m.denominador > 0 && !m.semPercentual && (
              <span className="medidas__pct">
                {((m.valor / m.denominador) * 100).toLocaleString('pt-BR', {
                  maximumFractionDigits: 2,
                })}
                %
              </span>
            )}
          </span>
          {m.nota && <span className="medidas__nota">{m.nota}</span>}
        </li>
      ))}
    </ul>
  )
}

/** Converte `crase` em <code>, que é como as mensagens da spec estão escritas. */
function codigos(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/`([^`]+)`/g, '<code>$1</code>')
}
