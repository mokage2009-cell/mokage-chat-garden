import { useEffect, useState, type FormEvent } from 'react';
import { LockKeyhole, UsersRound, Plus, Search, ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import Modal from '@/app/components/ui/Modal';
import { compactPages } from '@/app/lib/friendshipRules';
import { GUEST_PAGE_SIZE, contentKinds, contentLabels, type GuestRoom } from '@/app/lib/guestRules';
import { useGuest } from './GuestProvider';
import CreateGuestRoom from './CreateGuestRoom';

export default function GuestLobby({ refresh }: { refresh: number }) {
 const { ready, profile, request, enter, joined, setActive } = useGuest();
 const [rooms,setRooms] = useState<GuestRoom[]>([]); const [total,setTotal] = useState(0); const [page,setPage] = useState(1);
 const [search,setSearch] = useState(''); const [query,setQuery] = useState('');
 const [filters,setFilters] = useState({ online: false, unlocked: false, image: false, video: false, url: false });
 const [loading,setLoading] = useState(true); const [error,setError] = useState(''); const [create,setCreate] = useState(false);
 const [details,setDetails] = useState<GuestRoom | null>(null); const [joining,setJoining] = useState<GuestRoom | null>(null);
 const [password,setPassword] = useState(''); const [joinBusy,setJoinBusy] = useState(false); const [joinError,setJoinError] = useState('');
 const [revision,setRevision] = useState(0);
 useEffect(() => { const timer = window.setTimeout(() => { setQuery(search); setPage(1); }, 300); return () => clearTimeout(timer); }, [search]);
 useEffect(() => {
  if (!ready || !profile) return;
  let live = true; setLoading(true); setError('');
  request('list', { page, search: query, ...filters }).then(result => { if(live) { setRooms(result.rooms ?? []); setTotal(result.total ?? 0); if(result.page && result.page !== page) setPage(result.page); } }).catch(e => { if(live) setError(e instanceof Error ? e.message : '一覧を読み込めませんでした'); }).finally(() => { if(live) setLoading(false); });
  return () => { live=false; };
 }, [ready, profile, request, page, query, filters, refresh, revision]);
 const joinRoom = async (room: GuestRoom, pass = '') => { setJoinBusy(true); setJoinError(''); try { await enter(room, pass); setJoining(null); setDetails(null); } catch(e) { const message = e instanceof Error ? e.message : '参加できませんでした'; setJoinError(message); if(!joining) setError(message); } finally { setJoinBusy(false); } };
 const participate = (room: GuestRoom) => {
  if(joined.some(r => r.room.id === room.id)) { setActive(room.id); return; }
  if(room.locked) { setJoining(room); setPassword(''); setJoinError(''); } else void joinRoom(room);
 };
 const pages = Math.max(1, Math.ceil(total/GUEST_PAGE_SIZE));
 return <section className="min-w-0">
  <div className="mb-5 flex items-center justify-between gap-3"><h1 className="text-xl font-bold">チャットルーム</h1><Button onClick={() => setCreate(true)} disabled={!profile?.name}><Plus />部屋を作成</Button></div>
  <div className="mb-5 border-y border-border py-4">
   <label className="relative block"><Search className="absolute left-3 top-3 h-4 w-4 text-sub" /><span className="sr-only">部屋を検索</span><input aria-label="部屋を検索" value={search} onChange={e => setSearch(e.target.value)} placeholder="部屋名を検索" className="guest-input !pl-10" /></label>
   <fieldset className="mt-3 flex flex-wrap gap-x-5 gap-y-3 text-xs"><legend className="sr-only">検索条件</legend>{(['online','unlocked','image','video','url'] as const).map(key => <label key={key} className="flex items-center gap-2"><input type="checkbox" checked={filters[key]} onChange={e => { setFilters(old => ({ ...old, [key]: e.target.checked })); setPage(1); }} />{{ online:'オンライン部屋', unlocked:'鍵なし部屋', image:'画像可', video:'動画可', url:'URL可' }[key]}</label>)}</fieldset>
  </div>
  <div className="mb-3 flex items-center justify-between text-xs text-sub"><span>{total} 部屋</span><span>新しい順</span></div>
  {error && <p role="alert" className="mb-4 text-sm text-destructive">{error}</p>}
  {loading ? <div role="status" className="py-12 text-center text-sm text-sub">読み込み中</div> : rooms.length === 0 ? <div className="border-y border-border py-14 text-center text-sm text-sub">{query || Object.values(filters).some(Boolean) ? '条件に合う部屋はありません' : 'まだ部屋がありません'}</div> : <div className="space-y-3">{rooms.map(room => <article key={room.id} className="guest-room relative rounded-lg border border-border bg-surface p-4 transition-colors hover:border-guest-accent">
   <Button variant="ghost" aria-label={`${room.name}の詳細`} onClick={() => setDetails(room)} className="absolute inset-0 z-0 !h-full !w-full !rounded-lg !p-0 hover:!bg-transparent" />
   <div className="pointer-events-none relative flex items-start justify-between gap-4"><div className="min-w-0"><h2 className="flex items-start gap-2 text-base font-bold [overflow-wrap:anywhere]">{room.locked && <LockKeyhole className="mt-1 h-4 w-4 shrink-0 text-sub" />}{room.name}</h2>
    <p className="mt-2 flex items-center gap-1.5 text-xs text-sub"><UsersRound className="h-3.5 w-3.5" />{room.count} / {room.capacity ?? '無制限'}</p>
   </div><Button className="pointer-events-auto relative z-10 shrink-0" size="sm" disabled={joinBusy || !profile?.name} onClick={() => participate(room)}>{joined.some(r => r.room.id===room.id) ? '開く' : '参加'}</Button></div>
   <div className="pointer-events-none relative mt-4 flex min-h-5 flex-wrap items-center gap-x-3 gap-y-2 text-xs">{room.participants.map(p => <span key={p.id} className="flex max-w-full items-center gap-1.5 text-foreground">{p.avatarUrl && <img src={p.avatarUrl} alt="" className="h-5 w-5 rounded-full object-cover" />}<span className="[overflow-wrap:anywhere]">{p.name}</span></span>)}{room.count>5 && <span className="text-sub">ほか{room.count-5}人</span>}{room.count===0 && <span className="text-sub">参加者なし</span>}</div>
   <p className="pointer-events-none relative mt-3 border-t border-border pt-2 text-xs text-sub">{room.allowed.map(k => contentLabels[k]).join('・')}</p>
  </article>)}</div>}
  {pages>1 && <nav aria-label="部屋一覧のページ" className="mt-6 flex flex-wrap items-center justify-center gap-1"><Button variant="outline" size="icon" aria-label="前のページ" disabled={page===1} onClick={() => setPage(p => p-1)}><ChevronLeft /></Button>{compactPages(page,pages).map((p,index) => p==='...' ? <span key={`gap-${index}`} className="px-2 text-sub">...</span> : <Button key={p} variant={page===p ? 'default':'outline'} size="icon" aria-label={`${p}ページ目`} aria-current={page===p ? 'page':undefined} onClick={() => setPage(p)}>{p}</Button>)}<Button variant="outline" size="icon" aria-label="次のページ" disabled={page===pages} onClick={() => setPage(p => p+1)}><ChevronRight /></Button></nav>}
  {create && <CreateGuestRoom onClose={() => { setCreate(false); setPage(1); setRevision(n => n+1); }} />}
  {details && <Modal label="部屋の詳細" onClose={() => setDetails(null)}><div className="space-y-5 p-6 pt-9"><h2 className="break-words text-xl font-bold">{details.name}</h2><p className="whitespace-pre-wrap text-sm [overflow-wrap:anywhere]">{details.description || '詳細文は未設定です'}</p><dl className="space-y-3 text-sm"><div className="flex justify-between"><dt className="text-sub">参加人数</dt><dd>{details.count} / {details.capacity ?? '無制限'}</dd></div><div className="flex justify-between"><dt className="text-sub">参加パスワード</dt><dd>{details.locked ? 'あり':'なし'}</dd></div><div><dt className="mb-2 text-sub">送信できる内容</dt><dd>{contentKinds.filter(k => details.allowed.includes(k)).map(k => contentLabels[k]).join('・')}</dd></div></dl>{error && <p role="alert" className="text-sm text-destructive">{error}</p>}<Button className="w-full" disabled={joinBusy || !profile?.name} onClick={() => participate(details)}>参加</Button></div></Modal>}
  {joining && <Modal label="参加パスワード" onClose={() => setJoining(null)}><form className="space-y-5 p-6 pt-9" onSubmit={(e: FormEvent) => { e.preventDefault(); void joinRoom(joining,password); }}><h2 className="break-words text-lg font-bold">{joining.name}</h2><label className="block space-y-2 text-sm">参加パスワード<input aria-label="参加パスワードを入力" autoFocus type="password" value={password} onChange={e => setPassword(e.target.value)} className="guest-input" /></label>{joinError && <p role="alert" className="text-sm text-destructive">{joinError}</p>}<Button type="submit" disabled={joinBusy} className="w-full">参加</Button></form></Modal>}
 </section>;
}
