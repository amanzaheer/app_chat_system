import React, { useState, useEffect, useRef } from "react";
import {
  X,
  Users,
  Link2,
  UserPlus,
  LogOut,
  CheckCircle2,
  AlertCircle,
} from "lucide-react";
import messageService from "../../services/messageService";
import ImageAvatar from "../ui/ImageAvatar";
import { useUserStatus } from "../../store/hooks/useUserStatus";

export default function GroupDetailsModal({
  open,
  onClose,
  chatHeadId,
  position,
}) {
  const [groupDetails, setGroupDetails] = useState(null);
  const [loading, setLoading] = useState(false);
  const modalRef = useRef(null);
  const { getUserStatus: getReduxUserStatus } = useUserStatus();

  // Fetch group details when modal opens
  useEffect(() => {
    if (open && chatHeadId) {
      fetchGroupDetails();
    }
  }, [open, chatHeadId]);

  const fetchGroupDetails = async () => {
    try {
      setLoading(true);
      const response = await messageService.getGroupDetails(chatHeadId);
      if (response.success && response.data) {
        setGroupDetails(response.data);
      }
    } catch (error) {
      console.error("Failed to fetch group details:", error);
    } finally {
      setLoading(false);
    }
  };

  // Handle outside click to close
  useEffect(() => {
    if (!open) return;

    const handleClickOutside = (event) => {
      if (modalRef.current && !modalRef.current.contains(event.target)) {
        onClose();
      }
    };

    const timeoutId = setTimeout(() => {
      document.addEventListener("mousedown", handleClickOutside);
    }, 100);

    return () => {
      clearTimeout(timeoutId);
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [open, onClose]);

  // Handle Escape key
  useEffect(() => {
    if (!open) return;

    const handleEscape = (e) => {
      if (e.key === "Escape") {
        onClose();
      }
    };

    document.addEventListener("keydown", handleEscape);
    return () => document.removeEventListener("keydown", handleEscape);
  }, [open, onClose]);

  if (!open) return null;

  // Calculate modal position (below the group details button, Teams-style)
  const modalWidth = 320; // w-[320px]
  const getModalLeft = () => {
    if (position?.x === undefined) return "0px";
    // Position so that 80% of modal is to the left of icon center, 20% to the right
    const leftOffset = modalWidth * 0.8;
    const modalLeft = position.x - leftOffset;
    const minLeft = 8;
    const viewportWidth =
      typeof window !== "undefined" ? window.innerWidth : 1200;
    const maxLeft = viewportWidth - modalWidth - 8;
    let finalLeft = Math.max(minLeft, Math.min(modalLeft, maxLeft));
    return `${finalLeft}px`;
  };

  const modalStyle = {
    position: "absolute",
    left: getModalLeft(),
    top: position?.y !== undefined ? `${position.y}px` : "100%",
    zIndex: 50,
  };

  // Get current user ID
  const currentUserId = (() => {
    try {
      const user = JSON.parse(localStorage.getItem("user") || "{}");
      return user._id || user.id;
    } catch {
      return null;
    }
  })();

  // Get user display name
  const getUserDisplayName = (user) => {
    if (user.name) return user.name;
    if (user.userInfo) {
      const firstName = user.userInfo.firstName || "";
      const lastName = user.userInfo.lastName || "";
      if (firstName || lastName) {
        return `${firstName} ${lastName}`.trim();
      }
    }
    return user.email || "User";
  };

  // Get user initials
  const getUserInitials = (user) => {
    const name = getUserDisplayName(user);
    const parts = name.split(" ").filter(Boolean);
    if (parts.length >= 2) {
      return (parts[0][0] + parts[1][0]).toUpperCase();
    }
    return name[0]?.toUpperCase() || "U";
  };

  // Get user online status - scalable approach with priority order
  const getUserOnlineStatus = (userId, user) => {
    if (!userId) return "offline";

    // Priority 1: Check status directly from API response (groupDetails API)
    // API returns status as "online" or "offline" directly on user object
    if (
      user &&
      user.status &&
      (user.status === "online" || user.status === "offline")
    ) {
      return user.status;
    }

    // Priority 2: Check Redux state for real-time updates (from socket events)
    // This ensures status updates in real-time when users connect/disconnect
    const reduxStatus = getReduxUserStatus(userId);
    if (
      reduxStatus &&
      (reduxStatus.status === "online" || reduxStatus.status === "offline")
    ) {
      return reduxStatus.status;
    }

    // Priority 3: Fallback to userInfo.status === "active" (backward compatibility)
    if (user?.userInfo?.status === "active") {
      return "online";
    }

    // Priority 4: Default to offline if no status found
    return "offline";
  };

  const users = groupDetails?.users || [];
  const userCount = users.length;

  return (
    <div
      ref={modalRef}
      className="absolute w-[320px] rounded-lg sidebar-bg sidebar-text border sidebar-border shadow-xl overflow-hidden"
      style={modalStyle}
    >
      {/* Header */}
      <div className="flex items-center justify-between p-4 border-b sidebar-border">
        <div className="flex items-center gap-2">
          <Users className="h-5 w-5 sidebar-secondary-text" />
          <h3 className="text-base font-semibold sidebar-text">
            People ({userCount})
          </h3>
        </div>
        <button
          onClick={onClose}
          className="p-1 rounded sidebar-hover sidebar-secondary-text hover:sidebar-text transition-colors"
          aria-label="Close"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Content */}
      <div className="max-h-[400px] overflow-y-auto">
        {loading ? (
          <div className="p-4 text-center sidebar-secondary-text">
            Loading...
          </div>
        ) : (
          <>
            {/* Users List */}
            <div className="p-2">
              {users.map((user) => {
                const userId = user._id || user.id;
                const displayName = getUserDisplayName(user);
                const initials = getUserInitials(user);
                const isCurrentUser = userId === currentUserId;
                // Pass user object to get status from API response
                const onlineStatus = getUserOnlineStatus(userId, user);
                const profileImage = user.userInfo?.profileImage;

                return (
                  <div
                    key={userId}
                    className="flex items-center gap-3 p-2 rounded sidebar-hover transition-colors"
                  >
                    {/* Avatar */}
                    <div className="relative flex-shrink-0">
                      {profileImage ? (
                        <ImageAvatar
                          src={profileImage}
                          alt={displayName}
                          size={40}
                          className="border sidebar-border"
                          fallbackInitial={initials}
                        />
                      ) : (
                        <div className="w-10 h-10 rounded-full bg-gradient-to-br from-blue-500 to-blue-600 flex items-center justify-center text-sm font-bold text-white">
                          {initials}
                        </div>
                      )}
                      {/* Online status indicator */}
                      {onlineStatus === "online" && (
                        <div className="absolute bottom-0 right-0 w-3 h-3 rounded-full bg-green-500 border-2 sidebar-bg"></div>
                      )}
                    </div>

                    {/* User Info */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-medium sidebar-text truncate">
                          {displayName}
                        </span>
                        {isCurrentUser && (
                          <span className="text-xs sidebar-secondary-text">
                            (You)
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-1 mt-0.5">
                        {onlineStatus === "online" ? (
                          <>
                            <CheckCircle2 className="h-3 w-3 text-green-500" />
                            <span className="text-xs sidebar-secondary-text">
                              Online
                            </span>
                          </>
                        ) : (
                          <>
                            <AlertCircle className="h-3 w-3 sidebar-secondary-text" />
                            <span className="text-xs sidebar-secondary-text">
                              Offline
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Separator */}
            <div className="border-t sidebar-border my-1"></div>

            {/* Action Buttons */}
            <div className="p-2 space-y-1">
              <button className="w-full flex items-center gap-3 px-3 py-2.5 rounded sidebar-text hover:bg-sidebar-hover transition text-left">
                <Link2 className="h-4 w-4 sidebar-secondary-text" />
                <span className="text-sm">Invite via link</span>
              </button>
              <button className="w-full flex items-center gap-3 px-3 py-2.5 rounded sidebar-text hover:bg-sidebar-hover transition text-left">
                <UserPlus className="h-4 w-4 sidebar-secondary-text" />
                <span className="text-sm">Add people</span>
              </button>
              <button className="w-full flex items-center gap-3 px-3 py-2.5 rounded text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 transition text-left">
                <LogOut className="h-4 w-4" />
                <span className="text-sm">Leave</span>
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
