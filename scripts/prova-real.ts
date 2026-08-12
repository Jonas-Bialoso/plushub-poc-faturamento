/**
 * A prova com os dados reais — o mesmo motor da tela, rodado fora do navegador.
 *
 * Ele existe por dois motivos:
 *
 *  1. **Provar o motor contra os arquivos verdadeiros antes de apresentá-lo a alguém.**
 *     Uma demo que quebra na frente do operador não é validação, é constrangimento.
 *  2. **Medir o tempo de leitura** de cada arquivo, que é o gargalo declarado — e que no
 *     navegador vai ser pior, não melhor.
 *
 * 🔴 Este script LÊ os arquivos reais e **não copia nada para o repositório.** Ele imprime
 * contagens e amostras de estrutura. Aponte-o para a sua pasta com `--pasta`.
 *
 *   npx tsx scripts/prova-real.ts --pasta "C:/.../dados-reais" --mes 2026-08
 */

import { readFileSync, existsSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { INSUMOS_POR_CODIGO } from '../src/motor/insumos'
import { leArquivo } from '../src/motor/leitor'
import { pior, valida } from '../src/motor/validacao'
import type { CodigoInsumo } from '../src/motor/tipos'

const args = process.argv.slice(2)
const pega = (n: string, padrao: string) => {
  const i = args.indexOf(`--${n}`)
  return i >= 0 && args[i + 1] ? args[i + 1] : padrao
}

const PASTA = pega('pasta', join(process.cwd(), 'dados-reais'))
const MES = pega('mes', '2026-08')

if (!existsSync(PASTA)) {
  console.error(`\nA pasta não existe: ${PASTA}`)
  console.error('Passe o caminho com --pasta "C:/caminho/para/os/arquivos"\n')
  process.exit(2)
}

/** O prefixo do nome do arquivo diz qual insumo ele é. */
const ORDEM: CodigoInsumo[] = ['E1', 'E2', 'E3', 'E6', 'E5']
const arquivos = readdirSync(PASTA).filter((f) => !f.startsWith('_') && !f.endsWith('.md'))

console.log(`\nPasta:  ${PASTA}`)
console.log(`Mês de referência: ${MES}\n`)

let bloqueiosObrigatorios = 0
let bloqueiosOpcionais = 0
let encontrados = 0

for (const codigo of ORDEM) {
  const insumo = INSUMOS_POR_CODIGO.get(codigo)!
  const nome = arquivos.find((f) => f.toUpperCase().startsWith(codigo + '-'))

  console.log('─'.repeat(78))
  if (!nome) {
    console.log(`${codigo} · ${insumo.nome}\n   ⨯ nenhum arquivo começando com "${codigo}-" na pasta.`)
    continue
  }
  encontrados++

  const buf = readFileSync(join(PASTA, nome))
  const t0 = Date.now()
  try {
    const leitura = leArquivo(
      buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength) as ArrayBuffer,
      nome,
      insumo,
    )
    const { achados, medidas } = valida(insumo, leitura, { mesReferencia: MES })
    const veredito = pior(achados)
    // Bloqueio em insumo opcional tira o insumo da rodada; não para o fechamento.
    if (veredito === 'BLOQUEIA') {
      if (insumo.obrigatorio) bloqueiosObrigatorios++
      else bloqueiosOpcionais++
    }

    console.log(`${codigo} · ${insumo.nome}`)
    console.log(`   arquivo   ${nome}  (${(buf.length / 1024 / 1024).toFixed(1)} MB)`)
    console.log(
      `   aba       "${leitura.aba}"${
        leitura.abas.length > 1
          ? `  ← escolhida entre ${leitura.abas.length}: ${leitura.abas
              .map((a) => `${a.nome}(${a.casadas})`)
              .join(', ')}`
          : ''
      }`,
    )
    console.log(
      `   estrutura ${leitura.linhas.length.toLocaleString('pt-BR')} linhas × ${leitura.colunas.length} colunas` +
        `   ·  leitura ${leitura.msLeitura} ms  ·  total ${Date.now() - t0} ms`,
    )
    console.log(`   veredito  ${veredito}\n`)

    for (const m of medidas) {
      const pct = m.semPercentual || !m.denominador ? '' : `  ${((m.valor / m.denominador) * 100).toFixed(2)}%`
      console.log(
        `     · ${m.rotulo.replace(/`/g, '')}: ${m.valor.toLocaleString('pt-BR')} de ${m.denominador.toLocaleString('pt-BR')}${pct}`,
      )
      if (m.nota) console.log(`         ${m.nota}`)
    }
    if (achados.length) console.log()
    for (const a of achados) {
      console.log(`     [${a.resultado}] ${a.regra}`)
      console.log(`         ${a.mensagem.replace(/`/g, '')}`)
      if (a.amostra?.length) console.log(`         amostra: ${a.amostra.join(' | ')}`)
    }
  } catch (e) {
    if (insumo.obrigatorio) bloqueiosObrigatorios++
    else bloqueiosOpcionais++
    console.log(`${codigo} · ${insumo.nome}\n   arquivo ${nome}`)
    console.log(`   ⨯ ERRO DE LEITURA: ${e instanceof Error ? e.message : String(e)}`)
  }
  console.log()
}

console.log('─'.repeat(78))
console.log(`\n${encontrados} de ${ORDEM.length} insumos encontrados.`)
if (bloqueiosOpcionais > 0) {
  console.log(
    `${bloqueiosOpcionais} bloqueio(s) em insumo NÃO obrigatório — a rodada segue sem ele, e o que\n` +
      'se perde fica declarado (sem o E5 não há alerta de linha morta na operadora).',
  )
}
console.log(
  bloqueiosObrigatorios === 0
    ? '\nNenhum bloqueio em insumo obrigatório: a rodada avançaria para a conciliação.\n'
    : `\n${bloqueiosObrigatorios} bloqueio(s) em insumo obrigatório — a rodada NÃO avança, e é exatamente\neste o comportamento esperado.\n`,
)
process.exit(bloqueiosObrigatorios > 0 ? 1 : 0)
