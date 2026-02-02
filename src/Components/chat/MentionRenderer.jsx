import React from "react";
import { Users, Circle } from "lucide-react";
import { highlightText } from "./MessageSearch";

/**
 * MentionRenderer Component
 * Renders message text with mentions highlighted
 * Uses offset and length from message.tags to render mentions correctly
 *
 * Props:
 * - message: Object - Message object with message.text and message.tags
 * - darkMode: boolean - Dark mode theme
 * - isSelf: boolean - Whether this message is from the current user (sender)
 * - showProfileCard: function - Callback to show profile card (userId, userName, event)
 * - hideProfileCard: function - Callback to hide profile card
 * - searchQuery: string - Current search query for highlighting matches in text segments
 */
export default function MentionRenderer({
  message,
  darkMode = false,
  isSelf = false,
  showProfileCard,
  hideProfileCard,
  searchQuery = "",
}) {
  if (!message || !message.message) {
    return null;
  }

  const text = message.message || message.text || "";
  let tags = message.tags || [];

  // Fallback: If no tags but text contains mentions, extract them directly from text
  // This ensures mentions are always detected, even if tags weren't sent correctly
  if (!tags || tags.length === 0) {
    const mentionRegex = /@(\w+(?:\s+\w+)*)/g;
    const extractedTags = [];
    let match;

    while ((match = mentionRegex.exec(text)) !== null) {
      const mentionText = match[0]; // e.g., "@Everyone with text"
      const query = match[1]; // e.g., "Everyone with text"
      const offset = match.index;

      // Check if it's @everyone, @online, or @offline
      const queryLower = query.toLowerCase().trim();
      if (queryLower === "everyone" || queryLower.startsWith("everyone ")) {
        // For @everyone, use fixed length of 9 characters (for "@Everyone")
        // The regex might match more (e.g., "@Everyone with text"), but we only want "@Everyone"
        const mentionLength = 9; // Fixed length for "@Everyone"
        extractedTags.push({
          offset,
          length: mentionLength,
          type: "everyone",
          userId: "everyone", // Placeholder, will be handled in rendering
        });
      } else if (queryLower === "online" || queryLower.startsWith("online ")) {
        // For @online, use fixed length of 7 characters (for "@Online")
        const mentionLength = 7; // Fixed length for "@Online"
        extractedTags.push({
          offset,
          length: mentionLength,
          type: "online",
          userId: "online", // Placeholder, will be handled in rendering
        });
      } else if (queryLower === "offline" || queryLower.startsWith("offline ")) {
        // For @offline, use fixed length of 8 characters (for "@Offline")
        const mentionLength = 8; // Fixed length for "@Offline"
        extractedTags.push({
          offset,
          length: mentionLength,
          type: "offline",
          userId: "offline", // Placeholder, will be handled in rendering
        });
      } else {
        // For individual user mentions, extract only the actual mention text
        // The regex might match too much, so we need to find where the mention actually ends
        // We'll use the first word or words that form a valid mention
        const queryTrimmed = query.trim();
        const queryParts = queryTrimmed.split(/\s+/);
        // For rendering fallback, use the first word(s) as the mention
        // The actual rendering will extract the correct text using the tag's offset and length
        const mentionLength = `@${queryParts[0]}`.length; // Use first word as fallback

        extractedTags.push({
          offset,
          length: mentionLength,
          type: "user",
          userId: null, // Will be handled in rendering
        });
      }
    }

    // Use extracted tags if found, otherwise return plain text
    if (extractedTags.length > 0) {
      tags = extractedTags;
    } else {
      return <span>{text}</span>;
    }
  }

  // Deduplicate tags by offset - for @everyone, multiple tags share the same offset
  // We only need to render once per unique offset
  const uniqueTagsByOffset = new Map();
  tags.forEach((tag) => {
    const offset = tag.offset || 0;
    if (!uniqueTagsByOffset.has(offset)) {
      // Trust the tag.length that was calculated during extraction
      // It should be correct: 9 for "@Everyone", or actual name length for user mentions
      let mentionLength = tag.length || 0;

      // Only override if it's a group mention and we need to ensure correct length
      if (tag.type === "everyone") {
        const actualTextAtOffset = text.substring(offset);
        const everyoneMatch = actualTextAtOffset.match(/^(@everyone)/i);
        if (everyoneMatch) {
          mentionLength = 9; // Fixed length for "@Everyone"
        }
      } else if (tag.type === "online") {
        const actualTextAtOffset = text.substring(offset);
        const onlineMatch = actualTextAtOffset.match(/^(@online)/i);
        if (onlineMatch) {
          mentionLength = 7; // Fixed length for "@Online"
        }
      } else if (tag.type === "offline") {
        const actualTextAtOffset = text.substring(offset);
        const offlineMatch = actualTextAtOffset.match(/^(@offline)/i);
        if (offlineMatch) {
          mentionLength = 8; // Fixed length for "@Offline"
        }
      }

      // If length is still 0 or seems wrong, use fallback (but this should rarely happen)
      if (mentionLength === 0) {
        const actualTextAtOffset = text.substring(offset);
        const mentionEndMatch = actualTextAtOffset.match(/^(@\w+)/);
        if (mentionEndMatch) {
          mentionLength = mentionEndMatch[1].length;
        }
      }

      uniqueTagsByOffset.set(offset, {
        ...tag,
        length: mentionLength, // Use the correct calculated length
      });
    }
  });

  // Sort tags by offset to process in order
  const sortedTags = Array.from(uniqueTagsByOffset.values()).sort(
    (a, b) => (a.offset || 0) - (b.offset || 0)
  );

  // Build array of text segments and mentions
  const segments = [];
  let lastIndex = 0;

  sortedTags.forEach((tag) => {
    const offset = tag.offset || 0;

    // Use tag.length directly - it was calculated correctly during extraction
    // For @everyone: length is 9 (for "@Everyone")
    // For user mentions: length is calculated based on actual user name (e.g., "@aizaz khan" = 12)
    let mentionLength = tag.length || 0;

    // Special handling for group mentions: ensure correct length
    if (tag.type === "everyone") {
      const actualTextAtOffset = text.substring(offset);
      // Check if it starts with @everyone (case-insensitive)
      const everyoneMatch = actualTextAtOffset.match(/^(@everyone)/i);
      if (everyoneMatch) {
        mentionLength = 9; // Fixed length for "@Everyone"
      }
    } else if (tag.type === "online") {
      const actualTextAtOffset = text.substring(offset);
      const onlineMatch = actualTextAtOffset.match(/^(@online)/i);
      if (onlineMatch) {
        mentionLength = 7; // Fixed length for "@Online"
      }
    } else if (tag.type === "offline") {
      const actualTextAtOffset = text.substring(offset);
      const offlineMatch = actualTextAtOffset.match(/^(@offline)/i);
      if (offlineMatch) {
        mentionLength = 8; // Fixed length for "@Offline"
      }
    }

    // Calculate end index based on the correct length
    const endIndex = offset + mentionLength;

    // Ensure we don't exceed text length
    const safeEndIndex = Math.min(endIndex, text.length);

    // Add text before mention
    if (offset > lastIndex) {
      segments.push({
        type: "text",
        content: text.substring(lastIndex, offset),
      });
    }

    // Extract mention text using the exact length
    const mentionText = text.substring(offset, safeEndIndex);

    // Add mention segment
    segments.push({
      type: "mention",
      content: mentionText,
      tag: {
        ...tag,
        length: mentionLength, // Use the correct calculated length
      },
    });

    lastIndex = safeEndIndex;
  });

  // Add remaining text after last mention
  if (lastIndex < text.length) {
    segments.push({
      type: "text",
      content: text.substring(lastIndex),
    });
  }

  // Render segments
  return (
    <span>
      {segments.map((segment, index) => {
        if (segment.type === "mention") {
          const isEveryone =
            segment.tag.type === "everyone" ||
            segment.content.toLowerCase() === "@everyone";
          const isOnline =
            segment.tag.type === "online" ||
            segment.content.toLowerCase() === "@online";
          const isOffline =
            segment.tag.type === "offline" ||
            segment.content.toLowerCase() === "@offline";
          const isGroupMention = isEveryone || isOnline || isOffline;

          // For sender (isSelf = true): use white text on blue background
          // For receiver: use blue text with light blue background
          const mentionStyles = isSelf
            ? {
                // Sender: white text, transparent/light background for visibility on blue bubble
                backgroundColor: "rgba(255, 255, 255, 0.2)",
                color: "#ffffff",
              }
            : {
                // Receiver: blue text with light blue background
                backgroundColor: darkMode
                  ? isGroupMention
                    ? "rgba(59, 130, 246, 0.2)"
                    : "rgba(59, 130, 246, 0.15)"
                  : isGroupMention
                  ? "rgba(59, 130, 246, 0.15)"
                  : "rgba(59, 130, 246, 0.1)",
                color: darkMode
                  ? isGroupMention
                    ? "#93c5fd"
                    : "#60a5fa"
                  : isGroupMention
                  ? "#2563eb"
                  : "#1d4ed8",
              };

          // Get userId from tag (skip for group mentions)
          const userId = !isGroupMention ? segment.tag?.userId : null;
          const mentionText = segment.content.replace("@", "").trim();

          return (
            <span
              key={index}
              className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded font-bold cursor-pointer hover:opacity-80 transition-opacity"
              style={{
                ...mentionStyles,
                fontWeight: "bold", // Explicit bold to ensure it's always bold
              }}
              data-profile-card-trigger
              onMouseEnter={(e) => {
                if (!isGroupMention && userId && showProfileCard) {
                  showProfileCard(userId, mentionText, e);
                }
              }}
              onMouseLeave={(e) => {
                // Check if mouse is moving to profile card
                const relatedTarget = e.relatedTarget;
                const isMovingToCard = relatedTarget?.closest(
                  "[data-profile-card]"
                );
                if (!isMovingToCard && hideProfileCard) {
                  // Small delay to allow moving to profile card
                  setTimeout(() => {
                    const cardElement = document.querySelector(
                      "[data-profile-card]"
                    );
                    if (!cardElement?.matches(":hover")) {
                      hideProfileCard();
                    }
                  }, 150);
                }
              }}
            >
              {isEveryone && (
                <Users
                  className="h-3 w-3"
                  style={{
                    marginTop: "1px",
                    color: isSelf ? "#ffffff" : undefined,
                  }}
                />
              )}
              {isOnline && (
                <Circle
                  className="h-3 w-3"
                  style={{
                    marginTop: "1px",
                    color: isSelf ? "#ffffff" : "#22c55e",
                  }}
                  fill={isSelf ? "#ffffff" : "#22c55e"}
                />
              )}
              {isOffline && (
                <Circle
                  className="h-3 w-3"
                  style={{
                    marginTop: "1px",
                    color: isSelf ? "#ffffff" : darkMode ? "#6b7280" : "#9ca3af",
                  }}
                />
              )}
              <span style={{ fontWeight: "bold" }}>{segment.content}</span>
            </span>
          );
        }

        // Apply search highlighting to text segments (not mention segments)
        return (
          <span key={index}>{highlightText(segment.content, searchQuery)}</span>
        );
      })}
    </span>
  );
}
