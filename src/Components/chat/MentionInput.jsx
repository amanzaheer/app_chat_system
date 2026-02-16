import React, {
  useState,
  useRef,
  useEffect,
  useCallback,
  forwardRef,
} from "react";
import MentionSuggestions from "./MentionSuggestions";
import { useUserStatus } from "../../store/hooks/useUserStatus";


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

  const { getUserStatus } = useUserStatus();


  const mentionableUsers = React.useMemo(() => {
    return users.filter((user) => {
      const userId = user._id || user.id || user.userId;
      return userId && userId !== currentUserId;
    });
  }, [users, currentUserId]);


  const allGroupUsers = React.useMemo(() => {
    if (!isGroupChat) return [];
    return users.filter((user) => {
      const userId = user._id || user.id || user.userId;
      return userId;
    });
  }, [users, isGroupChat]);


  const onlineUsers = React.useMemo(() => {
    if (!isGroupChat) return [];
    return allGroupUsers.filter((user) => {
      const userId = user._id || user.id || user.userId;
      if (!userId) return false;

      if (userId === currentUserId) {
        return false;
      }


      if (
        user.status &&
        (user.status === "online" || user.status === "offline")
      ) {
        return user.status === "online";
      }

      const statusInfo = getUserStatus(userId);
      if (
        statusInfo &&
        (statusInfo.status === "online" || statusInfo.status === "offline")
      ) {
        return statusInfo.status === "online";
      }


      if (user?.userInfo?.status === "active") {
        return true;
      }

      return false;
    });
  }, [allGroupUsers, isGroupChat, getUserStatus, currentUserId]);


  const offlineUsers = React.useMemo(() => {
    if (!isGroupChat) return [];

    return allGroupUsers.filter((user) => {
      const userId = user._id || user.id || user.userId;
      if (!userId) return false;


      if (userId === currentUserId) {
        return false;
      }


      if (
        user.status &&
        (user.status === "online" || user.status === "offline")
      ) {
        return user.status === "offline";
      }


      const statusInfo = getUserStatus(userId);
      if (
        statusInfo &&
        (statusInfo.status === "online" || statusInfo.status === "offline")
      ) {
        return statusInfo.status === "offline";
      }


      if (user?.userInfo?.status === "active") {
        return false;
      }


      return true;
    });
  }, [allGroupUsers, isGroupChat, getUserStatus, currentUserId]);


  const getSuggestions = useCallback(
    (query) => {

      const lowerQuery = query.toLowerCase().trim();
      const suggestions = [];

      const matchesOnline = lowerQuery === "" || "online".startsWith(lowerQuery);
      const matchesOffline = lowerQuery === "" || "offline".startsWith(lowerQuery);
      const matchesEveryone = lowerQuery === "" || "everyone".startsWith(lowerQuery);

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

          if (aName === lowerQuery && bName !== lowerQuery) return -1;
          if (bName === lowerQuery && aName !== lowerQuery) return 1;

          const aStarts = aName.startsWith(lowerQuery);
          const bStarts = bName.startsWith(lowerQuery);
          if (aStarts && !bStarts) return -1;
          if (bStarts && !aStarts) return 1;

          return 0;
        });

        suggestions.push(...sorted);
      } else {
        suggestions.push(...mentionableUsers.slice(0, 10));
      }



      return suggestions;
    },
    [mentionableUsers, isGroupChat, onlineUsers, offlineUsers]
  );


  const detectMention = useCallback(
    (text, cursorPosition) => {

      let start = cursorPosition - 1;
      let foundAt = false;


      while (start >= 0) {
        const char = text[start];
        if (char === "@") {
          foundAt = true;
          break;
        }
        if (char === "\n") {

          return null;
        }

        start--;
      }

      if (!foundAt) {
        return null;
      }

      const query = text.substring(start + 1, cursorPosition);
      const queryTrimmed = query.trim();
      if (queryTrimmed) {
        const queryLower = queryTrimmed.toLowerCase();


        const parts = queryTrimmed.split(/\s+/);
        if (parts.length >= 2) {

          for (let i = 1; i < parts.length; i++) {
            const namePart = parts.slice(0, i).join(" ").toLowerCase();
            const remainingText = parts.slice(i).join(" ").toLowerCase();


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


            const matchesEveryone = isGroupChat && namePart === "everyone";
            const matchesOnline = isGroupChat && namePart === "online";
            const matchesOffline = isGroupChat && namePart === "offline";


            if ((matchesUser || matchesEveryone || matchesOnline || matchesOffline) && remainingText.length > 0) {

              if (matchesEveryone || matchesOnline || matchesOffline) {
                return null;
              }


              const firstRemainingWord = remainingText.split(/\s+/)[0];
              const couldBeLastName = mentionableUsers.some((user) => {
                const fullName = `${user.firstName || ""} ${user.lastName || ""
                  }`
                  .trim()
                  .toLowerCase();
                return (
                  fullName === namePart + " " + firstRemainingWord ||
                  fullName.startsWith(namePart + " " + firstRemainingWord + " ")
                );
              });

              if (!couldBeLastName) {
                return null;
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

  const handleChange = (e) => {
    const newValue = e.target.value;
    const cursorPosition = e.target.selectionStart;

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

    if (onChange) {
      const mentions = extractMentions(newValue);
      onChange(newValue, mentions);
    }
  };

  const extractMentions = useCallback(
    (text) => {
      const mentions = [];
      if (!text || typeof text !== "string") return mentions;

      const mentionRegex = /@(\w+(?:\s+\w+)*)/g;
      let match;

      while ((match = mentionRegex.exec(text)) !== null) {
        const mentionText = match[0];
        const query = match[1];
        const offset = match.index;

        const queryLower = query.toLowerCase().trim();
        if (queryLower === "everyone" || queryLower.startsWith("everyone ")) {
          const mentionLength = 9;

          if (isGroupChat && allGroupUsers.length > 0) {
            allGroupUsers.forEach((user) => {
              const userId = user._id || user.id || user.userId;
              if (userId) {
                mentions.push({
                  userId,
                  offset,
                  length: mentionLength,
                  type: "everyone",
                });
              }
            });
          }
        } else if (queryLower === "online" || queryLower.startsWith("online ")) {
          const actualMentionText = text.substring(offset);
          const onlineMatch = actualMentionText.match(/^(@online)/i);
          const mentionLength = onlineMatch ? onlineMatch[0].length : 7; // "@Online" = 7 characters

          if (isGroupChat) {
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
          const actualMentionText = text.substring(offset);
          const offlineMatch = actualMentionText.match(/^(@offline)/i);
          const mentionLength = offlineMatch ? offlineMatch[0].length : 8; // "@Offline" = 8 characters

          if (isGroupChat) {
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
          const queryTrimmed = query.trim();
          const queryParts = queryTrimmed.split(/\s+/);

          let matchedUser = null;
          let matchedName = "";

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

    else {
      const displayName =
        `${suggestion.firstName || ""} ${suggestion.lastName || ""}`.trim() ||
        suggestion.username ||
        suggestion.email ||
        "User";
      mentionText = `@${displayName}`;
    }

    const newValue = before + mentionText + after;
    const newCursorPosition = before.length + mentionText.length;

    textarea.value = newValue;
    textarea.setSelectionRange(newCursorPosition, newCursorPosition);

    const event = new Event("input", { bubbles: true });
    textarea.dispatchEvent(event);

    setMentionState({
      show: false,
      query: "",
      startIndex: 0,
      selectedIndex: 0,
      suggestions: [],
    });

    if (onChange) {
      const mentions = extractMentions(newValue);
      onChange(newValue, mentions);
    }
  };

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

    if (onKeyDown) {
      onKeyDown(e);
    }
  };

  const getSuggestionsPosition = () => {
    return { top: 0, left: 0 };
  };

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
