import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import {
  ArrowLeft,
  Image as ImageIcon,
  Loader2,
  Phone,
  PhoneOff,
  Send,
  UserRound,
  Video,
  PhoneIncoming,
  Check,
  X,
  Mic,
  VideoOff,
  MicOff,
  Trash2,
} from "lucide-react";
import ProfileModal from "@/app/components/profile/ProfileModal";
import { supabase } from "@/app/lib/supabase";
import {
  endCallRequest,
  fetchIncomingCallRequest,
  fetchMessages,
  fetchPendingCallRequest,
  isImageMessage,
  isVideoMessage,
  sendCallRequest,
  sendMediaBatch,
  sendTextMessage,
  updateCallStatus,
  CHAT_LIMITS,
  type CallStatus,
  type ChatContext,
  type ChatMessage,
} from "@/app/lib/chat";
import { Button } from '@/components/ui/button';
import Modal from '@/app/components/ui/Modal';
import MessageText from './MessageText';
import { canDeleteMessage } from '@/app/lib/layoutRules';
import { deleteChatMessage, refreshMessages } from '@/app/lib/chat';

type ChatConversationProps = {
  context: ChatContext;
  scopeId: string;
  loginId: string;
  title: string;
  partnerLoginId?: string;
  subtitle?: string;
  onBack: () => void;
};

type CallPhase = "idle" | "waiting" | "active" | "incoming";

type CallState = {
  phase: CallPhase;
  type: "audio" | "video";
  messageId: string | null;
  seconds: number;
  incomingMessage: ChatMessage | null;
};

export default function ChatConversation({
  context,
  scopeId,
  loginId,
  title,
  partnerLoginId,
  subtitle,
  onBack,
}: ChatConversationProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [text, setText] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [hasOlder, setHasOlder] = useState(false);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [selectedLoginId, setSelectedLoginId] = useState<string | null>(null);
  const [call, setCall] = useState<CallState>({
    phase: "idle",
    type: "audio",
    messageId: null,
    seconds: 0,
    incomingMessage: null,
  });
  const [showCallPicker, setShowCallPicker] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const callTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const messagesRef = useRef<ChatMessage[]>([]);
  const scrollRef = useRef<HTMLDivElement>(null);
  const [deleteTarget, setDeleteTarget] = useState<ChatMessage | null>(null);
  const [deleting, setDeleting] = useState(false);

  const reload = useCallback(() => {
    return fetchMessages(context, scopeId)
      .then(next => { setHasOlder(next.length === 50); setMessages(next); })
      .catch((err: Error) => setError(err.message));
  }, [context, scopeId]);

  useEffect(() => {
    reload();
  }, [reload]);

  useEffect(() => {
    messagesRef.current = messages;
    const container = scrollRef.current;
    if (!container || container.scrollHeight - container.scrollTop - container.clientHeight < 180 || messages.at(-1)?.senderLoginId === loginId) {
      bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
    }
  }, [messages]);

  useEffect(() => {
    let disposed = false;
    let inFlight = false;
    let queued = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const refresh = async () => {
      if (disposed || document.visibilityState === 'hidden') return;
      if (inFlight) { queued = true; return; }
      inFlight = true;
      try {
        const next = await refreshMessages(context, scopeId, messagesRef.current.length);
        if (!disposed) {
          const previous = messagesRef.current;
          if (JSON.stringify(previous) !== JSON.stringify(next)) {
            messagesRef.current = next;
            setMessages(next);
          }
        }
      } catch { /* Retry on reconnect or fallback polling. */ }
      finally { inFlight = false; if (queued && !disposed) { queued = false; schedule(); } }
    };
    const schedule = () => {
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => { void refresh(); }, 150);
    };
    void supabase.auth.getSession().then(({ data }) => {
      if (data.session && !disposed) void supabase.realtime.setAuth(data.session.access_token);
    });
    const channel = supabase.channel(`chat:${context}:${scopeId}`, { config: { private: true } })
      .on('broadcast', { event: 'changed' }, schedule)
      .subscribe(status => { if (status === 'SUBSCRIBED') schedule(); });
    const fallback = setInterval(() => { void refresh(); }, 15000);
    document.addEventListener('visibilitychange', schedule);
    window.addEventListener('online', schedule);
    return () => {
      disposed = true;
      if (timer) clearTimeout(timer);
      clearInterval(fallback);
      document.removeEventListener('visibilitychange', schedule);
      window.removeEventListener('online', schedule);
      void supabase.removeChannel(channel);
    };
  }, [context, scopeId]);

  const handleSendText = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmed = text.trim();
    if (!trimmed) return;
    setIsSending(true);
    setError(null);
    try {
      await sendTextMessage(context, scopeId, loginId, trimmed);
      setText("");
      await reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : "送信に失敗しました");
    } finally {
      setIsSending(false);
    }
  };

  const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files ?? []);
    if (!files.length || isUploading) return;
    event.target.value = "";
    setIsUploading(true);
    setError(null);
    try {
      await sendMediaBatch(context, scopeId, loginId, files);
      await reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : "アップロードに失敗しました");
    } finally {
      setIsUploading(false);
    }
  };

  // Start outgoing call request
  const startCallRequest = async (type: "audio" | "video") => {
    setShowCallPicker(false);
    setError(null);
    try {
      const msgId = await sendCallRequest(context, scopeId, loginId, type);
      setCall({ phase: "waiting", type, messageId: msgId, seconds: 0, incomingMessage: null });
      await reload();
      // Poll for response
      pollRef.current = setInterval(async () => {
        if (!msgId) return;
        const { data, error: fetchError } = await supabase
          .from("chat_messages")
          .select("call_status")
          .eq("id", msgId)
          .maybeSingle();
        if (!fetchError && data) {
          const status = (data as { call_status: CallStatus }).call_status;
          if (status === "accepted") {
            if (pollRef.current) clearInterval(pollRef.current);
            pollRef.current = null;
            setCall((prev) => ({ ...prev, phase: "active", seconds: 0 }));
            callTimerRef.current = setInterval(() => {
              setCall((prev) => ({ ...prev, seconds: prev.seconds + 1 }));
            }, 1000);
          } else if (status === "rejected" || status === "cancelled") {
            if (pollRef.current) clearInterval(pollRef.current);
            pollRef.current = null;
            setCall({
              phase: "idle",
              type: "audio",
              messageId: null,
              seconds: 0,
              incomingMessage: null,
            });
            reload();
          }
        }
      }, 1500);
    } catch (err) {
      setError(err instanceof Error ? err.message : "通話申し込みに失敗しました");
    }
  };

  // Cancel an outgoing call request (from waiting screen)
  const cancelCallRequest = async () => {
    if (call.messageId) {
      try {
        await updateCallStatus(call.messageId, "cancelled");
      } catch {
        /* ignore */
      }
    }
    if (pollRef.current) {
      clearInterval(pollRef.current);
      pollRef.current = null;
    }
    setCall({ phase: "idle", type: "audio", messageId: null, seconds: 0, incomingMessage: null });
    reload();
  };

  // End an active call
  const endActiveCall = async () => {
    if (callTimerRef.current) {
      clearInterval(callTimerRef.current);
      callTimerRef.current = null;
    }
    if (call.messageId) {
      try {
        await endCallRequest(call.messageId, call.seconds);
      } catch {
        /* ignore */
      }
    }
    setCall({ phase: "idle", type: "audio", messageId: null, seconds: 0, incomingMessage: null });
    reload();
  };

  // Toggle audio/video during active call
  const toggleCallType = () => {
    setCall((prev) => ({ ...prev, type: prev.type === "audio" ? "video" : "audio" }));
  };

  // Incoming call: accept
  const acceptIncomingCall = async () => {
    if (!call.incomingMessage) return;
    try {
      await updateCallStatus(call.incomingMessage.id, "accepted");
      setCall((prev) => ({
        ...prev,
        phase: "active",
        seconds: 0,
        messageId: prev.incomingMessage?.id ?? null,
      }));
      callTimerRef.current = setInterval(() => {
        setCall((prev) => ({ ...prev, seconds: prev.seconds + 1 }));
      }, 1000);
      reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : "通話を受諾できませんでした");
    }
  };

  // Incoming call: reject
  const rejectIncomingCall = async () => {
    if (!call.incomingMessage) return;
    try {
      await updateCallStatus(call.incomingMessage.id, "rejected");
    } catch {
      /* ignore */
    }
    setCall({ phase: "idle", type: "audio", messageId: null, seconds: 0, incomingMessage: null });
    reload();
  };

  // Poll for incoming call requests (when idle)
  useEffect(() => {
    if (call.phase !== "idle") return;
    const incomingPoll = setInterval(async () => {
      const incoming = await fetchIncomingCallRequest(context, scopeId, loginId);
      if (incoming) {
        setCall((prev) => ({
          ...prev,
          phase: "incoming",
          incomingMessage: incoming,
          type: incoming.callType ?? "audio",
        }));
      }
    }, 2000);
    return () => clearInterval(incomingPoll);
  }, [call.phase, context, scopeId, loginId]);

  // Check for existing pending call request on mount
  useEffect(() => {
    fetchPendingCallRequest(context, scopeId, loginId).then((pending) => {
      if (pending) {
        setCall((prev) => ({
          ...prev,
          phase: "waiting",
          messageId: pending.id,
          type: pending.callType ?? "audio",
          seconds: 0,
        }));
        // Start polling for response
        pollRef.current = setInterval(async () => {
          const { data, error: fetchError } = await supabase
            .from("chat_messages")
            .select("call_status")
            .eq("id", pending.id)
            .maybeSingle();
          if (!fetchError && data) {
            const status = (data as { call_status: CallStatus }).call_status;
            if (status === "accepted") {
              if (pollRef.current) clearInterval(pollRef.current);
              pollRef.current = null;
              setCall((prev) => ({ ...prev, phase: "active", seconds: 0 }));
              callTimerRef.current = setInterval(() => {
                setCall((prev) => ({ ...prev, seconds: prev.seconds + 1 }));
              }, 1000);
            } else if (status === "rejected" || status === "cancelled") {
              if (pollRef.current) clearInterval(pollRef.current);
              pollRef.current = null;
              setCall({
                phase: "idle",
                type: "audio",
                messageId: null,
                seconds: 0,
                incomingMessage: null,
              });
              reload();
            }
          }
        }, 1500);
      }
    });
    return () => {
      if (pollRef.current) clearInterval(pollRef.current);
      if (callTimerRef.current) clearInterval(callTimerRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="chat-conversation flex h-dvh min-h-0 flex-col bg-app">
      <header className="sticky top-0 z-10 flex items-center gap-3 border-b border-slate-200 bg-white/95 px-4 py-3 backdrop-blur">
        <button
          type="button"
          onClick={onBack}
          aria-label="戻る"
          className="flex h-9 w-9 items-center justify-center rounded-full text-slate-700 active:scale-95"
        >
          <ArrowLeft className="h-5 w-5" />
        </button>
        <button
          type="button"
          onClick={() => { if (partnerLoginId) setSelectedLoginId(partnerLoginId); }}
          disabled={!partnerLoginId}
          className="min-w-0 flex-1 text-left"
        >
          <p className="truncate font-bold text-slate-900">{title}</p>
          {subtitle && <p className="truncate text-xs text-slate-500">{subtitle}</p>}
        </button>
        <button
          type="button"
          onClick={() => setShowCallPicker(true)}
          aria-label="通話"
          className="flex h-9 w-9 items-center justify-center rounded-full text-cyan-600 hover:bg-cyan-50 active:scale-95"
        >
          <Phone className="h-5 w-5" />
        </button>
      </header>

      <div ref={scrollRef} className="min-h-0 flex-1 overflow-y-auto px-4 py-4">
        {hasOlder && <Button variant="outline" className="mb-3 w-full" disabled={loadingOlder} onClick={async () => {
          const first = messages[0]; if (!first) return; setLoadingOlder(true);
          try { const older = await fetchMessages(context, scopeId, first.createdAt); setMessages(prev => [...older, ...prev]); setHasOlder(older.length === 50); }
          catch { setError('以前のメッセージを読み込めませんでした'); }
          finally { setLoadingOlder(false); }
        }}>{loadingOlder && <Loader2 className="animate-spin" />}以前のメッセージ</Button>}
        {error && (
          <p role="alert" className="mb-3 rounded-xl bg-rose-50 px-4 py-2 text-sm text-rose-700">
            {error}
          </p>
        )}
        {messages.length === 0 ? (
          <p className="py-16 text-center text-sm text-slate-500">まだメッセージがありません</p>
        ) : (
          <ul className="space-y-3">
            {messages.map((msg) => (
              <MessageBubble
                key={msg.id}
                msg={msg}
                isOwn={msg.senderLoginId === loginId}
                onOpenProfile={(id) => setSelectedLoginId(id)}
                onDelete={canDeleteMessage(msg.senderLoginId, loginId) ? () => setDeleteTarget(msg) : undefined}
              />
            ))}
          </ul>
        )}
        <div ref={bottomRef} />
      </div>

      <div className="sticky bottom-0 border-t border-slate-200 bg-white/95 px-4 py-3 backdrop-blur">
        <form onSubmit={handleSendText} className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={isUploading}
            aria-label="写真・動画を送信"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-slate-100 text-slate-700 active:scale-95 disabled:opacity-50"
          >
            {isUploading ? (
              <Loader2 className="h-5 w-5 animate-spin" />
            ) : (
              <ImageIcon className="h-5 w-5" />
            )}
          </button>
          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept="image/jpeg,image/png,image/webp,image/gif,video/mp4,video/webm,video/quicktime"
            className="sr-only"
            onChange={handleFileChange}
          />
          <textarea
            rows={2}
            value={text}
            onChange={(event) => setText(event.target.value)}
            placeholder="メッセージを入力"
            aria-label="メッセージ"
            className="min-w-0 flex-1 resize-y rounded-2xl bg-muted px-4 py-2.5 text-sm text-foreground placeholder:text-sub focus:outline-none focus:ring-2 focus:ring-ring"
          />
          <button
            type="submit"
            disabled={isSending || !text.trim() || Array.from(text).length > CHAT_LIMITS.textMax}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-cyan-500 to-cyan-600 text-white shadow-md active:scale-95 disabled:opacity-50"
          >
            {isSending ? (
              <Loader2 className="h-5 w-5 animate-spin" />
            ) : (
              <Send className="h-5 w-5" />
            )}
          </button>
        </form>
        <p className="mt-1 text-right text-xs text-sub">{Array.from(text).length.toLocaleString()}/{CHAT_LIMITS.textMax.toLocaleString()}文字</p>
      </div>

      {/* Call type picker */}
      {showCallPicker && (
        <div
          className="animate-fade-in fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm"
          onClick={() => setShowCallPicker(false)}
        >
          <div
            className="animate-sheet-in rounded-3xl bg-white p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="mb-4 text-center text-base font-bold text-slate-900">通話の種類</h3>
            <div className="flex gap-4">
              <button
                type="button"
                onClick={() => startCallRequest("audio")}
                className="flex flex-col items-center gap-2 rounded-2xl bg-sky-50 p-6 transition hover:bg-sky-100 active:scale-95"
              >
                <Phone className="h-8 w-8 text-cyan-600" />
                <span className="text-sm font-bold text-slate-900">音声通話</span>
              </button>
              <button
                type="button"
                onClick={() => startCallRequest("video")}
                className="flex flex-col items-center gap-2 rounded-2xl bg-sky-50 p-6 transition hover:bg-sky-100 active:scale-95"
              >
                <Video className="h-8 w-8 text-cyan-600" />
                <span className="text-sm font-bold text-slate-900">ビデオ通話</span>
              </button>
            </div>
            <button
              type="button"
              onClick={() => setShowCallPicker(false)}
              className="mt-4 w-full rounded-2xl bg-slate-100 py-2.5 text-sm font-bold text-slate-600"
            >
              キャンセル
            </button>
          </div>
        </div>
      )}

      {/* Waiting for call response */}
      {call.phase === "waiting" && (
        <div className="animate-fade-in fixed inset-0 z-50 flex flex-col items-center justify-center bg-slate-900/95 backdrop-blur">
          <p className="text-lg font-bold text-white">{title}</p>
          <p className="mt-1 text-sm text-slate-300">通話申し込み中…</p>
          <div className="mt-8 flex h-20 w-20 items-center justify-center rounded-full bg-cyan-500/30">
            <Phone className="h-10 w-10 animate-pulse text-white" />
          </div>
          <p className="mt-3 text-xs text-slate-400">相手の返答を待っています</p>
          <button
            type="button"
            onClick={cancelCallRequest}
            className="mt-10 flex items-center gap-2 rounded-2xl bg-rose-600 px-8 py-3.5 font-bold text-white shadow-lg active:scale-95"
          >
            <PhoneOff className="h-5 w-5" />
            キャンセル
          </button>
        </div>
      )}

      {/* Incoming call request */}
      {call.phase === "incoming" && call.incomingMessage && (
        <div className="animate-fade-in fixed inset-0 z-50 flex flex-col items-center justify-center bg-slate-900/95 backdrop-blur">
          <PhoneIncoming className="h-10 w-10 text-cyan-400" />
          <p className="mt-4 text-lg font-bold text-white">{call.incomingMessage.senderName}</p>
          <p className="mt-1 text-sm text-slate-300">
            から{call.type === "video" ? "ビデオ通話" : "音声通話"}の申し込み
          </p>
          <div className="mt-10 flex gap-6">
            <button
              type="button"
              onClick={rejectIncomingCall}
              className="flex flex-col items-center gap-2"
            >
              <span className="flex h-16 w-16 items-center justify-center rounded-full bg-rose-600 text-white shadow-lg active:scale-95">
                <X className="h-7 w-7" />
              </span>
              <span className="text-xs font-bold text-rose-400">拒否</span>
            </button>
            <button
              type="button"
              onClick={acceptIncomingCall}
              className="flex flex-col items-center gap-2"
            >
              <span className="flex h-16 w-16 items-center justify-center rounded-full bg-emerald-600 text-white shadow-lg active:scale-95">
                <Check className="h-7 w-7" />
              </span>
              <span className="text-xs font-bold text-emerald-400">受諾</span>
            </button>
          </div>
        </div>
      )}

      {/* Active call */}
      {call.phase === "active" && (
        <CallOverlay
          type={call.type}
          title={title}
          seconds={call.seconds}
          onToggleType={toggleCallType}
          onEnd={endActiveCall}
        />
      )}

      {selectedLoginId && (
        <ProfileModal loginId={selectedLoginId} viewerLoginId={loginId} onClose={() => setSelectedLoginId(null)} />
      )}
      {deleteTarget && <Modal label="メッセージを削除" onClose={() => { if (!deleting) setDeleteTarget(null); }}>
        <div className="px-6 pb-6 pt-12 text-foreground">
          <h2 className="text-lg font-bold">このメッセージを削除しますか？</h2>
          <p className="mt-2 text-sm text-sub">相手の画面からも削除されます。</p>
          <div className="mt-6 flex justify-end gap-3">
            <Button variant="outline" disabled={deleting} onClick={() => setDeleteTarget(null)}>キャンセル</Button>
            <Button variant="destructive" disabled={deleting} onClick={async () => {
              setDeleting(true);
              try {
                await deleteChatMessage(deleteTarget.id, loginId);
                setMessages(prev => prev.filter(msg => msg.id !== deleteTarget.id));
                setDeleteTarget(null);
              } catch (err) { setError(err instanceof Error ? err.message : '削除できませんでした'); }
              finally { setDeleting(false); }
            }}><Trash2 />削除</Button>
          </div>
        </div>
      </Modal>}
    </div>
  );
}

function MessageBubble({
  msg,
  isOwn,
  onOpenProfile,
  onDelete,
}: {
  msg: ChatMessage;
  isOwn: boolean;
  onOpenProfile: (loginId: string) => void;
  onDelete: (() => void) | undefined;
}) {
  // Call-related messages
  if (msg.callType && msg.callStatus) {
    let label = "";
    if (msg.callStatus === "request") {
      label = `${msg.senderName} が${msg.callType === "video" ? "ビデオ通話" : "音声通話"}を申し込みました`;
    } else if (msg.callStatus === "accepted") {
      label = `${msg.senderName} の通話申し込みが受諾されました`;
    } else if (msg.callStatus === "rejected") {
      label = `${msg.senderName} の通話申し込みが拒否されました`;
    } else if (msg.callStatus === "cancelled") {
      label = `${msg.senderName} の通話申し込みがキャンセルされました`;
    } else if (msg.callStatus === "ended") {
      label = `${msg.callType === "video" ? "ビデオ通話" : "音声通話"}終了 ・ ${msg.senderName}${msg.callDurationSec !== null ? ` (${formatDuration(msg.callDurationSec)})` : ""}`;
    }
    return (
      <li className="flex justify-center">
        <span className="rounded-full bg-slate-200 px-4 py-2 text-center text-xs text-slate-700">
          {label}
        </span>
      </li>
    );
  }
  if (msg.callType) {
    return (
      <li className="flex justify-center">
        <span className="rounded-full bg-slate-200 px-4 py-2 text-xs text-slate-700">
          {msg.callType === "video" ? "ビデオ通話" : "音声通話"} ・ {msg.senderName}{" "}
          が通話を終了しました
          {msg.callDurationSec !== null ? ` (${formatDuration(msg.callDurationSec)})` : ""}
        </span>
      </li>
    );
  }
  return (
    <li className={`flex flex-col gap-1 ${isOwn ? "items-end" : "items-start"}`}>
      {!isOwn && (
        <button
          type="button"
          onClick={() => onOpenProfile(msg.senderLoginId)}
          className="flex items-center gap-1.5"
        >
          <Avatar name={msg.senderName} imageUrl={msg.senderAvatarUrl} />
          <span className="text-xs font-semibold text-slate-700">{msg.senderName}</span>
        </button>
      )}
      <div
        className={`max-w-[85%] overflow-hidden rounded-2xl text-foreground ${isOwn ? 'bg-chat-own' : 'bg-chat-other shadow-sm ring-1 ring-border'}`}
      >
        {msg.mediaUrl && isImageMessage(msg.mediaType) && (
          <img src={msg.mediaUrl} alt="" loading="lazy" decoding="async" className="max-h-60 w-full object-contain" />
        )}
        {msg.mediaUrl && isVideoMessage(msg.mediaType) && (
          <video src={msg.mediaUrl} controls playsInline preload="none" className="max-h-60 w-full object-contain" />
        )}
        {msg.body && (
          <p className="whitespace-pre-wrap break-words px-3.5 py-2.5 text-sm leading-relaxed md:text-base [overflow-wrap:anywhere]">
            <MessageText text={msg.body} />
          </p>
        )}
      </div>
      <div className="flex items-center gap-2 text-sub">
        <span className="text-xs">{formatTime(msg.createdAt)}</span>
        {isOwn && onDelete && <Button variant="ghost" size="icon" onClick={onDelete} aria-label="メッセージを削除" title="メッセージを削除" className="h-8 w-8 text-sub hover:text-destructive"><Trash2 /></Button>}
      </div>
    </li>
  );
}

function Avatar({ name, imageUrl }: { name: string; imageUrl: string | null }) {
  return (
    <span className="flex h-9 w-9 md:h-10 md:w-10 shrink-0 items-center justify-center overflow-hidden rounded-full bg-chat-own text-foreground">
      {imageUrl ? (
        <img src={imageUrl} alt="" className="h-full w-full object-cover" />
      ) : name ? (
        <span className="text-[10px] font-bold">{Array.from(name)[0]}</span>
      ) : (
        <UserRound className="h-3 w-3" />
      )}
    </span>
  );
}

function CallOverlay({
  type,
  title,
  seconds,
  onToggleType,
  onEnd,
}: {
  type: "audio" | "video";
  title: string;
  seconds: number;
  onToggleType: () => void;
  onEnd: () => void;
}) {
  const [muted, setMuted] = useState(false);
  const [videoOff, setVideoOff] = useState(false);

  return (
    <div className="animate-fade-in fixed inset-0 z-50 flex flex-col items-center justify-center bg-slate-900/95 backdrop-blur">
      <p className="text-lg font-bold text-white">{title}</p>
      <p className="mt-1 text-sm text-slate-300">
        {type === "video" ? "ビデオ通話中" : "音声通話中"}
      </p>
      <p className="mt-6 text-4xl font-bold tabular-nums text-white">{formatDuration(seconds)}</p>
      <div className="mt-10 flex h-20 w-20 items-center justify-center rounded-full bg-cyan-500/30">
        {type === "video" && !videoOff ? (
          <Video className="h-10 w-10 text-white" />
        ) : (
          <Phone className="h-10 w-10 text-white" />
        )}
      </div>

      {/* Toggle audio/video */}
      <button
        type="button"
        onClick={onToggleType}
        className="mt-6 rounded-2xl bg-white/10 px-5 py-2.5 text-sm font-bold text-white transition hover:bg-white/20 active:scale-95"
      >
        {type === "video" ? "音声通話に切り替え" : "ビデオ通話に切り替え"}
      </button>

      {/* Mute / video off controls */}
      <div className="mt-6 flex gap-4">
        <button
          type="button"
          onClick={() => setMuted((m) => !m)}
          className={`flex h-12 w-12 items-center justify-center rounded-full transition active:scale-95 ${muted ? "bg-white text-slate-900" : "bg-white/10 text-white"}`}
        >
          {muted ? <MicOff className="h-5 w-5" /> : <Mic className="h-5 w-5" />}
        </button>
        {type === "video" && (
          <button
            type="button"
            onClick={() => setVideoOff((v) => !v)}
            className={`flex h-12 w-12 items-center justify-center rounded-full transition active:scale-95 ${videoOff ? "bg-white text-slate-900" : "bg-white/10 text-white"}`}
          >
            {videoOff ? <VideoOff className="h-5 w-5" /> : <Video className="h-5 w-5" />}
          </button>
        )}
      </div>

      <button
        type="button"
        onClick={onEnd}
        className="mt-12 flex items-center gap-2 rounded-2xl bg-rose-600 px-8 py-3.5 font-bold text-white shadow-lg active:scale-95"
      >
        <PhoneOff className="h-5 w-5" />
        通話を終了
      </button>
    </div>
  );
}

function formatTime(iso: string): string {
  return new Date(iso).toLocaleString("ja-JP", { hour: "2-digit", minute: "2-digit" });
}

function formatDuration(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")}`;
}
