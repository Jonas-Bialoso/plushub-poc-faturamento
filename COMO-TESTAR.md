# Como testar — o passo a passo da primeira rodada

> **Para quem vai apresentar aos operadores.** Este roteiro leva ~15 minutos e termina com
> uma decisão: **isto vale a pena ou não.** A §5 tem as perguntas que decidem isso.

---

## 0. Antes de qualquer coisa: onde os arquivos vão parar

**Em lugar nenhum.** A página roda inteira no navegador — a leitura da planilha acontece
na máquina de quem está usando, em um *web worker*, e **nenhum byte é enviado para
servidor**. Não há back-end, não há banco, não há upload.

Isso importa por dois motivos:

1. **Dá para usar os arquivos reais** — com CNPJ, razão social e 212 mil ICCIDs — sem
   nenhum acordo de tratamento de dado, porque o dado não sai da máquina.
2. **O repositório é público e não tem nenhum dado da Plus.** Os exemplos que acompanham
   a página são sintéticos.

Quer conferir? Abra o `F12` → aba **Network**, rode a validação inteira e veja que não
sai nenhuma requisição.

---

## 1. Os arquivos

A pasta `dados-para-testar/` já tem os cinco, renomeados com o prefixo do insumo para não
haver dúvida sobre qual vai em qual caixa:

| Arquivo | O que é | Tamanho | De onde veio |
|---|---|---|---|
| `E1-contratos-sankhya.xls` | Contratos do ERP, **versão com CNPJ** | 3,6 MB | `A2` da coleta |
| `E2-inventario-arya.xlsx` | Inventário da plataforma | **32,6 MB** | `A1` da coleta |
| `E3-cancelamentos.xlsx` | Planilha de cancelamentos | 2,7 MB | `A5` da coleta |
| `E6-conferencia-0726.xls` | A conferência de julho — o `CANC` | 1,6 MB | `A4` da coleta |
| `E5-1nce-todas-as-linhas.xlsx` | Export da operadora | 15 MB | `A7` da coleta |

⚠️ **O `E2` tem 32,6 MB e leva ~1 minuto para ser lido.** Isso não é lentidão do POC: é o
gargalo real, medido em três execuções independentes na análise (53,5 · 54,5 · 55,9 s).
**Ler o arquivo custa ~50× mais que conciliar.** Vale mostrar isso ao operador, porque é o
que explica por que o produto precisa de fila e de estado de rodada.

---

## 2. O roteiro, na ordem

### Passo 1 — abrir e escolher o mês

Abra a página e escolha **agosto de 2026** em *Competência a fechar*.

Repare que **as caixas de upload só destravam depois disso**. Não é capricho de interface:
o inventário é foto do instante e não contém as linhas canceladas no período. Sem declarar
o mês, o sistema compara recortes diferentes e chama a diferença de divergência.

A tela responde dizendo qual coluna de `CANC` ela vai esperar: **`CANC 0726`**.

### Passo 2 — subir o `E6` primeiro (o teste de 20 segundos)

Comece pelo menor e mais revelador. Arraste `E6-conferencia-0726.xls`.

**O que observar:**

| O que aparece | Por que importa |
|---|---|
| *"O arquivo tem 3 abas. Lendo: Planilha2 — 7 de 7 colunas conhecidas"* | A planilha real tem três abas e a certa não é a primeira. O sistema escolheu sozinho, e deixa trocar |
| *"Coluna `CANC 0726` reconhecida: o CANC é da competência 2026-07"* | O mês está **no nome da coluna**, e o casamento é por prefixo |
| `CANC 0726` preenchida: **82 de 531** | Branco significa **zero**, não dado faltando |

👉 **Agora o teste que convence:** troque o mês para **setembro de 2026** e veja a mesma
planilha virar um aviso — *"a coluna é `CANC 0726`, competência 2026-05… comparar recortes
diferentes produz divergência que não existe"*. Depois volte para agosto.

### Passo 3 — o `E3`, que é onde mora o problema mais caro

Arraste `E3-cancelamentos.xlsx`.

**O que observar:**

| O que aparece | Por que importa |
|---|---|
| *"O arquivo tem 9 abas. Lendo: Planilha de cancelamento — 6 colunas conhecidas"* | Nove abas. A certa é a **quarta** |
| `INFORMA` — *"MOVIMENTAÇÃO e PÓS-PAGO PRÉ-PAGO vêm `#REF!` em 27.482 de 27.482 linhas"* | 🔴 **Este é o achado que salvou o sistema.** A regra original mandava recusar todo arquivo com `#REF!` — e essas duas colunas são `#REF!` em 100% das linhas, todo mês. O sistema teria nascido inutilizável no dia 1 |
| `AVISA` — *"7.175 linhas (26,1%) sem contrato legível **a partir de 04/05/2026**"* | O bloco é **contíguo no tempo**. É por isso que a detecção é por data de corte, e não por lista de meses |
| *"Meses parcialmente preenchidos: 2026-08: 350 de 676"* | Em agosto a operação **voltou a preencher**. Uma regra por lista de meses deixaria essas 350 linhas boas passarem como ilegíveis |
| `AVISA` — *"81 datas não reconhecidas"*, com amostra `2705/2025` | 27 de maio digitado sem a barra |
| *"150 repetições: contar por linha conta o mesmo chip mais de uma vez"* | Lote reimportado |

👉 **A pergunta para o operador aqui:** *"quando o cruzamento por contrato de junho deu
zero, alguém percebeu que era o `#REF!` e não divergência de verdade?"*

### Passo 4 — o `E1`

Arraste `E1-contratos-sankhya.xls`. Leitura em ~1,5 s.

| O que aparece | Por que importa |
|---|---|
| 2.809 linhas × 54 colunas, aba `new sheet` de 2 | O cabeçalho está na **linha 3**; lido da linha 1 o arquivo devolve 54 colunas sem nome |
| *"Última linha parece um total — desconsiderada"* | Sem esse descarte, toda soma sai errada |
| **Invariante `Atual = Prevista − Cancelada`: 2.809 de 2.809 — 100%** | O arquivo está íntegro, e o sistema **prova** isso em vez de supor |
| *"2.790 vieram mascarados. Sem a NM2 o join literal casaria ZERO clientes"* | O ERP entrega `17.672.261/0001-50`; a plataforma entrega 14 dígitos crus |
| `AVISA` — *"19 de 2.809 linhas sem CNPJ"* | São todas de excedente de SMS. É conhecido, e agora fica visível |

### Passo 5 — o `E2`, e a paciência que ele exige

Arraste `E2-inventario-arya.xlsx`. **Vai levar cerca de 1 minuto** — medido: **64 s no
navegador**, contra 54 s fora dele.

Enquanto lê, **mexa na página**: role, abra as armadilhas de outra caixa. Ela continua
respondendo — a leitura roda fora da thread da tela. É a diferença entre "está travado" e
"está trabalhando", e é o que justifica o estado explícito de rodada.

| O que aparece | Por que importa |
|---|---|
| 212.365 linhas × 44 colunas · **212.365 ICCIDs distintos** | Zero duplicata. É a única chave deste projeto que não precisa de ressalva |
| **Cobertura de `DATA DE EXPIRACAO DO SIM`: 154.449 de 212.365 — 72,73%** | 🔴 Este número já foi publicado como **100%**. A célula vazia é a *string vazia*, e um teste de nulo devolve verdadeiro para ela — uma invariante que não pode falhar não verifica nada |
| *"4.019 linhas excluídas por não serem Plus"* | A DoTelematics, excluída pela **organização** e nunca pelo CNPJ — filtrar por CNPJ derrubaria linha Plus junto |
| *"18.957 órfãs — linha na plataforma sem contrato no ERP"* | O tamanho real do problema das órfãs |

### Passo 6 — a declaração de cobertura

Com `E1` e `E2` validados, o painel do passo 3 mostra a frase que nenhum sistema atual diz:

> *O export trouxe N contratos. A plataforma conhece M. Estão num lado e não no outro: K.*

👉 **É este o ponto mais importante da apresentação.** Um arquivo filtrado produz resultado
**internamente consistente e globalmente falso** — tudo "fecha" e o número está errado. A
análise mediu **76 contratos ativos com 1.720 chips vivos** que existem e não estão no
export. O sistema **declara** a cobertura; ele não a presume.

### Passo 7 — o `E5`, que vai bloquear (e deve)

Arraste `E5-1nce-todas-as-linhas.xlsx`. ~20 s.

Ele **bloqueia**: *"9 ICCIDs vieram danificados pelo Excel — notação científica"*.

**Isso não é bug do POC. É o defeito real do arquivo**, e a análise já o tinha medido: 9
ICCIDs danificados. O POC os encontrou sozinho.

E repare no comportamento: **a rodada continua**, porque o `E5` não é obrigatório. O que se
perde fica escrito na tela — sem o `E5` não existe o alerta de linha faturada e já
desligada na operadora, que são 3.414 linhas e ~R$ 16,8 mil/mês.

### Passo 8 — os casos de erro, com os exemplos sintéticos

Limpe uma caixa e use os botões de exemplo. Dois valem a demonstração:

- **`E2` · "ICCID passado pelo Excel"** → bloqueia mostrando as **duas** formas de dano.
  A segunda é a que assusta: `8955610000000003000`, com 19 dígitos e prefixo correto,
  **parecendo perfeitamente válido** — e com os quatro últimos dígitos já perdidos.
- **`E1` · "A versão SEM CNPJ"** → bloqueia dizendo o que fazer, porque o export do ERP tem
  duas versões e a diferença é silenciosa.

---

## 3. Rodar tudo de uma vez, sem navegador

Para conferir os números antes da reunião, ou para repetir depois com arquivos novos:

```bash
npx tsx scripts/prova-real.ts --pasta "../dados-para-testar" --mes 2026-08
```

Ele roda **o mesmo motor da tela** e imprime todas as medidas e achados no terminal. Sai
com código de erro se algum insumo **obrigatório** bloquear.

---

## 4. O que este teste NÃO prova

Diga isto antes que alguém pergunte:

| | |
|---|---|
| **A conciliação** | O POC valida a entrada e para. A cascata, a fila e o export não estão aqui |
| **Que o número final vai estar certo** | Ele prova que o **arquivo** está apto, que é outra coisa — e é o pré-requisito |
| **Desempenho de produção** | O produto lê por streaming para tabela de staging, não 212 mil linhas na memória do navegador |
| **Login, versão de rodada, retenção** | Tudo isso é servidor |

---

## 5. As perguntas que decidem se isto vale

Leve estas cinco para a conversa. As respostas valem mais que a demo.

1. **Ao Lucka:** *"Se o sistema tivesse avisado, em maio, que 7.175 linhas estavam sem
   contrato legível por causa do `#REF!` — quanto tempo de investigação teria sido
   poupado?"*
2. **Ao Lucka:** *"Quantas vezes você já faturou e descobriu depois que o export tinha
   vindo errado?"*
3. **Ao Henrique e ao Lucka:** *"A planilha de cancelamentos que vocês dois mantêm é a
   mesma?"* — se forem duas, **esta tela tem cinco caixas, não quatro**.
4. **À Joceni:** *"Faturar até o dia 20 é o critério. Uma tela que só valida a entrada
   move esse relógio, ou é preciso a conciliação inteira para mover?"*
5. **A todos:** *"O que falta nesta tela para você confiar nela mais do que na conferência
   à mão?"*

---

## 6. Se algo der errado

| Sintoma | O que é |
|---|---|
| A caixa acusa coluna ausente num arquivo que você sabe estar certo | Provavelmente é a **aba**. O seletor aparece embaixo do nome do arquivo — troque e ele relê sem novo upload |
| O `E2` demora demais ou a aba trava | 32,6 MB é o limite honesto do navegador. Feche outras abas. Se persistir, é um achado a registrar — e reforça a necessidade de processamento no servidor |
| O `E6` avisa competência errada | Confira o mês de referência: o `CANC` esperado é o do **mês anterior** |
