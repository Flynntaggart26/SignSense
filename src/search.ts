// Shared, dependency-free search normalization. Turkish dotted/dotless i and
// accents fold so "turkiye" finds "Türkiye" and "TIP" finds "tıp".
export function foldSearchText(input: string): string {
  let out = '';
  for (const ch of String(input)) {
    const base = ch
      .replace(/İ/g, 'i')
      .replace(/I/g, 'i')
      .replace(/ı/g, 'i')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/ß/g, 'ss')
      .replace(/æ/g, 'ae')
      .replace(/ø/g, 'o');
    out += base;
  }
  return out;
}

export function matchIndices(texts: readonly string[], query: string): number[] {
  const needle = foldSearchText(query).trim();
  if (!needle) return [];
  const matches: number[] = [];
  texts.forEach((text, index) => {
    if (foldSearchText(text).includes(needle)) matches.push(index);
  });
  return matches;
}

type Folded = { folded: string; map: number[] };

function foldWithMap(text: string): Folded {
  let folded = '';
  const map: number[] = [];
  for (let i = 0; i < text.length; i++) {
    const piece = foldSearchText(text[i]);
    for (let k = 0; k < piece.length; k++) {
      folded += piece[k];
      map.push(i);
    }
  }
  map.push(text.length);
  return { folded, map };
}

export function matchRanges(text: string, query: string): Array<[number, number]> {
  const needle = foldSearchText(query).trim();
  if (!needle) return [];
  const { folded, map } = foldWithMap(text);
  const ranges: Array<[number, number]> = [];
  let from = 0;
  while (from <= folded.length - needle.length) {
    const at = folded.indexOf(needle, from);
    if (at < 0) break;
    const start = map[at];
    const end = map[at + needle.length - 1] + 1;
    if (end > start) ranges.push([start, end]);
    from = at + Math.max(1, needle.length);
  }
  return ranges;
}

// Wrap matching text in <mark> elements while keeping the DOM text intact.
// Existing highlights of the same class are unwrapped first so repeated
// searches never accumulate nested marks.
export function highlightTerms(root: HTMLElement, query: string, markClass = 'search-hit'): number {
  const selector = `mark.${markClass}`;
  root.querySelectorAll(selector).forEach(mark => mark.replaceWith(...Array.from(mark.childNodes)));
  root.normalize();
  if (!query.trim()) return 0;
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const nodes: Text[] = [];
  while (walker.nextNode()) nodes.push(walker.currentNode as Text);
  let total = 0;
  for (const node of nodes) {
    const value = node.nodeValue ?? '';
    const ranges = matchRanges(value, query);
    if (!ranges.length) continue;
    const fragment = document.createDocumentFragment();
    let cursor = 0;
    for (const [start, end] of ranges) {
      if (start > cursor) fragment.append(value.slice(cursor, start));
      const mark = document.createElement('mark');
      mark.className = markClass;
      mark.textContent = value.slice(start, end);
      fragment.append(mark);
      cursor = end;
      total++;
    }
    if (cursor < value.length) fragment.append(value.slice(cursor));
    node.replaceWith(fragment);
  }
  return total;
}
