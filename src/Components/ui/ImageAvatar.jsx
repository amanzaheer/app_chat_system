import React, { useState } from "react";

// Lightweight image avatar with loader and fallback initial
export default function ImageAvatar({
  src,
  alt = "avatar",
  size = 40, // px
  className = "",
  fallbackInitial = "U",
  round = true,
  priority = false,
}) {
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState(false);

  const dimension = typeof size === "number" ? `${size}px` : size;

  if (!src || error) {
    return (
      <div
        className={`flex items-center justify-center ${
          round ? "rounded-full" : "rounded"
        } bg-gradient-to-br from-blue-500 to-blue-600 text-white font-semibold shadow ${className}`}
        style={{ width: dimension, height: dimension }}
      >
        {String(fallbackInitial || "U")
          .toUpperCase()
          .slice(0, 1)}
      </div>
    );
  }

  return (
    <div
      className={`relative overflow-hidden ${
        round ? "rounded-full" : "rounded"
      } ${className}`}
      style={{ width: dimension, height: dimension }}
    >
      {!loaded && (
        <div className="absolute inset-0 flex items-center justify-center bg-black/5">
          <div className="h-4 w-4 border-2 border-gray-300 border-t-blue-500 rounded-full animate-spin" />
        </div>
      )}
      <img
        src={src}
        alt={alt}
        onLoad={() => setLoaded(true)}
        onError={() => setError(true)}
        className={`object-cover w-full h-full ${
          loaded ? "opacity-100" : "opacity-0"
        }`}
        decoding="async"
        loading={priority ? "eager" : "lazy"}
        fetchPriority={priority ? "high" : "auto"}
      />
    </div>
  );
}
