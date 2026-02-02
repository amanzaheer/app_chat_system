import React, { useRef, useEffect, useState } from "react";
import {
  Reply,
  Forward,
  Copy,
  MoreHorizontal,
  Smile,
  X,
  PenTool,
  Trash2,
  Check,
  Loader2,
} from "lucide-react";
import {
  Drawer,
  DrawerContent,
  DrawerHeader,
  DrawerTitle,
  DrawerClose,
} from "../ui/drawer";
import ImageWithLoader from "./ImageWithLoader";
import ChatInput from "./ChatInput";
import MentionRenderer from "./MentionRenderer";
import MentionInput from "./MentionInput";
import EmojiPicker from "emoji-picker-react";
import { useProfileCard } from "./useProfileCard";
import UserProfileCard from "./UserProfileCard";
import socketService from "../../services/socketService";
import { Skeleton } from "../ui/skeleton";
import { toast } from "react-toastify";
import { createPortal } from "react-dom";

// Quick reaction emojis (same as ChatMessages)
const quickReactions = ["👍", "❤️", "😂", "😮", "😢", "😡"];

// Context menu options (same as ChatMessages)
const contextMenuOptions = [
  { icon: Forward, label: "Forward", action: "forward" },
  { icon: Copy, label: "Copy text", action: "copy-text" },
  { icon: PenTool, label: "Edit message", action: "edit-message" },
  { icon: Trash2, label: "Delete message", action: "delete-message" },
];

// Helper: Check if message contains only emojis (no regular text)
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

// Helper: Check if message is a call system message
const isCallMessage = (msg) => {
  const messageType =
    typeof msg?.messageType === "string"
      ? parseInt(msg.messageType, 10)
      : msg?.messageType;
  return messageType === 11 || messageType === 12;
};

// Helper: Transform backend message to UI format
const transformMessage = (backendMsg, currentUser = null) => {
  const senderId =
    backendMsg.senderId?._id || backendMsg.senderId || backendMsg.sender?._id;
  const senderName =
    (backendMsg.senderId?.userInfo &&
      (
        (backendMsg.senderId.userInfo.firstName || "") +
        " " +
        (backendMsg.senderId.userInfo.lastName || "")
      ).trim()) ||
    (backendMsg.senderId &&
      (
        (backendMsg.senderId.firstName || "") +
        " " +
        (backendMsg.senderId.lastName || "")
      ).trim()) ||
    backendMsg.sender?.name ||
    backendMsg.sender?.username ||
    backendMsg.sender?.email ||
    "User";

  // Infer file URL from message if it's a file message (same as socketMiddleware)
  const inferUrl =
    backendMsg.messageType === 2 &&
    typeof backendMsg.message === "string" &&
    backendMsg.message.startsWith("http");
  const inferredUrl = inferUrl ? backendMsg.message : undefined;
  const isImageUrl = /\.(png|jpg|jpeg|gif|webp)$/i.test(
    (inferredUrl || "").toLowerCase()
  );

  // Extract file data (same logic as socketMiddleware)
  let fileUrl = backendMsg.fileUrl || inferredUrl;
  let imageUrl = backendMsg.imageUrl || (isImageUrl ? inferredUrl : undefined);
  let fileCategory = backendMsg.fileCategory;
  let fileType = backendMsg.fileType;

  // If this is a file message and we have fileData, extract metadata from it (same as socketMiddleware)
  if (backendMsg.messageType === 2 && backendMsg.fileData) {
    const fileData = backendMsg.fileData;
    if (fileData.fileUrl) {
      fileUrl = fileData.fileUrl;
      // If it's an image, also set imageUrl
      if (
        fileData.fileCategory === "image" ||
        fileData.fileType?.startsWith("image/")
      ) {
        imageUrl = fileData.fileUrl;
      }
    }
    // Extract file metadata from fileData
    if (fileData.fileCategory) fileCategory = fileData.fileCategory;
    if (fileData.fileType) fileType = fileData.fileType;
  }

  // Infer fileCategory from fileType if missing (same as socketMiddleware)
  if (!fileCategory && fileType) {
    // Dynamically import fileService to get fileCategory
    // This matches the pattern used in ChatWindow
    if (fileType.startsWith("image/")) {
      fileCategory = "image";
      // Ensure imageUrl is set for images
      if (!imageUrl && fileUrl) {
        imageUrl = fileUrl;
      }
    } else if (fileType.startsWith("video/")) {
      fileCategory = "video";
    } else if (fileType.startsWith("audio/")) {
      fileCategory = "audio";
    } else {
      fileCategory = "document";
    }
  }

  // Fallback: infer from URL extension if fileType is missing
  if (!fileCategory && fileUrl) {
    const urlLower = fileUrl.toLowerCase();
    if (/\.(png|jpg|jpeg|gif|webp|svg|bmp)$/i.test(urlLower)) {
      fileCategory = "image";
      if (!imageUrl) imageUrl = fileUrl;
      if (!fileType) fileType = "image/*";
    } else if (/\.(mp4|avi|mov|webm|mkv)$/i.test(urlLower)) {
      fileCategory = "video";
    } else if (/\.(mp3|wav|ogg|m4a)$/i.test(urlLower)) {
      fileCategory = "audio";
    }
  }

  // Transform reactionsDetail if it exists (array of { userId, userName, emoji })
  let reactionsDetail = [];
  if (backendMsg.reactionsDetail && Array.isArray(backendMsg.reactionsDetail)) {
    reactionsDetail = backendMsg.reactionsDetail
      .filter(Boolean) // Filter out null/undefined
      .map((r) => {
        // Handle case where r might be a raw backend object with {userId, emoji, createdAt, _id}
        // or already transformed with {userId, userName, emoji}

        // CRITICAL: Always ensure userId is a string, even for "already transformed" reactions
        // This prevents React errors when rendering objects as children
        let userIdStr = "";
        if (r.userId) {
          if (typeof r.userId === "string") {
            userIdStr = r.userId;
          } else if (typeof r.userId === "object") {
            // Extract from nested object structure
            userIdStr =
              r.userId._id ||
              r.userId.id ||
              r.userId.userId ||
              (r.userId ? String(r.userId) : "");
          } else {
            userIdStr = String(r.userId || "");
          }
        }

        // If already transformed (has userName as string), ensure userId is also a string
        if (r.userName && typeof r.userName === "string") {
          return {
            userId: userIdStr || String(r.userId || ""),
            userName: r.userName,
            emoji: r.emoji ? String(r.emoji) : "",
          };
        }

        // Raw backend object - needs transformation
        // Extract user info - handle different backend data structures
        const user = r.userId || r.user || {};
        const info = user.userInfo || r.userId?.userInfo || {};

        // Get current user from props to compare
        const currentUserIdValue = currentUser?._id || currentUser?.id;
        const isCurrentUser =
          (user._id || user.id || info.userId) === currentUserIdValue;

        let userName;
        if (isCurrentUser && currentUser) {
          // For current user, use the current user's name from props
          userName =
            (currentUser?.userInfo?.firstName &&
              currentUser?.userInfo?.lastName &&
              `${currentUser.userInfo.firstName} ${currentUser.userInfo.lastName}`.trim()) ||
            currentUser?.firstName ||
            currentUser?.username ||
            currentUser?.email ||
            "You";
        } else {
          // For other users, extract from reaction data (same logic as socketMiddleware)
          userName =
            (info.firstName && info.lastName
              ? `${info.firstName} ${info.lastName}`.trim()
              : info.firstName || info.lastName) ||
            user.username ||
            user.name ||
            r.userName ||
            user.email ||
            "User";
        }

        // Reuse userIdStr if we already extracted it, otherwise extract from user object
        if (!userIdStr) {
          userIdStr =
            typeof user._id === "string"
              ? user._id
              : typeof user.id === "string"
              ? user.id
              : user._id || user.id || info.userId || r.userId
              ? String(user._id || user.id || info.userId || r.userId)
              : "";
        }

        // Ensure emoji is a string
        const emojiStr = r.emoji ? String(r.emoji) : "";

        return {
          userId: userIdStr,
          userName: String(userName || "User"),
          emoji: emojiStr,
        };
      })
      .filter((r) => r.userId && r.emoji && r.userName); // Filter out invalid entries
  }

  // Transform replyTo if it exists (nested message object)
  let replyToMessage = null;
  if (backendMsg.replyTo && typeof backendMsg.replyTo === "object") {
    const replySenderId =
      backendMsg.replyTo.senderId?._id ||
      backendMsg.replyTo.senderId ||
      backendMsg.replyTo.sender?._id;
    const replySenderName =
      (backendMsg.replyTo.senderId?.userInfo &&
        (
          (backendMsg.replyTo.senderId.userInfo.firstName || "") +
          " " +
          (backendMsg.replyTo.senderId.userInfo.lastName || "")
        ).trim()) ||
      backendMsg.replyTo.sender?.name ||
      backendMsg.replyTo.sender?.username ||
      "User";
    replyToMessage = {
      _id: backendMsg.replyTo._id,
      text: backendMsg.replyTo.message || backendMsg.replyTo.text || "",
      message: backendMsg.replyTo.message || backendMsg.replyTo.text || "",
      messageType: backendMsg.replyTo.messageType || 1,
      sender: replySenderName,
      senderId: replySenderId,
      time: backendMsg.replyTo.createdAt
        ? new Date(backendMsg.replyTo.createdAt).toLocaleTimeString([], {
            hour: "2-digit",
            minute: "2-digit",
          })
        : "",
      imageUrl: backendMsg.replyTo.imageUrl,
      fileUrl: backendMsg.replyTo.fileUrl,
    };
  }

  return {
    _id: backendMsg._id,
    id: backendMsg._id,
    messageId: backendMsg._id,
    text: backendMsg.message || backendMsg.text || "",
    message: backendMsg.message || backendMsg.text || "",
    sender: senderId,
    senderId: senderId,
    senderName: senderName,
    chatHeadId: backendMsg.chatHeadId,
    messageType: backendMsg.messageType || 1,
    replyTo: backendMsg.replyTo?._id || backendMsg.replyTo,
    replyToMessage: replyToMessage,
    threadRootId: backendMsg.threadRootId,
    tags: backendMsg.tags || [],
    isEdited: backendMsg.isEdited || false,
    isDeleted:
      backendMsg.isDeleted === true || backendMsg.isDeleted === "true"
        ? true
        : false,
    timestamp: backendMsg.createdAt || new Date().toISOString(),
    time: backendMsg.createdAt
      ? new Date(backendMsg.createdAt).toLocaleTimeString([], {
          hour: "2-digit",
          minute: "2-digit",
        })
      : "now",
    // CRITICAL: reactions may come as array or object - convert array to count object
    // Backend might send: [{userId, emoji, createdAt, _id}, ...] or {"👍": 2, "❤️": 1}
    reactions: Array.isArray(backendMsg.reactions)
      ? backendMsg.reactions.reduce((acc, r) => {
          if (r && r.emoji) {
            const emoji = String(r.emoji);
            acc[emoji] = (acc[emoji] || 0) + 1;
          }
          return acc;
        }, {})
      : backendMsg.reactions || {},
    reactionsDetail: reactionsDetail,
    fileUrl: fileUrl,
    imageUrl: imageUrl,
    // Extract file metadata from fileData if available (same as socketMiddleware)
    // Otherwise use direct properties from backendMsg
    fileCategory: fileCategory,
    fileType: fileType || (isImageUrl ? "image/*" : undefined),
    fileName:
      (backendMsg.messageType === 2 && backendMsg.fileData
        ? backendMsg.fileData.fileName
        : null) || backendMsg.fileName,
    fileSize:
      (backendMsg.messageType === 2 && backendMsg.fileData
        ? backendMsg.fileData.fileSize
        : null) || backendMsg.fileSize,
    fileIcon:
      (backendMsg.messageType === 2 && backendMsg.fileData
        ? backendMsg.fileData.fileIcon
        : null) || backendMsg.fileIcon,
    createdAt: backendMsg.createdAt || new Date().toISOString(),
    updatedAt: backendMsg.updatedAt || new Date().toISOString(),
  };
};

export default function ThreadDrawer({
  open,
  onOpenChange,
  parentMessage,
  darkMode = false,
  currentUser,
  users = [],
  isGroupChat = false,
  currentUserId = null,
  channelName = "channel",
  chatHeadId = null,
  handleQuickReaction = null,
  handleReply = null,
  handleContextMenuAction = null,
  onEditMessage = null,
  onDeleteMessage = null,
  onShowDiscardModal = null,
}) {
  const [threadMessages, setThreadMessages] = useState([]);
  const [isLoadingMessages, setIsLoadingMessages] = useState(false);
  const [threadInput, setThreadInput] = useState("");
  const [threadMentions, setThreadMentions] = useState([]);
  const [pendingImage, setPendingImage] = useState(null);
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [showAttachmentMenu, setShowAttachmentMenu] = useState(false);
  const [hoveredMessageId, setHoveredMessageId] = useState(null);
  const [showReactionPicker, setShowReactionPicker] = useState(null);
  const [reactionPickerPosition, setReactionPickerPosition] = useState({
    x: 0,
    y: 0,
  });
  const [showContextMenu, setShowContextMenu] = useState(null);
  const [contextMenuPosition, setContextMenuPosition] = useState({
    x: 0,
    y: 0,
  });
  const [openReactionInfoFor, setOpenReactionInfoFor] = useState(null);
  const [reactionInfoAnchor, setReactionInfoAnchor] = useState(null);
  const [modalImage, setModalImage] = useState(null);
  const [threadRootId, setThreadRootId] = useState(null);

  // Inline editing state
  const [editingMessageId, setEditingMessageId] = useState(null);
  const [editText, setEditText] = useState("");
  const [editMentions, setEditMentions] = useState([]);
  const [originalEditText, setOriginalEditText] = useState("");
  const [isSavingEdit, setIsSavingEdit] = useState(false);
  const editInputRef = useRef(null);
  const editContainerRef = useRef(null);

  // Delete message state
  const [deletingMessageId, setDeletingMessageId] = useState(null);
  const [undoingMessageId, setUndoingMessageId] = useState(null);

  const threadInputRef = useRef(null);
  const emojiRef = useRef(null);
  const attachmentRef = useRef(null);
  const fileInputRef = useRef(null);
  const messagesEndRef = useRef(null);
  const reactionPickerRef = useRef(null);
  const contextMenuRef = useRef(null);
  const lastHoveredMessageIdRef = useRef(null);
  const messagesContainerRef = useRef(null);

  // Profile card hook
  const { profileCard, showProfileCard, hideProfileCard } = useProfileCard();

  // Keep hover bar visible while emoji picker or context menu is open
  const setHoveredMessageIdSafe = (id) => {
    // When emoji picker or context menu is open, ignore attempts to clear hover
    if (
      (showReactionPicker || showContextMenu) &&
      (id === null || id === undefined)
    )
      return;
    setHoveredMessageId(id);
    if (id) lastHoveredMessageIdRef.current = id;
  };

  // Load thread messages when drawer opens
  useEffect(() => {
    if (!open || !parentMessage) {
      setThreadMessages([]);
      setThreadRootId(null);
      return;
    }

    // Get threadRootId from parent message (or use parent message _id if no threadRootId)
    const rootId =
      parentMessage.threadRootId ||
      parentMessage._id ||
      parentMessage.id ||
      parentMessage.messageId;

    if (!rootId) {
      console.error("❌ No threadRootId found in parent message");
      return;
    }

    setThreadRootId(rootId);
    loadThreadMessages(rootId);
  }, [open, parentMessage]);

  // Listen for real-time thread replies (from other users)
  useEffect(() => {
    if (!open || !threadRootId) return;

    const handleThreadReply = (data) => {
      if (data && data.threadRootId === threadRootId && data.reply) {
        const transformedReply = transformMessage(data.reply, currentUser);
        // Only add if message doesn't already exist (prevent duplicates)
        setThreadMessages((prev) => {
          const exists = prev.some(
            (msg) =>
              msg._id === transformedReply._id ||
              msg.id === transformedReply._id ||
              msg.messageId === transformedReply._id
          );
          if (exists) return prev;
          return [...prev, transformedReply];
        });
      }
    };

    if (socketService.socket) {
      socketService.socket.on("on_thread_reply", handleThreadReply);
    }

    return () => {
      if (socketService.socket) {
        socketService.socket.off("on_thread_reply", handleThreadReply);
      }
    };
  }, [open, threadRootId]);

  // Listen for reaction updates and refresh thread messages
  useEffect(() => {
    if (!open || !threadRootId) return;

    const handleReactionUpdate = async (data) => {
      if (data && data.status && data.data) {
        const updatedMessage = data.data;
        const messageId =
          updatedMessage._id || updatedMessage.id || updatedMessage.messageId;

        // Check if this message is in the current thread by checking threadRootId
        const messageThreadRootId =
          updatedMessage.threadRootId || updatedMessage.replyTo;

        if (messageThreadRootId === threadRootId) {
          // Refresh thread messages to get updated reactions
          await loadThreadMessages(threadRootId);
        }
      }
    };

    if (socketService.socket) {
      socketService.socket.on("on_reaction", handleReactionUpdate);
    }

    return () => {
      if (socketService.socket) {
        socketService.socket.off("on_reaction", handleReactionUpdate);
      }
    };
  }, [open, threadRootId]);

  // Helper function to ensure reactionsDetail is always properly transformed
  const ensureReactionsDetailTransformed = (msg, currentUser) => {
    if (!msg || !msg.reactionsDetail || !Array.isArray(msg.reactionsDetail)) {
      return msg;
    }

    // Re-transform reactionsDetail to ensure all objects are properly formatted
    const transformedReactionsDetail = msg.reactionsDetail
      .filter(Boolean)
      .map((r) => {
        // CRITICAL: Always ensure userId is a string, even for "already transformed" reactions
        // This prevents React errors when rendering objects as children
        let userIdStr = "";
        if (r.userId) {
          if (typeof r.userId === "string") {
            userIdStr = r.userId;
          } else if (typeof r.userId === "object") {
            // Extract from nested object structure
            userIdStr =
              r.userId._id ||
              r.userId.id ||
              r.userId.userId ||
              (r.userId ? String(r.userId) : "");
          } else {
            userIdStr = String(r.userId || "");
          }
        }

        // If already properly transformed (has userName and emoji as strings), ensure userId is also a string
        if (
          r.userName &&
          typeof r.userName === "string" &&
          r.emoji &&
          typeof r.emoji === "string"
        ) {
          // Return with guaranteed string userId
          return {
            userId: userIdStr || String(r.userId || ""),
            userName: r.userName,
            emoji: r.emoji,
          };
        }

        // Need to transform - handle all possible structures
        // Case 1: r.userId is an object with userInfo nested
        let user = null;
        let info = {};

        if (r.userId && typeof r.userId === "object") {
          user = r.userId;
          info = user.userInfo || {};
        } else if (r.user && typeof r.user === "object") {
          user = r.user;
          info = user.userInfo || {};
        } else {
          // userId might be a string, but we still need to extract info
          user = { _id: r.userId, id: r.userId };
          info = {};
        }

        // Get current user ID
        const currentUserIdValue = currentUser?._id || currentUser?.id;
        const isCurrentUser =
          (user._id || user.id || info.userId) === currentUserIdValue;

        // Extract userName
        let userName;
        if (isCurrentUser && currentUser) {
          userName =
            (currentUser?.userInfo?.firstName &&
              currentUser?.userInfo?.lastName &&
              `${currentUser.userInfo.firstName} ${currentUser.userInfo.lastName}`.trim()) ||
            currentUser?.firstName ||
            currentUser?.username ||
            currentUser?.email ||
            "You";
        } else {
          userName =
            (info.firstName && info.lastName
              ? `${info.firstName} ${info.lastName}`.trim()
              : info.firstName || info.lastName) ||
            user.username ||
            user.name ||
            r.userName ||
            user.email ||
            "User";
        }

        // Reuse userIdStr if we already extracted it, otherwise extract from user object
        if (!userIdStr) {
          userIdStr =
            typeof user._id === "string"
              ? user._id
              : typeof user.id === "string"
              ? user.id
              : user._id || user.id || info.userId || r.userId
              ? String(user._id || user.id || info.userId || r.userId)
              : "";
        }

        // Ensure emoji is a string
        const emojiStr = r.emoji ? String(r.emoji) : "";

        // Only return if all fields are valid
        if (!userIdStr || !emojiStr || !userName) {
          return null;
        }

        return {
          userId: userIdStr,
          userName: String(userName),
          emoji: emojiStr,
        };
      })
      .filter((r) => r !== null && r.userId && r.emoji && r.userName);

    return {
      ...msg,
      reactionsDetail: transformedReactionsDetail,
    };
  };

  // Load thread messages from backend
  const loadThreadMessages = async (rootId) => {
    if (!rootId) return;

    setIsLoadingMessages(true);
    try {
      const response = await socketService.getThreadMessages({
        threadRootId: rootId,
      });

      if (response && response.status && response.data) {
        // Transform messages and ensure reactionsDetail is always properly formatted
        const transformedMessages = response.data
          .map((msg) => transformMessage(msg, currentUser))
          .map((msg) => ensureReactionsDetailTransformed(msg, currentUser));
        setThreadMessages(transformedMessages);
      } else {
        console.error("❌ Failed to load thread messages:", response);
        setThreadMessages([]);
      }
    } catch (error) {
      console.error("❌ Error loading thread messages:", error);
      setThreadMessages([]);
    } finally {
      setIsLoadingMessages(false);
    }
  };

  // Periodic check to update undo button visibility when time expires
  // This ensures undo buttons disappear after 1 minute
  const [undoCheckTrigger, setUndoCheckTrigger] = useState(0);
  useEffect(() => {
    const interval = setInterval(() => {
      // Check if any deleted messages have expired their undo window
      const hasExpiredUndo = threadMessages.some((msg) => {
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
  }, [threadMessages]);

  // Auto-scroll to bottom when new messages are added
  useEffect(() => {
    if (open && messagesEndRef.current && !isLoadingMessages) {
      setTimeout(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
      }, 100);
    }
  }, [threadMessages, open, isLoadingMessages]);

  // Close reaction picker on outside click
  useEffect(() => {
    if (!showReactionPicker) return;
    const handleOutside = (event) => {
      if (
        reactionPickerRef.current &&
        !reactionPickerRef.current.contains(event.target)
      ) {
        setShowReactionPicker(null);
        // Clear hover if not hovering over the message
        if (hoveredMessageId !== lastHoveredMessageIdRef.current) {
          setHoveredMessageId(null);
        }
      }
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, [showReactionPicker, hoveredMessageId]);

  // Close context menu on outside click
  useEffect(() => {
    if (!showContextMenu) return;
    const handleOutside = (event) => {
      // Don't close if clicking on the context menu button or the menu itself
      if (
        contextMenuRef.current &&
        contextMenuRef.current.contains(event.target)
      ) {
        return;
      }
      // Check if click is on a button that opens context menu
      const isContextMenuButton = event.target.closest(
        '[aria-label="context-menu-toggle"]'
      );
      if (isContextMenuButton) {
        return; // Don't close if clicking the button that opens it
      }
      setShowContextMenu(null);
      // Clear hover if not hovering over the message
      if (hoveredMessageId !== lastHoveredMessageIdRef.current) {
        setHoveredMessageId(null);
      }
    };
    // Use a small delay to prevent immediate closure
    const timeoutId = setTimeout(() => {
      document.addEventListener("mousedown", handleOutside);
    }, 100);
    return () => {
      clearTimeout(timeoutId);
      document.removeEventListener("mousedown", handleOutside);
    };
  }, [showContextMenu, hoveredMessageId]);

  // Format file size for display
  const formatFileSize = (bytes) => {
    if (bytes === 0) return "0 Bytes";
    const k = 1024;
    const sizes = ["Bytes", "KB", "MB", "GB"];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + " " + sizes[i];
  };

  const handleThreadQuickReaction = async (
    messageId,
    emoji,
    isRemove = false
  ) => {
    // Prevent reactions on call meta messages
    try {
      const msg = threadMessages.find(
        (m) =>
          m._id === messageId || m.id === messageId || m.messageId === messageId
      );
      const mt =
        typeof msg?.messageType === "string"
          ? parseInt(msg.messageType, 10)
          : msg?.messageType;
      if (mt === 11 || mt === 12) {
        return; // do not allow reactions
      }
    } catch {}

    // Check if user already reacted with this emoji (for toggle logic)
    const msg = threadMessages.find(
      (m) =>
        m._id === messageId || m.id === messageId || m.messageId === messageId
    );

    let shouldRemove = isRemove;

    // If not explicitly removing, check if user already reacted with this emoji
    if (
      !isRemove &&
      msg &&
      msg.reactionsDetail &&
      Array.isArray(msg.reactionsDetail)
    ) {
      const currentUserIdValue = currentUser?._id || currentUser?.id;
      const hasUserReacted = msg.reactionsDetail.some(
        (r) =>
          (r.userId === currentUserIdValue ||
            r.userId?._id === currentUserIdValue ||
            r.userId?.id === currentUserIdValue) &&
          r.emoji === emoji
      );

      // If user already reacted with this emoji, toggle it off (remove)
      if (hasUserReacted) {
        shouldRemove = true;
      }
    }

    if (handleQuickReaction) {
      await handleQuickReaction(messageId, emoji, shouldRemove);
    }

    // Optimistic update - backend will send correct data via socket events
    // This provides immediate UI feedback while backend processes the reaction
    setThreadMessages((prev) =>
      prev.map((msg) => {
        if (
          msg._id === messageId ||
          msg.id === messageId ||
          msg.messageId === messageId
        ) {
          const currentReactions = msg.reactions || {};
          const currentReactionsDetail = msg.reactionsDetail || [];
          const currentUserIdValue = currentUser?._id || currentUser?.id;

          if (shouldRemove) {
            // Remove reaction
            const newReactions = { ...currentReactions };
            if (newReactions[emoji]) {
              newReactions[emoji] = Math.max(0, newReactions[emoji] - 1);
              if (newReactions[emoji] === 0) {
                delete newReactions[emoji];
              }

            }

            // Remove from reactionsDetail - normalize userId to string for comparison
            const newReactionsDetail = currentReactionsDetail
              .filter((r) => {
                // Normalize userId to string for comparison
                const rUserIdStr =
                  typeof r.userId === "string"
                    ? r.userId
                    : r.userId?._id || r.userId?.id
                    ? String(r.userId._id || r.userId.id)
                    : String(r.userId || "");
                const currentUserIdStr = String(currentUserIdValue || "");
                return !(rUserIdStr === currentUserIdStr && r.emoji === emoji);
              })
              .map((r) => {
                // Ensure all remaining reactions have userId as string
                const userIdStr =
                  typeof r.userId === "string"
                    ? r.userId
                    : r.userId?._id || r.userId?.id
                    ? String(r.userId._id || r.userId.id)
                    : String(r.userId || "");
                return {
                  userId: userIdStr,
                  userName: String(r.userName || "User"),
                  emoji: String(r.emoji || ""),
                };
              })
              .filter((r) => r.userId && r.emoji && r.userName);

            return {
              ...msg,
              reactions: newReactions,
              reactionsDetail: newReactionsDetail,
            };
          } else {
            // Add reaction
            const newReactions = {
              ...currentReactions,
              [emoji]: (currentReactions[emoji] || 0) + 1,
            };

            // Normalize existing reactionsDetail to ensure all userIds are strings
            const normalizedReactionsDetail = currentReactionsDetail.map(
              (r) => {
                const userIdStr =
                  typeof r.userId === "string"
                    ? r.userId
                    : r.userId?._id || r.userId?.id
                    ? String(r.userId._id || r.userId.id)
                    : String(r.userId || "");
                return {
                  userId: userIdStr,
                  userName: String(r.userName || "User"),
                  emoji: String(r.emoji || ""),
                };
              }
            );

            // Check if user already reacted (normalize userId for comparison)
            const currentUserIdStr = String(currentUserIdValue || "");
            const userAlreadyReacted = normalizedReactionsDetail.some(
              (r) => r.userId === currentUserIdStr && r.emoji === emoji
            );

            let newReactionsDetail = [...normalizedReactionsDetail];
            if (!userAlreadyReacted && currentUserIdValue) {
              // Extract userName using same logic as socketMiddleware and transformMessage
              const userInfo = currentUser?.userInfo || {};
              const userName =
                (userInfo.firstName && userInfo.lastName
                  ? `${userInfo.firstName} ${userInfo.lastName}`.trim()
                  : userInfo.firstName || userInfo.lastName) ||
                currentUser?.firstName ||
                currentUser?.lastName ||
              
                currentUser?.username ||
                currentUser?.name ||
                currentUser?.email ||
                "User";

              newReactionsDetail.push({
                userId: String(currentUserIdValue), // Ensure string
                userName: String(userName), // Ensure string
                emoji: String(emoji), // Ensure string
              });
            }

            return {
              ...msg,
              reactions: newReactions,
              reactionsDetail: newReactionsDetail,
            };
          }
        }
        return msg;
      })
    );
  };

  const handleShowReactionPicker = (messageId, e) => {
    // Prevent opening reaction picker on call meta messages
    try {
      const msg = threadMessages.find(
        (m) =>
          m._id === messageId || m.id === messageId || m.messageId === messageId
      );
      const mt =
        typeof msg?.messageType === "string"
          ? parseInt(msg.messageType, 10)
          : msg?.messageType;
      if (mt === 11 || mt === 12) {
        return; // do not show reaction picker
      }
    } catch {}
    e.preventDefault();
    e.stopPropagation();
    setReactionPickerPosition({ x: e.clientX, y: e.clientY });
    // Ensure the hover bar stays visible for the active message
    setHoveredMessageIdSafe(messageId);
    setShowReactionPicker(showReactionPicker === messageId ? null : messageId);
  };

  const handleShowContextMenu = (messageId, e) => {
    e.preventDefault();
    e.stopPropagation();
    const viewportWidth = window.innerWidth;
    const viewportHeight = window.innerHeight;
    const clickX = e.clientX;
    const clickY = e.clientY;
    const menuWidth = 200;
    const menuHeight = 200;

    let x = clickX;
    let y = clickY;

    if (clickX + menuWidth > viewportWidth) {
      x = clickX - menuWidth;
    }
    if (clickY + menuHeight > viewportHeight) {
      y = clickY - menuHeight;
    }
    if (x < 0) x = 10;
    if (y < 0) y = 10;

    setContextMenuPosition({ x, y });
    // Keep hover visible while the menu is open
    setHoveredMessageIdSafe(messageId);
    setShowContextMenu(showContextMenu === messageId ? null : messageId);
  };

  // Handle start editing
  const handleStartEdit = React.useCallback(
    (messageId) => {
      const message = threadMessages.find(
        (m) =>
          m._id === messageId || m.id === messageId || m.messageId === messageId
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
    [threadMessages]
  );

  // Handle cancel editing
  const handleCancelEdit = React.useCallback(() => {
    if (onShowDiscardModal) {
      onShowDiscardModal(() => {
        setEditingMessageId(null);
        setEditText("");
        setEditMentions([]);
        setOriginalEditText("");
      });
    } else {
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
      // Update local state
      setThreadMessages((prev) =>
        prev.map((msg) => {
          if (
            msg._id === editingMessageId ||
            msg.id === editingMessageId ||
            msg.messageId === editingMessageId
          ) {
            return {
              ...msg,
              text: trimmedText,
              message: trimmedText,
              tags: editMentions || [],
              isEdited: true,
            };
          }
          return msg;
        })
      );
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
    [handleCancelEdit, handleSaveEdit]
  );

  // Handle edit action from context menu
  const handleEditAction = React.useCallback(
    (messageId) => {
      handleStartEdit(messageId);
      setShowContextMenu(null);
    },
    [handleStartEdit]
  );

  const handleThreadContextMenuAction = (action, messageId) => {
    if (action === "forward") {
      if (handleContextMenuAction) {
        handleContextMenuAction(action, messageId);
      }
    } else if (action === "copy-text") {
      const message = threadMessages.find(
        (m) =>
          m._id === messageId || m.id === messageId || m.messageId === messageId
      );
      if (message) {
        const textToCopy = message.text || message.message || "";
        navigator.clipboard
          .writeText(textToCopy)
          .then(() => {
            // toast.success("Message copied to clipboard");
          })
          .catch(() => {
            const textArea = document.createElement("textarea");
            textArea.value = textToCopy;
            document.body.appendChild(textArea);
            textArea.select();
            document.execCommand("copy");
            document.body.removeChild(textArea);
          });
      }
    } else if (action === "edit-message") {
      handleEditAction(messageId);
    } else if (action === "delete-message") {
      if (onDeleteMessage) {
        const message = threadMessages.find(
          (m) =>
            m._id === messageId ||
            m.id === messageId ||
            m.messageId === messageId
        );
        if (message) {
          setDeletingMessageId(messageId);
          onDeleteMessage(messageId, "true")
            .then(() => {
              // Update local state to mark as deleted and set updatedAt
              const deletionTime = new Date().toISOString();
              setThreadMessages((prev) =>
                prev.map((msg) => {
                  if (
                    msg._id === messageId ||
                    msg.id === messageId ||
                    msg.messageId === messageId
                  ) {
                    return {
                      ...msg,
                      isDeleted: true,
                      updatedAt: deletionTime,
                    };
                  }
                  return msg;
                })
              );
              setDeletingMessageId(null);
            })
            .catch((error) => {
              console.error("Failed to delete message:", error);
              setDeletingMessageId(null);
            });
        }
      }
      setShowContextMenu(null);
    } else {
      setShowContextMenu(null);
    }
  };

  const handleThreadReply = (messageId) => {
    if (handleReply) {
      handleReply(messageId);
    }
    setShowContextMenu(null);
  };

  const handleMessageHover = (messageId) => {
    setHoveredMessageIdSafe(messageId);
  };

  const handleMessageLeave = () => {
    setHoveredMessageIdSafe(null);
  };

  const handleEmojiClick = ({ emoji }) => {
    const txt = threadInputRef.current;
    if (txt) {
      const start = txt.selectionStart;
      const end = txt.selectionEnd;
      const before = threadInput.slice(0, start);
      const after = threadInput.slice(end);
      setThreadInput(before + emoji + after);
      setTimeout(() => {
        txt.focus();
        txt.setSelectionRange(start + emoji.length, start + emoji.length);
      }, 0);
    }
    setShowEmojiPicker(false);
  };

  const handleDeviceUpload = () => {
    fileInputRef.current?.click();
    setShowAttachmentMenu(false);
  };

  const handleFileSelect = (event) => {
    const files = event.target.files;
    if (files && files.length > 0) {
      const file = files[0];

      // Import fileService to validate file (same as ChatWindow)
      import("../../services/fileService")
        .then(({ default: fileService }) => {
          const validation = fileService.validateFile(file);
          if (!validation.isValid) {
            // Show as success toast (green) instead of error (red) - same as ChatWindow
            toast.success(validation.errors.join(", "));
            return;
          }

          if (file.type.startsWith("image/")) {
            setPendingImage({ file, url: URL.createObjectURL(file) });
          } else {
            // For non-image files, show a preview with file info
            const fileInfo = {
              name: file.name,
              size: fileService.formatFileSize(file.size),
              type: file.type,
              category: fileService.getFileTypeCategory(file.type),
              icon: fileService.getFileIcon(file.type),
            };
            setPendingImage({ file, url: null, fileInfo });
          }
        })
        .catch((error) => {
          toast.error("Failed to process file");
        });
    }
    event.target.value = "";
  };

  const handleSend = async () => {
    // Handle file upload (same as ChatWindow)
    if (pendingImage) {
      try {
        if (!chatHeadId || !parentMessage || !currentUserId) {
          return;
        }

        // Store the file reference before clearing preview
        const fileToUpload = pendingImage.file;

        // Clear pending image immediately to remove preview
        setPendingImage(null);

        // Get threadRootId (parent message's threadRootId or _id)
        const rootId =
          parentMessage.threadRootId ||
          parentMessage._id ||
          parentMessage.id ||
          parentMessage.messageId;

        if (!rootId) {
          console.error(
            "❌ No threadRootId found in parent message:",
            parentMessage
          );
          return;
        }

        // Get replyTo (should be the threadRootId for thread replies)
        const replyTo = rootId;

        // Import fileService and upload file to S3 (same as ChatWindow)
        const { default: fileService } = await import(
          "../../services/fileService"
        );

        // Upload file to S3
        const fileData = await fileService.uploadFile(fileToUpload);

        // Create file message data (same as ChatWindow)
        const fileMessageData = fileService.createFileMessageData(
          fileData,
          fileToUpload,
          2 // messageType 2 for file messages
        );

        // Send thread reply with file data via socket AND fetch updated thread messages simultaneously
        // Include fileData to match sendMessage behavior (same as ChatWindow)
        const [replyResponse, messagesResponse] = await Promise.all([
          socketService.replyMessageThread({
            senderId: currentUserId,
            chatHeadId: chatHeadId,
            message:
              fileMessageData.fileUrl ||
              fileMessageData.storagePath ||
              fileToUpload.name,
            messageType: 2, // File message
            replyTo: replyTo,
            mentions: threadMentions || [],
            fileData: fileMessageData, // Include fileData (same as sendMessage in ChatWindow)
          }),
          socketService.getThreadMessages({
            threadRootId: rootId,
          }),
        ]);

        console.log("📡 File upload responses:", {
          replyResponse: replyResponse?.status,
          messagesResponse: messagesResponse?.status,
        });

        if (replyResponse && replyResponse.status) {
          // Update messages from get_thread_messages response
          if (
            messagesResponse &&
            messagesResponse.status &&
            messagesResponse.data
          ) {
            // Transform messages and ensure reactionsDetail is always properly formatted
            const transformedMessages = messagesResponse.data
              .map((msg) => transformMessage(msg, currentUser))
              .map((msg) => ensureReactionsDetailTransformed(msg, currentUser));
            setThreadMessages(transformedMessages);
          }
        } else {
          console.error("❌ Failed to send file in thread:", replyResponse);
          toast.error("Failed to upload file");
        }
      } catch (error) {
        // Show error to user
        const errorMessage =
          error?.message || error?.toString() || "Unknown error occurred";
        toast.error("Failed to upload file: " + errorMessage);
        console.error("❌ Error uploading file in thread:", error);
      }
      return;
    }

    const text = threadInput.trim();
    if (!text || !parentMessage || !chatHeadId || !currentUserId) {
      console.error("❌ Missing required data for thread reply:", {
        text: !!text,
        parentMessage: !!parentMessage,
        chatHeadId: !!chatHeadId,
        currentUserId: !!currentUserId,
      });
      return;
    }

    // Get threadRootId (parent message's threadRootId or _id)
    const rootId =
      parentMessage.threadRootId ||
      parentMessage._id ||
      parentMessage.id ||
      parentMessage.messageId;

    if (!rootId) {
      console.error(
        "❌ No threadRootId found in parent message:",
        parentMessage
      );
      return;
    }

    // Get replyTo (should be the threadRootId for thread replies)
    const replyTo = rootId;

    // console.log("📤 Preparing to send thread reply:", {
    //   senderId: currentUserId,
    //   chatHeadId: chatHeadId,
    //   message: text,
    //   replyTo: replyTo,
    //   threadRootId: rootId,
    //   mentions: threadMentions || [],
    // });

    try {
      // Send thread reply via socket AND fetch updated thread messages simultaneously
      // console.log("📤 Calling replyMessageThread and getThreadMessages...");

      const [replyResponse, messagesResponse] = await Promise.all([
        socketService.replyMessageThread({
          senderId: currentUserId,
          chatHeadId: chatHeadId,
          message: text,
          messageType: 1, // Text message
          replyTo: replyTo,
          mentions: threadMentions || [],
        }),
        socketService.getThreadMessages({
          threadRootId: rootId,
        }),
      ]);

      // console.log("📡 Received responses:", {
      //   replyResponse: replyResponse?.status,
      //   messagesResponse: messagesResponse?.status,
      // });

      if (replyResponse && replyResponse.status) {
        // Clear input on successful send
        setThreadInput("");
        setThreadMentions([]);

        // Update messages from get_thread_messages response
        if (
          messagesResponse &&
          messagesResponse.status &&
          messagesResponse.data
        ) {
          const transformedMessages = messagesResponse.data.map((msg) =>
            transformMessage(msg, currentUser)
          );
          // console.log(
          //   "✅ Updating thread messages:",
          //   transformedMessages.length
          // );
          setThreadMessages(transformedMessages);
        }
      } else {
        console.error("❌ Failed to send thread reply:", replyResponse);
      }
    } catch (error) {
      console.error("❌ Error sending thread reply:", error);
      console.error("Error details:", {
        message: error.message,
        stack: error.stack,
      });
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  if (!parentMessage) return null;

  const currentUserIdValue = currentUser?._id || currentUser?.id;
  const replyCount = threadMessages.length;

  return (
    <Drawer open={open} onOpenChange={onOpenChange}>
      <DrawerContent
        side="right"
        open={open}
        className="w-full max-w-md sidebar-bg sidebar-text flex flex-col h-full"
        onClose={() => onOpenChange(false)}
      >
        <DrawerHeader className="flex-shrink-0">
          <div className="flex items-center justify-between">
            <DrawerTitle>Thread</DrawerTitle>
            <DrawerClose onClick={() => onOpenChange(false)} />
          </div>
        </DrawerHeader>

        {/* Parent Message */}
        <div className="px-4 py-3 border-b sidebar-border flex-shrink-0">
          <div className="flex items-start gap-2">
            <div className="w-8 h-8 rounded-full bg-gradient-to-br from-blue-400 to-blue-500 flex items-center justify-center text-white text-xs shadow flex-shrink-0">
              {parentMessage.senderName?.[0] || "U"}
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-baseline gap-2 mb-1">
                <span className="text-sm font-medium sidebar-text">
                  {parentMessage.senderName}
                </span>
                <span className="text-xs sidebar-secondary-text">
                  {parentMessage.time}
                </span>
              </div>
              {parentMessage.imageUrl || parentMessage.fileUrl ? (
                <div className="mt-2">
                  <ImageWithLoader
                    src={parentMessage.imageUrl || parentMessage.fileUrl}
                    alt="Parent message"
                    className="rounded-lg max-w-[200px]"
                    maxWidth="200px"
                    maxHeight="200px"
                  />
                </div>
              ) : (
                <p className="text-sm sidebar-text break-words">
                  {parentMessage.text || parentMessage.message}
                </p>
              )}
            </div>
          </div>
          {/* Replies count */}
          <div className="mt-2 text-xs sidebar-secondary-text">
            {replyCount} {replyCount === 1 ? "reply" : "replies"}
          </div>
        </div>

        {/* Thread Messages - Scrollable */}
        <div
          ref={messagesContainerRef}
          className="flex-1 overflow-y-auto px-6 py-4 relative"
        >
          {/* Loading Skeleton */}
          {isLoadingMessages && (
            <div className="space-y-4">
              {[1, 2, 3].map((index) => (
                <div
                  key={`skeleton-${index}`}
                  className={`flex mb-4 ${
                    index % 2 === 0 ? "justify-end" : "justify-start"
                  }`}
                >
                  <div className="flex flex-col max-w-xs space-y-1">
                    <div className="flex items-baseline space-x-2">
                      {index % 2 !== 0 && (
                        <Skeleton className="h-6 w-6 rounded-full flex-shrink-0" />
                      )}
                      <Skeleton className="h-3 w-20" />
                      <Skeleton className="h-3 w-16" />
                    </div>
                    <Skeleton
                      className={`h-12 rounded-xl ${
                        index % 2 === 0 ? "w-32" : "w-40"
                      }`}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Thread Messages */}
          {!isLoadingMessages &&
            threadMessages.map((msg, index) => {
              const messageIdCalculated = msg._id || msg.id || msg.messageId;
              const stableKey =
                messageIdCalculated ||
                `thread-${msg?.timestamp || msg?.time || "t"}-${index}`;
              const isSelf =
                currentUserIdValue &&
                (msg.senderId === currentUserIdValue ||
                  msg.sender === currentUserIdValue);
              const isHovered = hoveredMessageId === messageIdCalculated;
              // Prevent reaction bar from opening for call messages
              // Hide reaction bar when profile card is visible
              const isReactionBarOpen =
                isHovered && !isCallMessage(msg) && !profileCard.visible;
              // Check if message is deleted
              const isDeleted =
                msg.isDeleted === true || msg.isDeleted === "true"
                  ? true
                  : false;
              const isDeleting = deletingMessageId === messageIdCalculated;
              const isUndoing = undoingMessageId === messageIdCalculated;

              // Check if undo is still available (within 1 minute of deletion)
              let canUndo = false;
              if (isDeleted) {
                const currentTime = Date.now();
                const oneMinuteInMs = 1 * 60 * 1000; // 1 minute in milliseconds

                // Use updatedAt as deletion timestamp (when message is deleted, updatedAt reflects deletion time)
                const deletedAt = msg.updatedAt;

                if (deletedAt) {
                  const deletionTime = new Date(deletedAt).getTime();

                  // Check if deletionTime is valid
                  if (!isNaN(deletionTime)) {
                    const timeSinceDeletion = currentTime - deletionTime;

                    // Normal check: within 1 minute window
                    // CRITICAL: Ensure timeSinceDeletion is non-negative and within window
                    canUndo =
                      timeSinceDeletion >= 0 &&
                      timeSinceDeletion < oneMinuteInMs;
                  } else {
                    // Invalid date - this shouldn't happen, but show undo as fallback
                    canUndo = true;
                  }
                } else {
                  // CRITICAL: If updatedAt is missing, it means the socket event might not have set it yet
                  // or there was an issue. Show undo as fallback to ensure undo button appears.
                  canUndo = true;
                }
              }

              // Use undoCheckTrigger to force re-evaluation when time expires
              const _ = undoCheckTrigger; // Reference to trigger re-render

              return (
                <div
                  key={stableKey}
                  className={`flex mb-4 relative group w-full ${
                    isSelf ? "justify-end" : "justify-start"
                  }`}
                >
                  <div
                    className={`flex flex-col max-w-xs space-y-1 ${
                      isSelf ? "items-end" : "items-start"
                    }`}
                  >
                    <div className="flex items-baseline space-x-2">
                      {(() => {
                        const isNameLoading =
                          !msg.senderName ||
                          msg.senderName === "User" ||
                          msg.senderName.startsWith("User ") ||
                          msg.senderName === "Unknown User";
                        if (isSelf) return null;
                        if (isNameLoading) {
                          return (
                            <div className="w-6 h-6 rounded-full bg-gray-200 dark:bg-gray-700 animate-pulse flex-shrink-0" />
                          );
                        }
                        const senderId = msg.senderId || msg.sender;
                        return (
                          <div
                            className="w-6 h-6 rounded-full bg-gradient-to-br from-blue-400 to-blue-500 flex items-center justify-center text-white text-sm shadow cursor-pointer hover:opacity-80 transition-opacity"
                            data-profile-card-trigger
                            onMouseEnter={(e) => {
                              if (senderId) {
                                showProfileCard(senderId, msg.senderName, e);
                              }
                            }}
                            onMouseLeave={(e) => {
                              const relatedTarget = e.relatedTarget;
                              const isMovingToCard = relatedTarget?.closest(
                                "[data-profile-card]"
                              );
                              if (!isMovingToCard) {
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
                            {msg.senderName?.[0] || "U"}
                          </div>
                        );
                      })()}
                      {(() => {
                        const isNameLoading =
                          !msg.senderName ||
                          msg.senderName === "User" ||
                          msg.senderName.startsWith("User ") ||
                          msg.senderName === "Unknown User";
                        return isNameLoading ? (
                          <span className="inline-block h-3 w-20 bg-gray-200 dark:bg-gray-700 rounded animate-pulse" />
                        ) : (
                          <span className="text-sm font-medium sidebar-secondary-text">
                            {msg.senderName}
                          </span>
                        );
                      })()}
                      <span className="text-xs sidebar-secondary-text">
                        {msg.time}
                      </span>
                      {msg.isEdited && (
                        <span className="text-xs sidebar-secondary-text italic">
                          edited
                        </span>
                      )}
                    </div>

                    {/* Inline Edit Input (Teams-style) */}
                    {editingMessageId === messageIdCalculated ? (
                      <div className="w-[1200px]" style={{ maxWidth: "100%" }}>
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
                          const isImage =
                            msg.type === "image" ||
                            (msg.messageType === 2 &&
                              (msg.fileCategory === "image" ||
                                msg.fileType?.startsWith("image/")) &&
                              (msg.imageUrl || msg.fileUrl));
                          if (isImage) {
                            return "p-0 bg-transparent shadow-none";
                          }
                          const messageText = msg.text || msg.message || "";
                          const emojiOnly = isEmojiOnly(messageText);
                          if (emojiOnly) {
                            return "p-0 bg-transparent shadow-none";
                          }
                          return `p-3 ${
                            isSelf
                              ? "bg-gradient-to-br from-blue-500 to-blue-600 text-white shadow-lg"
                              : "sidebar-input sidebar-border border"
                          }`;
                        })()}`}
                        onMouseEnter={() =>
                          handleMessageHover(messageIdCalculated)
                        }
                        onMouseLeave={handleMessageLeave}
                      >
                        {/* Reaction Bar */}
                        {isReactionBarOpen && !isDeleted && (
                          <div
                            className={`absolute z-20 flex flex-col items-center ${
                              isSelf ? "right-0" : "left-0"
                            } -top-8`}
                            onMouseEnter={() =>
                              setHoveredMessageIdSafe(messageIdCalculated)
                            }
                            onMouseLeave={() => {
                              setTimeout(() => {
                                if (hoveredMessageId !== messageIdCalculated) {
                                  setHoveredMessageIdSafe(null);
                                }
                              }, 100);
                            }}
                          >
                            <div className="relative flex items-center gap-1 bg-sidebar-input border sidebar-border rounded-full px-2 py-1 shadow-lg bg-[#171717b7]">
                              {/* Quick Reactions */}
                              {quickReactions.map((emoji) => (
                                <button
                                  key={emoji}
                                  onClick={() =>
                                    handleThreadQuickReaction(
                                      messageIdCalculated,
                                      emoji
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
                              {/* More Emojis Button */}
                              <button
                                onClick={(e) =>
                                  handleShowReactionPicker(
                                    messageIdCalculated,
                                    e
                                  )
                                }
                                aria-label="reaction-picker-toggle"
                                className="hover:scale-110 transition-transform p-1 rounded sidebar-hover"
                                title="More reactions"
                              >
                                <Smile className="h-4 w-4 sidebar-secondary-text" />
                              </button>
                              {/* Edit Button - Show only for own messages */}
                              {isSelf && (
                                <button
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleEditAction(messageIdCalculated);
                                  }}
                                  aria-label="edit-message"
                                  className="hover:scale-110 transition-transform p-1 rounded sidebar-hover"
                                  title="Edit message"
                                >
                                  <PenTool className="h-4 w-4 sidebar-secondary-text" />
                                </button>
                              )}
                              {/* Delete Button - Show only for own messages */}
                              {isSelf && !isDeleted && onDeleteMessage && (
                                <button
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    if (onDeleteMessage) {
                                      setDeletingMessageId(messageIdCalculated);
                                      onDeleteMessage(
                                        messageIdCalculated,
                                        "true"
                                      )
                                        .then(() => {
                                          // Update local state to mark as deleted and set updatedAt
                                          const deletionTime =
                                            new Date().toISOString();
                                          setThreadMessages((prev) =>
                                            prev.map((msg) => {
                                              if (
                                                msg._id ===
                                                  messageIdCalculated ||
                                                msg.id ===
                                                  messageIdCalculated ||
                                                msg.messageId ===
                                                  messageIdCalculated
                                              ) {
                                                return {
                                                  ...msg,
                                                  isDeleted: true,
                                                  updatedAt: deletionTime,
                                                };
                                              }
                                              return msg;
                                            })
                                          );
                                          setDeletingMessageId(null);
                                        })
                                        .catch((error) => {
                                          console.error(
                                            "Failed to delete message:",
                                            error
                                          );
                                          setDeletingMessageId(null);
                                        });
                                    }
                                  }}
                                  aria-label="delete-message"
                                  className="hover:scale-110 transition-transform p-1 rounded sidebar-hover"
                                  title="Delete message"
                                >
                                  <Trash2 className="h-4 w-4 sidebar-secondary-text" />
                                </button>
                              )}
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
                                <>
                                  This message has been deleted.
                                  {isSelf && onDeleteMessage && canUndo && (
                                    <button
                                      onClick={async () => {
                                        if (!onDeleteMessage) return;
                                        try {
                                          setUndoingMessageId(
                                            messageIdCalculated
                                          );
                                          await onDeleteMessage(
                                            messageIdCalculated,
                                            "false"
                                          );
                                          // Update local state to restore message
                                          setThreadMessages((prev) =>
                                            prev.map((msg) => {
                                              if (
                                                msg._id ===
                                                  messageIdCalculated ||
                                                msg.id ===
                                                  messageIdCalculated ||
                                                msg.messageId ===
                                                  messageIdCalculated
                                              ) {
                                                return {
                                                  ...msg,
                                                  isDeleted: false,
                                                  updatedAt:
                                                    new Date().toISOString(),
                                                };
                                              }
                                              return msg;
                                            })
                                          );
                                        } catch (error) {
                                          console.error(
                                            "Failed to undo delete:",
                                            error
                                          );
                                        } finally {
                                          setUndoingMessageId(null);
                                        }
                                      }}
                                      className={`ml-2 underline hover:no-underline cursor-pointer ${
                                        isSelf
                                          ? "text-white hover:text-white/80"
                                          : "text-blue-500 hover:text-blue-600"
                                      }`}
                                      disabled={isDeleting || isUndoing}
                                    >
                                      Undo
                                    </button>
                                  )}
                                </>
                              )}
                            </span>
                          </div>
                        ) : (() => {
                            return (
                              msg.type === "image" ||
                              (msg.messageType === 2 &&
                                (msg.fileCategory === "image" ||
                                  msg.fileType?.startsWith("image/")) &&
                                (msg.imageUrl || msg.fileUrl))
                            );
                          })() ? (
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
                        ) : msg.messageType === 2 && msg.fileUrl ? (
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
                          (() => {
                            const messageText = msg.text || msg.message || "";
                            const emojiOnly = isEmojiOnly(messageText);
                            const hasMentions = msg.tags && msg.tags.length > 0;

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
                                  {messageText}
                                </span>
                              );
                            }

                            if (hasMentions) {
                              return (
                                <span className="text-sm break-words">
                                  <MentionRenderer
                                    message={msg}
                                    darkMode={darkMode}
                                    isSelf={isSelf}
                                    showProfileCard={showProfileCard}
                                    hideProfileCard={hideProfileCard}
                                    searchQuery=""
                                  />
                                </span>
                              );
                            }

                            return (
                              <span className="text-sm break-words">
                                {messageText}
                              </span>
                            );
                          })()
                        )}
                      </div>
                    )}

                    {/* Reactions Display (below bubble, WhatsApp/Teams style) */}
                    {!editingMessageId &&
                      msg.reactions &&
                      Object.keys(msg.reactions).length > 0 &&
                      !isCallMessage(msg) && (
                        <div
                          className={`flex flex-wrap gap-1 mt-1 ${
                            isSelf ? "justify-end" : "justify-start"
                          }`}
                        >
                          {Object.entries(msg.reactions)
                            .filter(([emoji, count]) => {
                              // CRITICAL: Ensure count is a number, not an object
                              // Backend might send reactions as array, which Object.entries converts incorrectly
                              return (
                                emoji && typeof count === "number" && count > 0
                              );
                            })
                            .map(([emoji, count]) => {
                              // Double-check: ensure count is a number
                              const countNum =
                                typeof count === "number" ? count : 0;
                              return (
                                <div
                                  key={emoji}
                                  onClick={() =>
                                    handleThreadQuickReaction(
                                      messageIdCalculated,
                                      emoji,
                                      true
                                    )
                                  }
                                  onMouseEnter={(e) => {
                                    setOpenReactionInfoFor(
                                      `${messageIdCalculated}:${emoji}`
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
                                  }}
                                  onMouseLeave={() =>
                                    setOpenReactionInfoFor(null)
                                  }
                                  className="bg-white/80 dark:bg-black/40 border sidebar-border px-2 py-0.5 rounded-full text-xs shadow-sm flex items-center gap-1 hover:bg-white/90 dark:hover:bg-black/60 transition-colors cursor-pointer"
                                  style={{
                                    fontFamily:
                                      '"Apple Color Emoji","Segoe UI Emoji","Segoe UI Symbol",sans-serif',
                                  }}
                                  title={`Click to remove ${emoji} reaction`}
                                >
                                  {emoji}{" "}
                                  <span className="font-semibold">
                                    {countNum}
                                  </span>
                                </div>
                              );
                            })}
                        </div>
                      )}
                  </div>
                </div>
              );
            })}
          {!isLoadingMessages && threadMessages.length === 0 && (
            <div className="flex items-center justify-center h-full text-sm sidebar-secondary-text">
              No replies yet. Start the conversation!
            </div>
          )}

          {/* Reaction Info Popup - Rendered at container level for proper positioning */}
          {openReactionInfoFor &&
            reactionInfoAnchor &&
            (() => {
              const [messageId, targetEmoji] = openReactionInfoFor.split(":");
              const msg = threadMessages.find(
                (m) => (m._id || m.id || m.messageId) === messageId
              );
              if (!msg) return null;

              // Ensure message has properly transformed reactionsDetail
              const safeMsg = ensureReactionsDetailTransformed(
                msg,
                currentUser
              );
              const reactionsDetailArray = Array.isArray(
                safeMsg.reactionsDetail
              )
                ? safeMsg.reactionsDetail
                : [];

              // Filter and validate reactionsDetail - ensure all items have userName and emoji as strings
              const detail = reactionsDetailArray
                .filter((r) => {
                  // Filter out invalid entries
                  if (!r || typeof r !== "object") return false;
                  // Must have emoji and userName as strings
                  return (
                    r.emoji &&
                    typeof r.emoji === "string" &&
                    r.userName &&
                    typeof r.userName === "string"
                  );
                })
                .filter((r) => {
                  // Additional filter: ensure emoji matches target
                  const emojiStr = String(r.emoji || "");
                  return emojiStr === targetEmoji;
                });

              if (detail.length === 0) return null;

              const panelWidth = 260;
              const containerRect =
                messagesContainerRef.current?.getBoundingClientRect() || {
                  left: 0,
                  top: 0,
                  width: 400,
                  height: 600,
                };

              // Calculate position relative to container
              const spaceBelow =
                containerRect.height -
                (reactionInfoAnchor.bottom - containerRect.top);
              const showAbove = spaceBelow < 160;

              // Position relative to the reaction chip within the container
              let left = reactionInfoAnchor.isSelf
                ? reactionInfoAnchor.right - panelWidth - containerRect.left
                : reactionInfoAnchor.left - containerRect.left;

              // Ensure it stays within container bounds
              left = Math.max(
                8,
                Math.min(left, containerRect.width - panelWidth - 8)
              );

              let top = showAbove
                ? reactionInfoAnchor.top - containerRect.top - 8
                : reactionInfoAnchor.bottom - containerRect.top + 8;

              // Ensure it stays within container bounds
              const maxTop = containerRect.height - 200;
              top = Math.max(8, Math.min(top, maxTop));

              return (
                <div
                  className="absolute rounded-xl shadow-xl border sidebar-border sidebar-bg p-2"
                  style={{
                    left: `${left}px`,
                    top: showAbove ? "auto" : `${top}px`,
                    bottom: showAbove
                      ? `${
                          containerRect.height -
                          (reactionInfoAnchor.top - containerRect.top) -
                          8
                        }px`
                      : "auto",
                    width: panelWidth,
                    zIndex: 9999,
                  }}
                  onMouseEnter={() =>
                    setOpenReactionInfoFor(openReactionInfoFor)
                  }
                  onMouseLeave={() => setOpenReactionInfoFor(null)}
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
                    {detail
                      .filter((r) => {
                        // Ensure r is a valid object with required properties
                        if (!r || typeof r !== "object") return false;
                        // Must have userName as a string and emoji
                        return (
                          r.userName &&
                          typeof r.userName === "string" &&
                          r.emoji &&
                          typeof r.emoji === "string"
                        );
                      })
                      .map((r) => {
                        // Ensure all values are strings (defensive programming)
                        const userIdStr =
                          typeof r.userId === "string"
                            ? r.userId
                            : r.userId?._id || r.userId?.id
                            ? String(r.userId._id || r.userId.id)
                            : String(r.userId || "");
                        const userNameStr = String(r.userName || "User");
                        const emojiStr = String(r.emoji || "");

                        return (
                          <div
                            key={`${userIdStr}-${emojiStr}`}
                            className="flex items-center gap-3 px-2 py-1 hover:bg-sidebar-hover rounded-lg"
                          >
                            <div className="w-7 h-7 rounded-full bg-gradient-to-br from-blue-500 to-blue-600 text-white flex items-center justify-center text-xs">
                              {userNameStr[0]?.toUpperCase() || "U"}
                            </div>
                            <div className="flex-1">
                              <div className="text-sm sidebar-text truncate">
                                {userNameStr}
                              </div>
                            </div>
                            <div
                              className="text-base"
                              style={{
                                fontFamily:
                                  '"Apple Color Emoji","Segoe UI Emoji","Segoe UI Symbol",sans-serif',
                              }}
                            >
                              {emojiStr}
                            </div>
                          </div>
                        );
                      })}
                  </div>
                </div>
              );
            })()}

          <div ref={messagesEndRef} />
        </div>

        {/* Thread Input - Using ChatInput component */}
        <div className="flex-shrink-0 border-t sidebar-border">
          <input
            ref={fileInputRef}
            type="file"
            onChange={handleFileSelect}
            style={{ display: "none" }}
            accept="*/*"
          />
          <ChatInput
            input={threadInput}
            setInput={setThreadInput}
            mentions={threadMentions}
            setMentions={setThreadMentions}
            pendingImage={pendingImage}
            setPendingImage={setPendingImage}
            showEmojiPicker={showEmojiPicker}
            setShowEmojiPicker={setShowEmojiPicker}
            showAttachmentMenu={showAttachmentMenu}
            setShowAttachmentMenu={setShowAttachmentMenu}
            replyToMessage={null}
            setReplyToMessage={() => {}}
            darkMode={darkMode}
            emojiRef={emojiRef}
            attachmentRef={attachmentRef}
            fileInputRef={fileInputRef}
            textareaRef={threadInputRef}
            handleSend={handleSend}
            handleEmojiClick={handleEmojiClick}
            handleDeviceUpload={handleDeviceUpload}
            handleFileSelect={handleFileSelect}
            onKeyDown={handleKeyDown}
            formatSelectedText={() => {}}
            draft={null}
            onDraftChange={() => {}}
            users={users}
            isGroupChat={isGroupChat}
            currentUserId={currentUserId}
          />
        </div>

        {/* Image Modal - render via portal to escape drawer's transform context */}
        {modalImage &&
          createPortal(
            <div
              className="fixed inset-0 z-[99999] flex items-center justify-center bg-black/70"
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
            </div>,
            document.body
          )}

        {/* Reaction Picker */}
        {showReactionPicker &&
          (() => {
            const msg = threadMessages.find(
              (m) =>
                m._id === showReactionPicker ||
                m.id === showReactionPicker ||
                m.messageId === showReactionPicker
            );
            const isSelf =
              msg &&
              (msg.senderId === currentUserIdValue ||
                msg.sender === currentUserIdValue);

            // Get messages container bounds for relative positioning
            const containerRect =
              messagesContainerRef.current?.getBoundingClientRect() || {
                left: 0,
                top: 0,
                width: 400,
                height: 600,
              };

            // Calculate position relative to container
            const pickerLeft = isSelf
              ? reactionPickerPosition.x - 350 - containerRect.left
              : reactionPickerPosition.x - containerRect.left;

            const pickerTop = reactionPickerPosition.y - containerRect.top;

            const pickerStyle = {
              left: `${Math.max(
                8,
                Math.min(pickerLeft, containerRect.width - 358)
              )}px`,
              top: `${Math.max(
                8,
                Math.min(pickerTop, containerRect.height - 408)
              )}px`,
              backgroundColor: darkMode ? "#1f2937" : "#ffffff",
              borderColor: darkMode ? "#374151" : "#d1d5db",
              zIndex: 9999,
              position: "absolute",
            };

            return (
              <div
                ref={reactionPickerRef}
                className="absolute rounded-lg shadow-lg border overflow-hidden"
                style={pickerStyle}
              >
                <EmojiPicker
                  onEmojiClick={({ emoji }) => {
                    handleThreadQuickReaction(showReactionPicker, emoji);
                    setShowReactionPicker(null);
                  }}
                  theme={darkMode ? "dark" : "light"}
                  width={350}
                  height={400}
                />
              </div>
            );
          })()}

        {/* Context Menu */}
        {showContextMenu &&
          (() => {
            const contextMessage = threadMessages.find(
              (m) =>
                m._id === showContextMenu ||
                m.id === showContextMenu ||
                m.messageId === showContextMenu
            );
            const isOwnMessage =
              currentUserIdValue &&
              contextMessage &&
              (contextMessage.senderId === currentUserIdValue ||
                contextMessage.sender === currentUserIdValue);

            const isDeleted =
              contextMessage?.isDeleted === true ||
              contextMessage?.isDeleted === "true"
                ? true
                : false;

            const filteredOptions = contextMenuOptions.filter((option) => {
              if (option.action === "edit-message") {
                return isOwnMessage && !isDeleted;
              }
              if (option.action === "delete-message") {
                return isOwnMessage && !isDeleted;
              }
              return true;
            });

            return (
              <div
                ref={contextMenuRef}
                className="fixed z-[9999] sidebar-bg sidebar-border border rounded-lg shadow-lg py-1 min-w-48"
                style={{
                  left: `${contextMenuPosition.x}px`,
                  top: `${contextMenuPosition.y}px`,
                }}
              >
                {filteredOptions.map((option) => {
                  const Icon = option.icon;
                  return (
                    <button
                      key={option.action}
                      onClick={() => {
                        handleThreadContextMenuAction(
                          option.action,
                          showContextMenu
                        );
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

        {/* User Profile Card */}
        {profileCard.visible && (
          <UserProfileCard
            userId={profileCard.userId}
            userName={profileCard.userName}
            position={profileCard.position}
            onClose={hideProfileCard}
          />
        )}
      </DrawerContent>
    </Drawer>
  );
}
