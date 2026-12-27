/** Shared navigation contract for editable links, typed shortcuts and document-owned actions. */
export function richTextSafeLink(value: unknown): string | undefined {
  if (typeof value !== 'string' || /[\u0000-\u0020\u007f\\]/.test(value)) return undefined;
  const candidate = value.trim();
  if (!candidate || candidate.startsWith('//')) return undefined;
  const scheme = /^([a-z][a-z\d+.-]*):/i.exec(candidate)?.[1].toLowerCase();
  if (scheme === 'http' || scheme === 'https') {
    if (!/^https?:\/\//i.test(candidate)) return undefined;
    try {
      const url = new URL(candidate);
      return url.hostname ? candidate : undefined;
    } catch {
      return undefined;
    }
  }
  if (scheme === 'mailto' || scheme === 'tel') return candidate.length > scheme.length + 1 ? candidate : undefined;
  if (scheme) return undefined;
  // Bare document paths, root paths, fragments and queries resolve against the host document.
  return candidate;
}
