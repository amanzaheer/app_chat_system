import React from "react";
import { X } from "lucide-react";
import ImageWithLoader from "./ImageWithLoader";

export default function ReplyPreview({ replyToMessage, setReplyToMessage }) {
  if (!replyToMessage) return null;

  // Get the sender name from the message
  const senderName =
    replyToMessage.senderName || replyToMessage.sender || "Unknown User";
  const messageText =
    replyToMessage.text || replyToMessage.message || "Message";

  // Check if this is an image message
  const isImageMessage =
    replyToMessage.type === "image" ||
    (replyToMessage.messageType === 2 &&
      (replyToMessage.fileCategory === "image" ||
        replyToMessage.fileType?.startsWith("image/")) &&
      (replyToMessage.imageUrl || replyToMessage.fileUrl));

  return (
    <div className="px-6 py-2 border-t sidebar-border sidebar-bg">
      <div className="flex items-center justify-between bg-sidebar-input rounded-lg px-3 py-2">
        <div className="flex-1 min-w-0">
          <div className="text-xs sidebar-secondary-text">
            Replying to {senderName}
          </div>
          {isImageMessage ? (
            // Show larger image preview for image messages
            <div className="flex items-center gap-3 mt-1">
              <ImageWithLoader
                src={replyToMessage.imageUrl || replyToMessage.fileUrl}
                alt="Reply preview"
                className="w-12 h-12 rounded object-cover flex-shrink-0"
                maxWidth="48px"
                maxHeight="48px"
              />
              <span className="text-sm sidebar-text">Image</span>
            </div>
          ) : (
            // Show text with proper wrapping for long URLs/text
            <div className="text-sm sidebar-text break-all overflow-hidden">
              {messageText}
            </div>
          )}
        </div>
        <button
          onClick={() => setReplyToMessage(null)}
          className="p-1 rounded sidebar-hover flex-shrink-0 ml-2"
        >
          <X className="h-4 w-4 sidebar-secondary-text" />
        </button>
      </div>
    </div>
  );
}
