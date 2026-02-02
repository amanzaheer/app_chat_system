import React, { useState, useRef, useEffect } from "react";
import { Loader2 } from "lucide-react";

const ImageWithLoader = ({
  src,
  alt = "Image",
  className = "",
  onClick,
  maxWidth = "220px",
  maxHeight = "240px",
}) => {
  const [isLoading, setIsLoading] = useState(true);
  const [hasError, setHasError] = useState(false);
  const [displaySrc, setDisplaySrc] = useState(src);
  const [retryAttempt, setRetryAttempt] = useState(0);
  const imgRef = useRef(null);

  useEffect(() => {
    if (!src) {
      setIsLoading(false);
      setHasError(true);
      setDisplaySrc(src);
      setRetryAttempt(0);
      return;
    }

    // Reset states when src changes
    setIsLoading(true);
    setHasError(false);
    setDisplaySrc(src);
    setRetryAttempt(0);
  }, [src]);

  const handleImageLoad = () => {
    setIsLoading(false);
    setHasError(false);
  };

  const handleImageError = () => {
    // Retry a few times with cache-busting before showing failure.
    // This fixes intermittent failures where refresh succeeds.
    const MAX_RETRIES = 3;
    if (!src) {
      setHasError(true);
      setIsLoading(false);
      return;
    }

    if (retryAttempt < MAX_RETRIES) {
      const nextAttempt = retryAttempt + 1;
      setRetryAttempt(nextAttempt);
      setHasError(false);
      setIsLoading(true);

      // cache-bust query param to avoid cached 403/failed responses
      const bust = `rw_img_retry=${Date.now()}_${nextAttempt}`;
      const nextSrc = src.includes("?") ? `${src}&${bust}` : `${src}?${bust}`;

      // small backoff
      setTimeout(() => {
        setDisplaySrc(nextSrc);
      }, 300 * nextAttempt);
      return;
    }

    setHasError(true);
    setIsLoading(false);
  };

  if (hasError) {
    return (
      <div
        className={`flex flex-col items-center justify-center p-4 bg-gray-100 dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700`}
        style={{ maxWidth, maxHeight }}
      >
        <div className="text-4xl mb-2">📷</div>
        <span className="text-sm text-gray-600 dark:text-gray-400 text-center">
          Failed to load image
        </span>
      </div>
    );
  }

  return (
    <div className="relative" style={{ maxWidth, maxHeight }}>
      {/* Loading overlay */}
      {isLoading && (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-gray-100 dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700 z-10">
          <Loader2 className="h-8 w-8 animate-spin text-blue-500 mb-2" />
          <span className="text-sm text-gray-600 dark:text-gray-400">
            Loading image...
          </span>
        </div>
      )}

      {/* Actual image */}
      <img
        ref={imgRef}
        src={displaySrc}
        alt={alt}
        className={`${className} ${
          isLoading ? "opacity-0" : "opacity-100"
        } transition-opacity duration-200`}
        onClick={onClick}
        onLoad={handleImageLoad}
        onError={handleImageError}
        style={{
          maxWidth,
          maxHeight,
          objectFit: "contain",
        }}
      />
    </div>
  );
};

export default ImageWithLoader;
