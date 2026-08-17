import { z } from "zod";
import { isValidCpf, normalizeCpf } from "@/lib/cpf";
import { isValidPlaca, normalizePlaca } from "@/lib/placa";
import { normalizeTelefone } from "@/lib/telefone";

/**
 * Schema de validação para cadastro de associado.
 * - Faz trim automático de textos.
 * - Normaliza CPF (somente dígitos) e placa (maiúsculas, sem espaços).
 * - Valida formato de CPF (11 dígitos + verificação) e placa (antiga ou Mercosul).
 */
export const associadoInputSchema = z.object({
  nome: z
    .string({ error: "Nome é obrigatório." })
    .trim()
    .min(1, "Nome é obrigatório.")
    .min(3, "Informe o nome completo.")
    .max(120, "Nome muito longo."),

  cpf: z
    .string({ error: "CPF é obrigatório." })
    .trim()
    .min(1, "CPF é obrigatório.")
    .transform((val) => normalizeCpf(val))
    .refine((val) => val.length === 11, "CPF deve conter 11 dígitos.")
    .refine((val) => isValidCpf(val), "CPF inválido."),

  veiculo: z
    .string({ error: "Veículo é obrigatório." })
    .trim()
    .min(1, "Veículo é obrigatório.")
    .max(80, "Nome do veículo muito longo."),

  placa: z
    .string({ error: "Placa é obrigatória." })
    .trim()
    .min(1, "Placa é obrigatória.")
    .transform((val) => normalizePlaca(val))
    .refine((val) => isValidPlaca(val), "Placa inválida. Use o formato ABC1234 ou ABC1D23."),

  telefone: z
    .string()
    .optional()
    .transform((v) => (v ? normalizeTelefone(v) : null))
    .refine((v) => !v || v.length === 11, "Telefone deve conter 11 dígitos.")
    .refine((v) => !v || /^[9]\d{10}$/.test(v), "Telefone inválido. Use o formato (17) 99999-9999."),
});

export type AssociadoInput = z.infer<typeof associadoInputSchema>;

/**
 * Schema de recuperação de cadastro.
 * Exige CPF **e** placa — nunca apenas um dos dois, e nunca por nome.
 */
export const recuperarInputSchema = z.object({
  cpf: z
    .string({ error: "CPF é obrigatório." })
    .trim()
    .min(1, "CPF é obrigatório.")
    .transform((val) => normalizeCpf(val))
    .refine((val) => val.length === 11, "CPF deve conter 11 dígitos.")
    .refine((val) => isValidCpf(val), "CPF inválido."),

  placa: z
    .string({ error: "Placa é obrigatória." })
    .trim()
    .min(1, "Placa é obrigatória.")
    .transform((val) => normalizePlaca(val))
    .refine((val) => isValidPlaca(val), "Placa inválida. Use o formato ABC1234 ou ABC1D23."),
});

export type RecuperarInput = z.infer<typeof recuperarInputSchema>;
