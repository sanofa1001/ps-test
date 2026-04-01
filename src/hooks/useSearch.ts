import { useEffect, useState } from "react";

export function escapeRegExp(s: string) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function useDebouncedSearch(value: string, delayMs = 200) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const id = window.setTimeout(() => setDebounced(value), delayMs);
    return () => window.clearTimeout(id);
  }, [value, delayMs]);
  return debounced;
}

export function highlightParts(text: string, query: string): { text: string; match: boolean }[] {
  const q = query.trim();
  if (!q) return [{ text, match: false }];

  const re = new RegExp(`(${escapeRegExp(q)})`, "gi");
  const parts: { text: string; match: boolean }[] = [];
  let last = 0;
  let m: RegExpExecArray | null;
  const copy = text.slice();
  while ((m = re.exec(copy)) !== null) {
    if (m.index > last) {
      parts.push({ text: copy.slice(last, m.index), match: false });
    }
    parts.push({ text: m[1], match: true });
    last = m.index + m[0].length;
  }
  if (last < copy.length) {
    parts.push({ text: copy.slice(last), match: false });
  }
  return parts.length ? parts : [{ text, match: false }];
}

export function filterByQuery<T>(
  items: T[],
  query: string,
  pick: (item: T) => string
): T[] {
  const q = query.trim().toLowerCase();
  if (!q) return items;
  return items.filter((item) => pick(item).toLowerCase().includes(q));
}
