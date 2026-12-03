import React, { useEffect } from 'react';
import { X, ChevronLeft, ChevronRight } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { useI18n } from '../utils/i18n';

interface PosterLightboxProps {
  open: boolean;
  onClose: () => void;
  src: string;
  alt: string;
  title: string;
  subtitle?: string;
  badge?: string;
  actions?: React.ReactNode;
  onPrev?: () => void;
  onNext?: () => void;
}

export const PosterLightbox: React.FC<PosterLightboxProps> = ({
  open,
  onClose,
  src,
  alt,
  title,
  subtitle,
  badge,
  actions,
  onPrev,
  onNext,
}) => {
  const { language } = useI18n();

  useEffect(() => {
    if (!open) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
      if (event.key === 'ArrowLeft' && onPrev) onPrev();
      if (event.key === 'ArrowRight' && onNext) onNext();
    };

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [open, onClose, onPrev, onNext]);

  const stop = (event: React.MouseEvent) => event.stopPropagation();

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          id="poster-lightbox"
          role="dialog"
          aria-modal="true"
          aria-label={title}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          className="fixed inset-0 z-[70] flex flex-col bg-white"
          onClick={onClose}
        >
          <div
            className="shrink-0 border-b border-slate-200 bg-white px-3 py-2 sm:px-5 sm:py-2.5"
            onClick={stop}
          >
            <div className="mx-auto flex max-w-6xl items-center justify-between gap-2">
              <div className="flex min-w-0 items-center gap-2">
                {badge && (
                  <span className="shrink-0 rounded-xs bg-slate-100 px-2 py-0.5 text-[11px] font-bold text-slate-600">
                    {badge}
                  </span>
                )}
                <div className="min-w-0">
                  <p className="truncate text-[13px] font-bold text-slate-900 sm:text-sm">{title}</p>
                  {subtitle && (
                    <p className="mt-0.5 truncate text-[11px] text-slate-500 sm:text-xs">{subtitle}</p>
                  )}
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-1.5">
                {actions}
                <button
                  type="button"
                  onClick={onClose}
                  aria-label={language === 'en' ? 'Close' : '閉じる'}
                  className="flex h-10 w-10 items-center justify-center rounded-xs border border-slate-200 bg-white text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>
          </div>

          <div className="flex-1 overflow-auto bg-slate-50" onClick={onClose}>
            <div className="relative flex min-h-full items-start justify-center px-2 py-3 sm:px-6 sm:py-6">
              <img
                src={src}
                alt={alt}
                referrerPolicy="no-referrer"
                onClick={stop}
                className="h-auto w-full max-w-3xl rounded-xs bg-white shadow-sm ring-1 ring-slate-200"
              />

              {onPrev && (
                <button
                  type="button"
                  onClick={(event) => {
                    event.stopPropagation();
                    onPrev();
                  }}
                  aria-label={language === 'en' ? 'Previous page' : '前のページ'}
                  className="absolute left-2 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border border-slate-200 bg-white/95 text-slate-700 shadow-md transition-colors hover:bg-white cursor-pointer sm:left-4"
                >
                  <ChevronLeft className="h-5 w-5" />
                </button>
              )}

              {onNext && (
                <button
                  type="button"
                  onClick={(event) => {
                    event.stopPropagation();
                    onNext();
                  }}
                  aria-label={language === 'en' ? 'Next page' : '次のページ'}
                  className="absolute right-2 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border border-slate-200 bg-white/95 text-slate-700 shadow-md transition-colors hover:bg-white cursor-pointer sm:right-4"
                >
                  <ChevronRight className="h-5 w-5" />
                </button>
              )}
            </div>
          </div>

          <p
            onClick={onClose}
            className="shrink-0 border-t border-slate-200 bg-white px-3 py-2 text-center text-[11px] text-slate-400 sm:text-xs cursor-pointer"
          >
            {language === 'en' ? 'Tap outside the poster to close.' : 'ポスターの外側をタップすると閉じます。'}
          </p>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
