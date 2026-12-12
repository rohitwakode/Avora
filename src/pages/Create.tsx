import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Film, Image as ImageIcon, Loader2, Camera } from 'lucide-react';
import { createPost, createReel, createStory } from '@/lib/api';

type Tab = 'post' | 'reel' | 'story';

export default function Create() {
  const navigate = useNavigate();
  const [tab, setTab] = useState<Tab>('post');
  const [caption, setCaption] = useState('');
  const [title, setTitle] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    return () => {
      if (preview) URL.revokeObjectURL(preview);
    };
  }, [preview]);

  function pickFile(e: React.ChangeEvent<HTMLInputElement>, kind: Tab) {
    const f = e.target.files?.[0] ?? null;
    setFile(f);
    setPreview(f ? URL.createObjectURL(f) : null);
    void kind;
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!file || busy) return;
    setBusy(true);
    setError('');
    try {
      if (tab === 'post') await createPost(caption, file);
      else if (tab === 'reel') await createReel(file, caption);
      else await createStory(title, caption, file);
      navigate(tab === 'reel' ? '/reels' : '/');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload failed');
    } finally {
      setBusy(false);
    }
  }

  const accept = tab === 'reel' ? 'video/*' : 'image/*';

  return (
    <div className="mx-auto max-w-2xl px-4 py-8">
      <h1 className="mb-7 text-center text-3xl font-semibold tracking-tight text-neutral-900">Create something</h1>

      <div className="mb-6 flex gap-2 rounded-full border border-neutral-200/80 bg-surface p-1.5 shadow-sm">
        {(
          [
            ['post', 'Post', ImageIcon],
            ['reel', 'Reel', Film],
            ['story', 'Story', Camera],
          ] as const
        ).map(([key, label, Icon]) => (
          <button
            key={key}
            type="button"
            onClick={() => {
              setTab(key);
              setFile(null);
              setPreview(null);
              setCaption('');
              setTitle('');
              setError('');
            }}
            className={`flex flex-1 items-center justify-center gap-1.5 rounded-full py-2.5 text-sm font-medium transition-colors ${
              tab === key ? 'bg-neutral-100 text-neutral-900' : 'text-neutral-500 hover:bg-neutral-50'
            }`}
          >
            <Icon className="h-4 w-4" />
            {label}
          </button>
        ))}
      </div>

      <form onSubmit={handleSubmit} className="space-y-5 rounded-3xl border border-neutral-200/80 bg-surface p-5 shadow-[0_8px_30px_rgba(0,0,0,0.05)] sm:p-7">
        <label className="block">
          <input
            type="file"
            accept={accept}
            onChange={(e) => pickFile(e, tab)}
            required
            className="hidden"
          />
          <div className="flex min-h-72 flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-neutral-300 bg-neutral-100 p-4 transition-colors hover:border-accent/50 hover:bg-blue-50/50">
            {preview ? (
              tab === 'reel' ? (
                <video src={preview} className="max-h-56 rounded-lg" muted playsInline />
              ) : (
                <img src={preview} alt="preview" className="max-h-56 rounded-lg object-cover" />
              )
            ) : (
              <>
                {tab === 'reel' ? (
                  <Film className="h-8 w-8 text-neutral-400" />
                ) : (
                  <ImageIcon className="h-8 w-8 text-neutral-400" />
                )}
                <span className="text-sm text-neutral-500">
                  Choose a {tab === 'reel' ? 'video' : 'photo'}
                </span>
              </>
            )}
          </div>
        </label>

        {tab === 'story' && (
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Title"
            required
            className="w-full rounded-xl border border-neutral-300 bg-surface px-4 py-3 text-sm focus:border-accent/50 focus:outline-none focus:ring-4 focus:ring-blue-500/10"
          />
        )}

        <textarea
          value={caption}
          onChange={(e) => setCaption(e.target.value)}
          placeholder={tab === 'story' ? 'Caption (optional)' : 'Write a caption...'}
          rows={3}
          className="w-full resize-none rounded-xl border border-neutral-300 bg-surface px-4 py-3 text-sm focus:border-accent/50 focus:outline-none focus:ring-4 focus:ring-blue-500/10"
        />

        {error && (
          <p className="text-sm text-rose-600 bg-rose-50 border border-rose-100 rounded-lg px-3 py-2">
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={!file || busy}
          className="flex w-full items-center justify-center gap-2 rounded-full bg-accent-strong py-3 text-sm font-semibold text-white transition-colors hover:bg-blue-700 disabled:opacity-50"
        >
          {busy && <Loader2 className="h-4 w-4 animate-spin" />}
          Share {tab}
        </button>
      </form>
    </div>
  );
}
