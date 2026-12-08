// Esquemas compartilhados entre as rotas de IA e o cliente.
import { z } from "zod";

export const PedidoAvaliacao = z.object({
  frase_pt: z.string().max(500),
  alvo_en: z.string().max(500),
  transcricao: z.string().max(1000),
  alternativas: z.array(z.string().max(1000)).max(5).optional(),
  pergunta_en: z.string().max(500).optional(),
  tipo: z.enum(["construir", "interagir", "conversar", "revisao"]).optional(),
});
export type PedidoAvaliacao = z.infer<typeof PedidoAvaliacao>;

export const RespostaAvaliacao = z.object({
  correta: z.boolean(),
  nota: z.number().int(),
  forma_certa: z.string(),
  destaques: z.array(z.string()),
  porque: z.string(),
  aceitavel_tambem: z.array(z.string()),
  aviso_transcricao: z.string(),
});

const Vocab = z.object({ en: z.string(), pt: z.string(), pron: z.string() });
const Frase = z.object({ en: z.string(), pt: z.string(), pron: z.string() });

export const AulaImportada = z.object({
  titulo: z.string(),
  data: z.string(),
  professor: z.string(),
  temas: z.array(
    z.object({
      n: z.number().int(),
      titulo: z.string(),
      insight: z.string(),
      vocab: z.array(Vocab),
      frases: z.array(Frase),
      completar: z
        .object({
          modelo: z.string(),
          modelo_pt: z.string(),
          opcoes: z.array(z.object({ en: z.string(), pt: z.string() })),
        })
        .nullable(),
      pratica: z.array(z.string()),
      correcoes: z.array(z.object({ original: z.string(), corrigido: z.string(), porque: z.string() })),
    }),
  ),
});
export type AulaImportada = z.infer<typeof AulaImportada>;
