import { useState, type FormEvent } from 'react';
import Modal from '@/app/components/ui/Modal';
import { Button } from '@/components/ui/button';
import { contentKinds, contentLabels, guestRoomInput, type ContentKind } from '@/app/lib/guestRules';
import { useGuest } from './GuestProvider';
export default function CreateGuestRoom({ onClose }: { onClose: () => void }) {
 const { request, enter } = useGuest();
 const [name,setName] = useState(''); const [description,setDescription] = useState(''); const [password,setPassword] = useState('');
 const [capacity,setCapacity] = useState(''); const [allowed,setAllowed] = useState<ContentKind[]>([...contentKinds]); const [error,setError] = useState(''); const [busy,setBusy] = useState(false);
 const submit = async (e: FormEvent) => {
  e.preventDefault(); setError(''); const payload = { name, description, password, capacity: capacity === '' ? null : Number(capacity), allowed };
  const parsed = guestRoomInput.safeParse(payload); if (!parsed.success) { setError(parsed.error.issues[0]?.message ?? '入力を確認してください'); return; }
  setBusy(true); try { const result = await request('create', parsed.data); if (result.room) { await enter(result.room); onClose(); } }
  catch(e) { setError(e instanceof Error ? e.message : '作成できませんでした'); } finally { setBusy(false); }
 };
 return <Modal label="部屋を作成" onClose={onClose}><form onSubmit={submit} className="space-y-5 p-6 pt-8">
  <h2 className="text-xl font-bold">部屋を作成</h2>
  <label className="block space-y-2 text-sm">部屋名 <span className="text-sub">1〜30字</span><input aria-label="部屋名" required value={name} onChange={e => setName(e.target.value)} className="guest-input" /><span className="block text-right text-xs text-sub">{Array.from(name).length} / 30</span></label>
  <label className="block space-y-2 text-sm">詳細文 <span className="text-sub">任意</span><textarea aria-label="詳細文" value={description} onChange={e => setDescription(e.target.value)} rows={3} className="guest-input resize-y" /></label>
  <label className="block space-y-2 text-sm">参加パスワード <span className="text-sub">任意</span><input aria-label="参加パスワード" type="password" autoComplete="new-password" value={password} onChange={e => setPassword(e.target.value)} className="guest-input" /></label>
  <label className="block space-y-2 text-sm">参加上限人数<input aria-label="参加上限人数" type="number" min="1" step="1" value={capacity} onChange={e => setCapacity(e.target.value)} placeholder="無制限" className="guest-input" /></label>
  <fieldset><legend className="mb-3 text-sm">送信できる内容</legend><div className="flex flex-wrap gap-4">{contentKinds.map(kind => <label key={kind} className="flex items-center gap-2 text-sm"><input type="checkbox" checked={allowed.includes(kind)} onChange={e => setAllowed(old => e.target.checked ? [...old,kind] : old.filter(k => k!==kind))} />{contentLabels[kind]}</label>)}</div></fieldset>
  {error && <p role="alert" className="text-sm text-destructive">{error}</p>}<Button type="submit" disabled={busy} className="w-full">{busy ? '作成中' : '作成して参加'}</Button>
 </form></Modal>;
}
