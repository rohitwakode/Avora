import { useEffect, useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { Home, Film, PlusSquare, MessageCircle, User as UserIcon, Search, Camera } from 'lucide-react';
import Avatar from '@/components/Avatar';
import { getAllUsers } from '@/lib/api';
import type { UserRes } from '@/lib/types';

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
  const [search, setSearch] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [users, setUsers] = useState<UserRes[]>([]);

  useEffect(() => {
    getAllUsers()
      .then((allUsers) => setUsers(allUsers.filter((user) => user.id !== me?.id)))
      .catch(() => setUsers([]));
  }, [me?.id]);

  const suggestions = users
    .filter((user) => !search.trim() || user.name.toLowerCase().includes(search.trim().toLowerCase()))
    .slice(0, 8);

  function openProfile(userId: number) {
    setSearch('');
    setSearchFocused(false);
    navigate(`/profile/${userId}`);
  }

  return (
    <div className="min-h-screen bg-[#f5f5f7] text-[#1d1d1f]">
      <header className="md:hidden sticky top-0 z-40 border-b border-neutral-200 bg-white/95 backdrop-blur">
        <div className="flex h-14 items-center justify-between px-5">
          <span className="text-xl font-semibold tracking-tight">
            AVORA
          </span>
          <button type="button" onClick={() => navigate('/create')} aria-label="Create a post" className="rounded-full p-2 text-[#0071e3] hover:bg-neutral-100">
            <Camera className="h-5 w-5" />
          </button>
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
                <Icon className="h-6 w-6 shrink-0" strokeWidth={2} />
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
              <Icon className="h-5 w-5" strokeWidth={1.8} />
              <span className="text-[10px] font-medium">{label}</span>
            </NavLink>
          ))}
        </div>
      </nav>
    </div>
  );
}
