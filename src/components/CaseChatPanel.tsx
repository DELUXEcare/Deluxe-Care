import { useEffect, useRef, useState, type FormEvent } from 'react';
import { MessageSquare, Send } from 'lucide-react';
import { api, type RequestTokens } from '../lib/api';
import type { CaseMessage, User } from '../types';

interface CaseChatPanelProps {
  caseId: string;
  caseCode: string;
  tokens: RequestTokens;
  currentUser: User;
  onMessageCountChange?: (caseId: string, count: number) => void;
}

function formatMessageTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleString([], {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function CaseChatPanel({
  caseId,
  caseCode,
  tokens,
  currentUser,
  onMessageCountChange,
}: CaseChatPanelProps) {
  const [messages, setMessages] = useState<CaseMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');

    async function loadMessages(isInitial: boolean) {
      try {
        const res = await api.getCaseMessages(tokens, caseId);
        if (!active) return;
        setMessages(res.messages);
        onMessageCountChange?.(caseId, res.messages.length);
      } catch (err) {
        if (!active) return;
        if (isInitial) {
          setError(err instanceof Error ? err.message : 'Unable to load Case Chat.');
        }
      } finally {
        if (active && isInitial) {
          setLoading(false);
        }
      }
    }

    loadMessages(true);
    const interval = window.setInterval(() => {
      loadMessages(false);
    }, 4000);

    return () => {
      active = false;
      window.clearInterval(interval);
    };
  }, [caseId, tokens.authToken, tokens.gateToken]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  async function handleSend(e: FormEvent) {
    e.preventDefault();
    const trimmed = draft.trim();
    if (!trimmed) return;

    setSending(true);
    setError('');
    try {
      const res = await api.sendCaseMessage(tokens, caseId, trimmed);
      setMessages((prev) => {
        const next = [...prev, res.message];
        onMessageCountChange?.(caseId, next.length);
        return next;
      });
      setDraft('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to send message.');
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="flex flex-col border border-amber-500/20 rounded-xl bg-[#110D09] overflow-hidden">
      <div className="px-5 py-3.5 border-b border-amber-500/15 bg-[#16110B] flex items-center justify-between gap-4">
        <div className="flex items-center gap-2.5">
          <MessageSquare className="w-4 h-4 text-amber-400 shrink-0" />
          <h3 className="text-sm font-semibold text-[#F5EFE6]">
            Private Case Chat · <span className="font-mono tabular-nums text-amber-300">{caseCode}</span>
          </h3>
        </div>
        <span className="text-xs text-[#9E8F7D] whitespace-nowrap">
          Private Client &amp; Team Thread
        </span>
      </div>

      <div className="h-[320px] overflow-y-auto px-5 py-4 space-y-3">
        {loading ? (
          <div className="space-y-3">
            <div className="h-14 rounded-lg bg-[#1A140E] animate-pulse w-3/4" />
            <div className="h-14 rounded-lg bg-[#1A140E] animate-pulse w-2/3 ml-auto" />
          </div>
        ) : messages.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center px-4">
            <p className="text-sm font-medium text-[#E5D9C8]">No messages in this thread yet</p>
            <p className="text-xs text-[#8C7E6E] mt-1 max-w-sm">
              Send a private message below. Only you and the DELUXE CARE team can read or reply
              inside {caseCode}.
            </p>
          </div>
        ) : (
          messages.map((msg) => {
            const isOwn =
              (currentUser.role === 'admin' && msg.sender_role === 'admin') ||
              (currentUser.role === 'client' && msg.sender_role === 'client');

            return (
              <div
                key={msg.id}
                className={`flex flex-col ${isOwn ? 'items-end' : 'items-start'}`}
              >
                <div className="flex items-center gap-2 text-[11px] text-[#9E8F7D] mb-1 px-1">
                  <span className="font-medium text-[#D6C9B8]">
                    {msg.sender_role === 'admin' ? 'Deluxe Care Team' : msg.sender_name}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">{formatMessageTime(msg.created_at)}</span>
                </div>
                <div
                  className={`max-w-[82%] rounded-xl px-4 py-2.5 text-sm leading-relaxed whitespace-pre-wrap break-words ${
                    msg.sender_role === 'admin'
                      ? 'bg-[#21180E] border border-amber-500/30 text-[#F5EFE6]'
                      : 'bg-[#1A140E] border border-orange-500/25 text-[#F5EFE6]'
                  }`}
                >
                  {msg.body}
                </div>
              </div>
            );
          })
        )}
        <div ref={bottomRef} />
      </div>

      {error && (
        <div
          role="alert"
          className="mx-5 mb-2 rounded-lg bg-red-950/60 border border-red-500/40 px-3.5 py-2 text-xs text-red-200"
        >
          {error}
        </div>
      )}

      <form
        onSubmit={handleSend}
        className="p-3.5 border-t border-amber-500/15 bg-[#15100B] flex items-end gap-3"
      >
        <label htmlFor={`chat-input-${caseId}`} className="sr-only">
          Write a private message
        </label>
        <textarea
          id={`chat-input-${caseId}`}
          rows={2}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              void handleSend(e);
            }
          }}
          placeholder="Write a private message to the team... (Enter to send)"
          className="flex-1 resize-none rounded-lg bg-[#0B0907] border border-amber-500/20 px-3.5 py-2 text-sm text-[#F5EFE6] placeholder:text-[#786B5D] focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
        />
        <button
          type="submit"
          disabled={sending || !draft.trim()}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-gradient-to-r from-orange-500 to-amber-400 text-[#0B0907] text-xs font-semibold hover:from-orange-400 hover:to-amber-300 transition-colors disabled:opacity-50 whitespace-nowrap shrink-0"
        >
          <Send className="w-3.5 h-3.5" />
          <span>{sending ? 'Sending...' : 'Send'}</span>
        </button>
      </form>
    </div>
  );
}
