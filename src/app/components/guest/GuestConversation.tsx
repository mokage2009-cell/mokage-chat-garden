import { useEffect, useRef, useState, type FormEvent } from 'react';
import { LogOut, Paperclip, Send, X, UserRound } from 'lucide-react';
import { Button } from '@/components/ui/button';
import MessageText from '@/app/components/chat/MessageText';
import { contentLabels, validateGuestContent, type GuestMessage } from '@/app/lib/guestRules';
import { useGuest } from './GuestProvider';
function TextBody({ body }: { body: string }) { const [expanded,setExpanded] = useState(false); return <><div className="whitespace-pre-wrap text-sm leading-7 [overflow-wrap:anywhere]"><MessageText text={expanded ? body : body.slice(0,4000)} /></div>{body.length>4000 && <Button variant="link" size="sm" onClick={() => setExpanded(v => !v)}>{expanded ? '折りたたむ':'全文を表示'}</Button>}</>; }
function Message({ message, own }: { message: GuestMessage; own: boolean }) { return <article className={`flex items-start gap-3 ${own ? 'flex-row-reverse':''}`}>
 <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full bg-guest-avatar">{message.avatarUrl ? <img src={message.avatarUrl} alt="" className="h-full w-full object-cover" />:<UserRound className="h-5 w-5 text-guest-accent" />}</div>
 <div className={`min-w-0 max-w-[85%] ${own ? 'text-right':''}`}><div className="mb-1 flex flex-wrap items-center gap-x-2 text-xs text-sub"><span className="break-all font-medium text-foreground">{message.name}</span><time>{new Date(message.createdAt).toLocaleTimeString('ja-JP',{ hour:'2-digit', minute:'2-digit' })}</time></div><div className={`rounded-lg border border-border px-4 py-3 text-left ${own ? 'bg-chat-own':'bg-surface'}`}><TextBody body={message.body} />{message.media.map(a => <div key={a.path} className="mt-2">{a.url ? a.kind==='image' ? <a href={a.url} target="_blank" rel="noopener noreferrer"><img src={a.url} alt="送信された画像" loading="lazy" className="max-h-80 max-w-full rounded-md object-contain" /></a>:<video src={a.url} controls preload="metadata" className="max-h-80 max-w-full rounded-md" />:<span className="text-xs text-sub">メディアを読み込めませんでした</span>}</div>)}</div></div>
 </article>; }
export default function GuestConversation({ roomId, visible }: { roomId: string; visible: boolean }) {
 const { joined, profile, send, leave, upload, older, busy, connection } = useGuest();
 const entry = joined.find(r => r.room.id===roomId);
 const [body,setBody] = useState(''); const [files,setFiles] = useState<File[]>([]); const [error,setError] = useState(''); const [uploading,setUploading] = useState(false); const [historyBusy,setHistoryBusy] = useState(false);
 const fileInput = useRef<HTMLInputElement>(null); const scroll = useRef<HTMLDivElement>(null); const nearEnd = useRef(true);
 const lastId = entry?.messages.at(-1)?.id;
 useEffect(() => { if(visible && nearEnd.current) scroll.current?.scrollTo({ top: scroll.current.scrollHeight }); }, [lastId,visible]);
 if(!entry) return null;
 const submit = async (e: FormEvent) => {
  e.preventDefault(); setError('');
  const mediaKinds = files.map(f => ({ kind: f.type.startsWith('image/') ? 'image' as const:'video' as const }));
  const invalid = validateGuestContent(body,mediaKinds,entry.room.allowed); if(invalid) { setError(invalid); return; }
  if(files.length>50) { setError('画像・動画は1回50件までです'); return; }
  setUploading(true);
  try { const media = []; for(const file of files) media.push(await upload(file,roomId)); await send(roomId,body,media); setBody(''); setFiles([]); nearEnd.current=true; }
  catch(e) { setError(e instanceof Error ? e.message:'送信できませんでした'); } finally { setUploading(false); }
 };
 const accepts = [...(entry.room.allowed.includes('image') ? ['image/jpeg','image/png','image/webp','image/gif']:[]), ...(entry.room.allowed.includes('video') ? ['video/mp4','video/webm','video/quicktime']:[])].join(',');
 return <section hidden={!visible} className="guest-conversation mx-auto w-full max-w-3xl border-x border-border bg-app">
  <header className="flex items-center justify-between gap-3 border-b border-border bg-surface p-4"><div className="min-w-0"><h1 className="break-words font-bold">{entry.room.name}</h1><p className="mt-1 text-xs text-sub">{entry.room.count} / {entry.room.capacity ?? '無制限'}　{entry.room.allowed.map(k => contentLabels[k]).join('・')}</p></div><Button variant="outline" size="sm" onClick={() => { void leave(roomId).catch(e => setError(e instanceof Error ? e.message:'退出できませんでした')); }}><LogOut />退出</Button></header>
  <div ref={scroll} onScroll={() => { const el=scroll.current; if(el) nearEnd.current=el.scrollHeight-el.scrollTop-el.clientHeight<100; }} className="guest-message-scroll space-y-6 overflow-y-auto p-4 sm:p-6">
   {entry.hasOlder && <div className="text-center"><Button variant="outline" size="sm" disabled={historyBusy} onClick={() => { setHistoryBusy(true); void older(roomId).catch(e => setError(e instanceof Error ? e.message:'読み込めませんでした')).finally(() => setHistoryBusy(false)); }}>以前のメッセージ</Button></div>}
   {entry.messages.length===0 && <p className="py-16 text-center text-sm text-sub">まだメッセージはありません</p>}
   {entry.messages.map(m => <Message key={m.id} message={m} own={m.sender===profile?.id} />)}
  </div>
  <form onSubmit={submit} className="border-t border-border bg-surface p-3">
   {connection && <p role="status" className="mb-2 text-xs text-sub">{connection}</p>}{error && <p role="alert" className="mb-2 text-sm text-destructive">{error}</p>}
   {files.length>0 && <div className="mb-3 flex max-h-28 flex-wrap gap-2 overflow-y-auto">{files.map((f,i) => <span key={`${f.name}-${i}`} className="flex max-w-full items-center gap-1 rounded-md border border-border px-2 text-xs"><span className="max-w-40 truncate">{f.name}</span><Button variant="ghost" size="icon" aria-label={`${f.name}を外す`} onClick={() => setFiles(old => old.filter((_,n) => n!==i))}><X /></Button></span>)}</div>}
   <div className="flex items-end gap-2">{accepts && <Button type="button" variant="outline" size="icon" aria-label="画像・動画を添付" title="画像・動画を添付" disabled={uploading || busy} onClick={() => fileInput.current?.click()}><Paperclip /></Button>}
    {(entry.room.allowed.includes('text') || entry.room.allowed.includes('url')) && <textarea aria-label="メッセージ" rows={2} value={body} onChange={e => setBody(e.target.value)} placeholder={entry.room.allowed.includes('text') ? 'メッセージ':'URL'} className="guest-input max-h-44 min-h-16 flex-1 resize-y" />}
    <Button type="submit" aria-label="送信" title="送信" size="icon" disabled={uploading || busy || (!body.trim() && !files.length)} className="ml-auto shrink-0"><Send /></Button>
   </div>{uploading && <p role="status" className="mt-2 text-xs text-sub">送信中</p>}
   <input ref={fileInput} aria-label="添付ファイル" type="file" multiple hidden accept={accepts} onChange={e => { const next=Array.from(e.target.files ?? []); if(files.length+next.length>50) setError('画像・動画は1回50件までです'); else setFiles(old => [...old,...next]); e.target.value=''; }} />
  </form>
 </section>;
}
