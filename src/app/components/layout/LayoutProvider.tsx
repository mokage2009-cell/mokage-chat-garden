import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { parseLayoutMode, type LayoutMode } from '@/app/lib/layoutRules';

const LayoutContext = createContext<{ mode: LayoutMode; setMode: (mode: LayoutMode) => void }>({ mode: 'auto', setMode: () => {} });

export function LayoutProvider({ children }: { children: ReactNode }) {
  const [mode, updateMode] = useState<LayoutMode>('auto');
  useEffect(() => {
    try { updateMode(parseLayoutMode(localStorage.getItem('convo-layout'))); } catch { /* Storage may be unavailable. */ }
  }, []);
  const setMode = (next: LayoutMode) => {
    updateMode(next);
    try { localStorage.setItem('convo-layout', next); } catch { /* Keep the setting for this session. */ }
  };
  return <LayoutContext.Provider value={{ mode, setMode }}><div className="adaptive-app" data-layout={mode}>{children}</div></LayoutContext.Provider>;
}

export const useLayout = () => useContext(LayoutContext);