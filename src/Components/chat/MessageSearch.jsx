import React, {
  useRef,
  useEffect,
  useState,
  useMemo,
  useCallback,
} from "react";
import { X, ChevronUp, ChevronDown } from "lucide-react";

/**
 * MessageSearch Component
 *
 * Handles the search functionality for chat messages:
 * - Displays search input box when search is active
 * - Manages search query state
 * - Provides navigation through search results (up/down arrows)
 * - Provides utility function for highlighting text in messages
 *
 * @param {boolean} showSearch - Whether search input is visible
 * @param {function} setShowSearch - Function to toggle search visibility
 * @param {string} searchQuery - Current search query
 * @param {function} setSearchQuery - Function to update search query
 * @param {Array} messages - Array of all messages to search through
 * @param {Object} messageRefs - Ref object containing message element references
 */
export default function MessageSearch({
  showSearch,
  setShowSearch,
  searchQuery,
  setSearchQuery,
  messages = [],
  messageRefs = { current: {} },
}) {
  const searchRef = useRef(null);
  const [currentMatchIndex, setCurrentMatchIndex] = useState(0);
  const messagesContainerRef = useRef(null);

  // Handle outside clicks to close search
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (
        showSearch &&
        searchRef.current &&
        !searchRef.current.contains(e.target) &&
        !e.target.closest('[aria-label="search-toggle"]')
      ) {
        setShowSearch(false);
        setSearchQuery("");
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [showSearch, setShowSearch, setSearchQuery]);

  // Find all matches (count all instances, not just messages)
  // Returns array of { messageId, matchIndex } for each match instance
  const allMatches = useMemo(() => {
    if (!searchQuery || !messages || messages.length === 0) {
      return [];
    }

    const query = searchQuery.trim().toLowerCase();
    if (!query) return [];

    const escapedQuery = query.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const regex = new RegExp(escapedQuery, "gi");

    const matches = [];
    messages.forEach((msg, index) => {
      // Skip system messages
      if (
        msg.isSystem ||
        msg.messageType === "system" ||
        msg.messageType === 99 ||
        msg.messageType === 7 ||
        msg.messageType === 8
      ) {
        return;
      }

      // Skip deleted messages
      if (msg.isDeleted === true || msg.isDeleted === "true") {
        return;
      }

      // Check if message text matches and count all instances
      const messageText = msg.text || msg.message || "";
      if (!messageText) return;

      // Count all matches in this message
      // Use a more compatible approach for counting matches
      const messageTextLower = messageText.toLowerCase();
      const regexForCounting = new RegExp(escapedQuery, "gi");
      let matchCount = 0;
      let match;

      // Reset regex lastIndex to ensure we start from the beginning
      regexForCounting.lastIndex = 0;

      // Count all matches
      while ((match = regexForCounting.exec(messageTextLower)) !== null) {
        matchCount++;
      }

      if (matchCount > 0) {
        // Calculate message ID the same way ChatMessages does for refs
        // ChatMessages uses: msg?._id || msg?.id || msg?.messageId
        const messageIdCalculated = msg?._id || msg?.id || msg?.messageId;

        let messageId;
        // If no ID found, use stableKey format (same as ChatMessages)
        if (!messageIdCalculated) {
          // Extract senderId properly (could be object or string)
          const senderIdValue =
            (typeof msg.senderId === "object" && msg.senderId?._id) ||
            (typeof msg.senderId === "object" && msg.senderId?.id) ||
            msg.senderId ||
            msg.sender ||
            "u";

          messageId = `${msg?.chatHeadId || "chat"}-${
            msg?.messageId || "msg"
          }-$${msg?.timestamp || msg?.time || "t"}-${index}`;
        } else {
          messageId = messageIdCalculated;
        }

        // Add one entry per match instance (not just one per message)
        // This ensures we count all occurrences, not just messages
        for (let i = 0; i < matchCount; i++) {
          matches.push(messageId);
        }
      }
    });

    return matches;
  }, [searchQuery, messages]);

  // For backward compatibility and navigation, we still need unique message IDs
  // But we'll use allMatches for counting
  const matchingMessageIds = useMemo(() => {
    return [...new Set(allMatches)];
  }, [allMatches]);

  // Scroll to a specific match
  const scrollToMatch = useCallback(
    (index) => {
      if (
        !allMatches ||
        allMatches.length === 0 ||
        index < 0 ||
        index >= allMatches.length
      ) {
        return;
      }

      const messageId = allMatches[index];

      // Retry logic to ensure message ref is available
      const tryScroll = (retries = 10) => {
        const messageElement = messageRefs.current[messageId];

        if (messageElement) {
          // Scroll the message into view
          messageElement.scrollIntoView({
            behavior: "smooth",
            block: "center",
          });

          // Highlight the message briefly (optional visual feedback)
          messageElement.style.transition = "background-color 0.3s ease";
          messageElement.style.backgroundColor = "rgba(59, 130, 246, 0.1)";
          setTimeout(() => {
            if (messageElement) {
              messageElement.style.backgroundColor = "";
            }
          }, 1000);
        } else if (retries > 0) {
          // Retry after a short delay if element not found
          setTimeout(() => tryScroll(retries - 1), 50);
        }
      };

      tryScroll();
    },
    [allMatches, messageRefs]
  );

  // Reset to first match when search query changes
  useEffect(() => {
    if (allMatches.length > 0) {
      setCurrentMatchIndex(0);
      // Scroll to first match after a brief delay to ensure DOM is ready
      setTimeout(() => {
        scrollToMatch(0);
      }, 100);
    } else {
      setCurrentMatchIndex(0);
    }
  }, [searchQuery, allMatches.length, scrollToMatch]);

  // Navigate to next match
  const handleNextMatch = useCallback(() => {
    if (allMatches.length === 0) return;

    const nextIndex =
      currentMatchIndex < allMatches.length - 1 ? currentMatchIndex + 1 : 0; // Wrap around to first
    setCurrentMatchIndex(nextIndex);
    scrollToMatch(nextIndex);
  }, [allMatches.length, currentMatchIndex, scrollToMatch]);

  // Navigate to previous match
  const handlePreviousMatch = useCallback(() => {
    if (allMatches.length === 0) return;

    const prevIndex =
      currentMatchIndex > 0 ? currentMatchIndex - 1 : allMatches.length - 1; // Wrap around to last
    setCurrentMatchIndex(prevIndex);
    scrollToMatch(prevIndex);
  }, [allMatches.length, currentMatchIndex, scrollToMatch]);

  // Focus input when search opens (with cursor blinking)
  useEffect(() => {
    if (showSearch && searchRef.current) {
      // Small delay to ensure DOM is ready
      setTimeout(() => {
        const input = searchRef.current?.querySelector("input");
        if (input) {
          input.focus();
          // Ensure cursor is visible by setting selection
          input.setSelectionRange(input.value.length, input.value.length);
        }
      }, 50);
    }
  }, [showSearch]);

  // Handle keyboard navigation (Enter for next, Shift+Enter for previous)
  useEffect(() => {
    if (!showSearch || !searchQuery) return;

    const handleKeyDown = (e) => {
      if (e.key === "Enter" && !e.shiftKey) {
        e.preventDefault();
        handleNextMatch();
      } else if (e.key === "Enter" && e.shiftKey) {
        e.preventDefault();
        handlePreviousMatch();
      }
    };

    const input = searchRef.current?.querySelector("input");
    if (input) {
      input.addEventListener("keydown", handleKeyDown);
      return () => {
        input.removeEventListener("keydown", handleKeyDown);
      };
    }
  }, [showSearch, searchQuery, handleNextMatch, handlePreviousMatch]);

  const handleSearchChange = (e) => {
    const query = e.target.value;
    setSearchQuery(query);
  };

  const handleClose = () => {
    setShowSearch(false);
    setSearchQuery("");
    setCurrentMatchIndex(0);
  };

  const hasMatches = allMatches.length > 0;
  const matchCounter = hasMatches
    ? `${currentMatchIndex + 1} of ${allMatches.length}`
    : "";

  if (!showSearch) {
    return null;
  }

  return (
    <div
      ref={searchRef}
      className="absolute top-full left-1/2 transform -translate-x-1/2 mt-1.5 w-3/4 flex items-center rounded-lg z-20 sidebar-bg sidebar-border border"
    >
      <input
        type="text"
        value={searchQuery}
        onChange={handleSearchChange}
        placeholder="Search messages"
        className="flex-1 px-3 py-1.5 bg-transparent focus:outline-none sidebar-text border-0 focus:ring-0"
      />

      {/* Navigation controls - only show when there are matches */}
      {hasMatches && (
        <div className="flex items-center gap-1 px-2 border-r sidebar-border">
          {/* Match counter */}
          <span className="text-xs sidebar-secondary-text px-2">
            {matchCounter}
          </span>

          {/* Previous match button */}
          <button
            onClick={handlePreviousMatch}
            className="p-1.5 rounded hover:bg-sidebar-hover transition sidebar-secondary-text hover:sidebar-text"
            aria-label="Previous match"
            title="Previous match (Shift+Enter)"
          >
            <ChevronUp className="h-4 w-4" />
          </button>

          {/* Next match button */}
          <button
            onClick={handleNextMatch}
            className="p-1.5 rounded hover:bg-sidebar-hover transition sidebar-secondary-text hover:sidebar-text"
            aria-label="Next match"
            title="Next match (Enter)"
          >
            <ChevronDown className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Close button */}
      <button
        onClick={handleClose}
        className="p-2 hover:bg-sidebar-hover rounded transition"
        aria-label="Close search"
      >
        <X className="h-5 w-5 sidebar-secondary-text" />
      </button>
    </div>
  );
}

/**
 * Utility function to highlight search matches in text
 *
 * @param {string|React.ReactNode} text - The text to highlight
 * @param {string} query - The search query to highlight
 * @returns {React.ReactNode} - Text with highlighted matches wrapped in <mark> tags
 */
export function highlightText(text, query) {
  if (!query || !text) return text;

  // Convert text to string if it's not already
  const textStr = typeof text === "string" ? text : String(text);

  // Escape special regex characters in query
  const escapedQuery = query.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const regex = new RegExp(`(${escapedQuery})`, "gi");
  const parts = textStr.split(regex);

  return parts.map((part, i) =>
    regex.test(part) ? (
      <mark key={i} className="bg-yellow-300 text-black rounded px-1 py-0.5">
        {part}
      </mark>
    ) : (
      part
    )
  );
}
