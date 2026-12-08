import { decodeHTML } from 'entities';

/**
 * Decode HTML entities on plain-text values rendered by React Native Text.
 * The web browser decodes one pass when Yii echoes normal fields. The legacy
 * home news short title explicitly calls html_entity_decode twice, so callers
 * can request that behavior with passes=2.
 *
 * Do not use this on HTML markup before passing it to an HTML renderer.
 */
export function decodeWebText(
  value: string | null | undefined,
  passes: 1 | 2 = 1,
): string {
  if (typeof value !== 'string' || value.length === 0) return '';

  let decoded = value;
  for (let pass = 0; pass < passes; pass += 1) {
    const next = decodeHTML(decoded);
    if (next === decoded) break;
    decoded = next;
  }

  return decoded;
}
