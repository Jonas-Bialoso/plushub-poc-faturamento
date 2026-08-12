/**
 * Tipos do motor de entrada — POC da tela F1.
 *
 * Fonte: `spec 02 §5`, `spec 03 §7` e `spec 04 · F1` do repositório `plus-processo`.
 * Nenhum número esperado é escrito aqui: os limiares vêm de `insumos.ts`, que declara
 * a origem de cada um.
 */

/** Os três resultados possíveis da validação de entrada — `spec 03 §7`. */
export type Resultado = 'BLOQUEIA' | 'AVISA' | 'INFORMA'

/** ICCID é STRING, sempre (NM1). O tipo derivado impede a passagem acidental de number. */
export type ICCID = string & { readonly __iccid: unique symbol }
export type CNPJ = string & { readonly __cnpj: unique symbol }

/** Código do insumo — `spec 02 §1`. */
export type CodigoInsumo = 'E1' | 'E2' | 'E3' | 'E4' | 'E5' | 'E6'

export interface Achado {
  /** Regra que produziu o achado — `spec 03 §7` ou `NM<n>`. */
  regra: string
  resultado: Resultado
  /** A mensagem tal como a spec a escreveu, com os números da rodada interpolados. */
  mensagem: string
  /** Amostra de valores, quando a mensagem promete `[amostra]`. */
  amostra?: string[]
  /** O que o usuário deve fazer. Só nos BLOQUEIA. */
  acao?: string
}

/** Uma medida sempre carrega o denominador — `spec 03 §5.1`, regra 8 do CLAUDE.md. */
export interface Medida {
  rotulo: string
  valor: number
  denominador: number
  /** Texto curto explicando o que a medida significa, quando não for óbvio. */
  nota?: string
  /**
   * Contagem de valores distintos sobre linhas não é proporção — 12 CNPJs em 47 itens
   * não são "25,5% de alguma coisa". O denominador continua obrigatório; o percentual,
   * que aqui seria ruído, sai.
   */
  semPercentual?: boolean
}

export type EstadoArquivo =
  | 'vazio'
  | 'lendo'
  | 'validando'
  | 'aprovado'
  | 'aprovado_com_avisos'
  | 'bloqueado'
  | 'falhou'

export interface LeituraBruta {
  /** Cabeçalho efetivo, já considerando a linha de cabeçalho declarada pelo insumo. */
  colunas: string[]
  /** Linhas como texto — tudo entra como texto, vazio é string vazia (regra 2). */
  linhas: Record<string, string>[]
  /** Total de linhas antes do descarte do rodapé. */
  linhasBrutas: number
  /** Verdadeiro quando a última linha foi descartada por parecer rodapé de totais (NM3). */
  rodapeDescartado: boolean
  /**
   * Índices das linhas em que a célula chegou com tipo NUMÉRICO, por coluna.
   * Preenchido só para as colunas de chave. Um ICCID que chegou como número já perdeu
   * os quatro últimos dígitos, e o texto formatado sozinho não denuncia isso quando o
   * formato da célula é `0` em vez de Geral.
   */
  numericas: Record<string, number[]>
  /** Nome da aba lida. */
  aba: string
  /**
   * As abas do arquivo, com quantas colunas esperadas cada uma tem.
   *
   * `[F]` Não é refinamento: a planilha real de cancelamentos tem **9 abas**, e a que
   * interessa é a quarta. Um leitor que pegue sempre a primeira lê o export da operadora
   * achando que é o de cancelamentos — e acusa colunas ausentes num arquivo correto.
   */
  abas: { nome: string; casadas: number; esperadas: number }[]
  /** Milissegundos gastos só na leitura do arquivo. */
  msLeitura: number
}

export interface ResultadoValidacao {
  codigo: CodigoInsumo
  arquivo: string
  bytes: number
  estado: EstadoArquivo
  achados: Achado[]
  medidas: Medida[]
  leitura?: LeituraBruta
  /** Preenchido quando o insumo expõe chaves para a declaração de cobertura. */
  chaves?: ChavesExtraidas
  msTotal: number
}

/** O mínimo que cada insumo entrega para a cobertura cruzada da rodada. */
export interface ChavesExtraidas {
  contratos?: Set<string>
  cnpjs?: Set<string>
  iccids?: Set<string>
  /** Rótulo do mês encontrado dentro do arquivo, quando ele carrega um (o `CANC <MMAA>` do E6). */
  mesDeclarado?: string
}
