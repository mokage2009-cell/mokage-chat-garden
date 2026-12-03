import { describe, expect, it } from 'vitest';
import { GUEST_PAGE_SIZE, floodBanUntil, guestRoomInput, validateGuestContent } from '@/app/lib/guestRules';
const room = { name: '部屋', description: '', password: '', capacity: null, allowed: ['text'] };
describe('Guest room rules', () => {
 it('requires room names between 1 and 30 characters', () => {
  expect(guestRoomInput.safeParse({ ...room, name: '' }).success).toBe(false);
  expect(guestRoomInput.safeParse({ ...room, name: 'あ'.repeat(30) }).success).toBe(true);
  expect(guestRoomInput.safeParse({ ...room, name: 'あ'.repeat(31) }).success).toBe(false);
 });
 it('accepts one person or unlimited capacity but not zero', () => {
  expect(guestRoomInput.safeParse({ ...room, capacity: 1 }).success).toBe(true);
  expect(guestRoomInput.safeParse(room).success).toBe(true);
  expect(guestRoomInput.safeParse({ ...room, capacity: 0 }).success).toBe(false);
 });
 it('shows ten rooms per page', () => expect(GUEST_PAGE_SIZE).toBe(10));
 it('allows images only when images are enabled', () => {
  expect(validateGuestContent('', [{ kind: 'image' }], ['image'])).toBeNull();
  expect(validateGuestContent('文章', [{ kind: 'image' }], ['image'])).not.toBeNull();
  expect(validateGuestContent('', [{ kind: 'video' }], ['image'])).not.toBeNull();
 });
 it('allows videos plus URLs without ordinary text', () => {
  expect(validateGuestContent('https://example.org', [{ kind: 'video' }], ['video', 'url'])).toBeNull();
  expect(validateGuestContent('文章 https://example.org', [], ['video', 'url'])).not.toBeNull();
 });
 it('accepts text above 100000 characters without an app character cap', () => expect(validateGuestContent('あ'.repeat(400000), [], ['text'])).toBeNull());
 it('bans for ten minutes on a third identical text within ten seconds', () => {
  expect(floodBanUntil([{ body: '同じ', at: 1000 }, { body: '同じ', at: 2000 }], '同じ', 10000)).toBe(610000);
  expect(floodBanUntil([{ body: '同じ', at: 1000 }], '同じ', 10000)).toBeNull();
 });
 it('bans on the fourth send within ten seconds even with distinct content', () => {
  expect(floodBanUntil([{ body: 'a', at: 1000 }, { body: 'b', at: 2000 }, { body: 'c', at: 3000 }], 'd', 10000)).toBe(610000);
 });
 it('does not count sends older than ten seconds', () => {
  expect(floodBanUntil([{ body: 'a', at: 0 }, { body: 'a', at: 1 }], 'a', 10002)).toBeNull();
 });
});
