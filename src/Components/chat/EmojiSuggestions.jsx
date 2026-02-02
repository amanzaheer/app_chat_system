import React from "react";
import { Gift, Plus } from "lucide-react";

export default function EmojiSuggestions({
  suggestions = [],
  selectedIndex = 0,
  onSelect,
  onPlusClick,
  darkMode = false,
  position = { top: 0, left: 0 },
}) {
  if (!suggestions || suggestions.length === 0) {
    return null;
  }

  const handleSelect = (emoji) => {
    if (onSelect) {
      onSelect(emoji);
    }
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
        maxWidth: "320px",
      }}
    >
      <div className="py-1.5 px-2 flex justify-between items-center gap-1.5 overflow-x-auto scrollbar-hide">
        <div className="flex" >

        {suggestions.map((emoji, index) => {
          const isSelected = index === selectedIndex;

          return (
            <button
              key={`${emoji.emoji}-${index}`}
              onClick={() => handleSelect(emoji)}
              className="flex-shrink-0 relative flex items-center justify-center"
              style={{
                width: "40px",
                height: "40px",
                transition: "all 0.12s ease-out",
                transform: isSelected ? "scale(1.1)" : "scale(1)",
              }}
              onMouseEnter={(e) => {
                if (!isSelected) {
                  e.currentTarget.style.transform = "scale(1.1)";
                }
              }}
              onMouseLeave={(e) => {
                if (!isSelected) {
                  e.currentTarget.style.transform = "scale(1)";
                }
              }}
            >
              <span
                className="select-none relative"
                style={{
                  fontSize: "24px",
                  lineHeight: "1",
                  fontFamily:
                    '"Apple Color Emoji","Segoe UI Emoji","Segoe UI Symbol","Noto Color Emoji","Twemoji Mozilla",sans-serif',
                  display: "inline-block",
                  WebkitFontSmoothing: "antialiased",
                  MozOsxFontSmoothing: "grayscale",
                  opacity: isSelected ? 0.8 : 1,
                }}
              >
                {emoji.emoji}
              </span>
            </button>
          );
        })}

      </div>

        {/* Plus Icon Button */}
        {onPlusClick && (
          <button
            onClick={onPlusClick}
            className="flex-shrink-0 relative flex items-center justify-center"
            style={{
              width: "40px",
              height: "40px",
              transition: "all 0.12s ease-out",
              borderRadius: "8px",
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.transform = "scale(1.1)";
              e.currentTarget.style.backgroundColor = darkMode
                ? "rgba(239, 68, 68, 0.2)"
                : "rgba(239, 68, 68, 0.1)";
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.transform = "scale(1)";
              e.currentTarget.style.backgroundColor = "transparent";
            }}
          >
            <Gift  className="h-5 w-5 text-red-600 stroke-2  "
              />
          </button>
        )}
      </div>
    </div>
  );
}

