import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ChevronRight, Film, Grid3X3, Loader2, Play, RefreshCw, Settings, X } from 'lucide-react';
import Avatar from '@/components/Avatar';
import PostCard from '@/components/PostCard';
import { followUser, getMyPosts, getMyReels, getPosts, getReels, getUser, mediaUrl } from '@/lib/api';
import { useMe } from '@/lib/me';
import type { PostRes, ProfileRes, ReelRes } from '@/lib/types';

export default function Profile() {
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();
  const rawId = id ? Number(id) : null;
  const viewedUserId = rawId !== null && Number.isInteger(rawId) && rawId > 0 ? rawId : null;

  const { me, loading: meLoading, refresh } = useMe();
  const [viewedProfile, setViewedProfile] = useState<ProfileRes | null>(null);
  const [followBusy, setFollowBusy] = useState(false);
  const [posts, setPosts] = useState<PostRes[]>([]);
  const [reels, setReels] = useState<ReelRes[]>([]);
  const [tab, setTab] = useState<'posts' | 'reels'>('posts');
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [followError, setFollowError] = useState('');
  const [retry, setRetry] = useState(0);
  const [connectionList, setConnectionList] = useState<'followers' | 'followings' | null>(null);

  const isOwnProfile = Boolean(me && (viewedUserId === null || viewedUserId === me.id));

  useEffect(() => {
    setConnectionList(null);
    setTab('posts');
    setFollowError('');
  }, [id]);

  useEffect(() => {
    if (!connectionList) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') setConnectionList(null);
    }
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [connectionList]);

  useEffect(() => {
    if (!me) return;
    const currentUser = me;
    let active = true;

    async function load() {
      setLoading(true);
      setLoadError('');

      try {
        if (id && viewedUserId === null) {
          throw new Error('Invalid profile address.');
        }

        if (viewedUserId !== null && viewedUserId !== currentUser.id) {
          const [profile, allPosts, allReels] = await Promise.all([
            getUser(viewedUserId),
            getPosts(),
            getReels(),
          ]);
          if (!active) return;
          setViewedProfile(profile);
          setPosts(allPosts.filter((post) => post.user.id === viewedUserId));
          setReels(allReels.filter((reel) => reel.user.id === viewedUserId));
        } else {
          const [myPosts, myReels] = await Promise.all([getMyPosts(), getMyReels()]);
          if (!active) return;
          setViewedProfile(currentUser);
          setPosts(myPosts);
          setReels(myReels);
        }
      } catch (err) {
        if (active) {
          setViewedProfile(null);
          setLoadError(err instanceof Error ? err.message : 'Could not load profile.');
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    void load();
    return () => {
      active = false;
    };
  }, [id, me, retry, viewedUserId]);

  async function handleFollow() {
    if (!viewedProfile || followBusy) return;
    setFollowBusy(true);
    setFollowError('');
    try {
      const updated = await followUser(viewedProfile.id);
      setViewedProfile(updated);
      await refresh();
    } catch (err) {
      setFollowError(err instanceof Error ? err.message : 'Could not update follow status.');
    } finally {
      setFollowBusy(false);
    }
  }

  function handleSelectConnection(targetUserId: number) {
    setConnectionList(null);
    navigate(`/profile/${targetUserId}`);
  }

  const expectedProfileId = viewedUserId ?? me?.id;
  const showingExpectedProfile = viewedProfile?.id === expectedProfileId;

  if (meLoading || !me || (loading && !showingExpectedProfile)) {
    return (
      <div className="flex items-center justify-center py-28 text-[#8E8E93]">
        <Loader2 className="h-7 w-7 animate-spin" />
      </div>
    );
  }

  if (loadError || !viewedProfile) {
    return (
      <div className="mx-auto max-w-md px-5 py-20 text-center">
        <div className="rounded-3xl border border-black/[0.06] bg-white/80 p-6 shadow-[0_10px_30px_rgba(0,0,0,0.06)] backdrop-blur-xl">
          <p role="alert" className="text-[15px] font-medium text-[#1C1C1E]">
            {loadError || 'Could not load this profile.'}
          </p>
          <button
            type="button"
            onClick={() => setRetry((value) => value + 1)}
            className="mx-auto mt-5 inline-flex items-center gap-2 rounded-full bg-[#007AFF] px-5 py-2.5 text-[15px] font-semibold text-white shadow-sm transition-all hover:bg-[#0066D6] active:scale-[0.97]"
          >
            <RefreshCw className="h-4 w-4" />
            Try Again
          </button>
        </div>
      </div>
    );
  }

  const isFollowing = viewedProfile.followers.some((user) => user.id === me.id);
  const activeConnections =
    connectionList === 'followers' ? viewedProfile.followers : viewedProfile.followings;

  return (
    <div className="mx-auto max-w-5xl px-4 py-6 sm:px-8 sm:py-10">
      {/* iOS Frosted Profile Card */}
      <section className="relative mb-6 rounded-[28px] border border-black/[0.07] bg-white/80 p-6 shadow-[0_12px_36px_rgba(0,0,0,0.05)] backdrop-blur-xl sm:p-8">
        {isOwnProfile && (
          <button
            type="button"
            onClick={() => navigate('/settings')}
            className="absolute top-4 right-4 flex h-9 w-9 items-center justify-center rounded-full bg-black/[0.04] text-[#007AFF] transition-all hover:bg-black/[0.08] active:scale-95 sm:top-6 sm:right-6"
            aria-label="Open settings"
          >
            <Settings className="h-[18px] w-[18px]" />
          </button>
        )}

        <div className="flex flex-col items-center text-center sm:flex-row sm:items-center sm:gap-8 sm:pr-10 sm:text-left">
          <div className="rounded-full p-[3px] ring-1 ring-black/[0.08] shadow-[0_6px_20px_rgba(0,0,0,0.08)]">
            <Avatar name={viewedProfile.name} image={viewedProfile.image} size="xl" />
          </div>

          <div className="mt-4 min-w-0 flex-1 sm:mt-0">
            <h1 className="truncate text-[26px] font-bold tracking-[-0.025em] text-[#1C1C1E] sm:text-[28px]">
              {viewedProfile.name}
            </h1>

            {/* iOS-style Tabular Metrics */}
            <div className="mt-4 flex items-center justify-center gap-7 sm:justify-start sm:gap-8">
              <div className="flex flex-col items-center sm:items-start">
                <span className="text-[18px] font-semibold tracking-tight text-[#1C1C1E] tabular-nums">
                  {posts.length + reels.length}
                </span>
                <span className="text-[12px] font-medium text-[#8E8E93]">Items</span>
              </div>

              <button
                type="button"
                onClick={() => setConnectionList('followers')}
                className="group flex flex-col items-center transition-opacity active:opacity-60 sm:items-start"
              >
                <span className="text-[18px] font-semibold tracking-tight text-[#1C1C1E] tabular-nums group-hover:text-[#007AFF]">
                  {viewedProfile.followers.length}
                </span>
                <span className="text-[12px] font-medium text-[#8E8E93] group-hover:text-[#007AFF]">
                  Followers
                </span>
              </button>

              <button
                type="button"
                onClick={() => setConnectionList('followings')}
                className="group flex flex-col items-center transition-opacity active:opacity-60 sm:items-start"
              >
                <span className="text-[18px] font-semibold tracking-tight text-[#1C1C1E] tabular-nums group-hover:text-[#007AFF]">
                  {viewedProfile.followings.length}
                </span>
                <span className="text-[12px] font-medium text-[#8E8E93] group-hover:text-[#007AFF]">
                  Following
                </span>
              </button>
            </div>
          </div>

          {!isOwnProfile && (
            <div className="mt-5 flex shrink-0 items-center sm:mt-0">
              <button
                type="button"
                onClick={handleFollow}
                disabled={followBusy}
                aria-pressed={isFollowing}
                className={`min-w-[116px] rounded-full px-6 py-2.5 text-[15px] font-semibold tracking-[-0.01em] transition-all active:scale-[0.97] disabled:opacity-50 ${
                  isFollowing
                    ? 'border border-black/[0.1] bg-[#F2F2F7] text-[#1C1C1E] hover:bg-[#E5E5EA]'
                    : 'bg-[#007AFF] text-white shadow-[0_4px_14px_rgba(0,122,255,0.28)] hover:bg-[#0066D6]'
                }`}
              >
                {followBusy ? 'Updating…' : isFollowing ? 'Following' : 'Follow'}
              </button>
            </div>
          )}
        </div>
      </section>

      {followError && (
        <div
          role="alert"
          className="mb-5 rounded-2xl border border-[#FF3B30]/20 bg-[#FF3B30]/10 px-4 py-3 text-[14px] font-medium text-[#D70015]"
        >
          {followError}
        </div>
      )}

      {/* iOS Sheet / Modal for Followers & Following */}
      {connectionList && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/30 p-3 backdrop-blur-[3px] sm:items-center sm:p-4"
          onClick={() => setConnectionList(null)}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="connections-title"
            className="w-full max-w-md overflow-hidden rounded-[26px] border border-black/[0.08] bg-white/95 shadow-[0_24px_60px_rgba(0,0,0,0.18)] backdrop-blur-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Grabber indicator on mobile */}
            <div className="flex justify-center pt-2.5 sm:hidden">
              <div className="h-1 w-9 rounded-full bg-black/15" />
            </div>

            <div className="flex items-center justify-between border-b border-black/[0.06] px-5 py-3.5">
              <h2 id="connections-title" className="text-[17px] font-semibold tracking-[-0.015em] text-[#1C1C1E]">
                {connectionList === 'followers' ? 'Followers' : 'Following'}
              </h2>
              <button
                type="button"
                onClick={() => setConnectionList(null)}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-black/[0.06] text-[#3C3C43] transition-colors hover:bg-black/[0.1] active:scale-95"
                aria-label="Close list"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="max-h-80 divide-y divide-black/[0.05] overflow-y-auto px-2 py-1">
              {activeConnections.length === 0 ? (
                <p className="py-10 text-center text-[15px] text-[#8E8E93]">
                  {connectionList === 'followers'
                    ? isOwnProfile
                      ? 'You do not have any followers yet.'
                      : 'No followers yet.'
                    : isOwnProfile
                      ? 'You are not following anyone yet.'
                      : 'Not following anyone yet.'}
                </p>
              ) : (
                activeConnections.map((user) => (
                  <button
                    key={user.id}
                    type="button"
                    onClick={() => handleSelectConnection(user.id)}
                    className="flex w-full items-center justify-between gap-3 rounded-2xl px-3 py-2.5 text-left transition-colors hover:bg-black/[0.04] active:bg-black/[0.07]"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <Avatar name={user.name} image={user.image} size="sm" />
                      <span className="truncate text-[15px] font-medium text-[#1C1C1E]">
                        {user.name}
                      </span>
                    </div>
                    <ChevronRight className="h-4 w-4 shrink-0 text-[#C7C7CC]" />
                  </button>
                ))
              )}
            </div>
          </section>
        </div>
      )}

      {/* iOS Segmented Control */}
      <div
        role="tablist"
        aria-label="Profile content"
        className="mx-auto grid max-w-sm grid-cols-2 rounded-full bg-[#767680]/12 p-1 backdrop-blur-md"
      >
        {(
          [
            { key: 'posts', label: 'Posts', icon: Grid3X3 },
            { key: 'reels', label: 'Reels', icon: Film },
          ] as const
        ).map(({ key, label, icon: Icon }) => {
          const activeTab = tab === key;
          return (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={activeTab}
              onClick={() => setTab(key)}
              className={`flex items-center justify-center gap-1.5 rounded-full py-2 text-[13px] font-semibold tracking-[-0.01em] transition-all ${
                activeTab
                  ? 'bg-white text-[#1C1C1E] shadow-[0_2px_8px_rgba(0,0,0,0.1)]'
                  : 'text-[#3C3C43]/80 hover:text-[#1C1C1E]'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {label}
            </button>
          );
        })}
      </div>

      {/* Content Grid */}
      {tab === 'posts' ? (
        posts.length === 0 ? (
          <div className="mt-6 rounded-3xl border border-black/[0.05] bg-white/60 py-14 text-center backdrop-blur-md">
            <p className="text-[15px] font-medium text-[#8E8E93]">No posts yet</p>
          </div>
        ) : (
          <div className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2 md:grid-cols-3">
            {posts.map((p) => (
              <div
                key={p.id}
                className="overflow-hidden rounded-3xl border border-black/[0.06] bg-white/85 shadow-[0_6px_24px_rgba(0,0,0,0.04)] backdrop-blur-md transition-transform duration-200 hover:-translate-y-0.5"
              >
                <PostCard
                  post={p}
                  currentUserId={me.id}
                  onCommentAdded={refresh}
                />
              </div>
            ))}
          </div>
        )
      ) : reels.length === 0 ? (
        <div className="mt-6 rounded-3xl border border-black/[0.05] bg-white/60 py-14 text-center backdrop-blur-md">
          <p className="text-[15px] font-medium text-[#8E8E93]">No reels yet</p>
        </div>
      ) : (
        <div className="mt-6 grid grid-cols-2 gap-3.5 sm:grid-cols-3 md:grid-cols-4">
          {reels.map((r) => (
            <div
              key={r.id}
              className="group relative aspect-[9/16] overflow-hidden rounded-[22px] border border-black/[0.06] bg-[#1C1C1E] shadow-[0_8px_24px_rgba(0,0,0,0.08)] transition-transform duration-200 active:scale-[0.98]"
            >
              <video
                src={mediaUrl(r.video) ?? undefined}
                muted
                playsInline
                preload="metadata"
                className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
              />
              <div className="pointer-events-none absolute inset-0 flex flex-col justify-between bg-gradient-to-t from-black/60 via-transparent to-black/20 p-3">
                <div className="flex justify-end">
                  <span className="flex h-7 w-7 items-center justify-center rounded-full bg-black/35 backdrop-blur-md">
                    <Play className="h-3.5 w-3.5 fill-white text-white" />
                  </span>
                </div>
                <div className="inline-flex w-fit items-center gap-1.5 rounded-full bg-black/40 px-2.5 py-1 text-[12px] font-semibold text-white backdrop-blur-md tabular-nums">
                  <Film className="h-3 w-3" />
                  {r.likes.length}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}