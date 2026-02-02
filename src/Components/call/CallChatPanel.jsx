import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { X, Send, Paperclip, Smile, RotateCcw } from "lucide-react";
import EmojiPicker from "emoji-picker-react";
import { toast } from "react-toastify";
import { useSelector } from "react-redux";
import { useChatContext } from "../../contexts/ChatContext";
import { useChat } from "../../store/hooks/useChat";
import fileService from "../../services/fileService";

/* =========================================================
   HELPERS
   ========================================================= */
const normalizeFile = (file) => {
  if (file?.name && file.name.includes(".")) return file;
  const ext = file.type?.split("/")[1] || "png";
  return new File([file], `pasted-${Date.now()}.${ext}`, { type: file.type });
};

// const isSystemMessage = (m) =>
//   m.messageType === "system" ||
//   [
//     "Video call started",
//     "Call ended",
//     "Missed video call",
//     "joined the call",
//   ].some((t) => (m.text || m.message)?.includes(t));


// const isSystemMessage = (m) =>
//   m.messageType === "system" ||
//   [
//     "Video call started",
//     "Audio call started",
//     "Call ended",
//     "Missed video call",
//     "Missed audio call",
//     "joined the call",
//   ].includes(m.text || m.message);


  const isUserChatMessage = (m) => {
  // Explicit backend system message
  if (m.messageType === "system") return false;

  // File / image messages are real chat
  if (m.fileUrl || m.imageUrl || m.file || m.category) return true;

  // Must have sender
  if (!m.senderId && !m.sender?._id) return false;

  // Plain text typed by user
  if (typeof m.message === "string" && m.message.trim()) {
    const text = m.message.toLowerCase();

    // ❌ reject call / status / join / leave
    if (
      text.includes("call") ||
      text.includes("joined") ||
      text.includes("left") ||
      text.includes("missed")
    ) {
      return false;
    }

    return true;
  }

  return false;
};

const isSystemMessage = (m) => !isUserChatMessage(m);


/* =========================================================
   COMPONENT
   ========================================================= */
export default function CallChatPanel({
  open,
  onClose,
  chatHeadId,
  topOffset = 72,
}) {
  const [input, setInput] = useState("");
  const [showEmoji, setShowEmoji] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [stagedFiles, setStagedFiles] = useState([]);
  const [uploading, setUploading] = useState([]);

  const composerRef = useRef(null);
  const bottomRef = useRef(null);
  const fileInputRef = useRef(null);
  const messagesContainerRef = useRef(null);
  const scrollPositionRef = useRef(0);
const shouldForceScrollRef = useRef(false);
const [activeViewers, setActiveViewers] = useState(new Set());

  const currentUserId = useMemo(() => {
    try {
      return JSON.parse(localStorage.getItem("user") || "{}")._id;
    } catch {
      return null;
    }
  }, []);

  const { sendMessage, sendTypingIndicator, getTypingUser } = useChatContext();
  const { loadMessages, sendFileMessage } = useChat();
  const messages = useSelector((s) => s.chat.messages[chatHeadId]) || [];
  const typingUser = getTypingUser?.(chatHeadId)?.[0];


 


  useEffect(() => {
    if (open && chatHeadId) loadMessages(chatHeadId);
  }, [open, chatHeadId, loadMessages]);

  // Restore scroll position when panel opens
  useEffect(() => {
    if (open && messagesContainerRef.current) {
      setTimeout(() => {
        // Always scroll to bottom when opening chat
        messagesContainerRef.current.scrollTop =
          messagesContainerRef.current.scrollHeight;
      }, 100);
    }
  }, [open]);

  // Save scroll position when closing
  useEffect(() => {
    return () => {
      if (messagesContainerRef.current) {
        scrollPositionRef.current = messagesContainerRef.current.scrollTop;
      }
    };
  }, [open]);

  // Auto-scroll to bottom when new messages arrive (only if user is at bottom)
 

  useEffect(() => {
  const container = messagesContainerRef.current;
  if (!container) return;

  const isAtBottom =
    container.scrollHeight - container.scrollTop - container.clientHeight < 120;

  if (isAtBottom || shouldForceScrollRef.current) {
    requestAnimationFrame(() => {
      container.scrollTop = container.scrollHeight;
      shouldForceScrollRef.current = false; // reset
    });
  }
}, [messages.length]);


  /* ---------------- STAGE FILES ---------------- */
  const stageFiles = (files) => {
    const normalizedFiles = files.map(normalizeFile).filter(Boolean);
    const validFiles = [];

    for (const file of normalizedFiles) {
      const { isValid, errors } = fileService.validateFile(file);
      if (!isValid) {
        toast.error(`${file.name}: ${errors.join(", ")}`);
      } else {
        const category = fileService.getFileTypeCategory(file.type);
        let preview = null;
        if (category === "image" || category === "video")
          preview = URL.createObjectURL(file);
        validFiles.push({
          _id: `stage-${Date.now()}-${Math.random()}`,
          file,
          category,
          preview,
        });
      }
    }

    if (validFiles.length) setStagedFiles((prev) => [...prev, ...validFiles]);
  };

  /* ---------------- DRAG & DROP ---------------- */
  const onDrop = useCallback(
    (e) => {
      e.preventDefault();
      setIsDragging(false);
      const files = Array.from(e.dataTransfer.files || []);
      if (files.length) stageFiles(files);
    },
    [chatHeadId],
  );

  /* ---------------- SEND FILES ---------------- */
  const sendStagedFiles = async () => {
    if (!stagedFiles.length) return;

    setStagedFiles([]);

    for (const fileObj of stagedFiles) {
      try {
        // Call sendFileMessage hook which handles the entire upload process
        // It will update Redux state with progress and optimistic message
        await sendFileMessage(
          chatHeadId,
          fileObj.file,
          2, // messageType
        );
      } catch (error) {
        console.error("File upload error:", error);
        toast.error(error.message || error.payload || "Upload failed");
      }
    }
  };

  /* ---------------- SEND TEXT ---------------- */


  const handleSend = async () => {
    if (input.trim()) {
      shouldForceScrollRef.current = true; // 👈 force scroll
      await sendMessage(chatHeadId, input.trim(), 1);
    }

    if (stagedFiles.length) {
      shouldForceScrollRef.current = true; // 👈 force scroll
      await sendStagedFiles();
    }

    setInput("");
    if (composerRef.current) composerRef.current.innerHTML = "";
  };


  const retryUpload = async (failedItem) => {

    try {
      setUploading((prev) =>
        prev.map((m) =>
          m._id === failedItem._id
            ? { ...m, status: "uploading", progress: 0 }
            : m,
        ),
      );

      // Call sendFileMessage hook which handles the entire upload process
      await sendFileMessage(
        chatHeadId,
        failedItem.file,
        2, // messageType
      );

      setUploading((prev) => prev.filter((m) => m._id !== failedItem._id));
    } catch (error) {
      console.error("Retry failed:", error);
      toast.error(error.message || error.payload || "Retry failed");
      setUploading((prev) =>
        prev.map((m) =>
          m._id === failedItem._id ? { ...m, status: "failed" } : m,
        ),
      );
    }
  };

  /* ---------------- REMOVE STAGED FILE ---------------- */
  const removeStagedFile = (id) => {
    setStagedFiles((prev) => prev.filter((f) => f._id !== id));
  };

  useEffect(() => {
    return () => {
      uploading.forEach((m) => {
        if (m.preview) URL.revokeObjectURL(m.preview);
      });
    };
  }, []);

  const getSenderFullName = (m) => {
    // 1️⃣ Best case: backend already sent it
    if (m.senderName && m.senderName !== "U") {
      return m.senderName;
    }

    // 2️⃣ If message is mine
    if (m.senderId === currentUserId) {
      return currentUser?.name || "You";
    }

    // 3️⃣ Resolve from readBy list
    const user = m.readBy?.find((u) => u.userInfo?.userId === m.senderId);

    if (user?.userInfo) {
      return `${user.userInfo.firstName} ${user.userInfo.lastName}`;
    }

    // 4️⃣ Final fallback
    return "Unknown";
  };


   useEffect(() => {
  if (!open || !chatHeadId) return;

  const user = JSON.parse(localStorage.getItem("user") || "{}");
  if (!user?._id) return;

  setActiveViewers((prev) => new Set(prev).add(user._id));

  return () => {
    setActiveViewers((prev) => {
      const next = new Set(prev);
      next.delete(user._id);
      return next;
    });
  };
}, [open, chatHeadId]);





//   const getReadByUsers = (message, currentUserId) => {
//   if (!Array.isArray(message.readBy)) return [];

//   return message.readBy
//     .map((r) => r.userInfo)
//     .filter(Boolean)
//     .filter((u) => u.userId !== currentUserId);
// };

const getReadByUsers = (message, currentUserId, activeViewers) => {
  const backendReaders = new Map();

  if (Array.isArray(message.readBy)) {
    message.readBy.forEach((r) => {
      const u = r.userInfo || r;
      if (u?.userId || u?._id) {
        backendReaders.set(String(u.userId || u._id), u);
      }
    });
  }

  // Merge active viewers (frontend read)
  activeViewers.forEach((uid) => {
    if (!backendReaders.has(String(uid))) {
      backendReaders.set(String(uid), {
        userId: uid,
        firstName: "Member",
        lastName: "",
      });
    }
  });

  // Remove sender
  backendReaders.delete(String(currentUserId));

  return Array.from(backendReaders.values());
};



  if (!open) return null;

  /* =========================================================
     UI
     ========================================================= */
  return (
    <div
      className="absolute right-0 w-[420px] bg-[#1b1b1f] flex flex-col z-50 shadow-2xl text-white"
      style={{ top: topOffset, height: `calc(100% - ${topOffset}px)` }}
      onDragOver={(e) => {
        e.preventDefault();
        e.stopPropagation();
        setIsDragging(true);
      }}
      onDragLeave={(e) => {
        e.preventDefault();
        if (e.target === e.currentTarget) {
          setIsDragging(false);
        }
      }}
      onDrop={(e) => {
        e.preventDefault();
        e.stopPropagation();
        setIsDragging(false);
        const files = Array.from(e.dataTransfer.files || []);
        if (files.length) stageFiles(files);
      }}
    >
      {/* HEADER */}
      <div className="h-14 px-4 flex items-center justify-between border-b border-white/10">
        <span className="font-semibold text-sm">Meeting chat</span>
        <X onClick={onClose} className="w-4 h-4 cursor-pointer text-gray-400" />
      </div>

      {
        console.log("messages",messages)
        
      }

      {/* MESSAGES */}
      <div
        ref={messagesContainerRef}
        className="flex-1 overflow-y-auto px-4 py-3 space-y-4 relative"
      >
        {messages.map((m, i) => {
          const senderId = m.senderId || m.sender?._id;
          const isMe = senderId === currentUserId;

          // if (isSystemMessage(m)) {
          //   return (
          //     <div
          //       key={m._id || i}
          //       className="text-center text-xs text-gray-400"
          //     >
          //       {m.text || m.message}
          //     </div>
          //   );
          // }

          if (isSystemMessage(m)) {
  let text = m.text || m.message;

  // Optional: customize messages
  if (text === "Audio call started") text = "📞 Audio call started";
  else if (text === "Missed audio call") text = "❌ Missed audio call";
  else if (text === "Call ended") text = "🔚 Call ended";

  return (
    <div
      key={m._id || i}
      className="flex justify-center my-2"
    >
      <span className="bg-gray-700 text-gray-200 px-3 py-1 rounded-full text-xs">
        {text}
      </span>
    </div>
  );
}


          // const isImage =
          //   m.file || m.imageUrl || m.fileType?.startsWith("image/");
          const isImage =
            m.category === "image" ||
            m.fileType?.startsWith("image/") ||
            !!m.imageUrl ||
            !!m.fileUrl ||
            m.file?.type?.startsWith("image/");

          const senderName = getSenderFullName(m);
          // const readByUsers = getReadByUsers(m, currentUserId);
          const readByUsers = getReadByUsers(
  m,
  currentUserId,
  activeViewers,
);

const isMyMessage = senderId === currentUserId;

          return (
            <div
              key={m._id || i}
              className={`flex gap-3 ${isMe ? "justify-end" : "justify-start"}`}
            >
              {!isMe && (
                <div className="w-8 h-8 rounded-full bg-gray-600 flex items-center justify-center text-xs">
                  {senderName.charAt(0).toUpperCase()}
                </div>
              )}

              
<div className="max-w-[70%] group">
  {/* Sender name */}
  <div className="text-xs text-gray-400 mb-1">
    {isMe ? "You" : getSenderFullName(m)}
  </div>

  {/* MESSAGE BUBBLE */}
  <div
    className={`rounded-lg p-3 text-sm relative ${
      isMe ? "bg-blue-600" : "bg-[#2a2a2e]"
    }`}
  >
    {isImage ? (
      <img
        src={m.preview || m.fileUrl || m.imageUrl}
        alt={m.fileName || "image"}
        className="max-w-[220px] rounded"
      />
    ) : (
      <span>{m.fileName || m.message}</span>
    )}
  </div>

  {/* ✅ SEEN BY — HOVER ONLY */}
  {isMe && readByUsers.length > 0 && (
    <div
      className="
        mt-1 text-[11px] text-gray-400 text-right
        opacity-0 group-hover:opacity-100
        transition-opacity duration-200
      "
      title={readByUsers
        .map((u) => `${u.firstName} ${u.lastName}`)
        .join(", ")}
    >
      Seen by {readByUsers.length} member
      {readByUsers.length > 1 ? "s" : ""}
    </div>
  )}
</div>

              {isMe && (
                <div className="w-8 h-8 rounded-full bg-blue-600 flex items-center justify-center text-xs">
                  You
                </div>
              )}
            </div>
          );
        })}

        {typingUser && (
          <div className="text-xs text-gray-400">{typingUser} is typing…</div>
        )}
        <div ref={bottomRef} />

        {isDragging && (
          <div className="absolute inset-0 bg-blue-500/20 border-2 border-dashed border-blue-400 flex flex-col items-center justify-center text-sm pointer-events-none rounded-lg">
            <div className="text-blue-300 font-semibold">Drop files here</div>
            <div className="text-xs text-blue-200 mt-1">
              Images, videos, and documents
            </div>
          </div>
        )}
      </div>

      {/* COMPOSER */}
      <div className="border-t border-white/10 p-3 bg-[#1b1b1f]">
        {/* Staged files preview */}
        {stagedFiles.length > 0 && (
          <div className="mb-3 pb-3 border-b border-white/10">
            <div className="text-xs text-gray-400 mb-2">
              {stagedFiles.length} file(s) ready to upload
            </div>
            <div className="grid grid-cols-4 gap-2">
              {stagedFiles.map((f) => (
                <div
                  key={f._id}
                  className="relative group rounded-lg overflow-hidden bg-[#2a2a2e] border border-white/10 hover:border-blue-500 transition"
                >
                  {f.preview ? (
                    <img
                      src={f.preview}
                      alt={f.file.name}
                      className="w-full h-16 object-cover"
                    />
                  ) : (
                    <div className="w-full h-16 flex items-center justify-center text-xs text-gray-400">
                      {f.file.name.split(".").pop()?.toUpperCase()}
                    </div>
                  )}
                  <button
                    onClick={() => removeStagedFile(f._id)}
                    className="absolute inset-0 bg-black/50 flex items-center justify-center opacity-0 group-hover:opacity-100 transition"
                  >
                    <X size={16} className="text-white" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="flex items-end gap-2">
          {/* ContentEditable Composer */}
          <div
            ref={composerRef}
            contentEditable
            suppressContentEditableWarning
            className="flex-1 min-h-[40px] max-h-32 overflow-y-auto resize-none bg-[#2a2a2e] rounded-lg px-3 py-2 text-sm text-white placeholder-gray-500 empty:before:content-['Type_a_message'] empty:before:text-gray-500"
            onInput={(e) => {
              const text = e.currentTarget.innerText;
              setInput(text);
              sendTypingIndicator(chatHeadId, text);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                handleSend();
              }
            }}
            onPaste={(e) => {
              const items = Array.from(e.clipboardData?.items || []);
              const files = items
                .filter((i) => i.kind === "file")
                .map((i) => i.getAsFile());
              if (files.length) {
                e.preventDefault();
                stageFiles(files);
              }
            }}
          />

          <button
            onClick={() => setShowEmoji(!showEmoji)}
            className="py-2 text-gray-400 hover:text-white transition"
            title="Emoji"
          >
            <Smile className="w-5 h-5" />
          </button>

          <button
            onClick={() => fileInputRef.current.click()}
            className="py-2 text-gray-400 hover:text-white transition"
            title="Attach file"
          >
            <Paperclip className="w-5 h-5" />
          </button>

          <button
            onClick={handleSend}
            disabled={!input.trim() && !stagedFiles.length}
            className="bg-blue-600 hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed px-3 py-2 rounded-md transition"
            title="Send message"
          >
            <Send className="w-4 h-4" />
          </button>

          <input
            ref={fileInputRef}
            type="file"
            hidden
            multiple
            onChange={(e) => stageFiles(Array.from(e.target.files))}
          />
        </div>

        {showEmoji && (
          <div className="absolute bottom-16 right-3 z-50">
            <EmojiPicker
              onEmojiClick={(e) => setInput((v) => v + e.emoji)}
              theme="dark"
            />
          </div>
        )}
      </div>
    </div>
  );
}
