import React, { useRef, useState, useEffect, useCallback } from "react";
import ImageAvatar from "../ui/ImageAvatar";
import {
  Phone,
  Video,
  Search,
  MoreHorizontal,
  X,
  ArrowLeft,
  Trash2,
  FileText,
  Ban,
  Loader2,
  Pencil,
  Users,
  ChevronDown,
  LogOut,
} from "lucide-react";
import { Tooltip } from "react-tooltip";
import { useUserStatus } from "../../store/hooks/useUserStatus";
import socketService from "../../services/socketService";
import messageService from "../../services/messageService";
import fileService from "../../services/fileService";
import { toast } from "react-toastify";
import MediaLinksDocsModal from "./MediaLinksDocsModal";
import EditGroupNameModal from "./EditGroupNameModal";
import ChooseGroupPictureModal from "./ChooseGroupPictureModal";
import MeetNowDropdown from "./MeetNowDropdown";
import GroupDetailsDropdown from "./GroupDetailsDropdown";
import MessageSearch from "./MessageSearch";

const headerActions = [
  { icon: Phone, onClick: () => {}, label: "call" },
  { icon: Video, onClick: () => {}, label: "video" },
  { icon: Search, onClick: null, label: "search-toggle" },
  { icon: MoreHorizontal, onClick: () => {}, label: "more" },
];

export default function ChatHeader({
  selectedUser,
  status,
  showSearch,
  setShowSearch,
  searchQuery,
  setSearchQuery,
  showHeaderMenu,
  setShowHeaderMenu,
  headerMenuPosition,
  setHeaderMenuPosition,
  darkMode,
  onVoiceCall,
  onVideoCall,
  isConnected,
  getUserStatus,
  selectedUserId,
  onBack,
  chatHeadId,
  onDeleteChat,
  // New chat search props
  isNewChatMode,
  userSearchQuery,
  setUserSearchQuery,
  handleUserSearch,
  searchResults,
  showUserSearch,
  setShowUserSearch,
  handleUserSelect,
  loadingUsers,
  nameLoading = false,
  currentUserId,
  isLeft = false,
  // Message search navigation props
  messages = [],
  messageRefs = { current: {} },
}) {
  const headerMenuRef = useRef(null);
  const headerMenuButtonRef = useRef(null);
  const [showBlockConfirm, setShowBlockConfirm] = useState(false);
  const [showUnblockConfirm, setShowUnblockConfirm] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [showLeaveConfirm, setShowLeaveConfirm] = useState(false);
  const [isBlocking, setIsBlocking] = useState(false);
  const [isUnblocking, setIsUnblocking] = useState(false);
  const [isLeaving, setIsLeaving] = useState(false);
  const [showMediaLinksDocsModal, setShowMediaLinksDocsModal] = useState(false);
  const [showEditGroupNameModal, setShowEditGroupNameModal] = useState(false);
  const [editGroupNamePosition, setEditGroupNamePosition] = useState({
    x: 0,
    y: 0,
  });
  const editGroupNameButtonRef = useRef(null);
  const [showChooseGroupPictureModal, setShowChooseGroupPictureModal] =
    useState(false);
  const [showMeetNowDropdown, setShowMeetNowDropdown] = useState(false);
  const [meetNowPosition, setMeetNowPosition] = useState({ x: 0, y: 0 });
  const meetNowButtonRef = useRef(null);
  const [showGroupDetailsDropdown, setShowGroupDetailsDropdown] =
    useState(false);
  const [groupDetailsPosition, setGroupDetailsPosition] = useState({
    x: 0,
    y: 0,
  });
  const groupDetailsButtonRef = useRef(null);

  // Check if this is a group chat
  const isGroupChat = Array.isArray(selectedUser);

  // Use Redux for user status management
  const { getUserStatus: getReduxUserStatus } = useUserStatus();

  // Get real-time user status from Redux
  const userStatus = selectedUserId ? getReduxUserStatus(selectedUserId) : null;
  const rawStatus =
    userStatus?.status ||
    (typeof status === "string" ? status.toLowerCase() : "offline");
  const isOnline = rawStatus === "online";

  // WhatsApp-like last seen formatter
  const formatLastSeen = (iso) => {
    try {
      const d = new Date(iso);
      const now = new Date();
      const sameDay =
        d.getFullYear() === now.getFullYear() &&
        d.getMonth() === now.getMonth() &&
        d.getDate() === now.getDate();
      const y = new Date(now);
      y.setDate(now.getDate() - 1);
      const isYesterday =
        d.getFullYear() === y.getFullYear() &&
        d.getMonth() === y.getMonth() &&
        d.getDate() === y.getDate();
      const time = d.toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
      });
      if (sameDay) return `Last seen today at ${time}`;
      if (isYesterday) return `Last seen yesterday at ${time}`;
      const date = d.toLocaleDateString();
      return `Last seen ${date} at ${time}`;
    } catch {
      return "Offline";
    }
  };

  // Display text rules per WhatsApp style
  const displayStatus = (() => {
    if (!userStatus) return status;
    if (isOnline) return "Online";
    if (userStatus.lastSeen) return formatLastSeen(userStatus.lastSeen);
    return "Offline";
  })();

  // Outside clicks for header menu
  // Note: MessageSearch handles its own outside clicks
  // Note: MeetNowDropdown and GroupDetailsDropdown handle their own outside clicks
  useEffect(() => {
    const handle = (e) => {
      if (
        showHeaderMenu &&
        headerMenuRef.current &&
        !headerMenuRef.current.contains(e.target) &&
        !e.target.closest('[aria-label="chat-header-menu-toggle"]')
      ) {
        setShowHeaderMenu(false);
      }
      // Removed meetNowDropdown handling - it's handled by the component itself
    };
    document.addEventListener("mousedown", handle);
    return () => document.removeEventListener("mousedown", handle);
  }, [showHeaderMenu, setShowHeaderMenu]);

  const toggleSearch = () => {
    setShowSearch((v) => !v);
    setSearchQuery("");
  };

  // Handle CTRL+F / CMD+F keyboard shortcut to open search
  useEffect(() => {
    const handleKeyDown = (e) => {
      // Check for CTRL+F (Windows/Linux) or CMD+F (Mac)
      if ((e.ctrlKey || e.metaKey) && e.key === "f") {
        e.preventDefault();
        // Open search if not already open
        if (!showSearch) {
          setShowSearch(true);
          // Focus will be handled by MessageSearch component's useEffect
        }
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [showSearch, setShowSearch]);

  // Determine if Mac for tooltip text
  const isMac =
    navigator.platform.toLowerCase().includes("mac") ||
    navigator.userAgent.toLowerCase().includes("mac");
  const tooltipText = isMac ? "Cmd+F to search" : "Ctrl+F to search";

  const updateMenuPosition = useCallback(() => {
    if (!headerMenuButtonRef.current) return;
    const rect = headerMenuButtonRef.current.getBoundingClientRect();
    const menuWidth = 200; // minWidth from menu
    const windowWidth = window.innerWidth;
    const margin = 8; // Small gap from right edge

    // Position menu aligned to right edge of button
    let x = rect.right - menuWidth;

    // Ensure menu doesn't go off-screen on the left
    if (x < margin) {
      x = margin;
    }

    // Ensure menu doesn't go off-screen on the right
    if (x + menuWidth > windowWidth - margin) {
      x = windowWidth - menuWidth - margin;
    }

    setHeaderMenuPosition({ x, y: rect.bottom + 8 });
  }, []);

  const handleShowHeaderMenu = (e) => {
    e.preventDefault();
    e.stopPropagation();
    updateMenuPosition();
    setShowHeaderMenu((v) => !v);
  };

  // Update menu position on window resize when menu is open
  useEffect(() => {
    if (!showHeaderMenu) return;

    const handleResize = () => {
      updateMenuPosition();
    };

    window.addEventListener("resize", handleResize);
    window.addEventListener("scroll", handleResize, true);

    return () => {
      window.removeEventListener("resize", handleResize);
      window.removeEventListener("scroll", handleResize, true);
    };
  }, [showHeaderMenu, updateMenuPosition]);

  const getBlockedUsers = () => {
    try {
      const raw = localStorage.getItem("blockedUsers") || "[]";
      const arr = JSON.parse(raw);
      return Array.isArray(arr) ? arr : [];
    } catch {
      return [];
    }
  };

  const setBlockedUsers = (arr) => {
    try {
      localStorage.setItem("blockedUsers", JSON.stringify(arr));
      window.dispatchEvent(new CustomEvent("blocked-updated"));
    } catch {}
  };

  const isBlocked = !!(
    selectedUserId && getBlockedUsers().includes(selectedUserId)
  );

  // Resolve group photo for active chat from localStorage chatList
  const [groupPhotoUrl, setGroupPhotoUrl] = useState("");
  const [isGroupPhotoUpdating, setIsGroupPhotoUpdating] = useState(false);
  const [expectedNewPhotoUrl, setExpectedNewPhotoUrl] = useState(null);

  useEffect(() => {
    const resolve = () => {
      try {
        if (!chatHeadId) return;
        const saved = localStorage.getItem("chatList");
        if (!saved) return;
        const list = JSON.parse(saved) || [];
        const entry = list.find(
          (c) => c && (c._id === chatHeadId || c.chatHeadId === chatHeadId),
        );
        const url = entry?.groupPhoto || entry?.groupIcon || entry?.image;
        if (url) {
          setGroupPhotoUrl(url);
        } else {
          setGroupPhotoUrl("");
        }
      } catch {}
    };
    resolve();
    const handler = () => resolve();
    window.addEventListener("chat-list-updated", handler);

    // Listen for group photo update events
    const handleGroupPhotoUpdating = (event) => {
      const { chatHeadId: updatingChatHeadId } = event.detail || {};
      if (updatingChatHeadId === chatHeadId) {
        setIsGroupPhotoUpdating(true);
      }
    };

    const handleGroupPhotoUpdated = (event) => {
      const { chatHeadId: updatedChatHeadId, photoUrl } = event.detail || {};
      if (updatedChatHeadId === chatHeadId) {
        // Store the expected new photo URL
        if (photoUrl) {
          setExpectedNewPhotoUrl(photoUrl);
        }
        // Resolve the new photo URL from localStorage
        resolve();
        // Don't clear loader here - wait for image to actually load
      }
    };

    window.addEventListener("group-photo-updating", handleGroupPhotoUpdating);
    window.addEventListener("group-photo-updated", handleGroupPhotoUpdated);

    return () => {
      window.removeEventListener("chat-list-updated", handler);
      window.removeEventListener(
        "group-photo-updating",
        handleGroupPhotoUpdating,
      );
      window.removeEventListener(
        "group-photo-updated",
        handleGroupPhotoUpdated,
      );
    };
  }, [chatHeadId]);

  // Clear loader when the expected new image loads
  useEffect(() => {
    if (!isGroupPhotoUpdating || !expectedNewPhotoUrl) return;

    // Check if the current photo URL matches the expected new URL
    if (groupPhotoUrl === expectedNewPhotoUrl) {
      // Wait for the image to actually load
      const img = new Image();
      img.onload = () => {
        setIsGroupPhotoUpdating(false);
        setExpectedNewPhotoUrl(null);
      };
      img.onerror = () => {
        // Even on error, clear the loader after a delay
        setTimeout(() => {
          setIsGroupPhotoUpdating(false);
          setExpectedNewPhotoUrl(null);
        }, 1000);
      };
      img.src = expectedNewPhotoUrl;
    }
  }, [groupPhotoUrl, expectedNewPhotoUrl, isGroupPhotoUpdating]);

  // Resolve user profile image for one-to-one chats
  const [userAvatarUrl, setUserAvatarUrl] = useState("");
  useEffect(() => {
    const resolve = () => {
      try {
        if (!selectedUserId || Array.isArray(selectedUser)) return;
        const allUsersRaw = localStorage.getItem("allUsers");
        if (allUsersRaw) {
          const allUsers = JSON.parse(allUsersRaw);
          const user = allUsers.find(
            (u) =>
              u._id === selectedUserId ||
              u.id === selectedUserId ||
              u.userId === selectedUserId,
          );
          const url = user?.avatar || user?.userInfo?.profileImage;
          if (url) {
            setUserAvatarUrl(url);
          } else {
            setUserAvatarUrl("");
          }
        }
      } catch {}
    };
    resolve();
    const handler = () => resolve();
    window.addEventListener("chat-list-updated", handler);
    window.addEventListener("user-profile-updated", handler);
    return () => {
      window.removeEventListener("chat-list-updated", handler);
      window.removeEventListener("user-profile-updated", handler);
    };
  }, [selectedUserId, selectedUser]);

  const handleConfirmBlock = async () => {
    try {
      if (!selectedUserId) return;
      setIsBlocking(true);

      // Optimistically update blocked state immediately for instant UI feedback
      const next = Array.from(new Set([...getBlockedUsers(), selectedUserId]));
      setBlockedUsers(next);

      // Then call the API
      await socketService.blockUser(selectedUserId);

      toast.success("User blocked successfully");
    } catch (e) {
      // Revert optimistic update on failure
      const current = getBlockedUsers();
      const reverted = current.filter((id) => id !== selectedUserId);
      setBlockedUsers(reverted);
      toast.error("Failed to block user");
    } finally {
      setIsBlocking(false);
      setShowBlockConfirm(false);
      setShowHeaderMenu(false);
    }
  };

  const handleConfirmUnblock = async () => {
    try {
      if (!selectedUserId) return;
      setIsUnblocking(true);

      // Optimistically update unblocked state immediately for instant UI feedback
      const next = getBlockedUsers().filter((id) => id !== selectedUserId);
      setBlockedUsers(next);

      // Then call the API
      await socketService.unblockUser(selectedUserId);

      toast.success("User unblocked successfully");
    } catch (e) {
      // Revert optimistic update on failure
      const current = getBlockedUsers();
      const reverted = Array.from(new Set([...current, selectedUserId]));
      setBlockedUsers(reverted);
      toast.error("Failed to unblock user");
    } finally {
      setIsUnblocking(false);
      setShowUnblockConfirm(false);
      setShowHeaderMenu(false);
    }
  };

  const handleConfirmDelete = async () => {
    try {
      if (!chatHeadId) {
        toast.error("Error: No chat ID found");
        return;
      }

      // Call the delete chat head function
      const result = await socketService.deleteChatHead(chatHeadId);

      if (result.status) {
        // Remove the chat from local storage immediately
        const savedChatList = localStorage.getItem("chatList");
        if (savedChatList) {
          const chatList = JSON.parse(savedChatList);
          const updatedList = chatList.filter(
            (chat) =>
              chat._id !== chatHeadId &&
              chat.chatHeadId !== chatHeadId &&
              chat.id !== chatHeadId,
          );
          localStorage.setItem("chatList", JSON.stringify(updatedList));
        }

        // Trigger chat list refresh event immediately
        window.dispatchEvent(new Event("chat-list-updated"));

        // Also trigger a custom event for immediate UI update
        window.dispatchEvent(
          new CustomEvent("chat-deleted-immediate", {
            detail: { chatHeadId, success: true },
          }),
        );

        // Call the onDeleteChat callback if provided
        if (onDeleteChat) {
          onDeleteChat();
        } else {
          // Navigate to chat window without specific chat to show default state
          window.location.href = "/chatwindow";
        }

        // Show success message
        toast.success("Chat deleted successfully!");
      } else {
        toast.error(`Failed to delete chat: ${result.message}`);
      }
    } catch (error) {
      toast.error(`Error deleting chat: ${error.message}`);
    } finally {
      setShowDeleteConfirm(false);
      setShowHeaderMenu(false);
    }
  };

  const handleConfirmLeave = async () => {
    try {
      if (!chatHeadId) {
        toast.error("Error: No chat ID found");
        return;
      }

      setIsLeaving(true);

      // Get current user ID from localStorage
      const user = JSON.parse(localStorage.getItem("user") || "{}");
      const currentUserId = user._id || user.id;

      if (!currentUserId) {
        toast.error("User not found. Please log in again.");
        setIsLeaving(false);
        setShowLeaveConfirm(false);
        setShowHeaderMenu(false);
        return;
      }

      // Get socket service
      if (!socketService.socket || !socketService.socket.connected) {
        toast.error("Connection error. Please try again.");
        setIsLeaving(false);
        setShowLeaveConfirm(false);
        setShowHeaderMenu(false);
        return;
      }

      // Set up one-time listeners for success and error
      const successHandler = (data) => {
        if (data.status) {
          // Update the chat in localStorage with isLeft: true instead of removing it
          const savedChatList = localStorage.getItem("chatList");
          if (savedChatList) {
            try {
              const chatList = JSON.parse(savedChatList);
              const updatedList = chatList.map((chat) =>
                chat._id === chatHeadId ||
                chat.chatHeadId === chatHeadId ||
                chat.id === chatHeadId
                  ? { ...chat, isLeft: true }
                  : chat,
              );
              localStorage.setItem("chatList", JSON.stringify(updatedList));
            } catch (error) {
              console.error("Failed to update localStorage:", error);
            }
          }

          // Trigger chat list refresh event immediately
          window.dispatchEvent(new Event("chat-list-updated"));

          // Dispatch event to refresh messages to show the "left the group" system message
          window.dispatchEvent(
            new CustomEvent("refresh-messages", {
              detail: { chatHeadId },
            }),
          );

          // Show success message
          toast.success("Left group successfully!");

          // Note: We stay on the chat window - no navigation
          // The isLeft state will be updated via chat-list-updated event
          // All UI elements will be disabled based on isLeft condition
        }

        // Clean up listeners
        if (socketService.socket) {
          socketService.socket.off("left_group", successHandler);
          socketService.socket.off("group_update_error", errorHandler);
        }
        setIsLeaving(false);
        setShowLeaveConfirm(false);
        setShowHeaderMenu(false);
      };

      const errorHandler = (errorData) => {
        const errorMessage = errorData?.message || "Failed to leave group";
        toast.error(errorMessage);

        // Clean up listeners
        if (socketService.socket) {
          socketService.socket.off("left_group", successHandler);
          socketService.socket.off("group_update_error", errorHandler);
        }
        setIsLeaving(false);
        setShowLeaveConfirm(false);
        setShowHeaderMenu(false);
      };

      // Register listeners (using once to auto-cleanup after first event)
      socketService.socket.once("left_group", successHandler);
      socketService.socket.once("group_update_error", errorHandler);

      // Emit the socket event
      socketService.socket.emit("leave_group", {
        chatHeadId,
        userId: currentUserId,
      });
    } catch (error) {
      console.error("Error leaving group:", error);
      toast.error(error.message || "Failed to leave group");
      setIsLeaving(false);
      setShowLeaveConfirm(false);
      setShowHeaderMenu(false);
    }
  };

  if (!selectedUser) {
    return (
      <div className="flex items-center justify-center h-full sidebar-bg sidebar-secondary-text">
        <p className="text-lg sidebar-text">Please tap to select a chat.</p>
      </div>
    );
  }

  return (
    <div className="relative flex items-center justify-between p-3 border-b sidebar-border sidebar-bg">
      <div
        className={
          isNewChatMode
            ? "flex-1 flex justify-center"
            : "flex items-center gap-4"
        }
      >
        {/* Back button (mobile only). Shown for requests or when a chat is open on small screens. */}
        {(onBack ||
          (typeof window !== "undefined" && window.innerWidth < 768)) && (
          <button
            onClick={() => {
              if (onBack) return onBack();
              // Default mobile back: navigate to chats list route
              try {
                if (window.location.pathname.startsWith("/chatwindow/")) {
                  window.history.pushState({}, "", "/chatwindow");
                  // Trigger a popstate-like refresh for SPA routers if needed
                  window.dispatchEvent(new Event("pushstate"));
                  window.dispatchEvent(new Event("chat-list-updated"));
                }
              } catch {}
            }}
            className="p-1 rounded sidebar-hover sidebar-secondary-text"
            aria-label="Back"
          >
            <ArrowLeft className="h-6 w-6" />
          </button>
        )}

        {isNewChatMode ? (
          // New chat mode - show search bar (Teams style)
          <div className="flex-1 relative">
            {/* Centered input container, compact and clean */}
            <div className="relative w-[60%] max-w-[720px] mx-auto rounded-2xl border sidebar-card-border sidebar-card-bg shadow-sm">
              <input
                type="text"
                value={userSearchQuery}
                onChange={(e) => handleUserSearch(e.target.value)}
                placeholder="To: Enter name or email"
                className="w-full px-4 py-2.5 text-base bg-transparent sidebar-text focus:outline-none placeholder:sidebar-secondary-text"
              />
            </div>

            {/* Search results dropdown - Teams style */}
            {showUserSearch && userSearchQuery.trim().length > 0 && (
              <div className="absolute top-full left-1/2 -translate-x-1/2 w-[60%] max-w-[720px] mt-3 rounded-lg shadow-2xl z-[100] max-h-64 overflow-y-auto p-1 sidebar-card-bg border sidebar-card-border">
                {loadingUsers ? (
                  // Skeleton loaders while searching
                  <>
                    {[1, 2].map((index) => (
                      <div
                        key={`skeleton-${index}`}
                        className="w-full h-14 px-4 flex items-center gap-3 rounded-md animate-pulse"
                      >
                        <div className="w-9 h-9 rounded-full bg-gray-300 dark:bg-gray-700 flex-shrink-0"></div>
                        <div className="flex-1 min-w-0 space-y-2">
                          <div className="h-4 w-3/4 bg-gray-300 dark:bg-gray-700 rounded"></div>
                          <div className="h-3 w-1/2 bg-gray-300 dark:bg-gray-700 rounded"></div>
                        </div>
                      </div>
                    ))}
                  </>
                ) : searchResults.length > 0 ? (
                  // Actual search results
                  searchResults.map((user) => (
                    <button
                      key={user._id}
                      onClick={() => handleUserSelect(user)}
                      className="w-full h-14 px-4 text-left hover:bg-accent flex items-center gap-3 rounded-md"
                    >
                      <div className="w-9 h-9 rounded-full bg-gradient-to-br from-blue-500 to-blue-600 flex items-center justify-center text-sm font-bold text-white flex-shrink-0">
                        {(
                          user.firstName?.[0] ||
                          user.username?.[0] ||
                          user.email?.[0] ||
                          "U"
                        ).toUpperCase()}
                      </div>
                      <div className="min-w-0">
                        <div className="font-medium sidebar-text leading-5 truncate">
                          {`${user.firstName || ""} ${
                            user.lastName || ""
                          }`.trim() ||
                            user.username ||
                            user.email}
                        </div>
                        {user.email && (
                          <div className="text-xs sidebar-secondary-text truncate">
                            {user.email}
                          </div>
                        )}
                      </div>
                    </button>
                  ))
                ) : (
                  // No users found
                  <div className="px-4 py-3 text-center sidebar-secondary-text">
                    No users found
                  </div>
                )}
              </div>
            )}
          </div>
        ) : (
          // Regular chat mode
          <>
            {/* Avatar: single letter for user; composite for groups (two initials) */}
            {nameLoading ? (
              <div className="w-12 h-12 rounded-full bg-gray-200 dark:bg-gray-700 animate-pulse flex-shrink-0" />
            ) : Array.isArray(selectedUser) ? (
              groupPhotoUrl ? (
                <button
                  onClick={() => {
                    if (!isLeft) {
                      setShowChooseGroupPictureModal(true);
                    }
                  }}
                  className={`rounded-full transition-transform relative ${
                    !isLeft
                      ? "hover:scale-105 cursor-pointer"
                      : "cursor-default"
                  }`}
                  disabled={isLeft}
                  aria-label="Choose group picture"
                >
                  {isGroupPhotoUpdating && (
                    <div className="absolute inset-0 rounded-full bg-black/40 flex items-center justify-center z-10 backdrop-blur-sm">
                      <Loader2 className="h-5 w-5 text-white animate-spin" />
                    </div>
                  )}
                  <ImageAvatar
                    key={groupPhotoUrl} // Force remount when URL changes to trigger internal loader
                    src={groupPhotoUrl}
                    alt={selectedUser.label || "Group"}
                    size={48}
                    className={`shadow border sidebar-border transition-opacity duration-300 ${
                      isGroupPhotoUpdating ? "opacity-30" : "opacity-100"
                    }`}
                    fallbackInitial={(selectedUser.label || "G").charAt(0)}
                  />
                </button>
              ) : (
                <button
                  onClick={() => {
                    if (!isLeft) {
                      setShowChooseGroupPictureModal(true);
                    }
                  }}
                  className={`w-12 h-12 relative transition-transform ${
                    !isLeft
                      ? "hover:scale-105 cursor-pointer"
                      : "cursor-default"
                  }`}
                  disabled={isLeft}
                  aria-label="Choose group picture"
                >
                  {isGroupPhotoUpdating && (
                    <div className="absolute inset-0 rounded-full bg-black/40 flex items-center justify-center z-10 backdrop-blur-sm">
                      <Loader2 className="h-5 w-5 text-white animate-spin" />
                    </div>
                  )}
                  <div
                    className={`transition-opacity duration-300 ${
                      isGroupPhotoUpdating ? "opacity-30" : "opacity-100"
                    }`}
                  >
                    {/* Get group name initial as fallback (never use "U") */}
                    {(() => {
                      // Check if we have valid member data
                      // selectedUser[0] and selectedUser[1] should be non-empty strings (member names)
                      // If they're missing or invalid, show skeleton loader
                      const hasValidMemberData =
                        Array.isArray(selectedUser) &&
                        selectedUser.length >= 2 &&
                        typeof selectedUser[0] === "string" &&
                        selectedUser[0].trim().length > 0 &&
                        typeof selectedUser[1] === "string" &&
                        selectedUser[1].trim().length > 0;

                      // Get group name initial for comparison
                      const groupNameInitial =
                        selectedUser.label && selectedUser.label.trim()
                          ? selectedUser.label.trim()[0].toUpperCase()
                          : "G";

                      // Calculate initials from member names
                      const firstInitial =
                        selectedUser[0]?.[0]?.toUpperCase() || groupNameInitial;
                      const secondInitial =
                        selectedUser[1]?.[0]?.toUpperCase() || groupNameInitial;

                      // Check if we're using fallback initials (when no members found)
                      // This happens when ChatWindow.jsx falls back to groupNameInitial twice
                      // We detect this by checking if both member names are single characters
                      // and match the group name initial, OR if both initials are the same
                      // as the group name initial and the member names are very short (likely fallbacks)
                      const firstMemberName = selectedUser[0]?.trim() || "";
                      const secondMemberName = selectedUser[1]?.trim() || "";
                      const isUsingFallbackInitials =
                        !hasValidMemberData ||
                        (firstMemberName.length <= 1 &&
                          secondMemberName.length <= 1 &&
                          firstInitial === groupNameInitial &&
                          secondInitial === groupNameInitial);

                      // Show skeleton loader if we don't have valid data or are using fallbacks
                      if (isUsingFallbackInitials) {
                        return (
                          <div className="w-12 h-12 rounded-full bg-gray-200 dark:bg-gray-700 animate-pulse flex-shrink-0" />
                        );
                      }

                      // We have valid member data with actual member names, show initials
                      return (
                        <>
                          <div className="absolute -left-1 top-1 w-8 h-8 rounded-full bg-gradient-to-br from-blue-500 to-blue-600 flex items-center justify-center text-sm font-bold text-white shadow-lg">
                            {firstInitial}
                          </div>
                          <div className="absolute right-0 bottom-0 w-8 h-8 rounded-full bg-gradient-to-br from-indigo-500 to-indigo-600 flex items-center justify-center text-sm font-bold text-white shadow-lg">
                            {secondInitial}
                          </div>
                        </>
                      );
                    })()}
                  </div>
                </button>
              )
            ) : userAvatarUrl ? (
              <ImageAvatar
                src={userAvatarUrl}
                alt={selectedUser || "User"}
                size={48}
                className="shadow border sidebar-border"
                fallbackInitial={(selectedUser[0] || "U").toUpperCase()}
              />
            ) : (
              <div className="w-12 h-12 rounded-full bg-gradient-to-br from-blue-500 to-blue-600 flex items-center justify-center text-xl font-bold text-white shadow-lg">
                {(selectedUser[0] || "U").toUpperCase()}
              </div>
            )}
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-xl font-semibold sidebar-text">
                  {nameLoading ? (
                    <span className="inline-block h-5 w-40 bg-gray-200 dark:bg-gray-700 rounded animate-pulse" />
                  ) : Array.isArray(selectedUser) ? (
                    selectedUser.label
                  ) : (
                    selectedUser
                  )}
                </h2>
                {/* Pencil icon for group chats - hide if user has left */}
                {Array.isArray(selectedUser) && !nameLoading && !isLeft && (
                  <button
                    ref={editGroupNameButtonRef}
                    onClick={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      if (editGroupNameButtonRef.current) {
                        const buttonRect =
                          editGroupNameButtonRef.current.getBoundingClientRect();
                        // Find the header container (parent with relative positioning)
                        const headerContainer =
                          e.currentTarget.closest(".relative");
                        const headerRect =
                          headerContainer?.getBoundingClientRect();

                        if (headerRect) {
                          // Calculate position relative to header container
                          const relativeX =
                            buttonRect.left -
                            headerRect.left +
                            buttonRect.width / 2;
                          const relativeY =
                            buttonRect.bottom - headerRect.top + 8;
                          setEditGroupNamePosition({
                            x: relativeX,
                            y: relativeY,
                          });
                        } else {
                          // Fallback to viewport-relative positioning
                          setEditGroupNamePosition({
                            x: buttonRect.left + buttonRect.width / 2,
                            y: buttonRect.bottom + 8,
                          });
                        }
                      }
                      setShowEditGroupNameModal(true);
                    }}
                    className="p-1 rounded sidebar-hover sidebar-secondary-text hover:sidebar-text transition-colors"
                    aria-label="Edit group name"
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                )}
              </div>
              {!Array.isArray(selectedUser) && (
                <div className="flex items-center gap-2">
                  <span className="text-sm sidebar-secondary-text">
                    {displayStatus}
                  </span>
                  {isOnline && (
                    <div
                      className="w-2 h-2 rounded-full bg-green-500"
                      title="Online"
                    />
                  )}
                </div>
              )}
            </div>
          </>
        )}
      </div>
      {!isNewChatMode && (
        <div className="flex items-center gap-2">
          {/* For group chats: Show Meet now and People */}
          {isGroupChat ? (
            <>
              {/* Meet now button - only show if user hasn't left the group */}
              {!isLeft && (
                <div className="relative">
                  <button
                    ref={meetNowButtonRef}
                    onClick={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      // toast.info("This functionality is coming soon");
                      if (meetNowButtonRef.current) {
                        const buttonRect =
                          meetNowButtonRef.current.getBoundingClientRect();

                        // Use viewport coordinates (getBoundingClientRect) for fixed positioning
                        // Position dropdown below the button
                        setMeetNowPosition({
                          x: buttonRect.left, // Left edge of button (viewport coordinate)
                          y: buttonRect.bottom + 8, // Below button with 8px gap
                        });
                      }
                      setShowMeetNowDropdown((v) => !v);
                    }}
                    className="px-3 py-1.5 rounded-md sidebar-hover sidebar-text text-sm font-medium flex items-center gap-1.5 transition"
                    aria-label="Meet now"
                  >
                    <Video className="h-4 w-4 sidebar-secondary-text" />
                    Meet now
                    <span
                      data-tooltip-id="meet-now-dropdown-tooltip"
                      data-tooltip-content="More call options"
                      data-tooltip-place="bottom"
                      className="inline-flex items-center"
                    >
                      <ChevronDown className="h-3 w-3 sidebar-secondary-text" />
                    </span>
                  </button>
                  <Tooltip
                    id="meet-now-dropdown-tooltip"
                    className={`${darkMode ? "dark-tooltip" : "light-tooltip"}`}
                    style={{
                      backgroundColor: darkMode ? "#1e1e1e" : "#f3f4f6",
                      color: darkMode ? "#f3f4f6" : "#1a202c",
                      border: darkMode
                        ? "1px solid #262626"
                        : "1px solid #e5e7eb",
                      borderRadius: "6px",
                      padding: "6px 10px",
                      fontSize: "12px",
                      fontWeight: "500",
                      boxShadow: "0 4px 12px rgba(0,0,0,0.15)",
                      zIndex: 9999,
                    }}
                  />
                  <MeetNowDropdown
                    open={showMeetNowDropdown}
                    onClose={() => setShowMeetNowDropdown(false)}
                    onVideoCall={onVideoCall}
                    onVoiceCall={onVoiceCall}
                    position={meetNowPosition}
                  />
                </div>
              )}

              {/* People button */}
              <div className="relative">
                <button
                  ref={groupDetailsButtonRef}
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    if (groupDetailsButtonRef.current) {
                      const buttonRect =
                        groupDetailsButtonRef.current.getBoundingClientRect();
                      const headerContainer =
                        e.currentTarget.closest(".relative");
                      const headerRect =
                        headerContainer?.getBoundingClientRect();

                      // Use viewport coordinates (getBoundingClientRect) for fixed positioning
                      // Position dropdown to the LEFT of the button
                      // buttonRect.right is the right edge of the button in viewport coordinates
                      setGroupDetailsPosition({
                        x: buttonRect.right, // Right edge of button (viewport coordinate)
                        y: buttonRect.bottom + 8, // Below button with 8px gap
                      });
                    }
                    setShowGroupDetailsDropdown((v) => !v);
                  }}
                  className="p-2 rounded-full transition sidebar-hover relative"
                  aria-label="People"
                  data-tooltip-id="group-details-tooltip"
                  data-tooltip-content="View and add participants"
                  data-tooltip-place="bottom"
                >
                  <Users className="h-5 w-5 sidebar-secondary-text" />
                </button>
                <Tooltip
                  id="group-details-tooltip"
                  className={`${darkMode ? "dark-tooltip" : "light-tooltip"}`}
                  style={{
                    backgroundColor: darkMode ? "#1e1e1e" : "#f3f4f6",
                    color: darkMode ? "#f3f4f6" : "#1a202c",
                    border: darkMode
                      ? "1px solid #262626"
                      : "1px solid #e5e7eb",
                    borderRadius: "6px",
                    padding: "6px 10px",
                    fontSize: "12px",
                    fontWeight: "500",
                    boxShadow: "0 4px 12px rgba(0,0,0,0.15)",
                    zIndex: 9999,
                  }}
                />
                <GroupDetailsDropdown
                  open={showGroupDetailsDropdown}
                  onClose={() => setShowGroupDetailsDropdown(false)}
                  chatHeadId={chatHeadId}
                  position={groupDetailsPosition}
                  currentUserId={currentUserId}
                  isLeft={isLeft}
                />
              </div>
            </>
          ) : (
            /* For individual chats: Show regular Phone, Video, Search, and More icons */
            <>
              {onVoiceCall && (
                <button
                  onClick={onVoiceCall}
                  aria-label="call"
                  className="p-2 rounded-full transition sidebar-hover"
                >
                  <Phone className="h-5 w-5 sidebar-secondary-text" />
                </button>
              )}
              {onVideoCall && (
                <button
                  onClick={onVideoCall}
                  aria-label="video"
                  className="p-2 rounded-full transition sidebar-hover"
                >
                  <Video className="h-5 w-5 sidebar-secondary-text" />
                </button>
              )}
              <button
                onClick={toggleSearch}
                aria-label="search-toggle"
                className="p-2 rounded-full transition sidebar-hover"
                data-tooltip-id="search-tooltip-individual"
                data-tooltip-content={tooltipText}
                data-tooltip-place="bottom"
              >
                <Search className="h-5 w-5 sidebar-secondary-text" />
              </button>
              <Tooltip
                id="search-tooltip-individual"
                className={`${darkMode ? "dark-tooltip" : "light-tooltip"}`}
                style={{
                  backgroundColor: darkMode ? "#1e1e1e" : "#f3f4f6",
                  color: darkMode ? "#f3f4f6" : "#1a202c",
                  border: darkMode ? "1px solid #262626" : "1px solid #e5e7eb",
                  borderRadius: "6px",
                  padding: "6px 10px",
                  fontSize: "12px",
                  fontWeight: "500",
                  boxShadow: "0 4px 12px rgba(0,0,0,0.15)",
                  zIndex: 9999,
                }}
              />
              <button
                ref={headerMenuButtonRef}
                onClick={handleShowHeaderMenu}
                aria-label="chat-header-menu-toggle"
                className="p-2 rounded-full transition sidebar-hover"
                data-tooltip-id="more-options-tooltip"
                data-tooltip-content="More options"
                data-tooltip-place="bottom"
              >
                <MoreHorizontal className="h-5 w-5 sidebar-secondary-text" />
              </button>
              <Tooltip
                id="more-options-tooltip"
                className={`${darkMode ? "dark-tooltip" : "light-tooltip"}`}
                style={{
                  backgroundColor: darkMode ? "#1e1e1e" : "#f3f4f6",
                  color: darkMode ? "#f3f4f6" : "#1a202c",
                  border: darkMode ? "1px solid #262626" : "1px solid #e5e7eb",
                  borderRadius: "6px",
                  padding: "6px 10px",
                  fontSize: "12px",
                  fontWeight: "500",
                  boxShadow: "0 4px 12px rgba(0,0,0,0.15)",
                  zIndex: 9999,
                }}
              />
            </>
          )}

          {/* For group chats: Show Search and More menu */}
          {isGroupChat && (
            <>
              <button
                onClick={toggleSearch}
                aria-label="search-toggle"
                className="p-2 rounded-full transition sidebar-hover"
                data-tooltip-id="search-tooltip-group"
                data-tooltip-content={tooltipText}
                data-tooltip-place="bottom"
              >
                <Search className="h-5 w-5 sidebar-secondary-text" />
              </button>
              <Tooltip
                id="search-tooltip-group"
                className={`${darkMode ? "dark-tooltip" : "light-tooltip"}`}
                style={{
                  backgroundColor: darkMode ? "#1e1e1e" : "#f3f4f6",
                  color: darkMode ? "#f3f4f6" : "#1a202c",
                  border: darkMode ? "1px solid #262626" : "1px solid #e5e7eb",
                  borderRadius: "6px",
                  padding: "6px 10px",
                  fontSize: "12px",
                  fontWeight: "500",
                  boxShadow: "0 4px 12px rgba(0,0,0,0.15)",
                  zIndex: 9999,
                }}
              />
              <button
                ref={headerMenuButtonRef}
                onClick={handleShowHeaderMenu}
                aria-label="chat-header-menu-toggle"
                className="p-2 rounded-full transition sidebar-hover"
                data-tooltip-id="more-options-tooltip-group"
                data-tooltip-content="More options"
                data-tooltip-place="bottom"
              >
                <MoreHorizontal className="h-5 w-5 sidebar-secondary-text" />
              </button>
              <Tooltip
                id="more-options-tooltip-group"
                className={`${darkMode ? "dark-tooltip" : "light-tooltip"}`}
                style={{
                  backgroundColor: darkMode ? "#1e1e1e" : "#f3f4f6",
                  color: darkMode ? "#f3f4f6" : "#1a202c",
                  border: darkMode ? "1px solid #262626" : "1px solid #e5e7eb",
                  borderRadius: "6px",
                  padding: "6px 10px",
                  fontSize: "12px",
                  fontWeight: "500",
                  boxShadow: "0 4px 12px rgba(0,0,0,0.15)",
                  zIndex: 9999,
                }}
              />
            </>
          )}
        </div>
      )}
      {/* Message Search Component */}
      <MessageSearch
        showSearch={showSearch}
        setShowSearch={setShowSearch}
        searchQuery={searchQuery}
        setSearchQuery={setSearchQuery}
        messages={messages}
        messageRefs={messageRefs}
      />

      {/* Chat header menu dropdown/modal */}
      {showHeaderMenu && (
        <div
          ref={headerMenuRef}
          className="fixed z-50 rounded-md shadow-xl sidebar-card-bg sidebar-card-border border py-2"
          style={{
            left: headerMenuPosition.x,
            top: headerMenuPosition.y,
            minWidth: 200,
          }}
        >
          {/* User info button - commented out per requirements */}
          {/* <button className="w-full flex items-center gap-3 px-4 py-2.5 sidebar-text hover:bg-sidebar-hover transition text-left">
            <User className="h-4 w-4 sidebar-secondary-text" />
            User info
          </button> */}
          <button
            onClick={() => {
              setShowHeaderMenu(false);
              toast.info("This functionality is coming soon!");
            }}
            className="w-full flex items-center gap-3 px-4 py-2.5 sidebar-text hover:bg-sidebar-hover transition text-left"
          >
            <FileText className="h-4 w-4 sidebar-secondary-text" />
            Media, links and docs
          </button>
          {/* Starred messages button - commented out per requirements */}
          {/* <button className="w-full flex items-center gap-3 px-4 py-2.5 sidebar-text hover:bg-sidebar-hover transition text-left">
            <Star className="h-4 w-4 sidebar-secondary-text" />
            Starred messages
          </button> */}
          {/* Separator after Starred messages - commented out per requirements */}
          {/* <div className="my-1 border-t sidebar-border" /> */}
          {/* Report user button - commented out per requirements */}
          {/* <button className="w-full flex items-center gap-3 px-4 py-2.5 text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 transition text-left">
            <Flag className="h-4 w-4" />
            Report user
          </button> */}
          {!Array.isArray(selectedUser) && (
            <button
              className="w-full flex items-center gap-3 px-4 py-2.5 text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 transition text-left"
              onClick={() =>
                isBlocked
                  ? setShowUnblockConfirm(true)
                  : setShowBlockConfirm(true)
              }
            >
              <Ban className="h-4 w-4" />
              {isBlocked ? "Unblock user" : "Block user"}
            </button>
          )}
          {/* Share user profile button - commented out per requirements */}
          {/* <button className="w-full flex items-center gap-3 px-4 py-2.5 sidebar-text hover:bg-sidebar-hover transition text-left">
            <Share2 className="h-4 w-4 sidebar-secondary-text" />
            Share user profile
          </button> */}
          {/* Leave group button - only for group chats and if user hasn't left */}
          {isGroupChat && !isLeft && (
            <>
              <div className="my-1 border-t sidebar-border" />
              <button
                onClick={() => {
                  setShowHeaderMenu(false);
                  setShowLeaveConfirm(true);
                }}
                className="w-full flex items-center gap-3 px-4 py-2.5 text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 transition text-left"
              >
                <LogOut className="h-4 w-4" />
                Leave
              </button>
            </>
          )}
          <div className="my-1 border-t sidebar-border" />
          <button
            onClick={() => {
              setShowHeaderMenu(false);
              setShowDeleteConfirm(true);
            }}
            className="w-full flex items-center gap-3 px-4 py-2.5 text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 transition text-left"
          >
            <Trash2 className="h-4 w-4" />
            Delete chat
          </button>
        </div>
      )}

      {/* Block confirm modal */}
      {showBlockConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
          <div className="w-[440px] rounded-lg p-5 sidebar-bg sidebar-text border sidebar-border">
            <h3 className="text-lg font-semibold mb-2">
              Block{" "}
              {Array.isArray(selectedUser) ? "this contact" : selectedUser}?
            </h3>
            <p className="text-sm sidebar-secondary-text mb-5">
              This person won't be able to message or call you. They won't know
              you blocked or reported them.
            </p>
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setShowBlockConfirm(false)}
                disabled={isBlocking}
                className="px-4 py-2 rounded sidebar-hover disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Cancel
              </button>
              <button
                onClick={handleConfirmBlock}
                disabled={isBlocking}
                className="px-4 py-2 rounded bg-green-600 text-white hover:bg-green-700 disabled:opacity-70 disabled:cursor-not-allowed flex items-center gap-2"
              >
                {isBlocking && <Loader2 className="h-4 w-4 animate-spin" />}
                Block
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Unblock confirm modal */}
      {showUnblockConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
          <div className="w-[380px] rounded-lg p-5 sidebar-bg sidebar-text border sidebar-border">
            <h3 className="text-lg font-semibold mb-5">
              Unblock{" "}
              {Array.isArray(selectedUser) ? "this contact" : selectedUser}?
            </h3>
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setShowUnblockConfirm(false)}
                disabled={isUnblocking}
                className="px-4 py-2 rounded sidebar-hover disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Cancel
              </button>
              <button
                onClick={handleConfirmUnblock}
                disabled={isUnblocking}
                className="px-4 py-2 rounded bg-green-600 text-white hover:bg-green-700 disabled:opacity-70 disabled:cursor-not-allowed flex items-center gap-2"
              >
                {isUnblocking && <Loader2 className="h-4 w-4 animate-spin" />}
                Unblock
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete chat confirm modal */}
      {showDeleteConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
          <div className="w-[440px] rounded-lg p-5 sidebar-bg sidebar-text border sidebar-border">
            <h3 className="text-lg font-semibold mb-2">
              Delete chat with{" "}
              {Array.isArray(selectedUser) ? selectedUser.label : selectedUser}?
            </h3>
            <p className="text-sm sidebar-secondary-text mb-5">
              This will permanently delete this chat and all its messages. This
              action cannot be undone.
            </p>
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setShowDeleteConfirm(false)}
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

      {/* Media, Links and Docs Modal */}
      <MediaLinksDocsModal
        open={showMediaLinksDocsModal}
        onClose={() => setShowMediaLinksDocsModal(false)}
        darkMode={darkMode}
      />

      {/* Edit Group Name Modal */}
      <EditGroupNameModal
        open={showEditGroupNameModal}
        onClose={() => setShowEditGroupNameModal(false)}
        currentGroupName={Array.isArray(selectedUser) ? selectedUser.label : ""}
        chatHeadId={chatHeadId}
        position={editGroupNamePosition}
      />

      {/* Choose Group Picture Modal */}
      {isGroupChat && (
        <ChooseGroupPictureModal
          open={showChooseGroupPictureModal}
          onClose={() => setShowChooseGroupPictureModal(false)}
          currentGroupPhoto={groupPhotoUrl}
          groupName={Array.isArray(selectedUser) ? selectedUser.label : ""}
          chatHeadId={chatHeadId}
          onSave={async (chatHeadId, file) => {
            try {
              // Dispatch event to notify components that photo is being updated
              window.dispatchEvent(
                new CustomEvent("group-photo-updating", {
                  detail: { chatHeadId },
                }),
              );

              // Upload the file first
              const uploadedFile = await fileService.uploadFile(file);

              // Get the file URL using fileService helper method
              const photoUrl = fileService.getFileUrl(uploadedFile);

              if (!photoUrl) {
                throw new Error("Failed to get file URL after upload");
              }

              // Get current group name to preserve it
              const currentGroupName = Array.isArray(selectedUser)
                ? selectedUser.label
                : "";

              // Get current user ID from localStorage
              const user = JSON.parse(localStorage.getItem("user") || "{}");
              const currentUserId = user._id || user.id;

              if (!currentUserId) {
                toast.error("User not found. Please log in again.");
                // Clear loading state on error
                window.dispatchEvent(
                  new CustomEvent("group-photo-updated", {
                    detail: { chatHeadId },
                  }),
                );
                throw new Error("User not found");
              }

              // Get socket service
              if (!socketService.socket || !socketService.socket.connected) {
                toast.error("Connection error. Please try again.");
                // Clear loading state on error
                window.dispatchEvent(
                  new CustomEvent("group-photo-updated", {
                    detail: { chatHeadId },
                  }),
                );
                throw new Error("Connection error");
              }

              // Set up one-time listeners for success and error
              const successHandler = (data) => {
                if (data.status) {
                  // Update localStorage chatList
                  try {
                    const savedChatList = localStorage.getItem("chatList");
                    if (savedChatList) {
                      const chatList = JSON.parse(savedChatList);
                      const updatedList = chatList.map((chat) => {
                        if (
                          chat &&
                          (chat._id === chatHeadId ||
                            chat.chatHeadId === chatHeadId)
                        ) {
                          return { ...chat, groupPhoto: photoUrl };
                        }
                        return chat;
                      });
                      localStorage.setItem(
                        "chatList",
                        JSON.stringify(updatedList),
                      );

                      // Trigger chat list update event to refresh UI
                      window.dispatchEvent(new Event("chat-list-updated"));

                      // Dispatch event to notify components that photo update is complete
                      window.dispatchEvent(
                        new CustomEvent("group-photo-updated", {
                          detail: { chatHeadId, photoUrl },
                        }),
                      );

                      // Dispatch event to refresh messages to show system message
                      window.dispatchEvent(
                        new CustomEvent("refresh-messages", {
                          detail: { chatHeadId },
                        }),
                      );
                    }
                  } catch (error) {
                    // Failed to update localStorage, but socket call succeeded
                  }

                  toast.success("Group picture updated successfully");
                }

                // Clean up listeners
                if (socketService.socket) {
                  socketService.socket.off(
                    "group_chat_updated",
                    successHandler,
                  );
                  socketService.socket.off("group_update_error", errorHandler);
                }
              };

              const errorHandler = (errorData) => {
                const errorMessage =
                  errorData?.message || "Failed to update group picture";
                toast.error(errorMessage);

                // Clear loading state on error
                window.dispatchEvent(
                  new CustomEvent("group-photo-updated", {
                    detail: { chatHeadId },
                  }),
                );

                // Clean up listeners
                if (socketService.socket) {
                  socketService.socket.off(
                    "group_chat_updated",
                    successHandler,
                  );
                  socketService.socket.off("group_update_error", errorHandler);
                }
                throw new Error(errorMessage);
              };

              // Register listeners (using once to auto-cleanup after first event)
              socketService.socket.once("group_chat_updated", successHandler);
              socketService.socket.once("group_update_error", errorHandler);

              // Emit the socket event - send both groupName and groupPhoto
              socketService.socket.emit("update_group_chat", {
                chatHeadId,
                groupName: currentGroupName,
                groupPhoto: photoUrl,
                userId: currentUserId,
              });
            } catch (error) {
              // Clear loading state on error
              window.dispatchEvent(
                new CustomEvent("group-photo-updated", {
                  detail: { chatHeadId },
                }),
              );
              const errorMessage =
                error?.response?.data?.message ||
                error?.message ||
                "Failed to update group picture";
              toast.error(errorMessage);
              throw error; // Re-throw to let modal handle loading state
            }
          }}
          onRemove={async (chatHeadId) => {
            try {
              // Get current group name to preserve it
              const currentGroupName = Array.isArray(selectedUser)
                ? selectedUser.label
                : "";

              // Get current user ID from localStorage
              const user = JSON.parse(localStorage.getItem("user") || "{}");
              const currentUserId = user._id || user.id;

              if (!currentUserId) {
                toast.error("User not found. Please log in again.");
                throw new Error("User not found");
              }

              // Get socket service
              if (!socketService.socket || !socketService.socket.connected) {
                toast.error("Connection error. Please try again.");
                throw new Error("Connection error");
              }

              // Set up one-time listeners for success and error
              const successHandler = (data) => {
                if (data.status) {
                  // Update localStorage chatList
                  try {
                    const savedChatList = localStorage.getItem("chatList");
                    if (savedChatList) {
                      const chatList = JSON.parse(savedChatList);
                      const updatedList = chatList.map((chat) => {
                        if (
                          chat &&
                          (chat._id === chatHeadId ||
                            chat.chatHeadId === chatHeadId)
                        ) {
                          return { ...chat, groupPhoto: "" };
                        }
                        return chat;
                      });
                      localStorage.setItem(
                        "chatList",
                        JSON.stringify(updatedList),
                      );

                      // Trigger chat list update event to refresh UI
                      window.dispatchEvent(new Event("chat-list-updated"));

                      // Dispatch event to refresh messages to show system message
                      window.dispatchEvent(
                        new CustomEvent("refresh-messages", {
                          detail: { chatHeadId },
                        }),
                      );
                    }
                  } catch (error) {
                    // Failed to update localStorage, but socket call succeeded
                  }

                  toast.success("Group picture removed successfully");
                }

                // Clean up listeners
                if (socketService.socket) {
                  socketService.socket.off(
                    "group_chat_updated",
                    successHandler,
                  );
                  socketService.socket.off("group_update_error", errorHandler);
                }
              };

              const errorHandler = (errorData) => {
                const errorMessage =
                  errorData?.message || "Failed to remove group picture";
                toast.error(errorMessage);

                // Clean up listeners
                if (socketService.socket) {
                  socketService.socket.off(
                    "group_chat_updated",
                    successHandler,
                  );
                  socketService.socket.off("group_update_error", errorHandler);
                }
                throw new Error(errorMessage);
              };

              // Register listeners (using once to auto-cleanup after first event)
              socketService.socket.once("group_chat_updated", successHandler);
              socketService.socket.once("group_update_error", errorHandler);

              // Emit the socket event - send groupName and empty string for groupPhoto
              socketService.socket.emit("update_group_chat", {
                chatHeadId,
                groupName: currentGroupName,
                groupPhoto: "",
                userId: currentUserId,
              });
            } catch (error) {
              const errorMessage =
                error?.response?.data?.message ||
                error?.message ||
                "Failed to remove group picture";
              toast.error(errorMessage);
              throw error; // Re-throw to let modal handle loading state
            }
          }}
        />
      )}

      {/* Leave group confirm modal */}
      {showLeaveConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
          <div className="w-[440px] rounded-lg p-5 sidebar-bg sidebar-text border sidebar-border">
            <h3 className="text-lg mb-2">
              Leave{" "}
              <span className="font-bold">
                {Array.isArray(selectedUser)
                  ? selectedUser.label
                  : "this group"}
              </span>{" "}
              group?
            </h3>
            <p className="text-sm sidebar-secondary-text mb-5">
              You will no longer receive messages from this group. This action
              cannot be undone.
            </p>
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setShowLeaveConfirm(false)}
                disabled={isLeaving}
                className="px-4 py-2 rounded sidebar-hover disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Cancel
              </button>
              <button
                onClick={handleConfirmLeave}
                disabled={isLeaving}
                className="px-4 py-2 rounded bg-red-600 text-white hover:bg-red-700 disabled:opacity-70 disabled:cursor-not-allowed flex items-center gap-2"
              >
                {isLeaving && <Loader2 className="h-4 w-4 animate-spin" />}
                Leave
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
