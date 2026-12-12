import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Loader2, RefreshCw } from 'lucide-react';
import PostCard from '@/components/PostCard';
import { getPost } from '@/lib/api';
import { useMe } from '@/lib/me';
import type { PostRes } from '@/lib/types';

export default function PostDetail() {
  const { id } = useParams<{ id: string }>();
  const postId = Number(id);
  const validPostId = Number.isInteger(postId) && postId > 0;
  const { me } = useMe();
  const [post, setPost] = useState<PostRes | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    let active = true;

    if (!validPostId) {
      setError('This post link is invalid.');
      setLoading(false);
      return () => {
        active = false;
      };
    }

    setLoading(true);
    setError('');
    getPost(postId)
      .then((loadedPost) => {
        if (active) setPost(loadedPost);
      })
      .catch((loadError: unknown) => {
        if (active) {
          setError(loadError instanceof Error ? loadError.message : 'Could not load this post.');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [id, postId, retry, validPostId]);

  return (
    <main className="mx-auto max-w-2xl px-4 py-6 sm:px-6">
      <Link
        to="/"
        className="mb-5 inline-flex items-center gap-2 rounded-full px-3 py-2 text-sm font-medium text-neutral-600 transition hover:bg-neutral-100 hover:text-neutral-900"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to feed
      </Link>

      {loading ? (
        <div className="flex justify-center py-24 text-accent" role="status">
          <Loader2 className="h-7 w-7 animate-spin" />
          <span className="sr-only">Loading post</span>
        </div>
      ) : error ? (
        <div className="rounded-3xl border border-neutral-200 bg-surface px-6 py-12 text-center">
          <p role="alert" className="text-sm text-rose-600">{error}</p>
          {validPostId && (
            <button
              type="button"
              onClick={() => setRetry((value) => value + 1)}
              className="mt-4 inline-flex items-center gap-2 rounded-full bg-accent-strong px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700"
            >
              <RefreshCw className="h-4 w-4" />
              Try again
            </button>
          )}
        </div>
      ) : post ? (
        <PostCard post={post} currentUserId={me?.id} />
      ) : null}
    </main>
  );
}
