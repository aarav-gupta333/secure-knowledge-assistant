const TOKEN = /[a-z0-9]+/g;

export const STOPWORDS: ReadonlySet<string> = new Set([
  "a", "an", "and", "are", "as", "at", "be", "by", "can", "do", "does", "for",
  "from", "get", "give", "has", "have", "how", "i", "in", "is", "it", "its",
  "long", "many", "me", "much", "must", "my", "of", "on", "or", "our", "s",
  "should", "soon", "that", "the", "their", "there", "this", "to", "we",
  "what", "when", "where", "which", "who", "will", "with", "you", "your",
]);

export function stem(token: string): string {
  if (token.length <= 4) return token;
  const rules: Array<[string, string]> = [["ies", "y"], ["ing", ""], ["ed", ""], ["es", ""], ["s", ""]];
  for (const [suffix, replacement] of rules) {
    if (token.endsWith(suffix) && token.length - suffix.length >= 3) {
      return token.slice(0, token.length - suffix.length) + replacement;
    }
  }
  return token;
}

export function tokens(text: string): Set<string> {
  const out = new Set<string>();
  for (const match of text.toLowerCase().matchAll(TOKEN)) {
    const token = match[0];
    if (!STOPWORDS.has(token)) out.add(stem(token));
  }
  return out;
}
