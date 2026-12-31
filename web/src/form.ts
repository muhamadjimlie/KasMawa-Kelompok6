/** Memindahkan fokus keyboard ke isian pertama yang gagal validasi (NFR-12). */
export function focusFirstError(
  errors: Record<string, string | undefined>,
  refs: Record<string, HTMLElement | null>,
): void {
  const first = Object.keys(errors).find((key) => errors[key] && refs[key]);
  if (first) refs[first]?.focus();
}
