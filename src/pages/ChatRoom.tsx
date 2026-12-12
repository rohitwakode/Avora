import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  ImagePlus,
  Loader2,
  Send,
  X
} from 'lucide-react';

import Avatar from '@/components/Avatar';
import {
  getMessages,
  mediaUrl,
  sendMessage
} from '@/lib/api';

import { useMe } from '@/lib/me';
import { useSocket } from '@/context/SocketContext';
import { timeAgo } from '@/lib/time';

type ChatMessage = Awaited<
  ReturnType<typeof getMessages>
>[number];

function renderMessageContent(content: string, outgoing: boolean) {
  return content.split(/(\/posts\/\d+)/g).map((part, index) => (
    /^\/posts\/\d+$/.test(part) ? (
      <Link
        key={`${part}-${index}`}
        to={part}
        className={`font-semibold underline underline-offset-2 ${
          outgoing ? 'text-blue-200 hover:text-white' : 'text-accent hover:text-blue-700'
        }`}
      >
        View post
      </Link>
    ) : (
      <span key={`${index}-${part}`}>{part}</span>
    )
  ));
}

function mergeMessages(
  previous: ChatMessage[],
  incoming: ChatMessage[]
): ChatMessage[] {
  const messageMap = new Map<number, ChatMessage>();

  for (const message of previous) {
    messageMap.set(message.id, message);
  }
  for (const message of incoming) {
    messageMap.set(message.id, message);
  }

  return Array.from(messageMap.values()).sort(
    (a, b) => a.id - b.id
  );
}

export default function ChatRoom() {
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();

  const chatId = Number(id);
  const validChatId = Number.isInteger(chatId) && chatId > 0;

  const { me } = useMe();
  const { stompClient, connected } = useSocket();

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [text, setText] = useState('');
  const [image, setImage] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [sendError, setSendError] = useState('');

  const bottomRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const hasInitialScrolled = useRef(false);

  function clearAttachment() {
    if (preview) {
      URL.revokeObjectURL(preview);
    }
    setImage(null);
    setPreview(null);
    if (fileRef.current) {
      fileRef.current.value = '';
    }
  }

  // Load previous messages via REST API
  useEffect(() => {
    let active = true;
    hasInitialScrolled.current = false;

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

    async function loadMessages() {
      try {
        const list = await getMessages(chatId);
        if (active) {
          setMessages((previous) => mergeMessages(previous, list));
        }
      } catch (err) {
        if (active) {
          setLoadError(
            err instanceof Error
              ? err.message
              : 'Could not load messages.'
          );
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    void loadMessages();

    return () => {
      active = false;
    };
  }, [chatId, validChatId]);

  // Subscribe to real-time STOMP messages and sync missed messages on connect
  useEffect(() => {
    if (!validChatId || !connected || !stompClient?.connected) {
      return;
    }

    let active = true;

    const subscription = stompClient.subscribe(
      `/topic/chat/${chatId}`,
      (response) => {
        if (!active) return;

        try {
          const newMessage: ChatMessage = JSON.parse(response.body);
          setMessages((previous) =>
            mergeMessages(previous, [newMessage])
          );
        } catch (error) {
          console.error('Could not process incoming message:', error);
        }
      }
    );

    getMessages(chatId)
      .then((list) => {
        if (active) {
          setMessages((previous) => mergeMessages(previous, list));
        }
      })
      .catch((error) => {
        console.error('Message synchronization failed:', error);
      });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [chatId, connected, validChatId, stompClient]);

  // Fallback polling only when WebSocket is disconnected
  useEffect(() => {
    if (!validChatId || connected) return;

    let active = true;
    const interval = window.setInterval(() => {
      getMessages(chatId)
        .then((list) => {
          if (active) {
            setMessages((previous) => mergeMessages(previous, list));
          }
        })
        .catch((error) => {
          console.error('Message polling failed:', error);
        });
    }, 3000);

    return () => {
      active = false;
      window.clearInterval(interval);
    };
  }, [chatId, validChatId, connected]);

  // Jump to bottom on initial load, smooth-scroll on new messages
  useEffect(() => {
    if (messages.length === 0) return;

    if (!hasInitialScrolled.current) {
      bottomRef.current?.scrollIntoView({ behavior: 'auto' });
      hasInitialScrolled.current = true;
    } else {
      bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages.length]);

  // Revoke object URL on unmount
  useEffect(() => {
    return () => {
      if (preview) {
        URL.revokeObjectURL(preview);
      }
    };
  }, [preview]);

  async function handleSend(e: React.FormEvent) {
    e.preventDefault();

    const content = text.trim();
    if ((!content && !image) || sending || !validChatId) return;

    setSending(true);
    setSendError('');

    try {
      const created = await sendMessage(chatId, content, image);
      setMessages((previous) => mergeMessages(previous, [created]));
      setText('');
      clearAttachment();
    } catch (err) {
      setSendError(
        err instanceof Error
          ? err.message
          : 'Could not send message.'
      );
    } finally {
      setSending(false);
    }
  }

  function pickImage(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0] ?? null;
    if (!file) {
      clearAttachment();
      return;
    }

    if (preview) {
      URL.revokeObjectURL(preview);
    }

    setImage(file);
    setPreview(URL.createObjectURL(file));
  }

  const otherUser = messages.find(
    (m) => m.user.id !== me?.id
  )?.user;

  return (
    <div className="mx-auto flex h-[calc(100dvh-8.75rem-env(safe-area-inset-top)-env(safe-area-inset-bottom))] max-w-3xl flex-col border-x border-neutral-200/80 bg-surface shadow-[0_8px_30px_rgba(0,0,0,0.06)] md:h-dvh">
      {/* Header */}
      <header className="flex items-center gap-3 border-b border-neutral-200/80 bg-surface/95 px-4 py-3.5 backdrop-blur sm:px-5">
        <button
          type="button"
          onClick={() => navigate('/chats')}
          aria-label="Back to chats"
          className="rounded-full p-1.5 text-neutral-600 transition hover:bg-neutral-100 hover:text-neutral-900"
        >
          <ArrowLeft className="h-5 w-5" />
        </button>

        <Avatar
          name={otherUser?.name}
          image={otherUser?.image}
          size="sm"
        />

        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold text-neutral-900">
            {otherUser?.name ?? `Chat ${chatId}`}
          </p>
          <div className="flex items-center gap-1.5 text-xs">
            <span
              className={`h-2 w-2 rounded-full ${
                connected ? 'bg-emerald-500' : 'bg-amber-400'
              }`}
            />
            <span
              className={
                connected ? 'text-emerald-700' : 'text-neutral-500'
              }
            >
              {connected ? 'Online' : 'Reconnecting…'}
            </span>
          </div>
        </div>
      </header>

      {/* Messages */}
      <div className="flex-1 space-y-3 overflow-y-auto bg-neutral-50 px-4 py-5">
        {loading && (
          <div className="flex flex-col items-center justify-center gap-2 py-12 text-neutral-400">
            <Loader2 className="h-6 w-6 animate-spin text-accent" />
            <span className="text-xs">Loading conversation…</span>
          </div>
        )}

        {!loading && loadError && (
          <div
            role="alert"
            className="mx-auto max-w-sm rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-center text-sm text-rose-700"
          >
            {loadError}
          </div>
        )}

        {!loading && !loadError && messages.length === 0 && (
          <div className="py-12 text-center">
            <p className="text-sm font-medium text-neutral-500">
              No messages yet
            </p>
            <p className="mt-1 text-xs text-neutral-400">
              Send a message or photo to start the conversation.
            </p>
          </div>
        )}

        {messages.map((m) => {
          const mine = m.user.id === me?.id;

          return (
            <div
              key={m.id}
              className={`flex items-end gap-2 ${
                mine ? 'justify-end' : 'justify-start'
              }`}
            >
              {!mine && (
                <Avatar
                  name={m.user.name}
                  image={m.user.image}
                  size="xs"
                />
              )}

              <div
                className={`max-w-[75%] rounded-2xl px-3.5 py-2.5 text-sm shadow-xs motion-safe:animate-message-enter ${
                  mine
                      ? 'rounded-br-sm bg-accent-strong text-white'
                      : 'rounded-bl-sm border border-neutral-200/90 bg-surface text-neutral-800'
                }`}
              >
                {m.images && (
                  <img
                    src={mediaUrl(m.images) ?? undefined}
                    alt="Message attachment"
                    loading="lazy"
                    className="mb-2 max-h-64 w-full rounded-xl object-cover"
                  />
                )}

                {m.content && (
                  <p className="whitespace-pre-wrap break-words leading-relaxed">
                    {renderMessageContent(m.content, mine)}
                  </p>
                )}

                <p
                  className={`mt-1 text-right text-[10px] ${
                    mine ? 'text-white/75' : 'text-neutral-400'
                  }`}
                >
                  {timeAgo(m.createdAt)}
                </p>
              </div>
            </div>
          );
        })}

        <div ref={bottomRef} />
      </div>

      {/* Attachment preview strip */}
      {preview && (
        <div className="flex items-center justify-between border-t border-neutral-200 bg-neutral-50 px-4 py-2">
          <div className="flex items-center gap-2.5">
            <img
              src={preview}
              alt="Selected attachment preview"
              className="h-11 w-11 rounded-lg border border-neutral-200 object-cover"
            />
            <span className="max-w-[200px] truncate text-xs text-neutral-600">
              {image?.name ?? 'Attachment'}
            </span>
          </div>
          <button
            type="button"
            onClick={clearAttachment}
            aria-label="Remove attachment"
            className="rounded-full p-1 text-neutral-500 transition hover:bg-neutral-200/70 hover:text-neutral-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Message form */}
      <form
        onSubmit={handleSend}
        className="relative flex items-center gap-2 border-t border-neutral-200 bg-surface px-3 py-3 sm:px-4"
      >
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          onChange={pickImage}
          className="hidden"
        />

        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          disabled={sending}
          className="rounded-full p-2 text-neutral-500 transition hover:bg-neutral-100 hover:text-neutral-800 disabled:opacity-40"
          aria-label="Attach image"
        >
          <ImagePlus className="h-5 w-5" />
        </button>

        {sendError && (
          <p
            role="alert"
            className="absolute bottom-full left-0 right-0 border-t border-rose-200 bg-rose-50 px-3 py-2 text-center text-xs text-rose-700"
          >
            {sendError}
          </p>
        )}

        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Message..."
          aria-label="Message"
          className="flex-1 rounded-full border border-neutral-200 bg-neutral-50/70 px-4 py-2.5 text-sm text-neutral-900 placeholder:text-neutral-400 transition focus:border-accent/50 focus:bg-surface focus:outline-none focus:ring-4 focus:ring-blue-500/10"
        />

        <button
          type="submit"
          disabled={sending || (!text.trim() && !image)}
          className="flex h-10 w-10 items-center justify-center rounded-full bg-accent-strong text-white transition hover:bg-blue-700 disabled:bg-neutral-200 disabled:text-neutral-400"
          aria-label="Send message"
        >
          {sending ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Send className="h-4 w-4" />
          )}
        </button>
      </form>
    </div>
  );
}