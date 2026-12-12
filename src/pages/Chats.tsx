import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useOutletContext } from 'react-router-dom';
import {
  ArrowRight,
  Loader2,
  MessageCircle,
  RefreshCw,
  Search,
  Sparkles,
  UserPlus,
  X,
} from 'lucide-react';

import Avatar from '@/components/Avatar';
import { createChat, getAllUsers, getChats, getMe } from '@/lib/api';
import type { ChatRes, UserRes } from '@/lib/types';
import { timeAgo } from '@/lib/time';

type OutletContext = {
  unreadChatIds: Set<number>;
};

type FilterTab = 'all' | 'unread';

export default function Chats() {
  const navigate = useNavigate();
  const { unreadChatIds } = useOutletContext<OutletContext>();
  const searchInputRef = useRef<HTMLInputElement>(null);

  const [chats, setChats] = useState<ChatRes[]>([]);
  const [users, setUsers] = useState<UserRes[]>([]);
  const [currentUserId, setCurrentUserId] = useState<number>();

  const [search, setSearch] = useState('');
  const [filterTab, setFilterTab] = useState<FilterTab>('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [startError, setStartError] = useState('');
  const [startingUserId, setStartingUserId] = useState<number | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');

    try {
      const [chatList, userList, me] = await Promise.all([
        getChats(),
        getAllUsers(),
        getMe().catch(() => null),
      ]);

      setChats(chatList);
      setCurrentUserId(me?.id);
      setUsers(me ? userList.filter((u) => u.id !== me.id) : userList);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Could not load conversations.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  // Quick keyboard shortcut: '/' to focus search
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.key === '/' &&
        document.activeElement?.tagName !== 'INPUT' &&
        document.activeElement?.tagName !== 'TEXTAREA'
      ) {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Enrich chats with resolved participant info & last message metadata
  const enrichedChats = useMemo(() => {
    return chats.map((chat) => {
      const lastMessage = chat.messages[chat.messages.length - 1];
      const otherUser =
        chat.messages.find((m) => m.user.id !== currentUserId)?.user ??
        (lastMessage?.user.id !== currentUserId ? lastMessage?.user : undefined);

      const isSentByMe =
        lastMessage !== undefined &&
        currentUserId !== undefined &&
        lastMessage.user.id === currentUserId;

      return {
        ...chat,
        lastMessage,
        otherUser,
        isSentByMe,
        isUnread: unreadChatIds.has(chat.id),
      };
    });
  }, [chats, currentUserId, unreadChatIds]);

  const normalizedSearch = search.trim().toLowerCase();

  // Filter existing conversations by tab + search query
  const filteredChats = useMemo(() => {
    return enrichedChats.filter((chat) => {
      if (filterTab === 'unread' && !chat.isUnread) return false;
      if (!normalizedSearch) return true;

      const nameMatch = chat.otherUser?.name
        .toLowerCase()
        .includes(normalizedSearch);
      const messageMatch = chat.lastMessage?.content
        ?.toLowerCase()
        .includes(normalizedSearch);

      return Boolean(nameMatch || messageMatch);
    });
  }, [enrichedChats, filterTab, normalizedSearch]);

  // Filter people who match search (and aren't already shown in filteredChats)
  const existingParticipantIds = useMemo(() => {
    const ids = new Set<number>();
    enrichedChats.forEach((c) => {
      if (c.otherUser?.id) ids.add(c.otherUser.id);
    });
    return ids;
  }, [enrichedChats]);

  const filteredNewUsers = useMemo(() => {
    if (!normalizedSearch) return [];
    return users.filter(
      (user) =>
        !existingParticipantIds.has(user.id) &&
        user.name.toLowerCase().includes(normalizedSearch)
    );
  }, [users, existingParticipantIds, normalizedSearch]);

  const unreadCount = useMemo(
    () => enrichedChats.filter((c) => c.isUnread).length,
    [enrichedChats]
  );

  const startChat = useCallback(
    async (userId: number) => {
      if (startingUserId !== null) return;

      setStartingUserId(userId);
      setStartError('');

      try {
        const conversation = await createChat(userId);
        setSearch('');
        navigate(`/chats/${conversation.id}`);
      } catch (err) {
        setStartError(
          err instanceof Error
            ? err.message
            : 'Could not start conversation. Please try again.'
        );
      } finally {
        setStartingUserId(null);
      }
    },
    [startingUserId, navigate]
  );

  const clearSearch = () => {
    setSearch('');
    setStartError('');
    searchInputRef.current?.focus();
  };

  if (loading) {
    return (
      <main
        className="mx-auto max-w-3xl px-4 py-8 sm:px-6"
        aria-label="Loading conversations"
      >
        <div className="mb-7 flex items-center justify-between">
          <div className="space-y-2">
            <div className="h-8 w-36 animate-pulse rounded-xl bg-neutral-200" />
            <div className="h-4 w-56 animate-pulse rounded-lg bg-neutral-100" />
          </div>
          <div className="h-11 w-11 animate-pulse rounded-2xl bg-neutral-100" />
        </div>

        <div className="mb-6 h-12 animate-pulse rounded-2xl bg-neutral-100" />

        <div className="divide-y divide-neutral-100 rounded-3xl border border-neutral-200/80 bg-surface p-2 shadow-sm">
          {Array.from({ length: 5 }).map((_, index) => (
            <div key={index} className="flex items-center gap-3.5 p-3.5">
              <div className="h-12 w-12 shrink-0 animate-pulse rounded-full bg-neutral-200" />
              <div className="flex-1 space-y-2.5">
                <div className="flex justify-between">
                  <div className="h-3.5 w-32 animate-pulse rounded bg-neutral-200" />
                  <div className="h-3 w-12 animate-pulse rounded bg-neutral-100" />
                </div>
                <div className="h-3 w-3/4 animate-pulse rounded bg-neutral-100" />
              </div>
            </div>
          ))}
        </div>

        <span className="sr-only" role="status">
          Loading conversations...
        </span>
      </main>
    );
  }

  if (error) {
    return (
      <main className="mx-auto max-w-3xl px-4 py-20 text-center">
        <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-rose-50 text-rose-500">
          <MessageCircle className="h-7 w-7" />
        </div>

        <h2 className="text-lg font-semibold text-neutral-900">
          Couldn't load your messages
        </h2>

        <p className="mx-auto mt-1.5 max-w-sm text-sm text-neutral-500" role="alert">
          {error}
        </p>

        <button
          type="button"
          onClick={() => void loadData()}
          className="mt-6 inline-flex items-center gap-2 rounded-full bg-accent-strong px-6 py-2.5 text-sm font-medium text-white shadow-sm transition hover:bg-blue-700 active:scale-[0.99]"
        >
          <RefreshCw className="h-4 w-4" />
          Try again
        </button>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-3xl px-4 py-8 sm:px-6">
      {/* Header */}
      <header className="mb-6 flex items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-3xl font-semibold tracking-tight text-neutral-900">
              Messages
            </h1>
            {unreadCount > 0 && (
              <span className="inline-flex items-center rounded-full bg-accent-strong px-2.5 py-0.5 text-xs font-semibold text-white">
                {unreadCount} new
              </span>
            )}
          </div>
          <p className="mt-1 text-sm text-neutral-500">
            Your conversations and contacts, all in one place.
          </p>
        </div>

        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-blue-50 text-accent ring-1 ring-blue-100">
          <MessageCircle className="h-5 w-5" />
        </div>
      </header>

      {/* Search Bar */}
      <section className="relative mb-5">
        <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />

        <input
          ref={searchInputRef}
          type="search"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setStartError('');
          }}
          onKeyDown={(e) => {
            if (e.key === 'Escape' && search) {
              clearSearch();
            }
          }}
          placeholder="Search conversations or start a new chat..."
          aria-label="Search conversations or people"
          className="w-full rounded-2xl border border-neutral-200/90 bg-surface py-3.5 pl-11 pr-14 text-sm text-neutral-900 shadow-sm outline-none transition placeholder:text-neutral-400 focus:border-accent focus:ring-4 focus:ring-blue-500/10"
        />

        {search.length > 0 ? (
          <button
            type="button"
            onClick={clearSearch}
            aria-label="Clear search"
            className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full p-1.5 text-neutral-400 transition hover:bg-neutral-100 hover:text-neutral-700"
          >
            <X className="h-4 w-4" />
          </button>
        ) : (
          <kbd className="pointer-events-none absolute right-3.5 top-1/2 hidden -translate-y-1/2 rounded-md border border-neutral-200 bg-neutral-50 px-1.5 py-0.5 text-[11px] font-medium text-neutral-400 sm:inline-block">
            /
          </kbd>
        )}
      </section>

      {/* New People Search Results */}
      {normalizedSearch && (
        <section
          className="mb-6 overflow-hidden rounded-2xl border border-neutral-200/90 bg-surface shadow-sm"
          aria-label="Start new conversation"
        >
          <div className="flex items-center justify-between border-b border-neutral-100 bg-neutral-50/60 px-4 py-2.5">
            <p className="text-xs font-semibold uppercase tracking-wider text-neutral-500">
              Start a new chat
            </p>
            <span className="text-xs text-neutral-400">
              {filteredNewUsers.length} found
            </span>
          </div>

          {startError && (
            <p role="alert" className="bg-rose-50 px-4 py-2.5 text-xs font-medium text-rose-600">
              {startError}
            </p>
          )}

          {filteredNewUsers.length === 0 ? (
            <p className="px-4 py-6 text-center text-sm text-neutral-400">
              No new people matching "{search.trim()}".
            </p>
          ) : (
            <div className="divide-y divide-neutral-100 p-1.5">
              {filteredNewUsers.map((user) => {
                const isStarting = startingUserId === user.id;
                const isDisabled = startingUserId !== null;

                return (
                  <button
                    key={user.id}
                    type="button"
                    onClick={() => void startChat(user.id)}
                    disabled={isDisabled}
                    className="group flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition hover:bg-blue-50/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    <Avatar name={user.name} image={user.image} size="sm" />

                    <span className="min-w-0 flex-1 truncate text-sm font-medium text-neutral-800 group-hover:text-accent">
                      {user.name}
                    </span>

                    {isStarting ? (
                      <Loader2 className="h-4 w-4 animate-spin text-accent" />
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-full bg-neutral-100 px-2.5 py-1 text-xs font-medium text-neutral-600 transition group-hover:bg-accent-strong group-hover:text-white">
                        <UserPlus className="h-3 w-3" />
                        Message
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* Conversations List */}
      <section>
        <div className="mb-3 flex items-center justify-between gap-2 px-1">
          {/* Filter Pills */}
          <div className="inline-flex rounded-xl bg-neutral-100/90 p-1" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={filterTab === 'all'}
              onClick={() => setFilterTab('all')}
              className={`rounded-lg px-3 py-1 text-xs font-semibold transition ${
                filterTab === 'all'
                  ? 'bg-surface text-neutral-900 shadow-xs'
                  : 'text-neutral-500 hover:text-neutral-800'
              }`}
            >
              All ({chats.length})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={filterTab === 'unread'}
              onClick={() => setFilterTab('unread')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1 text-xs font-semibold transition ${
                filterTab === 'unread'
                  ? 'bg-surface text-neutral-900 shadow-xs'
                  : 'text-neutral-500 hover:text-neutral-800'
              }`}
            >
              Unread
              {unreadCount > 0 && (
                <span className="rounded-full bg-blue-100 px-1.5 py-0.2 text-[10px] font-bold text-accent">
                  {unreadCount}
                </span>
              )}
            </button>
          </div>

          {normalizedSearch && (
            <span className="text-xs text-neutral-400">
              Showing {filteredChats.length} of {chats.length}
            </span>
          )}
        </div>

        <div className="overflow-hidden rounded-3xl border border-neutral-200/80 bg-surface shadow-[0_8px_30px_rgba(0,0,0,0.05)]">
          {filteredChats.length === 0 ? (
            <div className="px-6 py-16 text-center">
              <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-neutral-100 text-neutral-400">
                {filterTab === 'unread' ? (
                  <Sparkles className="h-6 w-6 text-accent" />
                ) : (
                  <MessageCircle className="h-6 w-6" />
                )}
              </div>

              <h3 className="text-base font-semibold text-neutral-800">
                {filterTab === 'unread'
                  ? "You're all caught up"
                  : normalizedSearch
                  ? 'No matching conversations'
                  : 'No conversations yet'}
              </h3>

              <p className="mx-auto mt-1.5 max-w-xs text-sm leading-relaxed text-neutral-500">
                {filterTab === 'unread'
                  ? 'No unread messages right now.'
                  : normalizedSearch
                  ? `No existing chats matched "${search.trim()}".`
                  : 'Search for someone above to start your first conversation.'}
              </p>

              {filterTab === 'unread' && chats.length > 0 && (
                <button
                  type="button"
                  onClick={() => setFilterTab('all')}
                  className="mt-4 rounded-full bg-neutral-100 px-4 py-1.5 text-xs font-semibold text-neutral-700 transition hover:bg-neutral-200"
                >
                  View all conversations
                </button>
              )}
            </div>
          ) : (
            <div className="divide-y divide-neutral-100">
              {filteredChats.map((chat) => {
                const { lastMessage, otherUser, isSentByMe, isUnread } = chat;
                const displayName = otherUser?.name ?? `Chat #${chat.id}`;

                return (
                  <button
                    key={chat.id}
                    type="button"
                    onClick={() => navigate(`/chats/${chat.id}`)}
                    aria-label={`${displayName}${isUnread ? ', unread message' : ''}`}
                    className={`group relative flex w-full items-center gap-3.5 px-4 py-4 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent sm:px-5 ${
                      isUnread
                        ? 'bg-blue-50/40 hover:bg-blue-50/75'
                        : 'hover:bg-neutral-50/90'
                    }`}
                  >
                    {/* Unread left accent bar */}
                    {isUnread && (
                      <span
                        aria-hidden="true"
                        className="absolute bottom-3 left-0 top-3 w-1 rounded-r-full bg-accent-strong"
                      />
                    )}

                    <div className="relative shrink-0">
                      <Avatar
                        name={otherUser?.name}
                        image={otherUser?.image}
                        size="md"
                      />

                      {isUnread && (
                        <span className="absolute -right-0.5 -top-0.5 h-3 w-3 rounded-full border-2 border-surface bg-accent-strong" />
                      )}
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="mb-1 flex items-center justify-between gap-3">
                        <p
                          className={`truncate text-sm ${
                            isUnread
                              ? 'font-bold text-neutral-900'
                              : 'font-semibold text-neutral-800'
                          }`}
                        >
                          {displayName}
                        </p>

                        {lastMessage?.createdAt && (
                          <span
                            className={`shrink-0 text-xs ${
                              isUnread
                                ? 'font-semibold text-accent'
                                : 'text-neutral-400'
                            }`}
                          >
                            {timeAgo(lastMessage.createdAt)}
                          </span>
                        )}
                      </div>

                      <p
                        className={`truncate text-sm ${
                          isUnread
                            ? 'font-medium text-neutral-800'
                            : 'text-neutral-500'
                        }`}
                      >
                        {lastMessage?.content ? (
                          <>
                            {isSentByMe && (
                              <span className="font-normal text-neutral-400">
                                You:{' '}
                              </span>
                            )}
                            {lastMessage.content}
                          </>
                        ) : (
                          <span className="italic text-neutral-400">
                            No messages yet — say hello
                          </span>
                        )}
                      </p>
                    </div>

                    <ArrowRight className="h-4 w-4 shrink-0 text-neutral-300 opacity-0 transition-all group-hover:translate-x-0.5 group-hover:text-neutral-500 group-hover:opacity-100" />
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </section>
    </main>
  );
}