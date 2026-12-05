import { describe, expect, it } from 'vitest';
import { clearBadge, parseBadges } from '@/app/lib/badgeRules';
describe('new item counters', () => {
  it('keeps exact item counts including more than 99', () => {
    expect(parseBadges({ chat: 123, 'community-chat': 7, notifications: 2, timeline: 4 })).toEqual({ chat: 123, 'community-chat': 7, notifications: 2, timeline: 4 });
  });
  it('opening one feature clears only that feature', () => {
    expect(clearBadge({ chat: 5, 'community-chat': 3, notifications: 2, timeline: 1 }, 'chat')).toEqual({ chat: 0, 'community-chat': 3, notifications: 2, timeline: 1 });
  });
});