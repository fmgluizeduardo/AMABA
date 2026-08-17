/**
 * Utilitários para tratamento de placas veiculares.
 * Aceita padrão antigo (ABC1234) e Mercosul (ABC1D23).
 */

/** Normaliza a placa: remove espaços/hífens e converte para maiúsculas. */
export function normalizePlaca(input: string): string {
  return input.replace(/[\s-]/g, "").toUpperCase();
}

const PLACA_ANTIGA = /^[A-Z]{3}[0-9]{4}$/;
const PLACA_MERCOSUL = /^[A-Z]{3}[0-9][A-Z][0-9]{2}$/;

/** Valida se a placa está no padrão antigo ou Mercosul. */
export function isValidPlaca(input: string): boolean {
  const p = normalizePlaca(input);
  return PLACA_ANTIGA.test(p) || PLACA_MERCOSUL.test(p);
}
