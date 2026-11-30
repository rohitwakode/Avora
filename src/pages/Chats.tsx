import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Loader2, MessageCircle, Search } from 'lucide-react';
import Avatar from '@/components/Avatar';
import { createChat, getAllUsers, getChats, getMe } from '@/lib/api';
import type { ChatRes, UserRes } from '@/lib/types';
import { timeAgo } from '@/lib/time';

export default function Chats() {
  const navigate = useNavigate();
  const [chats, setChats] = useState<ChatRes[]>([]);
  const [users, setUsers] = useState<UserRes[]>([]);
  const [currentUserId, setCurrentUserId] = useState<number>();
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [refreshError, setRefreshError] = useState('');
  const [startError, setStartError] = useState('');
  const [startingUserId, setStartingUserId] = useState<number | null>(null);

  useEffect(() => {
    let active = true;
    let refreshTimer: number | undefined;

    async function refreshChats() {
      try {
        const chatList = await getChats();
        if (active) {
          setChats(chatList);
          setRefreshError('');
        }
      } catch (err) {
        if (active) {
          setRefreshError(err instanceof Error ? err.message : 'Could not refresh chats');
        }
      } finally {
        if (active) {
          refreshTimer = window.setTimeout(() => void refreshChats(), 5000);
        }
      }
    }

    async function load() {
      try {
        const [chatList, userList, me] = await Promise.all([
          getChats(),
          getAllUsers(),
          getMe().catch(() => null),
        ]);
        if (!active) return;
        setChats(chatList);
        setCurrentUserId(me?.id);
        setUsers(me ? userList.filter((user) => user.id !== me.id) : userList);
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : 'Could not load chats');
      } finally {
        if (active) {
          setLoading(false);
          refreshTimer = window.setTimeout(() => void refreshChats(), 5000);
        }
      }
    }
    void load();
    return () => {
      active = false;
      if (refreshTimer !== undefined) window.clearTimeout(refreshTimer);
    };
  }, []);

  async function startChat(userId: number) {
    if (startingUserId !== null) return;
    setStartingUserId(userId);
    setStartError('');
    try {
      const conversation = await createChat(userId);
      setSearch('');
      navigate(`/chats/${conversation.id}`);
    } catch (err) {
      setStartError(err instanceof Error ? err.message : 'Could not start conversation.');
    } finally {
      setStartingUserId(null);
    }
  }

  const filteredUsers = users.filter((u) =>
    u.name.toLowerCase().includes(search.trim().toLowerCase())
  );

  if (loading) {
    return (
      <div className="flex items-center justify-center py-24 text-neutral-400">
        <Loader2 className="h-8 w-8 animate-spin" />
      </div>
    );
  }

  if (error) {
    return <p className="text-center text-sm text-neutral-500 py-16">{error}</p>;
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6">
      <h1 className="mb-7 text-3xl font-semibold tracking-tight text-[#1d1d1f]">Messages</h1>
      {refreshError && (
        <p role="alert" className="mb-4 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">
          Could not refresh chats: {refreshError}
        </p>
      )}

      <div className="relative mb-5">
        <Search className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400" />
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search people to start a chat"
          className="w-full rounded-full border border-neutral-200/80 bg-white py-3 pl-10 pr-5 text-sm shadow-sm focus:border-[#0071e3]/40 focus:outline-none focus:ring-4 focus:ring-blue-500/10"
        />
      </div>

      {search.length > 0 && (
        <div className="mb-6 rounded-2xl border border-neutral-200/80 bg-white p-4 shadow-sm">
          <p className="text-xs font-semibold text-neutral-400 uppercase tracking-wide px-1">
            People
          </p>
          {filteredUsers.length === 0 && (
            <p className="text-sm text-neutral-400 px-1">No people found.</p>
          )}
          {startError && (
            <p role="alert" className="px-1 py-2 text-sm text-rose-600">{startError}</p>
          )}
          {filteredUsers.map((u) => (
            <button
              key={u.id}
              type="button"
              onClick={() => startChat(u.id)}
              disabled={startingUserId !== null}
              className="flex w-full items-center gap-3 rounded-lg px-2 py-2 text-left transition-colors hover:bg-neutral-50"
            >
              <Avatar name={u.name} image={u.image} size="sm" />
              <span className="text-sm font-medium">{u.name}</span>
              <MessageCircle className="h-4 w-4 ml-auto text-neutral-400" />
            </button>
          ))}
        </div>
      )}

      <div className="space-y-1 rounded-3xl border border-neutral-200/80 bg-white p-2 shadow-[0_8px_30px_rgba(0,0,0,0.04)]">
        {chats.length === 0 && search.length === 0 && (
          <p className="text-sm text-neutral-400 py-8 text-center">
            No conversations yet. Search for someone to start chatting.
          </p>
        )}
        {chats.map((chat) => {
          const last = chat.messages[chat.messages.length - 1];
          const otherUser = chat.messages.find((message) => message.user.id !== currentUserId)?.user ?? last?.user;
          return (
            <button
              key={chat.id}
              type="button"
              onClick={() => navigate(`/chats/${chat.id}`)}
              className="flex w-full items-center gap-3 rounded-2xl px-4 py-4 text-left transition-colors hover:bg-neutral-50"
            >
              <Avatar name={otherUser?.name} image={otherUser?.image} size="md" />
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold truncate">
                  {otherUser?.name ?? `Chat ${chat.id}`}
                </p>
                <p className="text-sm text-neutral-500 truncate">
                  {last?.content || 'Start the conversation'}
                </p>
              </div>
              {last?.createdAt && (
                <span className="text-xs text-neutral-400 shrink-0">
                  {timeAgo(last.createdAt)}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
