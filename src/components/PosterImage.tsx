import React, { useState, useRef, useId } from 'react';
import { ZoomIn, Image as ImageIcon, Upload, CheckCircle2 } from 'lucide-react';
import { useI18n } from '../utils/i18n';
import { PosterLightbox } from './PosterLightbox';

interface PosterImageProps {
  src?: string;
  posterFile?: string;
  posterImage?: string;
  image?: string;
  title?: string;
  alt?: string;
  className?: string;
  allowZoom?: boolean;
  aspectRatio?: 'auto' | 'poster' | 'square' | 'video';
  onPosterUploaded?: (url: string) => void;
}

export const getPosterCandidateUrls = (src?: string, posterFile?: string, posterImage?: string, image?: string, title?: string): string[] => {
  const candidates: string[] = [];
  const add = (url?: string) => {
    if (url && url.trim() && !candidates.includes(url)) {
      candidates.push(url);
    }
  };

  [src, posterImage, image].forEach((u) => {
    if (u && (u.startsWith('http://') || u.startsWith('https://') || u.startsWith('data:'))) {
      add(u);
    }
  });

  const rawTarget = posterFile || posterImage || image || src || '';
  const fileName = rawTarget.split('/').pop()?.split('\\').pop() || '';
  const withoutExt = fileName.replace(/\.[^/.]+$/, '');

  const baseNames: string[] = [];
  if (fileName) baseNames.push(fileName);
  if (withoutExt && withoutExt !== fileName) {
    baseNames.push(`${withoutExt}.png`);
    baseNames.push(`${withoutExt}.jpg`);
    baseNames.push(`${withoutExt}.jpeg`);
    baseNames.push(`${withoutExt}.webp`);
  }
  if (title && title.trim()) {
    const cleanTitle = title.trim();
    if (!baseNames.includes(cleanTitle)) {
      baseNames.push(`${cleanTitle}.png`);
      baseNames.push(`${cleanTitle}.jpg`);
      baseNames.push(`${cleanTitle}.jpeg`);
    }
  }

  const prefixes = [
    '/stageposter/',
    '/SGfes/',
    '/images/schedule/',
    '/classposter/',
    '/images/classes/',
    '/images/projects/',
    '/images/alumni/',
    '/images/',
    '/'
  ];

  if (
    posterImage &&
    (posterImage.startsWith('/stageposter/') ||
      posterImage.startsWith('/SGfes/') ||
      posterImage.startsWith('/images/schedule/') ||
      posterImage.startsWith('/classposter/'))
  ) {
    add(posterImage);
    try {
      add(encodeURI(posterImage));
    } catch {}
  }

  for (const prefix of prefixes) {
    for (const name of baseNames) {
      add(`${prefix}${name}`);
      try {
        const encodedName = encodeURIComponent(name);
        if (encodedName !== name) {
          add(`${prefix}${encodedName}`);
        }
      } catch {}
    }
  }

  add(posterImage);
  add(image);
  add(src);

  return candidates.slice(0, 32);
};

export const PosterImage: React.FC<PosterImageProps> = ({
  src,
  posterFile,
  posterImage,
  image,
  title,
  alt,
  className = '',
  allowZoom = true,
  onPosterUploaded
}) => {
  const { language } = useI18n();
  const fileInputId = useId();
  const displayAlt = alt || title || 'SGfes 2026';
  const [candidateIndex, setCandidateIndex] = useState<number>(0);
  const [hasError, setHasError] = useState<boolean>(false);
  const [isZoomed, setIsZoomed] = useState<boolean>(false);
  const [uploadedSrc, setUploadedSrc] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState<boolean>(false);
  const [uploadSuccess, setUploadSuccess] = useState<boolean>(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const candidateUrls = React.useMemo(() => {
    if (uploadedSrc) return [uploadedSrc];
    return getPosterCandidateUrls(src, posterFile, posterImage, image, title);
  }, [src, posterFile, posterImage, image, title, uploadedSrc]);

  const currentUrl = candidateUrls[candidateIndex];

  const handleError = () => {
    if (candidateIndex + 1 < candidateUrls.length) {
      setCandidateIndex(prev => prev + 1);
    } else {
      setHasError(true);
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsUploading(true);
    const reader = new FileReader();
    reader.onload = async (event) => {
      const base64 = event.target?.result as string;
      setUploadedSrc(base64);
      setHasError(false);
      setUploadSuccess(true);
      setIsUploading(false);

      if (onPosterUploaded) {
        onPosterUploaded(base64);
      }

      try {
        const targetName = posterFile || file.name || `${title || 'poster'}.jpg`;
        await fetch('/api/upload-poster', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            fileName: targetName,
            dataBase64: base64,
            folder: 'schedule'
          })
        });
      } catch {}

      setTimeout(() => setUploadSuccess(false), 3000);
    };
    reader.readAsDataURL(file);
  };

  if (hasError || !currentUrl) {
    if (!allowZoom) {
      return (
        <div 
          id="poster-thumb-placeholder"
          className={`flex flex-col items-center justify-center bg-slate-100 text-slate-400 select-none p-1 ${className}`}
        >
          <ImageIcon className="w-5 h-5 text-slate-300 mb-0.5" />
          <span className="text-[9px] font-bold text-slate-500 text-center line-clamp-1 leading-tight px-0.5">
            {title || 'ポスター'}
          </span>
        </div>
      );
    }

    return (
      <div 
        id="poster-placeholder-card"
        className={`flex flex-col items-center justify-center bg-slate-50 border border-slate-200 text-slate-500 p-4 rounded-xs select-none relative overflow-hidden transition-all ${className}`}
      >
        <input 
          id={fileInputId}
          ref={fileInputRef}
          type="file" 
          accept="image/*" 
          className="hidden" 
          onChange={handleFileChange}
        />
        
        <div className="w-10 h-10 rounded-full bg-slate-100 flex items-center justify-center text-slate-400 mb-2 shadow-2xs">
          <ImageIcon className="w-5 h-5 text-slate-400" />
        </div>

        <span className="text-xs font-bold text-slate-700 text-center line-clamp-2 px-1 mb-1">
          {title || 'ポスター'}
        </span>

        <span className="text-[10px] text-slate-400 text-center mb-3">
          {posterFile ? `${posterFile}` : (language === 'en' ? 'Official Poster' : '公式ポスター')}
        </span>

        <button
          id={`upload-poster-btn-${title || 'item'}`}
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            fileInputRef.current?.click();
          }}
          disabled={isUploading}
          className="inline-flex items-center space-x-1 px-2.5 py-1 text-[11px] font-bold bg-white hover:bg-slate-50 text-slate-700 border border-slate-300 rounded-xs shadow-2xs transition-colors cursor-pointer"
        >
          {uploadSuccess ? (
            <>
              <CheckCircle2 className="w-3 h-3 text-emerald-600" />
              <span className="text-emerald-700">{language === 'en' ? 'Loaded!' : '読込完了'}</span>
            </>
          ) : isUploading ? (
            <span>{language === 'en' ? 'Loading...' : '読込中...'}</span>
          ) : (
            <>
              <Upload className="w-3 h-3 text-slate-500" />
              <span>{language === 'en' ? 'Upload Image' : 'ポスター設定'}</span>
            </>
          )}
        </button>
      </div>
    );
  }

  return (
    <>
      <div 
        id="poster-image-container"
        className={`relative group overflow-hidden bg-slate-100 select-none ${className}`}
      >
        <img
          src={currentUrl}
          alt={displayAlt}
          referrerPolicy="no-referrer"
          onError={handleError}
          className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
        />
        {allowZoom && (
          <button
            id="zoom-poster-btn"
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setIsZoomed(true);
            }}
            className="absolute bottom-2 right-2 bg-white/95 hover:bg-white text-slate-700 p-2 rounded-full border border-slate-200 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity cursor-pointer shadow-sm"
            title={language === 'en' ? 'Zoom Poster' : 'ポスターを拡大'}
          >
            <ZoomIn className="w-4 h-4" />
          </button>
        )}
      </div>

      <PosterLightbox
        open={isZoomed}
        onClose={() => setIsZoomed(false)}
        src={currentUrl}
        alt={displayAlt}
        title={displayAlt}
        subtitle={language === 'en' ? 'Official Poster' : '公式ポスター'}
      />
    </>
  );
};
