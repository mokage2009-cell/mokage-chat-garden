export const badgeFeatures = ['chat', 'community-chat', 'notifications', 'timeline'] as const;
export type BadgeFeature = typeof badgeFeatures[number];
export type Badges = Record<BadgeFeature, number>;
export const emptyBadges: Badges = { chat: 0, 'community-chat': 0, notifications: 0, timeline: 0 };
export function parseBadges(value: unknown): Badges {
  const result = { ...emptyBadges };
  if (!value || typeof value !== 'object') return result;
  for (const key of badgeFeatures) {
    const n = Reflect.get(value, key);
    if (typeof n === 'number' && Number.isFinite(n) && n > 0) result[key] = Math.floor(n);
  }
  return result;
}
export function clearBadge(badges: Badges, key: BadgeFeature): Badges {
  return { ...badges, [key]: 0 };
}