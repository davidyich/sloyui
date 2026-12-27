/** A companion directory is indexed locally. Resolution never fetches a URL or rewrites authored Markdown paths. */
export function normalizeEditorAssetPath(value: string): string | undefined {
  let decoded: string;
  try {
    decoded = decodeURIComponent(value.split(/[?#]/, 1)[0]);
  } catch {
    return undefined;
  }
  if (
    !decoded ||
    /[\u0000-\u001f\u007f\\]/.test(decoded) ||
    /^[a-z][a-z0-9+.-]*:/i.test(decoded) ||
    decoded.startsWith('//')
  )
    return undefined;
  const parts: string[] = [];
  for (const part of decoded.split('/')) {
    if (!part || part === '.') continue;
    if (part === '..') {
      if (!parts.length) return undefined;
      parts.pop();
    } else parts.push(part);
  }
  return parts.join('/');
}
export function indexEditorAssets(files: Iterable<File>): Map<string, File> {
  return new Map(
    Array.from(files, (file) => {
      const relative = file.webkitRelativePath || file.name;
      const path = file.webkitRelativePath ? relative.slice(relative.indexOf('/') + 1) : relative;
      return [normalizeEditorAssetPath(path), file] as const;
    }).filter((entry): entry is readonly [string, File] => !!entry[0])
  );
}
export function findEditorAsset(files: Map<string, File>, documentPath: string, source: string): File | undefined {
  if (/^[a-z][a-z0-9+.-]*:/i.test(source) || source.startsWith('//')) return undefined;
  let path = normalizeEditorAssetPath(documentPath);
  if (!path) return undefined;
  if (!files.has(path)) {
    const matches = [...files.keys()].filter((key) => key.split('/').at(-1) === path!.split('/').at(-1));
    if (matches.length === 1) path = matches[0];
  }
  const folder = path.includes('/') ? path.slice(0, path.lastIndexOf('/') + 1) : '';
  const key = normalizeEditorAssetPath(source.startsWith('/') ? source.slice(1) : folder + source);
  return key ? files.get(key) : undefined;
}
