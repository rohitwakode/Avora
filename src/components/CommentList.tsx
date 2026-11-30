import { useEffect, useState } from 'react';
import { Heart } from 'lucide-react';
import Avatar from '@/components/Avatar';
import { likeComment } from '@/lib/api';
import type { CommentRes } from '@/lib/types';
import { timeAgo } from '@/lib/time';

interface CommentListProps {
  comments: CommentRes[];
  currentUserId?: number;
}

export default function CommentList({ comments, currentUserId }: CommentListProps) {
  const [items, setItems] = useState(comments);
  const [busyIds, setBusyIds] = useState<Set<number>>(() => new Set());
  const [actionError, setActionError] = useState('');

  useEffect(() => {
    setItems(comments);
  }, [comments]);

  async function toggleLike(commentId: number) {
    if (busyIds.has(commentId)) return;
    setBusyIds((ids) => new Set(ids).add(commentId));
    setActionError('');
    try {
      const updated = await likeComment(commentId);
      setItems((current) => current.map((comment) => (
        comment.Id === commentId ? updated : comment
      )));
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Could not update comment like.');
    } finally {
      setBusyIds((ids) => {
        const next = new Set(ids);
        next.delete(commentId);
        return next;
      });
    }
  }

  return (
    <div className="space-y-3">
      {actionError && (
        <p role="alert" className="text-xs text-rose-600">{actionError}</p>
      )}
      {items.map((comment) => {
        const liked = currentUserId != null
          && comment.commentLikes.some((user) => user.id === currentUserId);
        return (
          <div key={comment.Id} className="flex items-start gap-2">
            <Avatar name={comment.userRes?.name} image={comment.userRes?.image} size="xs" />
            <div className="min-w-0 flex-1">
              <p className="text-sm">
                <span className="font-semibold text-neutral-900">{comment.userRes?.name}</span>{' '}
                <span className="text-neutral-700">{comment.comment}</span>
              </p>
              <p className="mt-0.5 text-xs text-neutral-400">{timeAgo(comment.created_at)}</p>
            </div>
            <button
              type="button"
              onClick={() => void toggleLike(comment.Id)}
              disabled={busyIds.has(comment.Id)}
              aria-label={liked ? 'Unlike comment' : 'Like comment'}
              className={`flex shrink-0 items-center gap-1 text-xs ${liked ? 'text-rose-500' : 'text-neutral-400 hover:text-rose-500'}`}
            >
              <Heart className={`h-3.5 w-3.5 ${liked ? 'fill-rose-500' : ''}`} />
              {comment.commentLikes.length > 0 && comment.commentLikes.length}
            </button>
          </div>
        );
      })}
    </div>
  );
}
