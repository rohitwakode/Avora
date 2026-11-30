
import { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  ImagePlus,
  Loader2,
  Send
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

function mergeMessages(
  previous: ChatMessage[],
  incoming: ChatMessage[]
): ChatMessage[] {

  const messageMap = new Map<number, ChatMessage>();

  previous.forEach((message) => {
    messageMap.set(message.id, message);
  });

  incoming.forEach((message) => {
    messageMap.set(message.id, message);
  });

  return Array.from(messageMap.values()).sort(
    (a, b) => a.id - b.id
  );
}

export default function ChatRoom() {

  const navigate = useNavigate();

  const { id } = useParams<{ id: string }>();

  const chatId = Number(id);

  const validChatId =
    Number.isInteger(chatId) && chatId > 0;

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

  // Load previous messages using REST API
  useEffect(() => {

    let active = true;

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
          setMessages((previous) =>
            mergeMessages(previous, list)
          );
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


  // Subscribe to real-time messages
  useEffect(() => {

    if (!validChatId || !connected || !stompClient.connected) {
      return;
    }

    let active = true;

    const subscription = stompClient.subscribe(
      `/topic/chat/${chatId}`,

      (response) => {

        if (!active) return;

        try {

          const newMessage: ChatMessage =
            JSON.parse(response.body);

          setMessages((previous) =>
            mergeMessages(previous, [newMessage])
          );

        } catch (error) {

          console.error(
            'Could not process incoming message:',
            error
          );

        }

      }
    );

    // Synchronize messages after subscribing.
    // This also recovers messages missed during reconnection.
    getMessages(chatId)
      .then((list) => {

        if (active) {
          setMessages((previous) =>
            mergeMessages(previous, list)
          );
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


  // Auto scroll when messages arrive
  useEffect(() => {

    bottomRef.current?.scrollIntoView({
      behavior: 'smooth'
    });

  }, [messages.length]);


  // Clean up image preview
  useEffect(() => {

    return () => {

      if (preview) {
        URL.revokeObjectURL(preview);
      }

    };

  }, [preview]);


  // Send message
  async function handleSend(e: React.FormEvent) {

    e.preventDefault();

    const content = text.trim();

    if ((!content && !image) || sending) return;

    if (!connected || !stompClient.connected) {

      setSendError(
        'Not connected. Please wait for reconnection.'
      );

      return;
    }

    setSending(true);
    setSendError('');

    try {

      // Image messages continue using REST API
      if (image) {

        const created = await sendMessage(
          chatId,
          content,
          image
        );

        // Add sender's message locally.
        // Duplicate WebSocket broadcasts are automatically ignored.
        setMessages((previous) =>
          mergeMessages(previous, [created])
        );

      } else {

        // Text messages use WebSocket
        stompClient.publish({

          destination: '/app/chat.send',

          body: JSON.stringify({
            chat_id: chatId,
            message: content
          })

        });

      }

      setText('');

      setImage(null);

      setPreview(null);

      if (fileRef.current) {
        fileRef.current.value = '';
      }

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


  // Select image
  function pickImage(
    e: React.ChangeEvent<HTMLInputElement>
  ) {

    const file = e.target.files?.[0] ?? null;

    setImage(file);

    setPreview(
      file ? URL.createObjectURL(file) : null
    );

  }


  const otherUser = messages.find(
    (m) => m.user.id !== me?.id
  )?.user;


  return (

    <div className="mx-auto flex h-[calc(100vh-8rem)] max-w-3xl flex-col border-x border-neutral-200/80 bg-white shadow-[0_8px_30px_rgba(0,0,0,0.04)] md:h-screen">

      {/* Header */}

      <header className="flex items-center gap-3 border-b border-neutral-200/80 bg-white px-5 py-4">

        <button
          type="button"
          onClick={() => navigate('/chats')}
          aria-label="Back"
        >
          <ArrowLeft className="h-5 w-5 text-neutral-600" />
        </button>

        <Avatar
          name={otherUser?.name}
          image={otherUser?.image}
          size="sm"
        />

        <span className="font-semibold text-sm">
          {otherUser?.name ?? `Chat ${chatId}`}
        </span>

        <span
          className={`ml-auto text-xs ${
            connected ? 'text-green-600' : 'text-neutral-400'
          }`}
        >
          {connected ? 'Online' : 'Connecting...'}
        </span>

      </header>


      {/* Messages */}

      <div className="flex-1 space-y-3 overflow-y-auto bg-[#f5f5f7] px-4 py-5">

        {loading && (

          <div className="py-8 text-center text-neutral-400">

            <Loader2 className="mx-auto h-6 w-6 animate-spin" />

          </div>

        )}

        {!loading && loadError && (

          <p
            role="alert"
            className="mx-auto max-w-sm rounded-lg bg-rose-50 px-3 py-2 text-center text-sm text-rose-700"
          >
            {loadError}
          </p>

        )}

        {!loading && !loadError && messages.length === 0 && (

          <p className="py-8 text-center text-sm text-neutral-400">
            No messages yet. Say hi.
          </p>

        )}

        {messages.map((m) => {

          const mine = m.user.id === me?.id;

          return (

            <div
              key={m.id}
              className={`flex ${
                mine ? 'justify-end' : 'justify-start'
              }`}
            >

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
                    className="mb-1.5 max-h-60 rounded-lg object-cover"
                  />

                )}

                {m.content && (

                  <p className="whitespace-pre-wrap break-words">
                    {m.content}
                  </p>

                )}

                <p
                  className={`mt-1 text-[10px] ${
                    mine ? 'text-white/70' : 'text-neutral-400'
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


      {/* Message form */}

      <form
        onSubmit={handleSend}
        className="relative flex items-center gap-2 border-t border-neutral-200 bg-white px-3 py-3"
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
          className="p-2 text-neutral-500 hover:text-neutral-800"
          aria-label="Attach image"
        >
          <ImagePlus className="h-5 w-5" />
        </button>

        {sendError && (

          <p
            role="alert"
            className="absolute bottom-full left-0 right-0 bg-rose-50 px-3 py-2 text-center text-xs text-rose-700"
          >
            {sendError}
          </p>

        )}

        {preview && (

          <img
            src={preview}
            alt="preview"
            className="h-9 w-9 rounded object-cover"
          />

        )}

        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Message..."
          className="flex-1 rounded-full border border-neutral-200 bg-white px-4 py-2.5 text-sm focus:border-[#0071e3]/40 focus:outline-none focus:ring-4 focus:ring-blue-500/10"
        />

        <button
          type="submit"
          disabled={
            sending ||
            (!text.trim() && !image) ||
            !connected
          }
          className="p-2 text-[#0071e3] disabled:opacity-40"
          aria-label="Send"
        >
          {sending
            ? <Loader2 className="h-5 w-5 animate-spin" />
            : <Send className="h-5 w-5" />
          }
        </button>

      </form>

    </div>

  );

}
