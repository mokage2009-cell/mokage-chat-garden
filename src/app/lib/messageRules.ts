import { find } from 'linkifyjs';

export type MessagePart = { text: string; href?: string };

export function messageParts(text: string): MessagePart[] {
  const parts: MessagePart[] = [];
  let cursor = 0;
  for (const match of find(text)) {
    if (match.type !== 'url' || !/^https?:\/\//i.test(match.value) || !/^https?:\/\//i.test(match.href)) continue;
    if (match.start > cursor) parts.push({ text: text.slice(cursor, match.start) });
    parts.push({ text: match.value, href: match.href });
    cursor = match.end;
  }
  if (cursor < text.length) parts.push({ text: text.slice(cursor) });
  return parts;
}