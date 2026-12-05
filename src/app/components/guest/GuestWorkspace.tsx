import { useEffect, useState, type ReactNode } from 'react';
import { MessageSquare, RefreshCw, LogIn } from 'lucide-react';
import GuestSwitch from './GuestSwitch';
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
  <header hidden={active==='member'} className="sticky top-0 z-30 border-b border-border bg-surface">
   <div className="workspace-toolbar mx-auto flex max-w-6xl items-center gap-2 px-4 py-1.5 sm:px-6"><span className="shrink-0 text-lg font-bold text-accent">convo</span>
   <nav aria-label="チャットの切り替え" className="flex min-w-0 flex-1 items-center gap-1 overflow-x-auto"><Button variant={active==='lobby' ? 'secondary':'ghost'} size="icon" title="部屋一覧" aria-label="部屋一覧" onClick={() => setActive('lobby')}><MessageSquare /></Button>{joined.map(r => <Button key={r.room.id} variant={active===r.room.id ? 'default':'ghost'} size="sm" onClick={() => setActive(r.room.id)} className="max-w-40 shrink-0"><span className="truncate">{r.room.name}</span>{r.unread>0 && <span className="guest-unread">{r.unread}</span>}</Button>)}</nav>
   <Button variant="ghost" size="icon" aria-label="読み込み" title="読み込み" disabled={refreshing || !ready} onClick={() => { void reload(); }}><RefreshCw className={refreshing ? 'animate-spin':''} /></Button><Button variant="outline" size="sm" className="shrink-0" onClick={() => setActive('member')}><LogIn />会員</Button></div>
  </header>
  {error && <p role="alert" className="mx-auto max-w-6xl px-4 py-3 text-sm text-destructive">{error}</p>}
  <div hidden={active!=='lobby'} className="guest-lobby-grid mx-auto max-w-6xl gap-7 px-4 py-6 sm:px-6"><aside className="min-w-0"><GuestProfile onMember={() => setActive('member')} /></aside><main className="min-w-0"><GuestLobby refresh={refresh} /></main></div>
  {joined.map(r => <GuestConversation key={r.room.id} roomId={r.room.id} visible={active===r.room.id} />)}
  <div hidden={active!=='member'} className="guest-member">{member}<div className="member-fallback-switch"><GuestSwitch /></div></div>
 </div>;
}
export default function GuestWorkspace({ member }: { member: ReactNode }) { return <GuestProvider><Workspace member={member} /></GuestProvider>; }
