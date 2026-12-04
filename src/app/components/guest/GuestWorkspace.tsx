import { useEffect, useState, type ReactNode } from 'react';
import { MessageSquare, RefreshCw, LogIn, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import GuestProvider, { useGuest } from './GuestProvider';
import GuestProfile from './GuestProfile';
import GuestLobby from './GuestLobby';
import GuestConversation from './GuestConversation';
function Workspace({ member }: { member: ReactNode }) {
 const { active,setActive,joined,ready,error,sync,profile } = useGuest();
 const [refresh,setRefresh] = useState(0); const [refreshing,setRefreshing] = useState(false);
 useEffect(() => { if(active!=='lobby' && active!=='member' && !joined.some(r => r.room.id===active)) setActive('lobby'); }, [active,joined,setActive]);
 const reload = async () => { if(!profile && error) { window.location.reload(); return; } setRefreshing(true); await sync(); setRefresh(n => n+1); setRefreshing(false); };
 return <div className="guest-workspace min-h-dvh bg-app text-foreground">
  <header className="sticky top-0 z-30 border-b border-border bg-surface">
   <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6"><span className="text-2xl font-bold text-guest-accent">convo</span><div className="flex items-center gap-2"><Button variant="outline" size="icon" aria-label="読み込み" title="読み込み" disabled={refreshing || !ready} onClick={() => { void reload(); }}><RefreshCw className={refreshing ? 'animate-spin':''} /></Button><Button variant={active==='member' ? 'default':'outline'} size="sm" onClick={() => setActive('member')}><LogIn />会員チャット</Button></div></div>
   <nav aria-label="チャットの切り替え" className="mx-auto flex max-w-6xl items-center gap-1 overflow-x-auto px-4 pb-2 sm:px-6"><Button variant={active==='lobby' ? 'default':'ghost'} size="sm" onClick={() => setActive('lobby')}><MessageSquare />ログインなし</Button>{joined.map(r => <Button key={r.room.id} variant={active===r.room.id ? 'default':'ghost'} size="sm" onClick={() => setActive(r.room.id)} className="max-w-48 shrink-0"><span className="truncate">{r.room.name}</span>{r.unread>0 && <span className="guest-unread">{r.unread>99 ? '99+':r.unread}</span>}</Button>)}{joined.length>0 && <Button variant="ghost" size="icon" title="部屋一覧へ" aria-label="部屋一覧へ" onClick={() => setActive('lobby')}><Plus /></Button>}</nav>
  </header>
  {error && <p role="alert" className="mx-auto max-w-6xl px-4 py-3 text-sm text-destructive">{error}</p>}
  <div hidden={active!=='lobby'} className="guest-lobby-grid mx-auto max-w-6xl gap-7 px-4 py-6 sm:px-6"><aside className="min-w-0"><GuestProfile onMember={() => setActive('member')} /></aside><main className="min-w-0"><GuestLobby refresh={refresh} /></main></div>
  {joined.map(r => <GuestConversation key={r.room.id} roomId={r.room.id} visible={active===r.room.id} />)}
  <div hidden={active!=='member'} className="guest-member">{member}</div>
 </div>;
}
export default function GuestWorkspace({ member }: { member: ReactNode }) { return <GuestProvider><Workspace member={member} /></GuestProvider>; }
