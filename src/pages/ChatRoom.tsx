import { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, ImagePlus, Loader2, Send } from 'lucide-react';
import Avatar from '@/components/Avatar';
import { getMessages, mediaUrl, sendMessage } from '@/lib/api';
import { useMe } from '@/lib/me';
import { timeAgo } from '@/lib/time';

export default function ChatRoom() {
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();
  const chatId = Number(id);
  const validChatId = Number.isInteger(chatId) && chatId > 0;
  const { me } = useMe();

  const [messages, setMessages] = useState<Awaited<ReturnType<typeof getMessages>>>([]);
  const [text, setText] = useState('');
  const [image, setImage] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [refreshError, setRefreshError] = useState('');
  const [sendError, setSendError] = useState('');
  const bottomRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let active = true;
    let initialLoad = true;
    let refreshTimer: number | undefined;
    if (!validChatId) {
      setLoadError('Invalid conversation.');
      setLoading(false);
      return () => {
        active = false;
      };
    }

    setLoading(true);
    setLoadError('');
    setMessages([]);

    async function refreshMessages() {
      try {
        const list = await getMessages(chatId);
        if (active) {
          setMessages((current) => {
            const currentIds = new Set(current.map((message) => message.id));
            return [...current, ...list.filter((message) => !currentIds.has(message.id))];
          });
          setLoadError('');
          setRefreshError('');
        }
      } catch (err) {
        if (active) {
          const message = err instanceof Error ? err.message : 'Could not load messages.';
          if (initialLoad) setLoadError(message);
          else setRefreshError(message);
        }
      } finally {
        if (active) {
          if (initialLoad) {
            setLoading(false);
            initialLoad = false;
          }
          refreshTimer = window.setTimeout(() => void refreshMessages(), 5000);
        }
      }
    }
    void refreshMessages();
    return () => {
      active = false;
      if (refreshTimer !== undefined) window.clearTimeout(refreshTimer);
    };
  }, [chatId, validChatId]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  useEffect(() => () => {
    if (preview) URL.revokeObjectURL(preview);
  }, [preview]);

  async function handleSend(e: React.FormEvent) {
    e.preventDefault();
    const content = text.trim();
    if ((!content && !image) || sending) return;
    setSending(true);
    setSendError('');
    try {
      const created = await sendMessage(chatId, content, image);
      setMessages((prev) => [...prev, created]);
      setText('');
      setImage(null);
      setPreview(null);
      if (fileRef.current) fileRef.current.value = '';
    } catch (err) {
      setSendError(err instanceof Error ? err.message : 'Could not send message.');
    } finally {
      setSending(false);
    }
  }

  function pickImage(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0] ?? null;
    setImage(file);
    setPreview(file ? URL.createObjectURL(file) : null);
  }

  const otherUser = messages.find((m) => m.user.id !== me?.id)?.user;

  return (
    <div className="mx-auto flex h-[calc(100vh-8rem)] max-w-3xl flex-col border-x border-neutral-200/80 bg-white shadow-[0_8px_30px_rgba(0,0,0,0.04)] md:h-screen">
      <header className="flex items-center gap-3 border-b border-neutral-200/80 bg-white px-5 py-4">
        <button type="button" onClick={() => navigate('/chats')} aria-label="Back">
          <ArrowLeft className="h-5 w-5 text-neutral-600" />
        </button>
        <Avatar name={otherUser?.name} image={otherUser?.image} size="sm" />
        <span className="font-semibold text-sm">{otherUser?.name ?? `Chat ${chatId}`}</span>
      </header>

      <div className="flex-1 space-y-3 overflow-y-auto bg-[#f5f5f7] px-4 py-5">
        {loading && (
          <div className="text-center text-neutral-400 py-8">
            <Loader2 className="h-6 w-6 animate-spin mx-auto" />
          </div>
        )}
        {!loading && loadError && (
          <p role="alert" className="mx-auto max-w-sm rounded-lg bg-rose-50 px-3 py-2 text-center text-sm text-rose-700">
            {loadError}
          </p>
        )}
        {refreshError && (
          <p role="alert" className="mx-auto max-w-sm rounded-lg bg-rose-50 px-3 py-2 text-center text-sm text-rose-700">
            Could not refresh messages: {refreshError}
          </p>
        )}
        {!loading && !loadError && messages.length === 0 && (
          <p className="text-center text-sm text-neutral-400 py-8">No messages yet. Say hi.</p>
        )}
        {messages.map((m) => {
          const mine = m.user.id === me?.id;
          return (
            <div key={m.id} className={`flex ${mine ? 'justify-end' : 'justify-start'}`}>
              <div
                className={`max-w-[75%] rounded-2xl px-3.5 py-2 text-sm ${
                  mine
                    ? 'rounded-br-md bg-[#0071e3] text-white'
                    : 'rounded-bl-md border border-neutral-200 bg-white text-neutral-800'
                }`}
              >
                {m.images && (
                  <img
                    src={mediaUrl(m.images) ?? undefined}
                    alt="attachment"
                    className="rounded-lg mb-1.5 max-h-60 object-cover"
                  />
                )}
                {m.content && <p className="whitespace-pre-wrap break-words">{m.content}</p>}
                <p className={`text-[10px] mt-1 ${mine ? 'text-white/70' : 'text-neutral-400'}`}>
                  {timeAgo(m.createdAt)}
                </p>
              </div>
            </div>
          );
        })}
        <div ref={bottomRef} />
      </div>

      <form
        onSubmit={handleSend}
        className="relative flex items-center gap-2 border-t border-neutral-200 bg-white px-3 py-3"
      >
        <input ref={fileRef} type="file" accept="image/*" onChange={pickImage} className="hidden" />
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          className="p-2 text-neutral-500 hover:text-neutral-800"
          aria-label="Attach image"
        >
          <ImagePlus className="h-5 w-5" />
        </button>
        {sendError && (
          <p role="alert" className="absolute bottom-full left-0 right-0 bg-rose-50 px-3 py-2 text-center text-xs text-rose-700">
            {sendError}
          </p>
        )}
        {preview && (
          <img src={preview} alt="preview" className="h-9 w-9 rounded object-cover" />
        )}
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Message..."
          className="flex-1 rounded-full border border-neutral-200 bg-white px-4 py-2.5 text-sm focus:border-[#0071e3]/40 focus:outline-none focus:ring-4 focus:ring-blue-500/10"
        />
        <button
          type="submit"
          disabled={sending || (!text.trim() && !image)}
          className="p-2 text-[#0071e3] disabled:opacity-40"
          aria-label="Send"
        >
          {sending ? <Loader2 className="h-5 w-5 animate-spin" /> : <Send className="h-5 w-5" />}
        </button>
      </form>
    </div>
  );
}
