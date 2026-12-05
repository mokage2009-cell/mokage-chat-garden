import { MessageSquare } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useGuest } from './GuestProvider';

export default function GuestSwitch() {
  const { setActive, joined } = useGuest();
  const unread = joined.reduce((sum, room) => sum + room.unread, 0);
  return <Button variant="outline" size="icon" className="relative shrink-0 rounded-full bg-surface" aria-label="ログインなしチャットへ" title="ログインなしチャットへ" onClick={() => setActive('lobby')}>
    <MessageSquare />
    {unread > 0 && <span className="guest-unread absolute -right-1 -top-1">{unread}</span>}
  </Button>;
}