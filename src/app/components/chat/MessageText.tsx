import { useMemo } from 'react';
import { messageParts } from '@/app/lib/messageRules';

export default function MessageText({ text }: { text: string }) {
  const parts = useMemo(() => messageParts(text), [text]);
  return <>{parts.map((part, index) => part.href
    ? <a key={index} href={part.href} target="_blank" rel="noopener noreferrer" className="text-chat-link underline underline-offset-2 [overflow-wrap:anywhere]">{part.text}</a>
    : <span key={index}>{part.text}</span>)}</>;
}