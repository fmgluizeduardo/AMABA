/**
 * Utilitários para tratamento de CPF.
 */

/** Remove pontuação e retorna somente dígitos. */
export function normalizeCpf(input: string): string {
  return input.replace(/\D/g, "");
}

/** Formata um CPF (somente dígitos) para o padrão 000.000.000-00. */
export function formatCpf(cpfDigits: string): string {
  const d = normalizeCpf(cpfDigits);
  if (d.length !== 11) return cpfDigits;
  return `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6, 9)}-${d.slice(9, 11)}`;
}

/**
 * Mascara o CPF para exibição pública: ***.***.123-45
 * Nunca expõe os 6 primeiros dígitos.
 */
export function maskCpf(cpfDigits: string): string {
  const d = normalizeCpf(cpfDigits);
  if (d.length !== 11) return "***.***.***-**";
  return `***.***.${d.slice(6, 9)}-${d.slice(9, 11)}`;
}

/** Valida um CPF utilizando o algoritmo dos dígitos verificadores. */
export function isValidCpf(input: string): boolean {
  const cpf = normalizeCpf(input);

  if (cpf.length !== 11) return false;
  // Rejeita CPFs com todos os dígitos iguais (ex.: 000.000.000-00)
  if (/^(\d)\1{10}$/.test(cpf)) return false;

  let soma = 0;
  for (let i = 0; i < 9; i++) {
    soma += parseInt(cpf.charAt(i), 10) * (10 - i);
  }
  let resto = (soma * 10) % 11;
  if (resto === 10) resto = 0;
  if (resto !== parseInt(cpf.charAt(9), 10)) return false;

  soma = 0;
  for (let i = 0; i < 10; i++) {
    soma += parseInt(cpf.charAt(i), 10) * (11 - i);
  }
  resto = (soma * 10) % 11;
  if (resto === 10) resto = 0;
  if (resto !== parseInt(cpf.charAt(10), 10)) return false;

  return true;
}
