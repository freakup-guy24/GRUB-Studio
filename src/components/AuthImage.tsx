import { useEffect, useState } from 'react';
import { ImageOff } from 'lucide-react';
import { ApiAuthError, fetchSessionBlob } from '../lib/api.ts';

interface AuthImageProps {
  token: string | null;
  sessionKey?: string | null;
  sessionId: string;
  relPath: string;
  cacheKey?: string;
  alt: string;
  className?: string;
  onAuthError?: () => void;
}

export function AuthImage({
  token,
  sessionKey,
  sessionId,
  relPath,
  cacheKey = '',
  alt,
  className = '',
  onAuthError,
}: AuthImageProps) {
  const [src, setSrc] = useState<string | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    let active = true;
    let objectUrl: string | null = null;
    setError(false);

    fetchSessionBlob(token, sessionId, relPath, sessionKey)
      .then((blob) => {
        if (!active) return;
        objectUrl = URL.createObjectURL(blob);
        setSrc(objectUrl);
      })
      .catch((err) => {
        if (!active) return;
        if (err instanceof ApiAuthError) {
          onAuthError?.();
          return;
        }
        setError(true);
      });

    return () => {
      active = false;
      if (objectUrl) {
        URL.revokeObjectURL(objectUrl);
      }
    };
  }, [token, sessionKey, sessionId, relPath, cacheKey, onAuthError]);

  if (error) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-[#16141D] text-[#767085] gap-2 ${className}`}
      >
        <ImageOff className="w-5 h-5" />
        <span className="text-xs">Unable to load image</span>
      </div>
    );
  }

  if (!src) {
    return <div className={`animate-pulse bg-[#1A1723] ${className}`} />;
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      className={className}
    />
  );
}
