import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Grid3X3, Film, Loader2, Play, RefreshCw, Settings, X } from 'lucide-react';
import Avatar from '@/components/Avatar';
import PostCard from '@/components/PostCard';
import { mediaUrl } from '@/lib/api';
import { followUser, getMyPosts, getMyReels, getPosts, getReels, getUser } from '@/lib/api';
import { useMe } from '@/lib/me';
import type { PostRes, ProfileRes, ReelRes } from '@/lib/types';

export default function Profile() {
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();
  const viewedUserId = id ? Number(id) : null;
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

  useEffect(() => {
    if (!me) return;
    const currentUser = me;
    let active = true;
    setLoading(true);
    setLoadError('');
    setViewedProfile(null);

    async function load() {
      try {
        if (id && (!Number.isInteger(viewedUserId) || viewedUserId === null || viewedUserId <= 0)) {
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
        if (active) setLoadError(err instanceof Error ? err.message : 'Could not load profile.');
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
    } catch (err) {
      setFollowError(err instanceof Error ? err.message : 'Could not update follow status.');
    } finally {
      setFollowBusy(false);
    }
  }

  if (meLoading || !me || loading) {
    return (
      <div className="flex items-center justify-center py-24 text-neutral-400">
        <Loader2 className="h-8 w-8 animate-spin" />
      </div>
    );
  }

  if (loadError || !viewedProfile) {
    return (
      <div className="mx-auto max-w-lg px-4 py-16 text-center">
        <p role="alert" className="text-sm text-neutral-600">
          {loadError || 'Could not load this profile.'}
        </p>
        <button
          type="button"
          onClick={() => setRetry((value) => value + 1)}
          className="mx-auto mt-4 inline-flex items-center gap-2 rounded-lg bg-neutral-900 px-4 py-2 text-sm font-semibold text-white hover:bg-neutral-700"
        >
          <RefreshCw className="h-4 w-4" />
          Try again
        </button>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-10">
      <div className="mb-8 flex items-center gap-6 rounded-3xl border border-neutral-200/80 bg-white p-6 shadow-[0_8px_30px_rgba(0,0,0,0.04)] sm:gap-16 sm:p-8">
        <Avatar name={viewedProfile.name} image={viewedProfile.image} size="xl" />
        <div className="flex-1">
          <h1 className="text-xl font-normal">{viewedProfile.name}</h1>
          <div className="flex flex-wrap gap-x-5 gap-y-2 mt-2 text-sm">
            <button
              type="button"
              onClick={() => setConnectionList('followers')}
              className="text-left transition-colors hover:text-[#0071e3]"
            >
              <strong>{viewedProfile.followers.length}</strong>{' '}
              <span className="text-neutral-500">followers</span>
            </button>
            <button
              type="button"
              onClick={() => setConnectionList('followings')}
              className="text-left transition-colors hover:text-[#0071e3]"
            >
              <strong>{viewedProfile.followings.length}</strong>{' '}
              <span className="text-neutral-500">following</span>
            </button>
          </div>
        </div>
        <div className="flex items-center gap-1">
          {!viewedUserId || viewedUserId === me.id ? (
            <button
              type="button"
              onClick={() => navigate('/settings')}
              className="rounded-full p-2 text-neutral-500 transition-colors hover:bg-neutral-100 hover:text-[#0071e3]"
              aria-label="Open settings"
            >
              <Settings className="h-5 w-5" />
            </button>
          ) : (
            <button
              type="button"
              onClick={handleFollow}
              disabled={followBusy}
              className="rounded-full bg-[#0071e3] px-6 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#0062c4] disabled:opacity-60"
            >
              {viewedProfile.followers.some((user) => user.id === me.id) ? 'Following' : 'Follow'}
            </button>
          )}
        </div>
      </div>

      {followError && (
        <p role="alert" className="mb-4 text-sm text-rose-600">{followError}</p>
      )}

      {connectionList && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
          onClick={() => setConnectionList(null)}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="connections-title"
            className="w-full max-w-sm rounded-3xl bg-white p-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-3 flex items-center justify-between">
              <h2 id="connections-title" className="text-lg font-semibold">
                {connectionList === 'followers' ? 'Followers' : 'Following'}
              </h2>
              <button
                type="button"
                onClick={() => setConnectionList(null)}
                className="rounded-full p-2 text-neutral-500 hover:bg-neutral-100"
                aria-label="Close list"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="max-h-80 space-y-1 overflow-y-auto">
              {(connectionList === 'followers' ? viewedProfile.followers : viewedProfile.followings).length === 0 ? (
                <p className="py-8 text-center text-sm text-neutral-500">
                  {connectionList === 'followers'
                    ? 'You do not have any followers yet.'
                    : 'You are not following anyone yet.'}
                </p>
              ) : (
                (connectionList === 'followers' ? viewedProfile.followers : viewedProfile.followings).map((user) => (
                  <button
                    key={user.id}
                    type="button"
                    onClick={() => navigate(`/profile/${user.id}`)}
                    className="flex w-full items-center gap-3 rounded-xl px-2 py-2 text-left hover:bg-neutral-100"
                  >
                    <Avatar name={user.name} image={user.image} size="sm" />
                    <span className="truncate text-sm font-medium">{user.name}</span>
                  </button>
                ))
              )}
            </div>
          </section>
        </div>
      )}

      <div className="mx-auto flex max-w-xl rounded-full border border-neutral-200/80 bg-white p-1 shadow-sm">
        {(['posts', 'reels'] as const).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setTab(t)}
            className={`flex-1 flex items-center justify-center gap-2 rounded-full py-3 text-sm font-medium transition-colors ${
              tab === t
                ? 'bg-[#1d1d1f] text-white'
                : 'text-neutral-500 hover:text-neutral-900'
            }`}
          >
            {t === 'posts' ? <Grid3X3 className="h-4 w-4" /> : <Film className="h-4 w-4" />}
            {t === 'posts' ? 'Posts' : 'Reels'}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="flex justify-center py-16 text-neutral-400">
          <Loader2 className="h-7 w-7 animate-spin" />
        </div>
      ) : tab === 'posts' ? (
        <div className="mt-4 columns-2 gap-3 md:columns-3">
          {posts.length === 0 ? (
            <p className="text-center text-sm text-neutral-400 py-10">No posts yet.</p>
          ) : (
            posts.map((p) => (
              <PostCard
                key={p.id}
                post={p}
                currentUserId={me.id}
                onCommentAdded={refresh}
              />
            ))
          )}
        </div>
      ) : (
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
          {reels.length === 0 ? (
            <p className="col-span-3 text-center text-sm text-neutral-400 py-10">No reels yet.</p>
          ) : (
            reels.map((r) => (
              <div key={r.id} className="relative aspect-[9/14] overflow-hidden rounded-2xl bg-neutral-100">
                <video
                  src={mediaUrl(r.video) ?? undefined}
                  muted
                  playsInline
                  preload="metadata"
                  className="h-full w-full object-cover"
                />
                <div className="absolute inset-0 bg-black/30 flex flex-col justify-between p-2">
                  <Play className="h-4 w-4 text-white fill-white" />
                  <div className="flex items-center gap-1 text-white text-xs font-medium">
                    <Film className="h-3.5 w-3.5" />
                    {r.likes.length}
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      )}

    </div>
  );
}
