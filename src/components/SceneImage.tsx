import React, { useState } from 'react';
import { ImageOff, Maximize2 } from 'lucide-react';
import { resolveMediaSrc } from '../engine/loader';
import type { ImageAspect, ImageLayout } from '../engine/types';

interface SceneImageProps {
  src: string;
  alt: string;
  caption?: string;
  layout?: ImageLayout;
  aspect?: ImageAspect;
  onZoom?: (resolvedSrc: string, alt: string, caption?: string) => void;
}

const ASPECT_CLASSES: Record<ImageAspect, string> = {
  '16:9': 'aspect-video',
  '4:3': 'aspect-[4/3]',
  '1:1': 'aspect-square',
  auto: '',
};

export const SceneImage: React.FC<SceneImageProps> = ({
  src,
  alt,
  caption,
  layout = 'center',
  aspect = 'auto',
  onZoom,
}) => {
  const [failed, setFailed] = useState(false);
  const resolvedSrc = resolveMediaSrc(src);

  const layoutClasses: Record<ImageLayout, string> = {
    full: 'w-full my-6',
    center: 'w-full max-w-xl mx-auto my-6',
    'float-left': 'w-full md:w-64 md:float-left md:mr-6 md:mb-4 my-4',
    'float-right': 'w-full md:w-64 md:float-right md:ml-6 md:mb-4 my-4',
  };

  return (
    <figure className={layoutClasses[layout]}>
      <div
        className={`group relative overflow-hidden rounded-xl border border-[var(--cyoa-border)] bg-[var(--cyoa-surface)] ${ASPECT_CLASSES[aspect]}`}
      >
        {failed || !resolvedSrc ? (
          <div className="flex min-h-[180px] flex-col items-center justify-center gap-2 p-6 text-center text-[var(--cyoa-text-muted)]">
            <ImageOff className="h-6 w-6 opacity-60" aria-hidden="true" />
            <p className="text-xs font-medium text-[var(--cyoa-text-secondary)]">
              Image unavailable
            </p>
            <p className="max-w-xs text-xs leading-relaxed">{alt}</p>
          </div>
        ) : (
          <>
            <img
              src={resolvedSrc}
              alt={alt}
              referrerPolicy="no-referrer"
              onError={() => setFailed(true)}
              className="block h-full w-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.015]"
            />
            {onZoom && (
              <button
                type="button"
                onClick={() => onZoom(resolvedSrc, alt, caption)}
                aria-label={`Inspect image: ${alt}`}
                className="absolute right-3 top-3 flex h-9 w-9 items-center justify-center rounded-lg border border-white/20 bg-black/55 text-white opacity-0 backdrop-blur-sm transition-opacity duration-150 group-hover:opacity-100 focus-visible:opacity-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
              >
                <Maximize2 className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
          </>
        )}
      </div>
      {caption && (
        <figcaption className="mt-2.5 text-center text-xs leading-relaxed text-[var(--cyoa-text-muted)]">
          {caption}
        </figcaption>
      )}
    </figure>
  );
};
