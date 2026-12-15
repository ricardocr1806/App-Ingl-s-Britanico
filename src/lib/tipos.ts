// Modelo de dados do app (seção 6 da especificação).

export type Origem = "aula" | "bloco" | "lls" | "manual" | "vocab" | "erro";

export interface FraseSimples {
  en: string;
  pt: string;
  pron?: string;
}

export interface VocabItem {
  en: string;
  pt: string;
  pron?: string;
}

export interface Correcao {
  original: string;
  corrigido: string;
  porque: string;
}

export interface Completar {
  modelo: string; // "I need to sort out ___."
  modelo_pt?: string; // "Preciso resolver ___."
  opcoes: VocabItem[];
}

export interface Tema {
  n: number;
  titulo: string;
  assunto?: string; // id de ASSUNTOS (catalogo.ts): "modais", "verbos"…
  insight: string;
  vocab?: VocabItem[];
  frases?: FraseSimples[];
  completar?: Completar | null;
  pratica?: string[];
  correcoes?: Correcao[];
}

export interface Aula {
  id: string;
  professor: string;
  data: string; // YYYY-MM-DD
  titulo: string;
  origem?: "diogo" | "lls" | "importada";
  origem_arquivo?: string;
  temas: Tema[];
  criada_em?: string;
}

export interface Interagir {
  pergunta_en: string;
  pergunta_pt: string;
  resposta_en: string;
  resposta_pt: string;
}

export interface Fala {
  quem: string;
  en: string;
  pt: string;
}

export interface Dialogo {
  titulo: string;
  falas: Fala[];
}

export interface Bloco {
  id: number;
  titulo: string;
  construir: FraseSimples[];
  interagir: Interagir[];
  conversar: Dialogo[];
}

export type EstadoCartao = "novo" | "aprendendo" | "fixado" | "dificil";

export interface Cartao {
  id: string;
  frente_pt: string;
  verso_en: string;
  pron?: string;
  exemplo_en?: string;
  exemplo_pt?: string;
  origem: Origem;
  rotulo: string; // ex.: "Aula 04/12", "Bloco 01", "Vocabulário"
  ease: number;
  intervalo_dias: number;
  proxima_revisao: string; // YYYY-MM-DD
  acertos: number;
  acertos_seguidos: number;
  erros: number;
  estado: EstadoCartao;
  ordem: number; // ordem de introdução dos novos
  revisado_em?: string; // última revisão (YYYY-MM-DD)
  introduzido_em?: string; // dia em que saiu de "novo"
}

export type TipoTentativa = "construir" | "interagir" | "conversar" | "revisao" | "entender" | "repetir" | "falar";

/** Etapas da trilha crescente: entender (EN → PT), repetir (ouvir e falar em inglês), falar (PT → EN). */
export type Etapa = "entender" | "repetir" | "falar";

export interface Tentativa {
  id: string;
  ref: string; // id da frase/cartão
  tipo: TipoTentativa;
  transcricao: string;
  correta: boolean;
  nota: number;
  feedback: string;
  criado_em: string; // ISO
}

export interface DiaTreino {
  revisar?: boolean;
  aula?: boolean;
  construir?: boolean;
  conversar?: boolean;
  tema?: string; // tema da aula estudado hoje (`${aulaId}#${n}`)
  itens: number;
  segundos: number;
}

export interface Progresso {
  temasEstudados: string[]; // `${aulaId}#${n}`
  construirFeitas: string[]; // ids de frases com nota >= 8
  interagirFeitas: string[];
  dialogosFeitos: string[]; // `b1-d0`
  aulasAbertas: string[];
  /** Última nota de cada frase/palavra (id = idCartao do inglês) em cada etapa da trilha. */
  dominio?: Record<string, Partial<Record<Etapa, number>>>;
}

export interface DB {
  versao: number;
  aulas: Aula[];
  cartoes: Cartao[];
  tentativas: Tentativa[];
  dias: Record<string, DiaTreino>;
  progresso: Progresso;
}

export interface Avaliacao {
  correta: boolean;
  nota: number;
  forma_certa: string;
  destaques: string[];
  porque: string;
  aceitavel_tambem: string[];
  aviso_transcricao?: string;
  fonte: "ia" | "local";
}

// Item genérico de treino de fala (Construir / Interagir).
export interface ItemFala {
  id: string;
  pt: string;
  en: string;
  pron?: string;
  dica?: string;
  rotulo: string;
  pergunta_en?: string; // Interagir
  pergunta_pt?: string;
}
