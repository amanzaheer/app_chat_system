import React, {
  useState,
  useRef,
  useEffect,
  useCallback,
  forwardRef,
} from "react";
import MentionSuggestions from "./MentionSuggestions";
import { useUserStatus } from "../../store/hooks/useUserStatus";

/**
 * MentionInput Component
 * A wrapper around textarea that handles @ mention detection and suggestions
 *
 * Props:
 * - value: string - Current input value
 * - onChange: (value: string, mentions: Array) => void - Called when input changes
 * - onKeyDown: (e: KeyboardEvent) => void - Called on keydown events
 * - users: Array - List of users available for mentions
 * - isGroupChat: boolean - Whether this is a group chat (enables @everyone)
 * - currentUserId: string - Current user's ID (to exclude from suggestions)
 * - darkMode: boolean - Dark mode theme
 * - [other textarea props]
 */
const MentionInput = forwardRef(function MentionInput(
  {
    value = "",
    onChange,
    onKeyDown,
    users = [],
    isGroupChat = false,
    currentUserId = null,
    darkMode = false,
    className = "",
    containerRef,
    ...textareaProps
  },
  externalRef
) {
  const [mentionState, setMentionState] = useState({
    show: false,
    query: "",
    startIndex: 0,
    selectedIndex: 0,
    suggestions: [],
  });

  const internalRef = useRef(null);
  const textareaRef = externalRef || internalRef;
  const suggestionsRef = useRef(null);

  // Get user status hook for online/offline filtering
  const { getUserStatus } = useUserStatus();

  // Get mentionable users (exclude current user)
  const mentionableUsers = React.useMemo(() => {
    return users.filter((user) => {
      const userId = user._id || user.id || user.userId;
      return userId && userId !== currentUserId;
    });
  }, [users, currentUserId]);

  // Get all group users (including current user) for @everyone mentions
  // For @everyone, we need to mention ALL users in the group
  const allGroupUsers = React.useMemo(() => {
    if (!isGroupChat) return [];
    // Return all users from the group (users prop already contains all group members from API)
    return users.filter((user) => {
      const userId = user._id || user.id || user.userId;
      return userId; // Include all users in the group for @everyone
    });
  }, [users, isGroupChat]);

  // Get online users (for @online mention) - EXCLUDES current user
  // Uses multi-source status detection for accurate results
  const onlineUsers = React.useMemo(() => {
    if (!isGroupChat) return [];
    // CRITICAL: Exclude current user from @online mentions (per team requirement)
    return allGroupUsers.filter((user) => {
      const userId = user._id || user.id || user.userId;
      if (!userId) return false;

      // Exclude current user - don't include them in @online mentions
      if (userId === currentUserId) {
        return false;
      }

      // Priority 1: Check status directly from API response (users prop from API)
      if (
        user.status &&
        (user.status === "online" || user.status === "offline")
      ) {
        return user.status === "online";
      }

      // Priority 2: Check Redux state for real-time updates
      const statusInfo = getUserStatus(userId);
      if (
        statusInfo &&
        (statusInfo.status === "online" || statusInfo.status === "offline")
      ) {
        return statusInfo.status === "online";
      }

      // Priority 3: Fallback to userInfo.status === "active"
      if (user?.userInfo?.status === "active") {
        return true;
      }

      // Priority 4: Default to offline if no status found
      return false;
    });
  }, [allGroupUsers, isGroupChat, getUserStatus, currentUserId]);

  // Get offline users (for @offline mention) - EXCLUDES current user
  // Uses multi-source status detection for accurate results
  const offlineUsers = React.useMemo(() => {
    if (!isGroupChat) return [];
    // CRITICAL: Exclude current user from @offline mentions (per team requirement)
    return allGroupUsers.filter((user) => {
      const userId = user._id || user.id || user.userId;
      if (!userId) return false;

      // Exclude current user - don't include them in @offline mentions
      if (userId === currentUserId) {
        return false;
      }

      // Priority 1: Check status directly from API response (users prop from API)
      if (
        user.status &&
        (user.status === "online" || user.status === "offline")
      ) {
        return user.status === "offline";
      }

      // Priority 2: Check Redux state for real-time updates
      const statusInfo = getUserStatus(userId);
      if (
        statusInfo &&
        (statusInfo.status === "online" || statusInfo.status === "offline")
      ) {
        return statusInfo.status === "offline";
      }

      // Priority 3: Fallback to userInfo.status === "active" means online
      if (user?.userInfo?.status === "active") {
        return false;
      }

      // Priority 4: Default to offline if no status found
      return true;
    });
  }, [allGroupUsers, isGroupChat, getUserStatus, currentUserId]);

  // Filter suggestions based on query
  const getSuggestions = useCallback(
    (query) => {
      // Trim query for matching, but preserve original for display
      const lowerQuery = query.toLowerCase().trim();
      const suggestions = [];

      // Check if query matches group mention keywords
      const matchesOnline = lowerQuery === "" || "online".startsWith(lowerQuery);
      const matchesOffline = lowerQuery === "" || "offline".startsWith(lowerQuery);
      const matchesEveryone = lowerQuery === "" || "everyone".startsWith(lowerQuery);

      // Add group mentions first (if query matches or is empty)
      if (isGroupChat) {
        if (matchesEveryone) {
          suggestions.push({
            type: "everyone",
            _id: "everyone",
            displayName: "Everyone",
          });
        }
        if (matchesOnline) {
          suggestions.push({
            type: "online",
            _id: "online",
            displayName: "Online users",
            userCount: onlineUsers.length,
          });
        }
        if (matchesOffline) {
          suggestions.push({
            type: "offline",
            _id: "offline",
            displayName: "Offline users",
            userCount: offlineUsers.length,
          });
        }
      }

      // Filter users by name/email
      if (lowerQuery) {
        const filtered = mentionableUsers.filter((user) => {
          const name =
            `${user.firstName || ""} ${user.lastName || ""}`
              .trim()
              .toLowerCase() ||
            user.username?.toLowerCase() ||
            user.email?.toLowerCase() ||
            "";
          return name.includes(lowerQuery);
        });

        // Sort by relevance: exact matches first, then starts with, then contains
        const sorted = filtered.sort((a, b) => {
          const aName =
            `${a.firstName || ""} ${a.lastName || ""}`.trim().toLowerCase() ||
            a.username?.toLowerCase() ||
            a.email?.toLowerCase() ||
            "";
          const bName =
            `${b.firstName || ""} ${b.lastName || ""}`.trim().toLowerCase() ||
            b.username?.toLowerCase() ||
            b.email?.toLowerCase() ||
            "";

          // Exact match gets highest priority
          if (aName === lowerQuery && bName !== lowerQuery) return -1;
          if (bName === lowerQuery && aName !== lowerQuery) return 1;

          // Starts with query gets second priority
          const aStarts = aName.startsWith(lowerQuery);
          const bStarts = bName.startsWith(lowerQuery);
          if (aStarts && !bStarts) return -1;
          if (bStarts && !aStarts) return 1;

          // Otherwise maintain original order
          return 0;
        });

        // Add filtered users after group mentions
        suggestions.push(...sorted);
      } else {
        // Show limited users if no query (after group mentions)
        suggestions.push(...mentionableUsers.slice(0, 10)); // Limit to 10 for performance
      }

      // Add "Add someone" option for group chats
      // Commented out - not showing in UI per user request
      // if (isGroupChat) {
      //   suggestions.push({
      //     type: "add",
      //     _id: "add",
      //     displayName: "Add someone to the chat",
      //   });
      // }

      return suggestions;
    },
    [mentionableUsers, isGroupChat, onlineUsers, offlineUsers]
  );

  // Detect @ mention trigger
  const detectMention = useCallback(
    (text, cursorPosition) => {
      // Look backwards from cursor to find @ symbol
      let start = cursorPosition - 1;
      let foundAt = false;

      // Find the start of the mention (the @ symbol)
      // Allow spaces within mentions (for full names like "Gagan Sharma")
      // Stop only at newlines or if we hit another @ symbol
      while (start >= 0) {
        const char = text[start];
        if (char === "@") {
          foundAt = true;
          break;
        }
        if (char === "\n") {
          // Newline means we're not in a mention
          return null;
        }
        // Allow spaces - don't break on space, continue looking for @
        start--;
      }

      if (!foundAt) {
        return null;
      }

      // Extract the query after @ (including spaces for full names)
      // Don't trim here - preserve spaces for matching full names
      const query = text.substring(start + 1, cursorPosition);
      const queryTrimmed = query.trim();

      // Check if this mention is already completed (has text after a valid mention name)
      // A mention is considered complete if query contains a space and the part before space
      // matches a user/everyone exactly, and the part after doesn't match any user name pattern
      if (queryTrimmed) {
        const queryLower = queryTrimmed.toLowerCase();

        // Check if query has multiple words (potential completed mention)
        const parts = queryTrimmed.split(/\s+/);
        if (parts.length >= 2) {
          // Try to match the first part(s) as a completed mention
          for (let i = 1; i < parts.length; i++) {
            const namePart = parts.slice(0, i).join(" ").toLowerCase();
            const remainingText = parts.slice(i).join(" ").toLowerCase();

            // Check if namePart matches a user exactly
            const matchesUser = mentionableUsers.some((user) => {
              const fullName = `${user.firstName || ""} ${user.lastName || ""}`
                .trim()
                .toLowerCase();
              const username = user.username?.toLowerCase() || "";
              const email = user.email?.toLowerCase() || "";

              return (
                fullName === namePart ||
                username === namePart ||
                email === namePart
              );
            });

            // Check if namePart matches "everyone", "online", or "offline" exactly
            const matchesEveryone = isGroupChat && namePart === "everyone";
            const matchesOnline = isGroupChat && namePart === "online";
            const matchesOffline = isGroupChat && namePart === "offline";

            // If we found an exact match and there's remaining text, check if mention is completed
            if ((matchesUser || matchesEveryone || matchesOnline || matchesOffline) && remainingText.length > 0) {
              // For group mentions, if there's any text after it, the mention is definitely completed
              if (matchesEveryone || matchesOnline || matchesOffline) {
                return null; // Don't show suggestions for completed group mentions
              }

              // For user mentions, check if remaining text could be part of a user name (to avoid false positives)
              // If remaining text starts with a word that could be a last name, it might still be a mention
              const firstRemainingWord = remainingText.split(/\s+/)[0];
              const couldBeLastName = mentionableUsers.some((user) => {
                const fullName = `${user.firstName || ""} ${
                  user.lastName || ""
                }`
                  .trim()
                  .toLowerCase();
                // Check if the full name could continue with the remaining word
                return (
                  fullName === namePart + " " + firstRemainingWord ||
                  fullName.startsWith(namePart + " " + firstRemainingWord + " ")
                );
              });

              // If remaining text doesn't look like it could be part of a user name, mention is completed
              if (!couldBeLastName) {
                return null; // Don't show suggestions for completed mentions
              }
            }
          }
        }
      }

      return {
        startIndex: start,
        query,
      };
    },
    [mentionableUsers, isGroupChat]
  );

  // Handle input change
  const handleChange = (e) => {
    const newValue = e.target.value;
    const cursorPosition = e.target.selectionStart;

    // Detect if we're typing a mention
    const mentionInfo = detectMention(newValue, cursorPosition);

    if (mentionInfo) {
      const suggestions = getSuggestions(mentionInfo.query);
      setMentionState({
        show: true,
        query: mentionInfo.query,
        startIndex: mentionInfo.startIndex,
        selectedIndex: 0,
        suggestions,
      });
    } else {
      setMentionState({
        show: false,
        query: "",
        startIndex: 0,
        selectedIndex: 0,
        suggestions: [],
      });
    }

    // Call parent onChange with current mentions
    if (onChange) {
      const mentions = extractMentions(newValue);
      onChange(newValue, mentions);
    }
  };

  // Extract mentions from text (for sending to backend)
  const extractMentions = useCallback(
    (text) => {
      const mentions = [];
      if (!text || typeof text !== "string") return mentions;

      // Improved regex to match mentions: @everyone or @FirstName LastName
      // Matches @ followed by word characters (and spaces for full names), stops at space, punctuation, or end of string
      const mentionRegex = /@(\w+(?:\s+\w+)*)/g;
      let match;

      while ((match = mentionRegex.exec(text)) !== null) {
        const mentionText = match[0]; // e.g., "@John Doe" or "@Everyone with text"
        const query = match[1]; // e.g., "John Doe" or "Everyone with text"
        const offset = match.index;

        // Check if it's @everyone, @online, or @offline
        const queryLower = query.toLowerCase().trim();
        if (queryLower === "everyone" || queryLower.startsWith("everyone ")) {
          // For @everyone, use fixed length of 9 characters (for "@Everyone")
          // The regex might match more (e.g., "@Everyone with text"), but we only want "@Everyone"
          const mentionLength = 9; // Fixed length for "@Everyone"

          if (isGroupChat && allGroupUsers.length > 0) {
            // Create one mention entry for each user in the group
            allGroupUsers.forEach((user) => {
              const userId = user._id || user.id || user.userId;
              if (userId) {
                mentions.push({
                  userId,
                  offset,
                  length: mentionLength, // "@Everyone" = 9 characters
                  type: "everyone",
                });
              }
            });
          }
        } else if (queryLower === "online" || queryLower.startsWith("online ")) {
          // For @online, calculate length based on actual matched text
          // The regex matches "@online" or "@Online" etc., so we need to find where it ends
          const actualMentionText = text.substring(offset);
          const onlineMatch = actualMentionText.match(/^(@online)/i);
          // match[0] already includes @, so use its length directly
          const mentionLength = onlineMatch ? onlineMatch[0].length : 7; // "@Online" = 7 characters

          if (isGroupChat) {
            // Create one mention entry for each online user (same pattern as @everyone)
            // Even if no users are online, the message should still send (with empty mentions array)
            onlineUsers.forEach((user) => {
              const userId = user._id || user.id || user.userId;
              if (userId) {
                mentions.push({
                  userId,
                  offset,
                  length: mentionLength,
                  type: "online",
                });
              }
            });
          }
        } else if (queryLower === "offline" || queryLower.startsWith("offline ")) {
          // For @offline, calculate length based on actual matched text
          // The regex matches "@offline" or "@Offline" etc., so we need to find where it ends
          const actualMentionText = text.substring(offset);
          const offlineMatch = actualMentionText.match(/^(@offline)/i);
          // match[0] already includes @, so use its length directly
          const mentionLength = offlineMatch ? offlineMatch[0].length : 8; // "@Offline" = 8 characters

          if (isGroupChat) {
            // Create one mention entry for each offline user (same pattern as @everyone)
            // Even if no users are offline, the message should still send (with empty mentions array)
            offlineUsers.forEach((user) => {
              const userId = user._id || user.id || user.userId;
              if (userId) {
                mentions.push({
                  userId,
                  offset,
                  length: mentionLength,
                  type: "offline",
                });
              }
            });
          }
        } else {
          // For user mentions, extract only the actual mention text (stop at first space or punctuation)
          // The regex might match too much (e.g., "@John Doe with text"), so we need to find the actual user name
          const queryTrimmed = query.trim();
          const queryParts = queryTrimmed.split(/\s+/);

          // Try to find the user by matching progressively longer parts of the query
          let matchedUser = null;
          let matchedName = "";

          // Try matching from longest to shortest (e.g., "John Doe", then "John")
          for (let i = queryParts.length; i > 0; i--) {
            const testQuery = queryParts.slice(0, i).join(" ").toLowerCase();

            const user = mentionableUsers.find((u) => {
              const fullName = `${u.firstName || ""} ${u.lastName || ""}`
                .trim()
                .toLowerCase();
              const username = u.username?.toLowerCase() || "";
              const email = u.email?.toLowerCase() || "";

              return (
                fullName === testQuery ||
                fullName.startsWith(testQuery + " ") ||
                username === testQuery ||
                email === testQuery
              );
            });

            if (user) {
              matchedUser = user;
              matchedName = queryParts.slice(0, i).join(" ");
              break;
            }
          }

          if (matchedUser) {
            const userId =
              matchedUser._id || matchedUser.id || matchedUser.userId;
            // Calculate length based on the actual matched name
            const actualMentionLength = `@${matchedName}`.length;

            mentions.push({
              userId,
              offset,
              length: actualMentionLength,
              type: "user",
            });
          }
        }
      }

      return mentions;
    },
    [mentionableUsers, isGroupChat, allGroupUsers, onlineUsers, offlineUsers]
  );

  // Handle mention selection
  const handleMentionSelect = (suggestion) => {
    const textarea = textareaRef.current;
    if (!textarea) return;

    const { startIndex } = mentionState;
    const before = value.substring(0, startIndex);
    const after = value.substring(startIndex + mentionState.query.length + 1); // +1 for @

    let mentionText = "";
    if (suggestion.type === "everyone") {
      mentionText = "@Everyone";
    } else if (suggestion.type === "online") {
      mentionText = "@Online";
    } else if (suggestion.type === "offline") {
      mentionText = "@Offline";
    }
    // Commented out - "Add someone" option not showing in UI per user request
    // else if (suggestion.type === "add") {
    //   // Don't insert anything for "add someone"
    //   setMentionState({
    //     show: false,
    //     query: "",
    //     startIndex: 0,
    //     selectedIndex: 0,
    //     suggestions: [],
    //   });
    //   return;
    // }
    else {
      const displayName =
        `${suggestion.firstName || ""} ${suggestion.lastName || ""}`.trim() ||
        suggestion.username ||
        suggestion.email ||
        "User";
      mentionText = `@${displayName}`;
    }

    // Don't add space after mention - user can add it manually if needed
    const newValue = before + mentionText + after;
    const newCursorPosition = before.length + mentionText.length;

    // Update textarea
    textarea.value = newValue;
    textarea.setSelectionRange(newCursorPosition, newCursorPosition);

    // Trigger change event
    const event = new Event("input", { bubbles: true });
    textarea.dispatchEvent(event);

    // Update state
    setMentionState({
      show: false,
      query: "",
      startIndex: 0,
      selectedIndex: 0,
      suggestions: [],
    });

    // Call onChange
    if (onChange) {
      const mentions = extractMentions(newValue);
      onChange(newValue, mentions);
    }
  };

  // Handle keyboard navigation in suggestions
  const handleKeyDown = (e) => {
    if (mentionState.show && mentionState.suggestions.length > 0) {
      if (e.key === "ArrowDown") {
        e.preventDefault();
        setMentionState((prev) => ({
          ...prev,
          selectedIndex: Math.min(
            prev.selectedIndex + 1,
            prev.suggestions.length - 1
          ),
        }));
        return;
      }

      if (e.key === "ArrowUp") {
        e.preventDefault();
        setMentionState((prev) => ({
          ...prev,
          selectedIndex: Math.max(prev.selectedIndex - 1, 0),
        }));
        return;
      }

      if (e.key === "Enter" || e.key === "Tab") {
        e.preventDefault();
        const selected = mentionState.suggestions[mentionState.selectedIndex];
        if (selected) {
          handleMentionSelect(selected);
        }
        return;
      }

      if (e.key === "Escape") {
        e.preventDefault();
        setMentionState({
          show: false,
          query: "",
          startIndex: 0,
          selectedIndex: 0,
          suggestions: [],
        });
        return;
      }
    }

    // Call parent onKeyDown
    if (onKeyDown) {
      onKeyDown(e);
    }
  };

  // Calculate suggestions position (not used with absolute positioning, but kept for compatibility)
  const getSuggestionsPosition = () => {
    return { top: 0, left: 0 };
  };

  // Close suggestions when clicking outside
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (
        mentionState.show &&
        textareaRef.current &&
        !textareaRef.current.contains(e.target) &&
        suggestionsRef.current &&
        !suggestionsRef.current.contains(e.target) &&
        (!containerRef ||
          !containerRef.current ||
          !containerRef.current.contains(e.target))
      ) {
        setMentionState({
          show: false,
          query: "",
          startIndex: 0,
          selectedIndex: 0,
          suggestions: [],
        });
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [mentionState.show, containerRef]);

  return (
    <>
      <textarea
        ref={textareaRef}
        value={value}
        onChange={handleChange}
        onKeyDown={handleKeyDown}
        className={className}
        {...textareaProps}
      />
      {mentionState.show && mentionState.suggestions.length > 0 && (
        <div
          ref={suggestionsRef}
          className="absolute z-50"
          style={{
            bottom: "100%",
            left: 0,
            marginBottom: "8px",
            width: "100%",
          }}
        >
          <MentionSuggestions
            suggestions={mentionState.suggestions}
            selectedIndex={mentionState.selectedIndex}
            onSelect={handleMentionSelect}
            isGroupChat={isGroupChat}
            darkMode={darkMode}
            position={getSuggestionsPosition()}
          />
        </div>
      )}
    </>
  );
});

export default MentionInput;
