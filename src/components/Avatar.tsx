import { User } from 'lucide-react';
import { mediaUrl } from '@/lib/api';

interface AvatarProps {
  name?: string | null;
  image?: string | null;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  onClick?: () => void;
}

const sizes: Record<string, string> = {
  xs: 'h-6 w-6',
  sm: 'h-8 w-8',
  md: 'h-10 w-10',
  lg: 'h-14 w-14',
  xl: 'h-24 w-24',
};

export default function Avatar({ name, image, size = 'md', onClick }: AvatarProps) {
  const src = mediaUrl(image);
  const sizeClass = sizes[size];
  const content = src ? (
    <img src={src} alt={name ?? 'avatar'} className="h-full w-full object-cover" />
  ) : (
    <User className="h-1/2 w-1/2 text-neutral-500" strokeWidth={1.7} />
  );

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={!onClick}
      className={`${sizeClass} shrink-0 overflow-hidden rounded-full bg-neutral-200 flex items-center justify-center ${
        onClick ? 'cursor-pointer hover:opacity-80 transition-opacity' : 'cursor-default'
      }`}
      aria-label={name ? `${name}'s profile` : 'Profile'}
    >
      {content}
    </button>
  );
}
