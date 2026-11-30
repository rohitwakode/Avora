import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Heart, Loader2, MessageCircle, Send, Volume2, VolumeX, X } from 'lucide-react';
import CommentList from '@/components/CommentList';
import { commentOnReel, getReels, likeReel, mediaUrl } from '@/lib/api';
import { useMe } from '@/lib/me';
import type { CommentRes, ReelRes } from '@/lib/types';

export default function ReelsPage() {
  const { me } = useMe();
  const [reels, setReels] = useState<ReelRes[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [muted, setMuted] = useState(true);
  const videoRefs = useRef<(HTMLVideoElement | null)[]>([]);

  useEffect(() => {
    getReels()
      .then(setReels)
      .catch((err) => {
        setLoadError(err instanceof Error ? err.message : 'Could not load reels.');
        setReels([]);
      })
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          const video = entry.target as HTMLVideoElement;
          if (entry.isIntersecting) video.play().catch(() => {});
          else video.pause();
        });
      },
      { threshold: 0.6 }
    );
    videoRefs.current.forEach((v) => v && observer.observe(v));
    return () => observer.disconnect();
  }, [reels]);

  if (loading) {
    return (
      <div className="h-[calc(100vh-8rem)] md:h-screen flex items-center justify-center text-neutral-400 bg-black">
        <Loader2 className="h-8 w-8 animate-spin" />
      </div>
    );
  }

  if (reels.length === 0) {
    return (
      <div className="h-[calc(100vh-8rem)] md:h-screen flex items-center justify-center bg-black text-neutral-400">
        <p className="px-6 text-center text-sm">
          {loadError || 'No reels yet.'}
        </p>
      </div>
    );
  }

  return (
    <div className="h-[calc(100vh-8rem)] md:h-screen snap-y snap-mandatory overflow-y-auto bg-black">
      {reels.map((reel, i) => (
        <ReelItem
          key={reel.id}
          reel={reel}
          index={i}
          videoRefs={videoRefs}
          muted={muted}
          onToggleMute={() => setMuted((m) => !m)}
          currentUserId={me?.id}
        />
      ))}
    </div>
  );
}

interface ReelItemProps {
  reel: ReelRes;
  index: number;
  videoRefs: React.MutableRefObject<(HTMLVideoElement | null)[]>;
  muted: boolean;
  onToggleMute: () => void;
  currentUserId?: number;
}

function ReelItem({ reel, index, videoRefs, muted, onToggleMute, currentUserId }: ReelItemProps) {
  const navigate = useNavigate();
  const [liked, setLiked] = useState(
    currentUserId != null && reel.likes.some((u) => u.id === currentUserId)
  );
  const [likeCount, setLikeCount] = useState(reel.likes.length);
  const [comments, setComments] = useState(reel.comments);
  const [showComments, setShowComments] = useState(false);
  const [commentText, setCommentText] = useState('');
  const [commentBusy, setCommentBusy] = useState(false);
  const [actionError, setActionError] = useState('');
  const videoUrl = mediaUrl(reel.video);

  async function toggleLike() {
    const optimistic = !liked;
    setActionError('');
    setLiked(optimistic);
    setLikeCount((c) => c + (optimistic ? 1 : -1));
    try {
      const updated = await likeReel(reel.id);
      setLiked(updated.likes.some((u) => u.id === currentUserId));
      setLikeCount(updated.likes.length);
    } catch (err) {
      setLiked(!optimistic);
      setLikeCount((c) => c + (optimistic ? -1 : 1));
      setActionError(err instanceof Error ? err.message : 'Could not update like.');
    }
  }

  async function submitComment(event: React.FormEvent) {
    event.preventDefault();
    const text = commentText.trim();
    if (!text || commentBusy) return;
    setCommentBusy(true);
    setActionError('');
    try {
      const created: CommentRes = await commentOnReel(reel.id, text);
      setComments((current) => [...current, created]);
      setCommentText('');
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Could not add comment.');
    } finally {
      setCommentBusy(false);
    }
  }

  return (
    <section className="h-full snap-start relative flex items-center justify-center bg-black">
      {videoUrl && (
        <video
          ref={(el) => {
            videoRefs.current[index] = el;
          }}
          src={videoUrl}
          muted={muted}
          loop
          playsInline
          className="h-full w-full object-contain"
        />
      )}

      <button
        type="button"
        onClick={onToggleMute}
        className="absolute top-4 right-4 p-2 rounded-full bg-black/50 text-white"
        aria-label={muted ? 'Unmute' : 'Mute'}
      >
        {muted ? <VolumeX className="h-5 w-5" /> : <Volume2 className="h-5 w-5" />}
      </button>

      <div className="absolute bottom-8 right-3 flex flex-col items-center gap-5">
        <button
          type="button"
          onClick={toggleLike}
          className="flex flex-col items-center text-white transition-transform active:scale-125"
        >
          <Heart className={`h-7 w-7 drop-shadow ${liked ? 'fill-rose-500 text-rose-500' : ''}`} />
          <span className="text-xs mt-0.5">{likeCount}</span>
        </button>
        <button
          type="button"
          onClick={() => setShowComments(true)}
          className="flex flex-col items-center text-white"
          aria-label="View reel comments"
        >
          <MessageCircle className="h-7 w-7 drop-shadow" />
          <span className="mt-0.5 text-xs">{comments.length}</span>
        </button>
      </div>

      <div className="absolute bottom-8 left-4 right-16 text-white">
        <button
          type="button"
          onClick={() => navigate(`/profile/${reel.user.id}`)}
          className="mb-1 text-xs text-white/90 font-semibold hover:underline"
        >
          @{reel.user.name}
        </button>
        <p className="text-sm leading-snug drop-shadow-md">{reel.caption}</p>
      </div>

      {showComments && (
        <div
          className="absolute inset-0 z-20 flex items-end bg-black/50"
          onClick={() => setShowComments(false)}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-label="Reel comments"
            className="flex max-h-[70%] w-full flex-col rounded-t-2xl bg-white text-neutral-900"
            onClick={(event) => event.stopPropagation()}
          >
            <header className="flex items-center justify-between border-b border-neutral-200 px-4 py-3">
              <h2 className="font-semibold">Comments</h2>
              <button
                type="button"
                onClick={() => setShowComments(false)}
                aria-label="Close comments"
                className="rounded-full p-1 hover:bg-neutral-100"
              >
                <X className="h-5 w-5" />
              </button>
            </header>
            <div className="flex-1 space-y-4 overflow-y-auto p-4">
              {actionError && (
                <p role="alert" className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">
                  {actionError}
                </p>
              )}
              {comments.length === 0 ? (
                <p className="py-8 text-center text-sm text-neutral-500">
                  No comments yet. Start the conversation.
                </p>
              ) : (
                <CommentList comments={comments} currentUserId={currentUserId} />
              )}
            </div>
            <form onSubmit={submitComment} className="flex items-center gap-3 border-t border-neutral-200 p-3">
              <input
                value={commentText}
                onChange={(event) => setCommentText(event.target.value)}
                placeholder="Add a comment..."
                className="min-w-0 flex-1 text-sm outline-none"
              />
              <button
                type="submit"
                disabled={commentBusy || !commentText.trim()}
                className="text-sm font-semibold text-[#0095f6] disabled:opacity-40"
              >
                {commentBusy ? <Loader2 className="h-5 w-5 animate-spin" /> : <Send className="h-5 w-5" />}
              </button>
            </form>
          </section>
        </div>
      )}
    </section>
  );
}
