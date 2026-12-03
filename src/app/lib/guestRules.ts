import { z } from 'zod';
import { messageParts } from './messageRules';

export const GUEST_PAGE_SIZE = 10;
export const contentKinds = ['text', 'image', 'video', 'url'] as const;
export type ContentKind = typeof contentKinds[number];
export const contentLabels: Record<ContentKind, string> = { text: '文章', image: '画像', video: '動画', url: 'URL' };
export const guestRoomInput = z.object({
  name: z.string().trim().refine(s => Array.from(s).length >= 1 && Array.from(s).length <= 30, '部屋名は1〜30文字で入力してください'),
  description: z.string(), password: z.string(),
  capacity: z.number().int().min(1).nullable(),
  allowed: z.array(z.enum(contentKinds)).min(1, '送信できる種類を選んでください'),
});
export const guestMediaSchema = z.object({ path: z.string(), kind: z.enum(['image', 'video']), url: z.string().optional() });
export const guestProfileSchema = z.object({ id: z.string(), name: z.string(), age: z.number().nullable(), avatar: z.string().nullable(), header: z.string().nullable(), avatarUrl: z.string().nullable().optional(), headerUrl: z.string().nullable().optional() });
export const guestRoomSchema = z.object({ id: z.string(), name: z.string(), description: z.string(), locked: z.boolean(), capacity: z.number().nullable(), allowed: z.array(z.enum(contentKinds)), count: z.number(), createdAt: z.string(), participants: z.array(z.object({ id: z.string(), name: z.string(), avatar: z.string().nullable(), avatarUrl: z.string().nullable().optional() })) });
export const guestMessageSchema = z.object({ id: z.string(), sender: z.string(), name: z.string(), avatar: z.string().nullable(), avatarUrl: z.string().nullable().optional(), body: z.string(), media: z.array(guestMediaSchema), createdAt: z.string() });
export type GuestProfile = z.infer<typeof guestProfileSchema>;
export type GuestRoom = z.infer<typeof guestRoomSchema>;
export type GuestMessage = z.infer<typeof guestMessageSchema>;
export type GuestMedia = z.infer<typeof guestMediaSchema>;
export const guestResponseSchema = z.object({ error: z.string().optional(), bannedUntil: z.string().optional(), ok: z.boolean().optional(), rooms: z.array(guestRoomSchema).optional(), total: z.number().optional(), page: z.number().optional(), joined: z.array(z.object({ room: guestRoomSchema, messages: z.array(guestMessageSchema) })).optional(), messages: z.array(guestMessageSchema).optional(), profile: guestProfileSchema.optional(), room: guestRoomSchema.optional(), path: z.string().optional(), kind: z.enum(['image', 'video']).optional(), uploadToken: z.string().optional() });
export type GuestResponse = z.infer<typeof guestResponseSchema>;

export function validateGuestContent(body: string, media: { kind: 'image' | 'video' }[], allowed: ContentKind[]): string | null {
  if (!body.trim() && !media.length) return 'メッセージを入力してください';
  const parts = messageParts(body);
  if (parts.some(p => p.href) && !allowed.includes('url')) return 'この部屋ではURLを送信できません';
  if (parts.filter(p => !p.href).some(p => p.text.trim()) && !allowed.includes('text')) return 'この部屋では文章を送信できません';
  if (media.some(m => !allowed.includes(m.kind))) return 'この種類は送信できません';
  return null;
}

export function floodBanUntil(previous: { body: string; at: number }[], body: string, now: number): number | null {
  const recent = previous.filter(p => p.at >= now - 10_000 && p.at <= now);
  return recent.length >= 3 || (body !== '' && recent.filter(p => p.body === body).length >= 2) ? now + 600_000 : null;
}
