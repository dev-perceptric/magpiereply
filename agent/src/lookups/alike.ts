// Finds connectors that sound alike, because Magpie picks one by its name and purpose and can take the wrong one.

const COMMON = new Set(['the', 'and', 'for', 'with', 'from', 'about', 'their', 'customer', 'customers', 'question', 'questions', 'use', 'when', 'what', 'this', 'that', 'any', 'all', 'our', 'your']);
const ALIKE = 0.5;

function wordsOf(text: string): Set<string> {
  const words = text.toLowerCase().match(/[\p{L}\p{N}]{3,}/gu) ?? [];
  return new Set(words.filter(word => !COMMON.has(word)).map(word => word.replace(/s$/, '')));
}

function shared(a: Set<string>, b: Set<string>): number {
  const both = [...a].filter(word => b.has(word)).length;
  const either = a.size + b.size - both;
  return either === 0 ? 0 : both / either;
}

// For each connector that's on, the name of another one it's easily mistaken for.
export function soundsLike(connectors: Array<{ id: number; name: string; purpose: string; enabled: boolean }>): Map<number, string> {
  const on = connectors.filter(connector => connector.enabled).map(connector => ({ ...connector, words: wordsOf(`${connector.name} ${connector.purpose}`) }));
  const found = new Map<number, string>();
  for (const one of on) {
    const other = on.find(candidate => candidate.id !== one.id && shared(one.words, candidate.words) >= ALIKE);
    if (other) found.set(one.id, other.name);
  }
  return found;
}
