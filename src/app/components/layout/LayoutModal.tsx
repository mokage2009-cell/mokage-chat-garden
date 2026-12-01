import { Check, Columns3, Monitor, Smartphone, Tablet } from 'lucide-react';
import Modal from '@/app/components/ui/Modal';
import { Button } from '@/components/ui/button';
import { useLayout } from './LayoutProvider';
import type { LayoutMode } from '@/app/lib/layoutRules';

const options = [
  { id: 'auto', label: '自動調整', icon: Monitor },
  { id: 'compact', label: 'コンパクト', icon: Smartphone },
  { id: 'balanced', label: 'バランス', icon: Tablet },
  { id: 'wide', label: 'ワイド', icon: Columns3 },
] satisfies { id: LayoutMode; label: string; icon: typeof Monitor }[];

export default function LayoutModal({ onClose }: { onClose: () => void }) {
  const { mode, setMode } = useLayout();
  return <Modal label="レイアウト" onClose={onClose}>
    <div className="px-6 pb-6 pt-12">
      <h2 className="mb-5 text-xl font-bold text-foreground">レイアウト</h2>
      <div className="grid grid-cols-2 gap-3">
        {options.map(({ id, label, icon: Icon }) => <Button key={id} variant="outline" aria-pressed={mode === id} onClick={() => setMode(id)} className={`relative h-auto flex-col gap-3 whitespace-normal p-4 text-foreground ${mode === id ? 'border-primary bg-gallery' : 'bg-surface'}`}>
          <Icon className="size-6 text-primary" />
          <span aria-hidden="true" className={`layout-preview layout-preview-${id}`}><i /><i /><i /></span>
          <span>{label}</span>
          {mode === id && <Check className="absolute right-2 top-2 text-primary" />}
        </Button>)}
      </div>
    </div>
  </Modal>;
}