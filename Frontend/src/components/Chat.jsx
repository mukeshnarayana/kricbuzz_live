import { useEffect, useRef, useState } from 'react';
import { Send } from 'lucide-react';
import { sendChatMessage } from '../api/client';

export default function Chat({ matchId, messages, loading, error: loadError, user, onRequireAuth }) {
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState('');
  const endRef = useRef(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  const handleSend = async (e) => {
    e.preventDefault();
    if (!user) {
      onRequireAuth();
      return;
    }

    const trimmed = text.trim();
    if (!trimmed) return;

    setSendError('');
    setSending(true);
    try {
      await sendChatMessage(matchId, trimmed);
      setText('');
    } catch (err) {
      if (err.status === 429) {
        setSendError('Rate limit: max 5 messages per 10 seconds. Slow down a bit!');
      } else if (err.status === 422) {
        setSendError(err.message || 'Message blocked by AI moderation.');
      } else {
        setSendError(err.message);
      }
    } finally {
      setSending(false);
    }
  };

  return (
    <section aria-label="Fan Chat" className="flex flex-col rounded-2xl border border-slate-200 bg-white shadow-xs">
      <div className="h-80 overflow-y-auto p-4 space-y-2.5 sm:h-96" aria-live="polite">
        {loadError && <p className="text-xs text-rose-600">{loadError}</p>}

        {loading && messages.length === 0 ? (
          <div className="space-y-2">
            {[1, 2, 3].map((n) => (
              <div key={n} className="h-10 animate-pulse rounded-xl bg-slate-100" />
            ))}
          </div>
        ) : messages.length === 0 ? (
          <div className="flex h-full items-center justify-center text-center">
            <p className="text-xs text-slate-400">No chat messages yet. Say hello to fellow fans!</p>
          </div>
        ) : (
          messages.map((m) => (
            <div key={m.id || m._id || `${m.userName}-${m.createdAt}`} className="rounded-xl border border-slate-100 bg-slate-50 px-3 py-2">
              <div className="flex items-center justify-between gap-2 text-[11px] text-slate-400">
                <span className="font-semibold text-orange-600">{m.userName}</span>
                {m.createdAt && (
                  <span>{new Date(m.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                )}
              </div>
              <p className="mt-0.5 text-sm text-slate-800">{m.text}</p>
            </div>
          ))
        )}
        <div ref={endRef} />
      </div>

      {sendError && (
        <div
          role="alert"
          className="mx-3 mb-2 flex items-center justify-between gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700"
        >
          <span>{sendError}</span>
          <button type="button" onClick={() => setSendError('')} className="font-semibold underline">
            Dismiss
          </button>
        </div>
      )}

      <form onSubmit={handleSend} className="flex items-center gap-2 border-t border-slate-200 p-3">
        <label htmlFor="chat-input" className="sr-only">
          Chat message
        </label>
        <input
          id="chat-input"
          type="text"
          maxLength={500}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={user ? 'Cheer for your team...' : 'Log in to join the chat...'}
          className="min-w-0 flex-1 rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400"
        />
        <button
          type="submit"
          disabled={sending}
          aria-label="Send message"
          className="inline-flex items-center gap-1.5 rounded-xl bg-orange-600 px-3.5 py-2 text-sm font-semibold text-white hover:bg-orange-500 disabled:opacity-50"
        >
          <Send className="h-4 w-4" aria-hidden="true" />
          <span className="hidden sm:inline">Send</span>
        </button>
      </form>
    </section>
  );
}
