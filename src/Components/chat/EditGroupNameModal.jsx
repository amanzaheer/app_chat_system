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

  useEffect(() => {
    if (open) {
      setGroupName(currentGroupName || "");

      setTimeout(() => {
        inputRef.current?.focus();
        inputRef.current?.select();
      }, 100);
    }
  }, [open, currentGroupName]);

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
    if (!trimmedName) {
      toast.error("Group name cannot be empty");
      return;
    }
    if (trimmedName === currentGroupName) {
      onClose();
      return;
    }

    try {
      setIsLoading(true);
      const user = JSON.parse(localStorage.getItem("user") || "{}");
      const currentUserId = user._id || user.id;

      if (!currentUserId) {
        toast.error("User not found. Please log in again.");
        setIsLoading(false);
        return;
      }

      if (!socketService.socket || !socketService.socket.connected) {
        toast.error("Connection error. Please try again.");
        setIsLoading(false);
        return;
      }

      
      const successHandler = (data) => {
        if (data.status) {
          toast.success("Group name updated successfully");

          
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

              window.dispatchEvent(new Event("chat-list-updated"));

              window.dispatchEvent(
                new CustomEvent("refresh-messages", {
                  detail: { chatHeadId },
                })
              );
            }
          } catch (error) {
          }

          onClose();
        }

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

        
        if (socketService.socket) {
          socketService.socket.off("group_chat_updated", successHandler);
          socketService.socket.off("group_update_error", errorHandler);
        }
        setIsLoading(false);
      };

      
      socketService.socket.once("group_chat_updated", successHandler);
      socketService.socket.once("group_update_error", errorHandler);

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

  const modalWidth = 380;
  const getModalLeft = () => {
    if (position?.x === undefined) return "0px";

    const leftOffset = modalWidth * 0.8;
    const modalLeft = position.x - leftOffset;

    const minLeft = 8;
    const viewportWidth =
      typeof window !== "undefined" ? window.innerWidth : 1200;
    const maxLeft = viewportWidth - modalWidth;
    const finalLeft = Math.min(Math.max(modalLeft, minLeft), maxLeft);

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
