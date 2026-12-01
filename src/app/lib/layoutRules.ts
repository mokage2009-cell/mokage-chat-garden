export const LAYOUT_MODES = ['auto', 'compact', 'balanced', 'wide'] as const;
export type LayoutMode = typeof LAYOUT_MODES[number];

export function parseLayoutMode(value: string | null): LayoutMode {
  return LAYOUT_MODES.find(mode => mode === value) ?? 'auto';
}

export function canDeleteMessage(senderLoginId: string, viewerLoginId: string): boolean {
  return senderLoginId.length > 0 && senderLoginId === viewerLoginId;
}