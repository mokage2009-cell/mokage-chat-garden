import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Camera, ImagePlus, UserRound, Check, LogIn } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useGuest } from './GuestProvider';
export default function GuestProfile({ onMember }: { onMember: () => void }) {
 const { profile, saveProfile, upload } = useGuest();
 const [name,setName] = useState(''); const [age,setAge] = useState(''); const [saving,setSaving] = useState(false); const [notice,setNotice] = useState('');
 const avatarFile = useRef<HTMLInputElement>(null); const headerFile = useRef<HTMLInputElement>(null);
 useEffect(() => { if (profile) { setName(profile.name); setAge(profile.age === null ? '' : String(profile.age)); } }, [profile]);
 const save = async (event: FormEvent) => { event.preventDefault(); setSaving(true); setNotice(''); try { await saveProfile({ name, age: age === '' ? null : Number(age), avatar: profile?.avatar ?? null, header: profile?.header ?? null }); setNotice('保存しました'); } catch(e) { setNotice(e instanceof Error ? e.message : '保存できませんでした'); } finally { setSaving(false); } };
 const pick = async (file: File | undefined, kind: 'avatar' | 'header') => {
  if (!file) return; if (!name.trim()) { setNotice('先に名前を入力してください'); return; } setSaving(true); setNotice('');
  try { const media = await upload(file); await saveProfile({ name, age: age === '' ? null : Number(age), avatar: kind === 'avatar' ? media.path : profile?.avatar ?? null, header: kind === 'header' ? media.path : profile?.header ?? null }); setNotice('保存しました'); }
  catch(e) { setNotice(e instanceof Error ? e.message : '画像を保存できませんでした'); } finally { setSaving(false); }
 };
 return <section className="guest-profile overflow-hidden rounded-lg border border-border bg-surface">
  <div className="guest-cover relative h-28 overflow-hidden bg-guest-cover">
   {profile?.headerUrl && <img src={profile.headerUrl} alt="ヘッダー" className="h-full w-full object-cover" />}
   <span className="absolute left-5 top-4 text-xs font-medium text-sub">MY PROFILE</span>
   <Button variant="outline" size="icon" title="ヘッダーを変更" aria-label="ヘッダーを変更" disabled={saving} onClick={() => headerFile.current?.click()} className="absolute bottom-3 right-3 bg-surface"><ImagePlus /></Button>
  </div>
  <form onSubmit={save} className="relative px-5 pb-5 pt-4">
   <div className="mb-3 flex items-center justify-between gap-3">
    <Button type="button" variant="outline" aria-label="アイコンを変更" title="アイコンを変更" disabled={saving} onClick={() => avatarFile.current?.click()} className="relative -mt-11 h-20 w-20 shrink-0 overflow-hidden rounded-full border-4 border-surface bg-guest-avatar p-0">
     {profile?.avatarUrl ? <img src={profile.avatarUrl} alt="自分のアイコン" className="h-full w-full object-cover" /> : <UserRound className="!h-8 !w-8 text-guest-accent" />}<Camera className="absolute bottom-1 right-1 !h-4 !w-4 text-sub" />
    </Button><Button type="button" variant="outline" size="sm" onClick={onMember}><LogIn />会員画面へ</Button>
   </div>
   <div className="grid grid-cols-[minmax(0,1fr)_80px] gap-3">
    <label className="space-y-1.5 text-xs font-medium">名前 <span className="text-guest-accent">必須</span><input required aria-label="ゲストの名前" value={name} onChange={e => setName(e.target.value)} placeholder="名前" className="guest-input" /></label>
    <label className="space-y-1.5 text-xs font-medium">年齢 <span className="text-sub">任意</span><input aria-label="ゲストの年齢" value={age} onChange={e => setAge(e.target.value)} type="number" min="0" max="150" placeholder="未設定" className="guest-input" /></label>
   </div>
   <div className="mt-4 flex min-h-8 items-center justify-between gap-2"><p role="status" className="text-xs text-sub">{notice}</p><Button type="submit" size="sm" disabled={saving || !profile}><Check />{saving ? '保存中' : '保存'}</Button></div>
  </form>
  <input ref={avatarFile} aria-label="アイコン画像" type="file" accept="image/jpeg,image/png,image/gif,image/webp" hidden onChange={e => { void pick(e.target.files?.[0], 'avatar'); e.target.value=''; }} />
  <input ref={headerFile} aria-label="ヘッダー画像" type="file" accept="image/jpeg,image/png,image/gif,image/webp" hidden onChange={e => { void pick(e.target.files?.[0], 'header'); e.target.value=''; }} />
 </section>;
}
