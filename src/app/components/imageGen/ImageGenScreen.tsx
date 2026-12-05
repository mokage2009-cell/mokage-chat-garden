import { useEffect, useState, type FormEvent } from 'react';
import { useServerFn } from '@tanstack/react-start';
import { ArrowLeft, Download, Loader2, ShieldAlert, Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { generateImage, imageQuota } from '@/app/lib/imageGen.functions';

export const DAILY_IMAGE_LIMIT = 3;
function isMostlyBlack(dataUrl: string): Promise<boolean> {
  return new Promise(resolve => {
    const image = new Image();
    image.onload = () => {
      const canvas = document.createElement('canvas'); canvas.width = 32; canvas.height = 32;
      const ctx = canvas.getContext('2d');
      if (!ctx) { resolve(false); return; }
      ctx.drawImage(image, 0, 0, 32, 32);
      const pixels = ctx.getImageData(0, 0, 32, 32).data;
      let sum = 0;
      for (let i = 0; i < pixels.length; i += 4) sum += (pixels[i] ?? 0) + (pixels[i + 1] ?? 0) + (pixels[i + 2] ?? 0);
      resolve(sum / (32 * 32 * 3) < 8);
    };
    image.onerror = () => resolve(false); image.src = dataUrl;
  });
}
export default function ImageGenScreen({ loginId, onClose }: { loginId: string; onClose: () => void }) {
  const [prompt, setPrompt] = useState('');
  const [remaining, setRemaining] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);
  const [image, setImage] = useState<string | null>(null);
  const [blocked, setBlocked] = useState(false);
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');
  const generate = useServerFn(generateImage);
  const quota = useServerFn(imageQuota);
  useEffect(() => { let live = true; quota().then(n => { if (live) setRemaining(n); }).catch(() => { if (live) setError('残り回数を取得できませんでした'); }); return () => { live = false; }; }, [loginId, quota]);
  useEffect(() => { if (!toast) return; const timer = window.setTimeout(() => setToast(''), 3000); return () => clearTimeout(timer); }, [toast]);
  async function submit(event: FormEvent) {
    event.preventDefault(); if (loading) return;
    if (remaining === 0) { setToast('生成上限です！ 明日また生成可能です'); return; }
    if (!prompt.trim()) { setError('作りたい画像を入力してください'); return; }
    setLoading(true); setError(''); setBlocked(false); setImage(null);
    try {
      const result = await generate({ data: { prompt } });
      setRemaining(result.remaining);
      if (!result.ok) {
        if (result.reason === 'nsfw') setBlocked(true);
        else if (result.reason === 'limit') setToast(result.message);
        else setError(result.message);
        return;
      }
      if (await isMostlyBlack(result.dataUrl)) setBlocked(true); else setImage(result.dataUrl);
    } catch { setError('画像を生成できませんでした。しばらく待ってからお試しください'); }
    finally { setLoading(false); }
  }
  return <div className="animate-screen-in min-h-dvh bg-app pb-12">
    <div className="mx-auto max-w-md px-5">
      <header className="flex items-center gap-3 pb-5 pt-5"><Button variant="outline" size="icon" className="rounded-full bg-surface" onClick={onClose} aria-label="戻る"><ArrowLeft /></Button><h1 className="text-xl font-bold">画像生成</h1></header>
      <form onSubmit={submit} className="space-y-4">
        <textarea aria-label="画像のプロンプト" value={prompt} onChange={e => setPrompt(e.target.value)} maxLength={300} rows={3} placeholder="例：かわいい猫のイラスト、宇宙を飛ぶペンギン" className="guest-input resize-none" />
        <Button type="submit" disabled={loading || remaining === null} className="h-12 w-full rounded-full text-base font-bold"><Sparkles />画像を生み出す！</Button>
      </form>
      {error && <p role="alert" className="mt-4 rounded-2xl border border-border bg-surface px-4 py-3 text-sm text-destructive">{error}</p>}
      <div className="mt-5 flex aspect-square w-full items-center justify-center overflow-hidden rounded-3xl border border-border bg-surface">
        {loading ? <div role="status" className="flex flex-col items-center gap-4 text-accent"><Loader2 className="size-10 animate-spin" /><p className="text-sm font-bold">AIが一生懸命お絵描き中...</p></div> : blocked ? <div role="alert" className="p-6 text-center"><ShieldAlert className="mx-auto size-8 text-destructive" /><p className="mt-3 text-sm font-bold">不適切な表現が含まれていたため表示できませんでした</p><p className="mt-1 text-sm text-sub">別の言葉で試してください</p></div> : image ? <img src={image} alt={prompt} className="h-full w-full object-contain" /> : <Sparkles className="size-12 text-border" />}
      </div>
      {image && <Button variant="outline" asChild className="mt-3 w-full"><a href={image} download="convo-image.jpg"><Download />保存</a></Button>}
      <p className="mt-4 text-center text-xs text-sub">本日残り：{remaining ?? '確認中'}回</p>
      {toast && <div role="status" className="fixed inset-x-5 top-4 z-50 mx-auto w-fit rounded-2xl bg-surface p-4 text-sm font-bold shadow-sm">{toast}</div>}
    </div>
  </div>;
}
