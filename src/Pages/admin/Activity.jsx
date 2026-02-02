import React, { useState, useEffect, useCallback, useRef } from "react";
import { createPortal } from "react-dom";
import { useNavigate } from "react-router-dom";
import { useTheme } from "../../store/useTheme";
import {
  Bell,
  MessageSquare,
  AtSign,
  ThumbsUp,
  Users,
  Calendar,
  MoreHorizontal,
  Mail,
  MailOpen,
  Trash2,
  Loader2,
} from "lucide-react";
import notificationService from "../../services/notificationService";
import { formatTimeAgo } from "../../utils/timeUtils";
import { toast } from "react-toastify";
import { Skeleton } from "../../Components/ui/skeleton";

// Extract sender name from title (e.g., "ansar khan mentioned you" -> "ansar khan")
const extractSenderName = (title) => {
  if (!title) return "User";
  // Remove common suffixes like "mentioned you", "reacted to your message", etc.
  const cleaned = title
    .replace(/\s+mentioned you.*$/i, "")
    .replace(/\s+reacted to your message.*$/i, "")
    .replace(/\s+liked your message.*$/i, "")
    .replace(/\s+commented on your post.*$/i, "")
    .replace(/\s+joined the team.*$/i, "")
    .replace(/\s+invited you to a meeting.*$/i, "")
    .trim();
  return cleaned || "User";
};

// Get user initials for avatar
const getUserInitials = (name) => {
  if (!name) return "U";
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) {
    return (
      (parts[0][0] || "").toUpperCase() +
      (parts[parts.length - 1][0] || "").toUpperCase()
    );
  }
  return (parts[0][0] || "U").toUpperCase();
};

// Determine notification type icon based on title and message
const getNotificationType = (title, message) => {
  if (!title) return "mention";
  const lowerTitle = title.toLowerCase();
  const lowerMessage = message?.toLowerCase() || "";

  if (lowerTitle.includes("mentioned")) {
    return "mention";
  } else if (
    lowerTitle.includes("reacted") ||
    lowerMessage.includes("reacted")
  ) {
    return "like";
  } else if (lowerTitle.includes("liked")) {
    return "like";
  } else if (lowerTitle.includes("commented")) {
    return "comment";
  } else if (lowerTitle.includes("joined")) {
    return "join";
  } else if (lowerTitle.includes("invited") || lowerTitle.includes("meeting")) {
    return "meeting";
  }
  return "mention";
};

const typeIcon = {
  mention: <AtSign className="text-blue-500 w-5 h-5" />,
  like: <ThumbsUp className="text-blue-500 w-5 h-5" />,
  comment: <MessageSquare className="text-blue-500 w-5 h-5" />,
  join: <Users className="text-blue-500 w-5 h-5" />,
  meeting: <Calendar className="text-blue-500 w-5 h-5" />,
};

function ActivityItem({
  notification,
  onMarkAsRead,
  onDelete,
  onNavigateToChat,
  darkMode,
}) {
  const senderName = extractSenderName(notification.title);
  const initials = getUserInitials(senderName);
  const notificationType = getNotificationType(
    notification.title,
    notification.message
  );
  const isUnread = !notification.isRead;
  const [showMenu, setShowMenu] = useState(false);
  const menuRef = useRef(null);
  const menuButtonRef = useRef(null);
  const menuContainerRef = useRef(null);

  const handleClick = useCallback(() => {
    if (showMenu) return; // Don't navigate if menu is open

    // If notification has chatHeadId and messageId, navigate to chat
    if (notification.chatHeadId && notification.messageId && onNavigateToChat) {
      onNavigateToChat(notification);
    } else if (isUnread && onMarkAsRead) {
      // Otherwise, just mark as read
      onMarkAsRead(notification._id);
    }
  }, [isUnread, notification, onMarkAsRead, onNavigateToChat, showMenu]);

  const handleMenuClick = useCallback((e) => {
    e.stopPropagation();
    setShowMenu((prev) => !prev);
  }, []);

  const handleMarkAsRead = useCallback(
    (e) => {
      e.stopPropagation();
      if (onMarkAsRead) {
        onMarkAsRead(notification._id);
      }
      setShowMenu(false);
    },
    [notification._id, onMarkAsRead]
  );

  const handleRemove = useCallback(
    (e) => {
      e.stopPropagation();
      if (onDelete) {
        onDelete(notification._id);
      }
      setShowMenu(false);
    },
    [notification._id, onDelete]
  );

  // Close menu when clicking outside
  useEffect(() => {
    const handleClickOutside = (event) => {
      // Check if click is outside both the menu button and the menu container
      const isOutsideButton =
        menuButtonRef.current && !menuButtonRef.current.contains(event.target);
      const isOutsideMenu =
        menuContainerRef.current &&
        !menuContainerRef.current.contains(event.target);

      if (isOutsideButton && isOutsideMenu) {
        setShowMenu(false);
      }
    };

    if (showMenu) {
      // Use a small delay to avoid immediate closure
      setTimeout(() => {
        document.addEventListener("mousedown", handleClickOutside);
      }, 0);
    }

    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [showMenu]);

  return (
    <div
      onClick={handleClick}
      className={`flex items-center gap-4 px-6 py-4 transition-colors group cursor-pointer ${
        isUnread
          ? "bg-blue-50 dark:bg-blue-900/30 hover:bg-blue-100 dark:hover:bg-blue-900/40"
          : "hover:bg-gray-50 dark:hover:bg-gray-800/30"
      }`}
    >
      {/* Unread indicator dot - always reserve space for alignment */}
      <div className="flex-shrink-0 w-2 h-2 flex items-center justify-center">
        {isUnread && <div className="w-2 h-2 rounded-full bg-blue-500"></div>}
      </div>

      {/* User avatar with notification type icon overlay */}
      <div className="relative flex-shrink-0">
        <div className="w-11 h-11 rounded-full bg-gradient-to-br from-blue-500 to-blue-600 flex items-center justify-center text-sm font-bold text-white shadow-sm border border-border">
          {initials}
        </div>
        {/* Notification type icon - positioned at bottom-right corner of avatar (Teams style) */}
        <div className="absolute -bottom-0.5 -right-0.5 flex items-center justify-center rounded-full bg-white dark:bg-gray-800 border-2 border-white dark:border-gray-800 shadow-md">
          <div className="w-5 h-5 flex items-center justify-center">
            {notificationType === "mention" && (
              <div className="w-4.5 h-4.5 rounded-full bg-orange-500 flex items-center justify-center shadow-sm ring-1 ring-orange-600/20">
                <AtSign
                  className="text-white w-3 h-3 font-bold"
                  strokeWidth={2.5}
                />
              </div>
            )}
            {notificationType === "like" && (
              <div className="w-4 h-4 rounded-full bg-yellow-500 flex items-center justify-center shadow-sm">
                <ThumbsUp className="text-white w-2.5 h-2.5" />
              </div>
            )}
            {notificationType === "comment" && (
              <div className="w-4 h-4 rounded-full bg-blue-500 flex items-center justify-center shadow-sm">
                <MessageSquare className="text-white w-2.5 h-2.5" />
              </div>
            )}
            {notificationType === "join" && (
              <div className="w-4 h-4 rounded-full bg-green-500 flex items-center justify-center shadow-sm">
                <Users className="text-white w-2.5 h-2.5" />
              </div>
            )}
            {notificationType === "meeting" && (
              <div className="w-4 h-4 rounded-full bg-purple-500 flex items-center justify-center shadow-sm">
                <Calendar className="text-white w-2.5 h-2.5" />
              </div>
            )}
          </div>
        </div>
      </div>
      {/* Main content */}
      <div className="flex-1 min-w-0">
        {/* Title - larger, semi-bold font (Teams style) */}
        <div className="mb-1">
          <span
            className={`sidebar-card-text text-base ${
              isUnread ? "font-bold" : "font-semibold"
            }`}
          >
            {notification.title || senderName}
          </span>
        </div>
        {/* Message - smaller font below title */}
        <div>
          <span
            className={`text-sm sidebar-card-secondary-text ${
              isUnread ? "font-medium" : ""
            }`}
          >
            {notification.message}
          </span>
        </div>
      </div>
      {/* Right side - timestamp and menu */}
      <div className="flex items-center gap-3 ml-2 relative" ref={menuRef}>
        <div className="text-xs sidebar-card-secondary-text whitespace-nowrap">
          {formatTimeAgo(notification.createdAt)}
        </div>
        <button
          ref={menuButtonRef}
          onClick={handleMenuClick}
          className="p-1.5 rounded-full hover:bg-gray-100 dark:hover:bg-gray-800 transition flex items-center justify-center relative"
        >
          <MoreHorizontal className="w-5 h-5 text-gray-400 group-hover:text-blue-500" />
        </button>
      </div>

      {/* Context Menu - Render using Portal to appear above container */}
      {showMenu &&
        createPortal(
          <>
            {/* Backdrop to close menu - only closes when clicking directly on backdrop */}
            <div
              className="fixed inset-0 z-[9998]"
              onMouseDown={(e) => {
                // Only close if clicking directly on the backdrop, not on menu items
                if (e.target === e.currentTarget) {
                  e.preventDefault();
                  setShowMenu(false);
                }
              }}
            />
            {/* Menu */}
            <div
              ref={menuContainerRef}
              className="fixed z-[9999] w-48 rounded-lg shadow-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 overflow-hidden"
              onClick={(e) => {
                // Stop propagation to prevent backdrop from closing menu
                e.stopPropagation();
              }}
              onMouseDown={(e) => {
                // Prevent mousedown from triggering outside click handler
                e.stopPropagation();
              }}
              style={{
                top: menuButtonRef.current
                  ? `${
                      menuButtonRef.current.getBoundingClientRect().bottom + 8
                    }px`
                  : "auto",
                right: menuButtonRef.current
                  ? `${
                      window.innerWidth -
                      menuButtonRef.current.getBoundingClientRect().right
                    }px`
                  : "auto",
              }}
            >
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  handleMarkAsRead(e);
                }}
                className="w-full flex items-center gap-3 px-4 py-2.5 text-sm text-gray-700 dark:text-gray-200 hover:bg-blue-50 dark:hover:bg-blue-900/30 transition-colors border-b border-gray-100 dark:border-gray-700"
              >
                {isUnread ? (
                  <>
                    <MailOpen className="w-4 h-4 text-gray-500" />
                    <span>Mark as read</span>
                  </>
                ) : (
                  <>
                    <Mail className="w-4 h-4 text-gray-500" />
                    <span>Mark as unread</span>
                  </>
                )}
              </button>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  handleRemove(e);
                }}
                className="w-full flex items-center gap-3 px-4 py-2.5 text-sm text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors"
              >
                <Trash2 className="w-4 h-4" />
                <span>Remove</span>
              </button>
            </div>
          </>,
          document.body
        )}
    </div>
  );
}

const Activity = () => {
  const { darkMode } = useTheme();
  const navigate = useNavigate();
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [updatingIds, setUpdatingIds] = useState(new Set());
  const [markingAllAsRead, setMarkingAllAsRead] = useState(false);

  // Debounce search input (500ms)
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search);
    }, 300);

    return () => clearTimeout(timer);
  }, [search]);

  // Fetch notifications on component mount and when debounced search changes
  useEffect(() => {
    fetchNotifications(debouncedSearch);
  }, [debouncedSearch]);

  // Listen for notification refresh events (when mention or reaction happens)
  useEffect(() => {
    const handleRefreshNotifications = () => {
      // Refresh notifications when mention or reaction events occur
      // Use current debounced search to maintain search state
      fetchNotifications(debouncedSearch);
    };

    window.addEventListener(
      "refresh-notifications",
      handleRefreshNotifications
    );

    return () => {
      window.removeEventListener(
        "refresh-notifications",
        handleRefreshNotifications
      );
    };
  }, [debouncedSearch]);

  const fetchNotifications = async (searchQuery = "") => {
    try {
      setLoading(true);
      const response = await notificationService.getNotifications(searchQuery);

      // Check if response has data and is successful
      if (response.success && response.data) {
        setNotifications(response.data);
      }
      // Handle "Notifications not found" case (404) - show empty state instead of error toast
      else if (
        (response.statusCode === 404 || !response.success) &&
        (response.message === "Notifications not found" ||
          response.message?.toLowerCase().includes("not found"))
      ) {
        // Show empty state UI instead of error toast
        setNotifications([]);
      }
      // For other error responses, show error toast
      else {
        console.error("Failed to fetch notifications:", response);
        toast.error("Failed to load notifications");
        setNotifications([]);
      }
    } catch (error) {
      // Check if it's a 404 "Notifications not found" error from axios
      const errorMessage =
        error?.response?.data?.message || error?.message || "";
      const isNotFoundError =
        error?.response?.status === 404 &&
        (errorMessage === "Notifications not found" ||
          errorMessage.toLowerCase().includes("not found"));

      if (isNotFoundError) {
        // Handle "no notifications found" case gracefully - show empty state instead of error toast
        setNotifications([]);
      } else {
        // For other errors, show error toast
        console.error("Failed to fetch notifications:", error);
        toast.error("Failed to load notifications");
        setNotifications([]);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleMarkAsRead = useCallback(
    async (notificationId) => {
      // Prevent duplicate updates
      if (updatingIds.has(notificationId)) return;

      const notification = notifications.find((n) => n._id === notificationId);
      const isCurrentlyUnread = !notification?.isRead;
      // Determine the new read state: if currently unread, mark as read (true), otherwise mark as unread (false)
      const newIsRead = isCurrentlyUnread;

      try {
        setUpdatingIds((prev) => new Set(prev).add(notificationId));

        // Call API for both read and unread operations
        const response = await notificationService.updateNotification(
          notificationId,
          newIsRead
        );

        if (response.success) {
          // Update local state
          setNotifications((prev) =>
            prev.map((notif) =>
              notif._id === notificationId
                ? { ...notif, isRead: newIsRead }
                : notif
            )
          );

          // Update unread notification count in sidebar
          // Fetch updated count from backend (works for both read and unread)
          try {
            const userStr = localStorage.getItem("user");
            if (userStr) {
              const user = JSON.parse(userStr);
              const userId = user?._id || user?.id;

              // Dynamically import socketService to avoid circular dependencies
              const socketService = (
                await import("../../services/socketService")
              ).default;
              if (userId && socketService.isConnected) {
                await socketService.getUnreadNotificationCount({ userId });
              }
            }
          } catch (error) {
            console.error("Failed to update notification count:", error);
          }
        }
      } catch (error) {
        console.error("Failed to update notification:", error);
        toast.error("Failed to update notification");
      } finally {
        setUpdatingIds((prev) => {
          const newSet = new Set(prev);
          newSet.delete(notificationId);
          return newSet;
        });
      }
    },
    [updatingIds, notifications]
  );

  const handleDelete = useCallback(
    async (notificationId) => {
      try {
        const response = await notificationService.deleteNotification(
          notificationId
        );

        if (response.success) {
          // Remove notification from local state
          const deletedNotification = notifications.find(
            (notif) => notif._id === notificationId
          );
          setNotifications((prev) =>
            prev.filter((notif) => notif._id !== notificationId)
          );

          // Update unread notification count if deleted notification was unread
          if (deletedNotification && !deletedNotification.isRead) {
            try {
              const userStr = localStorage.getItem("user");
              if (userStr) {
                const user = JSON.parse(userStr);
                const userId = user?._id || user?.id;

                // Dynamically import socketService to avoid circular dependencies
                const socketService = (
                  await import("../../services/socketService")
                ).default;
                if (userId && socketService.isConnected) {
                  await socketService.getUnreadNotificationCount({ userId });
                }
              }
            } catch (error) {
              console.error("Failed to update notification count:", error);
            }
          }

          // Refresh activity API to get updated notification list
          // This ensures the UI reflects the latest state from the backend
          await fetchNotifications(debouncedSearch);

          toast.success("Notification deleted successfully");
        }
      } catch (error) {
        console.error("Failed to delete notification:", error);
        toast.error("Failed to remove notification");
      }
    },
    [notifications, debouncedSearch]
  );

  const handleNavigateToChat = useCallback(
    async (notification) => {
      try {
        // First, mark notification as read (this will also update the count)
        if (!notification.isRead) {
          await handleMarkAsRead(notification._id);
        }

        // Navigate to chat window with messageId in state
        navigate(`/chatwindow/${notification.chatHeadId}`, {
          state: {
            highlightMessageId: notification.messageId,
            fromNotification: true,
          },
        });
      } catch (error) {
        console.error("Failed to navigate to chat:", error);
        toast.error("Failed to open chat");
      }
    },
    [navigate, handleMarkAsRead]
  );

  const handleMarkAllAsRead = useCallback(async () => {
    try {
      setMarkingAllAsRead(true);
      const response = await notificationService.markAllAsRead();

      if (response.success) {
        // Update all notifications to read
        setNotifications((prev) =>
          prev.map((notif) => ({ ...notif, isRead: true }))
        );

        // Update unread notification count in sidebar
        try {
          const userStr = localStorage.getItem("user");
          if (userStr) {
            const user = JSON.parse(userStr);
            const userId = user?._id || user?.id;

            // Dynamically import socketService to avoid circular dependencies
            const socketService = (
              await import("../../services/socketService")
            ).default;
            if (userId && socketService.isConnected) {
              await socketService.getUnreadNotificationCount({ userId });
            }
          }
        } catch (error) {
          console.error("Failed to update notification count:", error);
        }

        toast.success("All notifications marked as read");
      }
    } catch (error) {
      console.error("Failed to mark all as read:", error);
      toast.error("Failed to mark all notifications as read");
    } finally {
      setMarkingAllAsRead(false);
    }
  }, []);

  // No need for client-side filtering since API handles search
  // Use notifications directly as they're already filtered by the API
  const filteredNotifications = notifications;

  return (
    <div className="flex justify-center min-h-screen sidebar-bg sidebar-text transition-colors py-10 px-2">
      <div className="w-full max-w-4xl">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 mb-8 px-2 md:px-0">
          <h2 className="font-semibold text-2xl tracking-tight mb-2 md:mb-0">
            Activity & Notifications
          </h2>
          <div className="flex items-center gap-3">
            <div className="flex items-center border rounded-lg px-3 py-2 sidebar-border sidebar-input w-full md:w-80 shadow-sm bg-white dark:bg-[#18181b]">
              <input
                type="text"
                placeholder="Search activity..."
                className="outline-none bg-transparent text-sm sidebar-text w-full placeholder-gray-400 dark:placeholder-gray-500"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            <button
              onClick={handleMarkAllAsRead}
              disabled={markingAllAsRead || notifications.filter(n => !n.isRead).length === 0}
              className="flex items-center gap-2 px-4 py-2 bg-blue-500 hover:bg-blue-600 disabled:bg-gray-400 disabled:cursor-not-allowed text-white rounded-lg transition-colors shadow-sm text-sm font-medium"
            >
              {markingAllAsRead ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <MailOpen className="w-4 h-4" />
              )}
              <span>Mark all as read</span>
            </button>
          </div>
        </div>

        {/* Activity List Card */}
        <div className="rounded-2xl overflow-hidden shadow-lg bg-card-bg">
          {loading ? (
            // Skeleton Loader - matches notification item layout
            <>
              {[1, 2, 3, 4, 5, 6].map((index) => (
                <div key={index} className="flex items-center gap-4 px-6 py-4">
                  {/* Unread indicator dot space */}
                  <div className="flex-shrink-0 w-2 h-2"></div>

                  {/* Avatar skeleton */}
                  <div className="relative flex-shrink-0">
                    <Skeleton className="w-11 h-11 rounded-full bg-gray-200 dark:bg-gray-700" />
                    {/* Notification type icon skeleton */}
                    <div className="absolute -bottom-0.5 -right-0.5">
                      <Skeleton className="w-5 h-5 rounded-full bg-gray-300 dark:bg-gray-600" />
                    </div>
                  </div>

                  {/* Main content skeleton */}
                  <div className="flex-1 min-w-0">
                    {/* Title skeleton */}
                    <div className="mb-1">
                      <Skeleton className="h-4 w-48 bg-gray-200 dark:bg-gray-700" />
                    </div>
                    {/* Message skeleton */}
                    <div>
                      <Skeleton className="h-3 w-64 bg-gray-200 dark:bg-gray-700" />
                    </div>
                  </div>

                  {/* Right side - timestamp and menu skeleton */}
                  <div className="flex items-center gap-3 ml-2">
                    <Skeleton className="h-3 w-16 bg-gray-200 dark:bg-gray-700" />
                    <Skeleton className="w-8 h-8 rounded-full bg-gray-200 dark:bg-gray-700" />
                  </div>
                </div>
              ))}
            </>
          ) : filteredNotifications.length === 0 ? (
            <div className="text-center text-gray-400 py-20">
              <Bell className="mx-auto mb-4 w-12 h-12 opacity-40" />
              <div className="font-medium text-lg">
                {search ? "No activity found" : "No activity found"}
              </div>
              <div className="text-sm mt-1">
                {search
                  ? "Try a different search term"
                  : "You're all caught up!"}
              </div>
            </div>
          ) : (
            filteredNotifications.map((notification) => (
              <ActivityItem
                key={notification._id}
                notification={notification}
                onMarkAsRead={handleMarkAsRead}
                onDelete={handleDelete}
                onNavigateToChat={handleNavigateToChat}
                darkMode={darkMode}
              />
            ))
          )}
        </div>
      </div>
    </div>
  );
};

export default Activity;
