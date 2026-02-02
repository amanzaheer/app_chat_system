import React, { useState, useEffect, useRef } from "react";
import { X, Loader2 } from "lucide-react";
import { toast } from "react-toastify";
import socketService from "../../services/socketService";

export default function EditGroupNameModal({
  open,
  onClose,
  currentGroupName,
  chatHeadId,
  position,
}) {
  const [groupName, setGroupName] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const inputRef = useRef(null);
  const modalRef = useRef(null);

  // Initialize group name when modal opens
  useEffect(() => {
    if (open) {
      setGroupName(currentGroupName || "");
      // Focus input after a short delay to ensure modal is rendered
      setTimeout(() => {
        inputRef.current?.focus();
        inputRef.current?.select();
      }, 100);
    }
  }, [open, currentGroupName]);

  // Handle outside click to close
  useEffect(() => {
    if (!open) return;

    const handleClickOutside = (event) => {
      if (modalRef.current && !modalRef.current.contains(event.target)) {
        onClose();
      }
    };

    // Add listener after a short delay to avoid immediate close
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
      if (e.key === "Escape" && !isLoading) {
        onClose();
      }
    };

    document.addEventListener("keydown", handleEscape);
    return () => document.removeEventListener("keydown", handleEscape);
  }, [open, isLoading, onClose]);

  const handleSave = async () => {
    const trimmedName = groupName.trim();

    // Validate group name
    if (!trimmedName) {
      toast.error("Group name cannot be empty");
      return;
    }

    // Don't save if name hasn't changed
    if (trimmedName === currentGroupName) {
      onClose();
      return;
    }

    try {
      setIsLoading(true);

      // Get current user ID from localStorage
      const user = JSON.parse(localStorage.getItem("user") || "{}");
      const currentUserId = user._id || user.id;

      if (!currentUserId) {
        toast.error("User not found. Please log in again.");
        setIsLoading(false);
        return;
      }

      // Get socket service
      if (!socketService.socket || !socketService.socket.connected) {
        toast.error("Connection error. Please try again.");
        setIsLoading(false);
        return;
      }

      // Set up one-time listeners for success and error
      const successHandler = (data) => {
        if (data.status) {
          toast.success("Group name updated successfully");

          // Update localStorage chatList
          try {
            const savedChatList = localStorage.getItem("chatList");
            if (savedChatList) {
              const chatList = JSON.parse(savedChatList);
              const updatedList = chatList.map((chat) => {
                if (
                  chat &&
                  (chat._id === chatHeadId || chat.chatHeadId === chatHeadId)
                ) {
                  return { ...chat, name: trimmedName, groupName: trimmedName };
                }
                return chat;
              });
              localStorage.setItem("chatList", JSON.stringify(updatedList));

              // Trigger chat list update event to refresh UI
              window.dispatchEvent(new Event("chat-list-updated"));

              // Dispatch event to refresh messages to show system message
              window.dispatchEvent(
                new CustomEvent("refresh-messages", {
                  detail: { chatHeadId },
                })
              );
            }
          } catch (error) {
            // Failed to update localStorage, but socket call succeeded
          }

          onClose();
        }

        // Clean up listeners
        if (socketService.socket) {
          socketService.socket.off("group_chat_updated", successHandler);
          socketService.socket.off("group_update_error", errorHandler);
        }
        setIsLoading(false);
      };

      const errorHandler = (errorData) => {
        const errorMessage =
          errorData?.message || "Failed to update group name";
        toast.error(errorMessage);

        // Clean up listeners
        if (socketService.socket) {
          socketService.socket.off("group_chat_updated", successHandler);
          socketService.socket.off("group_update_error", errorHandler);
        }
        setIsLoading(false);
      };

      // Register listeners (using once to auto-cleanup after first event)
      socketService.socket.once("group_chat_updated", successHandler);
      socketService.socket.once("group_update_error", errorHandler);

      // Emit the socket event - only send groupName, not groupPhoto
      socketService.socket.emit("update_group_chat", {
        chatHeadId,
        groupName: trimmedName,
        userId: currentUserId,
      });
    } catch (error) {
      const errorMessage =
        error?.response?.data?.message ||
        error?.message ||
        "Failed to update group name";
      toast.error(errorMessage);
      setIsLoading(false);
    }
  };

  const handleCancel = () => {
    if (!isLoading) {
      setGroupName(currentGroupName || "");
      onClose();
    }
  };

  if (!open) return null;

  // Calculate modal position (below the pencil icon, Teams-style)
  // Position modal absolutely relative to the header container
  // Modal should be positioned so ~80% is to the left of icon, ~20% to the right
  const modalWidth = 380; // w-[380px]
  const getModalLeft = () => {
    if (position?.x === undefined) return "0px";
    // Position so that 80% of modal is to the left of icon center, 20% to the right
    // This means: right edge of modal should be at iconX + (20% of modal width)
    // So: left edge = iconX + (20% of modal) - modalWidth
    // Which simplifies to: left edge = iconX - (80% of modal)
    const leftOffset = modalWidth * 0.8; // 80% of modal width
    const modalLeft = position.x - leftOffset;

    // Ensure modal doesn't go off-screen (with some padding)
    const minLeft = 8;
    // Get viewport width to ensure modal doesn't overflow
    const viewportWidth =
      typeof window !== "undefined" ? window.innerWidth : 1200;
    const maxLeft = viewportWidth - modalWidth - 8;

    // If modal would go off left edge, align to minimum
    // If modal would go off right edge, adjust to fit
    let finalLeft = Math.max(minLeft, Math.min(modalLeft, maxLeft));

    return `${finalLeft}px`;
  };

  const modalStyle = {
    position: "absolute",
    left: getModalLeft(),
    top: position?.y !== undefined ? `${position.y}px` : "100%",
    zIndex: 50,
  };

  return (
    <div
      ref={modalRef}
      className="absolute w-[380px] rounded-lg p-5 sidebar-bg sidebar-text border sidebar-border shadow-xl"
      style={modalStyle}
    >
      {/* Header */}
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-lg font-semibold sidebar-text">Group name</h3>
        <button
          onClick={handleCancel}
          disabled={isLoading}
          className="p-1 rounded sidebar-hover sidebar-secondary-text disabled:opacity-50 disabled:cursor-not-allowed"
          aria-label="Close"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Input field */}
      <div className="mb-5">
        <input
          ref={inputRef}
          type="text"
          value={groupName}
          onChange={(e) => setGroupName(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !isLoading) {
              handleSave();
            } else if (e.key === "Escape" && !isLoading) {
              handleCancel();
            }
          }}
          placeholder="Type a group name"
          disabled={isLoading}
          className="w-full px-4 py-2.5 rounded-lg border sidebar-border sidebar-card-bg sidebar-text focus:outline-none focus:ring-2 focus:ring-primary/50 disabled:opacity-50 disabled:cursor-not-allowed placeholder:sidebar-secondary-text"
          maxLength={100}
        />
      </div>

      {/* Action buttons */}
      <div className="flex justify-end gap-2">
        <button
          onClick={handleCancel}
          disabled={isLoading}
          className="px-4 py-2 rounded sidebar-hover sidebar-text disabled:opacity-50 disabled:cursor-not-allowed font-medium"
        >
          Cancel
        </button>
        <button
          onClick={handleSave}
          disabled={isLoading || !groupName.trim()}
          className="px-4 py-2 rounded bg-primary text-primary-foreground hover:bg-primary/90 disabled:opacity-70 disabled:cursor-not-allowed font-medium flex items-center gap-2 transition-colors"
        >
          {isLoading && <Loader2 className="h-4 w-4 animate-spin" />}
          Save
        </button>
      </div>
    </div>
  );
}
