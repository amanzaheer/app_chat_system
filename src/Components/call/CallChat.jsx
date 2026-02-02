import React, { useState, useRef, useEffect } from "react";
import { MessageSquare, Send, Smile, X } from "lucide-react";
import EmojiPicker from "emoji-picker-react";
import { useChatContext } from "../../contexts/ChatContext";
import { useChat } from "../../store/hooks/useChat";
import { useDispatch, useSelector } from "react-redux";
import { addMessage } from "../../store/slices/chatSlice";
import { toast } from "react-toastify";
import ImageWithLoader from "../chat/ImageWithLoader";

export default function CallChat({ chatHeadId, isOpen, onClose, darkMode }) {
  const [input, setInput] = useState("");
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [messages, setMessages] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isTyping, setIsTyping] = useState(false);
  const [typingTimeout, setTypingTimeout] = useState(null);

  const messagesEndRef = useRef(null);
  const emojiRef = useRef(null);
  const textareaRef = useRef(null);

  const { sendMessage, sendTypingIndicator, getTypingUser } = useChatContext();
  const { loadMessages, getMessagesForChat, sendFileMessage } = useChat();
  const dispatch = useDispatch();
  const chatMessages = useSelector(
    (state) => state.chat.messages[chatHeadId] || []
  );

  // Load messages when chat opens
  useEffect(() => {
    if (isOpen && chatHeadId) {
      loadChatMessages();
    }
  }, [isOpen, chatHeadId]);

  // Update local messages when Redux store changes
  useEffect(() => {
    setMessages(chatMessages);
  }, [chatMessages]);

  // Auto-scroll to bottom when new messages arrive
  useEffect(() => {
    if (messagesEndRef.current) {
      messagesEndRef.current.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages]);

  const loadChatMessages = async () => {
    if (!chatHeadId) return;

    setIsLoading(true);
    try {
      await loadMessages(chatHeadId);
      // Messages will be updated via Redux store
    } catch (error) {
      toast.error("Failed to load messages");
    } finally {
      setIsLoading(false);
    }
  };

  const handleSend = async () => {
    const text = input.trim();
    if (!text || !chatHeadId) return;

    try {
      await sendMessage(chatHeadId, text, 1);
      setInput("");

      // Clear typing indicator
      if (typingTimeout) {
        clearTimeout(typingTimeout);
        setIsTyping(false);
      }
    } catch (error) {
      toast.error("Failed to send message");
    }
  };

  const handleInputChange = (value) => {
    setInput(value);
    setIsTyping(true);

    // Clear existing timeout
    if (typingTimeout) {
      clearTimeout(typingTimeout);
    }

    // Send typing indicator
    if (chatHeadId && value.trim()) {
      sendTypingIndicator(chatHeadId, value);
    }

    // Set timeout to mark as not typing
    const newTimeout = setTimeout(() => {
      setIsTyping(false);
    }, 1000);
    setTypingTimeout(newTimeout);
  };

  const handleEmojiClick = ({ emoji }) => {
    const txt = textareaRef.current;
    const start = txt.selectionStart;
    const end = txt.selectionEnd;
    const before = input.slice(0, start);
    const after = input.slice(end);
    setInput(before + emoji + after);

    setTimeout(() => {
      txt.focus();
      txt.setSelectionRange(start + emoji.length, start + emoji.length);
    }, 0);
  };

  const handleKeyDown = (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const typingUser = getTypingUser(chatHeadId)?.[0] || null;

  // Format file size for display
  const formatFileSize = (bytes) => {
    if (bytes === 0) return "0 Bytes";
    const k = 1024;
    const sizes = ["Bytes", "KB", "MB", "GB"];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + " " + sizes[i];
  };

  if (!isOpen) return null;

  return (
    <div className="fixed bottom-4 right-4 w-80 h-96 bg-white dark:bg-gray-800 rounded-lg shadow-xl border border-gray-200 dark:border-gray-700 z-50 flex flex-col">
      {/* Header */}
      <div className="flex items-center justify-between p-3 border-b border-gray-200 dark:border-gray-700">
        <div className="flex items-center gap-2">
          <MessageSquare className="h-4 w-4 text-blue-500" />
          <span className="text-sm font-semibold text-gray-900 dark:text-white">
            Chat
          </span>
        </div>
        <button
          onClick={onClose}
          className="p-1 hover:bg-gray-100 dark:hover:bg-gray-700 rounded"
        >
          <X className="h-4 w-4 text-gray-500" />
        </button>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-3 space-y-2">
        {isLoading ? (
          <div className="flex items-center justify-center h-full">
            <div className="text-sm text-gray-500">Loading messages...</div>
          </div>
        ) : messages.length === 0 ? (
          <div className="flex items-center justify-center h-full">
            <div className="text-sm text-gray-500">No messages yet</div>
          </div>
        ) : (
          messages.map((message, index) => {
            const isSelf =
              message.senderId ===
              JSON.parse(localStorage.getItem("user") || "{}")._id;
            const isImage =
              message.type === "image" ||
              (message.messageType === 2 &&
                (message.fileCategory === "image" ||
                  message.fileType?.startsWith("image/")) &&
                (message.imageUrl || message.fileUrl));

            return (
              <div
                key={message._id || message.id || index}
                className={`flex ${isSelf ? "justify-end" : "justify-start"}`}
              >
                <div
                  className={`max-w-[80%] ${
                    isImage ? "p-0 bg-transparent" : "px-3 py-2 rounded-lg"
                  } text-sm ${
                    !isImage &&
                    (isSelf
                      ? "bg-blue-500 text-white"
                      : "bg-gray-100 dark:bg-gray-700 text-gray-900 dark:text-white")
                  }`}
                >
                  {/* Message Content */}
                  {isImage ? (
                    <ImageWithLoader
                      src={message.imageUrl || message.fileUrl}
                      alt="Sent"
                      className="rounded-lg"
                      maxWidth="180px"
                      maxHeight="200px"
                    />
                  ) : message.messageType === 2 && message.fileUrl ? (
                    // File message (non-image)
                    <div className="flex items-center gap-3 p-3 bg-gray-50 dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700 max-w-[240px]">
                      <span className="text-2xl">
                        {message.fileIcon || "📎"}
                      </span>
                      <div className="flex-1 min-w-0">
                        <div className="text-sm font-medium text-gray-900 dark:text-gray-100 truncate">
                          {message.fileName || "File"}
                        </div>
                        <div className="text-xs text-gray-500 dark:text-gray-400">
                          {message.fileSize
                            ? formatFileSize(message.fileSize)
                            : "Unknown size"}
                        </div>
                      </div>
                      <a
                        href={message.fileUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-blue-500 hover:text-blue-700 text-sm font-medium"
                      >
                        Download
                      </a>
                    </div>
                  ) : (
                    <div className="break-words">
                      {message.text || message.message}
                    </div>
                  )}

                  {/* Timestamp */}
                  <div
                    className={`text-xs mt-1 ${
                      isSelf ? "text-blue-100" : "text-gray-500"
                    }`}
                  >
                    {new Date(
                      message.createdAt || message.time
                    ).toLocaleTimeString([], {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </div>
                </div>
              </div>
            );
          })
        )}

        {/* Typing indicator */}
        {typingUser && (
          <div className="flex justify-start">
            <div className="bg-gray-100 dark:bg-gray-700 px-3 py-2 rounded-lg text-sm text-gray-500">
              {typingUser} is typing...
            </div>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* Input */}
      <div className="p-3 border-t border-gray-200 dark:border-gray-700">
        <div className="flex items-end gap-2">
          <div className="flex-1 relative">
            <textarea
              ref={textareaRef}
              value={input}
              onChange={(e) => handleInputChange(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Type a message..."
              className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg resize-none focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white dark:bg-gray-700 text-gray-900 dark:text-white placeholder-gray-500 dark:placeholder-gray-400"
              rows={1}
              style={{ minHeight: "40px", maxHeight: "100px" }}
            />

            {/* Emoji picker */}
            {showEmojiPicker && (
              <div
                ref={emojiRef}
                className="absolute bottom-full right-0 mb-2 z-10"
              >
                <EmojiPicker
                  onEmojiClick={handleEmojiClick}
                  theme={darkMode ? "dark" : "light"}
                  width={280}
                  height={300}
                />
              </div>
            )}
          </div>

          <button
            onClick={() => setShowEmojiPicker(!showEmojiPicker)}
            className="p-2 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg"
            title="Add emoji"
          >
            <Smile className="h-4 w-4 text-gray-500" />
          </button>

          <button
            onClick={handleSend}
            disabled={!input.trim()}
            className="p-2 bg-blue-500 hover:bg-blue-600 disabled:bg-gray-300 disabled:cursor-not-allowed rounded-lg transition-colors"
            title="Send message"
          >
            <Send className="h-4 w-4 text-white" />
          </button>
        </div>
      </div>
    </div>
  );
}
