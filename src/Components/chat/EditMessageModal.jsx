import React, { useEffect, useRef, useState, useMemo } from "react";
import { X, Send } from "lucide-react";
import MentionInput from "./MentionInput";
import { toast } from "react-toastify";

export default function EditMessageModal({
  open,
  onClose,
  message,
  onEdit,
  users = [],
  isGroupChat = false,
  currentUserId = null,
  darkMode = false,
}) {
  const [editText, setEditText] = useState("");
  const [editMentions, setEditMentions] = useState([]);
  const containerRef = useRef(null);
  const textareaRef = useRef(null);

  // Initialize with message content when modal opens
  useEffect(() => {
    if (open && message) {
      const messageText = message.text || message.message || "";
      setEditText(messageText);
      // Initialize mentions from message tags if available
      if (message.tags && Array.isArray(message.tags)) {
        setEditMentions(message.tags);
      } else {
        setEditMentions([]);
      }
      // Focus textarea after a short delay
      setTimeout(() => {
        textareaRef.current?.focus();
        // Move cursor to end
        if (textareaRef.current) {
          const len = messageText.length;
          textareaRef.current.setSelectionRange(len, len);
        }
      }, 100);
    } else if (!open) {
      // Reset when closing
      setEditText("");
      setEditMentions([]);
    }
  }, [open, message]);

  const handleSave = () => {
    const trimmedText = editText.trim();
    if (!trimmedText) {
      toast.error("Message cannot be empty");
      return;
    }

    if (!message) {
      toast.error("No message to edit");
      return;
    }

    // Use mentions extracted by MentionInput component (already in editMentions state)
    // The MentionInput component handles mention extraction automatically via its onChange callback
    onEdit(trimmedText, editMentions || []);
  };

  const handleKeyDown = (e) => {
    // Allow Ctrl+Enter or Cmd+Enter to save
    if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
      e.preventDefault();
      handleSave();
    }
    // Escape to close
    if (e.key === "Escape") {
      e.preventDefault();
      onClose();
    }
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      <div className="absolute inset-0 bg-black/40" onClick={onClose} />
      <div className="relative z-10 w-full max-w-2xl sidebar-bg sidebar-border border rounded-xl shadow-2xl">
        <div className="px-6 py-4 border-b sidebar-border flex items-center justify-between">
          <div>
            <h2 className="text-lg font-semibold sidebar-text">Edit message</h2>
            <p className="text-sm sidebar-secondary-text mt-1">
              Make changes to your message
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-full hover:bg-sidebar-hover transition-colors"
            aria-label="Close"
          >
            <X className="h-5 w-5 sidebar-secondary-text" />
          </button>
        </div>

        <div className="px-6 py-4 space-y-4">
          <div>
            <label className="block text-sm font-medium sidebar-secondary-text mb-2">
              Message
            </label>
            <div className="relative">
              <MentionInput
                ref={textareaRef}
                value={editText}
                onChange={(value, newMentions) => {
                  setEditText(value);
                  setEditMentions(newMentions || []);
                }}
                onKeyDown={handleKeyDown}
                textareaRef={textareaRef}
                users={users}
                isGroupChat={isGroupChat}
                currentUserId={currentUserId}
                darkMode={darkMode}
                containerRef={containerRef}
                placeholder="Edit your message..."
                className="w-full resize-none rounded-xl px-4 py-3 focus:outline-none focus:ring-2 focus:ring-blue-500 scrollbar-hide sidebar-input sidebar-border border"
                style={{ minHeight: 100 }}
                rows={4}
              />
            </div>
            <p className="text-xs sidebar-secondary-text mt-2">
              Press Ctrl+Enter to save, Esc to cancel
            </p>
          </div>
        </div>

        <div className="px-6 py-4 border-t sidebar-border flex justify-end gap-3">
          <button
            className="px-4 py-2 rounded sidebar-border border sidebar-text hover:bg-sidebar-hover transition-colors"
            onClick={onClose}
          >
            Cancel
          </button>
          <button
            className="px-4 py-2 rounded bg-blue-600 text-white hover:bg-blue-700 transition-colors flex items-center gap-2"
            onClick={handleSave}
            disabled={!editText.trim()}
          >
            <Send className="h-4 w-4" />
            Save changes
          </button>
        </div>
      </div>
    </div>
  );
}

