import { useState } from 'react';
import { clsx } from 'clsx';
import { thumbOf } from 'world-engine/assets/thumbs';

/** an asset's picture, fetched when it scrolls into view (its emoji when there is none) */
export function AssetThumb({
  id,
  emoji,
  className,
  size = 56,
  silhouette,
}: {
  id: string;
  emoji: string;
  className?: string;
  size?: number;
  silhouette?: boolean;
}) {
  const [failed, setFailed] = useState<string | null>(null);
  return (
    <div className={clsx('relative grid place-items-center', className)} style={{ width: size, height: size }}>
      {failed !== id ? (
        <img
          key={id}
          src={thumbOf(id)}
          alt=""
          loading="lazy"
          decoding="async"
          draggable={false}
          onError={() => setFailed(id)}
          className={clsx(
            'dd-thumb-in h-full w-full object-contain drop-shadow-[0_4px_6px_rgba(0,0,0,0.25)]',
            silhouette && 'brightness-0 opacity-30',
          )}
        />
      ) : (
        <span className={clsx('leading-none drop-shadow-sm', silhouette && 'grayscale opacity-40')} style={{ fontSize: size * 0.52 }}>
          {emoji}
        </span>
      )}
    </div>
  );
}
