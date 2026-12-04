export function csvCell(value: string | number): string {
  const text = String(value);
  const safeText =
    typeof value === 'string' && /^[\u0000-\u0020\uFEFF]*[=+\-@]/.test(text)
      ? `'${text}`
      : text;

  return '"' + safeText.replace(/"/g, '""') + '"';
}
