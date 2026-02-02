import React, { useState, useCallback } from "react";
import { Grid } from "@giphy/react-components";
import { GiphyFetch } from "@giphy/js-fetch-api";
import { Search, X } from "lucide-react";

// Initialize GIPHY - You'll need to get a free API key from https://developers.giphy.com/
// Add it to your .env file as VITE_GIPHY_API_KEY
const GIPHY_API_KEY =
  import.meta.env.VITE_GIPHY_API_KEY ||
  "4Z3Z3Z3Z3Z3Z3Z3Z3Z3Z3Z3Z3Z3Z3Z3";
const gf = new GiphyFetch(GIPHY_API_KEY);

// Pick the best (small enough) GIF rendition for upload
const pickBestUploadImage = (images, maxBytes = 800000) => {
  if (!images) return null;

  // Prefer small variants first
  const preferenceOrder = [
    "fixed_height_small",
    "fixed_width_small",
    "downsized",
    "fixed_height",
    "fixed_width",
    "original",
  ];

  let best = null;
  let fallback = null;

  preferenceOrder.forEach((key) => {
    const img = images[key];
    if (!img || !img.url) return;

    const sizeBytes = img.size ? parseInt(img.size, 10) : Infinity;

    // First non-empty image as fallback
    if (!fallback) {
      fallback = img;
    }

    if (!Number.isFinite(sizeBytes) || sizeBytes <= 0) return;

    if (sizeBytes <= maxBytes) {
      if (!best || sizeBytes < best.sizeBytes) {
        best = { img, sizeBytes };
      }
    }
  });

  if (best) return best.img;
  return fallback || images.original || null;
};

export default function GiftPicker({
  onGiftSelect,
  darkMode = false,
  onClose,
  searchTerm = "",
}) {
  const [searchValue, setSearchValue] = useState(searchTerm || "");
  const [searchKey, setSearchKey] = useState(0);
  const [error, setError] = useState(null);
  const [isLoading, setIsLoading] = useState(true);

  const fetchGifs = useCallback(
    (offset) => {
      setError(null);
      setIsLoading(true);

      const handlePromise = (promise) =>
        promise
          .then((res) => {
            setIsLoading(false);
            return res;
          })
          .catch((err) => {
            console.error("Error fetching GIFs:", err);
            setError("Failed to load gifts. Please check your API key.");
            setIsLoading(false);
            return { data: [] };
          });

      if (searchValue.trim()) {
        return handlePromise(gf.search(searchValue, { offset, limit: 20 }));
      }
      // Default to trending gifts/celebration GIFs
      return handlePromise(gf.trending({ offset, limit: 20, type: "gifs" }));
    },
    [searchValue]
  );

  // Real-time search handler: update results as the user types
  const handleSearchChange = (e) => {
    const value = e.target.value;
    setSearchValue(value);
    // Bump key so Grid refetches with new term immediately
    setSearchKey((prev) => prev + 1);
    setIsLoading(true);
  };

  const handleGifClick = (gif) => {
    if (!onGiftSelect) return;

    // Prefer the smallest reasonable GIF variant for upload to stay under
    // backend size limits, while keeping original for preview quality.
    const images = gif.images || {};
    const smallImage =
      images.fixed_height_small ||
      images.fixed_width_small ||
      images.preview_gif ||
      images.downsized_small ||
      images.downsized ||
      images.original;

    const uploadUrl = smallImage?.url || images.original?.url;
    const previewUrl = images.original?.url || uploadUrl;

    onGiftSelect({
      url: uploadUrl, // Smaller size for upload
      previewUrl, // Original for preview when available
      width: smallImage?.width || images.original?.width,
      height: smallImage?.height || images.original?.height,
      title: gif.title || "Gift",
      id: gif.id,
    });
  };

  return (
    <div
      className="rounded-lg overflow-hidden"
      style={{
        background: darkMode
          ? "rgba(30, 41, 59, 0.95)"
          : "rgba(255, 255, 255, 0.98)",
        border: darkMode
          ? "1px solid rgba(71, 85, 105, 0.3)"
          : "1px solid rgba(226, 232, 240, 0.8)",
        boxShadow: darkMode
          ? "0 2px 8px rgba(0, 0, 0, 0.2)"
          : "0 2px 8px rgba(0, 0, 0, 0.08)",
        backdropFilter: "blur(8px)",
        WebkitBackdropFilter: "blur(8px)",
        width: "400px",
        height: "520px",
        display: "flex",
        flexDirection: "column",
      }}
    >
      {/* Header with search */}
      <div className="p-3 border-b border-gray-200 dark:border-gray-700">
        <div className="flex items-center gap-2">
          {/* Simple form wrapper (submit is ignored, search is real-time) */}
          <form
            onSubmit={(e) => e.preventDefault()}
            className="flex-1 flex items-center gap-2"
          >
            <div className="relative flex-1">
              <Search className="absolute left-2 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
              <input
                type="text"
                value={searchValue}
                onChange={handleSearchChange}
                placeholder="Search gifts (hi, hey, love, etc.)"
                className="w-full pl-8 pr-3 py-2 rounded-lg bg-gray-100 dark:bg-gray-800 text-sm border-none focus:outline-none focus:ring-2 focus:ring-blue-500 sidebar-text"
              />
            </div>
          </form>
          {onClose && (
            <button
              onClick={onClose}
              className="p-2 hover:bg-gray-200 dark:hover:bg-gray-700 rounded-lg transition-colors"
            >
              <X className="h-4 w-4 sidebar-secondary-text" />
            </button>
          )}
        </div>
      </div>

      {/* GIF Grid */}
      <div
        className="flex-1 overflow-y-auto"
        style={{
          // Fill remaining space; height fixed by outer container
          height: "100%",
        }}
      >
        {error ? (
          <div className="p-4 text-center">
            <p className="text-sm text-red-500 dark:text-red-400 mb-2">{error}</p>
            <p className="text-xs text-gray-500 dark:text-gray-400">
              Get a free API key from{" "}
              <a
                href="https://developers.giphy.com/"
                target="_blank"
                rel="noopener noreferrer"
                className="text-blue-500 hover:underline"
              >
                developers.giphy.com
              </a>
            </p>
          </div>
        ) : (
          <div className="relative h-full">
            {isLoading && (
              <div className="absolute inset-0 flex items-center justify-center text-sm text-gray-500 dark:text-gray-400 bg-white/60 dark:bg-gray-900/60 z-10">
                Searching gifts...
              </div>
            )}
            <Grid
              key={searchKey}
              fetchGifs={fetchGifs}
              width={400}
              columns={2}
              gutter={6}
              onGifClick={handleGifClick}
              hideAttribution={true}
              noLink={true}
              className="p-2"
            />
          </div>
        )}
      </div>
    </div>
  );
}

