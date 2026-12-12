import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Loader2, Search, Send, X } from 'lucide-react';
import Avatar from '@/components/Avatar';
import { createChat, getAllUsers, sendMessage } from '@/lib/api';
import { useMe } from '@/lib/me';
import type { UserRes } from '@/lib/types';

interface SharePostDialogProps {
  postId: number;
  onClose: () => void;
}

export default function SharePostDialog({ postId, onClose }: SharePostDialogProps) {
  const navigate = useNavigate();
  const { me } = useMe();
  const [users, setUsers] = useState<UserRes[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [shareError, setShareError] = useState('');
  const [sendingTo, setSendingTo] = useState<number | null>(null);
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setLoadError('');

    getAllUsers()
      .then((allUsers) => {
        if (active) setUsers(allUsers.filter((user) => user.id !== me?.id));
      })
      .catch((error: unknown) => {
        if (active) {
          setLoadError(error instanceof Error ? error.message : 'Could not load people.');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [me?.id, retry]);

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape' && sendingTo === null) onClose();
    }

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [onClose, sendingTo]);

  async function shareWith(user: UserRes) {
    if (sendingTo !== null) return;
    setSendingTo(user.id);
    setShareError('');

    try {
      const conversation = await createChat(user.id);
      await sendMessage(conversation.id, `Check out this post: /posts/${postId}`);
      onClose();
      navigate(`/chats/${conversation.id}`);
    } catch (error) {
      setShareError(error instanceof Error ? error.message : 'Could not share this post.');
      setSendingTo(null);
    }
  }

  const filteredUsers = users.filter((user) =>
    user.name.toLowerCase().includes(search.trim().toLowerCase())
  );

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-black/40 p-4 backdrop-blur-sm"
      onClick={() => sendingTo === null && onClose()}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="share-post-title"
        className="flex max-h-[min(80vh,640px)] w-full max-w-md flex-col overflow-hidden rounded-3xl border border-neutral-200 bg-surface shadow-2xl"
        onClick={(event) => event.stopPropagation()}
      >
        <header className="flex items-center justify-between border-b border-neutral-100 px-5 py-4">
          <div>
            <h2 id="share-post-title" className="text-lg font-semibold text-neutral-900">
              Share post
            </h2>
            <p className="mt-0.5 text-xs text-neutral-500">Choose someone to send it to.</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={sendingTo !== null}
            aria-label="Close share dialog"
            className="rounded-full p-2 text-neutral-500 transition hover:bg-neutral-100 disabled:opacity-50"
          >
            <X className="h-5 w-5" />
          </button>
        </header>

        <label className="relative mx-4 mt-4 block">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search people"
            aria-label="Search people to share with"
            className="w-full rounded-xl border border-neutral-200 bg-neutral-50 py-2.5 pl-10 pr-3 text-sm outline-none focus:border-accent focus:ring-4 focus:ring-blue-500/10"
          />
        </label>

        {shareError && (
          <p role="alert" className="mx-4 mt-3 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">
            {shareError}
          </p>
        )}

        <div className="min-h-32 flex-1 overflow-y-auto p-2">
          {loading ? (
            <div className="flex justify-center py-10 text-accent" role="status">
              <Loader2 className="h-6 w-6 animate-spin" />
              <span className="sr-only">Loading people</span>
            </div>
          ) : loadError ? (
            <div className="px-4 py-8 text-center">
              <p role="alert" className="text-sm text-rose-600">{loadError}</p>
              <button
                type="button"
                onClick={() => setRetry((value) => value + 1)}
                className="mt-3 text-sm font-semibold text-accent hover:underline"
              >
                Try again
              </button>
            </div>
          ) : filteredUsers.length === 0 ? (
            <p className="px-4 py-10 text-center text-sm text-neutral-500">
              {users.length === 0 ? 'There is nobody else to share with yet.' : 'No people found.'}
            </p>
          ) : (
            filteredUsers.map((user) => (
              <button
                key={user.id}
                type="button"
                onClick={() => void shareWith(user)}
                disabled={sendingTo !== null}
                className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition hover:bg-neutral-50 disabled:opacity-60"
              >
                <Avatar name={user.name} image={user.image} size="sm" />
                <span className="min-w-0 flex-1 truncate text-sm font-medium text-neutral-800">
                  {user.name}
                </span>
                {sendingTo === user.id ? (
                  <Loader2 className="h-4 w-4 animate-spin text-accent" />
                ) : (
                  <Send className="h-4 w-4 text-neutral-400" />
                )}
              </button>
            ))
          )}
        </div>
      </section>
    </div>
  );
}
