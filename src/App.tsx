/**
 * F1 — Nova rodada (upload). O POC.
 *
 * Recorte deliberado: **só o passo 2 do fluxo macro** — subir os arquivos, normalizar e
 * ACUSAR problema de extração ANTES de conciliar. A cascata (passo 3), a fila humana
 * (passo 5) e o export (passo 8) estão fora, e a tela diz isso em voz alta.
 */

import { useMemo, useState } from 'react'
import { INSUMOS } from './motor/insumos'
import { calculaCobertura, frase } from './motor/cobertura'
import { mesAnterior } from './motor/validacao'
import { useRodada } from './useRodada'
import { CaixaUpload } from './ui/CaixaUpload'
import './estilo.css'

const MESES = [
  'janeiro',
  'fevereiro',
  'março',
  'abril',
  'maio',
  'junho',
  'julho',
  'agosto',
  'setembro',
  'outubro',
  'novembro',
  'dezembro',
]

function porExtenso(mes: string): string {
  if (!mes) return ''
  const [a, m] = mes.split('-').map(Number)
  return `${MESES[m - 1]} de ${a}`
}

export default function App() {
  const r = useRodada()
  const [conciliar, setConciliar] = useState(false)

  const cobertura = useMemo(
    () => calculaCobertura(r.resultados.E1, r.resultados.E2),
    [r.resultados.E1, r.resultados.E2],
  )

  const totalAchados = useMemo(
    () =>
      Object.values(r.resultados).reduce(
        (acc, res) => {
          for (const a of res?.achados ?? []) acc[a.resultado]++
          return acc
        },
        { BLOQUEIA: 0, AVISA: 0, INFORMA: 0 },
      ),
    [r.resultados],
  )

  const pronta = r.faltando.length === 0 && r.bloqueados === 0 && !r.ocupado

  return (
    <div className="pagina">
      <header className="topo">
        <div className="topo__marca">
          <span className="topo__logo">PlusHub</span>
          <span className="topo__trilha">Onda 1 · Faturamento · F1 — Nova rodada</span>
        </div>
        <span className="topo__poc">prova de conceito</span>
      </header>

      <div className="aviso-poc">
        <p>
          <strong>Isto é uma prova de conceito, não o sistema.</strong> Ela implementa{' '}
          <em>uma</em> tela — a de subir os arquivos do fechamento — para que dê para julgar, antes
          de construir o resto, se a validação de entrada pega os problemas de extração que hoje só
          aparecem depois do faturamento.
        </p>
        <p>
          Roda inteira no seu navegador: <strong>nenhum arquivo é enviado a lugar nenhum</strong>.
          Os exemplos são sintéticos — nenhum dado real da Plus está publicado aqui.
        </p>
      </div>

      {/* ------------------------------------------------------------------ */}
      <section className="passo">
        <h2>
          <span className="passo__n">1</span> Mês de referência
        </h2>
        <p className="passo__porque">
          Escolhido <strong>antes</strong> do upload, nunca inferido do arquivo. O inventário é foto
          do instante e não contém as canceladas do período: sem declarar o mês, o sistema compara
          recortes diferentes e chama isso de divergência.
        </p>
        <div className="mes">
          <label htmlFor="mes">Competência a fechar</label>
          <input
            id="mes"
            type="month"
            value={r.mesReferencia}
            onChange={(e) => r.setMesReferencia(e.target.value)}
          />
          {r.mesReferencia && (
            <p className="mes__eco">
              Fechando <strong>{porExtenso(r.mesReferencia)}</strong>. O <code>CANC</code> esperado
              no E6 é o de <strong>{porExtenso(mesAnterior(r.mesReferencia))}</strong> — coluna{' '}
              <code>
                CANC{' '}
                {mesAnterior(r.mesReferencia).slice(5)}
                {mesAnterior(r.mesReferencia).slice(2, 4)}
              </code>
              .
            </p>
          )}
        </div>
      </section>

      {/* ------------------------------------------------------------------ */}
      <section className="passo">
        <h2>
          <span className="passo__n">2</span> Os arquivos da rodada
        </h2>
        <p className="passo__porque">
          Quatro áreas nomeadas e obrigatórias, mais o export da operadora. Cada uma aceita{' '}
          <strong>um</strong> arquivo e diz qual espera — o erro mais caro é subir o arquivo errado,
          e ele é silencioso.
        </p>

        <div className="grade">
          {INSUMOS.map((i) => (
            <CaixaUpload
              key={i.codigo}
              insumo={i}
              resultado={r.resultados[i.codigo]}
              etapa={r.etapas[i.codigo]}
              erro={r.erros[i.codigo]}
              reaproveitadoDe={r.reaproveitados[i.codigo]}
              habilitado={!!r.mesReferencia}
              podeReaproveitar={i.reaproveitavel && !!r.e1Guardado && !!r.mesReferencia}
              onArquivo={(a) => r.enviaArquivo(i.codigo, a)}
              onTrocaAba={(aba) => r.trocaAba(i.codigo, aba)}
              onLimpar={() => r.limpa(i.codigo)}
              onReaproveitar={r.reaproveitaE1}
            />
          ))}
        </div>

        <aside className="pergunta-aberta">
          <h4>Uma pergunta de uma linha que muda esta tela</h4>
          <p>
            <em>"A planilha de cancelamentos que o Henrique e o Lucka mantêm é a mesma?"</em> Se
            forem duas — o log operacional acumulado de um lado e o recorte do mês agrupado por
            contrato do outro —, <strong>esta tela tem cinco caixas, não quatro</strong>, e o motor
            lê coisa diferente do que a especificação supõe hoje.
          </p>
        </aside>
      </section>

      {/* ------------------------------------------------------------------ */}
      <section className="passo">
        <h2>
          <span className="passo__n">3</span> Veredito da rodada
        </h2>

        <div className="placar">
          <div className="placar__item placar__item--BLOQUEIA">
            <strong>{totalAchados.BLOQUEIA}</strong>
            <span>bloqueiam</span>
          </div>
          <div className="placar__item placar__item--AVISA">
            <strong>{totalAchados.AVISA}</strong>
            <span>avisam e seguem</span>
          </div>
          <div className="placar__item placar__item--INFORMA">
            <strong>{totalAchados.INFORMA}</strong>
            <span>informam</span>
          </div>
          <div className="placar__item">
            <strong>
              {INSUMOS.filter((i) => i.obrigatorio).length - r.faltando.length}
              <span className="placar__den">
                /{INSUMOS.filter((i) => i.obrigatorio).length}
              </span>
            </strong>
            <span>obrigatórios prontos</span>
          </div>
        </div>

        {cobertura ? (
          <div className="cobertura">
            <h4>Declaração de cobertura</h4>
            <p className="cobertura__frase">{frase(cobertura)}</p>
            <ul>
              <li>
                <span>Contratos nos dois lados</span>
                <strong>{cobertura.emAmbos.toLocaleString('pt-BR')}</strong>
              </li>
              <li>
                <span>
                  Só no export, sem linha na plataforma <code>DC01</code>
                </span>
                <strong>{cobertura.soNoExport.toLocaleString('pt-BR')}</strong>
              </li>
              <li>
                <span>
                  Citados pela plataforma e ausentes do export <code>DC02</code>
                </span>
                <strong>{cobertura.soNaPlataforma.toLocaleString('pt-BR')}</strong>
              </li>
            </ul>
            <p className="cobertura__nota">
              Esta é a única falha silenciosa da arquitetura: um arquivo filtrado produz resultado
              internamente consistente e globalmente falso, e tudo "fecha". No arquivo real faltam{' '}
              <strong>76 contratos ativos com 1.720 chips vivos</strong> — o sistema declara a
              cobertura, não a presume. A exclusão da <code>NM10</code> já entrou antes desta
              contagem, e está declarada na caixa do <code>E2</code>: sem isso, contrato de outra
              empresa apareceria aqui como <code>DC02</code>.
            </p>
          </div>
        ) : (
          <p className="cobertura__pendente">
            A cobertura cruzada aparece quando o <code>E1</code> e o <code>E2</code> estiverem
            validados.
          </p>
        )}

        {r.opcionaisBloqueados.length > 0 && (
          <p className="perda-declarada">
            <strong>
              {r.opcionaisBloqueados.map((i) => i.codigo).join(', ')} bloqueado — a rodada segue sem
              ele.
            </strong>{' '}
            Bloqueio em insumo não obrigatório tira o insumo da rodada, não para o fechamento. O que
            se perde fica declarado: sem o <code>E5</code>, esta rodada não tem o alerta de linha
            faturada e já desligada na operadora — o de maior valor por linha.
          </p>
        )}

        <div className="acao-final">
          <button type="button" className="botao-primario" disabled={!pronta} onClick={() => setConciliar(true)}>
            Conciliar a rodada
          </button>
          {!pronta && (
            <p className="acao-final__motivo">
              {r.bloqueados > 0
                ? `${r.bloqueados} arquivo(s) obrigatório(s) bloqueado(s). A rodada não avança com arquivo corrompido — um motor que aceita entrada errada e devolve número bonito é pior que um que não roda.`
                : r.faltando.length > 0
                  ? `Faltam: ${r.faltando.map((i) => `${i.codigo} · ${i.nome}`).join(' · ')}.`
                  : 'Aguardando o processamento terminar.'}
            </p>
          )}
        </div>

        {conciliar && (
          <div className="modal" role="dialog" aria-modal="true">
            <div className="modal__corpo">
              <h3>Aqui o POC termina — e é de propósito</h3>
              <p>
                A validação de entrada passou. O que viria a seguir é a cascata de conciliação, a
                fila humana com catálogo fechado de motivos e o export no layout que o Lucka já usa.
              </p>
              <p>
                Nada disso está neste POC, e escrever uma tela falsa de conciliação seria mostrar um
                número que ninguém mediu. <strong>O que este POC prova é o passo 2:</strong> que dá
                para acusar arquivo mal extraído antes de qualquer conta — que é onde os três
                achados falsos da análise nasceram.
              </p>
              <button type="button" className="botao-primario" onClick={() => setConciliar(false)}>
                Entendi
              </button>
            </div>
          </div>
        )}
      </section>

      <footer className="rodape">
        <div>
          <h4>O que este POC prova</h4>
          <ul>
            <li>Que o mês de referência declarado antes do upload é viável e barato.</li>
            <li>Que quatro caixas nomeadas eliminam o "subi o arquivo errado" silencioso.</li>
            <li>
              Que a validação distingue os três resultados — <code>BLOQUEIA</code>,{' '}
              <code>AVISA</code>, <code>INFORMA</code> — em vez de recusar tudo que parece estranho.
            </li>
            <li>Que a cobertura sai declarada, com denominador, sem ninguém pedir.</li>
          </ul>
        </div>
        <div>
          <h4>O que ele não prova</h4>
          <ul>
            <li>Desempenho com o arquivo de 34 MB e 212 mil linhas — aqui não há banco nem fila.</li>
            <li>A cascata de conciliação, a fila humana e a memória entre meses.</li>
            <li>Login nomeado, versionamento de rodada e retenção — tudo isso é servidor.</li>
            <li>Os números do arquivo real: os exemplos são sintéticos.</li>
          </ul>
        </div>
      </footer>
    </div>
  )
}
