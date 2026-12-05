import { createServerFn } from '@tanstack/react-start';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';

export type ImageGenResult =
  | { ok: true; dataUrl: string; remaining: number }
  | { ok: false; reason: 'nsfw' | 'limit' | 'busy' | 'error'; message: string; remaining: number };

export const imageQuota = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase.rpc('image_quota');
    if (error) throw new Error('残り回数を取得できませんでした');
    return data;
  });

export const generateImage = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { prompt: string }) => {
    const prompt = String(input?.prompt ?? '').trim();
    if (!prompt || prompt.length > 300) throw new Error('1〜300文字で入力してください');
    return { prompt };
  })
  .handler(async ({ data, context }): Promise<ImageGenResult> => {
    const reservation = await context.supabase.rpc('reserve_image_generation');
    if (reservation.error) throw new Error('生成の受付に失敗しました');
    const value = reservation.data;
    if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('生成の受付に失敗しました');
    const remaining = typeof value['remaining'] === 'number' ? value['remaining'] : 0;
    if (value['reason'] === 'limit') return { ok: false, reason: 'limit', remaining, message: '生成上限です！ 明日また生成可能です' };
    if (value['reason'] === 'busy') return { ok: false, reason: 'busy', remaining, message: '無料サービスが混み合っています。45秒ほど待ってからお試しください' };
    const requestId = value['id'];
    if (typeof requestId !== 'string') throw new Error('生成の受付に失敗しました');
    // Settlement is privileged: clients cannot refund their own successful generations.
    const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
    async function settle(status: 'success' | 'failed') {
      const result = await supabaseAdmin.from('image_requests').update({ status }).eq('id', requestId).eq('user_id', context.userId).eq('status', 'pending');
      if (result.error) throw new Error('利用回数を保存できませんでした');
    }
    try {
      const url = new URL(`https://image.pollinations.ai/prompt/${encodeURIComponent(data.prompt)}`);
      url.searchParams.set('width', '1024');
      url.searchParams.set('height', '1024');
      url.searchParams.set('seed', String(Math.floor(Math.random() * 2147483647)));
      url.searchParams.set('nologo', 'true');
      url.searchParams.set('safe', 'true');
      const response = await fetch(url, { headers: { Accept: 'image/*' } });
      const type = response.headers.get('content-type')?.split(';')[0] ?? '';
      if (!response.ok || !['image/png', 'image/jpeg', 'image/webp'].includes(type)) {
        await settle('failed');
        return { ok: false, reason: response.status === 429 ? 'busy' : 'error', remaining: remaining + 1, message: response.status === 429 ? '無料サービスが混み合っています。しばらく待ってからお試しください' : '画像を生成できませんでした。無料サービスの復旧後にお試しください' };
      }
      const bytes = new Uint8Array(await response.arrayBuffer());
      if (bytes.length < 100 || bytes.length > 10 * 1024 * 1024) throw new Error('invalid image');
      let binary = '';
      for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
      await settle('success');
      return { ok: true, remaining, dataUrl: `data:${type};base64,${btoa(binary)}` };
    } catch {
      await settle('failed');
      return { ok: false, reason: 'error', remaining: remaining + 1, message: '画像を生成できませんでした。しばらく待ってからお試しください' };
    }
  });
