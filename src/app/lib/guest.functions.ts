import { createServerFn } from '@tanstack/react-start';
import { createClient } from '@supabase/supabase-js';
import { z } from 'zod';
import type { Database, Json } from '@/integrations/supabase/types';
import { guestResponseSchema, guestProfileSchema, guestRoomSchema, guestRoomInput, type GuestResponse } from './guestRules';

export const guestActions = ['init', 'profile', 'list', 'create', 'join', 'leave', 'sync', 'history', 'send', 'upload'] as const;
export type GuestAction = typeof guestActions[number];
export type GuestRequest = { token: string; action: GuestAction; payload: Json };

export const guestAction = createServerFn({ method: 'POST' })
  .inputValidator((input: GuestRequest) => {
    z.object({ token: z.string().regex(/^[a-f0-9]{64}$/), action: z.enum(guestActions) }).parse(input);
    if (input.action === 'create') guestRoomInput.parse(input.payload);
    return input;
  })
  .handler(async ({ data }): Promise<GuestResponse> => {
    const url = process.env['SUPABASE_URL'];
    const key = process.env['SUPABASE_PUBLISHABLE_KEY'];
    if (!url || !key) return { error: 'チャットの接続設定を確認してください' };
    const client = createClient<Database>(url, key, { auth: { persistSession: false, autoRefreshToken: false }, global: { fetch: (input, init) => {
      const headers = new Headers(init?.headers);
      if (key.startsWith('sb_') && headers.get('Authorization') === `Bearer ${key}`) headers.delete('Authorization');
      headers.set('apikey', key);
      return fetch(input, { ...init, headers });
    } } });
    const { data: raw, error } = await client.rpc('guest_chat', { p_token: data.token, p_action: data.action, p_payload: data.payload });
    if (error) { console.error('Guest operation failed', error.code); return { error: '操作できませんでした。もう一度お試しください' }; }
    let response: GuestResponse;
    if (data.action === 'init' && raw && typeof raw === 'object' && 'id' in raw) response = { profile: guestProfileSchema.parse(raw) };
    else if ((data.action === 'join' || data.action === 'create') && raw && typeof raw === 'object' && 'id' in raw) response = { room: guestRoomSchema.parse(raw) };
    else response = guestResponseSchema.parse(raw);
    if (response.error) return response;
    // The database has verified the guest token and room membership. Only sign
    // paths it authorized; never accept an arbitrary caller-supplied read path.
    const paths = new Set<string>();
    const collectRoom = (room: z.infer<typeof guestRoomSchema>) => room.participants.forEach(p => { if (p.avatar) paths.add(p.avatar); });
    if (response.profile?.avatar) paths.add(response.profile.avatar);
    if (response.profile?.header) paths.add(response.profile.header);
    response.rooms?.forEach(collectRoom);
    if (response.room) collectRoom(response.room);
    const messages = [...(response.messages ?? []), ...(response.joined?.flatMap(j => j.messages) ?? [])];
    response.joined?.forEach(j => collectRoom(j.room));
    messages.forEach(m => { if (m.avatar) paths.add(m.avatar); m.media.forEach(a => paths.add(a.path)); });
    if (!paths.size && data.action !== 'upload') return response;
    const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
    if (data.action === 'upload' && response.path) {
      const { data: signed, error: uploadError } = await supabaseAdmin.storage.from('guest-chat').createSignedUploadUrl(response.path, { upsert: false });
      if (uploadError || !signed) return { error: 'ファイルの送信を準備できませんでした' };
      response.uploadToken = signed.token;
    }
    if (paths.size) {
      const { data: signed } = await supabaseAdmin.storage.from('guest-chat').createSignedUrls([...paths], 3600);
      const urls = new Map(signed?.flatMap(s => s.path && s.signedUrl ? [[s.path, s.signedUrl] as const] : []) ?? []);
      const roomUrls = (room: z.infer<typeof guestRoomSchema>) => room.participants.forEach(p => { p.avatarUrl = p.avatar ? urls.get(p.avatar) ?? null : null; });
      if (response.profile) { response.profile.avatarUrl = response.profile.avatar ? urls.get(response.profile.avatar) ?? null : null; response.profile.headerUrl = response.profile.header ? urls.get(response.profile.header) ?? null : null; }
      response.rooms?.forEach(roomUrls);
      if (response.room) roomUrls(response.room);
      response.joined?.forEach(j => roomUrls(j.room));
      messages.forEach(m => { m.avatarUrl = m.avatar ? urls.get(m.avatar) ?? null : null; m.media.forEach(a => { const link = urls.get(a.path); if (link) a.url = link; }); });
    }
    return response;
  });
