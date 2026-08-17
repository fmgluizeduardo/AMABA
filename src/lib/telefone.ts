/**
 * Valida e normaliza telefone brasileiro.
 * Remove todos os não-dígitos, aceita formatos como (17) 99999-9999,
 * e retorna apenas os números (11 a 11 dígitos para celular brasileiro).
 */
export function normalizeTelefone(input: string): string {
  return input.replace(/\D/g, "");
}

export function isValidTelefone(input: string): boolean {
  const d = normalizeTelefone(input);
  // Celular brasileiro: 11 dígitos, começando com 9 (simplificado)
  return d.length === 11 && /^9\d{10}$/.test(d);
}
