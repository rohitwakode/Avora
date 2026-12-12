import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Bookmark, Heart, Loader2, LogOut, Trash2, UserRound } from 'lucide-react';
import Avatar from '@/components/Avatar';
import { deleteMe, getLikedPosts, getSavedPosts, setAuthToken, updateMe } from '@/lib/api';
import { useMe } from '@/lib/me';
import type { PostRes } from '@/lib/types';
import PostCard from '@/components/PostCard';

type SettingsView = 'menu' | 'edit' | 'saved' | 'liked';

export default function Settings() {
  const navigate = useNavigate();
  const { me, refresh } = useMe();
  const [name, setName] = useState('');
  const [profileImage, setProfileImage] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [view, setView] = useState<SettingsView>('menu');
  const [collectionPosts, setCollectionPosts] = useState<PostRes[]>([]);
  const [collectionLoading, setCollectionLoading] = useState(false);

  useEffect(() => {
    if (me) setName(me.name);
  }, [me]);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    const updatedName = name.trim();
    if (!updatedName) {
      setError('Name cannot be empty.');
      return;
    }

    setSaving(true);
    setError('');
    try {
      await updateMe({
        name: updatedName,
        profile_image: profileImage ?? undefined,
      });
      await refresh();
      setProfileImage(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update your profile.');
    } finally {
      setSaving(false);
    }
  }

  function handleLogout() {
    setAuthToken(null);
    navigate('/auth', { replace: true });
  }

  async function handleDelete() {
    if (!confirm('Delete your account permanently? This cannot be undone.')) return;
    try {
      await deleteMe();
      setAuthToken(null);
      navigate('/auth', { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete your account.');
    }
  }

  async function openCollection(nextView: 'saved' | 'liked') {
    setView(nextView);
    setCollectionLoading(true);
    setError('');
    try {
      setCollectionPosts(nextView === 'saved' ? await getSavedPosts() : await getLikedPosts());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load posts.');
      setCollectionPosts([]);
    } finally {
      setCollectionLoading(false);
    }
  }

  if (!me) {
    return (
      <div className="flex justify-center py-24 text-neutral-400">
        <Loader2 className="h-8 w-8 animate-spin" />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-xl px-4 py-8">
      <div className="mb-6 flex items-center gap-3">
        <button
          type="button"
          onClick={() => {
            if (view !== 'menu') setView('menu');
            else navigate(-1);
          }}
          aria-label="Back"
        >
          <ArrowLeft className="h-5 w-5 text-neutral-600" />
        </button>
        <h1 className="text-2xl font-semibold tracking-tight text-neutral-900">
          {view === 'edit' ? 'Edit profile' : view === 'saved' ? 'Saved posts' : view === 'liked' ? 'Liked posts' : 'Settings'}
        </h1>
      </div>

      {view === 'menu' ? (
        <div className="space-y-1 rounded-3xl border border-neutral-200/80 bg-surface p-2 shadow-[0_8px_30px_rgba(0,0,0,0.04)]">
          <button
            type="button"
            onClick={() => {
              setName(me.name);
              setProfileImage(null);
              setError('');
              setView('edit');
            }}
            className="flex w-full items-center gap-3 rounded-2xl px-4 py-4 text-left text-sm font-medium transition-colors hover:bg-neutral-50"
          >
            <UserRound className="h-5 w-5" />
            Edit profile
          </button>
          <button
            type="button"
            onClick={() => void openCollection('saved')}
            className="flex w-full items-center gap-3 rounded-2xl px-4 py-4 text-left text-sm font-medium transition-colors hover:bg-neutral-50"
          >
            <Bookmark className="h-5 w-5" />
            Saved posts
          </button>
          <button
            type="button"
            onClick={() => void openCollection('liked')}
            className="flex w-full items-center gap-3 rounded-2xl px-4 py-4 text-left text-sm font-medium transition-colors hover:bg-neutral-50"
          >
            <Heart className="h-5 w-5" />
            Liked posts
          </button>
          <button
            type="button"
            onClick={handleLogout}
            className="flex w-full items-center gap-3 rounded-2xl px-4 py-4 text-left text-sm font-medium transition-colors hover:bg-neutral-50"
          >
            <LogOut className="h-5 w-5" />
            Log out
          </button>
          <button
            type="button"
            onClick={handleDelete}
            className="flex w-full items-center gap-3 rounded-2xl px-4 py-4 text-left text-sm font-medium text-rose-600 transition-colors hover:bg-rose-50"
          >
            <Trash2 className="h-5 w-5" />
            Delete account
          </button>
        </div>
      ) : view === 'edit' ? (
        <form onSubmit={handleSave} className="space-y-4 rounded-3xl border border-neutral-200/80 bg-surface p-6 shadow-[0_8px_30px_rgba(0,0,0,0.04)]">
          <div className="flex items-center gap-4">
            <Avatar name={me.name} image={me.image} size="lg" />
            <div>
              <h2 className="font-semibold">Profile details</h2>
              <p className="text-sm text-neutral-500">Change your name or profile photo</p>
            </div>
          </div>

          <label className="block space-y-1">
            <span className="text-sm font-medium text-neutral-700">Name</span>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              className="w-full rounded-xl border border-neutral-200 bg-surface px-4 py-3 text-sm focus:border-accent/40 focus:outline-none focus:ring-4 focus:ring-blue-500/10"
            />
          </label>

          <label className="block space-y-1">
            <span className="text-sm font-medium text-neutral-700">Profile image</span>
            <input
              type="file"
              accept="image/*"
              onChange={(e) => setProfileImage(e.target.files?.[0] ?? null)}
              className="w-full text-sm text-neutral-500 file:mr-3 file:rounded-lg file:border-0 file:bg-neutral-100 file:px-3 file:py-2 file:text-sm file:font-medium file:text-neutral-700"
            />
          </label>

          {error && <p role="alert" className="text-sm text-rose-600">{error}</p>}

          <button
            type="submit"
            disabled={saving}
            className="w-full rounded-full bg-accent-strong py-3 text-sm font-semibold text-white transition-colors hover:bg-blue-700 disabled:opacity-60"
          >
            {saving ? 'Saving...' : 'Save changes'}
          </button>
        </form>
      ) : (
        <div>
          {collectionLoading ? (
            <div className="flex justify-center py-16 text-neutral-400">
              <Loader2 className="h-7 w-7 animate-spin" />
            </div>
          ) : error ? (
            <p role="alert" className="text-center text-sm text-rose-600 py-10">{error}</p>
          ) : collectionPosts.length === 0 ? (
            <p className="text-center text-sm text-neutral-400 py-10">
              No {view === 'saved' ? 'saved' : 'liked'} posts yet.
            </p>
          ) : (
            <div className="columns-2 gap-3 md:columns-3">
              {collectionPosts.map((post) => (
                <PostCard
                  key={post.id}
                  post={post}
                  currentUserId={me.id}
                  initialSaved={view === 'saved'}
                  onSavedChange={(saved) => {
                    if (!saved && view === 'saved') {
                      setCollectionPosts((current) => current.filter((item) => item.id !== post.id));
                    }
                  }}
                />
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
