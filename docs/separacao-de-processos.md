# A separação em processos — e onde este POC entra

> **De onde isto vem.** O repositório [`willy-azevedo/plus-processo`](https://github.com/willy-azevedo/plus-processo)
> tem 29 documentos, ~1,4 MB de análise e 79 cards de backlog. Este documento não os
> resume: ele **corta o material em processos executáveis**, diz **quem é dono de cada
> um**, **em que onda ele entra** e **qual artefato do repositório o especifica** — para
> que dê para atacar um processo sem carregar os outros oito.
>
> O recorte deste POC está no fim, na §4.

---

## 1. As duas cadências, e por que elas não se misturam

A Plus IoT opera **dois relógios ao mesmo tempo**, e quase toda confusão de escopo nasce
de tratá-los como um só.

| | **Fluxo diário** | **Ciclo mensal** |
|---|---|---|
| Gatilho | um pedido de cliente | o calendário |
| Ritmo | ~4–5 pedidos/dia | uma rodada por mês |
| Termina em | linha funcionando + nota do plástico | nota de serviço + boleto da competência |
| Dono principal | Gabriel, Henrique | Lucka |
| Falha típica | chip errado, endereço errado, perfil errado | divergência que **para o faturamento inteiro** |

Os dois se encontram **uma vez**, na conferência que antecede o faturamento. É esse
encontro que o PlusHub ataca primeiro.

---

## 2. Os dez processos

`P0` é governança e `P1`–`P9` são a esteira. A coluna **Onda** é a do plano de entrega do
repositório; a coluna **O que o software faz** é o recorte de produto, não a descrição do
trabalho humano.

| # | Processo | Dono | Cadência | O que o software faz | Onda |
|---|---|---|---|---|---|
| **P0** | **Governança** — piso de preço, regra de frete, regra fiscal interestadual, política de reajuste, multa, alçada de retenção | Joceni · Roberto | sob demanda | Guarda a regra como **parâmetro versionado com autor e data**, em vez de cor de célula | 3 |
| **P1** | **Captação do pedido** — 5 formulários Google, ou WhatsApp que outra pessoa digita | Roberto · vendedores | diária | Substitui o formulário por cadastro validado: endereço do CNPJ em lista, corte de chip travado no que o cliente já usa, piso de preço no envio, frete por regra | **2** |
| **P2** | **Contrato** — novo com assinatura, adicional sem, ou novo por mudança de regra | Lucka | ~106/mês | Gera o contrato a partir do modelo e **decide qual dos três caminhos** pela mudança de regra comercial | 2 |
| **P3** | **Cadastro do pedido no ERP** — duplicar o anterior e editar | Lucka | diária | *"Pegar uma planilha e botar na outra"* — é transporte puro, e **depende do teste de escrita no ERP** | 4 |
| **P4** | **Expedição** — separar, conferir primeiro e último ICCID, embalar, etiqueta, NF, postar | Gabriel | diária | Confere a sequência contra o pedido e valida o endereço antes da etiqueta | 3 |
| **P5** | **Provisionamento na plataforma** — estoque de destino, pedido de ~20 campos, vínculo, perfil da operadora | Gabriel | diária | **O cruzamento centro de distribuição × corte × modalidade, que hoje só existe na memória de uma pessoa**, vira tabela | 3 |
| **P6** | **Protocolos e atendimento** — cancelamento, upgrade, transferência, reativação, SMS | Henrique | contínua | Registra o movimento **já com o número do contrato**, que hoje é buscado uma linha por vez | 2 |
| **P7** | **Excedentes** | Henrique → Lucka | mensal, até dia 12 | Consolida o relatório por cliente. ⛔ **O cálculo não é possível na Onda 1**: o inventário não mede excedente | 4 |
| **P8** | 🔴 **Fechamento e faturamento** — 8 etapas, dia 15 ao 26 | **Lucka** | mensal | **É o alvo da Onda 1.** Ver §3 | **1** |
| **P9** | **Financeiro e contábil** — NF de entrada, conciliação bancária, fechamento | Jéssika | contínua | Fora do escopo do PlusHub | — |

### Os cinco pontos únicos de falha

Nenhum deles é resolvido por software sozinho, mas todos mudam de tamanho quando o P8
para de consumir 4–6 h/dia de uma pessoa só.

| Pessoa | Por quê | Efeito já observado |
|---|---|---|
| **Lucka** | Faz comercial **e** faturamento, sozinho nos dois | O faturamento inteiro da empresa passa por uma pessoa, 12 dias por mês |
| **Henrique** | Único que percorre operadora → plataforma ponta a ponta | Nas férias dele, o excedente do mês esperou |
| **Gabriel** | Provisionamento depende de conhecimento memorizado | A defesa da operação é dupla conferência **depois** do erro, não guarda-corpo antes |
| **Jéssika** | Sozinha em adm/financeiro/contábil | — |
| **Dev externo** | Único caminho para o relatório de excedente | O prazo dele é o dia 12; a janela do fechamento começa dia 15 |

---

## 3. O P8 aberto — os oito passos, e o que é automatizável

A ordem é a que o dono do processo executa, não uma proposta.

| # | Passo | Automatizável na Onda 1? |
|---|---|---|
| 1 | **Excedentes** — lança cliente a cliente, sempre no primeiro contrato | ❌ depende de relatório externo que o inventário não substitui |
| 2 | **Cancelamentos** — descobrir em qual contrato cada linha estava, agrupar, lançar contrato a contrato, voltar ao principal | 🟡 o **agrupamento** sim; o lançamento no ERP depende de escrita |
| 3 | **Upgrades** — contrato inteiro altera valor; parte das linhas vira contrato novo | ❌ Onda 2 |
| 4 | **Transferências de titularidade** — total troca o titular; parcial cria contrato | ❌ Onda 2 |
| 5 | **Reativações** — soma quantidade e ajusta valor | ❌ Onda 2 |
| 6 | 🔴 **Conferência ERP × plataforma** — bate, fatura; diverge, **para tudo** | ✅ **é a Onda 1 inteira** |
| 7 | **Faturar** — agrupa por parceiro, NF detalhada e boleto | ❌ depende de escrita no ERP |
| 8 | **Exportar no layout de hoje** | ✅ e é o que faz o sistema ser adotado no dia 1 |

**A regra de aceite não é nossa, e está medida na fórmula de célula da planilha do dono do
processo, em 532 de 532 parceiros:**

```
CORRETO = Total(ERP) − CANC do mês
```

A plataforma **não entra nesta conta**: ela é o conferido, não a fonte.

### Por que o passo 6 foi escolhido para começar

| | |
|---|---|
| **Não escreve em sistema nenhum** | Lê exports e escreve só no próprio banco. Não depende do teste de escrita no ERP, que é o que bloqueia a Onda 2 |
| **Roda sobre arquivo que já existe** | Os dois lados do cruzamento **já são produzidos à mão todo mês** |
| **É o gargalo declarado** | O fechamento leva ~13 dias úteis, e a maior parte é *tratativa* — que existe porque **ninguém sabe qual linha diverge** |
| **A diretoria já pediu** | *"aí o sistema, eu acho, consegue fazer esse double check"* |

E o valor **não está na taxa de acerto** — está em a fila ser **pequena e nomeada**. Hoje a
investigação consome duas semanas porque a divergência é um número, não uma lista.

---

## 4. Onde este POC entra

A Onda 1 tem sete telas: `F0` login, `F1` nova rodada, `F2` painel do mês, `F3`
divergências do cliente, `F4` fila humana, `F6` rodadas, e `T1`–`T4` do lado de
conectividade.

**Este POC implementa uma: a `F1`.** E dentro dela, o passo 2 do fluxo macro — subir os
arquivos, normalizar e **acusar problema de extração antes de conciliar**.

### Por que a F1 e não o painel bonito

Porque a F1 é a única tela cuja **falha é silenciosa**. As outras erram na cara do usuário;
esta erra devolvendo um número plausível.

Três achados publicados na própria análise deste projeto nasceram de arquivo mal formado:

| O que aconteceu | O que teria sido publicado |
|---|---|
| Coluna de contrato veio `#REF!` num bloco de datas | O cruzamento daquele mês daria **0 de 2.220** — e isso não é divergência |
| ICCID passou pelo Excel como número | Os quatro últimos dígitos destruídos, **em silêncio e sem volta** |
| Rodapé de totais somado ao dado | `316.892` linhas onde havia `158.446` |

**A validação de entrada não é conveniência. É a defesa contra publicar número falso** — e
foi escrita depois de nós mesmos cairmos nas três.

### O que este POC deliberadamente NÃO faz

| | Por quê |
|---|---|
| Cascata de conciliação | Precisa de banco e do golden file. Uma tela falsa de conciliação mostraria número que ninguém mediu |
| Fila humana e memória entre meses | É estado com autor e data — servidor, não navegador |
| Login nomeado, versionamento de rodada, retenção | Idem |
| Desempenho com 34 MB e 212 mil linhas | O POC roda no navegador; o produto lê por streaming para tabela de staging |

---

## 5. A pergunta que ainda muda esta tela

> *"A planilha de cancelamentos que o Henrique e o Lucka mantêm é a mesma?"*

Se forem **duas** — o log operacional acumulado de um lado, o recorte do mês agrupado por
contrato do outro —, a `F1` tem **cinco caixas de upload, não quatro**, e o motor consome
coisa diferente do que a especificação supõe hoje.

É uma pergunta de uma linha, e ela vale mais que qualquer estimativa desta tela.
