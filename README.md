# PlusHub · POC da tela `F1` — Nova rodada de faturamento

**Prova de conceito de uma tela: a que recebe os arquivos do fechamento mensal da Plus IoT
e acusa problema de extração ANTES de conciliar.**

👉 **[Abrir a página](https://jonas-bialoso.github.io/plushub-poc-faturamento/)** ·
📋 **[Roteiro de teste com os dados reais](COMO-TESTAR.md)** ·
🗺️ **[A separação em processos](docs/separacao-de-processos.md)**

---

## O que ela é

O fechamento da Plus IoT leva ~13 dias úteis e passa inteiro por **uma pessoa**. A maior
parte desse tempo não é digitação: é *tratativa* — investigar divergências que ninguém sabe
de onde vêm.

A Onda 1 do PlusHub ataca isso com sete telas. **Este POC implementa uma**, a `F1`, porque
ela é a única cuja falha é **silenciosa**: as outras erram na cara do usuário, esta erra
devolvendo um número plausível.

Três achados publicados na própria análise deste projeto nasceram de arquivo mal formado.
A validação de entrada foi escrita depois de nós mesmos cairmos nas três.

## O que ela faz

- **Mês de referência declarado antes do upload**, nunca inferido do arquivo
- **Quatro caixas nomeadas e obrigatórias** — contratos, inventário, cancelamentos e a
  conferência do mês anterior — mais o export da operadora
- **Escolha automática da aba**: a planilha real de cancelamentos tem **9 abas** e a certa
  é a quarta; o export de contratos tem 2
- **Validação com três resultados, não dois** — `BLOQUEIA` · `AVISA` · `INFORMA`
- **Declaração de cobertura** com denominador, sem ninguém pedir
- **Reaproveitar o `E1`** da rodada anterior — e só ele

## O que ela deliberadamente não faz

A cascata de conciliação, a fila humana, a memória entre meses, o login nomeado e o
versionamento de rodada. Tudo isso é servidor, e uma tela falsa de conciliação mostraria
um número que ninguém mediu.

---

## Provado contra os arquivos reais

O mesmo motor da tela roda fora do navegador, sobre os exports verdadeiros:

```bash
npx tsx scripts/prova-real.ts --pasta "../dados-para-testar" --mes 2026-08
```

| Medida | O motor devolveu | A análise tinha medido |
|---|---|---|
| `E1` · itens do export de contratos | **2.809** | 2.809 |
| `E1` · invariante `Atual = Prevista − Cancelada` | **2.809 de 2.809** | 2.809 de 2.809 |
| `E1` · linhas sem CNPJ | **19** | 19 |
| `E2` · linhas e ICCIDs distintos | **212.365 · 212.365** | 212.366, zero duplicata |
| `E2` · cobertura de `DATA DE EXPIRACAO DO SIM` | **72,73%** | 72,73% *(publicado como 100% antes)* |
| `E3` · `#REF!` em `CONTRATO SANKHYA` | **7.175, a partir de 04/05/2026** | 7.175, a partir de 04/05/2026 |
| `E3` · agosto parcialmente repreenchido | **350 de 676** | 350 de 677 |
| `E3` · datas não reconhecidas | **81** | 81 |
| `E3` · ICCIDs repetidos | **150** | 150 |
| `E6` · `CANC 0726` preenchida | **82 de 531** | 82 de 532 |
| `E5` · ICCIDs danificados pelo Excel | **9** | 9 |

*(As diferenças de uma unidade são o rodapé de totais, descartado pela `NM3`.)*

**Dois defeitos meus só apareceram por rodar contra o dado real**, e os dois eram do tipo
que produz número plausível e errado:

| Defeito | O que ele fazia |
|---|---|
| `parseDecimal` tratava toda vírgula como decimal | `1,650.00` virava `1.65`, e **25 contratos apareciam quebrando uma invariante que vale em 2.809 de 2.809** — o sistema acusaria "export parcial" num arquivo íntegro, todo mês |
| `parseData` não conhecia `15-APR-26` | O `END_DATE` da operadora ficava **0% de cobertura** sobre um arquivo perfeito |

---

## Desempenho, medido

| Arquivo | Tamanho | Leitura |
|---|---|---|
| `E1` contratos | 3,6 MB | 1,5 s |
| `E3` cancelamentos | 2,7 MB | 4,5 s |
| `E6` conferência | 1,6 MB | 0,4 s |
| `E5` 1NCE | 15 MB | 20 s |
| **`E2` inventário** | **32,6 MB** | **54 s fora do navegador · 64 s dentro** |

**Ler o arquivo custa ~50× mais que conciliar.** É por isso que a leitura roda em *web
worker*: durante os 64 segundos a página continua respondendo, e é essa diferença entre
"travou" e "está trabalhando" que justifica o estado explícito de rodada no produto.

---

## Privacidade

**A página não tem servidor.** A leitura acontece no navegador de quem usa, em um worker, e
**nenhum byte sai da máquina** — dá para conferir no `F12` → Network.

🔴 **Este repositório é público e não contém nenhum dado da Plus.** Os arquivos de
`public/exemplos/` são massa sintética gerada por
[`scripts/gera-exemplos.mjs`](scripts/gera-exemplos.mjs): os números são inventados, **as
armadilhas são reais** — cabeçalho na linha 3, rodapé de totais, `#REF!` em bloco contíguo,
ICCID passado pelo Excel como número.

---

## Rodar localmente

```bash
npm install
npm run dev
```

```bash
npm run exemplos   # regenera a massa sintética
npm run build      # gera dist/
```

## Como está organizado

| | |
|---|---|
| [`src/motor/insumos.ts`](src/motor/insumos.ts) | Os cinco insumos: colunas, linha do cabeçalho, armadilhas |
| [`src/motor/normalizacao.ts`](src/motor/normalizacao.ts) | `NM1`–`NM6` — ICCID, CNPJ, data, decimal, `#REF!` |
| [`src/motor/validacao.ts`](src/motor/validacao.ts) | A tabela de `spec 03 §7`, regra a regra |
| [`src/motor/leitor.ts`](src/motor/leitor.ts) | SheetJS, escolha de aba, descarte de rodapé |
| [`src/motor/cobertura.ts`](src/motor/cobertura.ts) | A declaração de cobertura cruzada |
| [`scripts/prova-real.ts`](scripts/prova-real.ts) | O mesmo motor, no terminal, sobre os arquivos verdadeiros |

Origem da especificação: [`willy-azevedo/plus-processo`](https://github.com/willy-azevedo/plus-processo).
