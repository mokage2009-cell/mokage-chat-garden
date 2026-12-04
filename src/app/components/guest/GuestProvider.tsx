import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { useServerFn } from '@tanstack/react-start';
import { guestAction, type GuestAction } from '@/app/lib/guest.functions';
import { supabase } from '@/integrations/supabase/client';
import type { Json } from '@/integrations/supabase/types';
import type { GuestMedia, GuestMessage, GuestProfile, GuestResponse, GuestRoom } from '@/app/lib/guestRules';
type RoomState = { room: GuestRoom; messages: GuestMessage[]; unread: number; hasOlder: boolean };
type GuestContextValue = {
 profile: GuestProfile | null; joined: RoomState[]; active: string; setActive: (id: string) => void;
 ready: boolean; error: string; busy: boolean; connection: string;
 request: (action: GuestAction, payload?: Json) => Promise<GuestResponse>;
 saveProfile: (payload: Json) => Promise<void>; enter: (room: GuestRoom, password?: string) => Promise<void>;
 leave: (id: string) => Promise<void>; send: (id: string, body: string, media: GuestMedia[]) => Promise<void>;
 sync: () => Promise<void>; older: (id: string) => Promise<void>;
 upload: (file: File, roomId?: string) => Promise<GuestMedia>;
};
const GuestContext = createContext<GuestContextValue | null>(null);
export function useGuest() { const ctx = useContext(GuestContext); if (!ctx) throw new Error('Guest provider missing'); return ctx; }
const mergeMessages = (previous: GuestMessage[], incoming: GuestMessage[]) => [...new Map([...previous, ...incoming].map(m => [m.id, m])).values()].sort((a,b) => Number(a.id)-Number(b.id));
export default function GuestProvider({ children }: { children: ReactNode }) {
 const call = useServerFn(guestAction);
 const token = useRef('');
 const [profile, setProfile] = useState<GuestProfile | null>(null);
 const [joined, setJoined] = useState<RoomState[]>([]); const joinedRef = useRef<RoomState[]>([]);
 const [active, setActiveState] = useState('lobby'); const activeRef = useRef('lobby');
 const [ready, setReady] = useState(false); const [error, setError] = useState('');
 const [busy, setBusy] = useState(false); const [connection, setConnection] = useState(''); const syncing = useRef(false);
 const mutate = useCallback((update: (rooms: RoomState[]) => RoomState[]) => {
  setJoined(old => { const next = update(old); joinedRef.current = next; return next; });
 }, []);
 const setActive = useCallback((id: string) => { activeRef.current = id; setActiveState(id); mutate(rooms => rooms.map(r => r.room.id === id ? { ...r, unread: 0 } : r)); }, [mutate]);
 const request = useCallback(async (action: GuestAction, payload: Json = {}): Promise<GuestResponse> => {
  if (!token.current) throw new Error('接続を準備しています');
  const response = await call({ data: { token: token.current, action, payload } });
  if (response.error) {
   if (response.bannedUntil) setError(response.error);
   throw new Error(response.error);
  }
  return response;
 }, [call]);
 const sync = useCallback(async () => {
  if (syncing.current || !token.current) return;
  syncing.current = true;
  try {
   const cursors: Record<string,string> = {}; joinedRef.current.forEach(r => { cursors[r.room.id] = r.messages.at(-1)?.id ?? '0'; });
   const result = await request('sync', { cursors }); const incoming = result.joined ?? [];
   mutate(old => incoming.map(j => {
    const prior = old.find(r => r.room.id === j.room.id);
    const newCount = j.messages.filter(m => m.sender !== profile?.id && !prior?.messages.some(p => p.id === m.id)).length;
    return { room: j.room, messages: mergeMessages(prior?.messages ?? [], j.messages), hasOlder: prior?.hasOlder ?? j.messages.length >= 50, unread: activeRef.current === j.room.id ? 0 : (prior?.unread ?? 0) + newCount };
   })); setConnection('');
  } catch { setConnection('接続を確認中'); } finally { syncing.current = false; }
 }, [request, mutate, profile?.id]);
 useEffect(() => {
  let live = true;
  const init = async () => {
   try {
    let stored = localStorage.getItem('convo.guest.session');
    if (!stored || !/^[a-f0-9]{64}$/.test(stored)) { stored = Array.from(crypto.getRandomValues(new Uint8Array(32)), b => b.toString(16).padStart(2,'0')).join(''); localStorage.setItem('convo.guest.session', stored); }
    token.current = stored; const result = await request('init');
    if (live) { setProfile(result.profile ?? null); setReady(true); }
   } catch { if (live) { setError('チャットに接続できませんでした。読み込みボタンで再度お試しください'); setReady(true); } }
  }; void init(); return () => { live = false; };
 }, [request]);
 useEffect(() => {
  if (!profile?.name) return;
  void sync(); const interval = window.setInterval(() => { if (joinedRef.current.length > 0) void sync(); }, 3000);
  const onVisible = () => { if (document.visibilityState === 'visible') void sync(); }; document.addEventListener('visibilitychange', onVisible);
  return () => { clearInterval(interval); document.removeEventListener('visibilitychange', onVisible); };
 }, [profile?.name, sync]);
 const saveProfile = async (payload: Json) => { await request('profile', payload); const result = await request('init'); setProfile(result.profile ?? null); setError(''); };
 const enter = async (room: GuestRoom, password = '') => {
  const result = await request('join', { roomId: room.id, password }); if (!result.room) return;
  const history = await request('history', { roomId: room.id });
  mutate(rooms => [...rooms.filter(r => r.room.id !== room.id), { room: result.room ?? room, messages: history.messages ?? [], unread: 0, hasOlder: (history.messages?.length ?? 0) >= 50 }]); setActive(room.id);
 };
 const leave = async (id: string) => { await request('leave', { roomId: id }); mutate(rooms => rooms.filter(r => r.room.id !== id)); if (activeRef.current === id) setActive('lobby'); };
 const send = async (id: string, body: string, media: GuestMedia[]) => {
  setBusy(true); try { await request('send', { roomId: id, body, media: media.map(a => ({ path: a.path, kind: a.kind })) }); await sync(); }
  catch(e) { await sync(); throw e; } finally { setBusy(false); }
 };
 const older = async (id: string) => { const room = joinedRef.current.find(r => r.room.id === id); const before = room?.messages[0]?.id; if (!before) return;
  const result = await request('history', { roomId: id, before }); mutate(rooms => rooms.map(r => r.room.id === id ? { ...r, messages: mergeMessages(result.messages ?? [], r.messages), hasOlder: (result.messages?.length ?? 0) >= 50 } : r));
 };
 const upload = async (file: File, roomId?: string): Promise<GuestMedia> => {
  const result = await request('upload', { ...(roomId ? { roomId } : {}), mime: file.type, size: file.size });
  if (!result.path || !result.uploadToken || !result.kind) throw new Error('ファイルを送信できませんでした');
  const { error: uploadError } = await supabase.storage.from('guest-chat').uploadToSignedUrl(result.path, result.uploadToken, file, { contentType: file.type });
  if (uploadError) throw new Error('ファイルを送信できませんでした'); return { path: result.path, kind: result.kind };
 };
 return <GuestContext value={{ profile, joined, active, setActive, ready, error, busy, connection, request, saveProfile, enter, leave, send, sync, older, upload }}>{children}</GuestContext>;
}
