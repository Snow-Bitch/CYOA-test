import React, { useEffect } from 'react';
import { X } from 'lucide-react';

interface ImageLightboxProps {
  image: { src: string; alt: string; caption?: string } | null;
  onClose: () => void;
}

export const ImageLightbox: React.FC<ImageLightboxProps> = ({ image, onClose }) => {
  useEffect(() => {
    if (!image) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [image, onClose]);

  if (!image) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-black/85 p-4 sm:p-8 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={image.alt}
      onClick={onClose}
    >
      <button
        type="button"
        onClick={onClose}
        aria-label="Close image preview"
        className="fixed right-5 top-5 flex h-10 w-10 items-center justify-center rounded-lg border border-white/20 bg-black/60 text-white hover:bg-black/80"
      >
        <X className="h-5 w-5" aria-hidden="true" />
      </button>

      <div
        className="flex max-h-[85vh] max-w-5xl flex-col items-center"
        onClick={(e) => e.stopPropagation()}
      >
        <img
          src={image.src}
          alt={image.alt}
          referrerPolicy="no-referrer"
          className="max-h-[78vh] w-auto rounded-xl border border-white/15 object-contain shadow-2xl"
        />
        {(image.caption || image.alt) && (
          <p className="mt-3 max-w-2xl text-center text-xs leading-relaxed text-neutral-300">
            {image.caption ?? image.alt}
          </p>
        )}
      </div>
    </div>
  );
};
