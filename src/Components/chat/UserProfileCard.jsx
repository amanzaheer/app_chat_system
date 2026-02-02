import React, { useState, useEffect, useRef } from "react";
import {
  MessageSquare,
  Video,
  Phone,
  MoreHorizontal,
  Clock,
  Mail,
} from "lucide-react";
import socketService from "../../services/socketService";
import ImageAvatar from "../ui/ImageAvatar";
import { Skeleton } from "../ui/skeleton";
import { useUserStatus } from "../../store/hooks/useUserStatus";

/**
 * UserProfileCard Component
 * Displays a hover card with user profile information (Teams-style)
 *
 * Props:
 * - userId: string - User ID to fetch profile data
 * - userName: string - Display name (fallback)
 * - position: { top, left, right, bottom } - Position for the card
 * - onClose: function - Callback when card should close
 */
export default function UserProfileCard({
  userId,
  userName = "User",
  position,
  onClose,
}) {
  const [userData, setUserData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const cardRef = useRef(null);
  const { getUserStatus } = useUserStatus();

  // Get current user from localStorage
  const getCurrentUser = () => {
    try {
      const userStr = localStorage.getItem("user");
      if (userStr) {
        const user = JSON.parse(userStr);
        return user?._id || user?.id || null;
      }
    } catch {
      return null;
    }
    return null;
  };

  // Check if this is the current user
  const isCurrentUser = () => {
    const currentUserId = getCurrentUser();
    return (
      currentUserId &&
      (currentUserId === userId || String(currentUserId) === String(userId))
    );
  };

  // Get user status from Redux (works for all users, not just current user)
  const getUserStatusFromRedux = () => {
    const statusInfo = getUserStatus(userId);
    return statusInfo?.status || null;
  };

  useEffect(() => {
    if (!userId) {
      setLoading(false);
      return;
    }

    const fetchUserData = async () => {
      try {
        setLoading(true);
        setError(null);

        // Fetch user data from socket event
        const user = await socketService.getUserDetail(userId);

        if (user) {
          // Map backend response structure (user with populated userInfo)
          const userInfo = user.userInfo || {};
          setUserData({
            firstName: userInfo.firstName || user.firstName || "",
            lastName: userInfo.lastName || user.lastName || "",
            email: user.email || userInfo.email || "",
            profileImage: userInfo.profileImage || user.profileImage || "",
            // lastSeen comes from backend disconnect event, check both user and userInfo
            lastLogin:
              user.lastSeen ||
              userInfo.lastSeen ||
              user.lastLogin ||
              userInfo.lastLogin ||
              null,
            // Status from user_detail event response
            status: user.status || userInfo.status || "offline",
          });
        } else {
          // Fallback: Use basic info from userName
          setUserData({
            firstName: userName?.split(" ")[0] || "",
            lastName: userName?.split(" ").slice(1).join(" ") || "",
            email: "",
            profileImage: "",
            lastLogin: null,
            status: "offline",
          });
        }
      } catch (err) {
        console.error("Error fetching user data from socket:", err);
        setError(err.message);
        // Use fallback data
        setUserData({
          firstName: userName?.split(" ")[0] || "",
          lastName: userName?.split(" ").slice(1).join(" ") || "",
          email: "",
          profileImage: "",
          lastLogin: null,
        });
      } finally {
        setLoading(false);
      }
    };

    fetchUserData();
  }, [userId, userName]);

  // Handle mouse leave from card
  useEffect(() => {
    const handleMouseLeave = (event) => {
      if (!cardRef.current) return;

      // Check if mouse is moving to a trigger element
      const relatedTarget = event.relatedTarget;
      const isMovingToTrigger = relatedTarget?.closest(
        "[data-profile-card-trigger]"
      );

      if (!isMovingToTrigger && onClose) {
        onClose();
      }
    };

    const cardElement = cardRef.current;
    if (cardElement) {
      cardElement.addEventListener("mouseleave", handleMouseLeave);
    }

    return () => {
      if (cardElement) {
        cardElement.removeEventListener("mouseleave", handleMouseLeave);
      }
    };
  }, [onClose]);

  // Format last seen time
  const formatLastSeen = (lastLogin) => {
    if (!lastLogin) return "N/A";
    try {
      const date = new Date(lastLogin);
      const now = new Date();
      const diffMs = now - date;
      const diffMins = Math.floor(diffMs / 60000);
      const diffHours = Math.floor(diffMs / 3600000);
      const diffDays = Math.floor(diffMs / 86400000);

      if (diffMins < 1) return "Just now";
      if (diffMins < 60) return `${diffMins} min ago`;
      if (diffHours < 24) return `${diffHours} h ago`;
      if (diffDays < 7) return `${diffDays} days ago`;
      return date.toLocaleDateString();
    } catch {
      return "N/A";
    }
  };

  // Get user initials
  const getInitials = () => {
    if (!userData) return userName?.[0]?.toUpperCase() || "U";
    const first = userData.firstName?.[0]?.toUpperCase() || "";
    const last = userData.lastName?.[0]?.toUpperCase() || "";
    if (first && last) return first + last;
    if (first) return first;
    return userName?.[0]?.toUpperCase() || "U";
  };

  // Get full name
  const getFullName = () => {
    if (!userData) return userName;
    const first = userData.firstName || "";
    const last = userData.lastName || "";
    const full = `${first} ${last}`.trim();
    return full || userName;
  };

  if (!position) return null;

  const cardStyle = {
    position: "fixed",
    top: position.top ? `${position.top}px` : "auto",
    left: position.left ? `${position.left}px` : "auto",
    right: position.right ? `${position.right}px` : "auto",
    bottom: position.bottom ? `${position.bottom}px` : "auto",
    zIndex: 1000,
  };

  return (
    <div
      ref={cardRef}
      data-profile-card
      className="sidebar-card-bg sidebar-card-border border rounded-sm shadow-2xl w-80 overflow-hidden"
      style={cardStyle}
      onMouseEnter={(e) => e.stopPropagation()}
    >
      {/* Header with Avatar and Name */}
      <div className="p-4 border-b sidebar-border">
        <div className="flex items-start gap-3">
          {/* Avatar */}
          <div className="relative flex-shrink-0">
            {loading ? (
              <Skeleton className="w-16 h-16 rounded-full bg-gray-200 dark:bg-gray-700" />
            ) : userData?.profileImage ? (
              <ImageAvatar
                src={userData.profileImage}
                alt={getFullName()}
                fallbackInitial={getInitials()}
                className="w-16 h-16 rounded-full"
              />
            ) : (
              <div className="w-16 h-16 rounded-full bg-gradient-to-br from-blue-400 to-blue-500 flex items-center justify-center text-white text-xl font-bold shadow">
                {getInitials()}
              </div>
            )}
          </div>

          {/* Name and Icons */}
          <div className="flex-1 min-w-0">
            <h3 className="text-lg font-semibold sidebar-text truncate mb-3 mt-1">
              {loading ? (
                <Skeleton className="h-6 w-32 bg-gray-200 dark:bg-gray-700" />
              ) : (
                getFullName()
              )}
            </h3>

            {/* Action Icons */}
            <div className="flex items-center gap-1.5">
              <button
                className="p-1.5 rounded-lg sidebar-hover transition-colors"
                title="Chat"
                aria-label="Chat"
              >
                <MessageSquare className="w-4 h-4 sidebar-secondary-text" />
              </button>
              <button
                className="p-1.5 rounded-lg sidebar-hover transition-colors"
                title="Video call"
                aria-label="Video call"
              >
                <Video className="w-4 h-4 sidebar-secondary-text" />
              </button>
              <button
                className="p-1.5 rounded-lg sidebar-hover transition-colors"
                title="Audio call"
                aria-label="Audio call"
              >
                <Phone className="w-4 h-4 sidebar-secondary-text" />
              </button>
              <button
                className="p-1.5 rounded-lg sidebar-hover transition-colors"
                title="More options"
                aria-label="More options"
              >
                <MoreHorizontal className="w-4 h-4 sidebar-secondary-text" />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Status Section */}
      <div className="p-4 border-b sidebar-border">
        <div className="flex items-center gap-2">
          {loading ? (
            <>
              <Skeleton className="w-4 h-4 rounded-full bg-gray-200 dark:bg-gray-700" />
              <Skeleton className="h-4 w-40" />
            </>
          ) : (
            (() => {
              // Get status - prefer from userData (user_detail event), fallback to Redux status hook for any user
              const statusFromData = userData?.status?.toLowerCase();
              const statusFromRedux = getUserStatusFromRedux()?.toLowerCase();
              const userStatus = statusFromData || statusFromRedux || "offline";
              const isOnline = userStatus === "online";

              if (isOnline) {
                // Show green dot and "online" for online users
                return (
                  <>
                    <div className="w-3 h-3 rounded-full flex-shrink-0 bg-green-500" />
                    <span className="text-sm sidebar-secondary-text">
                      Online
                    </span>
                  </>
                );
              } else {
                // Show clock icon and "Last seen" for offline users
                return (
                  <>
                    <Clock className="w-4 h-4 sidebar-secondary-text" />
                    <span className="text-sm sidebar-secondary-text">
                      Last seen: {formatLastSeen(userData?.lastLogin)}
                    </span>
                  </>
                );
              }
            })()
          )}
        </div>
      </div>

      {/* Contact Section */}
      <div className="p-4">
        <h4 className="text-sm font-semibold sidebar-text mb-2">Contact</h4>
        {loading ? (
          <div className="flex items-center gap-2">
            <Skeleton className="w-4 h-4 rounded bg-gray-200 dark:bg-gray-700" />
            <Skeleton className="h-4 w-32 bg-gray-200 dark:bg-gray-700" />
          </div>
        ) : userData?.email ? (
          <div className="flex items-center gap-2">
            <Mail className="w-4 h-4 sidebar-secondary-text flex-shrink-0" />
            <span className="text-sm sidebar-secondary-text truncate">
              {userData.email}
            </span>
          </div>
        ) : (
          <p className="text-sm sidebar-secondary-text italic">
            Email not available
          </p>
        )}
      </div>
    </div>
  );
}
