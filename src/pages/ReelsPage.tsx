import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Heart, Loader2, MessageCircle, Send, Volume2, VolumeX, X } from 'lucide-react';
import Avatar from '@/components/Avatar';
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
      <div className="flex h-[calc(100dvh-8.75rem-env(safe-area-inset-top)-env(safe-area-inset-bottom))] items-center justify-center bg-transparent text-neutral-400 md:h-[calc(100dvh-72px)]">
        <Loader2 className="h-8 w-8 animate-spin" />
      </div>
    );
  }

  if (reels.length === 0) {
    return (
      <div className="flex h-[calc(100dvh-8.75rem-env(safe-area-inset-top)-env(safe-area-inset-bottom))] items-center justify-center bg-transparent px-6 text-center text-sm text-neutral-500 md:h-[calc(100dvh-72px)]">
        <p>{loadError || 'No reels yet.'}</p>
      </div>
    );
  }

  return (
    <div className="h-[calc(100dvh-8.75rem-env(safe-area-inset-top)-env(safe-area-inset-bottom))] snap-y snap-mandatory overflow-y-auto scroll-smooth bg-transparent md:h-[calc(100dvh-72px)]">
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
    <section className="flex h-full snap-start items-center justify-center md:px-6 md:py-5">
      <div className="relative h-full w-full overflow-hidden bg-neutral-950 shadow-xl md:aspect-[9/16] md:h-full md:max-h-[780px] md:w-auto md:max-w-[440px] md:rounded-[28px] md:shadow-[0_24px_70px_rgba(15,23,42,0.2)]">
        {videoUrl && (
          <video
            ref={(el) => {
              videoRefs.current[index] = el;
            }}
            src={videoUrl}
            muted={muted}
            loop
            playsInline
            className="absolute inset-0 h-full w-full object-cover"
          />
        )}

        <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/25 via-transparent to-black/75" />

        <div className="absolute left-4 top-4 rounded-full border border-white/20 bg-black/25 px-3 py-1.5 text-[11px] font-semibold tracking-[0.18em] text-white/95 backdrop-blur-md">
          REELS
        </div>
        <button
          type="button"
          onClick={onToggleMute}
          className="absolute right-4 top-4 rounded-full border border-white/20 bg-black/30 p-2.5 text-white backdrop-blur-md transition hover:bg-black/50"
          aria-label={muted ? 'Unmute' : 'Mute'}
        >
          {muted ? <VolumeX className="h-5 w-5" /> : <Volume2 className="h-5 w-5" />}
        </button>

        <div className="absolute bottom-7 right-3 flex flex-col items-center gap-5">
          <button
            type="button"
            onClick={toggleLike}
            aria-label={liked ? 'Unlike reel' : 'Like reel'}
            className="flex flex-col items-center text-white transition-transform active:scale-125"
          >
            <span className="rounded-full bg-black/25 p-2.5 backdrop-blur-sm">
              <Heart className={`h-6 w-6 drop-shadow ${liked ? 'fill-rose-500 text-rose-500' : ''}`} />
            </span>
            <span className="mt-1 text-xs font-medium drop-shadow">{likeCount}</span>
          </button>
          <button
            type="button"
            onClick={() => setShowComments(true)}
            className="flex flex-col items-center text-white"
            aria-label="View reel comments"
          >
            <span className="rounded-full bg-black/25 p-2.5 backdrop-blur-sm">
              <MessageCircle className="h-6 w-6 drop-shadow" />
            </span>
            <span className="mt-1 text-xs font-medium drop-shadow">{comments.length}</span>
          </button>
        </div>

        <div className="absolute bottom-7 left-4 right-[4.5rem] text-white">
          <div className="mb-3 flex items-center gap-2.5">
            <span className="rounded-full border-2 border-white/90 shadow-md">
              <Avatar
                name={reel.user.name}
                image={reel.user.image}
                size="sm"
                onClick={() => navigate(`/profile/${reel.user.id}`)}
              />
            </span>
            <button
              type="button"
              onClick={() => navigate(`/profile/${reel.user.id}`)}
              className="truncate text-left text-sm font-semibold drop-shadow hover:underline"
            >
              {reel.user.name}
            </button>
          </div>
          <p className="line-clamp-3 text-sm leading-relaxed text-white/95 drop-shadow-md">
            {reel.caption}
          </p>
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
              className="flex max-h-[70%] w-full flex-col rounded-t-2xl bg-surface text-neutral-900"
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
                  className="text-sm font-semibold text-accent disabled:opacity-40"
                >
                  {commentBusy ? <Loader2 className="h-5 w-5 animate-spin" /> : <Send className="h-5 w-5" />}
                </button>
              </form>
            </section>
          </div>
        )}
      </div>
    </section>
  );
}
