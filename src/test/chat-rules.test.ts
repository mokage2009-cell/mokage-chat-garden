import { describe, expect, it, vi, beforeEach } from 'vitest';
import { canDeleteMessage, parseLayoutMode } from '@/app/lib/layoutRules';
import { messageParts } from '@/app/lib/messageRules';

const client = vi.hoisted(() => ({ from: vi.fn() }));
vi.mock('@/app/lib/supabase', () => ({ supabase: client, signedUrl: vi.fn() }));
import { deleteChatMessage } from '@/app/lib/chat';

describe('Chat rules', () => {
  beforeEach(() => vi.clearAllMocks());
  it('only the sender can delete a message', () => {
    expect(canDeleteMessage('A', 'A')).toBe(true);
    expect(canDeleteMessage('A', 'B')).toBe(false);
    expect(canDeleteMessage('', '')).toBe(false);
  });
  it('deletion targets the message and sender and requires a returned row', async () => {
    const q = { eq: vi.fn(), select: vi.fn().mockResolvedValue({ data: [{ id: 'm1' }], error: null }) };
    q.eq.mockReturnValue(q);
    client.from.mockReturnValue({ delete: () => q });
    await deleteChatMessage('m1', 'A');
    expect(q.eq).toHaveBeenCalledWith('id', 'm1');
    expect(q.eq).toHaveBeenCalledWith('sender_login_id', 'A');
    q.select.mockResolvedValue({ data: [], error: null });
    await expect(deleteChatMessage('m1', 'B')).rejects.toThrow();
  });
  it('HTTP and HTTPS become links while unsafe schemes remain plain text', () => {
    const parts = messageParts('見て https://example.com/a と http://example.org javascript:alert(1)');
    expect(parts.filter(p => p.href).map(p => p.href)).toEqual(['https://example.com/a', 'http://example.org']);
    expect(parts.map(p => p.text).join('')).toBe('見て https://example.com/a と http://example.org javascript:alert(1)');
  });
  it('unknown saved layouts default to automatic adjustment', () => {
    expect(parseLayoutMode('wide')).toBe('wide');
    expect(parseLayoutMode('other')).toBe('auto');
  });
});