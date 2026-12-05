import { useEffect, useRef, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { badgeFeatures, clearBadge, emptyBadges, parseBadges, type BadgeFeature } from '@/app/lib/badgeRules';

export function useBadges(loginId: string, opened: string | null) {
  const [badges, setBadges] = useState(emptyBadges);
  const [error, setError] = useState('');
  const openedRef = useRef(opened);
  openedRef.current = opened;
  useEffect(() => {
    let live = true;
    let running = false;
    async function refresh() {
      if (running || document.hidden) return;
      running = true;
      const feature = openedRef.current;
      const { data, error: failure } = await supabase.rpc('feature_badges', feature && badgeFeatures.some(k => k === feature) ? { p_open: feature } : {});
      running = false;
      if (!live) return;
      if (failure) { setError('新着件数を取得できませんでした'); return; }
      setError('');
      setBadges(parseBadges(data));
    }
    void refresh();
    const timer = window.setInterval(() => { void refresh(); }, 5000);
    document.addEventListener('visibilitychange', refresh);
    window.addEventListener('focus', refresh);
    return () => { live = false; clearInterval(timer); document.removeEventListener('visibilitychange', refresh); window.removeEventListener('focus', refresh); };
  }, [loginId, opened]);
  useEffect(() => {
    if (opened && badgeFeatures.some(k => k === opened)) setBadges(previous => clearBadge(previous, opened as BadgeFeature));
  }, [opened]);
  return { badges, error };
}