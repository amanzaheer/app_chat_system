import React, { useRef, useEffect } from "react";
import {
  Reply,
  Forward,
  EyeOff,
  Flag,
  Languages,
  Copy,
  MoreHorizontal,
  Smile,
  X,
  MessageCircle,
  PenTool,
  Check,
  Loader2,
  Trash2,
  MessageSquare,
} from "lucide-react";
import EmojiPicker from "emoji-picker-react";
import ImageWithLoader from "./ImageWithLoader";
import MentionRenderer from "./MentionRenderer";
import MentionInput from "./MentionInput";
import UserProfileCard from "./UserProfileCard";
import { useProfileCard } from "./useProfileCard";
import { highlightText } from "./MessageSearch";
import PollMessage from "./PollMessage";

const quickReactions = ["👍", "❤️", "😂", "😮", "😢", "😡"];

const isCallMessage = (msg) => {
  const messageType =
    typeof msg?.messageType === "string"
      ? parseInt(msg.messageType, 10)
      : msg?.messageType;
  return messageType === 11 || messageType === 12;
};
const isEmojiOnly = (text) => {
  if (!text || typeof text !== "string") return false;
  const trimmed = text.trim();
  if (trimmed.length === 0) return false;
  const hasRegularText =
    /[a-zA-Z0-9.,!?;:'"()\-_=+@#$%^&*<>\/\\|`~\[\]{}]/.test(trimmed);

  if (hasRegularText) return false;

  const emojiPattern =
    /[\u{1F300}-\u{1F9FF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}\u{1F1E0}-\u{1F1FF}\u{1F600}-\u{1F64F}\u{1F680}-\u{1F6FF}\u{1F900}-\u{1F9FF}\u{1FA00}-\u{1FA6F}\u{1FA70}-\u{1FAFF}\u{2190}-\u{21FF}\u{2300}-\u{23FF}\u{2B50}\u{2B55}\u{3030}\u{303D}\u{3297}\u{3299}\u{FE00}-\u{FE0F}\u{200D}\u{20E3}\u{FE0F}]/u;

  return emojiPattern.test(trimmed);
};

// Context menu options
const contextMenuOptions = [
  { icon: Forward, label: "Forward", action: "forward" },
  { icon: Copy, label: "Copy text", action: "copy-text" },
  { icon: PenTool, label: "Edit message", action: "edit-message" },
  { icon: Trash2, label: "Delete message", action: "delete-message" },
];

// New Conversation Component
const NewConversationMessage = ({ selectedUser }) => {
  return (
    <div className="flex-1 flex flex-col items-center justify-center px-6 py-8 min-h-[60vh]">
      {/* Teams-style graphic */}
      <div className="mb-6">
        <div className="relative">
          <div className="w-32 h-32 rounded-full bg-gradient-to-br from-purple-500/20 to-blue-500/20 flex items-center justify-center">
            <div className="w-24 h-24 rounded-full bg-gradient-to-br from-orange-500/20 to-pink-500/20 flex items-center justify-center">
              <div className="relative">
                <MessageCircle className="w-12 h-12 text-blue-400" />
                <div className="absolute -top-1 -right-1 w-6 h-6 rounded-full bg-gradient-to-br from-orange-400 to-pink-400 flex items-center justify-center">
                  <PenTool className="w-3 h-3 text-white" />
                </div>
              </div>
            </div>
          </div>
          {/* Floating dots */}
          <div className="absolute top-2 left-2 w-3 h-3 rounded-full bg-purple-400 animate-pulse"></div>
          <div className="absolute top-4 right-3 w-2 h-2 rounded-full bg-green-400 animate-pulse delay-100"></div>
          <div className="absolute bottom-3 left-4 w-2.5 h-2.5 rounded-full bg-yellow-400 animate-pulse delay-200"></div>
        </div>
      </div>

      {/* New conversation message */}
      <div className="text-center">
        <h2 className="text-xl font-semibold sidebar-text mb-2">
          You're starting a new conversation
        </h2>
        <p className="text-sm sidebar-secondary-text">
          Type your first message below.
        </p>
      </div>
    </div>
  );
};

export default function ChatMessages({
  messages,
  searchQuery,
  hoveredMessageId,
  setHoveredMessageId,
  showContextMenu,
  setShowContextMenu,
  contextMenuPosition,
  setContextMenuPosition,
  showReactionPicker,
  setShowReactionPicker,
  reactionPickerPosition,
  setReactionPickerPosition,
  modalImage,
  setModalImage,
  darkMode,
  currentUser,
  messageRefs,
  bottomRef,
  contextMenuRef,
  reactionPickerRef,
  handleQuickReaction,
  handleShowContextMenu,
  handleShowReactionPicker,
  handleContextMenuAction,
  handleReply,
  typingUser,
  selectedUser, // Add selectedUser prop for new conversation message
  isLeft = false, // User has left the group
  highlightMessageId = null, // Message ID to highlight (from notification click)
  // Inline editing props
  users = [],
  isGroupChat = false,
  currentUserId = null,
  chatHeadId = null,
  onEditMessage = null,
  onShowDiscardModal = null,
  // Delete message props
  onDeleteMessage = null,
  // Thread props
  onReplyInThread = null,
}) {
  // Format thread timestamp (e.g., "Last reply today at 4:34 PM")
  const formatThreadTimestamp = (timestamp) => {
    if (!timestamp) return "";
    try {
      const date = new Date(timestamp);
      const now = new Date();
      const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      const messageDate = new Date(
        date.getFullYear(),
        date.getMonth(),
        date.getDate(),
      );

      const timeStr = date.toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
      });

      if (messageDate.getTime() === today.getTime()) {
        return `Last reply today at ${timeStr}`;
      } else if (
        messageDate.getTime() ===
        today.getTime() - 24 * 60 * 60 * 1000
      ) {
        return `Last reply yesterday at ${timeStr}`;
      } else {
        const dateStr = date.toLocaleDateString([], {
          month: "short",
          day: "numeric",
        });
        return `Last reply ${dateStr} at ${timeStr}`;
      }
    } catch (error) {
      return "";
    }
  };

  // Format file size for display
  const formatFileSize = (bytes) => {
    if (bytes === 0) return "0 Bytes";
    const k = 1024;
    const sizes = ["Bytes", "KB", "MB", "GB"];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + " " + sizes[i];
  };
  const [openReactionInfoFor, setOpenReactionInfoFor] = React.useState(null);
  const [reactionInfoAnchor, setReactionInfoAnchor] = React.useState(null); // {left, right, top, bottom, isSelf}
  const [highlightedMessageId, setHighlightedMessageId] = React.useState(null);

  // Inline editing state
  const [editingMessageId, setEditingMessageId] = React.useState(null);
  const [editText, setEditText] = React.useState("");
  const [editMentions, setEditMentions] = React.useState([]);
  const [originalEditText, setOriginalEditText] = React.useState("");
  const [isSavingEdit, setIsSavingEdit] = React.useState(false);
  const editInputRef = React.useRef(null);
  const editContainerRef = React.useRef(null);

  // Delete message state
  const [deletingMessageId, setDeletingMessageId] = React.useState(null);
  const [undoingMessageId, setUndoingMessageId] = React.useState(null);

  // Profile card hook
  const { profileCard, showProfileCard, hideProfileCard } = useProfileCard();

  // Handle start editing
  const handleStartEdit = React.useCallback(
    (messageId) => {
      const message = messages.find(
        (m) =>
          m._id === messageId ||
          m.id === messageId ||
          m.messageId === messageId,
      );
      if (message) {
        const messageText = message.text || message.message || "";
        setEditingMessageId(messageId);
        setEditText(messageText);
        setOriginalEditText(messageText);
        setEditMentions(message.tags || []);
        // Focus input after a short delay
        setTimeout(() => {
          editInputRef.current?.focus();
          if (editInputRef.current) {
            const len = messageText.length;
            editInputRef.current.setSelectionRange(len, len);
          }
        }, 100);
      }
    },
    [messages],
  );

  // Handle cancel editing - Always show discard modal when clicking cross
  const handleCancelEdit = React.useCallback(() => {
    // Always show discard modal when clicking cross button
    if (onShowDiscardModal) {
      onShowDiscardModal(() => {
        setEditingMessageId(null);
        setEditText("");
        setEditMentions([]);
        setOriginalEditText("");
      });
    } else {
      // Fallback if modal handler not provided
      setEditingMessageId(null);
      setEditText("");
      setEditMentions([]);
      setOriginalEditText("");
    }
  }, [onShowDiscardModal]);

  // Handle save edit
  const handleSaveEdit = React.useCallback(async () => {
    if (!editingMessageId || !onEditMessage || isSavingEdit) return;

    const trimmedText = editText.trim();
    if (!trimmedText) {
      return; // Don't save empty messages
    }

    setIsSavingEdit(true);
    try {
      await onEditMessage(editingMessageId, trimmedText, editMentions || []);
      setEditingMessageId(null);
      setEditText("");
      setEditMentions([]);
      setOriginalEditText("");
    } catch (error) {
      console.error("Failed to save edit:", error);
      // Keep editing state on error so user can retry
    } finally {
      setIsSavingEdit(false);
    }
  }, [editingMessageId, editText, editMentions, onEditMessage, isSavingEdit]);

  // Handle keydown in edit input
  const handleEditKeyDown = React.useCallback(
    (e) => {
      if (e.key === "Escape") {
        e.preventDefault();
        handleCancelEdit();
      } else if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
        e.preventDefault();
        handleSaveEdit();
      }
    },
    [handleCancelEdit, handleSaveEdit],
  );

  // Update handleContextMenuAction to use inline editing
  const handleEditAction = React.useCallback(
    (messageId) => {
      handleStartEdit(messageId);
      setShowContextMenu(null);
    },
    [handleStartEdit],
  );

  // Handle message highlighting from notification click
  React.useEffect(() => {
    if (highlightMessageId) {
      setHighlightedMessageId(highlightMessageId);
      // Clear highlight after 3 seconds
      const timer = setTimeout(() => {
        setHighlightedMessageId(null);
      }, 3000);
      return () => clearTimeout(timer);
    }
  }, [highlightMessageId]);

  // Periodic check to update undo button visibility when time expires
  // This ensures undo buttons disappear after 1 minute
  const [undoCheckTrigger, setUndoCheckTrigger] = React.useState(0);
  React.useEffect(() => {
    const interval = setInterval(() => {
      // Check if any deleted messages have expired their undo window
      const hasExpiredUndo = messages.some((msg) => {
        const isDeleted =
          msg.isDeleted === true || msg.isDeleted === "true" ? true : false;
        if (!isDeleted) return false;

        // CRITICAL: Only check updatedAt (deletion timestamp)
        // If updatedAt is missing, the canUndo logic will handle it with fallback
        const deletedAt = msg.updatedAt;
        if (!deletedAt) return false; // Skip if no deletion timestamp

        const deletionTime = new Date(deletedAt).getTime();
        if (isNaN(deletionTime)) return false; // Skip if invalid date

        const currentTime = Date.now();
        const oneMinuteInMs = 1 * 60 * 1000;
        const timeSinceDeletion = currentTime - deletionTime;

        // If deletion was more than 1 minute ago, undo should be expired
        return timeSinceDeletion >= oneMinuteInMs;
      });

      // Force re-render if any undo buttons should expire
      if (hasExpiredUndo) {
        setUndoCheckTrigger((prev) => prev + 1);
      }
    }, 5000); // Check every 5 seconds

    return () => clearInterval(interval);
  }, [messages]);

  // highlightText is now imported from MessageSearch component

  const handleMessageHover = (messageId) => {
    setHoveredMessageId(messageId);
  };

  const handleMessageLeave = () => {
    setHoveredMessageId(null);
  };

  // Date separator
  const formattedDate = new Date().toLocaleDateString("en-GB", {
    weekday: "long",
    month: "short",
    day: "numeric",
    year: "numeric",
  });

  // Show new conversation message if no messages exist (but not if user has left - they should see old messages)
  if (!messages || messages.length === 0) {
    // If user has left, don't show "new conversation" - they should see their old messages
    if (isLeft) {
      return null; // Return null to show empty state or let parent handle it
    }
    return <NewConversationMessage selectedUser={selectedUser} />;
  }

  return (
    <>
      {/* Highlight animation styles */}
      <style>{`
        @keyframes highlightPulse {
          0% {
            box-shadow: 0 0 0 0 rgba(59, 130, 246, 0.5);
          }
          50% {
            box-shadow: 0 0 0 3px rgba(59, 130, 246, 0.3);
          }
          100% {
            box-shadow: 0 0 0 0 rgba(59, 130, 246, 0);
          }
        }
        @keyframes highlightPulseRed {
          0% {
            box-shadow: 0 0 0 0 rgba(239, 68, 68, 0.5);
          }
          50% {
            box-shadow: 0 0 0 3px rgba(239, 68, 68, 0.3);
          }
          100% {
            box-shadow: 0 0 0 0 rgba(239, 68, 68, 0);
          }
        }
      `}</style>
      {/* Date Divider */}
      {/* <div className="flex justify-center py-2">
        <span className="px-3 py-1 rounded-full text-sm sidebar-card-bg sidebar-card-border border sidebar-secondary-text">
          Today, {formattedDate.split(", ")[1]}
        </span>
      </div> */}

      {/* Messages */}
      <div className="flex-1 overflow-y-auto px-6 py-4">
        {messages.map((msg, index) => {
          // Compute a stable id used consistently for hover, reply, reactions, refs
          const messageIdCalculated = msg?._id || msg?.id || msg?.messageId;
          const stableKey =
            messageIdCalculated ||
            `${msg?.chatHeadId || "chat"}-${msg?.messageId || "msg"}-$$${
              msg?.timestamp || msg?.time || "t"
            }-${index}`;
          // Centered system messages (e.g., group created, group name changed, member added/removed)

          if (
            (msg && msg.isSystem) ||
            msg?.messageType === "system" ||
            msg?.messageType === 99 ||
            msg?.messageType === 7 ||
            msg?.messageType === 8
          ) {
            return (
              <div key={stableKey} className="flex justify-center my-3">
                <span className="px-3 py-1 rounded-full text-xs font-medium sidebar-card-bg sidebar-card-border border sidebar-secondary-text text-center shadow-sm">
                  {msg.text || msg.message}
                </span>
              </div>
            );
          }
          // Use currentUser from Redux (passed as prop) - ensure it exists
          const currentUserId = currentUser?._id || currentUser?.id;
          const isSelf =
            currentUserId &&
            (msg.senderId === currentUserId || msg.sender === currentUserId);
          const isHovered = hoveredMessageId === messageIdCalculated;
          // Prevent reaction bar from opening for call messages (type 11/12)
          // Hide reaction bar when profile card is visible (Teams behavior)
          const isReactionBarOpen =
            isHovered && !isCallMessage(msg) && !profileCard.visible;
          // Check if this message should be highlighted
          const isHighlighted = highlightedMessageId === messageIdCalculated;
          // Check if message is deleted
          // CRITICAL: Only mark as deleted if isDeleted is explicitly true
          // deletedBy alone should NOT mark a message as deleted - it's only metadata
          // This prevents false positives where backend sends deletedBy for non-deleted messages
          const isDeleted =
            msg.isDeleted === true || msg.isDeleted === "true" ? true : false;
          const isDeleting = deletingMessageId === messageIdCalculated;
          const isUndoing = undoingMessageId === messageIdCalculated;

          // Check if undo is still available (within 1 minute of deletion)
          let canUndo = false;
          if (isDeleted) {
            const currentTime = Date.now();
            const oneMinuteInMs = 1 * 60 * 1000; // 1 minute in milliseconds (for testing)

            // Use updatedAt as deletion timestamp (when message is deleted, updatedAt reflects deletion time)
            // CRITICAL: updatedAt should be set by socket middleware when message is deleted
            const deletedAt = msg.updatedAt;

            if (deletedAt) {
              const deletionTime = new Date(deletedAt).getTime();

              // Check if deletionTime is valid
              if (!isNaN(deletionTime)) {
                const timeSinceDeletion = currentTime - deletionTime;

                // Normal check: within 1 minute window
                // CRITICAL: Ensure timeSinceDeletion is non-negative and within window
                canUndo =
                  timeSinceDeletion >= 0 && timeSinceDeletion < oneMinuteInMs;
              } else {
                // Invalid date - this shouldn't happen, but show undo as fallback
                // This handles edge cases where updatedAt might be malformed
                canUndo = true;
              }
            } else {
              // CRITICAL: If updatedAt is missing, it means the socket event might not have set it yet
              // or there was an issue. Show undo as fallback to ensure undo button appears.
              // This ensures undo button shows immediately after deletion even if updatedAt isn't set yet.
              // The periodic check will eventually hide it if the message is truly old.
              canUndo = true;
            }
          }

          // Use undoCheckTrigger to force re-evaluation when time expires
          // This ensures the component re-renders when undo buttons should disappear
          const _ = undoCheckTrigger; // Reference to trigger re-render

          return (
            <div
              key={stableKey}
              ref={(el) => (messageRefs.current[messageIdCalculated] = el)}
              className={`flex mb-4 relative group w-full ${
                isSelf ? "justify-end" : "justify-start"
              }`}
            >
              <div
                className={`flex flex-col ${
                  isSelf ? "items-end max-w-xs" : "items-start max-w-2xl"
                }`}
              >
                {/* For non-self messages: Sender name row above - centered above message bubble */}
                {!isSelf && (
                  <div className="mb-1 pl-12 text-center">
                    {(() => {
                      const isNameLoading =
                        !msg.senderName ||
                        msg.senderName === "User" ||
                        msg.senderName.startsWith("User ") ||
                        msg.senderName === "Unknown User";
                      return isNameLoading ? (
                        <span className="inline-block h-3 w-20 bg-gray-200 dark:bg-gray-700 rounded animate-pulse" />
                      ) : (
                        <span className="text-sm sidebar-secondary-text">
                          {msg.senderName}
                        </span>
                      );
                    })()}
                  </div>
                )}

                {/* Message row: Avatar → Message bubble → Timestamp */}
                <div
                  className={`flex items-start gap-2 ${
                    isSelf ? "flex-row-reverse" : "flex-row"
                  }`}
                >
                  {/* Avatar (only for non-self messages) */}
                  {!isSelf && (
                    <div className="relative flex-shrink-0">
                      {(() => {
                        const isNameLoading =
                          !msg.senderName ||
                          msg.senderName === "User" ||
                          msg.senderName.startsWith("User ") ||
                          msg.senderName === "Unknown User";
                        if (isNameLoading) {
                          return (
                            <div className="w-10 h-10 rounded-full bg-gray-200 dark:bg-gray-700 animate-pulse flex-shrink-0" />
                          );
                        }
                        const senderId = msg.senderId || msg.sender;
                        return (
                          <div className="relative">
                            <div
                              className="w-10 h-10 rounded-full bg-gradient-to-br from-blue-400 to-blue-500 flex items-center justify-center text-white text-sm shadow cursor-pointer hover:opacity-80 transition-opacity"
                              data-profile-card-trigger
                              onMouseEnter={(e) => {
                                if (senderId) {
                                  showProfileCard(senderId, msg.senderName, e);
                                }
                              }}
                              onMouseLeave={(e) => {
                                // Check if mouse is moving to profile card
                                const relatedTarget = e.relatedTarget;
                                const isMovingToCard = relatedTarget?.closest(
                                  "[data-profile-card]",
                                );
                                if (!isMovingToCard) {
                                  // Small delay to allow moving to profile card
                                  setTimeout(() => {
                                    const cardElement = document.querySelector(
                                      "[data-profile-card]",
                                    );
                                    if (!cardElement?.matches(":hover")) {
                                      hideProfileCard();
                                    }
                                  }, 150);
                                }
                              }}
                            >
                              {msg.senderName?.[0] || "U"}
                            </div>
                          </div>
                        );
                      })()}
                    </div>
                  )}

                  {/* Message bubble and timestamp container */}
                  <div
                    className={`flex items-center gap-2 ${
                      isSelf ? "flex-row-reverse" : "flex-row"
                    }`}
                  >
                    {/* Inline Edit Input (Teams-style) */}
                    {editingMessageId === messageIdCalculated ? (
                      <div className="max-w-xs w-full">
                        <div className="relative">
                          <MentionInput
                            ref={editInputRef}
                            value={editText}
                            onChange={(value, newMentions) => {
                              setEditText(value);
                              setEditMentions(newMentions || []);
                            }}
                            onKeyDown={handleEditKeyDown}
                            textareaRef={editInputRef}
                            users={users}
                            isGroupChat={isGroupChat}
                            currentUserId={currentUserId}
                            darkMode={darkMode}
                            containerRef={editContainerRef}
                            placeholder="Edit your message..."
                            className="w-full resize-none rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500 scrollbar-hide sidebar-input sidebar-border border"
                            style={{ minHeight: 60 }}
                            rows={3}
                          />
                        </div>
                        {/* Edit Action Buttons */}
                        <div className="flex items-center justify-end gap-2 mt-2">
                          <button
                            onClick={handleCancelEdit}
                            className="p-1.5 rounded hover:bg-sidebar-hover transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                            title="Cancel"
                            disabled={isSavingEdit}
                          >
                            <X className="h-4 w-4 sidebar-secondary-text" />
                          </button>
                          <button
                            onClick={handleSaveEdit}
                            className="p-1.5 rounded hover:bg-sidebar-hover transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center"
                            title="Save"
                            disabled={!editText.trim() || isSavingEdit}
                          >
                            {isSavingEdit ? (
                              <Loader2 className="h-4 w-4 text-green-500 animate-spin" />
                            ) : (
                              <Check
                                className={`h-4 w-4 ${
                                  editText.trim()
                                    ? "text-green-500"
                                    : "sidebar-secondary-text opacity-50"
                                }`}
                              />
                            )}
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div
                        className={`rounded-xl break-words relative group/message-bubble w-fit ${(() => {
                          const messageType = Number(msg.messageType);

                          // Poll messages (type 14) - no bubble padding, handled by PollMessage component
                          if (messageType === 14) {
                            return "p-0 bg-transparent shadow-none";
                          }

                          const isImage =
                            msg.type === "image" ||
                            (msg.messageType === 2 &&
                              (msg.fileCategory === "image" ||
                                msg.fileType?.startsWith("image/")) &&
                              (msg.imageUrl || msg.fileUrl));
                          if (isImage) {
                            // For images: no bubble background/border/padding to match Teams
                            // But add border when highlighted
                            return isHighlighted
                              ? "p-0 bg-transparent shadow-none"
                              : "p-0 bg-transparent shadow-none";
                          }
                          // Check if message is emoji-only
                          const messageText = msg.text || msg.message || "";
                          const emojiOnly = isEmojiOnly(messageText);
                          if (emojiOnly) {
                            // For emoji-only messages: no bubble background/border/padding to match Teams
                            // But add border when highlighted
                            return isHighlighted
                              ? "p-0 bg-transparent shadow-none"
                              : "p-0 bg-transparent shadow-none";
                          }
                          // Regular text messages: normal padding and background
                          // Remove border class when highlighted to avoid conflicts
                          return `p-3 ${
                            isSelf
                              ? "bg-gradient-to-br from-blue-500 to-blue-600 text-white shadow-lg"
                              : isHighlighted
                                ? "sidebar-input"
                                : "sidebar-input sidebar-border border"
                          }`;
                        })()}`}
                        style={{
                          ...(isHighlighted && {
                            // For sender messages (blue background): use red border (1px) for visibility
                            // For receiver messages (gray background): use blue border (2px) like Teams
                            border: isSelf
                              ? "2px solid #ef4444"
                              : "2px solid #3b82f6",
                            boxShadow: isSelf
                              ? "0 0 0 0 rgba(239, 68, 68, 0.4)"
                              : "0 0 0 0 rgba(59, 130, 246, 0.4)",
                            animation: isSelf
                              ? "highlightPulseRed 0.6s ease-in-out"
                              : "highlightPulse 0.6s ease-in-out",
                          }),
                        }}
                        onMouseEnter={() =>
                          handleMessageHover(messageIdCalculated)
                        }
                        onMouseLeave={handleMessageLeave}
                      >
                        {/* Reaction Bar (closer to message, more stable) - Hide for deleted messages */}
                        {isReactionBarOpen && !isDeleted && (
                          <div
                            className={`absolute z-20 flex flex-col items-center ${
                              isSelf ? "right-0" : "left-0"
                            } -top-8`}
                            onMouseEnter={() =>
                              setHoveredMessageId(messageIdCalculated)
                            }
                            onMouseLeave={() => {
                              // Add delay to prevent immediate disappearance
                              setTimeout(() => {
                                if (hoveredMessageId !== messageIdCalculated) {
                                  setHoveredMessageId(null);
                                }
                              }, 100);
                            }}
                          >
                            {/* Only show reaction bar if user hasn't left the group */}
                            {!isLeft && (
                              <div className="relative flex items-center gap-1 border rounded-full px-2 py-1 shadow-lg bg-white dark:bg-[#171717b7] border-gray-200 dark:border-transparent">
                                {/* Quick Reactions */}
                                {quickReactions.map((emoji) => (
                                  <button
                                    key={emoji}
                                    onClick={() =>
                                      handleQuickReaction(
                                        messageIdCalculated,
                                        emoji,
                                      )
                                    }
                                    className="hover:scale-90 transition-transform text-lg p-1"
                                    title={`React with ${emoji}`}
                                    style={{
                                      fontFamily:
                                        '"Apple Color Emoji","Segoe UI Emoji","Segoe UI Symbol",sans-serif',
                                    }}
                                  >
                                    {emoji}
                                  </button>
                                ))}
                                {/* Reply Button */}
                                <button
                                  onClick={() =>
                                    handleReply(messageIdCalculated)
                                  }
                                  className="hover:scale-110 transition-transform p-1 rounded sidebar-hover relative"
                                  onMouseEnter={(e) => {
                                    const tooltip =
                                      e.currentTarget.querySelector(
                                        "[data-reply-tooltip]",
                                      );
                                    if (tooltip) tooltip.style.opacity = "1";
                                  }}
                                  onMouseLeave={(e) => {
                                    const tooltip =
                                      e.currentTarget.querySelector(
                                        "[data-reply-tooltip]",
                                      );
                                    if (tooltip) tooltip.style.opacity = "0";
                                  }}
                                >
                                  <Reply className="h-4 w-4 text-gray-700 dark:text-white" />
                                  {/* Tooltip */}
                                  <div
                                    data-reply-tooltip
                                    className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 px-2 py-1 text-xs rounded shadow-lg opacity-0 transition-opacity pointer-events-none whitespace-nowrap z-50 text-gray-900 bg-gray-100 border border-gray-200 dark:text-white dark:bg-black dark:border-transparent"
                                    style={{ opacity: 0 }}
                                  >
                                    Reply
                                  </div>
                                </button>
                                {/* Reply in Thread Button - Only for group chats */}
                                {isGroupChat && (
                                  <button
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      if (onReplyInThread) {
                                        onReplyInThread(messageIdCalculated);
                                      }
                                    }}
                                    className="hover:scale-110 transition-transform p-1 rounded sidebar-hover relative group"
                                    title="Reply in thread"
                                    onMouseEnter={(e) => {
                                      const tooltip =
                                        e.currentTarget.querySelector(
                                          "[data-thread-tooltip]",
                                        );
                                      if (tooltip) tooltip.style.opacity = "1";
                                    }}
                                    onMouseLeave={(e) => {
                                      const tooltip =
                                        e.currentTarget.querySelector(
                                          "[data-thread-tooltip]",
                                        );
                                      if (tooltip) tooltip.style.opacity = "0";
                                    }}
                                  >
                                    <MessageSquare className="h-4 w-4 text-gray-700 dark:text-white" />
                                    {/* Tooltip */}
                                    <div
                                      data-thread-tooltip
                                      className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 px-2 py-1 text-xs rounded shadow-lg opacity-0 transition-opacity pointer-events-none whitespace-nowrap z-50 text-gray-900 bg-gray-100 border border-gray-200 dark:text-white dark:bg-black dark:border-transparent"
                                      style={{ opacity: 0 }}
                                    >
                                      Reply in thread
                                    </div>
                                  </button>
                                )}
                                {/* More Emojis Button */}
                                <button
                                  onClick={(e) =>
                                    handleShowReactionPicker(
                                      messageIdCalculated,
                                      e,
                                    )
                                  }
                                  aria-label="reaction-picker-toggle"
                                  className="hover:scale-110 transition-transform p-1 rounded sidebar-hover relative"
                                  onMouseEnter={(e) => {
                                    const tooltip =
                                      e.currentTarget.querySelector(
                                        "[data-more-reactions-tooltip]",
                                      );
                                    if (tooltip) tooltip.style.opacity = "1";
                                  }}
                                  onMouseLeave={(e) => {
                                    const tooltip =
                                      e.currentTarget.querySelector(
                                        "[data-more-reactions-tooltip]",
                                      );
                                    if (tooltip) tooltip.style.opacity = "0";
                                  }}
                                >
                                  <Smile className="h-4 w-4 text-gray-700 dark:text-white" />
                                  {/* Tooltip */}
                                  <div
                                    data-more-reactions-tooltip
                                    className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 px-2 py-1 text-xs rounded shadow-lg opacity-0 transition-opacity pointer-events-none whitespace-nowrap z-50 text-gray-900 bg-gray-100 border border-gray-200 dark:text-white dark:bg-black dark:border-transparent"
                                    style={{ opacity: 0 }}
                                  >
                                    More reactions
                                  </div>
                                </button>
                                {/* Edit Button - Show only for own messages */}
                                {isSelf && !isLeft && (
                                  <button
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleEditAction(messageIdCalculated);
                                    }}
                                    aria-label="edit-message"
                                    className="hover:scale-110 transition-transform p-1 rounded sidebar-hover relative"
                                    onMouseEnter={(e) => {
                                      const tooltip =
                                        e.currentTarget.querySelector(
                                          "[data-edit-tooltip]",
                                        );
                                      if (tooltip) tooltip.style.opacity = "1";
                                    }}
                                    onMouseLeave={(e) => {
                                      const tooltip =
                                        e.currentTarget.querySelector(
                                          "[data-edit-tooltip]",
                                        );
                                      if (tooltip) tooltip.style.opacity = "0";
                                    }}
                                  >
                                    <PenTool className="h-4 w-4 text-gray-700 dark:text-white" />
                                    {/* Tooltip */}
                                    <div
                                      data-edit-tooltip
                                      className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 px-2 py-1 text-xs rounded shadow-lg opacity-0 transition-opacity pointer-events-none whitespace-nowrap z-50 text-gray-900 bg-gray-100 border border-gray-200 dark:text-white dark:bg-black dark:border-transparent"
                                      style={{ opacity: 0 }}
                                    >
                                      Edit message
                                    </div>
                                  </button>
                                )}
                                {/* Context Menu Button */}
                                <button
                                  onClick={(e) =>
                                    handleShowContextMenu(
                                      messageIdCalculated,
                                      e,
                                    )
                                  }
                                  aria-label="context-menu-toggle"
                                  className="hover:scale-110 transition-transform p-1 rounded sidebar-hover relative"
                                  onMouseEnter={(e) => {
                                    const tooltip =
                                      e.currentTarget.querySelector(
                                        "[data-more-options-tooltip]",
                                      );
                                    if (tooltip) tooltip.style.opacity = "1";
                                  }}
                                  onMouseLeave={(e) => {
                                    const tooltip =
                                      e.currentTarget.querySelector(
                                        "[data-more-options-tooltip]",
                                      );
                                    if (tooltip) tooltip.style.opacity = "0";
                                  }}
                                >
                                  <MoreHorizontal className="h-4 w-4 text-gray-700 dark:text-white" />
                                  {/* Tooltip */}
                                  <div
                                    data-more-options-tooltip
                                    className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 px-2 py-1 text-xs rounded shadow-lg opacity-0 transition-opacity pointer-events-none whitespace-nowrap z-50 text-gray-900 bg-gray-100 border border-gray-200 dark:text-white dark:bg-black dark:border-transparent"
                                    style={{ opacity: 0 }}
                                  >
                                    More options
                                  </div>
                                </button>
                              </div>
                            )}
                          </div>
                        )}

                        {/* Quoted Message (Teams/WhatsApp style) */}
                        {msg.replyTo && (
                          <div className="flex mb-2">
                            {/* Vertical line indicator */}
                            <div className="w-0.5 bg-sidebar-secondary-text/50 mr-2"></div>
                            {/* Quoted message box */}
                            <div
                              className={`flex-1 rounded-lg p-2 text-sm ${
                                isSelf
                                  ? "bg-white/20 text-white/80"
                                  : "sidebar-card-bg sidebar-card-border border sidebar-secondary-text shadow-sm"
                              }`}
                            >
                              <div className="font-medium text-xs mb-1">
                                {msg.replyTo.sender} {msg.replyTo.time}
                              </div>
                              {(() => {
                                // Check if the replied message is an image
                                const isReplyImage =
                                  msg.replyTo.type === "image" ||
                                  (msg.replyTo.messageType === 2 &&
                                    (msg.replyTo.fileCategory === "image" ||
                                      msg.replyTo.fileType?.startsWith(
                                        "image/",
                                      )) &&
                                    (msg.replyTo.imageUrl ||
                                      msg.replyTo.fileUrl));

                                if (isReplyImage) {
                                  return (
                                    <div className="flex items-center gap-2">
                                      <ImageWithLoader
                                        src={
                                          msg.replyTo.imageUrl ||
                                          msg.replyTo.fileUrl
                                        }
                                        alt="Reply preview"
                                        className="w-8 h-8 rounded object-cover flex-shrink-0"
                                        maxWidth="32px"
                                        maxHeight="32px"
                                      />
                                      <span className="text-xs opacity-80">
                                        Image
                                      </span>
                                    </div>
                                  );
                                }
                                return (
                                  <div className="break-all overflow-hidden">
                                    {msg.replyTo.text}
                                  </div>
                                );
                              })()}
                            </div>
                          </div>
                        )}

                        {/* Message Content - Show deleted message UI if deleted */}
                        {isDeleted ? (
                          <div className="flex items-center gap-2">
                            <span
                              className={`text-sm italic ${
                                isSelf ? "text-white" : "sidebar-text"
                              }`}
                            >
                              {isDeleting ? (
                                <span className="flex items-center gap-2">
                                  <Loader2
                                    className={`h-4 w-4 animate-spin ${
                                      isSelf ? "text-white" : "sidebar-text"
                                    }`}
                                  />
                                  Deleting...
                                </span>
                              ) : isUndoing ? (
                                <span className="flex items-center gap-2">
                                  <Loader2
                                    className={`h-4 w-4 animate-spin ${
                                      isSelf ? "text-white" : "sidebar-text"
                                    }`}
                                  />
                                  Undoing...
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-2 flex-nowrap">
                                  This message has been deleted.
                                  {isSelf && onDeleteMessage && canUndo && (
                                    <button
                                      onClick={async () => {
                                        if (!onDeleteMessage) return;
                                        try {
                                          setUndoingMessageId(
                                            messageIdCalculated,
                                          );
                                          await onDeleteMessage(
                                            messageIdCalculated,
                                            "false",
                                          );
                                        } catch (error) {
                                          console.error(
                                            "Failed to undo delete:",
                                            error,
                                          );
                                        } finally {
                                          setUndoingMessageId(null);
                                        }
                                      }}
                                      className={`underline hover:no-underline cursor-pointer flex-shrink-0 ${
                                        isSelf
                                          ? "text-white hover:text-white/80"
                                          : "text-blue-500 hover:text-blue-600"
                                      }`}
                                      disabled={isDeleting || isUndoing}
                                    >
                                      Undo
                                    </button>
                                  )}
                                </span>
                              )}
                            </span>
                          </div>
                        ) : (() => {
                            // Debug logging for file messages
                            if (msg.messageType === 2) {
                              console.log("🔍 File message debug:", {
                                messageType: msg.messageType,
                                fileCategory: msg.fileCategory,
                                fileType: msg.fileType,
                                fileUrl: msg.fileUrl,
                                imageUrl: msg.imageUrl,
                                fileName: msg.fileName,
                                isImage:
                                  msg.fileCategory === "image" ||
                                  msg.fileType?.startsWith("image/"),
                                hasUrl: !!(msg.imageUrl || msg.fileUrl),
                              });
                            }
                            return (
                              msg.type === "image" ||
                              (msg.messageType === 2 &&
                                (msg.fileCategory === "image" ||
                                  msg.fileType?.startsWith("image/")) &&
                                (msg.imageUrl || msg.fileUrl))
                            );
                          })() ? (
                          // Show loading state for images being uploaded
                          msg.isUploading ? (
                            <div className="flex flex-col items-center justify-center p-4 bg-gray-100 dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700 max-w-[220px]">
                              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-500 mb-2"></div>
                              <span className="text-sm text-gray-600 dark:text-gray-400">
                                {msg.uploadProgress > 0
                                  ? `Uploading... ${msg.uploadProgress}%`
                                  : "Uploading..."}
                              </span>
                            </div>
                          ) : (
                            <ImageWithLoader
                              src={msg.imageUrl || msg.fileUrl}
                              alt="Sent"
                              className="rounded-lg cursor-pointer"
                              onClick={() =>
                                setModalImage(msg.imageUrl || msg.fileUrl)
                              }
                              maxWidth="220px"
                              maxHeight="240px"
                            />
                          )
                        ) : msg.messageType === 2 && msg.fileUrl ? (
                          // File message (non-image)
                          <div className="flex items-center gap-3 p-3 bg-gray-50 dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700 max-w-[280px]">
                            <span className="text-2xl">
                              {msg.fileIcon || "📎"}
                            </span>
                            <div className="flex-1 min-w-0">
                              <div className="text-sm font-medium text-gray-900 dark:text-gray-100 truncate">
                                {msg.fileName || "File"}
                              </div>
                              <div className="text-xs text-gray-500 dark:text-gray-400">
                                {msg.fileSize
                                  ? formatFileSize(msg.fileSize)
                                  : "Unknown size"}
                              </div>
                            </div>
                            <a
                              href={msg.fileUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-blue-500 hover:text-blue-700 text-sm font-medium"
                            >
                              Download
                            </a>
                          </div>
                        ) : (
                          // (() => {
                          //   const messageText = msg.text || msg.message || "";
                          //   const messageType = msg.messageType || "";
                          //   const emojiOnly = isEmojiOnly(messageText);
                          //   const hasMentions = msg.tags && msg.tags.length > 0;

                          //   // For emoji-only messages, use larger font size
                          //   // For messages with text + emoji, use normal size
                          //   if (emojiOnly) {
                          //     return (
                          //       <span
                          //         className="text-7xl break-words inline-block leading-tight"
                          //         style={{
                          //           fontFamily:
                          //             '"Apple Color Emoji","Segoe UI Emoji","Segoe UI Symbol","Noto Color Emoji",sans-serif',
                          //           lineHeight: "1.2",
                          //         }}
                          //       >
                          //         {highlightText(messageText, searchQuery)}
                          //       </span>
                          //     );
                          //   }

                          //   // Use MentionRenderer if message has mentions, otherwise use regular text
                          //   if (hasMentions) {
                          //     return (
                          //       <span className="text-sm break-words">
                          //         <MentionRenderer
                          //           message={msg}
                          //           darkMode={darkMode}
                          //           isSelf={isSelf}
                          //           showProfileCard={showProfileCard}
                          //           hideProfileCard={hideProfileCard}
                          //           searchQuery={searchQuery}
                          //         />
                          //       </span>
                          //     );
                          //   }

                          //   return (
                          //     <span className="text-sm break-words">
                          //       {highlightText(messageText, searchQuery)}
                          //     </span>
                          //   );
                          // })()

                          (() => {
                            const messageText = msg.text || msg.message || "";
                            const messageType = Number(msg.messageType);
                            const emojiOnly = isEmojiOnly(messageText);
                            const hasMentions = msg.tags && msg.tags.length > 0;
                            const hasGiftMarkup =
                              typeof messageText === "string" &&
                              messageText.includes("[GIFT:");

                            /* ================= POLL MESSAGE (TYPE 14) ================= */
                            if (messageType === 14) {
                              return (
                                <PollMessage
                                  message={msg}
                                  isSelf={isSelf}
                                  darkMode={darkMode}
                                  onViewVotes={(message) => {
                                    // View votes is handled internally by PollMessage component
                                    // This callback can be used for additional functionality if needed
                                  }}
                                />
                              );
                            }

                            /* ================= ANNOUNCEMENT MESSAGE (TYPE 13) ================= */
                            if (messageType === 13) {
                              return (
                                <div className="flex flex-col items-end gap-1 max-w-[75%] ml-auto">
                                  {/* Announcement Bubble */}
                                  <div
                                    className="
          bg-white dark:bg-gray-900
          rounded-2xl px-5 py-4
          shadow-sm
        "
                                  >
                                    {/* Label */}
                                    <div className="text-blue-600 text-xs font-bold tracking-widest mb-2 pb-1 border-b border-black dark:border-white">
                                      ANNOUNCEMENT
                                    </div>

                                    {/* Message */}
                                    <div className="text-sm text-gray-900 dark:text-gray-100 break-words">
                                      {highlightText(messageText, searchQuery)}
                                    </div>
                                  </div>
                                </div>
                              );
                            }

                            /* ================= EMOJI ONLY ================= */
                            if (emojiOnly) {
                              return (
                                <span
                                  className="text-7xl break-words inline-block leading-tight"
                                  style={{
                                    fontFamily:
                                      '"Apple Color Emoji","Segoe UI Emoji","Segoe UI Symbol","Noto Color Emoji",sans-serif',
                                    lineHeight: "1.2",
                                  }}
                                >
                                  {highlightText(messageText, searchQuery)}
                                </span>
                              );
                            }

                            /* ================= MENTIONS ================= */
                            if (hasMentions) {
                              return (
                                <span className="text-sm break-words">
                                  <MentionRenderer
                                    message={msg}
                                    darkMode={darkMode}
                                    isSelf={isSelf}
                                    showProfileCard={showProfileCard}
                                    hideProfileCard={hideProfileCard}
                                    searchQuery={searchQuery}
                                  />
                                </span>
                              );
                            }

                            /* ================= GIFT MARKUP ================= */
                            if (hasGiftMarkup) {
                              // Parse text + [GIFT:URL] tokens and render images for gifts
                              const giftRegex = /\[GIFT:(.+?)\]/g;
                              const segments = [];
                              let lastIndex = 0;
                              let match;

                              while ((match = giftRegex.exec(messageText)) !== null) {
                                const url = (match[1] || "").trim();

                                // Text before this gift
                                if (match.index > lastIndex) {
                                  const textPart = messageText.slice(
                                    lastIndex,
                                    match.index
                                  );
                                  if (textPart.trim()) {
                                    segments.push({
                                      type: "text",
                                      value: textPart,
                                    });
                                  }
                                }

                                // Gift image segment
                                if (url) {
                                  segments.push({
                                    type: "gift",
                                    value: url,
                                  });
                                }

                                lastIndex = match.index + match[0].length;
                              }

                              // Trailing text after last gift
                              if (lastIndex < messageText.length) {
                                const trailing = messageText.slice(lastIndex);
                                if (trailing.trim()) {
                                  segments.push({
                                    type: "text",
                                    value: trailing,
                                  });
                                }
                              }

                              return (
                                <div className="flex flex-col gap-2 text-sm break-words">
                                  {segments.map((segment, idx) =>
                                    segment.type === "gift" ? (
                                      <ImageWithLoader
                                        key={`gift-${idx}`}
                                        src={segment.value}
                                        alt="Gift"
                                        className="rounded-lg cursor-pointer"
                                        onClick={() => setModalImage(segment.value)}
                                        maxWidth="220px"
                                        maxHeight="240px"
                                      />
                                    ) : (
                                      <span key={`text-${idx}`}>
                                        {highlightText(segment.value, searchQuery)}
                                      </span>
                                    )
                                  )}
                                </div>
                              );
                            }

                            /* ================= NORMAL MESSAGE ================= */
                            return (
                              // null
                              <span className="text-sm break-words">
                                {highlightText(messageText, searchQuery)}
                              </span>
                            );
                          })()
                        )}
                      </div>
                    )}

                    {/* Timestamp - shown on hover when not editing */}
                    {!editingMessageId && isHovered && (
                      <div
                        className={`flex items-center flex-shrink-0 ${
                          isSelf ? "mr-2" : "ml-2"
                        }`}
                      >
                        <span className="text-xs sidebar-secondary-text">
                          {msg.time}
                        </span>
                        {msg.isEdited && (
                          <span className="text-xs sidebar-secondary-text italic ml-1">
                            edited
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                  {/* Reactions Display (below bubble, WhatsApp/Teams style) - Read-only if user left */}
                  {!editingMessageId &&
                    msg.reactions &&
                    Object.keys(msg.reactions).length > 0 &&
                    !isCallMessage(msg) && (
                      <div
                        className={`flex flex-wrap gap-1 mt-1 ${
                          isSelf ? "justify-end" : "justify-start"
                        }`}
                      >
                        {Object.entries(msg.reactions).map(([emoji, count]) => (
                          <div
                            key={emoji}
                            {...(!isLeft && {
                              onClick: () =>
                                handleQuickReaction(
                                  messageIdCalculated,
                                  emoji,
                                  true,
                                ),
                              onMouseEnter: (e) => {
                                setOpenReactionInfoFor(
                                  `${messageIdCalculated}:${emoji}`,
                                );
                                const rect =
                                  e.currentTarget.getBoundingClientRect();
                                setReactionInfoAnchor({
                                  left: rect.left,
                                  right: rect.right,
                                  top: rect.top,
                                  bottom: rect.bottom,
                                  isSelf,
                                });
                              },
                              onMouseLeave: () => setOpenReactionInfoFor(null),
                            })}
                            className={`bg-white/80 dark:bg-black/40 border sidebar-border px-2 py-0.5 rounded-full text-xs shadow-sm flex items-center gap-1 ${
                              isLeft
                                ? "cursor-default"
                                : "hover:bg-white/90 dark:hover:bg-black/60 transition-colors cursor-pointer"
                            }`}
                            style={{
                              fontFamily:
                                '"Apple Color Emoji","Segoe UI Emoji","Segoe UI Symbol",sans-serif',
                            }}
                            title={
                              isLeft
                                ? `${emoji} ${count}`
                                : `Click to remove ${emoji} reaction`
                            }
                          >
                            {emoji}{" "}
                            <span className="font-semibold">{count}</span>
                          </div>
                        ))}
                        {openReactionInfoFor &&
                          openReactionInfoFor.startsWith(
                            (msg._id || msg.id || msg.messageId) + ":",
                          ) &&
                          reactionInfoAnchor &&
                          (() => {
                            const targetEmoji =
                              openReactionInfoFor.split(":")[1];
                            const detail = Array.isArray(msg.reactionsDetail)
                              ? msg.reactionsDetail.filter(
                                  (r) => r.emoji === targetEmoji,
                                )
                              : [];
                            if (detail.length === 0) return null;
                            const panelWidth = 260;
                            // Decide whether to show above based on available space below
                            const spaceBelow =
                              window.innerHeight - reactionInfoAnchor.bottom;
                            const showAbove = spaceBelow < 160; // threshold for comfortable space
                            let left = Math.min(
                              Math.max(
                                reactionInfoAnchor.isSelf
                                  ? reactionInfoAnchor.right - panelWidth
                                  : reactionInfoAnchor.left,
                                8,
                              ),
                              window.innerWidth - panelWidth - 8,
                            );
                            // Anchor to the chip with a small gap and use translateY to flip above
                            let top = showAbove
                              ? Math.max(reactionInfoAnchor.top - 8, 8)
                              : reactionInfoAnchor.bottom + 8;
                            return (
                              <div
                                className="fixed z-50 rounded-xl shadow-xl border sidebar-border sidebar-bg p-2"
                                style={{
                                  left,
                                  top,
                                  width: panelWidth,
                                  transform: showAbove
                                    ? "translateY(-100%)"
                                    : "none",
                                }}
                                onMouseEnter={() =>
                                  setOpenReactionInfoFor(openReactionInfoFor)
                                }
                                onMouseLeave={() =>
                                  setOpenReactionInfoFor(null)
                                }
                              >
                                <div className="flex items-center gap-2 px-2 py-1 border-b sidebar-border">
                                  <span className="text-xs sidebar-secondary-text mr-1">
                                    All
                                  </span>
                                  <span className="text-xs">{targetEmoji}</span>
                                  <span className="text-xs ml-auto sidebar-secondary-text">
                                    {detail.length}
                                  </span>
                                </div>
                                <div className="max-h-56 overflow-auto py-1">
                                  {detail.map((r) => (
                                    <div
                                      key={(r.userId || "") + r.emoji}
                                      className="flex items-center gap-3 px-2 py-1 hover:bg-sidebar-hover rounded-lg"
                                    >
                                      <div className="w-7 h-7 rounded-full bg-gradient-to-br from-blue-500 to-blue-600 text-white flex items-center justify-center text-xs">
                                        {r.userName?.[0]?.toUpperCase() || "U"}
                                      </div>
                                      <div className="flex-1">
                                        <div className="text-sm sidebar-text truncate">
                                          {r.userName || "User"}
                                        </div>
                                      </div>
                                      <div
                                        className="text-base"
                                        style={{
                                          fontFamily:
                                            '"Apple Color Emoji","Segoe UI Emoji","Segoe UI Symbol",sans-serif',
                                        }}
                                      >
                                        {r.emoji}
                                      </div>
                                    </div>
                                  ))}
                                </div>
                              </div>
                            );
                          })()}
                      </div>
                    )}
                </div>

                {/* Thread Indicator - Show below message if thread exists */}
                {msg.threadMeta &&
                  msg.threadMeta.replyCount > 0 &&
                  isGroupChat &&
                  onReplyInThread && (
                    <div
                      className={`flex items-center gap-2.5 mt-2 cursor-pointer group ${
                        isSelf ? "justify-end" : "justify-start"
                      }`}
                      onClick={() => {
                        if (onReplyInThread) {
                          onReplyInThread(messageIdCalculated);
                        }
                      }}
                      title="Click to view thread"
                    >
                      {/* Avatars - Show max 2 (currently showing lastReplyBy) */}
                      <div className="flex items-center -space-x-2">
                        {(() => {
                          const lastReplyBy = msg.threadMeta?.lastReplyBy;
                          const avatars = [];

                          // Add lastReplyBy avatar if available
                          if (lastReplyBy) {
                            const profileImage =
                              lastReplyBy.userInfo?.profileImage ||
                              lastReplyBy.profileImage;
                            const firstName =
                              lastReplyBy.userInfo?.firstName ||
                              lastReplyBy.firstName ||
                              "";
                            const lastName =
                              lastReplyBy.userInfo?.lastName ||
                              lastReplyBy.lastName ||
                              "";
                            const initials =
                              (
                                (firstName?.[0] || "") + (lastName?.[0] || "")
                              ).toUpperCase() || "U";

                            avatars.push({
                              image: profileImage,
                              initials: initials,
                            });
                          }

                          // Show max 2 avatars (currently only showing lastReplyBy)
                          return avatars.slice(0, 2).map((avatar, idx) => (
                            <div
                              key={idx}
                              className="w-5 h-5 rounded-full border-2 border-white dark:border-gray-700 bg-gradient-to-br from-blue-400 to-blue-500 flex items-center justify-center text-white text-[10px] font-semibold overflow-hidden flex-shrink-0 shadow-sm"
                              style={{
                                zIndex: 2 - idx,
                              }}
                            >
                              {avatar.image ? (
                                <>
                                  <img
                                    src={avatar.image}
                                    alt=""
                                    className="w-full h-full object-cover"
                                    onError={(e) => {
                                      // Fallback to initials if image fails
                                      e.target.style.display = "none";
                                      const fallback =
                                        e.target.parentElement.querySelector(
                                          ".avatar-fallback",
                                        );
                                      if (fallback) {
                                        fallback.style.display = "flex";
                                      }
                                    }}
                                  />
                                  <span
                                    className="avatar-fallback w-full h-full flex items-center justify-center"
                                    style={{
                                      display: "none",
                                    }}
                                  >
                                    {avatar.initials}
                                  </span>
                                </>
                              ) : (
                                <span className="w-full h-full flex items-center justify-center">
                                  {avatar.initials}
                                </span>
                              )}
                            </div>
                          ));
                        })()}
                      </div>

                      {/* Thread Info Text */}
                      <div className="flex items-center gap-2 text-sm">
                        <span className="font-medium text-blue-600 dark:text-blue-400 group-hover:underline">
                          {msg.threadMeta.replyCount}{" "}
                          {msg.threadMeta.replyCount === 1
                            ? "reply"
                            : "replies"}
                        </span>
                        {msg.threadMeta.lastReplyAt && (
                          <span className="text-xs sidebar-secondary-text">
                            {formatThreadTimestamp(msg.threadMeta.lastReplyAt)}
                          </span>
                        )}
                      </div>
                    </div>
                  )}
              </div>
            </div>
          );
        })}

        {/* Typing Indicator */}
        {typingUser && (
          <div className="flex items-center gap-2 px-4 py-2 text-sm sidebar-secondary-text">
            <div className="flex space-x-1">
              <div className="w-2 h-2 bg-blue-500 rounded-full animate-bounce"></div>
              <div
                className="w-2 h-2 bg-blue-500 rounded-full animate-bounce"
                style={{ animationDelay: "0.1s" }}
              ></div>
              <div
                className="w-2 h-2 bg-blue-500 rounded-full animate-bounce"
                style={{ animationDelay: "0.2s" }}
              ></div>
            </div>
            <span>{typingUser.name || "Someone"} is typing...</span>
          </div>
        )}

        <div ref={bottomRef} />
      </div>

      {/* Image Modal */}
      {modalImage && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70"
          onClick={() => setModalImage(null)}
        >
          <img
            src={modalImage}
            alt="Full view"
            className="max-h-[90vh] max-w-[90vw] rounded-lg shadow-2xl border-4 border-white"
            onClick={(e) => e.stopPropagation()}
          />
          <button
            className="absolute top-6 right-8 text-white bg-black/60 hover:bg-black/80 rounded-full p-2"
            onClick={() => setModalImage(null)}
            title="Close"
          >
            <X className="h-6 w-6" />
          </button>
        </div>
      )}

      {/* Context Menu */}
      {showContextMenu &&
        (() => {
          // Find the message for which context menu is shown
          const contextMessage = messages.find(
            (m) =>
              m._id === showContextMenu ||
              m.id === showContextMenu ||
              m.messageId === showContextMenu,
          );
          const currentUserId = currentUser?._id || currentUser?.id;
          const isOwnMessage =
            currentUserId &&
            contextMessage &&
            (contextMessage.senderId === currentUserId ||
              contextMessage.sender === currentUserId);

          // Check if message is deleted
          // CRITICAL: Only mark as deleted if isDeleted is explicitly true
          // deletedBy alone should NOT mark a message as deleted - it's only metadata
          const isDeleted =
            contextMessage?.isDeleted === true ||
            contextMessage?.isDeleted === "true"
              ? true
              : false;

          // Filter options:
          // - Show "Edit message" only for own messages that are not deleted
          // - Show "Delete message" only for own messages that are not deleted
          const filteredOptions = contextMenuOptions.filter((option) => {
            if (option.action === "edit-message") {
              return isOwnMessage && !isDeleted;
            }
            if (option.action === "delete-message") {
              return isOwnMessage && !isDeleted;
            }
            return true; // Show other options (forward, copy-text)
          });

          return (
            <div
              ref={contextMenuRef}
              className="fixed z-50 sidebar-bg sidebar-border border rounded-lg shadow-lg py-1 min-w-48"
              style={{
                left: contextMenuPosition.x,
                top: contextMenuPosition.y,
              }}
            >
              {filteredOptions.map((option) => {
                const Icon = option.icon;
                return (
                  <button
                    key={option.action}
                    onClick={() => {
                      if (option.action === "edit-message") {
                        // Handle inline editing directly
                        handleEditAction(showContextMenu);
                      } else if (option.action === "delete-message") {
                        // Handle delete message directly
                        if (onDeleteMessage) {
                          const message = messages.find(
                            (m) =>
                              m._id === showContextMenu ||
                              m.id === showContextMenu ||
                              m.messageId === showContextMenu,
                          );
                          if (message) {
                            setDeletingMessageId(showContextMenu);
                            onDeleteMessage(showContextMenu, "true")
                              .then(() => {
                                setDeletingMessageId(null);
                              })
                              .catch((error) => {
                                console.error(
                                  "Failed to delete message:",
                                  error,
                                );
                                setDeletingMessageId(null);
                              });
                          }
                        }
                        setShowContextMenu(null);
                      } else {
                        // Handle other actions via prop handler
                        handleContextMenuAction(option.action, showContextMenu);
                      }
                    }}
                    className="w-full flex items-center gap-3 px-4 py-2 text-left hover:bg-sidebar-hover transition-colors sidebar-text"
                  >
                    <Icon className="h-4 w-4 sidebar-secondary-text" />
                    <span className="text-sm">{option.label}</span>
                  </button>
                );
              })}
            </div>
          );
        })()}

      {/* Reaction Picker */}
      {showReactionPicker &&
        (() => {
          // Find the message to determine if it's self
          const msg = messages.find((m) => m.id === showReactionPicker);
          const isSelf =
            msg &&
            (msg.senderId === currentUser._id ||
              msg.sender === currentUser._id);
          // Calculate style: open to left for self, right for others
          const pickerStyle = isSelf
            ? {
                left: reactionPickerPosition.x - 350, // width of picker
                top: reactionPickerPosition.y,
              }
            : {
                left: reactionPickerPosition.x,
                top: reactionPickerPosition.y,
              };
          return (
            <div
              ref={reactionPickerRef}
              className="fixed z-50 rounded-lg shadow-lg border overflow-hidden bg-white dark:bg-[#1f2937] border-gray-200 dark:border-[#374151]"
              style={pickerStyle}
            >
              <EmojiPicker
                onEmojiClick={({ emoji }) => {
                  handleQuickReaction(showReactionPicker, emoji);
                  setShowReactionPicker(null);
                }}
                theme={darkMode ? "dark" : "light"}
                width={350}
                height={400}
              />
            </div>
          );
        })()}

      {/* User Profile Card */}
      {profileCard.visible && (
        <UserProfileCard
          userId={profileCard.userId}
          userName={profileCard.userName}
          position={profileCard.position}
          onClose={hideProfileCard}
        />
      )}
    </>
  );
}
