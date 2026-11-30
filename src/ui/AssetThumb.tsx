import { useEffect, useRef, useState } from 'react';
import { clsx } from 'clsx';
import { cachedThumb, requestThumb } from './thumbs3d';

/** a 3D portrait of an asset, rendered lazily when scrolled into view (emoji until then) */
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
  const ref = useRef<HTMLDivElement>(null);
  const [loaded, setLoaded] = useState<{ id: string; url: string } | null>(() => {
    const hit = cachedThumb(id);
    return hit !== undefined ? { id, url: hit } : null;
  });

  // Derive the active URL for the current `id` so changing `id` never shows a stale previous asset's portrait.
  const url = loaded?.id === id ? loaded.url : cachedThumb(id);

  useEffect(() => {
    if (url !== undefined) return;
    const el = ref.current;
    if (!el) return;
    let cancelled = false;
    let cancelReq = () => {};
    const io = new IntersectionObserver(
      (ents) => {
        if (ents.some((e) => e.isIntersecting)) {
          cancelReq = requestThumb(id, (u) => {
            if (!cancelled) setLoaded({ id, url: u });
          });
          io.disconnect();
        }
      },
      { rootMargin: '120px' },
    );
    io.observe(el);
    return () => {
      cancelled = true;
      io.disconnect();
      cancelReq();
    };
  }, [id, url]);

  return (
    <div ref={ref} className={clsx('relative grid place-items-center', className)} style={{ width: size, height: size }}>
      {url ? (
        <img
          key={id}
          src={url}
          alt=""
          draggable={false}
          className={clsx(
            'dd-thumb-in h-full w-full object-contain drop-shadow-[0_4px_6px_rgba(0,0,0,0.25)]',
            silhouette && 'brightness-0 opacity-30',
          )}
        />
      ) : (
        <span
          className={clsx(
            'leading-none drop-shadow-sm',
            url === undefined && 'dd-shimmer-text',
            silhouette && 'grayscale opacity-40',
          )}
          style={{ fontSize: size * 0.52 }}
        >
          {emoji}
        </span>
      )}
    </div>
  );
}
