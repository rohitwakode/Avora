import { useEffect, useRef, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { Home, Film, PlusSquare, MessageCircle, User as UserIcon, Search, Camera, Bell, CheckCheck, Heart, UserPlus } from 'lucide-react';
import Avatar from '@/components/Avatar';
import { getAllUsers, getChats, getNotifications, markAllNotificationsRead, markNotificationRead, mediaUrl } from '@/lib/api';
import { useSocket } from '@/context/SocketContext';
import { timeAgo } from '@/lib/time';
import type { MessRes, NotificationRes, UserRes } from '@/lib/types';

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
  const [notifications, setNotifications] = useState<NotificationRes[]>([]);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [notificationError, setNotificationError] = useState('');
  const [unreadChatIds, setUnreadChatIds] = useState<Set<number>>(new Set());
  const [messageToast, setMessageToast] = useState<MessRes | null>(null);
  const [messageToastChatId, setMessageToastChatId] = useState<number | null>(null);
  const [activeChatId, setActiveChatId] = useState<number | null>(null);
  const [chatIds, setChatIds] = useState<number[]>([]);
  const mobileNotificationRef = useRef<HTMLDivElement>(null);
  const desktopNotificationRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    getAllUsers()
      .then((allUsers) => setUsers(allUsers.filter((user) => user.id !== me?.id)))
      .catch(() => setUsers([]));
  }, [me?.id]);

  useEffect(() => {
    let active = true;
    Promise.all([getNotifications().catch(() => []), getChats().catch(() => [])])
      .then(([items, chats]) => {
        if (active) {
          setNotifications(items);
          setNotificationError('');
          setChatIds(chats.map((chat) => chat.id));
          const unread = new Set(
            chats
              .filter((chat) => chat.messages.some((message) => message.user.id !== me?.id))
              .map((chat) => chat.id)
          );
          setUnreadChatIds(unread);
        }
      })
      .catch((error) => {
        if (active) {
          setNotifications([]);
          setNotificationError(error instanceof Error ? error.message : 'Could not load notifications.');
        }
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

          if ('Notification' in window && Notification.permission === 'granted') {
            new Notification(`New message from ${message.user.name}`, {
              body: message.content || 'Sent you an attachment',
              icon: message.user.image ? mediaUrl(message.user.image) ?? undefined : undefined,
              tag: `chat-${chatId}`,
            });
          }
        }
      } catch (error) {
        console.error('Could not process incoming message:', error);
      }
    }

    const chatSubscription = stompClient.subscribe('/user/queue/messages', (response) =>
      handleIncomingMessage(response.body)
    );
    const topicSubscriptions = chatIds.map((chatId) =>
      stompClient.subscribe(`/topic/chat/${chatId}`, (response) =>
        handleIncomingMessage(response.body, chatId)
      )
    );

    const destinations = [
      `/user/queue/notifications`,
      `/topic/notifications/${me?.id ?? ''}`,
    ].filter((destination, index, all) => destination && all.indexOf(destination) === index);

    const subscriptions = destinations.map((destination) =>
      stompClient.subscribe(destination, (response) => {
        try {
          const incoming = JSON.parse(response.body) as NotificationRes;
          setNotifications((previous) => {
            const isDuplicate = previous.some((item) => String(item.id) === String(incoming.id));
            return isDuplicate ? previous : [incoming, ...previous];
          });
        } catch (error) {
          console.error('Could not process incoming notification:', error);
        }
      })
    );

    return () => {
      chatSubscription.unsubscribe();
      topicSubscriptions.forEach((subscription) => subscription.unsubscribe());
      subscriptions.forEach((subscription) => subscription.unsubscribe());
    };
  }, [activeChatId, chatIds, connected, me?.id, stompClient]);

  useEffect(() => {
    function closeNotifications(event: MouseEvent) {
      const target = event.target as Node;
      if (
        !mobileNotificationRef.current?.contains(target) &&
        !desktopNotificationRef.current?.contains(target)
      ) {
        setNotificationsOpen(false);
      }
    }
    document.addEventListener('mousedown', closeNotifications);
    return () => document.removeEventListener('mousedown', closeNotifications);
  }, []);

  const suggestions = users
    .filter((user) => !search.trim() || user.name.toLowerCase().includes(search.trim().toLowerCase()))
    .slice(0, 8);

  function openProfile(userId: number) {
    setSearch('');
    setSearchFocused(false);
    navigate(`/profile/${userId}`);
  }

  function isNotificationRead(notification: NotificationRes) {
    return notification.read === true || notification.isRead === true;
  }

  function notificationText(notification: NotificationRes) {
    if (notification.message || notification.content || notification.title) {
      return notification.message || notification.content || notification.title || '';
    }
    const actorName = notification.actor?.name || notification.user?.name;
    switch ((notification.type || '').toLowerCase()) {
      case 'like':
      case 'post_like':
        return `${actorName || 'Someone'} liked your post`;
      case 'comment':
      case 'post_comment':
        return `${actorName || 'Someone'} commented on your post`;
      case 'follow':
        return `${actorName || 'Someone'} started following you`;
      case 'message':
        return `${actorName || 'Someone'} sent you a message`;
      default:
        return 'You have a new activity';
    }
  }

  function notificationDestination(notification: NotificationRes) {
    if (notification.targetUrl) return notification.targetUrl;
    if (notification.link) return notification.link;
    if (notification.chatId) return `/chats/${notification.chatId}`;
    if (notification.postId) return `/`;
    if (notification.reelId) return `/reels`;
    const profileId = notification.profileId ?? notification.actor?.id ?? notification.user?.id;
    if (profileId) return `/profile/${profileId}`;
    return null;
  }

  async function openNotification(notification: NotificationRes) {
    if (!isNotificationRead(notification)) {
      setNotifications((previous) =>
        previous.map((item) => item.id === notification.id ? { ...item, read: true } : item)
      );
      await markNotificationRead(notification.id);
    }
    setNotificationsOpen(false);
    const destination = notificationDestination(notification);
    if (destination) navigate(destination);
  }

  async function markAllRead() {
    setNotifications((previous) => previous.map((item) => ({ ...item, read: true })));
    await markAllNotificationsRead();
  }

  async function toggleNotifications() {
    setNotificationsOpen((open) => !open);
    if ('Notification' in window && Notification.permission === 'default') {
      await Notification.requestPermission();
    }
  }

  const unreadCount = notifications.filter((notification) => !isNotificationRead(notification)).length;
  const unreadMessageCount = unreadChatIds.size;

  return (
    <div className="min-h-screen bg-[#f5f5f7] text-[#1d1d1f]">
      <header className="md:hidden sticky top-0 z-40 border-b border-neutral-200 bg-white/95 backdrop-blur">
        <div className="flex h-14 items-center justify-between px-5">
          <span className="text-xl font-semibold tracking-tight">
            AVORA
          </span>
          <div className="flex items-center gap-1">
            <div ref={mobileNotificationRef} className="relative">
              <button
                type="button"
                onClick={() => void toggleNotifications()}
                aria-label={`Notifications${unreadCount ? `, ${unreadCount} unread` : ''}`}
                className="relative rounded-full p-2 text-neutral-700 hover:bg-neutral-100"
              >
                <Bell className="h-5 w-5" />
                {unreadCount > 0 && (
                  <span className="absolute right-0 top-0 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-500 px-1 text-[9px] font-bold text-white">
                    {unreadCount > 99 ? '99+' : unreadCount}
                  </span>
                )}
              </button>
            </div>
            <button type="button" onClick={() => navigate('/create')} aria-label="Create a post" className="rounded-full p-2 text-[#0071e3] hover:bg-neutral-100">
              <Camera className="h-5 w-5" />
            </button>
          </div>
        </div>
      </header>

      <div className="flex">
        <aside className="sticky top-0 z-40 hidden h-screen w-[76px] shrink-0 flex-col border-r border-neutral-200/80 bg-white/90 px-3 py-5 backdrop-blur-xl md:flex xl:w-[245px] xl:px-3">
          <button
            type="button"
            onClick={() => navigate('/')}
            className="mb-8 flex h-12 w-full items-center justify-center rounded-xl text-xl font-semibold tracking-tight xl:justify-start xl:px-3"
            aria-label="AVORA home"
          >
            <span className="xl:hidden">A</span>
            <span className="hidden xl:inline">AVORA</span>
          </button>
          <nav className="flex flex-1 flex-col gap-2">
            {navItems.map(({ to, icon: Icon, label }) => (
              <NavLink
                key={to}
                to={to}
                end={to === '/'}
                className={({ isActive }) =>
                  `flex h-12 w-full items-center justify-center gap-4 rounded-xl transition-colors xl:justify-start xl:px-3 ${
                    isActive ? 'bg-neutral-100 font-semibold text-[#0071e3]' : 'text-neutral-700 hover:bg-neutral-50'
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
              className="flex h-12 w-full items-center justify-center gap-4 rounded-xl text-left hover:bg-neutral-50 xl:justify-start xl:px-3"
              aria-label="Profile"
            >
              <Avatar name={me.name} image={me.image} size="sm" />
              <span className="hidden text-base xl:inline">Profile</span>
            </button>
          )}
        </aside>

        <main className="min-w-0 flex-1 bg-[#f5f5f7] pb-20 md:pb-0">
          <header className="sticky top-0 z-30 hidden h-[72px] items-center justify-center border-b border-neutral-200/80 bg-white/80 px-6 backdrop-blur-xl md:flex">
            <div className="relative w-full max-w-[360px]">
              <Search className="absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-neutral-400" />
              <input
                type="search"
                placeholder="Search people"
                value={search}
                onFocus={() => setSearchFocused(true)}
                onBlur={() => setSearchFocused(false)}
                onChange={(event) => setSearch(event.target.value)}
                className="h-11 w-full rounded-full border border-neutral-200/80 bg-neutral-100/80 pl-12 pr-4 text-sm outline-none transition focus:border-[#0071e3]/40 focus:bg-white focus:ring-4 focus:ring-blue-500/10"
              />
              {searchFocused && (
                <div
                  className="absolute left-0 right-0 top-[52px] z-50 rounded-2xl border border-neutral-200 bg-white p-2 shadow-xl"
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
            <div ref={desktopNotificationRef} className="absolute right-32">
              <button
                type="button"
                onClick={() => void toggleNotifications()}
                aria-label={`Notifications${unreadCount ? `, ${unreadCount} unread` : ''}`}
                className="relative rounded-full p-2 text-neutral-700 transition-colors hover:bg-neutral-100"
              >
                <Bell className="h-5 w-5" />
                {unreadCount > 0 && (
                  <span className="absolute right-0 top-0 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-500 px-1 text-[9px] font-bold text-white">
                    {unreadCount > 99 ? '99+' : unreadCount}
                  </span>
                )}
              </button>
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
          <div className="mx-auto max-w-[1400px]">
            <Outlet />
          </div>
        </main>
      </div>

      {notificationsOpen && (
        <aside
          aria-label="Notifications"
          className="fixed right-3 top-16 z-50 w-[calc(100%-1.5rem)] max-w-sm overflow-hidden rounded-3xl border border-neutral-200 bg-white shadow-[0_20px_60px_rgba(15,23,42,0.18)] md:right-6 md:top-[64px]"
        >
          <div className="flex items-center justify-between border-b border-neutral-100 px-5 py-4">
            <h2 className="font-semibold">Notifications</h2>
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={() => void markAllRead()}
                className="flex items-center gap-1 text-xs font-semibold text-[#0071e3] hover:text-[#0062c4]"
              >
                <CheckCheck className="h-4 w-4" />
                Mark all read
              </button>
            )}
          </div>
          <div className="max-h-[420px] overflow-y-auto p-2">
            {notificationError ? (
              <div className="px-5 py-10 text-center">
                <Bell className="mx-auto mb-3 h-8 w-8 text-neutral-300" />
                <p className="text-sm text-neutral-600">{notificationError}</p>
              </div>
            ) : notifications.length === 0 ? (
              <div className="px-5 py-10 text-center">
                <Bell className="mx-auto mb-3 h-8 w-8 text-neutral-300" />
                <p className="text-sm font-medium text-neutral-700">You're all caught up</p>
                <p className="mt-1 text-xs text-neutral-400">New activity will appear here.</p>
              </div>
            ) : (
              notifications.map((notification) => {
                const actor = notification.actor || notification.user;
                const type = (notification.type || '').toLowerCase();
                const NotificationIcon = type.includes('follow') ? UserPlus : Heart;
                return (
                  <button
                    key={String(notification.id)}
                    type="button"
                    onClick={() => void openNotification(notification)}
                    className={`flex w-full items-start gap-3 rounded-2xl px-3 py-3 text-left transition-colors hover:bg-neutral-50 ${
                      isNotificationRead(notification) ? 'opacity-70' : 'bg-blue-50/50'
                    }`}
                  >
                    {actor?.image ? (
                      <Avatar name={actor.name} image={mediaUrl(actor.image)} size="sm" />
                    ) : (
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-neutral-100 text-[#0071e3]">
                        <NotificationIcon className="h-4 w-4" />
                      </span>
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="text-sm leading-snug text-neutral-800">{notificationText(notification)}</p>
                      {(notification.createdAt || notification.created_at) && (
                        <p className="mt-1 text-xs text-neutral-400">
                          {timeAgo(notification.createdAt || notification.created_at || '')}
                        </p>
                      )}
                    </div>
                    {!isNotificationRead(notification) && (
                      <span className="mt-2 h-2 w-2 shrink-0 rounded-full bg-[#0071e3]" />
                    )}
                  </button>
                );
              })
            )}
          </div>
        </aside>
      )}

      {messageToast && !activeChatId && (
        <button
          type="button"
          onClick={() => {
            if (messageToastChatId) navigate(`/chats/${messageToastChatId}`);
            setMessageToast(null);
          }}
          className="fixed bottom-24 left-1/2 z-[60] flex w-[calc(100%-1.5rem)] max-w-sm -translate-x-1/2 items-center gap-3 rounded-2xl border border-neutral-200 bg-white p-3 text-left shadow-[0_18px_50px_rgba(15,23,42,0.22)] md:bottom-6 md:left-auto md:right-6 md:translate-x-0"
        >
          <Avatar name={messageToast.user.name} image={messageToast.user.image} size="sm" />
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold text-neutral-900">{messageToast.user.name}</p>
            <p className="truncate text-sm text-neutral-600">
              {messageToast.content || 'Sent you an attachment'}
            </p>
          </div>
          <MessageCircle className="h-5 w-5 shrink-0 text-[#0071e3]" />
        </button>
      )}

      {/* Bottom nav (mobile) */}
      <nav className="fixed bottom-3 left-3 right-3 z-40 rounded-2xl border border-neutral-200/80 bg-white/90 px-2 shadow-[0_8px_30px_rgba(0,0,0,0.12)] backdrop-blur-xl md:hidden">
        <div className="flex h-16 items-center justify-around">
          {navItems.map(({ to, icon: Icon, label }) => (
            <NavLink
              key={to}
              to={to}
              end={to === '/'}
              className={({ isActive }) =>
                `flex min-w-0 flex-1 flex-col items-center gap-1 rounded-xl py-2 transition-colors ${isActive ? 'text-[#0071e3]' : 'text-neutral-500'}`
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
