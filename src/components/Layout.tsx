import { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { Home, Film, PlusSquare, MessageCircle, User as UserIcon, Search, Camera } from 'lucide-react';
import Avatar from '@/components/Avatar';
import { getAllUsers, getChats } from '@/lib/api';
import { useSocket } from '@/context/SocketContext';
import type { MessRes, UserRes } from '@/lib/types';

const navItems = [
  { to: '/', icon: Home, label: 'Feed' },
  { to: '/reels', icon: Film, label: 'Reels' },
  { to: '/create', icon: PlusSquare, label: 'Create' },
  { to: '/chats', icon: MessageCircle, label: 'Chats' },
  { to: '/profile', icon: UserIcon, label: 'Profile' },
];

interface LayoutProps {
  me: UserRes | null;
}

export default function Layout({ me }: LayoutProps) {
  const navigate = useNavigate();
  const location = useLocation();
  const { connected, stompClient } = useSocket();
  const [search, setSearch] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [users, setUsers] = useState<UserRes[]>([]);
  const [unreadChatIds, setUnreadChatIds] = useState<Set<number>>(new Set());
  const [messageToast, setMessageToast] = useState<MessRes | null>(null);
  const [messageToastChatId, setMessageToastChatId] = useState<number | null>(null);
  const [activeChatId, setActiveChatId] = useState<number | null>(null);
  const [chatIds, setChatIds] = useState<number[]>([]);

  useEffect(() => {
    getAllUsers()
      .then((allUsers) => setUsers(allUsers.filter((user) => user.id !== me?.id)))
      .catch(() => setUsers([]));
  }, [me?.id]);

  useEffect(() => {
    let active = true;
    getChats()
      .then((chats) => {
        if (active) {
          setChatIds(chats.map((chat) => chat.id));
        }
      })
      .catch((error) => {
        if (active) console.error('Could not load chats for message alerts:', error);
      });
    return () => {
      active = false;
    };
  }, [me?.id]);

  useEffect(() => {
    const match = location.pathname.match(/^\/chats\/(\d+)/);
    const chatId = match ? Number(match[1]) : null;
    setActiveChatId(chatId);
    if (chatId) {
      setUnreadChatIds((previous) => {
        const next = new Set(previous);
        next.delete(chatId);
        return next;
      });
      setMessageToast(null);
      setMessageToastChatId(null);
    }
  }, [location.pathname]);

  useEffect(() => {
    if (!messageToast) return;
    const timeout = window.setTimeout(() => {
      setMessageToast(null);
      setMessageToastChatId(null);
    }, 6000);
    return () => window.clearTimeout(timeout);
  }, [messageToast]);

  useEffect(() => {
    if (!connected || !stompClient.connected) return;

    function handleIncomingMessage(responseBody: string, fallbackChatId?: number) {
      try {
        const message = JSON.parse(responseBody) as MessRes & { chatId?: number; chat_id?: number };
        if (message.user.id === me?.id) return;
        const chatId = fallbackChatId ?? message.chatId ?? message.chat_id;
        if (!chatId) return;

        if (activeChatId !== chatId) {
          setUnreadChatIds((previous) => new Set(previous).add(chatId));
          setMessageToast(message);
          setMessageToastChatId(chatId);

        }
      } catch (error) {
        console.error('Could not process incoming message:', error);
      }
    }

    const topicSubscriptions = chatIds
      .filter((chatId) => chatId !== activeChatId)
      .map((chatId) =>
      stompClient.subscribe(`/topic/chat/${chatId}`, (response) =>
        handleIncomingMessage(response.body, chatId)
      )
    );

    return () => {
      topicSubscriptions.forEach((subscription) => subscription.unsubscribe());
    };
  }, [activeChatId, chatIds, connected, me?.id, stompClient]);

  const suggestions = users
    .filter((user) => !search.trim() || user.name.toLowerCase().includes(search.trim().toLowerCase()))
    .slice(0, 8);

  function openProfile(userId: number) {
    setSearch('');
    setSearchFocused(false);
    navigate(`/profile/${userId}`);
  }

  const unreadMessageCount = unreadChatIds.size;

  return (
    <div className="min-h-screen bg-transparent text-neutral-900">
      <header className="sticky top-0 z-40 border-b border-neutral-200 bg-surface/70 pt-[env(safe-area-inset-top)] backdrop-blur-xl md:hidden">
        <div className="flex h-14 items-center justify-between px-5">
          <span className="text-lg font-black tracking-[0.24em]">
            AVORA<span className="text-accent">.</span>
          </span>
          <div className="flex items-center gap-1">
            <button type="button" onClick={() => navigate('/create')} aria-label="Create a post" className="rounded-full p-2 text-accent hover:bg-neutral-100">
              <Camera className="h-5 w-5" />
            </button>
          </div>
        </div>
      </header>

      <div className="flex">
        <aside className="sticky top-0 z-40 hidden h-screen w-[76px] shrink-0 flex-col border-r border-neutral-200/80 bg-surface/90 px-3 py-5 backdrop-blur-xl md:flex xl:w-[245px] xl:px-3">
          <button
            type="button"
            onClick={() => navigate('/')}
            className="mb-8 flex h-12 w-full items-center justify-center rounded-xl text-lg font-black tracking-[0.2em] xl:justify-start xl:px-3"
            aria-label="AVORA home"
          >
            <span className="xl:hidden text-accent">A</span>
            <span className="hidden xl:inline">AVORA<span className="text-accent">.</span></span>
          </button>
          <nav className="flex flex-1 flex-col gap-2">
            {navItems.map(({ to, icon: Icon, label }) => (
              <NavLink
                key={to}
                to={to}
                end={to === '/'}
                className={({ isActive }) =>
                  `flex h-12 w-full items-center justify-center gap-4 rounded-xl transition-colors xl:justify-start xl:px-3 ${
                    isActive
                      ? 'bg-blue-50 font-semibold text-accent ring-1 ring-blue-100'
                      : 'text-neutral-700 hover:bg-neutral-50'
                  }`
                }
                aria-label={label}
                title={label}
              >
                <span className="relative">
                  <Icon className="h-6 w-6 shrink-0" strokeWidth={2} />
                  {to === '/chats' && unreadMessageCount > 0 && (
                    <span className="absolute -right-2 -top-2 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-500 px-1 text-[9px] font-bold text-white">
                      {unreadMessageCount > 99 ? '99+' : unreadMessageCount}
                    </span>
                  )}
                </span>
                <span className="hidden text-base xl:inline">{label}</span>
              </NavLink>
            ))}
          </nav>
          {me && (
            <button
              type="button"
              onClick={() => navigate('/profile')}
              className="flex h-12 w-full items-center justify-center gap-4 rounded-xl text-left font-normal hover:bg-neutral-50 xl:justify-start xl:px-3"
              aria-label={`${me.name}'s profile`}
            >
              <Avatar name={me.name} image={me.image} size="sm" />
              <span className="hidden truncate text-base xl:inline" title={me.name}>{me.name}</span>
            </button>
          )}
        </aside>

        <main className="min-w-0 flex-1 bg-transparent pb-[calc(5.25rem+env(safe-area-inset-bottom))] md:pb-0">
          {!location.pathname.startsWith('/chats') && (
            <header className="sticky top-0 z-30 hidden h-[72px] items-center justify-center border-b border-neutral-200/80 bg-surface/80 px-6 backdrop-blur-xl md:flex">
              <div className="relative w-full max-w-[360px]">
                <Search className="absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-neutral-400" />
                <input
                  type="search"
                  placeholder="Search people"
                  value={search}
                  onFocus={() => setSearchFocused(true)}
                  onBlur={() => setSearchFocused(false)}
                  onChange={(event) => setSearch(event.target.value)}
                  className="h-11 w-full rounded-full border border-neutral-200/80 bg-neutral-100/80 pl-12 pr-4 text-sm outline-none transition focus:border-accent/40 focus:bg-surface focus:ring-4 focus:ring-blue-500/10"
                />
                {searchFocused && (
                  <div
                    className="absolute left-0 right-0 top-[52px] z-50 rounded-2xl border border-neutral-200 bg-surface p-2 shadow-xl"
                    onMouseDown={(event) => event.preventDefault()}
                  >
                    <p className="px-3 py-2 text-xs font-semibold uppercase tracking-wide text-neutral-400">
                      {search.trim() ? 'People' : 'Suggested people'}
                    </p>
                    {suggestions.length === 0 ? (
                      <p className="px-3 py-2 text-sm text-neutral-400">No users found.</p>
                    ) : (
                      suggestions.map((user) => (
                        <button
                          key={user.id}
                          type="button"
                          onClick={() => openProfile(user.id)}
                          className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left hover:bg-neutral-50"
                        >
                          <Avatar name={user.name} image={user.image} size="sm" />
                          <span className="truncate text-sm font-medium">{user.name}</span>
                        </button>
                      ))
                    )}
                  </div>
                )}
              </div>
              <button
                type="button"
                onClick={() => navigate('/chats')}
                className="absolute right-6 hidden items-center gap-2 text-sm font-semibold text-neutral-700 lg:flex"
              >
                <MessageCircle className="h-5 w-5" />
                Messages
              </button>
            </header>
          )}
          <div className="mx-auto max-w-[1400px] motion-safe:animate-page-enter">
            <Outlet context={{ unreadChatIds }} />
          </div>
        </main>
      </div>

      {messageToast && !activeChatId && (
        <button
          type="button"
          onClick={() => {
            if (messageToastChatId) navigate(`/chats/${messageToastChatId}`);
            setMessageToast(null);
          }}
          className="fixed bottom-24 left-1/2 z-[60] flex w-[calc(100%-1.5rem)] max-w-sm -translate-x-1/2 items-center gap-3 rounded-2xl border border-neutral-200 bg-surface p-3 text-left shadow-[0_12px_36px_rgba(0,0,0,0.12)] motion-safe:animate-toast-enter md:bottom-6 md:left-auto md:right-6 md:translate-x-0"
        >
          <Avatar name={messageToast.user.name} image={messageToast.user.image} size="sm" />
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold text-neutral-900">{messageToast.user.name}</p>
            <p className="truncate text-sm text-neutral-600">
              {messageToast.content || 'Sent you an attachment'}
            </p>
          </div>
          <MessageCircle className="h-5 w-5 shrink-0 text-accent" />
        </button>
      )}

      {/* Bottom nav (mobile) */}
      <nav className="fixed inset-x-0 bottom-0 z-40 rounded-t-2xl border border-neutral-200/80 bg-surface/95 px-2 pt-2 pb-[calc(0.75rem+env(safe-area-inset-bottom))] shadow-[0_8px_30px_rgba(0,0,0,0.12)] backdrop-blur-xl md:hidden">
        <div className="flex h-16 items-center justify-around">
          {navItems.map(({ to, icon: Icon, label }) => (
            <NavLink
              key={to}
              to={to}
              end={to === '/'}
              className={({ isActive }) =>
                `flex min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-xl py-2 transition-colors ${isActive ? 'bg-blue-50 text-accent' : 'text-neutral-500'}`
              }
              aria-label={label}
            >
              <span className="relative">
                <Icon className="h-5 w-5" strokeWidth={1.8} />
                {to === '/chats' && unreadMessageCount > 0 && (
                  <span className="absolute -right-2 -top-2 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-500 px-1 text-[9px] font-bold text-white">
                    {unreadMessageCount > 99 ? '99+' : unreadMessageCount}
                  </span>
                )}
              </span>
              <span className="text-[10px] font-medium">{label}</span>
            </NavLink>
          ))}
        </div>
      </nav>
    </div>
  );
}
