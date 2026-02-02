import React, { useRef, useEffect, useState, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import {
  Users,
  UserPlus,
  LogOut,
  CheckCircle2,
  AlertCircle,
  X,
  Loader2,
} from "lucide-react";
import { Tooltip } from "react-tooltip";
import { toast } from "react-toastify";
import ImageAvatar from "../ui/ImageAvatar";
import messageService from "../../services/messageService";
import AddPeopleModal from "./AddPeopleModal";
import { useUserStatus } from "../../store/hooks/useUserStatus";

export default function GroupDetailsDropdown({
  open,
  onClose,
  chatHeadId,
  position,
  currentUserId,
  isLeft = false,
}) {
  const navigate = useNavigate();
  const dropdownRef = useRef(null);
  const [groupDetails, setGroupDetails] = useState(null);
  const [loading, setLoading] = useState(false);
  const [showAddPeopleModal, setShowAddPeopleModal] = useState(false);
  const [memberToRemove, setMemberToRemove] = useState(null);
  const [removingMember, setRemovingMember] = useState(false);
  const [showLeaveConfirm, setShowLeaveConfirm] = useState(false);
  const [isLeaving, setIsLeaving] = useState(false);

  // Get Redux user status hook for real-time updates
  const { getUserStatus: getReduxUserStatus } = useUserStatus();

  // Fetch group details when dropdown opens
  useEffect(() => {
    if (open && chatHeadId) {
      setLoading(true);
      messageService
        .getGroupDetails(chatHeadId)
        .then((response) => {
          if (response.success && response.data) {
            setGroupDetails(response.data);
          }
        })
        .catch((error) => {
          console.error("Failed to fetch group details:", error);
        })
        .finally(() => {
          setLoading(false);
        });
    }
  }, [open, chatHeadId]);

  // Handle outside click to close
  // Use click event (not mousedown) to allow button clicks to fire first
  useEffect(() => {
    if (!open) return;

    const handleClickOutside = (event) => {
      // Check if click is outside the dropdown
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        // Also check if click is not on the button that opens the dropdown
        const peopleButton = document.querySelector('[aria-label="People"]');
        if (peopleButton && !peopleButton.contains(event.target)) {
          onClose();
        }
      }
    };

    // Use click event with a delay to allow button onClick to execute first
    const timeoutId = setTimeout(() => {
      document.addEventListener("click", handleClickOutside);
    }, 10);

    return () => {
      clearTimeout(timeoutId);
      document.removeEventListener("click", handleClickOutside);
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

  // Get users and user count - must be before early return
  const users = groupDetails?.users || [];

  // Sort users so current user always appears first
  const sortedUsers = useMemo(() => {
    if (!currentUserId || users.length === 0) return users;

    return [...users].sort((a, b) => {
      const aId = a._id || a.id;
      const bId = b._id || b.id;
      const aIsCurrent = aId === currentUserId;
      const bIsCurrent = bId === currentUserId;

      // Current user should come first
      if (aIsCurrent && !bIsCurrent) return -1;
      if (!aIsCurrent && bIsCurrent) return 1;

      // If both are current or both are not, maintain original order
      return 0;
    });
  }, [users, currentUserId]);

  const userCount = sortedUsers.length;

  // Get existing user IDs for AddPeopleModal - must be before early return
  const existingUserIds = useMemo(() => {
    return sortedUsers.map((user) => user._id || user.id).filter(Boolean);
  }, [sortedUsers]);

  // Handle successful addition of people - must be before early return
  const handleAddPeopleSuccess = () => {
    // Refresh group details
    if (chatHeadId) {
      setLoading(true);
      messageService
        .getGroupDetails(chatHeadId)
        .then((response) => {
          if (response.success && response.data) {
            setGroupDetails(response.data);
          }
        })
        .catch((error) => {
          console.error("Failed to refresh group details:", error);
        })
        .finally(() => {
          setLoading(false);
        });
    }
  };

  // Refresh group details
  const refreshGroupDetails = () => {
    if (chatHeadId) {
      setLoading(true);
      messageService
        .getGroupDetails(chatHeadId)
        .then((response) => {
          if (response.success && response.data) {
            setGroupDetails(response.data);
          }
        })
        .catch((error) => {
          console.error("Failed to refresh group details:", error);
        })
        .finally(() => {
          setLoading(false);
        });
    }
  };

  // Handle remove member
  const handleRemoveMember = async () => {
    if (!memberToRemove || !chatHeadId) return;

    const memberId = memberToRemove._id || memberToRemove.id;
    if (!memberId) return;

    setRemovingMember(true);
    try {
      // Use currentUserId from prop (comes from Redux) instead of localStorage
      if (!currentUserId) {
        toast.error("User not found. Please log in again.");
        setRemovingMember(false);
        return;
      }

      // Get socket service
      const socketService = (await import("../../services/socketService"))
        .default;

      if (!socketService.socket || !socketService.socket.connected) {
        toast.error("Connection error. Please try again.");
        setRemovingMember(false);
        return;
      }

      // Set up one-time listeners for success and error
      const successHandler = (data) => {
        if (data.status) {
          toast.success("Member removed successfully");

          // Dispatch event to refresh message list
          window.dispatchEvent(
            new CustomEvent("refresh-messages", {
              detail: { chatHeadId },
            })
          );

          // Trigger chat list update
          window.dispatchEvent(new Event("chat-list-updated"));

          // Refresh group details after successful removal
          refreshGroupDetails();
          setMemberToRemove(null);
        }

        // Clean up listeners
        if (socketService.socket) {
          socketService.socket.off("member_removed", successHandler);
          socketService.socket.off("group_update_error", errorHandler);
        }
        setRemovingMember(false);
      };

      const errorHandler = (errorData) => {
        const errorMessage =
          errorData?.message || "Failed to remove member from group";
        toast.error(errorMessage);

        // Clean up listeners
        if (socketService.socket) {
          socketService.socket.off("member_removed", successHandler);
          socketService.socket.off("group_update_error", errorHandler);
        }
        setRemovingMember(false);
      };

      // Register listeners (using once to auto-cleanup after first event)
      socketService.socket.once("member_removed", successHandler);
      socketService.socket.once("group_update_error", errorHandler);

      // Emit the socket event
      socketService.socket.emit("remove_from_group", {
        chatHeadId,
        memberId,
        userId: currentUserId,
      });
    } catch (error) {
      console.error("Error removing member:", error);
      toast.error(error.message || "Failed to remove member");
      setRemovingMember(false);
    }
  };

  // Handle leave group - same function as ChatHeader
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
        return;
      }

      // Get socket service
      const socketService = (await import("../../services/socketService"))
        .default;

      if (!socketService.socket || !socketService.socket.connected) {
        toast.error("Connection error. Please try again.");
        setIsLeaving(false);
        setShowLeaveConfirm(false);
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
                  : chat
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
            })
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
        onClose(); // Close the dropdown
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
      onClose(); // Close the dropdown
    }
  };

  // Early return after all hooks
  if (!open) return null;

  // Calculate dropdown position to ensure it stays within viewport with proper margins
  // Position is the RIGHT edge of the button in viewport coordinates (from ChatHeader)
  // Dropdown should open to the LEFT of the button
  const dropdownWidth = 320; // max-w-[320px]
  const leftMargin = 16; // Proper margin from left edge (Teams-style)
  const rightMargin = 16; // Proper margin from right edge (Teams-style)

  const getDropdownLeft = () => {
    if (position?.x === undefined) return "0px";
    const viewportWidth =
      typeof window !== "undefined" ? window.innerWidth : 1200;

    // position.x is the RIGHT edge of the button in viewport coordinates
    // Position dropdown to the LEFT of the button
    // So: left = position.x - dropdownWidth (dropdown's right edge aligns with button's right edge)
    let left = position.x - dropdownWidth;

    // Ensure dropdown doesn't go off-screen on the LEFT (with proper margin)
    const minLeft = leftMargin;
    if (left < minLeft) {
      left = minLeft;
    }

    // Ensure dropdown doesn't go off-screen on the RIGHT (with proper margin)
    const maxLeft = viewportWidth - dropdownWidth - rightMargin;
    if (left > maxLeft) {
      left = maxLeft;
    }

    return `${left}px`;
  };

  const dropdownStyle = {
    position: "fixed", // Use fixed positioning relative to viewport
    left: getDropdownLeft(),
    top: position?.y !== undefined ? `${position.y}px` : "100%",
    zIndex: 50,
  };

  // Get user display name
  const getUserDisplayName = (user) => {
    if (user.userInfo) {
      const firstName = user.userInfo.firstName || "";
      const lastName = user.userInfo.lastName || "";
      if (firstName || lastName) {
        return `${firstName} ${lastName}`.trim();
      }
    }
    return user.name || user.email || "User";
  };

  // Get user status (online/offline) - scalable approach with priority order
  const getUserStatus = (user) => {
    const userId = user._id || user.id;

    // Priority 1: Current user is always online
    if (userId === currentUserId) {
      return "online";
    }

    // Priority 2: Check status directly from API response (groupDetails API)
    // API returns status as "online" or "offline" directly on user object
    if (
      user.status &&
      (user.status === "online" || user.status === "offline")
    ) {
      return user.status;
    }

    // Priority 3: Check Redux state for real-time updates (from socket events)
    // This ensures status updates in real-time when users connect/disconnect
    const reduxStatus = getReduxUserStatus(userId);
    if (
      reduxStatus &&
      (reduxStatus.status === "online" || reduxStatus.status === "offline")
    ) {
      return reduxStatus.status;
    }

    // Priority 4: Fallback to userInfo.status === "active" (backward compatibility)
    if (user.userInfo?.status === "active") {
      return "online";
    }

    // Priority 5: Default to offline if no status found
    return "offline";
  };

  // Get user initials - always return 2 uppercase letters when possible
  const getUserInitials = (user) => {
    // Check userInfo first (original API structure)
    let firstName = "";
    let lastName = "";

    if (user.userInfo) {
      firstName = user.userInfo.firstName || "";
      lastName = user.userInfo.lastName || "";
    }

    // Fallback to direct properties (transformed structure)
    if (!firstName || firstName.trim() === "") {
      firstName = user.firstName || "";
    }
    if (!lastName || lastName.trim() === "") {
      lastName = user.lastName || "";
    }

    // Clean and trim
    firstName = firstName ? firstName.trim() : "";
    lastName = lastName ? lastName.trim() : "";

    // If we have both first and last name, return first letter of each (e.g., "WK" for "Waqar Khan")
    if (firstName && firstName.length > 0 && lastName && lastName.length > 0) {
      return (
        (firstName[0].toUpperCase() || "") + (lastName[0].toUpperCase() || "")
      );
    }

    // If only first name, return first letter (capitalized)
    if (firstName && firstName.length > 0) {
      return firstName[0].toUpperCase();
    }

    // If only last name, return first letter (capitalized)
    if (lastName && lastName.length > 0) {
      return lastName[0].toUpperCase();
    }

    // Fallback to username or email
    const username = user.username || user.userInfo?.username || "";
    if (username && username.trim().length > 0) {
      return username.trim()[0].toUpperCase();
    }

    const email = user.email || user.userInfo?.email || "";
    if (email && email.trim().length > 0) {
      const emailPrefix = email.split("@")[0];
      if (emailPrefix && emailPrefix.length > 0) {
        return emailPrefix[0].toUpperCase();
      }
    }

    return "U";
  };

  return (
    <div
      ref={dropdownRef}
      className="absolute min-w-[280px] max-w-[320px] rounded-md shadow-xl sidebar-card-bg sidebar-card-border border z-50 flex flex-col"
      style={dropdownStyle}
    >
      {/* Header */}
      <div className="px-4 py-2.5 border-b sidebar-border flex-shrink-0">
        <div className="flex items-center gap-2 sidebar-text font-medium">
          <Users className="h-4 w-4 sidebar-secondary-text" />
          People ({userCount})
        </div>
      </div>

      {/* Users list - Scrollable container (shows ~4 users, rest scrollable) */}
      <div className="overflow-y-auto max-h-[280px] flex-shrink-0">
        {loading ? (
          /* Loading state - Skeleton loaders inside users list div */
          <div className="py-2">
            {[1, 2, 3, 4].map((index) => (
              <div
                key={`skeleton-${index}`}
                className="flex items-center gap-3 px-4 py-2.5"
              >
                {/* Avatar skeleton */}
                <div className="w-10 h-10 rounded-full bg-gray-300 dark:bg-gray-700 animate-pulse flex-shrink-0"></div>
                {/* Name and status skeleton */}
                <div className="flex-1 min-w-0 space-y-2">
                  <div className="h-4 w-3/4 bg-gray-300 dark:bg-gray-700 rounded animate-pulse"></div>
                  <div className="h-3 w-1/2 bg-gray-300 dark:bg-gray-700 rounded animate-pulse"></div>
                </div>
              </div>
            ))}
          </div>
        ) : sortedUsers.length > 0 ? (
          <div className="py-2">
            {sortedUsers.map((user) => {
              const userId = user._id || user.id;
              const displayName = getUserDisplayName(user);
              const isCurrentUser = userId === currentUserId;
              const status = getUserStatus(user);
              const isOnline = status === "online";
              const profileImage =
                user.userInfo?.profileImage || user.profileImage;

              return (
                <div
                  key={userId}
                  className="group flex items-center gap-3 px-4 py-2.5 hover:bg-gray-100 dark:hover:bg-gray-800/40 transition-colors relative rounded-md cursor-pointer"
                >
                  <div className="relative">
                    {/* Always show initials div to support 2-character initials (e.g., "WK" for Waqar Khan) */}
                    {/* ImageAvatar only shows 1 character, so we use a div that supports full initials */}
                    <div className="relative w-10 h-10">
                      {/* Base: Always show initials div (supports 2 chars) - visible when no image or image fails */}
                      <div className="w-10 h-10 rounded-full bg-gradient-to-br from-blue-500 to-blue-600 flex items-center justify-center text-sm font-bold text-white">
                        {getUserInitials(user)}
                      </div>
                      {/* Overlay: Show image when profileImage exists - will cover initials when loaded */}
                      {profileImage && (
                        <div className="absolute inset-0 rounded-full overflow-hidden">
                          <img
                            src={profileImage}
                            alt={displayName}
                            className="w-full h-full object-cover"
                            onError={(e) => {
                              // Hide image on error, show initials instead
                              e.target.style.display = "none";
                            }}
                            onLoad={(e) => {
                              // Show image when loaded
                              e.target.style.opacity = "1";
                            }}
                            style={{ opacity: 0, transition: "opacity 0.2s" }}
                          />
                        </div>
                      )}
                    </div>
                    {/* Online status indicator */}
                    {isOnline && (
                      <div className="absolute bottom-0 right-0 w-3 h-3 rounded-full bg-green-500 border-2 border-sidebar-card-bg"></div>
                    )}
                  </div>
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
                    <div className="flex items-center gap-1.5 mt-0.5">
                      {isOnline ? (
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
                  {/* Remove button - only show for non-current users on hover, and only if user hasn't left the group */}
                  {!isCurrentUser && !isLeft && (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        setMemberToRemove(user);
                      }}
                      className="opacity-0 group-hover:opacity-100 transition-opacity p-1.5 rounded hover:bg-red-100 dark:hover:bg-red-900/20 text-red-500 flex-shrink-0"
                      data-tooltip-id={`remove-member-tooltip-${userId}`}
                      data-tooltip-content="Remove"
                      data-tooltip-place="right"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  )}
                  {!isCurrentUser && !isLeft && (
                    <Tooltip
                      id={`remove-member-tooltip-${userId}`}
                      className="sidebar-modal-bg sidebar-modal-text"
                      style={{
                        backgroundColor: "var(--sidebar-card-bg)",
                        color: "var(--sidebar-text)",
                        border: "1px solid var(--sidebar-border)",
                        borderRadius: "6px",
                        padding: "4px 8px",
                        fontSize: "12px",
                        zIndex: 9999,
                      }}
                    />
                  )}
                </div>
              );
            })}
          </div>
        ) : null}
      </div>

      {/* Action buttons - Fixed at bottom (only show if user hasn't left) */}
      {!isLeft && (
        <div className="flex-shrink-0">
          <div className="my-1 border-t sidebar-border" />
          <button
            onClick={() => setShowAddPeopleModal(true)}
            className="w-full flex items-center gap-3 px-4 py-2.5 sidebar-text hover:bg-sidebar-hover transition text-left"
          >
            <UserPlus className="h-4 w-4 sidebar-secondary-text" />
            Add people
          </button>
          <div className="my-1 border-t sidebar-border" />
          <button
            onClick={() => setShowLeaveConfirm(true)}
            className="w-full flex items-center gap-3 px-4 py-2.5 text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 transition text-left"
          >
            <LogOut className="h-4 w-4" />
            Leave
          </button>
        </div>
      )}

      {/* Add People Modal */}
      <AddPeopleModal
        open={showAddPeopleModal}
        onClose={() => setShowAddPeopleModal(false)}
        chatHeadId={chatHeadId}
        currentUserId={currentUserId}
        existingUserIds={existingUserIds}
        onSuccess={handleAddPeopleSuccess}
      />

      {/* Remove Member Confirmation Modal */}
      {memberToRemove && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50">
          {/* Overlay */}
          <div
            className="fixed inset-0 bg-black/50"
            onClick={() => setMemberToRemove(null)}
          />

          {/* Modal */}
          <div className="relative sidebar-modal-bg sidebar-modal-text rounded-lg shadow-xl max-w-md w-full mx-4 border sidebar-border">
            {/* Body */}
            <div className="p-6">
              <h3 className="text-lg sidebar-text mb-2">
                Remove{" "}
                <span className="font-bold">
                  {getUserDisplayName(memberToRemove)}
                </span>{" "}
                from the conversation?
              </h3>
              <p className="text-sm sidebar-secondary-text">
                They will still have access to the chat history.
              </p>
            </div>

            {/* Footer */}
            <div className="flex gap-3 justify-end px-6 py-4 border-t sidebar-border">
              <button
                onClick={() => setMemberToRemove(null)}
                disabled={removingMember}
                className="px-4 py-2 rounded-md bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-600 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Cancel
              </button>
              <button
                onClick={handleRemoveMember}
                disabled={removingMember}
                className="px-4 py-2 rounded-md bg-red-600 text-white hover:bg-red-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
              >
                {removingMember ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Removing...</span>
                  </>
                ) : (
                  "Remove"
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Leave Group Confirmation Modal */}
      {showLeaveConfirm && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50">
          {/* Overlay */}
          <div
            className="fixed inset-0 bg-black/50"
            onClick={() => setShowLeaveConfirm(false)}
          />

          {/* Modal */}
          <div className="relative sidebar-modal-bg sidebar-modal-text rounded-lg shadow-xl max-w-md w-full mx-4 border sidebar-border">
            {/* Body */}
            <div className="p-6">
              <h3 className="text-lg sidebar-text mb-2">
                Leave{" "}
                <span className="font-bold">
                  {groupDetails?.groupName || "this group"}
                </span>{" "}
                group?
              </h3>
              <p className="text-sm sidebar-secondary-text">
                You will no longer receive messages from this group. This action
                cannot be undone.
              </p>
            </div>

            {/* Footer */}
            <div className="flex gap-3 justify-end px-6 py-4 border-t sidebar-border">
              <button
                onClick={() => setShowLeaveConfirm(false)}
                disabled={isLeaving}
                className="px-4 py-2 rounded-md bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-600 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Cancel
              </button>
              <button
                onClick={handleConfirmLeave}
                disabled={isLeaving}
                className="px-4 py-2 rounded-md bg-red-600 text-white hover:bg-red-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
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
