import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bookmark, Heart, MessageCircle, Send } from 'lucide-react';
import Avatar from '@/components/Avatar';
import CommentList from '@/components/CommentList';
import SharePostDialog from '@/components/SharePostDialog';
import { commentOnPost, likePost, mediaUrl, savePost } from '@/lib/api';
import type { PostRes } from '@/lib/types';
import { timeAgo } from '@/lib/time';

interface PostCardProps {
  post: PostRes;
  currentUserId?: number;
  onCommentAdded?: () => void;
  initialSaved?: boolean;
  onSavedChange?: (saved: boolean) => void;
}

export default function PostCard({
  post,
  currentUserId,
  onCommentAdded,
  initialSaved,
  onSavedChange,
}: PostCardProps) {
  const navigate = useNavigate();
  const [liked, setLiked] = useState(
    currentUserId != null && post.likes.some((u) => u.id === currentUserId)
  );
  const [likeCount, setLikeCount] = useState(post.likes.length);
  const [saved, setSaved] = useState(initialSaved ?? Boolean(post.saved));
  const [likeBusy, setLikeBusy] = useState(false);
  const [saveBusy, setSaveBusy] = useState(false);
  const [showComments, setShowComments] = useState(false);
  const [commentText, setCommentText] = useState('');
  const [comments, setComments] = useState(post.comments);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState('');
  const [showShareDialog, setShowShareDialog] = useState(false);

  const img = mediaUrl(post.image);

  async function toggleLike() {
    if (likeBusy) return;
    const optimistic = !liked;
    setLikeBusy(true);
    setActionError('');
    setLiked(optimistic);
    setLikeCount((c) => c + (optimistic ? 1 : -1));
    try {
      const updated = await likePost(post.id);
      setLiked(updated.likes.some((u) => u.id === currentUserId));
      setLikeCount(updated.likes.length);
    } catch (err) {
      setLiked(!optimistic);
      setLikeCount((c) => c + (optimistic ? -1 : 1));
      setActionError(err instanceof Error ? err.message : 'Could not update like.');
    } finally {
      setLikeBusy(false);
    }
  }

  async function toggleSave() {
    if (saveBusy) return;
    const optimistic = !saved;
    setSaveBusy(true);
    setActionError('');
    setSaved(optimistic);
    try {
      const updated = await savePost(post.id);
      const savedNow = updated.saved ?? optimistic;
      setSaved(savedNow);
      onSavedChange?.(savedNow);
    } catch (err) {
      setSaved(!optimistic);
      setActionError(err instanceof Error ? err.message : 'Could not save post.');
    } finally {
      setSaveBusy(false);
    }
  }

  async function submitComment(e: React.FormEvent) {
    e.preventDefault();
    const text = commentText.trim();
    if (!text || busy) return;
    setBusy(true);
    setActionError('');
    try {
      const created = await commentOnPost(post.id, text);
      setComments((prev) => [...prev, created]);
      setCommentText('');
      onCommentAdded?.();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Could not add comment.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <article className="group overflow-hidden rounded-3xl border border-neutral-200/80 bg-surface shadow-[0_8px_30px_rgba(0,0,0,0.05)] transition-all hover:-translate-y-0.5 hover:border-accent/30 hover:shadow-[0_14px_36px_rgba(0,0,0,0.1)]">
      <header className="flex items-center gap-3 px-5 py-4">
        <button
          type="button"
          onClick={() => navigate(`/profile/${post.user.id}`)}
          className="flex min-w-0 flex-1 items-center gap-3 text-left"
        >
          <div className="rounded-full bg-neutral-100 p-[2px]">
            <div className="rounded-full bg-white p-[1px]">
              <Avatar name={post.user.name} image={post.user.image} size="sm" />
            </div>
          </div>
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold">{post.user.name}</p>
            <p className="text-xs text-neutral-500">{timeAgo(post.created_at)}</p>
          </div>
        </button>
      </header>

      {img ? (
        <div className="overflow-hidden bg-neutral-100">
          <img src={img} alt={post.caption || `Post by ${post.user.name}`} className="max-h-[720px] w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.015]" loading="lazy" />
        </div>
      ) : (
        <div className="flex min-h-56 items-center justify-center bg-neutral-100 px-8 py-12 text-center">
          {post.caption && <p className="text-xl font-semibold leading-relaxed">{post.caption}</p>}
        </div>
      )}

      <div className="px-5 pb-5">
        <div className="flex items-center gap-4 py-2 text-neutral-800">
          <button
            type="button"
            onClick={toggleLike}
            aria-label={liked ? 'Unlike post' : 'Like post'}
            className={`transition-transform active:scale-125 ${liked ? 'text-rose-500' : 'hover:text-neutral-500'}`}
          >
            <Heart className={`h-6 w-6 ${liked ? 'fill-rose-500' : ''}`} />
          </button>
          <button
            type="button"
            onClick={() => setShowComments((s) => !s)}
            className="hover:text-neutral-500"
            aria-label="View comments"
          >
            <MessageCircle className="h-6 w-6" />
          </button>
          <button
            type="button"
            onClick={() => setShowShareDialog(true)}
            aria-label="Share post in a message"
            className="hover:text-neutral-500"
          >
            <Send className="h-5 w-5" />
          </button>
          <button
            type="button"
            onClick={toggleSave}
            disabled={saveBusy}
            className="ml-auto hover:text-neutral-500"
            aria-label={saved ? 'Unsave post' : 'Save post'}
          >
            <Bookmark className={`h-6 w-6 ${saved ? 'fill-neutral-900' : ''}`} />
          </button>
        </div>

        <p className="text-sm font-semibold">{likeCount} likes</p>
        {actionError && (
          <p role="alert" className="mt-1 text-xs text-rose-600">{actionError}</p>
        )}
        {post.caption && img && (
          <p className="mt-1 text-sm leading-snug">
            <button type="button" onClick={() => navigate(`/profile/${post.user.id}`)} className="mr-1 font-semibold">
              {post.user.name}
            </button>
            <span>{post.caption}</span>
          </p>
        )}
        {comments.length > 0 && (
          <button
            type="button"
            onClick={() => setShowComments((s) => !s)}
            className="mt-1 text-sm text-neutral-500"
          >
            {showComments ? 'Hide comments' : `View all ${comments.length} comments`}
          </button>
        )}

        {showComments && (
          <div className="mt-3 space-y-3 border-t border-neutral-100 pt-3">
            <CommentList comments={comments} currentUserId={currentUserId} />
            <form onSubmit={submitComment} className="flex gap-2">
              <input
                value={commentText}
                onChange={(e) => setCommentText(e.target.value)}
                placeholder="Add a comment..."
                className="flex-1 border-0 py-2 text-sm outline-none focus:ring-0"
              />
              <button
                type="submit"
                disabled={busy || !commentText.trim()}
                className="px-2 text-sm font-semibold text-accent disabled:opacity-40"
              >
                <Send className="h-5 w-5" />
              </button>
            </form>
          </div>
        )}
      </div>
      {showShareDialog && (
        <SharePostDialog
          postId={post.id}
          onClose={() => setShowShareDialog(false)}
        />
      )}
    </article>
  );
}
