/**
 * Utilities for formatting player text inputs (such as automatic name capitalization).
 */

export function formatNameCapitalization(raw: string): string {
  if (!raw) return raw;
  // Uppercase the first letter at the start of the string or immediately after
  // whitespace, hyphens, or apostrophes without altering existing uppercase letters
  // (e.g. "lexi" -> "Lexi", "mary-jane vance" -> "Mary-Jane Vance", "McDonald" -> "McDonald").
  return raw.replace(/(^|[\s\-'])(\p{Ll})/gu, (_full, prefix: string, letter: string) => {
    return `${prefix}${letter.toUpperCase()}`;
  });
}

export function shouldAutoCapitalizeInput(options: {
  varName: string;
  label?: string;
  multiline?: boolean;
  capitalize?: boolean | 'words';
}): boolean {
  if (options.capitalize !== undefined) {
    return Boolean(options.capitalize);
  }
  if (options.multiline) {
    return false;
  }
  const cleanVar = options.varName.startsWith('$') ? options.varName.slice(1) : options.varName;
  if (/name/i.test(cleanVar)) {
    return true;
  }
  if (options.label && /\bname\b/i.test(options.label)) {
    return true;
  }
  return false;
}
