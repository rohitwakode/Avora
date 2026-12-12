import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronLeft, ChevronRight, Loader2, ImageOff, X } from 'lucide-react';
import PostCard from '@/components/PostCard';
import Avatar from '@/components/Avatar';
import { getAllUsers, getMe, getPosts, getUserStories, mediaUrl } from '@/lib/api';
import type { PostRes, StoryRes, UserRes } from '@/lib/types';

export default function Feed() {
  const [posts, setPosts] = useState<PostRes[]>([]);
  const [stories, setStories] = useState<StoryRes[]>([]);
  const [activeStory, setActiveStory] = useState<number | null>(null);
  const [me, setMe] = useState<UserRes | null>(null);
  const [people, setPeople] = useState<UserRes[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    async function load() {
      try {
        const [allPosts, profile, allUsers] = await Promise.all([
          getPosts(),
          getMe().catch(() => null),
          getAllUsers().catch(() => []),
        ]);
        setPosts(allPosts);
        setMe(profile);
        setPeople(allUsers.filter((user) => user.id !== profile?.id));
        const users = new Map(
          [...allUsers, ...(profile ? [profile] : [])].map((user) => [user.id, user])
        );
        const storyLists = await Promise.all(
          [...users.keys()].map((id) => getUserStories(id).catch(() => []))
        );
        setStories(storyLists.flat());
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Could not load feed');
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-24 text-neutral-400">
        <Loader2 className="h-8 w-8 animate-spin" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="max-w-lg mx-auto px-4 py-16 text-center">
        <ImageOff className="h-10 w-10 mx-auto text-neutral-300 mb-3" />
        <p className="text-sm text-neutral-600">{error}</p>
        <p className="text-xs text-neutral-400 mt-2">
          Make sure your Spring Boot server is running and CORS is enabled.
        </p>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_300px]">
        <section className="mx-auto w-full max-w-[660px]">
          {stories.length > 0 && (
            <section aria-label="Stories" className="mb-7 rounded-3xl border border-neutral-200/80 bg-surface px-5 py-5 shadow-[0_8px_30px_rgba(0,0,0,0.04)]">
              <h2 className="mb-4 text-sm font-semibold text-neutral-800">Stories</h2>
              <div className="flex gap-5 overflow-x-auto [&::-webkit-scrollbar]:hidden">
                {stories.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setActiveStory(stories.indexOf(s))}
                    aria-label={`View ${s.user.name}'s story`}
                    className="flex w-16 shrink-0 flex-col items-center gap-1.5"
                  >
                    <div className="rounded-full bg-blue-100 p-[2px]">
                      <div className="rounded-full bg-white p-[2px]">
                        <Avatar name={s.user.name} image={s.user.image} size="lg" />
                      </div>
                    </div>
                    <span className="w-full truncate text-center text-xs text-neutral-700">
                      {s.title || s.user.name}
                    </span>
                  </button>
                ))}
              </div>
            </section>
          )}

          <section className="mb-7 rounded-3xl border border-neutral-200/80 bg-surface p-4 shadow-[0_8px_30px_rgba(0,0,0,0.04)] lg:hidden">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-sm font-semibold text-neutral-800">People to discover</h2>
              <Link to="/chats" className="text-xs font-medium text-accent hover:underline">
                Messages
              </Link>
            </div>
            {people.length === 0 ? (
              <p className="text-sm text-neutral-500">More people will appear here as they join.</p>
            ) : (
              <div className="flex gap-3 overflow-x-auto pb-1 [&::-webkit-scrollbar]:hidden">
                {people.slice(0, 8).map((person) => (
                  <Link
                    key={person.id}
                    to={`/profile/${person.id}`}
                    className="flex w-20 shrink-0 flex-col items-center gap-2 rounded-xl p-2 text-center transition-colors hover:bg-neutral-50"
                  >
                    <Avatar name={person.name} image={person.image} size="md" />
                    <span className="w-full truncate text-xs font-medium text-neutral-800">{person.name}</span>
                  </Link>
                ))}
              </div>
            )}
          </section>

          {posts.length === 0 ? (
            <div className="rounded-3xl border border-neutral-200/80 bg-surface px-6 py-16 text-center shadow-[0_8px_30px_rgba(0,0,0,0.04)]">
              <p className="text-lg font-medium text-neutral-800">Your feed is ready for its first moment.</p>
              <p className="mt-2 text-sm text-neutral-500">Share a photo or follow people to fill your feed.</p>
              <Link
                to="/create"
                className="mt-5 inline-flex rounded-full bg-accent-strong px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-700"
              >
                Create a post
              </Link>
            </div>
          ) : (
            <div className="space-y-7">
              {posts.map((post) => (
                <PostCard key={post.id} post={post} currentUserId={me?.id} />
              ))}
            </div>
          )}
        </section>

        <aside className="sticky top-24 hidden h-fit space-y-5 lg:block">
          {me && (
            <section className="rounded-3xl border border-neutral-200/80 bg-surface p-5 shadow-[0_8px_30px_rgba(0,0,0,0.04)]">
              <div className="flex items-center gap-3">
                <Avatar name={me.name} image={me.image} size="md" />
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-neutral-900">{me.name}</p>
                  <p className="text-xs text-neutral-500">Your AVORA profile</p>
                </div>
              </div>
              <Link
                to="/profile"
                className="mt-4 block rounded-full bg-neutral-100 py-2.5 text-center text-sm font-medium text-accent transition-colors hover:bg-blue-50"
              >
                View profile
              </Link>
            </section>
          )}
          <section className="rounded-3xl border border-neutral-200/80 bg-surface p-5 shadow-[0_8px_30px_rgba(0,0,0,0.04)]">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-sm font-semibold text-neutral-800">People to discover</h2>
              <Link to="/chats" className="text-xs font-medium text-accent hover:underline">
                Messages
              </Link>
            </div>
            {people.length === 0 ? (
              <p className="text-sm text-neutral-500">More people will appear here as they join.</p>
            ) : (
              <div className="space-y-4">
                {people.slice(0, 5).map((person) => (
                  <Link
                    key={person.id}
                    to={`/profile/${person.id}`}
                    className="flex min-w-0 items-center gap-3 rounded-xl transition-colors hover:bg-neutral-50"
                  >
                    <Avatar name={person.name} image={person.image} size="sm" />
                    <span className="truncate text-sm font-medium text-neutral-800">{person.name}</span>
                    <span className="ml-auto text-xs font-medium text-accent">View</span>
                  </Link>
                ))}
              </div>
            )}
          </section>
          <p className="px-2 text-xs leading-relaxed text-neutral-400">A place for the moments that matter.</p>
        </aside>
      </div>

      {activeStory !== null && stories[activeStory] && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-4"
          onClick={() => setActiveStory(null)}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-label={`${stories[activeStory].user.name}'s story`}
            className="relative flex h-[min(82vh,760px)] w-full max-w-[420px] flex-col overflow-hidden rounded-xl bg-neutral-950 text-white shadow-2xl"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="absolute left-0 right-0 top-0 z-10 flex items-center justify-between bg-gradient-to-b from-black/60 to-transparent p-4">
              <div className="flex items-center gap-2">
                <Avatar
                  name={stories[activeStory].user.name}
                  image={stories[activeStory].user.image}
                  size="sm"
                />
                <span className="text-sm font-semibold">{stories[activeStory].user.name}</span>
              </div>
              <button
                type="button"
                onClick={() => setActiveStory(null)}
                aria-label="Close story"
                className="rounded-full p-1 hover:bg-white/20"
              >
                <X className="h-6 w-6" />
              </button>
            </div>
            <img
              src={mediaUrl(stories[activeStory].image) ?? undefined}
              alt={stories[activeStory].title || 'Story'}
              className="h-full w-full object-contain"
            />
            {(stories[activeStory].title || stories[activeStory].caption) && (
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 to-transparent px-5 pb-5 pt-12">
                {stories[activeStory].title && <h2 className="font-semibold">{stories[activeStory].title}</h2>}
                {stories[activeStory].caption && <p className="mt-1 text-sm">{stories[activeStory].caption}</p>}
              </div>
            )}
            {activeStory > 0 && (
              <button
                type="button"
                onClick={() => setActiveStory((index) => (index === null ? null : index - 1))}
                aria-label="Previous story"
                className="absolute left-3 top-1/2 -translate-y-1/2 rounded-full bg-black/40 p-2 hover:bg-black/60"
              >
                <ChevronLeft className="h-6 w-6" />
              </button>
            )}
            {activeStory < stories.length - 1 && (
              <button
                type="button"
                onClick={() => setActiveStory((index) => (index === null ? null : index + 1))}
                aria-label="Next story"
                className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full bg-black/40 p-2 hover:bg-black/60"
              >
                <ChevronRight className="h-6 w-6" />
              </button>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
