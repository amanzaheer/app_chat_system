// File: src/components/sidebars/BigSidebar.jsx

import React, {
  useState,
  useMemo,
  useRef,
  useEffect,
  useCallback,
} from "react";

import { NavLink, useNavigate, useLocation, useParams } from "react-router-dom";
import { Tooltip } from "react-tooltip";

import {
  MessageSquare,
  Search,
  Edit,
  Users,
  X,
  Filter,
  Phone,
  ArrowDownLeft,
  ArrowUpRight,
  PhoneMissed,
  Star,
  User as UserIcon,
  Users as UsersIcon,
  FileText,
  ArrowLeft,
  MoreHorizontal,
  Pin,
  Heart,
  Bell,
  BellOff,
  Archive,
  Trash2,
  LogOut,
  ExternalLink,
  MessageCircle,
  Loader2,
  ChevronRight,
} from "lucide-react";

import { userDataChats, teamMembersData } from "../../assets/data";

import { useTheme } from "../../store/useTheme";

import NewChatPopover from "./NewChatPopover";

import UserProfile from "./UserProfile";

import { userService } from "../../services";

import { useChatContext } from "../../contexts/ChatContext";

import { useUserStatus } from "../../store/hooks/useUserStatus";

import { toast } from "react-toastify";
import messageService from "../../services/messageService";
import ImageAvatar from "../ui/ImageAvatar";

export default function BigSidebar({ mode = "chats" }) {
  // Helper: format a name in Title Case for display-only
  const formatName = useCallback((value) => {
    if (typeof value !== "string") return value;
    return value
      .split(" ")
      .filter(Boolean)
      .map((w) => (w[0] ? w[0].toUpperCase() + w.slice(1).toLowerCase() : w))
      .join(" ");
  }, []);

  // Helper: check if a name is still loading (showing placeholder "User" or "User {id}")
  const isNameLoading = useCallback((name) => {
    if (!name) return true;
    const nameStr = String(name);
    return nameStr === "User" || nameStr.startsWith("User ");
  }, []);

  // Helper: Format timestamp for chat list (Teams-style: "10:30 AM", "Yesterday", or date)
  const formatChatTimestamp = useCallback((timestamp) => {
    if (!timestamp) return "";
    try {
      const date = new Date(timestamp);
      const now = new Date();
      const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      const messageDate = new Date(
        date.getFullYear(),
        date.getMonth(),
        date.getDate()
      );

      const timeStr = date.toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
      });

      if (messageDate.getTime() === today.getTime()) {
        return timeStr; // Today: show time only (e.g., "10:30 AM")
      } else if (
        messageDate.getTime() ===
        today.getTime() - 24 * 60 * 60 * 1000
      ) {
        return "Yesterday"; // Yesterday: show "Yesterday"
      } else {
        // Older: show date (e.g., "Jan 8")
        const dateStr = date.toLocaleDateString([], {
          month: "short",
          day: "numeric",
        });
        return dateStr;
      }
    } catch (error) {
      return "";
    }
  }, []);

  // Helper: Truncate message to 6 words with ellipsis
  const truncateMessage = useCallback((message, maxWords = 6) => {
    if (!message || typeof message !== "string") return "";
    const words = message.trim().split(/\s+/);
    if (words.length <= maxWords) return message;
    return words.slice(0, maxWords).join(" ") + "...";
  }, []);

  const [searchQuery, setSearchQuery] = useState("");

  const [showNewChat, setShowNewChat] = useState(false);

  const [showUnreadPopover, setShowUnreadPopover] = useState(false);

  const [modalSearch, setModalSearch] = useState("");

  const [popoverPosition, setPopoverPosition] = useState({ top: 0, left: 0 });

  const [unreadCounts, setUnreadCounts] = useState({});

  // Initialize chat list from localStorage to prevent empty state during navigation
  const [chatList, setChatList] = useState(() => {
    try {
      const saved = localStorage.getItem("chatList");
      if (saved) {
        const parsed = JSON.parse(saved);
        return Array.isArray(parsed) ? parsed.filter(Boolean) : [];
      }
    } catch (error) {
      // Failed to load chat list from localStorage
    }
    return [];
  });

  const [isChatListLoaded, setIsChatListLoaded] = useState(false); // Prevent overwriting localStorage with [] on first mount
  const [isChatLoading, setIsChatLoading] = useState(true); // Show loader while fetching initial chats
  const [isInitialLoad, setIsInitialLoad] = useState(true); // Track if this is the first load
  const [lastChatListUpdate, setLastChatListUpdate] = useState(0); // Track when chat list was last updated

  const [allUsers, setAllUsers] = useState([]); // All users from the application

  const [loadingUsers, setLoadingUsers] = useState(false);

  const [searchResults, setSearchResults] = useState([]); // Search results from API

  const [isSearching, setIsSearching] = useState(false); // Track if we're searching via API

  const [selectedUserId, setSelectedUserId] = useState(null);

  // Track which chatHeadIds are currently updating their group photos
  // Map: chatHeadId -> { expectedUrl, isUpdating }
  const [updatingGroupPhotos, setUpdatingGroupPhotos] = useState(new Map());

  // Listen for group photo update events
  useEffect(() => {
    const handleGroupPhotoUpdating = (event) => {
      const { chatHeadId } = event.detail || {};
      if (chatHeadId) {
        setUpdatingGroupPhotos((prev) => {
          const next = new Map(prev);
          next.set(chatHeadId, { isUpdating: true, expectedUrl: null });
          return next;
        });
      }
    };

    const handleGroupPhotoUpdated = (event) => {
      const { chatHeadId, photoUrl } = event.detail || {};
      if (chatHeadId) {
        // Store the expected new photo URL
        setUpdatingGroupPhotos((prev) => {
          const next = new Map(prev);
          const current = next.get(chatHeadId);
          if (current) {
            next.set(chatHeadId, {
              isUpdating: true,
              expectedUrl: photoUrl || null,
            });
          }
          return next;
        });

        // Wait for the image to actually load before clearing loader
        if (photoUrl) {
          const img = new Image();
          img.onload = () => {
            setUpdatingGroupPhotos((prev) => {
              const next = new Map(prev);
              next.delete(chatHeadId);
              return next;
            });
          };
          img.onerror = () => {
            // Even on error, clear the loader after a delay
            setTimeout(() => {
              setUpdatingGroupPhotos((prev) => {
                const next = new Map(prev);
                next.delete(chatHeadId);
                return next;
              });
            }, 1000);
          };
          img.src = photoUrl;
        } else {
          // No photo URL means photo was removed, clear loader after short delay
          setTimeout(() => {
            setUpdatingGroupPhotos((prev) => {
              const next = new Map(prev);
              next.delete(chatHeadId);
              return next;
            });
          }, 300);
        }
      }
    };

    window.addEventListener("group-photo-updating", handleGroupPhotoUpdating);
    window.addEventListener("group-photo-updated", handleGroupPhotoUpdated);

    return () => {
      window.removeEventListener(
        "group-photo-updating",
        handleGroupPhotoUpdating
      );
      window.removeEventListener(
        "group-photo-updated",
        handleGroupPhotoUpdated
      );
    };
  }, []);

  // Helper to render chat avatar (supports group photo and user profile image)
  const renderChatAvatar = useCallback(
    (item, displayName, isLoading = false) => {
      // Show skeleton loader if name is still loading
      if (isLoading) {
        return (
          <div className="w-10 h-10 rounded-full bg-gray-300 dark:bg-gray-700 animate-pulse flex-shrink-0" />
        );
      }

      const letter = displayName?.charAt?.(0)?.toUpperCase?.() || "U";
      const chatHeadId = item?._id || item?.chatHeadId;
      const updateInfo = chatHeadId
        ? updatingGroupPhotos.get(chatHeadId)
        : null;
      const isUpdating = updateInfo?.isUpdating || false;

      // Group chat - show group photo if available
      if (item?.isGroup && item?.groupPhoto) {
        return (
          <div className="relative">
            {isUpdating && (
              <div className="absolute inset-0 rounded-full bg-black/40 flex items-center justify-center z-10 backdrop-blur-sm">
                <Loader2 className="h-4 w-4 text-white animate-spin" />
              </div>
            )}
            <ImageAvatar
              key={item.groupPhoto} // Force remount when URL changes
              src={item.groupPhoto}
              alt={displayName || "Group"}
              size={40}
              className={`shadow border sidebar-border transition-opacity duration-300 ${
                isUpdating ? "opacity-30" : "opacity-100"
              }`}
              fallbackInitial={letter}
            />
          </div>
        );
      }

      // 1:1 chat - prefer profile image baked into chat item
      if (!item?.isGroup && (item?.profileImage || item?.avatar)) {
        return (
          <ImageAvatar
            src={item.profileImage || item.avatar}
            alt={displayName || "User"}
            size={40}
            className="shadow border sidebar-border"
            fallbackInitial={letter}
          />
        );
      }

      // One-to-one chat - try to get user profile image
      if (!item?.isGroup && item?.to) {
        try {
          const allUsersRaw = localStorage.getItem("allUsers");
          if (allUsersRaw) {
            const allUsers = JSON.parse(allUsersRaw);
            const otherUser = allUsers.find(
              (u) =>
                u._id === item.to || u.id === item.to || u.userId === item.to
            );
            if (otherUser?.avatar || otherUser?.userInfo?.profileImage) {
              return (
                <ImageAvatar
                  src={otherUser.avatar || otherUser.userInfo?.profileImage}
                  alt={displayName || "User"}
                  size={40}
                  className="shadow border sidebar-border"
                  fallbackInitial={letter}
                />
              );
            }
          }
        } catch (e) {
          console.error("❌ Failed to get user profile image for sidebar:", e);
        }
      }

      // Fallback: show initial letter
      // For groups without photo that are updating, show loader overlay
      return (
        <div className="relative">
          {isUpdating && (
            <div className="absolute inset-0 rounded-full bg-black/40 flex items-center justify-center z-10 backdrop-blur-sm">
              <Loader2 className="h-4 w-4 text-white animate-spin" />
            </div>
          )}
          <div
            className={`w-10 h-10 rounded-full bg-blue-500 flex items-center justify-center text-white font-semibold text-base shadow transition-opacity duration-300 ${
              isUpdating ? "opacity-30" : "opacity-100"
            }`}
          >
            {letter}
          </div>
        </div>
      );
    },
    [updatingGroupPhotos]
  );

  const newGroupBtnRef = useRef(null);

  const editBtnRef = useRef(null);

  const unreadBtnRef = useRef(null);

  const navigate = useNavigate();

  const location = useLocation();

  // Add state for filter modal

  const [showFilterModal, setShowFilterModal] = useState(false);

  const filterBtnRef = useRef(null);

  const filterModalRef = useRef(null);

  const [filterModalPosition, setFilterModalPosition] = useState({
    x: 0,

    y: 0,
  });

  const [currentFilter, setCurrentFilter] = useState(() => {
    try {
      return localStorage.getItem("sidebarCurrentFilter") || "all";
    } catch {
      return "all";
    }
  });

  // Persist filter so navigation to ChatWindow doesn't reset the sidebar
  useEffect(() => {
    try {
      localStorage.setItem("sidebarCurrentFilter", currentFilter);
    } catch {}
  }, [currentFilter]);

  const [groupMode, setGroupMode] = useState(false);

  const [selectedGroupUsers, setSelectedGroupUsers] = useState([]);

  const [showGroupCancelModal, setShowGroupCancelModal] = useState(false);

  const [groupStep, setGroupStep] = useState(1); // 1: select users, 2: group details

  const [groupIcon, setGroupIcon] = useState(null); // { file, url }

  const [groupName, setGroupName] = useState("");

  const groupIconInputRef = useRef(null);

  // State for tracking group creation loading
  const [isCreatingGroup, setIsCreatingGroup] = useState(false);

  const muteSubmenuRef = useRef(null);

  // Add state for context menu

  const [showContextMenu, setShowContextMenu] = useState(false);

  const [contextMenuPosition, setContextMenuPosition] = useState({
    x: 0,

    y: 0,
  });

  const [selectedChatForContext, setSelectedChatForContext] = useState(null);
  const [showMuteSubmenu, setShowMuteSubmenu] = useState(false);
  const [muteSubmenuPosition, setMuteSubmenuPosition] = useState({
    x: 0,
    y: 0,
  });

  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [forceUpdate, setForceUpdate] = useState(0);

  // Chat requests state
  const [chatRequests, setChatRequests] = useState([]);
  const [isLoadingRequests, setIsLoadingRequests] = useState(false);

  // Track last created group to prevent duplicate toasts
  const lastCreatedGroupRef = useRef(null);

  const { darkMode } = useTheme();

  const { accessChat, currentUser: chatUser } = useChatContext();

  const { getUserStatus: getReduxUserStatus } = useUserStatus();

  // Load chat requests from backend API
  const loadChatRequests = async (forceRefresh = false) => {
    try {
      setIsLoadingRequests(true);
      // console.log("📡 Loading chat requests from backend...", { forceRefresh });

      // Request ONLY new chat requests (previous flow)
      // Add cache-busting parameter if force refresh is requested
      const response = await messageService.getChatHeadListing({
        onlyNewRequest: true,
        forceRefresh: forceRefresh ? Date.now() : undefined,
      });

      if (response.success && response.data) {
        // Some backends may return requests in different keys; prefer newRequestChats
        const { newRequestChats, requests, chatRequests } = response.data;
        const source = newRequestChats || requests || chatRequests || [];
        // console.log("📡 Chat requests loaded:", source);

        // Transform the backend data to match our frontend format
        const transformedRequests = source.map((request) => {
          // Get the other user (not the current user)
          const otherUser = request.users.find(
            (user) => user._id !== chatUser?._id
          );

          return {
            _id: request._id,
            chatHeadId: request._id,
            name:
              otherUser?.userInfo?.firstName && otherUser?.userInfo?.lastName
                ? `${otherUser.userInfo.firstName} ${otherUser.userInfo.lastName}`.trim()
                : otherUser?.email || "Unknown User",
            to: otherUser?._id,
            participants: request.users.map((u) => u._id),
            isRequest: true,
            profileImage:
              otherUser?.userInfo?.profileImage || otherUser?.avatar || null,
            requestedBy: request.createdBy?._id,
            createdAt: request.createdAt,
            lastMessage: request.latestMessage?.message || null,
            lastMessageTime: request.latestMessage?.createdAt || null,
            unreadCount: request.unreadMessages || 0,
          };
        });

        setChatRequests(transformedRequests);
        // console.log(
        //   "✅ Chat requests transformed and set:",
        //   transformedRequests
        // );
      } else {
        // console.log("📡 No chat requests found");
        setChatRequests([]);
      }
    } catch (error) {
      console.error("❌ Failed to load chat requests:", error);
      setChatRequests([]);
    } finally {
      setIsLoadingRequests(false);
    }
  };

  // CRITICAL: Reusable function to sort chat list consistently
  // Ensures pinned chats first, then by updatedAt (most recent first)
  const sortChatList = useCallback((chats) => {
    // Safety check: ensure chats is an array
    if (!Array.isArray(chats)) {
      console.warn("⚠️ sortChatList received non-array:", chats);
      return [];
    }

    // If empty array, just return it
    if (chats.length === 0) {
      return [];
    }

    return [...chats].sort((a, b) => {
      // Pinned chats first
      const ap = a.isPinned ? 1 : 0;
      const bp = b.isPinned ? 1 : 0;
      if (ap !== bp) return bp - ap; // pinned first

      // Then by updatedAt (most recent first)
      // Use updatedAt, lastMessageTime, or createdAt as fallback
      const at = new Date(
        a.updatedAt || a.lastMessageTime || a.createdAt || 0
      ).getTime();
      const bt = new Date(
        b.updatedAt || b.lastMessageTime || b.createdAt || 0
      ).getTime();
      if (at !== bt) return bt - at; // most recent first

      // Finally by name for stable sorting
      return String(a.name || "").localeCompare(String(b.name || ""));
    });
  }, []);

  // Load chat list from backend API with live unread counts
  const loadChatListFromAPI = async (showLoading = true) => {
    try {
      if (showLoading) {
        setIsChatLoading(true);
      }
      // console.log("📡 Loading chat list from backend API...");

      const response = await messageService.getChatHeadListing();
      // console.log("📡 API Response:", response);

      if (response.success && response.data) {
        const { chatHeads, pinnedChats, newRequestChats, unreadChatHeadCount } =
          response.data;
        // console.log("📡 Chat heads loaded from API:", chatHeads);
        // console.log("📡 Pinned chats loaded from API:", pinnedChats);
        // console.log("📡 Unread chat head count:", unreadChatHeadCount);

        // CRITICAL: Validate that we have chat data
        // Ensure chatHeads and pinnedChats are arrays (even if empty)
        const safeChatHeads = Array.isArray(chatHeads) ? chatHeads : [];
        const safePinnedChats = Array.isArray(pinnedChats) ? pinnedChats : [];

        // console.log("📊 Safe chat heads count:", safeChatHeads.length);
        // console.log("📊 Safe pinned chats count:", safePinnedChats.length);

        // Store unreadChatHeadCount in localStorage for sidebar badge
        if (typeof unreadChatHeadCount === "number") {
          localStorage.setItem(
            "unreadChatHeadCount",
            String(unreadChatHeadCount)
          );
          // Dispatch event to notify sidebar
          window.dispatchEvent(
            new CustomEvent("unread-chat-head-count-updated", {
              detail: { count: unreadChatHeadCount },
            })
          );
        }

        if (Array.isArray(newRequestChats)) {
          setChatRequests(newRequestChats);
        }

        const allFromApi = [
          ...safePinnedChats.map((c) => ({ ...c, __isPinnedFromApi: true })),
          ...safeChatHeads,
        ];

        // console.log(
        //   "📊 Total chats from API (pinned + regular):",
        //   allFromApi.length
        // );

        // Get current active chat ID to clear its unread count
        const currentPath = window.location.pathname;
        const currentChatId = currentPath.startsWith("/chatwindow/")
          ? currentPath.split("/chatwindow/")[1]?.split("/")[0]
          : null;

        // Transform the backend data to match our frontend format
        const transformedChats = allFromApi.map((chatHead) => {
          // CRITICAL: Always use unreadMessages from API as source of truth
          // BUT: If this is the currently open chat, set unread count to 0
          let apiUnreadCount = chatHead.unreadMessages || 0;
          if (currentChatId && (chatHead._id === currentChatId)) {
            apiUnreadCount = 0; // User is viewing this chat, so no unread count
          }

          // Check if this is a group chat
          if (chatHead.isGroupChat) {
            return {
              _id: chatHead._id,
              chatHeadId: chatHead._id,
              name: chatHead.groupName || chatHead.chatName || "Group Chat",
              participants: chatHead.users.map((u) => u._id),
              lastMessage: chatHead.latestMessage?.message || null,
              lastMessageTime: chatHead.latestMessage?.createdAt || null,
              latestMessage: chatHead.latestMessage || null, // Store full latestMessage object
              unreadCount: apiUnreadCount,
              isOnline: false,
              isRequest: false,
              isGroup: true,
              createdAt: chatHead.createdAt,
              updatedAt: chatHead.updatedAt,
              groupPhoto:
                chatHead.groupPhoto ||
                chatHead.groupIcon ||
                chatHead.photo ||
                chatHead.image ||
                null,
              isFavorite: !!chatHead.isFavorite,
              isArchived: !!chatHead.isArchived,
              isPinned: !!chatHead.__isPinnedFromApi || !!chatHead.isPinned,
              isLeft: !!chatHead.isLeft, // Include isLeft flag from API
              // Mute state for current user
              isMuted: Array.isArray(chatHead.mute)
                ? chatHead.mute.some(
                    (m) =>
                      (m.userId === chatUser?._id ||
                        m.userId === chatUser?.id) &&
                      (!m.until || new Date(m.until) > new Date())
                  )
                : false,
              mutedUntil: (() => {
                try {
                  const entry = (chatHead.mute || []).find(
                    (m) => m.userId === (chatUser?._id || chatUser?.id)
                  );
                  return entry?.until || null;
                } catch {
                  return null;
                }
              })(),
            };
          } else {
            // Individual chat - get the other user (not the current user)
            const otherUser = chatHead.users.find(
              (user) => user._id !== chatUser?._id
            );

            return {
              _id: chatHead._id,
              chatHeadId: chatHead._id,
              name:
                otherUser?.userInfo?.firstName && otherUser?.userInfo?.lastName
                  ? `${otherUser.userInfo.firstName} ${otherUser.userInfo.lastName}`.trim()
                  : otherUser?.email || "Unknown User",
              to: otherUser?._id,
              participants: chatHead.users.map((u) => u._id),
              lastMessage: chatHead.latestMessage?.message || null,
              lastMessageTime: chatHead.latestMessage?.createdAt || null,
              latestMessage: chatHead.latestMessage || null, // Store full latestMessage object
              unreadCount: apiUnreadCount,
              isOnline: false,
              isRequest: false,
              isGroup: false,
              profileImage:
                otherUser?.userInfo?.profileImage || otherUser?.avatar || null,
              createdAt: chatHead.createdAt,
              updatedAt: chatHead.updatedAt,
              isFavorite: !!chatHead.isFavorite,
              isArchived: !!chatHead.isArchived,
              isPinned: !!chatHead.__isPinnedFromApi || !!chatHead.isPinned,
              isMuted: Array.isArray(chatHead.mute)
                ? chatHead.mute.some(
                    (m) =>
                      (m.userId === chatUser?._id ||
                        m.userId === chatUser?.id) &&
                      (!m.until || new Date(m.until) > new Date())
                  )
                : false,
              mutedUntil: (() => {
                try {
                  const entry = (chatHead.mute || []).find(
                    (m) => m.userId === (chatUser?._id || chatUser?.id)
                  );
                  return entry?.until || null;
                } catch {
                  return null;
                }
              })(),
            };
          }
        });

        // CRITICAL: Ensure transformedChats is an array (safety check)
        if (!Array.isArray(transformedChats)) {
          console.error(
            "❌ transformedChats is not an array:",
            transformedChats
          );
          setChatList([]);
          try {
            localStorage.setItem("chatList", JSON.stringify([]));
          } catch {}
          return;
        }

        // console.log("📊 Transformed chats count:", transformedChats.length);

        // CRITICAL: Merge with local state to preserve most recent updatedAt
        // This ensures chats that just received messages stay at top even if backend hasn't updated yet
        setChatList((prevChatList) => {
          // Ensure prevChatList is an array (safety check)
          const safePrevChatList = Array.isArray(prevChatList)
            ? prevChatList
            : [];

          // Create a map of existing chats by ID for quick lookup
          const existingChatsMap = new Map();
          safePrevChatList.forEach((chat) => {
            const id = chat._id || chat.chatHeadId;
            if (id) {
              existingChatsMap.set(id, chat);
            }
          });

          // Get current active chat ID to clear its unread count during merge
          const currentPathForMerge = window.location.pathname;
          const currentChatIdForMerge = currentPathForMerge.startsWith("/chatwindow/")
            ? currentPathForMerge.split("/chatwindow/")[1]?.split("/")[0]
            : null;

          // Merge API data with local state, preserving most recent updatedAt
          // CRITICAL: Always use API's unreadMessages as the source of truth for unread counts
          const mergedChats = transformedChats.map((apiChat) => {
            const id = apiChat._id || apiChat.chatHeadId;
            const existingChat = existingChatsMap.get(id);

            if (existingChat) {
              // Compare timestamps - ALWAYS use the more recent one
              // This ensures that once a chat moves to top (with recent updatedAt), it stays at top
              // until a NEW message comes in (which would have a more recent updatedAt from API)
              const existingTime = new Date(
                existingChat.updatedAt || existingChat.lastMessageTime || 0
              ).getTime();
              const apiTime = new Date(apiChat.updatedAt || 0).getTime();

              // CRITICAL: Always prefer the more recent timestamp, regardless of time window
              // If local updatedAt is more recent, use it (chat stays at top)
              // If API updatedAt is more recent, use it (new message came in)
              // CRITICAL: Always use API's unreadMessages as the source of truth for unread counts
              // This prevents local state from showing incorrect counts (e.g., total messages instead of unread)
              // BUT: If this is the currently open chat, set unread count to 0
              let apiUnreadCount = apiChat.unreadCount; // This comes from chatHead.unreadMessages
              if (currentChatIdForMerge && (id === currentChatIdForMerge)) {
                apiUnreadCount = 0; // User is viewing this chat, so no unread count
              }
              const localUnreadCount = existingChat.unreadCount || 0;

              // CRITICAL: If local chat has unreadCount: 0, preserve it unless API has newer messages
              // This handles the case where user read messages but API hasn't updated yet
              let finalUnreadCount = apiUnreadCount;
              
              // If this is the currently active chat, always use 0
              if (currentChatIdForMerge && (id === currentChatIdForMerge)) {
                finalUnreadCount = 0;
              }
              // If local has 0 and API has > 0, check if API has newer messages
              else if (localUnreadCount === 0 && apiUnreadCount > 0) {
                // If API's updatedAt is more recent, new messages came in - use API count
                // If local updatedAt is same or more recent, API hasn't updated yet - preserve 0
                if (apiTime > existingTime) {
                  // API has newer messages - use API count
                  finalUnreadCount = apiUnreadCount;
                } else {
                  // API hasn't updated yet or no new messages - preserve 0
                  finalUnreadCount = 0;
                }
              }

              // Log when there's a mismatch for debugging
              if (finalUnreadCount !== apiUnreadCount && localUnreadCount === 0) {
                const chatName = apiChat.name || existingChat.name || "Unknown";
                // console.log(
                //   `⚠️ Unread count mismatch for ${chatName}:`,
                //   `Local=${localUnreadCount}, API=${apiUnreadCount}. Using API value.`
                // );
              }

              if (existingTime > apiTime) {
                // Local is more recent - preserve it to keep chat at top
                // BUT: Always use API's unreadMessages as source of truth for unread count
                // (unless chat is currently open or was marked as read, then use 0)
                return {
                  ...apiChat,
                  updatedAt: existingChat.updatedAt,
                  lastMessageTime:
                    existingChat.lastMessageTime || apiChat.lastMessageTime,
                  // Preserve local lastMessage if it exists, otherwise use API's
                  lastMessage: existingChat.lastMessage || apiChat.lastMessage,
                  // Use final unread count (preserves 0 if chat was read)
                  unreadCount: finalUnreadCount,
                };
              } else if (apiTime > existingTime) {
                // API is more recent - use API's data (new message came in)
                return {
                  ...apiChat,
                  // API has more recent data, so use it (including unreadCount from unreadMessages)
                  // BUT: If chat is currently open or was marked as read, use 0
                  lastMessageTime: apiChat.lastMessageTime,
                  unreadCount: finalUnreadCount,
                  _previousApiUnreadCount: apiUnreadCount, // Track for next merge
                };
              } else {
                // Timestamps are equal - merge both, but always use API's unread count
                return {
                  ...apiChat,
                  // Keep API's updatedAt since they're equal
                  lastMessage: existingChat.lastMessage || apiChat.lastMessage,
                  lastMessageTime:
                    existingChat.lastMessageTime || apiChat.lastMessageTime,
                  // Use final unread count (preserves 0 if chat was read)
                  unreadCount: finalUnreadCount,
                };
              }
            }

            // For new chats from API, also check if it's the currently open chat
            if (currentChatIdForMerge && (id === currentChatIdForMerge)) {
              return { ...apiChat, unreadCount: 0 };
            }

            return apiChat;
          });

          // Add any local chats that aren't in API response (shouldn't happen, but safety)
          const apiChatIds = new Set(
            mergedChats.map((c) => c._id || c.chatHeadId).filter(Boolean)
          );
          safePrevChatList.forEach((chat) => {
            const id = chat._id || chat.chatHeadId;
            if (id && !apiChatIds.has(id)) {
              mergedChats.push(chat);
            }
          });

          // Use reusable sorting function for consistency
          // CRITICAL: Always ensure we return an array, even if empty
          const sorted =
            Array.isArray(mergedChats) && mergedChats.length > 0
              ? sortChatList(mergedChats)
              : mergedChats; // If empty, just return empty array (no need to sort)

          // Save to localStorage for offline support
          try {
            localStorage.setItem("chatList", JSON.stringify(sorted));
            // console.log(
            //   "✅ Chat list updated with live unread counts:",
            //   sorted.length,
            //   "chats"
            // );
          } catch (error) {
            // console.error(
            //   "❌ Failed to save chat list to localStorage:",
            //   error
            // );
          }

          return sorted;
        });
      } else {
        // console.log("📡 No chat heads found, falling back to localStorage");
        loadChatListFromLocalStorage();
      }
    } catch (error) {
      // console.error("❌ Failed to load chat list from API:", error);
      // console.log("📂 Falling back to localStorage");
      loadChatListFromLocalStorage();
    } finally {
      setIsChatListLoaded(true);
      setIsChatLoading(false);
      setIsInitialLoad(false);
    }
  };

  // Load chat list from localStorage (fallback)
  const loadChatListFromLocalStorage = () => {
    try {
      const savedChatList = localStorage.getItem("chatList");

      if (savedChatList) {
        const parsed = JSON.parse(savedChatList);
        const sanitized = Array.isArray(parsed) ? parsed.filter(Boolean) : [];
        // Note: Unread counts from localStorage may be stale
        // They will be corrected when API refreshes
        setChatList(sanitized);
        // console.log(
        //   "📂 Loaded chat list from localStorage:",
        //   sanitized.length,
        //   "chats"
        // );
      } else {
        setChatList([]);
      }
    } catch (error) {
      console.error("❌ Failed to load chat list from localStorage:", error);
      setChatList([]);
    }
  };

  // Main load function that tries API first, then localStorage
  const loadChatList = (showLoading = true) => {
    loadChatListFromAPI(showLoading);
  };

  // External filter setter from MiniSidebar
  useEffect(() => {
    const handleSetFilter = (e) => {
      const f = e?.detail?.filter;
      if (typeof f === "string") setCurrentFilter(f);
    };
    window.addEventListener("set-sidebar-filter", handleSetFilter);
    return () =>
      window.removeEventListener("set-sidebar-filter", handleSetFilter);
  }, []);

  // Update selected user when URL changes (when navigating to a chat)
  // Also clear unread count for the active chat and mark as read via API

  useEffect(() => {
    const currentPath = location.pathname;

    const chatWindowMatch = currentPath.match(/\/chatwindow\/(.+)/);

    if (chatWindowMatch) {
      const chatHeadIdFromUrl = chatWindowMatch[1]?.split("/")[0]; // Get chatHeadId (first part)

      // Find the chat associated with this chatHeadId
      const chat = chatList.find(
        (c) => c._id === chatHeadIdFromUrl || c.chatHeadId === chatHeadIdFromUrl
      );

      if (chat) {
        setSelectedUserId(chat.to);
        
        // Clear unread count when user navigates to this chat (they can see messages now)
        if (chat.unreadCount > 0) {
          // Call API to mark messages as read (this updates the backend)
          messageService.markAsRead(chatHeadIdFromUrl)
            .then(() => {
              console.log("✅ Messages marked as read via API for chat:", chatHeadIdFromUrl);
            })
            .catch((markReadError) => {
              console.error("❌ Failed to mark messages as read:", markReadError);
              // Continue even if API call fails - still update local state
            });

          setChatList((prev) =>
            prev.map((c) =>
              c._id === chatHeadIdFromUrl || c.chatHeadId === chatHeadIdFromUrl
                ? { ...c, unreadCount: 0 }
                : c
            )
          );
          
          // Update localStorage
          try {
            const savedChatList = localStorage.getItem("chatList");
            if (savedChatList) {
              const list = JSON.parse(savedChatList);
              const updated = Array.isArray(list)
                ? list.map((c) =>
                    c && (c._id === chatHeadIdFromUrl || c.chatHeadId === chatHeadIdFromUrl)
                      ? { ...c, unreadCount: 0 }
                      : c
                  )
                : list;
              localStorage.setItem("chatList", JSON.stringify(updated));
            }
          } catch (error) {
            console.error("❌ Failed to update localStorage:", error);
          }
        }
      }
    }
  }, [location.pathname, chatList]);

  const loadAllUsers = async () => {
    try {
      setLoadingUsers(true);

      const response = await userService.getAllUsers();

      // console.log("📡 getAllUsers API response:", response);

      // Extract users from the response - handle multiple possible response structures
      let usersArray = [];

      if (response) {
        // Try different response structures
        if (Array.isArray(response)) {
          usersArray = response;
        } else if (response.success && Array.isArray(response.message)) {
          usersArray = response.message;
        } else if (response.success && Array.isArray(response.data)) {
          usersArray = response.data;
        } else if (Array.isArray(response.data)) {
          usersArray = response.data;
        } else if (Array.isArray(response.message)) {
          usersArray = response.message;
        } else if (response.data && Array.isArray(response.data.message)) {
          usersArray = response.data.message;
        } else if (response.data && Array.isArray(response.data.data)) {
          usersArray = response.data.data;
        }
      }

      // console.log("📡 Extracted users array:", usersArray.length, "users");

      // Transform the data to match the expected format
      const transformedUsers = usersArray
        .filter((user) => user && (user._id || user.id)) // Filter out invalid users
        .map((user) => ({
          _id: user._id || user.id, // Keep _id for socket operations
          id: user._id || user.id,
          username:
            `${user.userInfo?.firstName || ""} ${
              user.userInfo?.lastName || ""
            }`.trim() || user.email,
          firstName: user.userInfo?.firstName || "",
          lastName: user.userInfo?.lastName || "",
          email: user.email,
          initials: (
            user.userInfo?.firstName?.[0] ||
            user.userInfo?.lastName?.[0] ||
            user.email?.[0] ||
            "U"
          ).toUpperCase(),
          avatar: user.userInfo?.profileImage || null,
          status: user.status || "Active",
          // Preserve userInfo for mention functionality
          userInfo: user.userInfo || {},
        }));

      // console.log("✅ Transformed users:", transformedUsers.length, "users");

      setAllUsers(transformedUsers);

      // Save to localStorage for ChatWindow to access
      try {
        localStorage.setItem("allUsers", JSON.stringify(transformedUsers));
        // console.log(
        //   "💾 All users saved to localStorage:",
        //   transformedUsers.length,
        //   "users"
        // );
      } catch (error) {
        // console.error("❌ Failed to save all users to localStorage:", error);
      }
    } catch (error) {
      // console.error("❌ Failed to load users:", error);
      setAllUsers([]);
    } finally {
      setLoadingUsers(false);
    }
  };

  // Load chat list from localStorage on component mount (single source of truth)

  useEffect(() => {
    // Only call API if we don't have chat list data in localStorage
    if (chatList.length === 0) {
      // console.log("📡 No cached chat list, loading from API...");
      loadChatList();
    } else {
      // console.log("📱 Using cached chat list, skipping API call");
      setIsChatListLoaded(true);
      setIsChatLoading(false);
      setIsInitialLoad(false);
    }
  }, []);

  // Listen for chat deletion events
  useEffect(() => {
    const handleChatDeleted = (event) => {
      // console.log("📡 Chat deleted event received:", event.detail);
      if (event.detail.success) {
        // Refresh chat list when a chat is deleted without showing loading
        loadChatList(false);
      }
    };

    const handleChatListUpdated = () => {
      // console.log(
      //   "📡 Chat list updated event received - checking if update is needed"
      // );
      const now = Date.now();
      // Only update if it's been more than 5 seconds since last update
      // This prevents excessive refreshes while still allowing necessary updates
      if (now - lastChatListUpdate > 5000) {
        // console.log("📡 Updating chat list after 5+ seconds");
        setLastChatListUpdate(now);
        // Don't show loading spinner when updating chat list
        loadChatList(false);
      } else {
        // console.log("📡 Skipping chat list update - too recent");
      }
    };

    const handleChatDeletedImmediate = (event) => {
      // console.log("📡 Chat deleted immediate event received:", event.detail);
      if (event.detail.success) {
        // Force reload the chat list immediately without showing loading
        loadChatList(false);
      }
    };

    const handleRequestsUpdated = () => {
      // console.log(
      //   "📡 Requests updated event received - refreshing chat requests"
      // );
      loadChatRequests();
    };

    const handleForceReloadRequests = () => {
      // console.log(
      //   "🔄 Force reload requests event received - immediately refreshing chat requests"
      // );
      loadChatRequests(true); // Force refresh with cache-busting
    };

    const handleChatDeletedByOtherUser = (event) => {
      // console.log(
      //   "📡 BigSidebar: Chat deleted by other user event received:",
      //   event.detail
      // );
      const { chatHeadId, success } = event.detail;

      if (success && chatHeadId) {
        // Remove the chat from local storage
        const savedChatList = localStorage.getItem("chatList");
        if (savedChatList) {
          const chatList = JSON.parse(savedChatList);
          const updatedList = chatList.filter(
            (chat) =>
              chat._id !== chatHeadId &&
              chat.chatHeadId !== chatHeadId &&
              chat.id !== chatHeadId
          );
          localStorage.setItem("chatList", JSON.stringify(updatedList));
          // console.log(
          //   "💾 Updated localStorage chat list after other user deletion"
          // );
        }

        // Update local state
        setChatList((prevChatList) => {
          const updatedList = prevChatList.filter(
            (chat) =>
              chat._id !== chatHeadId &&
              chat.chatHeadId !== chatHeadId &&
              chat.id !== chatHeadId
          );
          // console.log(
          //   "🔄 Updated chat list state after other user deletion:",
          //   updatedList.length,
          //   "chats remaining"
          // );
          return updatedList;
        });

        // Force re-render
        setForceUpdate((prev) => prev + 1);
      }
    };

    // Also listen for confirmed deletion events from our own action
    const handleChatHeadDeleted = (event) => {
      const { chatHeadId } = event.detail || {};
      if (!chatHeadId) return;
      // Remove from local storage and state
      const saved = localStorage.getItem("chatList");
      if (saved) {
        try {
          const list = JSON.parse(saved) || [];
          const updated = list.filter(
            (c) => c && c._id !== chatHeadId && c.chatHeadId !== chatHeadId
          );
          localStorage.setItem("chatList", JSON.stringify(updated));
        } catch {}
      }
      setChatList((prev) =>
        prev.filter(
          (c) => c && c._id !== chatHeadId && c.chatHeadId !== chatHeadId
        )
      );
    };

    // Listen for message forward events to refresh chat list
    const handleMessageForwarded = (event) => {
      // console.log(
      //   "📡 BigSidebar: Message forwarded event received:",
      //   event.detail
      // );
      const { success, targetChatHeads } = event.detail || {};

      if (
        success &&
        Array.isArray(targetChatHeads) &&
        targetChatHeads.length > 0
      ) {
        // console.log(
        //   "🔄 BigSidebar: Refreshing chat list after message forward...",
        //   { targetChatHeads }
        // );
        // Refresh chat list to show updated last message and unread counts
        loadChatList(false); // Don't show loading spinner
      }
    };

    // Listen for chat marked as read event (from ChatWindow)
    const handleChatMarkedAsRead = (event) => {
      const { chatHeadId, unreadCount } = event.detail || {};
      if (chatHeadId) {
        console.log("📡 Chat marked as read event received:", { chatHeadId, unreadCount });
        // Update chat list to reflect 0 unread count
        setChatList((prev) =>
          prev.map((c) =>
            c && (c._id === chatHeadId || c.chatHeadId === chatHeadId)
              ? { ...c, unreadCount: 0 }
              : c
          )
        );
        
        // Update localStorage
        try {
          const savedChatList = localStorage.getItem("chatList");
          if (savedChatList) {
            const list = JSON.parse(savedChatList);
            const updated = Array.isArray(list)
              ? list.map((c) =>
                  c && (c._id === chatHeadId || c.chatHeadId === chatHeadId)
                    ? { ...c, unreadCount: 0 }
                    : c
                )
              : list;
            localStorage.setItem("chatList", JSON.stringify(updated));
          }
        } catch (error) {
          console.error("❌ Failed to update localStorage:", error);
        }
      }
    };

    window.addEventListener("chat-deleted", handleChatDeleted);
    window.addEventListener("chat-list-updated", handleChatListUpdated);
    window.addEventListener(
      "chat-deleted-immediate",
      handleChatDeletedImmediate
    );
    window.addEventListener("requests-updated", handleRequestsUpdated);
    window.addEventListener("force-reload-requests", handleForceReloadRequests);
    window.addEventListener(
      "chat-deleted-by-other-user",
      handleChatDeletedByOtherUser
    );
    window.addEventListener("chat-head-deleted", handleChatHeadDeleted);
    window.addEventListener("message-forwarded", handleMessageForwarded);
    window.addEventListener("chat-marked-as-read", handleChatMarkedAsRead);

    return () => {
      window.removeEventListener("chat-deleted", handleChatDeleted);
      window.removeEventListener("chat-list-updated", handleChatListUpdated);
      window.removeEventListener(
        "chat-deleted-immediate",
        handleChatDeletedImmediate
      );
      window.removeEventListener("requests-updated", handleRequestsUpdated);
      window.removeEventListener(
        "force-reload-requests",
        handleForceReloadRequests
      );
      window.removeEventListener(
        "chat-deleted-by-other-user",
        handleChatDeletedByOtherUser
      );
      window.removeEventListener("chat-head-deleted", handleChatHeadDeleted);
      window.removeEventListener("message-forwarded", handleMessageForwarded);
      window.removeEventListener("chat-marked-as-read", handleChatMarkedAsRead);
    };
  }, [loadChatList, loadChatRequests]);

  // Listen for socket events related to chat request acceptance
  useEffect(() => {
    const handleAcceptRequestResponse = (data) => {
      // console.log("📡 Received on_accept_request response:", data);
      if (data.status) {
        // Request was accepted successfully, reload chat requests
        // console.log("✅ Chat request accepted, reloading requests...");
        loadChatRequests(true); // Force refresh
      }
    };

    // Listen for socket events
    const socket = window.socketService?.socket;
    if (socket) {
      socket.on("on_accept_request", handleAcceptRequestResponse);

      return () => {
        socket.off("on_accept_request", handleAcceptRequestResponse);
      };
    } else {
      // If socket not available on window, try to get it from socketService import
      import("../../services/socketService").then(
        ({ default: socketService }) => {
          if (socketService.socket) {
            socketService.socket.on(
              "on_accept_request",
              handleAcceptRequestResponse
            );
          }
        }
      );
    }
  }, [loadChatRequests]);

  // Store loadChatListFromAPI in a ref to access latest version without dependency issues
  const loadChatListFromAPIRef = useRef(loadChatListFromAPI);

  // Update ref when function changes
  useEffect(() => {
    loadChatListFromAPIRef.current = loadChatListFromAPI;
  }, [loadChatListFromAPI]);

  // Listen for new messages to update unread counts in real-time
  useEffect(() => {
    const processIncoming = (payload) => {
      // Payload may be a message object or wrapped in {status,data}
      const msg = payload?.data || payload || {};
      const chatId = msg.chatHeadId;
      const senderId =
        (msg.senderId && (msg.senderId._id || msg.senderId)) || msg.senderId;
      
      // CRITICAL: Validate chatHeadId before processing
      // This prevents creating chat heads with invalid IDs or loading states
      if (!chatId || typeof chatId !== "string" || chatId.trim() === "") {
        console.warn(
          "⚠️ processIncoming: Invalid or missing chatHeadId, skipping:",
          { chatId, messageId: msg._id, senderId }
        );
        return;
      }

      setChatList((prev) => {
        // If chat already exists, update unread counts only
        const exists = (prev || []).some(
          (c) => c && (c._id === chatId || c.chatHeadId === chatId)
        );

        if (exists) {
          const updated = prev.map((chat) => {
            const id = chat._id || chat.chatHeadId;
            if (id === chatId) {
              // CRITICAL: Always update updatedAt to current time when message is sent/received
              // This ensures the chat moves to top immediately, regardless of backend timestamp
              const currentTime = new Date().toISOString();
              const messageText =
                typeof msg.message === "string"
                  ? msg.message
                  : msg.text || chat.lastMessage;
              
              // Update latestMessage object - IMPORTANT: Always use the NEW message's threadRootId
              // If new message has threadRootId, use it; if not, explicitly set to null
              const updatedLatestMessage = {
                _id: msg._id || msg.id || msg.messageId,
                message: messageText,
                createdAt: msg.createdAt || msg.timestamp || currentTime,
                senderId: msg.senderId || msg.sender?._id,
                messageType: msg.messageType || msg.type,
                // CRITICAL: Only set threadRootId if the NEW message has it, otherwise set to null
                // This ensures we don't keep an old threadRootId from a previous message
                threadRootId: msg.threadRootId || null,
              };

              const updatedChat = {
                ...chat,
                // Update last message and timestamp
                lastMessage: messageText,
                lastMessageTime: msg.createdAt || msg.timestamp || currentTime,
                // Update full latestMessage object to preserve threadRootId
                latestMessage: updatedLatestMessage,
                // Always use current time for updatedAt to ensure proper sorting
                // Backend might not update updatedAt immediately, so we use current time
                updatedAt: currentTime,
              };

              // If the chat is open, keep unread at 0
              const currentPath = window.location.pathname;
              const openChatId = currentPath.startsWith("/chatwindow/")
                ? currentPath.split("/chatwindow/")[1]?.split("/")[0]
                : null;
              if (openChatId === id || openChatId === chatId) {
                return { ...updatedChat, unreadCount: 0 };
              }
              // Only increment for messages not from the current user
              if (senderId && senderId !== chatUser?._id) {
                return {
                  ...updatedChat,
                  unreadCount: (chat.unreadCount || 0) + 1,
                };
              }
              return updatedChat;
            }
            return chat;
          });

          // Re-sort using reusable sorting function for consistency
          const sorted = sortChatList(updated);

          // Persist updated and sorted chat list
          try {
            localStorage.setItem("chatList", JSON.stringify(sorted));
          } catch {}

          return sorted;
        }

        // Chat doesn't exist yet → create a new chat head immediately
        // CRITICAL: Only create new chat head if we have valid sender information
        // This prevents creating chat heads with "User" name (loading state)
        
        // Determine other participant and display name
        const otherUserId =
          senderId && senderId !== chatUser?._id
            ? senderId
            : Array.isArray(msg.participants)
            ? msg.participants.find((p) => p && p !== chatUser?._id)
            : undefined;

        const senderInfo =
          msg.senderId && typeof msg.senderId === "object" ? msg.senderId : {};
        const info = senderInfo.userInfo || {};
        const composedName =
          (msg.chatName && String(msg.chatName).trim()) ||
          (info.firstName && info.lastName
            ? `${info.firstName} ${info.lastName}`.trim()
            : info.firstName || info.lastName) ||
          senderInfo.username ||
          senderInfo.email ||
          null; // Use null instead of "User" to detect incomplete data

        // CRITICAL: Don't create chat head if:
        // 1. Message is from current user (shouldn't create new chat for own messages)
        // 2. No valid sender information (composedName is null/empty)
        // 3. No valid otherUserId (can't identify the other participant)
        if (senderId === chatUser?._id) {
          // Message from current user - don't create new chat head
          // The chat should already exist or will be created when user sends message
          console.warn(
            "⚠️ processIncoming: Message from current user, skipping chat head creation:",
            { chatId, senderId }
          );
          return prev;
        }

        if (!composedName || composedName.trim() === "") {
          // No valid name - don't create chat head with incomplete data
          console.warn(
            "⚠️ processIncoming: No valid sender name, skipping chat head creation:",
            { chatId, senderId, composedName }
          );
          return prev;
        }

        if (!otherUserId && !senderId) {
          // Can't identify the other participant - don't create chat head
          console.warn(
            "⚠️ processIncoming: Cannot identify other participant, skipping chat head creation:",
            { chatId, senderId, otherUserId }
          );
          return prev;
        }

        const currentTime = new Date().toISOString();
        const messageTime = msg.createdAt || msg.timestamp || currentTime;
        const messageText =
          typeof msg.message === "string" ? msg.message : msg.text || null;
        
        // Create latestMessage object with threadRootId if present
        const latestMessage = {
          _id: msg._id || msg.id || msg.messageId,
          message: messageText,
          createdAt: messageTime,
          senderId: senderId || msg.sender?._id,
          messageType: msg.messageType || msg.type,
          ...(msg.threadRootId && { threadRootId: msg.threadRootId }),
        };

        const newChat = {
          _id: chatId,
          chatHeadId: chatId,
          name: composedName,
          to: otherUserId || senderId || null,
          participants: [chatUser?._id, otherUserId || senderId].filter(
            Boolean
          ),
          lastMessage: messageText,
          lastMessageTime: messageTime,
          latestMessage: latestMessage, // Store full latestMessage object
          unreadCount: 1, // first unread for this new thread
          isOnline: false,
          isRequest: false,
          updatedAt: currentTime, // Set updatedAt to current time for proper sorting
        };

        const updated = [newChat, ...(prev || [])];

        // Sort the updated list to ensure proper order
        const sorted = sortChatList(updated);

        // Persist and notify rest of app so other panes refresh
        try {
          localStorage.setItem("chatList", JSON.stringify(sorted));
          window.dispatchEvent(new Event("chat-list-updated"));
        } catch {}

        return sorted;
      });
    };

    // Wrapper for new_message event
    const handleNewMessage = (payload) => {
      processIncoming(payload);
    };

    // Wrapper for on_receive event - refreshes chat list after processing
    const handleOnReceive = (payload) => {
      processIncoming(payload);
      // CRITICAL: Don't immediately refresh from API as it might overwrite our sorted list
      // The processIncoming function already updates and sorts the list correctly
      // We only refresh from API after a delay to sync unread counts and other metadata
      // The merge logic in loadChatListFromAPI will preserve our local updatedAt if it's more recent
      // console.log(
      //   "🔄 Will refresh chat list from API after on_receive event..."
      // );
      // Use a longer delay to allow backend to update updatedAt timestamp
      // But the local update from processIncoming already moved the chat to top
      setTimeout(() => {
        loadChatListFromAPIRef.current(false).catch((error) => {
          // console.error(
          //   "❌ Failed to refresh chat list after on_receive:",
          //   error
          // );
        });
      }, 2000); // Increased to 2 seconds to allow backend to update
    };

    // Handle group creation success (for creator)
    const handleNewGroupCreated = (response) => {
      // console.log("📡 Group created successfully (creator):", response);

      if (response && response.status && response.data) {
        const { group, systemMessage } = response.data;

        // Check if we've already processed this group (prevent duplicate toasts)
        const groupId = group._id;
        if (lastCreatedGroupRef.current === groupId) {
          // console.log(
          //   "⚠️ Group already processed, skipping duplicate handling"
          // );
          return;
        }

        // Mark this group as processed IMMEDIATELY before any async operations
        // This prevents multiple handlers from processing the same group
        lastCreatedGroupRef.current = groupId;
        // Clear the ref after 5 seconds to allow handling if group is created again
        setTimeout(() => {
          if (lastCreatedGroupRef.current === groupId) {
            lastCreatedGroupRef.current = null;
          }
        }, 5000);

        // Clear creating state
        setIsCreatingGroup(false);

        // Transform group data to match chat list format
        const newGroup = {
          _id: group._id,
          chatHeadId: group._id,
          name: group.groupName || group.chatName || "Group Chat",
          participants: Array.isArray(group.users)
            ? group.users.map((u) => u._id || u.id || u)
            : [],
          lastMessage: systemMessage?.message || null,
          lastMessageTime: systemMessage?.createdAt || group.updatedAt || null,
          unreadCount: 0,
          isOnline: false,
          isRequest: false,
          isGroup: true,
          createdAt: group.createdAt,
          updatedAt: group.updatedAt,
          groupPhoto:
            group.groupPhoto || group.groupIcon || group.image || null,
        };

        // Add to chat list (prevent duplicates)
        setChatList((prev) => {
          const exists = prev.some(
            (chat) =>
              chat._id === newGroup._id || chat.chatHeadId === newGroup._id
          );
          if (exists) {
            return prev.map((chat) =>
              chat._id === newGroup._id || chat.chatHeadId === newGroup._id
                ? newGroup
                : chat
            );
          }
          return [newGroup, ...prev];
        });

        // Update localStorage
        try {
          const savedChatList = localStorage.getItem("chatList");
          let list = [];
          try {
            list = savedChatList ? JSON.parse(savedChatList) : [];
          } catch {}

          const existsInStorage = list.some(
            (chat) =>
              chat &&
              (chat._id === newGroup._id || chat.chatHeadId === newGroup._id)
          );
          if (!existsInStorage) {
            list.unshift(newGroup);
            localStorage.setItem("chatList", JSON.stringify(list));
          }
        } catch (error) {
          console.error("❌ Failed to update localStorage:", error);
        }

        // Show success message (only once) - use toastId to prevent duplicates
        const toastId = `group-created-${groupId}`;
        toast.success("Group created successfully!", {
          toastId: toastId,
        });

        // Reset state and close modal
        setGroupMode(false);
        setGroupStep(1);
        setSelectedGroupUsers([]);
        setGroupIcon(null);
        setGroupName("");
        setShowNewChat(false);

        // Navigate to the new group chat
        navigate(`/chatwindow/${group._id}`);

        // Refresh chat list from API to ensure consistency with backend
        // console.log("🔄 Refreshing chat list from API after group creation...");
        loadChatListFromAPI(false).catch((error) => {
          // console.error("❌ Failed to refresh chat list from API:", error);
        });

        // Trigger refresh for all listeners
        window.dispatchEvent(new Event("chat-list-updated"));
      }
    };

    // Handle group creation error
    const handleGroupCreationError = (errorData) => {
      console.error("❌ Group creation error:", errorData);
      const errorMessage = errorData?.message || "Failed to create group";
      toast.error(errorMessage);

      // Clear creating state on error
      setIsCreatingGroup(false);

      // Reset state on error (keep modal open so user can retry)
      // Don't reset group mode/step/selected users to allow user to fix and retry
    };

    // Handle refresh chat list event (for all members including creator)
    const handleRefreshChatList = (data) => {
      // console.log("📡 Refresh chat list event received:", data);

      if (data && data.action === "add" && data.chatHead) {
        const chatHead = data.chatHead;
        const groupId = chatHead._id;

        // If we've already handled this group via group_created event, skip duplicate handling
        if (lastCreatedGroupRef.current === groupId) {
          // console.log(
          //   "⚠️ Group already processed via group_created, skipping refresh_chat_list handler"
          // );
          return;
        }

        // Transform chat head to match chat list format
        const newGroup = {
          _id: chatHead._id,
          chatHeadId: chatHead._id,
          name: chatHead.groupName || chatHead.chatName || "Group Chat",
          participants: Array.isArray(chatHead.users)
            ? chatHead.users.map((u) => u._id || u.id || u)
            : [],
          lastMessage: chatHead.latestMessage?.message || null,
          lastMessageTime: chatHead.latestMessage?.createdAt || null,
          latestMessage: chatHead.latestMessage || null, // Store full latestMessage object
          unreadCount: 0,
          isOnline: false,
          isRequest: false,
          isGroup: true,
          createdAt: chatHead.createdAt,
          updatedAt: chatHead.updatedAt,
          groupPhoto:
            chatHead.groupPhoto ||
            chatHead.groupIcon ||
            chatHead.photo ||
            chatHead.image ||
            null,
        };

        // Add to chat list (prevent duplicates)
        setChatList((prev) => {
          const exists = prev.some(
            (chat) =>
              chat &&
              (chat._id === newGroup._id || chat.chatHeadId === newGroup._id)
          );
          if (exists) {
            return prev.map((chat) =>
              chat &&
              (chat._id === newGroup._id || chat.chatHeadId === newGroup._id)
                ? newGroup
                : chat
            );
          }
          return [newGroup, ...prev];
        });

        // Update localStorage
        try {
          const savedChatList = localStorage.getItem("chatList");
          let list = [];
          try {
            list = savedChatList ? JSON.parse(savedChatList) : [];
          } catch {}

          const existsInStorage = list.some(
            (chat) =>
              chat &&
              (chat._id === newGroup._id || chat.chatHeadId === newGroup._id)
          );
          if (!existsInStorage) {
            list.unshift(newGroup);
            localStorage.setItem("chatList", JSON.stringify(list));
          }
        } catch (error) {
          console.error("❌ Failed to update localStorage:", error);
        }

        // Trigger refresh for all listeners (but don't show toast here - only in group_created handler)
        window.dispatchEvent(new Event("chat-list-updated"));
      } else if (data && data.action === "refresh") {
        // If backend sends refresh action, reload chat list from API
        loadChatListFromAPI(false);
      }
    };

    // Handle new group added notification (for other members, not creator)
    const handleNewGroupAdded = (notificationData) => {
      // console.log(
      //   "📡 New group added notification (for members):",
      //   notificationData
      // );

      if (
        notificationData &&
        notificationData.status &&
        notificationData.data
      ) {
        const { group, systemMessage } = notificationData.data;

        // Transform group data to match chat list format
        const newGroup = {
          _id: group._id,
          chatHeadId: group._id,
          name: group.groupName || group.chatName || "Group Chat",
          participants: Array.isArray(group.users)
            ? group.users.map((u) => u._id || u.id || u)
            : [],
          lastMessage: systemMessage?.message || null,
          lastMessageTime: systemMessage?.createdAt || group.updatedAt || null,
          unreadCount: 1, // Mark as unread for other members
          isOnline: false,
          isRequest: false,
          isGroup: true,
          createdAt: group.createdAt,
          updatedAt: group.updatedAt,
          groupPhoto:
            group.groupPhoto || group.groupIcon || group.image || null,
        };

        // Add to chat list (prevent duplicates)
        setChatList((prev) => {
          const exists = prev.some(
            (chat) =>
              chat &&
              (chat._id === newGroup._id || chat.chatHeadId === newGroup._id)
          );
          if (exists) {
            return prev.map((chat) =>
              chat &&
              (chat._id === newGroup._id || chat.chatHeadId === newGroup._id)
                ? newGroup
                : chat
            );
          }
          return [newGroup, ...prev];
        });

        // Update localStorage
        try {
          const savedChatList = localStorage.getItem("chatList");
          let list = [];
          try {
            list = savedChatList ? JSON.parse(savedChatList) : [];
          } catch {}

          const existsInStorage = list.some(
            (chat) =>
              chat &&
              (chat._id === newGroup._id || chat.chatHeadId === newGroup._id)
          );
          if (!existsInStorage) {
            list.unshift(newGroup);
            localStorage.setItem("chatList", JSON.stringify(list));
          }
        } catch (error) {
          console.error("❌ Failed to update localStorage:", error);
        }

        // Don't show toast for members - only creator sees toast when creating group
        // Members will just see the group appear in their chat list silently

        // Trigger refresh for all listeners
        window.dispatchEvent(new Event("chat-list-updated"));
      }
    };

    // Handle join_room event to refresh chat list and update unreadChatHeadCount
    const handleJoinRoom = (data) => {
      // console.log("📡 Join room event received:", data);
      // Refresh chat list from API to get updated unreadChatHeadCount
      if (data && data.status) {
        // console.log("🔄 Refreshing chat list after join_room event...");
        // Use a small delay to debounce rapid events
        setTimeout(() => {
          loadChatListFromAPIRef.current(false).catch((error) => {
            console.error(
              "❌ Failed to refresh chat list after join_room:",
              error
            );
          });
        }, 300); // 300ms debounce
      }
    };

    // Handle group_updated event (for real-time updates when people are added/removed/left)
    const handleGroupUpdated = (data) => {
      // console.log("📡 Group updated event received:", data);

      if (!data || !data.status || !data.data) return;

      const { chatHeadId, systemMessage } = data.data;
      const action = data.action;

      // Handle members_added action
      if (action === "members_added") {
        const { updatedChatHead, systemMessages } = data.data;

        if (chatHeadId && updatedChatHead) {
          // Transform the updated chat head to match our format
          const transformedChat = {
            _id: updatedChatHead._id,
            chatHeadId: updatedChatHead._id,
            name:
              updatedChatHead.groupName ||
              updatedChatHead.chatName ||
              "Group Chat",
            participants: Array.isArray(updatedChatHead.users)
              ? updatedChatHead.users.map((u) => u._id || u.id || u)
              : [],
            lastMessage: updatedChatHead.latestMessage?.message || null,
            lastMessageTime: updatedChatHead.latestMessage?.createdAt || null,
            latestMessage: updatedChatHead.latestMessage || null, // Store full latestMessage object
            unreadCount: 0, // Will be updated by API refresh
            isOnline: false,
            isRequest: false,
            isGroup: true,
            createdAt: updatedChatHead.createdAt,
            updatedAt: updatedChatHead.updatedAt,
            groupPhoto:
              updatedChatHead.groupPhoto ||
              updatedChatHead.groupIcon ||
              updatedChatHead.photo ||
              updatedChatHead.image ||
              null,
            isFavorite: !!updatedChatHead.isFavorite,
            isArchived: !!updatedChatHead.isArchived,
            isPinned: !!updatedChatHead.isPinned,
            isLeft: !!updatedChatHead.isLeft,
          };

          // Update chat list
          setChatList((prev) => {
            const exists = prev.some(
              (chat) =>
                chat &&
                (chat._id === chatHeadId || chat.chatHeadId === chatHeadId)
            );
            if (exists) {
              return prev.map((chat) =>
                chat &&
                (chat._id === chatHeadId || chat.chatHeadId === chatHeadId)
                  ? transformedChat
                  : chat
              );
            }
            return [transformedChat, ...prev];
          });

          // Update localStorage
          try {
            const savedChatList = localStorage.getItem("chatList");
            if (savedChatList) {
              const list = JSON.parse(savedChatList) || [];
              const exists = list.some(
                (chat) =>
                  chat &&
                  (chat._id === chatHeadId || chat.chatHeadId === chatHeadId)
              );
              const updated = exists
                ? list.map((chat) =>
                    chat &&
                    (chat._id === chatHeadId || chat.chatHeadId === chatHeadId)
                      ? transformedChat
                      : chat
                  )
                : [transformedChat, ...list];
              localStorage.setItem("chatList", JSON.stringify(updated));
            }
          } catch (error) {
            console.error("❌ Failed to update localStorage:", error);
          }

          // Trigger refresh for all listeners
          window.dispatchEvent(new Event("chat-list-updated"));

          // Dispatch event to refresh messages if system messages were created
          if (Array.isArray(systemMessages) && systemMessages.length > 0) {
            window.dispatchEvent(
              new CustomEvent("refresh-messages", {
                detail: { chatHeadId },
              })
            );
          }

          // Also refresh from API to get latest unread counts
          setTimeout(() => {
            loadChatListFromAPIRef.current(false).catch((error) => {
              console.error(
                "❌ Failed to refresh chat list after group_updated:",
                error
              );
            });
          }, 500);
        }
      }
      // Handle member_removed action
      else if (action === "member_removed" && chatHeadId) {
        // Refresh chat list from API to get updated member list
        setTimeout(() => {
          loadChatListFromAPIRef.current(false).catch((error) => {
            console.error(
              "❌ Failed to refresh chat list after member_removed:",
              error
            );
          });
        }, 300);

        // Trigger chat list update event
        window.dispatchEvent(new Event("chat-list-updated"));

        // Dispatch event to refresh messages if system message was created
        if (systemMessage) {
          window.dispatchEvent(
            new CustomEvent("refresh-messages", {
              detail: { chatHeadId },
            })
          );
        }
      }
      // Handle member_left action
      else if (action === "member_left" && chatHeadId) {
        // Refresh chat list from API to get updated member list
        setTimeout(() => {
          loadChatListFromAPIRef.current(false).catch((error) => {
            console.error(
              "❌ Failed to refresh chat list after member_left:",
              error
            );
          });
        }, 300);

        // Trigger chat list update event
        window.dispatchEvent(new Event("chat-list-updated"));

        // Dispatch event to refresh messages if system message was created
        if (systemMessage) {
          window.dispatchEvent(
            new CustomEvent("refresh-messages", {
              detail: { chatHeadId },
            })
          );
        }
      }
      // Handle group_info_updated action (group name or photo updated)
      else if (action === "group_info_updated" && chatHeadId) {
        const { groupName, groupPhoto } = data.data;

        // Update chat list in state
        setChatList((prev) => {
          return prev.map((chat) => {
            if (
              chat &&
              (chat._id === chatHeadId || chat.chatHeadId === chatHeadId)
            ) {
              const updatedChat = { ...chat };
              if (groupName !== undefined) {
                updatedChat.name = groupName;
                updatedChat.groupName = groupName;
              }
              if (groupPhoto !== undefined) {
                updatedChat.groupPhoto = groupPhoto;
                updatedChat.groupIcon = groupPhoto;
                updatedChat.image = groupPhoto;
                updatedChat.photo = groupPhoto;
              }
              return updatedChat;
            }
            return chat;
          });
        });

        // Update localStorage
        try {
          const savedChatList = localStorage.getItem("chatList");
          if (savedChatList) {
            const list = JSON.parse(savedChatList) || [];
            const updated = list.map((chat) => {
              if (
                chat &&
                (chat._id === chatHeadId || chat.chatHeadId === chatHeadId)
              ) {
                const updatedChat = { ...chat };
                if (groupName !== undefined) {
                  updatedChat.name = groupName;
                  updatedChat.groupName = groupName;
                }
                if (groupPhoto !== undefined) {
                  updatedChat.groupPhoto = groupPhoto;
                  updatedChat.groupIcon = groupPhoto;
                  updatedChat.image = groupPhoto;
                  updatedChat.photo = groupPhoto;
                }
                return updatedChat;
              }
              return chat;
            });
            localStorage.setItem("chatList", JSON.stringify(updated));
          }
        } catch (error) {
          console.error("❌ Failed to update localStorage:", error);
        }

        // Trigger chat list update event
        window.dispatchEvent(new Event("chat-list-updated"));

        // Dispatch event to refresh messages to show system message
        if (systemMessage) {
          window.dispatchEvent(
            new CustomEvent("refresh-messages", {
              detail: { chatHeadId },
            })
          );
        }

        // Also refresh from API to get latest data
        setTimeout(() => {
          loadChatListFromAPIRef.current(false).catch((error) => {
            console.error(
              "❌ Failed to refresh chat list after group_info_updated:",
              error
            );
          });
        }, 500);
      }
    };

    // Listen for socket events
    const socket = window.socketService?.socket;
    if (socket) {
      // Remove existing listeners first to prevent duplicates
      socket.off("new_message", handleNewMessage);
      socket.off("on_receive", handleOnReceive);
      socket.off("group_created", handleNewGroupCreated);
      socket.off("group_creation_error", handleGroupCreationError);
      socket.off("refresh_chat_list", handleRefreshChatList);
      socket.off("new_group_added", handleNewGroupAdded);
      socket.off("join_room", handleJoinRoom);
      socket.off("group_updated", handleGroupUpdated);

      // Register new listeners with separate handlers
      socket.on("new_message", handleNewMessage);
      socket.on("on_receive", handleOnReceive);
      socket.on("group_created", handleNewGroupCreated);
      socket.on("group_creation_error", handleGroupCreationError);
      socket.on("refresh_chat_list", handleRefreshChatList);
      socket.on("new_group_added", handleNewGroupAdded);
      socket.on("join_room", handleJoinRoom);
      socket.on("group_updated", handleGroupUpdated);

      return () => {
        socket.off("new_message", handleNewMessage);
        socket.off("on_receive", handleOnReceive);
        socket.off("group_created", handleNewGroupCreated);
        socket.off("group_creation_error", handleGroupCreationError);
        socket.off("refresh_chat_list", handleRefreshChatList);
        socket.off("new_group_added", handleNewGroupAdded);
        socket.off("join_room", handleJoinRoom);
        socket.off("group_updated", handleGroupUpdated);
      };
    } else {
      // If socket not available on window, try to get it from socketService import
      let mounted = true;
      import("../../services/socketService").then(
        ({ default: socketService }) => {
          if (socketService.socket && mounted) {
            // Remove existing listeners first
            socketService.socket.off("new_message", handleNewMessage);
            socketService.socket.off("on_receive", handleOnReceive);
            socketService.socket.off("group_created", handleNewGroupCreated);
            socketService.socket.off(
              "group_creation_error",
              handleGroupCreationError
            );
            socketService.socket.off(
              "refresh_chat_list",
              handleRefreshChatList
            );
            socketService.socket.off("new_group_added", handleNewGroupAdded);
            socketService.socket.off("join_room", handleJoinRoom);
            socketService.socket.off("group_updated", handleGroupUpdated);

            // Register new listeners with separate handlers
            socketService.socket.on("new_message", handleNewMessage);
            socketService.socket.on("on_receive", handleOnReceive);
            socketService.socket.on("group_created", handleNewGroupCreated);
            socketService.socket.on(
              "group_creation_error",
              handleGroupCreationError
            );
            socketService.socket.on("refresh_chat_list", handleRefreshChatList);
            socketService.socket.on("new_group_added", handleNewGroupAdded);
            socketService.socket.on("join_room", handleJoinRoom);
            socketService.socket.on("group_updated", handleGroupUpdated);
          }
        }
      );
      return () => {
        mounted = false;
        // Try to cleanup listeners if socket becomes available
        if (window.socketService?.socket) {
          window.socketService.socket.off("new_message", handleNewMessage);
          window.socketService.socket.off("on_receive", handleOnReceive);
          window.socketService.socket.off(
            "group_created",
            handleNewGroupCreated
          );
          window.socketService.socket.off(
            "group_creation_error",
            handleGroupCreationError
          );
          window.socketService.socket.off(
            "refresh_chat_list",
            handleRefreshChatList
          );
          window.socketService.socket.off(
            "new_group_added",
            handleNewGroupAdded
          );
          window.socketService.socket.off("join_room", handleJoinRoom);
          window.socketService.socket.off("group_updated", handleGroupUpdated);
        }
      };
    }
  }, [chatUser, navigate]);

  // Save chat list to localStorage whenever it changes, but only after initial load

  useEffect(() => {
    if (!isChatListLoaded) return;

    try {
      localStorage.setItem("chatList", JSON.stringify(chatList));
    } catch (e) {
      console.error("❌ Failed persisting chatList:", e);
    }
  }, [chatList, isChatListLoaded]);

  const filteredUsers = useMemo(
    () =>
      (Array.isArray(chatList) ? chatList : [])

        .filter(Boolean)

        .filter(
          (u) =>
            typeof u?.name === "string" &&
            u.name.toLowerCase().includes(searchQuery.toLowerCase())
        ),

    [chatList, searchQuery]
  );

  // Search users via API when typing in new chat (debounced)
  useEffect(() => {
    const q = modalSearch.trim();

    // If search query is empty, use allUsers and clear search results
    if (q.length === 0) {
      setSearchResults([]);
      setIsSearching(false);
      return;
    }

    // Debounce API call - wait 300ms after user stops typing
    const debounceTimer = setTimeout(async () => {
      setIsSearching(true);
      setLoadingUsers(true);
      try {
        // console.log("🔍 Searching users with query:", q);
        const response = await userService.searchUsers(q);
        // console.log("📡 Search API response:", response);

        // Extract users from the response - handle multiple possible response structures
        let usersArray = [];

        if (response) {
          if (Array.isArray(response)) {
            usersArray = response;
          } else if (response.success && Array.isArray(response.message)) {
            usersArray = response.message;
          } else if (response.success && Array.isArray(response.data)) {
            usersArray = response.data;
          } else if (Array.isArray(response.data)) {
            usersArray = response.data;
          } else if (Array.isArray(response.message)) {
            usersArray = response.message;
          } else if (response.data && Array.isArray(response.data.message)) {
            usersArray = response.data.message;
          } else if (response.data && Array.isArray(response.data.data)) {
            usersArray = response.data.data;
          }
        }

        // Transform the data to match the expected format
        const transformedUsers = usersArray
          .filter((user) => user && (user._id || user.id)) // Filter out invalid users
          .map((user) => ({
            _id: user._id || user.id,
            id: user._id || user.id,
            username:
              `${user.userInfo?.firstName || ""} ${
                user.userInfo?.lastName || ""
              }`.trim() || user.email,
            firstName: user.userInfo?.firstName || "",
            lastName: user.userInfo?.lastName || "",
            email: user.email,
            initials: (
              user.userInfo?.firstName?.[0] ||
              user.userInfo?.lastName?.[0] ||
              user.email?.[0] ||
              "U"
            ).toUpperCase(),
            avatar: user.userInfo?.profileImage || null,
            status: user.status || "Active",
          }));

        // Filter out current user
        const filtered = transformedUsers.filter(
          (u) => (u._id || u.id) !== (chatUser?._id || chatUser?.id)
        );

        // console.log("✅ Search results:", filtered.length, "users");
        setSearchResults(filtered);
      } catch (error) {
        // console.error("❌ Failed to search users:", error);
        setSearchResults([]);
      } finally {
        setIsSearching(false);
        setLoadingUsers(false);
      }
    }, 300); // 300ms debounce delay

    // Cleanup: cancel the API call if user continues typing
    return () => {
      clearTimeout(debounceTimer);
    };
  }, [modalSearch, chatUser?._id, chatUser?.id]);

  // For modal search - use search results if searching, otherwise use all users
  const filteredModalUsers = useMemo(() => {
    // If we have a search query and are searching, use search results
    if (
      modalSearch.trim().length > 0 &&
      isSearching === false &&
      searchResults.length > 0
    ) {
      return searchResults;
    }

    // If we have a search query but no results yet (still searching), return empty
    if (modalSearch.trim().length > 0 && isSearching) {
      return [];
    }

    // Otherwise, filter allUsers locally
    return allUsers.filter((u) => {
      // Filter out current user - they can't chat with themselves
      const isCurrentUser = u._id === chatUser?._id || u.id === chatUser?._id;

      if (isCurrentUser) {
        return false;
      }

      // Apply search filter only if no search query (otherwise API search handles it)
      if (modalSearch.trim().length === 0) {
        return true;
      }

      return u.username.toLowerCase().includes(modalSearch.toLowerCase());
    });
  }, [allUsers, modalSearch, chatUser, searchResults, isSearching]);

  // Unread users for unread popover (excluding current user)

  const unreadUsers = useMemo(
    () =>
      chatList.filter((u) => {
        // Filter out current user from unread list as well

        const isCurrentUser =
          u.participants?.includes(chatUser?._id) &&
          u.participants?.length === 1;

        if (isCurrentUser) {
          return false;
        }

        return (unreadCounts[u.name] || 0) > 0;
      }),

    [chatList, unreadCounts, chatUser]
  );

  // For calls mode, generate a mock call list from users

  const callsList = useMemo(() => {
    // Map userDataChats to full names using teamMembersData

    return userDataChats.map((user, idx) => {
      // Try to find a matching full name from teamMembersData

      const fullName =
        teamMembersData.find((name) =>
          name.toLowerCase().includes(user.username.toLowerCase())
        ) || user.username;

      // Assign a call type for demo (cycle through types)

      const types = ["missed", "incoming", "outgoing"];

      const type = types[idx % types.length];

      // Assign a time for demo

      const time =
        idx === 0 ? "12:00 AM" : idx === 1 ? "Yesterday" : "2 days ago";

      return {
        id: user.id,

        fullName,

        initials: user.initials,

        type,

        time,
      };
    });
  }, []);

  // Open new chat window with search functionality (Teams-style)
  const handleOpenNewChat = async () => {
    // Navigate to new chat window with search mode
    navigate("/chatwindow/new", {
      state: {
        newChatMode: true,
        searchMode: true,
      },
    });
  };

  // Open popover near the unread icon

  const handleOpenUnreadPopover = () => {
    const btn = unreadBtnRef.current;

    if (btn) {
      const rect = btn.getBoundingClientRect();

      const popoverWidth = 360;

      const windowWidth = window.innerWidth;

      let left = rect.left;

      if (left + popoverWidth > windowWidth) {
        left = windowWidth - popoverWidth - 16;
      }

      setPopoverPosition({
        top: rect.bottom + 8,

        left,
      });
    }

    setShowUnreadPopover(true);

    setShowNewChat(false);
  };

  // Close popovers on outside click

  React.useEffect(() => {
    if (
      !showNewChat &&
      !showUnreadPopover &&
      !showFilterModal &&
      !showContextMenu
    )
      return;

    const handle = (e) => {
      if (
        showNewChat &&
        !e.target.closest(".new-chat-popover") &&
        !e.target.closest(".edit-chat-btn") &&
        !(newGroupBtnRef.current && newGroupBtnRef.current.contains(e.target))
      ) {
        setShowNewChat(false);

        setModalSearch("");
      }

      if (
        showUnreadPopover &&
        !e.target.closest(".unread-popover") &&
        !e.target.closest(".unread-btn")
      ) {
        setShowUnreadPopover(false);
      }

      if (
        showFilterModal &&
        filterModalRef.current &&
        !filterModalRef.current.contains(e.target) &&
        !filterBtnRef.current.contains(e.target)
      ) {
        setShowFilterModal(false);
      }

      if (
        showContextMenu &&
        !e.target.closest(".chat-context-menu") &&
        !e.target.closest(".chat-mute-submenu")
      ) {
        setShowContextMenu(false);

        setSelectedChatForContext(null);
        // Also close mute submenu when context menu closes
        setShowMuteSubmenu(false);
      }
    };

    document.addEventListener("mousedown", handle);

    return () => document.removeEventListener("mousedown", handle);
  }, [showNewChat, showUnreadPopover, showFilterModal, showContextMenu]);

  // Close mute submenu on outside click
  React.useEffect(() => {
    if (!showMuteSubmenu) return;

    const handle = (e) => {
      if (
        muteSubmenuRef.current &&
        !muteSubmenuRef.current.contains(e.target) &&
        !e.target.closest(".chat-context-menu")
      ) {
        setShowMuteSubmenu(false);
      }
    };

    document.addEventListener("mousedown", handle);

    return () => document.removeEventListener("mousedown", handle);
  }, [showMuteSubmenu]);

  // Handler for clicking a contact

  const handleContactClick = async (user) => {
    // console.log("👤 Contact clicked:", user);

    // console.log("👤 User object structure:", {
    //   _id: user._id,

    //   id: user.id,

    //   userId: user.userId,

    //   username: user.username,

    //   firstName: user.firstName,

    //   lastName: user.lastName,

    //   email: user.email,
    // });

    // Try different possible ID fields

    const userId = user._id || user.id || user.userId;

    if (!userId) {
      // console.error("❌ User ID not found in any field:", user);

      return;
    }

    try {
      // Access chat with the selected user

      const chatHeadId = await accessChat(userId);

      if (chatHeadId) {
        // console.log("✅ Chat accessed, chatHeadId:", chatHeadId);

        // Store chatHeadId in localStorage for ChatWindow to use

        localStorage.setItem(`chatHeadId_${userId}`, chatHeadId);

        // console.log(
        //   "💾 Stored chatHeadId for user:",

        //   userId,

        //   "chatHeadId:",

        //   chatHeadId
        // );

        // Add user to chat list if not already present

        setChatList((prev) => {
          // Determine if a chat with this user already exists by participant or 'to'

          const exists = prev.find(
            (chat) => chat.to === userId || chat.participants?.includes(userId)
          );

          if (!exists) {
            const newChat = {
              _id: chatHeadId, // Use actual chatHeadId from backend

              chatHeadId: chatHeadId, // Store chatHeadId for API calls

              name:
                `${user.firstName || ""} ${user.lastName || ""}`.trim() ||
                user.username ||
                user.email ||
                "Unknown User",

              to: userId,

              participants: [chatUser._id, userId],

              lastMessage: null,

              unreadCount: 0,

              isOnline: false, // Will be updated by backend
            };

            // console.log("📝 Adding new chat to list:", newChat);

            // console.log("👤 Current user ID:", chatUser._id);

            // console.log("👤 Selected user ID:", userId);

            const updatedList = [newChat, ...prev]; // Add to beginning of list

            // Save to localStorage for persistence

            try {
              localStorage.setItem("chatList", JSON.stringify(updatedList));

              // console.log("💾 Chat list saved to localStorage");
            } catch (error) {
              // console.error(
              //   "❌ Failed to save chat list to localStorage:",

              //   error
              // );
            }

            return updatedList;
          }

          return prev;
        });

        // Set selected user for highlighting

        setSelectedUserId(userId);

        // Navigate to chat window with chatHeadId and user name
        const userName =
          `${user.firstName || ""} ${user.lastName || ""}`.trim() ||
          user.username ||
          user.email ||
          "Unknown User";
        navigate(`/chatwindow/${chatHeadId}`, {
          state: {
            requestName: userName,
            toUserId: userId,
            isRequest: false,
          },
        });

        // Close the popover

        setShowNewChat(false);

        // console.log(
        //   "✅ User will be navigated to chat window and will automatically join the room to receive messages"
        // );
      } else {
        // console.error("❌ Failed to access chat");
      }
    } catch (error) {
      // console.error("❌ Error accessing chat:", error);
    }
  };

  // Handler for clicking a chat in the sidebar

  const handleSidebarChatClick = async (username, to) => {
    console.log("🔄 Sidebar chat clicked:", { username, to });

    // Extract chatHeadId from the URL path
    const chatHeadId = to.split("/").pop();
    // console.log("🔄 Extracted chatHeadId from URL:", chatHeadId);

    // Find the userId associated with this chatHeadId for highlighting
    const chat = chatList.find(
      (c) => c._id === chatHeadId || c.chatHeadId === chatHeadId
    );

    // Check if latest message has threadRootId
    // IMPORTANT: Use the ACTUAL latestMessage from the chat object, not a cached version
    const latestMessage = chat?.latestMessage;
    const threadRootId = latestMessage?.threadRootId || null;
    
    console.log("🔍 Chat head click - Latest message check:", {
      chatHeadId,
      hasChat: !!chat,
      latestMessageText: latestMessage?.message || chat?.lastMessage || "N/A",
      latestMessageId: latestMessage?._id || "N/A",
      threadRootId: threadRootId || "null",
      fullLatestMessage: latestMessage,
    });

    if (chat) {
      setSelectedUserId(chat.to);

      // Always clear unread count when opening a chat (user can see messages now)
      if (chat.unreadCount > 0) {
        // Call API to mark messages as read (this updates the backend)
        try {
          await messageService.markAsRead(chatHeadId);
          console.log("✅ Messages marked as read via API for chat:", chatHeadId);
        } catch (markReadError) {
          console.error("❌ Failed to mark messages as read:", markReadError);
          // Continue even if API call fails - still update local state
        }

        // Clear unread count for this chat in the chat list
        setChatList((prev) =>
          prev.map((c) =>
            c._id === chatHeadId || c.chatHeadId === chatHeadId
              ? { ...c, unreadCount: 0 }
              : c
          )
        );
        
        // Update localStorage
        try {
          const savedChatList = localStorage.getItem("chatList");
          if (savedChatList) {
            const list = JSON.parse(savedChatList);
            const updated = Array.isArray(list)
              ? list.map((c) =>
                  c && (c._id === chatHeadId || c.chatHeadId === chatHeadId)
                    ? { ...c, unreadCount: 0 }
                    : c
                )
              : list;
            localStorage.setItem("chatList", JSON.stringify(updated));
          }
        } catch (error) {
          console.error("❌ Failed to update localStorage:", error);
        }
      }
    }

    // Also clear from legacy unreadCounts for backward compatibility
    setUnreadCounts((prev) => ({ ...prev, [username]: 0 }));

    // Navigate with threadRootId in state if it exists
    navigate(to, {
      state: {
        ...(location.state || {}),
        threadRootId: threadRootId,
      },
    });


    // console.log(
    //   "✅ User will be navigated to existing chat and will automatically join the room to receive messages"
    // );
  };

  // Handler for right-click on chat

  const handleChatRightClick = (e, chat) => {
    e.preventDefault();

    e.stopPropagation();

    const rect = e.currentTarget.getBoundingClientRect();

    const menuWidth = 200;

    const menuHeight = 300;

    const windowWidth = window.innerWidth;

    const windowHeight = window.innerHeight;

    let x = e.clientX;

    let y = e.clientY;

    // Adjust horizontal position

    if (x + menuWidth > windowWidth) {
      x = x - menuWidth;
    }

    // Adjust vertical position

    if (y + menuHeight > windowHeight) {
      y = y - menuHeight;
    }

    // Ensure menu doesn't go off-screen

    if (x < 0) x = 10;

    if (y < 0) y = 10;

    setContextMenuPosition({ x, y });

    setSelectedChatForContext(chat);

    setShowContextMenu(true);
  };

  // Context menu handlers

  const handleMarkAsRead = async () => {
    if (!selectedChatForContext) {
      setShowContextMenu(false);
      setSelectedChatForContext(null);
      return;
    }

    // Get chatHeadId from selected chat
    const chatHeadId =
      selectedChatForContext._id ||
      selectedChatForContext.chatHeadId ||
      selectedChatForContext.id;

    if (!chatHeadId) {
      // console.error("❌ No chatHeadId found for mark as read");
      setShowContextMenu(false);
      setSelectedChatForContext(null);
      return;
    }

    try {
      // Call mark as read API
      const response = await messageService.markAsRead(chatHeadId);

      // Check if status code is 200 or success
      if (
        response.status === 200 ||
        response.success ||
        response.statusCode === 200
      ) {
        // console.log("✅ Chat marked as read successfully:", response);

        // Update local unread counts
        if (selectedChatForContext) {
          setUnreadCounts((prev) => ({
            ...prev,
            [selectedChatForContext.username]: 0, // Remove unread count
          }));
        }

        // Update chat list local state to reflect zero unread count
        setChatList((prev) =>
          prev.map((chat) =>
            chat && (chat._id === chatHeadId || chat.chatHeadId === chatHeadId)
              ? { ...chat, unreadCount: 0 }
              : chat
          )
        );

        // Refresh chat head listing API
        // console.log("🔄 Refreshing chat list after mark as read...");
        await loadChatListFromAPI(false); // Don't show loading spinner

        // Update localStorage
        try {
          const savedChatList = localStorage.getItem("chatList");
          if (savedChatList) {
            const list = JSON.parse(savedChatList);
            const updated = Array.isArray(list)
              ? list.map((c) =>
                  c && (c._id === chatHeadId || c.chatHeadId === chatHeadId)
                    ? { ...c, unreadCount: 0 }
                    : c
                )
              : list;
            localStorage.setItem("chatList", JSON.stringify(updated));
          }
        } catch (error) {
          // console.error("❌ Failed to update localStorage:", error);
        }

        // Show success message
        toast.success("Marked as read successfully");
      } else {
        // console.error("❌ Mark as read failed:", response);
        toast.error("Failed to mark as read");
      }
    } catch (error) {
      // console.error("❌ Error marking chat as read:", error);
      toast.error("Failed to mark as read");
    } finally {
      setShowContextMenu(false);
      setSelectedChatForContext(null);
    }
  };

  const handlePinToTop = () => {
    if (!selectedChatForContext) {
      setShowContextMenu(false);
      return;
    }
    const chatHeadId =
      selectedChatForContext._id ||
      selectedChatForContext.chatHeadId ||
      selectedChatForContext.id;
    if (!chatHeadId) {
      setShowContextMenu(false);
      return;
    }

    const nextIsPinned = !selectedChatForContext.isPinned;

    messageService
      .pinChat(chatHeadId, nextIsPinned)
      .then(() => {
        // Update state: toggle isPinned and keep pinned chats at the top
        setChatList((prev) => {
          const updated = prev.map((c) =>
            c._id === chatHeadId || c.chatHeadId === chatHeadId
              ? { ...c, isPinned: nextIsPinned }
              : c
          );
          // Use reusable sorting function for consistency
          return sortChatList(updated);
        });

        // Persist to localStorage
        try {
          const saved = localStorage.getItem("chatList");
          const list = saved ? JSON.parse(saved) : [];
          const updated = Array.isArray(list)
            ? list.map((c) =>
                c && (c._id === chatHeadId || c.chatHeadId === chatHeadId)
                  ? { ...c, isPinned: nextIsPinned }
                  : c
              )
            : list;
          // Use reusable sorting function for consistency
          const sorted = sortChatList(updated);
          localStorage.setItem("chatList", JSON.stringify(sorted));
        } catch {}

        toast.success(nextIsPinned ? "Chat pinned" : "Chat unpinned");
        window.dispatchEvent(new Event("chat-list-updated"));
      })
      .catch((e) => {
        // console.error("❌ Failed to toggle pin:", e);
        toast.error("Failed to update pin state");
      })
      .finally(() => {
        setShowContextMenu(false);
        setSelectedChatForContext(null);
      });
  };

  const handleAddToFavorites = () => {
    if (!selectedChatForContext) {
      setShowContextMenu(false);
      return;
    }
    const chatHeadId =
      selectedChatForContext._id ||
      selectedChatForContext.chatHeadId ||
      selectedChatForContext.id;
    if (!chatHeadId) {
      setShowContextMenu(false);
      return;
    }
    const nextIsFavorite = !selectedChatForContext.isFavorite;

    messageService
      .favoriteChat(chatHeadId, nextIsFavorite)
      .then((res) => {
        // Update local state
        setChatList((prev) =>
          prev.map((c) =>
            c._id === chatHeadId || c.chatHeadId === chatHeadId
              ? { ...c, isFavorite: nextIsFavorite }
              : c
          )
        );
        // Update localStorage
        try {
          const saved = localStorage.getItem("chatList");
          const list = saved ? JSON.parse(saved) : [];
          const updated = Array.isArray(list)
            ? list.map((c) =>
                c && (c._id === chatHeadId || c.chatHeadId === chatHeadId)
                  ? { ...c, isFavorite: nextIsFavorite }
                  : c
              )
            : list;
          localStorage.setItem("chatList", JSON.stringify(updated));
        } catch {}

        toast.success(
          nextIsFavorite
            ? "Chat added to favorites"
            : "Chat removed from favorites"
        );
      })
      .catch((e) => {
        // console.error("❌ Failed to toggle favorite:", e);
        toast.error("Failed to update favorites");
      })
      .finally(() => {
        setShowContextMenu(false);
        setSelectedChatForContext(null);
      });
  };

  // Show submenu with duration options or unmute when already muted
  const handleMute = (e) => {
    e.preventDefault();
    if (!selectedChatForContext) return;
    const rect = e.currentTarget.getBoundingClientRect();
    setMuteSubmenuPosition({ x: rect.right + 8, y: rect.top - 6 });
    setShowMuteSubmenu((v) => !v);
  };

  // Perform mute with duration
  const performMute = async (duration) => {
    try {
      const chatHeadId =
        selectedChatForContext._id ||
        selectedChatForContext.chatHeadId ||
        selectedChatForContext.id;
      if (!chatHeadId) return;
      const apiRes = await messageService.muteChat(chatHeadId, duration);
      const untilFromApi =
        (apiRes && apiRes.data && Array.isArray(apiRes.data.mute)
          ? apiRes.data.mute.find(
              (m) => m.userId === (chatUser?._id || chatUser?.id)
            )?.until
          : apiRes?.data?.until) || null;
      // Update local state and storage
      setChatList((prev) =>
        prev.map((c) =>
          c._id === chatHeadId || c.chatHeadId === chatHeadId
            ? {
                ...c,
                isMuted: true,
                mutedUntil: duration === "always" ? null : untilFromApi,
              }
            : c
        )
      );
      try {
        const saved = localStorage.getItem("chatList");
        const list = saved ? JSON.parse(saved) : [];
        const updated = Array.isArray(list)
          ? list.map((c) =>
              c && (c._id === chatHeadId || c.chatHeadId === chatHeadId)
                ? { ...c, isMuted: true }
                : c
            )
          : list;
        localStorage.setItem("chatList", JSON.stringify(updated));
      } catch {}
      toast.success("Chat muted successfully");
    } catch (e) {
      // console.error("❌ Failed to mute chat:", e);
      toast.error("Failed to mute chat");
    } finally {
      setShowMuteSubmenu(false);
      setShowContextMenu(false);
      setSelectedChatForContext(null);
      window.dispatchEvent(new Event("chat-list-updated"));
    }
  };

  const performUnmute = async () => {
    try {
      const chatHeadId =
        selectedChatForContext._id ||
        selectedChatForContext.chatHeadId ||
        selectedChatForContext.id;
      if (!chatHeadId) return;
      await messageService.unmuteChat(chatHeadId);
      setChatList((prev) =>
        prev.map((c) =>
          c._id === chatHeadId || c.chatHeadId === chatHeadId
            ? { ...c, isMuted: false, mutedUntil: null }
            : c
        )
      );
      try {
        const saved = localStorage.getItem("chatList");
        const list = saved ? JSON.parse(saved) : [];
        const updated = Array.isArray(list)
          ? list.map((c) =>
              c && (c._id === chatHeadId || c.chatHeadId === chatHeadId)
                ? { ...c, isMuted: false, mutedUntil: null }
                : c
            )
          : list;
        localStorage.setItem("chatList", JSON.stringify(updated));
      } catch {}
      toast.success("Chat unmuted");
    } catch (e) {
      // console.error("❌ Failed to unmute chat:", e);
      toast.error("Failed to unmute chat");
    } finally {
      setShowMuteSubmenu(false);
      setShowContextMenu(false);
      setSelectedChatForContext(null);
      window.dispatchEvent(new Event("chat-list-updated"));
    }
  };

  const handleArchive = () => {
    if (!selectedChatForContext) {
      setShowContextMenu(false);
      return;
    }
    const chatHeadId =
      selectedChatForContext._id ||
      selectedChatForContext.chatHeadId ||
      selectedChatForContext.id;
    if (!chatHeadId) {
      setShowContextMenu(false);
      return;
    }
    const nextIsArchived = !selectedChatForContext.isArchived;

    messageService
      .archiveChat(chatHeadId, nextIsArchived)
      .then(() => {
        // Update state and localStorage
        setChatList((prev) => {
          const updated = prev
            .map((c) =>
              c._id === chatHeadId || c.chatHeadId === chatHeadId
                ? { ...c, isArchived: nextIsArchived }
                : c
            )
            .filter((c) => true);
          return updated;
        });
        try {
          const saved = localStorage.getItem("chatList");
          const list = saved ? JSON.parse(saved) : [];
          const updated = Array.isArray(list)
            ? list
                .map((c) =>
                  c && (c._id === chatHeadId || c.chatHeadId === chatHeadId)
                    ? { ...c, isArchived: nextIsArchived }
                    : c
                )
                .filter((c) => true)
            : list;
          localStorage.setItem("chatList", JSON.stringify(updated));
        } catch {}

        toast.success(nextIsArchived ? "Chat archived" : "Chat unarchived");
      })
      .catch((e) => {
        // console.error("❌ Failed to toggle archive:", e);
        toast.error("Failed to update archive state");
      })
      .finally(() => {
        setShowContextMenu(false);
        setSelectedChatForContext(null);
        // Trigger refresh for any listeners
        window.dispatchEvent(new Event("chat-list-updated"));
      });
  };

  // Handler for clicking a chat request
  const handleChatRequestClick = (request) => {
    // console.log("🔄 Chat request clicked:", request);

    // Navigate to chat window with request state
    navigate(`/chatwindow/${request.chatHeadId}`, {
      state: {
        isRequest: true,
        requestName: request.name,
        toUserId: request.to,
      },
    });
  };

  // Handler for accepting a chat request
  const handleAcceptRequest = async (request) => {
    try {
      // console.log("✅ Accepting chat request:", request);

      // Call backend API to accept the request
      const response = await messageService.acceptChatRequest(
        request.chatHeadId
      );

      // console.log("📡 BigSidebar: Accept response:", response);

      // Check for success (response.status or response.success)
      if (response.status || response.success) {
        // console.log("✅ Chat request accepted successfully:", response);

        // Immediately remove from requests UI (optimistic update)
        setChatRequests((prev) => {
          const filtered = prev.filter((req) => req._id !== request._id);
          // console.log("🔄 Optimistically removed request from UI:", {
          //   before: prev.length,
          //   after: filtered.length,
          //   removedId: request._id,
          // });
          return filtered;
        });

        // Add to regular chat list
        const newChat = {
          _id: request._id,
          chatHeadId: request.chatHeadId,
          name: request.name,
          to: request.to,
          participants: request.participants,
          lastMessage: request.lastMessage || null,
          lastMessageTime: request.lastMessageTime || null,
          unreadCount: 0,
          isOnline: false,
          isRequest: false, // Mark as accepted
        };

        setChatList((prev) => [newChat, ...prev]);

        // Update localStorage
        const savedChatList = localStorage.getItem("chatList");
        let list = [];
        try {
          list = savedChatList ? JSON.parse(savedChatList) : [];
        } catch {}
        const existsIdx = list.findIndex(
          (c) => c._id === request._id || c.chatHeadId === request.chatHeadId
        );
        if (existsIdx >= 0) {
          list[existsIdx] = { ...list[existsIdx], isRequest: false };
        } else {
          list.unshift(newChat);
        }
        localStorage.setItem("chatList", JSON.stringify(list));

        // Force reload chat requests to get updated count from backend
        // console.log("🔄 Force reloading chat requests after acceptance...");
        await loadChatRequests(true); // Force refresh with cache-busting

        // Also force a small delay to ensure backend has processed the request
        setTimeout(async () => {
          // console.log("🔄 Secondary reload of chat requests...");
          await loadChatRequests(true); // Force refresh again
        }, 1000);

        // Update requests badge and chat list across app
        window.dispatchEvent(new Event("requests-updated"));
        window.dispatchEvent(new Event("chat-list-updated"));

        // CRITICAL: Switch back to Messages view (close chat requests window)
        // This ensures the accepted chat appears in the messages section
        setCurrentFilter("all");

        // Navigate to the accepted chat
        navigate(`/chatwindow/${request.chatHeadId}`);

        toast.success("Chat request accepted!");
      } else {
        throw new Error(response.message || "Failed to accept chat request");
      }
    } catch (error) {
      // console.error("❌ Error accepting chat request:", error);
      toast.error("Failed to accept chat request");
    }
  };

  // Handler for blocking a chat request
  const handleBlockRequest = async (request) => {
    try {
      // console.log("🚫 Blocking chat request:", request);

      // TODO: Call backend API to block the request
      // For now, we'll just remove from requests

      setChatRequests((prev) => prev.filter((req) => req._id !== request._id));

      toast.success("Chat request blocked");
    } catch (error) {
      // console.error("❌ Error blocking chat request:", error);
      toast.error("Failed to block chat request");
    }
  };

  const handleDeleteChat = () => {
    // console.log("🚀 handleDeleteChat called!");
    // console.log("🔍 selectedChatForContext:", selectedChatForContext);

    if (!selectedChatForContext) {
      // console.error("❌ No chat selected for deletion");
      return;
    }

    // Close context menu and show confirmation modal
    setShowContextMenu(false);
    setShowDeleteConfirm(true);
    // console.log("✅ Context menu closed, confirmation modal should show");
  };

  const handleConfirmDelete = async () => {
    // console.log("🚀 handleConfirmDelete called!");
    // console.log("🔍 selectedChatForContext:", selectedChatForContext);

    try {
      // Import socketService dynamically to avoid circular dependencies
      const socketService = (await import("../../services/socketService"))
        .default;

      // console.log("🗑️ Deleting chat:", selectedChatForContext);
      // console.log("🔍 Chat object structure:", {
      //   _id: selectedChatForContext._id,
      //   chatHeadId: selectedChatForContext.chatHeadId,
      //   id: selectedChatForContext.id,
      //   name: selectedChatForContext.name,
      //   username: selectedChatForContext.username,
      //   to: selectedChatForContext.to,
      //   participants: selectedChatForContext.participants,
      // });

      // Get the chatHeadId
      const chatHeadId =
        selectedChatForContext._id ||
        selectedChatForContext.chatHeadId ||
        selectedChatForContext.id;

      if (!chatHeadId) {
        console.error(
          "❌ No chatHeadId found in selected chat:",
          selectedChatForContext
        );
        toast.error("Error: No chat ID found");
        return;
      }

      // Call the delete chat head function
      const result = await socketService.deleteChatHead(chatHeadId);

      if (result.status) {
        // console.log("✅ Chat deleted successfully:", result.message);

        // Get the chatHeadId for filtering
        const chatHeadId =
          selectedChatForContext._id ||
          selectedChatForContext.chatHeadId ||
          selectedChatForContext.id;

        // Remove the chat from local storage first
        const savedChatList = localStorage.getItem("chatList");
        if (savedChatList) {
          const chatList = JSON.parse(savedChatList);
          const updatedList = chatList.filter(
            (chat) =>
              chat._id !== chatHeadId &&
              chat.chatHeadId !== chatHeadId &&
              chat.id !== chatHeadId
          );
          localStorage.setItem("chatList", JSON.stringify(updatedList));
          // console.log("💾 Updated localStorage chat list");
        }

        // Update local state immediately with the filtered list
        setChatList((prevChatList) => {
          const updatedList = prevChatList.filter(
            (chat) =>
              chat._id !== chatHeadId &&
              chat.chatHeadId !== chatHeadId &&
              chat.id !== chatHeadId
          );
          // console.log(
          //   "🔄 Updated chat list state:",
          //   updatedList.length,
          //   "chats remaining"
          // );
          return updatedList;
        });

        // Force a re-render by triggering the event
        window.dispatchEvent(new Event("chat-list-updated"));

        // Also trigger a custom event for immediate UI update
        window.dispatchEvent(
          new CustomEvent("chat-deleted-immediate", {
            detail: { chatHeadId, success: true },
          })
        );

        // Force a re-render to ensure UI updates immediately
        setForceUpdate((prev) => prev + 1);

        // If we're currently viewing this chat, navigate away
        const currentPath = window.location.pathname;
        if (currentPath.includes(chatHeadId)) {
          // Navigate to chat window without specific chat to show default state
          navigate("/chatwindow");
        }

        // Show success message
        toast.success("Your chat has been deleted");

        // IMPORTANT: Refresh chat list from backend to ensure persistence
        // This ensures that on page refresh, the deleted chat won't reappear
        try {
          // console.log("🔄 Refreshing chat list from backend after deletion...");
          await loadChatList(true); // Force refresh from backend
          // console.log("✅ Chat list refreshed from backend");
        } catch (refreshError) {
          console.error(
            "❌ Failed to refresh chat list from backend:",
            refreshError
          );
          // Don't show error to user as the deletion was successful
        }
      } else {
        console.error("❌ Failed to delete chat:", result.message);
        toast.error(`Failed to delete chat: ${result.message}`);
      }
    } catch (error) {
      console.error("❌ Error deleting chat:", error);
      toast.error(`Error deleting chat: ${error.message}`);
    } finally {
      setShowDeleteConfirm(false);
      setShowContextMenu(false);

      setSelectedChatForContext(null);
    }
  };

  const handleExitGroup = () => {
    if (selectedChatForContext?.isGroup && window.confirm("Exit this group?")) {
      // TODO: Implement exit group functionality
    }

    setShowContextMenu(false);

    setSelectedChatForContext(null);
  };

  const handlePopOutChat = () => {
    if (selectedChatForContext) {
      // TODO: Implement pop-out chat functionality
      // Could open in new window or modal
    }

    setShowContextMenu(false);

    setSelectedChatForContext(null);
  };

  // Handler for filter modal

  const handleShowFilterModal = (e) => {
    e.preventDefault();
    e.stopPropagation();

    const updatePosition = () => {
      try {
        const anchor = (
          filterBtnRef?.current || e.currentTarget
        )?.getBoundingClientRect();
        if (!anchor) return;
        let x = anchor.left;
        let y = anchor.bottom + 8;
        // Clamp on small screens only
        if (typeof window !== "undefined" && window.innerWidth < 768) {
          const modalRect = filterModalRef?.current?.getBoundingClientRect();
          const margin = 12;
          const width = modalRect?.width || 240; // fallback width before first paint
          const height = modalRect?.height || 280; // rough fallback
          const maxX = window.innerWidth - width - margin;
          const maxY = window.innerHeight - height - margin;
          x = Math.min(Math.max(margin, x), Math.max(margin, maxX));
          y = Math.min(Math.max(margin, y), Math.max(margin, maxY));
        }
        setFilterModalPosition({ x, y });
      } catch {}
    };

    // Open and immediately position
    setShowFilterModal((v) => !v);
    // Position after paint as well
    setTimeout(updatePosition, 0);

    // Attach temporary listeners to keep it anchored while open
    const onResize = () => updatePosition();
    const onScroll = () => updatePosition();
    window.addEventListener("resize", onResize);
    window.addEventListener("scroll", onScroll, true);

    // Cleanup when modal closes on next tick if user toggled off
    const cleanup = () => {
      window.removeEventListener("resize", onResize);
      window.removeEventListener("scroll", onScroll, true);
      document.removeEventListener("close-filter-modal", cleanup);
    };
    document.addEventListener("close-filter-modal", cleanup);
  };

  const params = useParams();

  // Determine active chat ID from route (use exact match, not lowercase)
  const activeChatId = location.pathname.startsWith("/chatwindow/")
    ? location.pathname.split("/chatwindow/")[1]?.split("/")[0] // Get first part (chatHeadId)
    : null;

  // Determine if calls page is active

  const isCallsPage = location.pathname === "/calls";

  // Add group to chats (in-memory) - Using socket events instead of API
  const handleCreateGroup = async () => {
    if (!groupName.trim() || selectedGroupUsers.length === 0) {
      // console.log("❌ Group creation failed: Missing group name or users");
      toast.error("Group name and at least one participant are required");
      return;
    }

    // Validate minimum 2 users (excluding creator)
    if (selectedGroupUsers.length < 1) {
      toast.error("Please select at least one participant");
      return;
    }

    // Set creating state to show loading on button
    setIsCreatingGroup(true);

    // Try to get socket from window first, then import if needed
    let socket = window.socketService?.socket;

    if (!socket) {
      try {
        const socketService = (await import("../../services/socketService"))
          .default;
        socket = socketService.socket;
      } catch (error) {
        console.error("❌ Failed to import socketService:", error);
        toast.error("Connection error. Please try again.");
        setIsCreatingGroup(false);
        return;
      }
    }

    if (!socket || !socket.connected) {
      console.error("❌ Socket not connected");
      toast.error("Connection error. Please try again.");
      setIsCreatingGroup(false);
      return;
    }

    try {
      // Get current logged-in user ID
      const userId = chatUser?._id || chatUser?.id;

      if (!userId) {
        console.error("❌ No current user ID found");
        toast.error("Unable to identify user. Please try logging in again.");
        setIsCreatingGroup(false);
        return;
      }

      // Optionally upload group icon first (S3) and include as groupPhoto
      let groupPhotoUrl = null;
      try {
        if (groupIcon && groupIcon.file) {
          const { default: fileService } = await import(
            "../../services/fileService"
          );
          const uploaded = await fileService.uploadFile(groupIcon.file);
          groupPhotoUrl = fileService.getFileUrl(uploaded);
        }
      } catch (e) {
        console.error("❌ Failed to upload group icon:", e);
        // Continue without image
      }

      const payload = {
        groupName: groupName.trim(),
        users: selectedGroupUsers,
        userId: userId,
        ...(groupPhotoUrl ? { groupPhoto: groupPhotoUrl } : {}),
      };

      // console.log("📡 Emitting createGroup event:", payload);

      // Emit createGroup event instead of calling API
      socket.emit("createGroup", payload);

      // Note: Success/error handling will be done via socket listeners below
      // The group_created event will handle success and clear isCreatingGroup
      // The group_creation_error event will handle errors and clear isCreatingGroup
    } catch (error) {
      console.error("❌ Failed to emit createGroup event:", error);
      toast.error("Failed to create group. Please try again.");
      setIsCreatingGroup(false);
    }
  };

  // When Requests filter is opened, load requests immediately and poll while open
  useEffect(() => {
    if (currentFilter !== "requests") return;
    let cancelled = false;
    const fetchNow = async () => {
      try {
        await loadChatRequests(true);
      } catch {}
    };
    fetchNow();
    const intervalId = setInterval(() => {
      if (!cancelled) fetchNow();
    }, 7000);
    return () => {
      cancelled = true;
      clearInterval(intervalId);
    };
  }, [currentFilter]);

  // Always fetch chat requests ASAP once user is known, independent of chat list loader
  useEffect(() => {
    if (!chatUser) return;
    loadChatRequests(true);
  }, [chatUser]);

  return (
    <div className="flex flex-col h-screen w-full md:w-80 border-r shadow-lg sidebar-bg sidebar-border">
      {/* Header (sticky) */}

      <div className="pt-8 pb-4 px-6 flex items-center justify-between border-b sidebar-border bg-inherit sticky top-0 z-20">
        <div className="flex items-center gap-2">
          {mode === "calls" ? (
            <Phone className="h-6 w-6 text-blue-500" />
          ) : currentFilter === "all" ? (
            <MessageSquare className="h-6 w-6 text-blue-500" />
          ) : null}

          <h2 className="text-xl font-bold sidebar-text flex items-center gap-2">
            {mode === "calls" ? (
              "Calls"
            ) : currentFilter === "unread" ||
              currentFilter === "requests" ||
              currentFilter === "favorites" ||
              currentFilter === "groups" ||
              currentFilter === "archived" ? (
              <>
                <button
                  className="mr-2 p-1 rounded sidebar-hover"
                  onClick={() => setCurrentFilter("all")}
                  aria-label="Back to chats"
                >
                  <ArrowLeft className="h-6 w-6 sidebar-secondary-text" />
                </button>
                {currentFilter === "unread"
                  ? "Unread"
                  : currentFilter === "favorites"
                  ? "Favorite Chats"
                  : currentFilter === "groups"
                  ? "Group Chats"
                  : currentFilter === "archived"
                  ? "Archived Chats"
                  : "Chat requests"}
              </>
            ) : (
              <>Messages</>
            )}
          </h2>
        </div>

        {mode === "chats" && (
          <div className="flex items-center gap-2">
            <button
              aria-label="New Group"
              className="p-1 rounded sidebar-hover sidebar-secondary-text"
              ref={newGroupBtnRef}
              onClick={async () => {
                setGroupMode(true);
                setGroupStep(1);
                setSelectedGroupUsers([]);
                setGroupIcon(null);
                setGroupName("");
                // Reset search in the popover
                try {
                  setModalSearch("");
                } catch {}
                // Position the popover near the button
                try {
                  const btn = newGroupBtnRef?.current;
                  if (btn) {
                    const rect = btn.getBoundingClientRect();
                    setPopoverPosition({
                      top: rect.bottom + 8,
                      left: rect.left,
                    });
                  }
                } catch {}
                setShowNewChat(true);
                // Always load users from API (not from localStorage) to ensure fresh data
                // This will trigger loadingUsers state and show skeleton loaders
                try {
                  await loadAllUsers();
                } catch (error) {
                  console.error("❌ Failed to load users:", error);
                }
              }}
              data-tooltip-id="new-group-tooltip"
              data-tooltip-content="New Group"
              data-tooltip-place="right"
            >
              <Users className="h-5 w-5" />
            </button>
            <Tooltip
              id="new-group-tooltip"
              className={`${darkMode ? "dark-tooltip" : "light-tooltip"}`}
              style={{
                backgroundColor: darkMode ? "#1e1e1e" : "#f3f4f6",
                color: darkMode ? "#f3f4f6" : "#1a202c",
                border: darkMode ? "1px solid #262626" : "1px solid #e5e7eb",
                borderRadius: "8px",
                padding: "6px 10px",
                fontSize: "13px",
                fontWeight: "600",
                boxShadow: "0 8px 20px -5px rgba(0,0,0,0.18)",
                zIndex: 9999,
                marginLeft: "-8px",
                marginTop: "-2px",
                opacity: 0.98,
                letterSpacing: "0.025em",
              }}
            />
            <button
              aria-label="New Chat"
              className="p-1 rounded sidebar-hover sidebar-secondary-text edit-chat-btn"
              ref={editBtnRef}
              onClick={handleOpenNewChat}
              data-tooltip-id="new-chat-tooltip"
              data-tooltip-content="New Chat"
              data-tooltip-place="right"
            >
              <Edit className="h-5 w-5" />
            </button>
            <Tooltip
              id="new-chat-tooltip"
              className={`${darkMode ? "dark-tooltip" : "light-tooltip"}`}
              style={{
                backgroundColor: darkMode ? "#1e1e1e" : "#f3f4f6",
                color: darkMode ? "#f3f4f6" : "#1a202c",
                border: darkMode ? "1px solid #262626" : "1px solid #e5e7eb",
                borderRadius: "8px",
                padding: "6px 10px",
                fontSize: "13px",
                fontWeight: "600",
                boxShadow: "0 8px 20px -5px rgba(0,0,0,0.18)",
                zIndex: 9999,
                marginLeft: "-8px",
                marginTop: "-2px",
                opacity: 0.98,
                letterSpacing: "0.025em",
              }}
            />

            <button
              aria-label="Filter chats"
              className="p-1 rounded sidebar-hover sidebar-secondary-text filter-btn relative"
              ref={filterBtnRef}
              onClick={handleShowFilterModal}
              data-tooltip-id="filter-tooltip"
              data-tooltip-content="Filter"
              data-tooltip-place="right"
            >
              <Filter className="h-5 w-5" />
            </button>
            <Tooltip
              id="filter-tooltip"
              className={`${darkMode ? "dark-tooltip" : "light-tooltip"}`}
              style={{
                backgroundColor: darkMode ? "#1e1e1e" : "#f3f4f6",
                color: darkMode ? "#f3f4f6" : "#1a202c",
                border: darkMode ? "1px solid #262626" : "1px solid #e5e7eb",
                borderRadius: "8px",
                padding: "6px 10px",
                fontSize: "13px",
                fontWeight: "600",
                boxShadow: "0 8px 20px -5px rgba(0,0,0,0.18)",
                zIndex: 99999,
                marginLeft: "-8px",
                marginTop: "-2px",
                opacity: 0.98,
                letterSpacing: "0.025em",
                position: "fixed",
              }}
            />

            {/* Filter modal */}

            {showFilterModal && (
              <div
                ref={filterModalRef}
                className="fixed z-50 min-w-[220px] max-w-xs sidebar-bg sidebar-text sidebar-border border rounded-xl shadow-xl py-2 px-0"
                style={{
                  left: filterModalPosition.x,
                  top: filterModalPosition.y,
                }}
              >
                <div className="px-5 py-2 text-xs font-semibold sidebar-secondary-text uppercase tracking-wide">
                  Filter chats by
                </div>

                <button
                  className="w-full flex items-center gap-3 px-5 py-2.5 sidebar-text hover:bg-sidebar-hover transition text-left"
                  onClick={() => {
                    setCurrentFilter("unread");

                    setShowFilterModal(false);
                    try {
                      document.dispatchEvent(new Event("close-filter-modal"));
                    } catch {}
                  }}
                >
                  <FileText className="h-5 w-5 sidebar-secondary-text" /> Unread
                </button>

                <button
                  className="w-full flex items-center gap-3 px-5 py-2.5 sidebar-text hover:bg-sidebar-hover transition text-left"
                  onClick={() => {
                    setCurrentFilter("favorites");
                    setShowFilterModal(false);
                    try {
                      document.dispatchEvent(new Event("close-filter-modal"));
                    } catch {}
                  }}
                >
                  <Star className="h-5 w-5 sidebar-secondary-text" /> Favorites
                </button>

                <button
                  className="w-full flex items-center gap-3 px-5 py-2.5 sidebar-text hover:bg-sidebar-hover transition text-left"
                  onClick={() => {
                    setCurrentFilter("groups");
                    setShowFilterModal(false);
                    try {
                      document.dispatchEvent(new Event("close-filter-modal"));
                    } catch {}
                  }}
                >
                  <UsersIcon className="h-5 w-5 sidebar-secondary-text" />{" "}
                  Groups
                </button>

                <button
                  className="w-full flex items-center gap-3 px-5 py-2.5 sidebar-text hover:bg-sidebar-hover transition text-left"
                  onClick={() => {
                    setCurrentFilter("archived");
                    setShowFilterModal(false);
                    try {
                      document.dispatchEvent(new Event("close-filter-modal"));
                    } catch {}
                  }}
                >
                  <Archive className="h-5 w-5 sidebar-secondary-text" />{" "}
                  Archived
                </button>

                {/* Drafts button - commented out per requirements */}
                {/* <button className="w-full flex items-center gap-3 px-5 py-2.5 sidebar-text hover:bg-sidebar-hover transition text-left">
                  <Edit className="h-5 w-5 sidebar-secondary-text" /> Drafts
                </button> */}

                <button
                  className="w-full flex items-center gap-3 px-5 py-2.5 sidebar-text hover:bg-sidebar-hover transition text-left"
                  onClick={() => {
                    setCurrentFilter("requests");
                    setShowFilterModal(false);
                    try {
                      document.dispatchEvent(new Event("close-filter-modal"));
                    } catch {}
                  }}
                >
                  <MessageSquare className="h-5 w-5 sidebar-secondary-text" />{" "}
                  Chat requests
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Search (sticky, grouped with header) */}

      <div className="px-6 py-4 bg-inherit sticky top-[76px] z-10 border-b sidebar-border">
        <div className="relative">
          <Search className="absolute left-3 top-3 h-4 w-4 sidebar-secondary-text" />

          <input
            type="text"
            placeholder={mode === "calls" ? "Search calls" : "Search users"}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-10 pr-4 py-2 text-sm rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 sidebar-input"
          />
        </div>
      </div>

      {/* Chat Requests Section (summary row like Teams) */}
      {mode === "chats" &&
        currentFilter === "all" &&
        chatRequests.length > 0 && (
          <button
            className="w-full group flex items-center gap-4 py-3 px-6 border-b sidebar-border text-left sidebar-hover"
            onClick={() => setCurrentFilter("requests")}
            aria-label="Open chat requests"
          >
            <div className="w-10 h-10 rounded-full bg-gradient-to-br from-yellow-300 to-orange-400 flex items-center justify-center text-white font-semibold text-base shadow">
              <MessageSquare className="h-5 w-5" />
            </div>
            <span className="font-medium tracking-wide flex-1">
              Chat requests
            </span>
            <div className="ml-auto flex items-center justify-center bg-red-500 text-white text-xs font-bold rounded-full w-6 h-6">
              {chatRequests.length}
            </div>
          </button>
        )}

      {/* Main List (scrollable) */}

      <div className="flex-1 overflow-y-auto sidebar-chat-list-scroll">
        {mode === "calls" ? (
          <nav>
            {callsList.filter((c) =>
              c.fullName.toLowerCase().includes(searchQuery.toLowerCase())
            ).length === 0 ? (
              <div className="text-center text-gray-400 py-10">
                No calls found.
              </div>
            ) : (
              callsList

                .filter((c) =>
                  c.fullName.toLowerCase().includes(searchQuery.toLowerCase())
                )

                .map(({ id, fullName, initials, type, time }) => {
                  let icon, iconColor, typeLabel;

                  if (type === "missed") {
                    icon = <PhoneMissed className="h-5 w-5 text-red-500" />;

                    iconColor = "text-red-500";

                    typeLabel = "Missed";
                  } else if (type === "incoming") {
                    icon = <ArrowDownLeft className="h-5 w-5 text-green-500" />;

                    iconColor = "text-green-500";

                    typeLabel = "Incoming";
                  } else {
                    icon = <ArrowUpRight className="h-5 w-5 text-blue-500" />;

                    iconColor = "text-blue-500";

                    typeLabel = "Outgoing";
                  }

                  // Highlight if this call is active (selected in Calls page)

                  const isActive =
                    isCallsPage &&
                    location.state &&
                    location.state.selectedCallId === id;

                  return (
                    <div
                      key={id}
                      className={`group flex items-center gap-4 py-4 px-6 w-full text-left relative sidebar-hover sidebar-text border-b sidebar-border ${
                        isActive
                          ? darkMode
                            ? "bg-blue-900/40 border-blue-500"
                            : "bg-blue-100 border-blue-500"
                          : ""
                      }`}
                    >
                      <div className="w-12 h-12 rounded-full bg-gradient-to-br from-blue-400 to-blue-600 flex items-center justify-center text-lg font-bold text-white shadow">
                        {initials}
                      </div>

                      <div className="flex-1 min-w-0">
                        <div className="font-semibold text-base truncate sidebar-text">
                          {fullName}
                        </div>

                        <div className="flex items-center gap-2 mt-0.5">
                          {icon}

                          <span className={`text-xs font-medium ${iconColor}`}>
                            {typeLabel}
                          </span>

                          <span className="ml-2 text-xs sidebar-secondary-text whitespace-nowrap">
                            {time}
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })
            )}
          </nav>
        ) : (
          // ... existing chat list code ...

          <nav>
            {currentFilter === "unread" ? (
              filteredUsers.filter((u) => (u.unreadCount || 0) > 0).length ===
              0 ? (
                <div className="text-center text-gray-400 py-10">
                  No unread messages
                </div>
              ) : (
                filteredUsers
                  .filter((u) => (u.unreadCount || 0) > 0)
                  .map((item, idx) => {
                    const {
                      _id,
                      name,
                      unreadCount,
                      lastMessage,
                      lastMessageTime,
                    } = item || {};
                    const to = `/chatwindow/${_id}`;
                    const isActive = activeChatId === _id;
                    // If chat is active (user is viewing it), unread count should be 0
                    const unread = isActive ? 0 : (unreadCount || 0);
                    return (
                      <button
                        key={_id}
                        onClick={() => handleSidebarChatClick(name, to)}
                        onContextMenu={(e) =>
                          handleChatRightClick(e, {
                            id: _id,
                            username: name,
                            isGroup: item.isGroup || false,
                            isFavorite: !!item.isFavorite,
                            isArchived: !!item.isArchived,
                            isPinned: !!item.isPinned,
                            isMuted: !!item.isMuted,
                            mutedUntil: item.mutedUntil || null,
                          })
                        }
                        className={`group flex items-center gap-4 py-3 px-6 cursor-pointer w-full text-left relative sidebar-hover sidebar-text ${
                          idx !== filteredUsers.length - 1
                            ? "border-b sidebar-border"
                            : ""
                        } ${
                          isActive
                            ? "border bg-blue-100 border-blue-500 dark:bg-blue-600/25 dark:border-blue-500"
                            : ""
                        }`}
                      >
                        {renderChatAvatar(item, name, isNameLoading(name))}
                        <div className="flex flex-col items-start flex-1 min-w-0">
                          <div className="flex items-center justify-between w-full gap-2">
                            <span className="font-medium tracking-wide truncate">
                              {name && !isNameLoading(name) ? (
                                formatName(name)
                              ) : (
                                <span className="inline-block h-4 w-28 bg-gray-200 dark:bg-gray-700 rounded animate-pulse" />
                              )}
                            </span>
                            {lastMessageTime && (
                              <span className="text-xs sidebar-secondary-text whitespace-nowrap flex-shrink-0">
                                {formatChatTimestamp(lastMessageTime)}
                              </span>
                            )}
                          </div>
                          {lastMessage && (
                            <div className="flex items-center justify-between w-full gap-2 mt-0.5">
                              <span className="text-sm sidebar-secondary-text truncate flex-1 min-w-0">
                                {truncateMessage(lastMessage)}
                              </span>
                              {unread > 0 && (
                                <span className="flex items-center justify-center bg-red-600 text-white text-[10px] font-bold rounded-full w-5 h-5 min-w-[20px] flex-shrink-0">
                                  {unread > 99 ? "99+" : unread}
                                </span>
                              )}
                            </div>
                          )}
                          {!lastMessage && unread > 0 && (
                            <div className="flex items-center justify-end w-full mt-0.5">
                              <span className="flex items-center justify-center bg-red-600 text-white text-[10px] font-bold rounded-full w-5 h-5 min-w-[20px] flex-shrink-0">
                                {unread > 99 ? "99+" : unread}
                              </span>
                            </div>
                          )}
                        </div>
                      </button>
                    );
                  })
              )
            ) : currentFilter === "requests" ? (
              // Dedicated Chat Requests List View
              <nav>
                {chatRequests.length === 0 ? (
                  <div className="text-center text-gray-400 py-10">
                    No new chat requests
                  </div>
                ) : (
                  chatRequests.map((request) => {
                    const to = `/chatwindow/${request.chatHeadId}`;
                    const isActive = activeChatId === request.chatHeadId;
                    // If chat is active (user is viewing it), unread count should be 0
                    const displayUnreadCount = isActive ? 0 : (request.unreadCount || 0);
                    return (
                      <button
                        key={request._id}
                        onClick={() => handleChatRequestClick(request)}
                        onContextMenu={(e) =>
                          handleChatRightClick(e, {
                            id: request._id,
                            username: request.name,
                            isGroup: false,
                            isPinned: false,
                            isMuted: false,
                            mutedUntil: null,
                          })
                        }
                        className={`group flex items-center gap-4 py-3 px-6 cursor-pointer w-full text-left relative sidebar-hover sidebar-text ${
                          isActive
                            ? darkMode
                              ? "bg-blue-500/20 border border-blue-500/30"
                              : "bg-blue-100 border-blue-500"
                            : ""
                        }`}
                      >
                        {renderChatAvatar(
                          request,
                          request.name,
                          isNameLoading(request.name)
                        )}
                        <div className="flex flex-col items-start flex-1 min-w-0">
                          <div className="flex items-center justify-between w-full gap-2">
                            <span className="font-medium tracking-wide truncate">
                              {request.name && !isNameLoading(request.name) ? (
                                formatName(request.name)
                              ) : (
                                <span className="inline-block h-4 w-28 bg-gray-200 dark:bg-gray-700 rounded animate-pulse" />
                              )}
                            </span>
                            {request.lastMessageTime && (
                              <span className="text-xs sidebar-secondary-text whitespace-nowrap flex-shrink-0">
                                {formatChatTimestamp(request.lastMessageTime)}
                              </span>
                            )}
                          </div>
                          {request.lastMessage && (
                            <div className="flex items-center justify-between w-full gap-2 mt-0.5">
                              <span className="text-sm sidebar-secondary-text truncate flex-1 min-w-0">
                                {truncateMessage(request.lastMessage)}
                              </span>
                              {displayUnreadCount > 0 && (
                                <span className="flex items-center justify-center bg-red-600 text-white text-[10px] font-bold rounded-full w-5 h-5 min-w-[20px] flex-shrink-0">
                                  {displayUnreadCount > 99
                                    ? "99+"
                                    : displayUnreadCount}
                                </span>
                              )}
                            </div>
                          )}
                          {!request.lastMessage && displayUnreadCount > 0 && (
                            <div className="flex items-center justify-end w-full mt-0.5">
                              <span className="flex items-center justify-center bg-red-600 text-white text-[10px] font-bold rounded-full w-5 h-5 min-w-[20px] flex-shrink-0">
                                {displayUnreadCount > 99
                                  ? "99+"
                                  : displayUnreadCount}
                              </span>
                            </div>
                          )}
                        </div>
                      </button>
                    );
                  })
                )}
              </nav>
            ) : currentFilter === "favorites" ? (
              filteredUsers.filter((u) => !!u.isFavorite).length === 0 ? (
                <div className="text-center text-gray-400 py-10">
                  No favorites
                </div>
              ) : (
                filteredUsers
                  .filter((u) => !!u.isFavorite)
                  .map((item, idx) => {
                    const {
                      _id,
                      name,
                      unreadCount,
                      isFavorite,
                      lastMessage,
                      lastMessageTime,
                    } = item || {};
                    const to = `/chatwindow/${_id}`;
                    const isActive = activeChatId === _id;
                    // If chat is active (user is viewing it), unread count should be 0
                    const unread = isActive ? 0 : (unreadCount || 0);
                    return (
                      <button
                        key={_id}
                        onClick={() => handleSidebarChatClick(name, to)}
                        onContextMenu={(e) =>
                          handleChatRightClick(e, {
                            id: _id,
                            username: name,
                            isGroup: item.isGroup || false,
                            isFavorite: !!isFavorite,
                            isArchived: !!item.isArchived,
                            isPinned: !!item.isPinned,
                            isMuted: !!item.isMuted,
                            mutedUntil: item.mutedUntil || null,
                          })
                        }
                        className={`group flex items-center gap-4 py-3 px-6 cursor-pointer w-full text-left relative sidebar-hover sidebar-text ${
                          idx !== filteredUsers.length - 1
                            ? "border-b sidebar-border"
                            : ""
                        } ${
                          isActive
                            ? "border bg-blue-100 border-blue-500 dark:bg-blue-600/25 dark:border-blue-500"
                            : ""
                        }`}
                      >
                        {renderChatAvatar(item, name, isNameLoading(name))}
                        <div className="flex flex-col items-start flex-1 min-w-0">
                          <div className="flex items-center justify-between w-full gap-2">
                            <span className="font-medium tracking-wide truncate">
                              {name && !isNameLoading(name) ? (
                                formatName(name)
                              ) : (
                                <span className="inline-block h-4 w-28 bg-gray-200 dark:bg-gray-700 rounded animate-pulse" />
                              )}
                            </span>
                            {lastMessageTime && (
                              <span className="text-xs sidebar-secondary-text whitespace-nowrap flex-shrink-0">
                                {formatChatTimestamp(lastMessageTime)}
                              </span>
                            )}
                          </div>
                          {lastMessage && (
                            <div className="flex items-center justify-between w-full gap-2 mt-0.5">
                              <span className="text-sm sidebar-secondary-text truncate flex-1 min-w-0">
                                {truncateMessage(lastMessage)}
                              </span>
                              {unread > 0 && (
                                <span className="flex items-center justify-center bg-red-600 text-white text-[10px] font-bold rounded-full w-5 h-5 min-w-[20px] flex-shrink-0">
                                  {unread > 99 ? "99+" : unread}
                                </span>
                              )}
                            </div>
                          )}
                          {!lastMessage && unread > 0 && (
                            <div className="flex items-center justify-end w-full mt-0.5">
                              <span className="flex items-center justify-center bg-red-600 text-white text-[10px] font-bold rounded-full w-5 h-5 min-w-[20px] flex-shrink-0">
                                {unread > 99 ? "99+" : unread}
                              </span>
                            </div>
                          )}
                        </div>
                      </button>
                    );
                  })
              )
            ) : currentFilter === "groups" ? (
              filteredUsers.filter((u) => !!u.isGroup).length === 0 ? (
                <div className="text-center text-gray-400 py-10">No groups</div>
              ) : (
                filteredUsers
                  .filter((u) => !!u.isGroup)
                  .map((item, idx) => {
                    const {
                      _id,
                      name,
                      unreadCount,
                      isGroup,
                      lastMessage,
                      lastMessageTime,
                    } = item || {};
                    const to = `/chatwindow/${_id}`;
                    const isActive = activeChatId === _id;
                    // If chat is active (user is viewing it), unread count should be 0
                    const unread = isActive ? 0 : (unreadCount || 0);
                    return (
                      <button
                        key={_id}
                        onClick={() => handleSidebarChatClick(name, to)}
                        onContextMenu={(e) =>
                          handleChatRightClick(e, {
                            id: _id,
                            username: name,
                            isGroup: !!isGroup,
                            isFavorite: !!item.isFavorite,
                            isArchived: !!item.isArchived,
                            isPinned: !!item.isPinned,
                            isMuted: !!item.isMuted,
                            mutedUntil: item.mutedUntil || null,
                          })
                        }
                        className={`group flex items-center gap-4 py-3 px-6 cursor-pointer w-full text-left relative sidebar-hover sidebar-text ${
                          idx !== filteredUsers.length - 1
                            ? "border-b sidebar-border"
                            : ""
                        } ${
                          isActive
                            ? "border bg-blue-100 border-blue-500 dark:bg-blue-600/25 dark:border-blue-500"
                            : ""
                        }`}
                      >
                        {renderChatAvatar(item, name, isNameLoading(name))}
                        <div className="flex flex-col items-start flex-1 min-w-0">
                          <div className="flex items-center justify-between w-full gap-2">
                            <span className="font-medium tracking-wide truncate">
                              {name && !isNameLoading(name) ? (
                                formatName(name)
                              ) : (
                                <span className="inline-block h-4 w-28 bg-gray-200 dark:bg-gray-700 rounded animate-pulse" />
                              )}
                            </span>
                            {lastMessageTime && (
                              <span className="text-xs sidebar-secondary-text whitespace-nowrap flex-shrink-0">
                                {formatChatTimestamp(lastMessageTime)}
                              </span>
                            )}
                          </div>
                          {lastMessage && (
                            <div className="flex items-center justify-between w-full gap-2 mt-0.5">
                              <span className="text-sm sidebar-secondary-text truncate flex-1 min-w-0">
                                {truncateMessage(lastMessage)}
                              </span>
                              {unread > 0 && (
                                <span className="flex items-center justify-center bg-red-600 text-white text-[10px] font-bold rounded-full w-5 h-5 min-w-[20px] flex-shrink-0">
                                  {unread > 99 ? "99+" : unread}
                                </span>
                              )}
                            </div>
                          )}
                          {!lastMessage && unread > 0 && (
                            <div className="flex items-center justify-end w-full mt-0.5">
                              <span className="flex items-center justify-center bg-red-600 text-white text-[10px] font-bold rounded-full w-5 h-5 min-w-[20px] flex-shrink-0">
                                {unread > 99 ? "99+" : unread}
                              </span>
                            </div>
                          )}
                        </div>
                      </button>
                    );
                  })
              )
            ) : currentFilter === "archived" ? (
              filteredUsers.filter((u) => !!u.isArchived).length === 0 ? (
                <div className="text-center text-gray-400 py-10">
                  No archived chats
                </div>
              ) : (
                filteredUsers
                  .filter((u) => !!u.isArchived)
                  .map((item, idx) => {
                    const {
                      _id,
                      name,
                      unreadCount,
                      isArchived,
                      lastMessage,
                      lastMessageTime,
                    } = item || {};
                    const to = `/chatwindow/${_id}`;
                    const isActive = activeChatId === _id;
                    // If chat is active (user is viewing it), unread count should be 0
                    const unread = isActive ? 0 : (unreadCount || 0);
                    return (
                      <button
                        key={_id}
                        onClick={() => handleSidebarChatClick(name, to)}
                        onContextMenu={(e) =>
                          handleChatRightClick(e, {
                            id: _id,
                            username: name,
                            isGroup: item.isGroup || false,
                            isFavorite: !!item.isFavorite,
                            isArchived: !!isArchived,
                            isPinned: !!item.isPinned,
                            isMuted: !!item.isMuted,
                            mutedUntil: item.mutedUntil || null,
                          })
                        }
                        className={`group flex items-center gap-4 py-3 px-6 cursor-pointer w-full text-left relative sidebar-hover sidebar-text ${
                          idx !== filteredUsers.length - 1
                            ? "border-b sidebar-border"
                            : ""
                        } ${
                          isActive
                            ? "border bg-blue-100 border-blue-500 dark:bg-blue-600/25 dark:border-blue-500"
                            : ""
                        }`}
                      >
                        {renderChatAvatar(item, name, isNameLoading(name))}
                        <div className="flex flex-col items-start flex-1 min-w-0">
                          <div className="flex items-center justify-between w-full gap-2">
                            <span className="font-medium tracking-wide truncate">
                              {name && !isNameLoading(name) ? (
                                formatName(name)
                              ) : (
                                <span className="inline-block h-4 w-28 bg-gray-200 dark:bg-gray-700 rounded animate-pulse" />
                              )}
                            </span>
                            {lastMessageTime && (
                              <span className="text-xs sidebar-secondary-text whitespace-nowrap flex-shrink-0">
                                {formatChatTimestamp(lastMessageTime)}
                              </span>
                            )}
                          </div>
                          {lastMessage && (
                            <div className="flex items-center justify-between w-full gap-2 mt-0.5">
                              <span className="text-sm sidebar-secondary-text truncate flex-1 min-w-0">
                                {truncateMessage(lastMessage)}
                              </span>
                              {unread > 0 && (
                                <span className="flex items-center justify-center bg-red-600 text-white text-[10px] font-bold rounded-full w-5 h-5 min-w-[20px] flex-shrink-0">
                                  {unread > 99 ? "99+" : unread}
                                </span>
                              )}
                            </div>
                          )}
                          {!lastMessage && unread > 0 && (
                            <div className="flex items-center justify-end w-full mt-0.5">
                              <span className="flex items-center justify-center bg-red-600 text-white text-[10px] font-bold rounded-full w-5 h-5 min-w-[20px] flex-shrink-0">
                                {unread > 99 ? "99+" : unread}
                              </span>
                            </div>
                          )}
                        </div>
                      </button>
                    );
                  })
              )
            ) : filteredUsers.filter(Boolean).length === 0 && !isChatLoading ? (
              <div className="text-center text-gray-400 py-10">
                No chats available
              </div>
            ) : (
              filteredUsers.filter(Boolean).map((item, idx) => {
                const {
                  _id,
                  name,
                  participants = [],
                  unreadCount,
                  lastMessage,
                  lastMessageTime,
                } = item || {};

                if (item?.isArchived) {
                  return null; // hide archived from default list
                }

                // Get the other user's ID from participants (not the current user) - only for individual chats
                const otherUserId = Array.isArray(participants)
                  ? participants.find((id) => id !== (chatUser?._id || ""))
                  : undefined;

                const to = `/chatwindow/${_id}`;

                // Fix selection logic: compare chatHeadId with the current URL chatHeadId
                const isActive = activeChatId === _id;
                
                // If chat is active (user is viewing it), unread count should be 0
                const unread = isActive ? 0 : (unreadCount || 0);

                return (
                  <button
                    key={_id}
                    onClick={() => handleSidebarChatClick(name, to)}
                    onContextMenu={(e) =>
                      handleChatRightClick(e, {
                        id: _id,
                        username: name,
                        isGroup: item.isGroup || false,
                        isFavorite: !!item.isFavorite,
                        isArchived: !!item.isArchived,
                        isPinned: !!item.isPinned,
                        isMuted: !!item.isMuted,
                        mutedUntil: item.mutedUntil || null,
                      })
                    }
                    className={`group flex items-center gap-4 py-3 px-6 cursor-pointer w-full text-left relative sidebar-hover sidebar-text ${
                      idx !== filteredUsers.length - 1
                        ? "border-b sidebar-border"
                        : ""
                    } ${
                      isActive
                        ? "border bg-blue-100 border-blue-500 dark:bg-blue-600/25 dark:border-blue-500"
                        : ""
                    }`}
                  >
                    {renderChatAvatar(item, name, isNameLoading(name))}

                    <div className="flex flex-col items-start flex-1 min-w-0">
                      <div className="flex items-center justify-between w-full gap-2">
                        <span className="font-medium tracking-wide truncate">
                          {name && !isNameLoading(name) ? (
                            formatName(name || "Unknown User")
                          ) : (
                            <span className="inline-block h-4 w-28 bg-gray-200 dark:bg-gray-700 rounded animate-pulse" />
                          )}
                        </span>
                        <div className="flex items-center gap-2 flex-shrink-0">
                          {lastMessageTime && (
                            <span className="text-xs sidebar-secondary-text whitespace-nowrap">
                              {formatChatTimestamp(lastMessageTime)}
                            </span>
                          )}
                          {(item?.isPinned || item?.isMuted) && (
                            <div className="flex items-center gap-1">
                              {item?.isPinned && (
                                <Pin
                                  className="h-4 w-4 sidebar-secondary-text"
                                  title="Pinned"
                                  style={{ transform: "rotate(45deg)" }}
                                />
                              )}
                              {item?.isMuted && (
                                <BellOff
                                  className="h-4 w-4 sidebar-secondary-text"
                                  title="Muted"
                                />
                              )}
                            </div>
                          )}
                        </div>
                      </div>
                      {lastMessage && (
                        <div className="flex items-center justify-between w-full gap-2 mt-0.5">
                          <span className="text-sm sidebar-secondary-text truncate flex-1 min-w-0">
                            {truncateMessage(lastMessage)}
                          </span>
                          {unread > 0 && (
                            <span className="flex items-center justify-center bg-red-600 text-white text-[10px] font-bold rounded-full w-5 h-5 min-w-[20px] flex-shrink-0">
                              {unread > 99 ? "99+" : unread}
                            </span>
                          )}
                        </div>
                      )}
                      {!lastMessage && unread > 0 && (
                        <div className="flex items-center justify-end w-full mt-0.5">
                          <span className="flex items-center justify-center bg-red-600 text-white text-[10px] font-bold rounded-full w-5 h-5 min-w-[20px] flex-shrink-0">
                            {unread > 99 ? "99+" : unread}
                          </span>
                        </div>
                      )}
                    </div>
                  </button>
                );
              })
            )}
          </nav>
        )}
      </div>

      {/* User Profile Section - Bottom of Sidebar */}

      {/* <div className="border-t sidebar-border bg-inherit">

        <div className="px-6 py-4">

          <UserProfile />

        </div>

      </div> */}

      {/* Popovers only for chats mode */}

      {mode === "chats" && (
        <>
          {/* New Chat Popover */}

          {showNewChat && (
            <NewChatPopover
              popoverPosition={popoverPosition}
              setShowNewChat={setShowNewChat}
              modalSearch={modalSearch}
              setModalSearch={setModalSearch}
              groupMode={groupMode}
              setGroupMode={setGroupMode}
              groupStep={groupStep}
              setGroupStep={setGroupStep}
              selectedGroupUsers={selectedGroupUsers}
              setSelectedGroupUsers={setSelectedGroupUsers}
              groupIcon={groupIcon}
              setGroupIcon={setGroupIcon}
              groupName={groupName}
              setGroupName={setGroupName}
              groupIconInputRef={groupIconInputRef}
              showGroupCancelModal={showGroupCancelModal}
              setShowGroupCancelModal={setShowGroupCancelModal}
              userDataChats={allUsers}
              handleCreateGroup={handleCreateGroup}
              darkMode={darkMode}
              filteredModalUsers={filteredModalUsers}
              handleContactClick={handleContactClick}
              loadingUsers={loadingUsers}
              isCreatingGroup={isCreatingGroup}
              disableBack={true}
            />
          )}

          {/* Unread Messages Popover */}

          {showUnreadPopover && (
            <div
              className="fixed z-50 unread-popover rounded-md shadow-2xl sidebar-card-bg sidebar-card-border border"
              style={{
                top: popoverPosition.top,

                left: popoverPosition.left,

                width: 360,

                minHeight: 200,

                maxHeight: "60vh",

                padding: 0,
              }}
            >
              {/* Close button */}

              <button
                className="absolute top-4 right-4 p-2 rounded-full sidebar-hover sidebar-secondary-text"
                onClick={() => setShowUnreadPopover(false)}
                aria-label="Close unread messages"
              >
                <X className="h-5 w-5" />
              </button>

              {/* Title */}

              <div className="px-6 pt-6 pb-2">
                <h3 className="text-2xl font-bold sidebar-text">
                  Unread messages
                </h3>
              </div>

              {/* Unread contacts list */}

              <div
                className="flex-1 px-6 pb-6"
                style={{
                  maxHeight: 240,

                  overflowY: "auto",

                  overflowX: "hidden",
                }}
              >
                {unreadUsers.length === 0 ? (
                  <div className="text-center text-gray-400 py-10">
                    No unread messages.
                  </div>
                ) : (
                  unreadUsers.map((user) => (
                    <button
                      key={user.id}
                      className={`w-full flex items-center gap-3 py-2 px-2 rounded-lg transition-colors mb-1 ${
                        selectedUserId === (user._id || user.id || user.userId)
                          ? "bg-blue-500/20 border border-blue-500/30"
                          : "sidebar-hover"
                      }`}
                      onClick={() => handleContactClick(user)}
                    >
                      <div className="w-9 h-9 rounded-full bg-blue-500 flex items-center justify-center text-white font-semibold text-sm shadow">
                        {user.username.charAt(0).toUpperCase()}
                      </div>

                      <div className="flex flex-col items-start flex-1 min-w-0">
                        <span className="font-medium sidebar-text truncate">
                          {user.username}
                        </span>
                      </div>

                      <span className="ml-auto flex items-center justify-center bg-red-600 text-white text-xs font-bold rounded-full w-6 h-6">
                        {unreadCounts[user.username]}
                      </span>
                    </button>
                  ))
                )}
              </div>
            </div>
          )}
        </>
      )}

      {/* Group cancel confirmation modal */}

      {showGroupCancelModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
          <div className="sidebar-bg rounded-xl shadow-2xl p-8 w-full max-w-md flex flex-col items-center border sidebar-border">
            <h2 className="text-xl font-bold mb-2 sidebar-text">
              Cancel creating group?
            </h2>

            <p className="mb-6 sidebar-secondary-text text-center">
              Your group members, group name and icon will not be saved.
            </p>

            <div className="flex gap-4 w-full justify-center">
              <button
                className="px-6 py-2 rounded bg-blue-600 text-white font-semibold hover:bg-blue-700 transition"
                onClick={() => {
                  setGroupMode(false);

                  setSelectedGroupUsers([]);

                  setShowGroupCancelModal(false);
                }}
              >
                Yes, cancel
              </button>

              <button
                className="px-6 py-2 rounded sidebar-bg sidebar-text font-semibold hover:bg-blue-100 dark:hover:bg-blue-900/30 transition border sidebar-border"
                onClick={() => setShowGroupCancelModal(false)}
              >
                Go back
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Chat Context Menu */}

      {showContextMenu && selectedChatForContext && (
        <div
          className="fixed z-50 chat-context-menu rounded-lg shadow-2xl sidebar-card-bg sidebar-card-border border py-2"
          style={{
            left: contextMenuPosition.x,

            top: contextMenuPosition.y,

            minWidth: 200,
          }}
        >
          <button
            onClick={handleMarkAsRead}
            className="w-full flex items-center gap-3 px-4 py-2.5 sidebar-text hover:bg-sidebar-hover transition text-left"
          >
            <MessageCircle className="h-4 w-4 sidebar-secondary-text" />
            Mark as read
          </button>

          <button
            onClick={handlePinToTop}
            className="w-full flex items-center gap-3 px-4 py-2.5 sidebar-text hover:bg-sidebar-hover transition text-left"
          >
            <Pin className="h-4 w-4 sidebar-secondary-text" />
            {selectedChatForContext?.isPinned ? "Unpin" : "Pin to top"}
          </button>

          <button
            onClick={handleAddToFavorites}
            className="w-full flex items-center gap-3 px-4 py-2.5 sidebar-text hover:bg-sidebar-hover transition text-left"
          >
            <Heart className="h-4 w-4 sidebar-secondary-text" />
            {selectedChatForContext?.isFavorite
              ? "Remove from favorites"
              : "Add to favorites"}
          </button>

          <button
            onClick={handleMute}
            className="w-full flex items-center gap-3 px-4 py-2.5 sidebar-text hover:bg-sidebar-hover transition text-left"
          >
            {selectedChatForContext?.isMuted ? (
              <BellOff className="h-4 w-4 sidebar-secondary-text" />
            ) : (
              <Bell className="h-4 w-4 sidebar-secondary-text" />
            )}
            <span className="flex-1 text-left">
              {selectedChatForContext?.isMuted ? "Muted" : "Mute"}
            </span>
            <ChevronRight className="h-4 w-4 sidebar-secondary-text" />
          </button>

          <button
            onClick={handleArchive}
            className="w-full flex items-center gap-3 px-4 py-2.5 sidebar-text hover:bg-sidebar-hover transition text-left"
          >
            <Archive className="h-4 w-4 sidebar-secondary-text" />
            {selectedChatForContext?.isArchived ? "Unarchive" : "Archive"}
          </button>

          <button
            onClick={handleDeleteChat}
            className="w-full flex items-center gap-3 px-4 py-2.5 sidebar-text hover:bg-sidebar-hover transition text-left"
          >
            <Trash2 className="h-4 w-4 sidebar-secondary-text" />
            Delete chat
          </button>

          {/* Exit group button - commented out per requirements */}
          {/* {selectedChatForContext.isGroup && (
            <button
              onClick={handleExitGroup}
              className="w-full flex items-center gap-3 px-4 py-2.5 sidebar-text hover:bg-sidebar-hover transition text-left"
            >
              <LogOut className="h-4 w-4 sidebar-secondary-text" />
              Exit group
            </button>
          )} */}

          {/* Pop-out chat button - commented out per requirements */}
          {/* <button
            onClick={handlePopOutChat}
            className="w-full flex items-center gap-3 px-4 py-2.5 sidebar-text hover:bg-sidebar-hover transition text-left"
          >
            <ExternalLink className="h-4 w-4 sidebar-secondary-text" />
            Pop-out chat
          </button> */}
        </div>
      )}

      {/* Mute submenu */}
      {showMuteSubmenu && selectedChatForContext && (
        <div
          ref={muteSubmenuRef}
          className="fixed z-50 rounded-md shadow-lg sidebar-card-bg sidebar-card-border border py-1 chat-mute-submenu"
          style={{
            left: muteSubmenuPosition.x,
            top: muteSubmenuPosition.y,
            minWidth: 160,
          }}
        >
          {selectedChatForContext.isMuted ? (
            <>
              <div className="px-3 py-1 text-[11px] font-semibold sidebar-secondary-text tracking-wide">
                {selectedChatForContext.mutedUntil
                  ? `Muted until ${new Date(
                      selectedChatForContext.mutedUntil
                    ).toLocaleTimeString([], {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}`
                  : "Muted"}
              </div>
              <button
                onClick={performUnmute}
                className="w-full flex items-center gap-3 px-3 py-2 sidebar-text hover:bg-sidebar-hover text-left text-sm"
              >
                <Bell className="h-4 w-4 sidebar-secondary-text" /> Unmute
              </button>
            </>
          ) : (
            <>
              <div className="px-3 py-1 text-[11px] font-semibold sidebar-secondary-text tracking-wide">
                Mute for
              </div>
              {/* Backend does not accept 1h; remove option to prevent 400 */}
              <button
                onClick={() => performMute("8h")}
                className="w-full px-3 py-2 text-left sidebar-text hover:bg-sidebar-hover text-sm"
              >
                For 8 hours
              </button>
              <button
                onClick={() => performMute("1w")}
                className="w-full px-3 py-2 text-left sidebar-text hover:bg-sidebar-hover text-sm"
              >
                For 1 week
              </button>
              <button
                onClick={() => performMute("always")}
                className="w-full px-3 py-2 text-left sidebar-text hover:bg-sidebar-hover text-sm"
              >
                Always
              </button>
            </>
          )}
        </div>
      )}

      {/* Delete Chat Confirmation Modal */}
      {showDeleteConfirm && selectedChatForContext && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
          <div className="w-[440px] rounded-lg p-5 sidebar-bg sidebar-text border sidebar-border">
            <h3 className="text-lg font-semibold mb-2">
              Delete chat with{" "}
              {selectedChatForContext.name ||
                selectedChatForContext.username ||
                "this contact"}
              ?
            </h3>
            <p className="text-sm sidebar-secondary-text mb-5">
              This will permanently delete this chat and all its messages. This
              action cannot be undone.
            </p>
            <div className="flex justify-end gap-2">
              <button
                onClick={() => {
                  setShowDeleteConfirm(false);
                  setSelectedChatForContext(null);
                }}
                className="px-4 py-2 rounded sidebar-hover"
              >
                Cancel
              </button>
              <button
                onClick={handleConfirmDelete}
                className="px-4 py-2 rounded bg-red-600 text-white hover:bg-red-700"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
