import {
  createSlice,
  createAsyncThunk,
  createSelector,
} from "@reduxjs/toolkit";
import socketService from "../../services/socketService";
import messageService from "../../services/messageService";

// Initial state
const initialState = {
  activeChat: null,
  messages: {}, // { chatId: [messages] }
  typingUsers: {}, // { chatId: [typing users] }
  drafts: {}, // { chatId: { text, autoSaved, timestamp } }
  unreadCounts: {}, // { chatId: count }
  loading: false,
  error: null,
};

// Async thunk to access chat
export const accessChat = createAsyncThunk(
  "chat/accessChat",
  async (otherUserId, { rejectWithValue }) => {
    try {
      const chatHeadId = await socketService.accessChat(otherUserId);
      return { chatHeadId, otherUserId };
    } catch (error) {
      return rejectWithValue(error.message);
    }
  }
);

// Async thunk to send message
export const sendMessage = createAsyncThunk(
  "chat/sendMessage",
  async (
    { chatId, text, messageType = 1, mentions = [] },
    { rejectWithValue, getState, dispatch }
  ) => {
    try {
      // Create optimistic message
      const state = getState();
      const currentUser = state.socket.currentUser;

      const optimisticMessage = {
        _id: `temp_${Date.now()}`,
        id: `temp_${Date.now()}`,
        message: text,
        text, // keep for UI compatibility
        senderId: currentUser._id,
        senderName:
          `${currentUser.firstName || ""} ${
            currentUser.lastName || ""
          }`.trim() || "You",
        chatHeadId: chatId,
        messageType,
        tags: mentions, // Include mentions in optimistic message
        timestamp: new Date().toISOString(),
        time: new Date().toLocaleTimeString([], {
          hour: "2-digit",
          minute: "2-digit",
        }),
        isOptimistic: true,
      };

      // Add optimistic message immediately to UI
      dispatch(addMessage({ chatId, message: optimisticMessage }));

      // Send through socket to backend
      const response = await socketService.sendMessage({
        senderId: currentUser._id,
        chatHeadId: chatId,
        message: text,
        messageType,
        mentions: mentions || [], // Always send as array (empty if no mentions)
      });

      const serverMessage = response?.data || {};
      const finalMessage = {
        ...optimisticMessage,
        ...serverMessage,
        _id: serverMessage._id || optimisticMessage._id,
        chatHeadId: serverMessage.chatHeadId || chatId,
        message: serverMessage.message || text,
        text: serverMessage.message || text,
        // Preserve mentions from server response or use optimistic mentions
        tags: serverMessage.tags || mentions,
        isOptimistic: false,
        // CRITICAL: Explicitly ensure new messages are NOT marked as deleted
        // Backend might send isDeleted or deletedBy in response, but for new messages they should be false/empty
        isDeleted: false,
        deletedBy: [],
      };

      // Update the optimistic message with server response
      dispatch(
        updateMessage({
          chatId,
          messageId: optimisticMessage._id,
          updates: finalMessage,
        })
      );

      // Clear draft for this chat on successful send per backend behavior
      dispatch(deleteDraft({ chatId }));

      return { message: finalMessage, chatId };
    } catch (error) {
      // Remove optimistic message if sending fails
      dispatch(
        removeOptimisticMessage({ chatId, messageId: optimisticMessage._id })
      );
      return rejectWithValue(error.message);
    }
  }
);

// Async thunk to send reply message
export const sendReplyMessage = createAsyncThunk(
  "chat/sendReplyMessage",
  async (
    {
      chatId,
      text,
      messageType = 1,
      replyToMessageId,
      replyToMessage,
      mentions = [],
    },
    { rejectWithValue, getState, dispatch }
  ) => {
    try {
      // Create optimistic message
      const state = getState();
      const currentUser = state.socket.currentUser;

      // Process reply data for optimistic message
      let replyToData = null;
      if (replyToMessageId && replyToMessage) {
        const replySenderName =
          replyToMessage.senderName || replyToMessage.sender || "Unknown User";

        // Check if the replied message is an image
        const isImageMessage =
          replyToMessage.type === "image" ||
          (replyToMessage.messageType === 2 &&
            (replyToMessage.fileCategory === "image" ||
              replyToMessage.fileType?.startsWith("image/")) &&
            (replyToMessage.imageUrl || replyToMessage.fileUrl));

        replyToData = {
          sender: replySenderName,
          time:
            replyToMessage.time ||
            new Date().toLocaleTimeString([], {
              hour: "2-digit",
              minute: "2-digit",
            }),
          text: isImageMessage
            ? replyToMessage.imageUrl || replyToMessage.fileUrl || "Image"
            : replyToMessage.text || replyToMessage.message || "Message",
          _id: replyToMessage._id || replyToMessageId,
          // Include image metadata for image messages
          ...(isImageMessage && {
            type: "image",
            messageType: replyToMessage.messageType,
            fileCategory: replyToMessage.fileCategory,
            fileType: replyToMessage.fileType,
            imageUrl: replyToMessage.imageUrl || replyToMessage.fileUrl,
            fileUrl: replyToMessage.fileUrl,
            fileName: replyToMessage.fileName,
            fileSize: replyToMessage.fileSize,
            fileIcon: replyToMessage.fileIcon,
          }),
        };
      }

      const optimisticMessage = {
        _id: `temp_${Date.now()}`,
        id: `temp_${Date.now()}`,
        message: text,
        text, // keep for UI compatibility
        senderId: currentUser._id,
        senderName:
          `${currentUser.firstName || ""} ${
            currentUser.lastName || ""
          }`.trim() || "You",
        chatHeadId: chatId,
        messageType,
        replyToMessageId,
        replyTo: replyToData,
        tags: mentions, // Include mentions in optimistic message
        timestamp: new Date().toISOString(),
        time: new Date().toLocaleTimeString([], {
          hour: "2-digit",
          minute: "2-digit",
        }),
        isOptimistic: true,
      };

      // Add optimistic message immediately to UI
      dispatch(addMessage({ chatId, message: optimisticMessage }));

      // Send through socket to backend
      const response = await socketService.sendReplyMessage({
        senderId: currentUser._id,
        chatHeadId: chatId,
        message: text,
        messageType,
        replyTo: replyToMessageId,
        mentions: mentions || [], // Always send as array (required by backend, empty if no mentions)
      });

      const serverMessage = response?.data || {};
      const finalMessage = {
        ...optimisticMessage,
        ...serverMessage,
        _id: serverMessage._id || optimisticMessage._id,
        chatHeadId: serverMessage.chatHeadId || chatId,
        message: serverMessage.message || text,
        text: serverMessage.message || text,
        // Preserve reply data from optimistic message
        replyTo: replyToData, // Keep the reply data we created
        replyToMessageId: replyToMessageId, // Keep the reply message ID
        // Preserve mentions from server response or use optimistic mentions
        tags: serverMessage.tags || mentions,
        isOptimistic: false,
        // CRITICAL: Explicitly ensure new reply messages are NOT marked as deleted
        // Backend might send isDeleted or deletedBy in response, but for new messages they should be false/empty
        isDeleted: false,
        deletedBy: [],
      };

      // Update the optimistic message with server response
      dispatch(
        updateMessage({
          chatId,
          messageId: optimisticMessage._id,
          updates: finalMessage,
        })
      );

      // Clear draft for this chat on successful reply send
      dispatch(deleteDraft({ chatId }));

      return { message: finalMessage, chatId };
    } catch (error) {
      // Remove optimistic message if sending fails
      if (optimisticMessage && optimisticMessage._id) {
        dispatch(
          removeOptimisticMessage({ chatId, messageId: optimisticMessage._id })
        );
      }
      return rejectWithValue(error.message);
    }
  }
);

// Async thunk to send file message
export const sendFileMessage = createAsyncThunk(
  "chat/sendFileMessage",
  async (
    {
      chatId,
      file,
      messageType = 2,
      replyToMessageId = null,
      replyToMessage = null,
      preUploadedData = null, // when provided, skip uploading and use this payload
    },
    { rejectWithValue, getState, dispatch }
  ) => {
    let optimisticMessage = null;

    try {
      // Import fileService dynamically to avoid circular dependency
      const { default: fileService } = await import(
        "../../services/fileService"
      );

      // Validate file before upload
      const validation = fileService.validateFile(file);
      if (!validation.isValid) {
        throw new Error(validation.errors.join(", "));
      }

      // Create optimistic message
      const state = getState();
      const currentUser = state.socket.currentUser;

      // Process reply data for optimistic message
      let replyToData = null;
      if (replyToMessageId && replyToMessage) {
        const replySenderName =
          replyToMessage.senderName || replyToMessage.sender || "Unknown User";

        // Check if the replied message is an image
        const isImageMessage =
          replyToMessage.type === "image" ||
          (replyToMessage.messageType === 2 &&
            (replyToMessage.fileCategory === "image" ||
              replyToMessage.fileType?.startsWith("image/")) &&
            (replyToMessage.imageUrl || replyToMessage.fileUrl));

        replyToData = {
          sender: replySenderName,
          time:
            replyToMessage.time ||
            new Date().toLocaleTimeString([], {
              hour: "2-digit",
              minute: "2-digit",
            }),
          text: isImageMessage
            ? replyToMessage.imageUrl || replyToMessage.fileUrl || "Image"
            : replyToMessage.text || replyToMessage.message || "Message",
          _id: replyToMessage._id || replyToMessageId,
          // Include image metadata for image messages
          ...(isImageMessage && {
            type: "image",
            messageType: replyToMessage.messageType,
            fileCategory: replyToMessage.fileCategory,
            fileType: replyToMessage.fileType,
            imageUrl: replyToMessage.imageUrl || replyToMessage.fileUrl,
            fileUrl: replyToMessage.fileUrl,
            fileName: replyToMessage.fileName,
            fileSize: replyToMessage.fileSize,
            fileIcon: replyToMessage.fileIcon,
          }),
        };
      }

      // Create preview for images
      let preview = null;
      if (file.type.startsWith("image/") || file.type.startsWith("video/")) {
        preview = URL.createObjectURL(file);
      }

      optimisticMessage = {
        _id: `temp_${Date.now()}`,
        id: `temp_${Date.now()}`,
        message: "Uploading...", // Show loading state instead of filename
        text: "Uploading...",
        senderId: currentUser._id,
        senderName:
          `${currentUser.firstName || ""} ${
            currentUser.lastName || ""
          }`.trim() || "You",
        chatHeadId: chatId,
        messageType,
        replyToMessageId,
        replyTo: replyToData,
        timestamp: new Date().toISOString(),
        time: new Date().toLocaleTimeString([], {
          hour: "2-digit",
          minute: "2-digit",
        }),
        isOptimistic: true,
        // File-specific properties
        fileName: file.name,
        fileSize: file.size,
        fileType: file.type,
        fileCategory: fileService.getFileTypeCategory(file.type),
        fileIcon: fileService.getFileIcon(file.type),
        isUploading: true,
        uploadProgress: 0,
        preview: preview, // Add preview for images/videos
      };

      // Add optimistic message immediately to UI
      dispatch(addMessage({ chatId, message: optimisticMessage }));

      // Upload file with progress tracking unless data is already provided (from multi-upload)
      let fileData = preUploadedData;
      if (!fileData) {
        const uploadProgress = (progress) => {
          dispatch(
            updateMessage({
              chatId,
              messageId: optimisticMessage._id,
              updates: { uploadProgress: progress },
            })
          );
        };

        fileData = await fileService.uploadFile(file, uploadProgress);
      }

      // Create file message data
      const fileMessageData = fileService.createFileMessageData(
        fileData,
        file,
        messageType
      );

      // Send as regular message through socket with file data
      const response = await socketService.sendMessage({
        senderId: currentUser._id,
        chatHeadId: chatId,
        // Use fileUrl (S3 URL) as the message content for files, not storagePath
        message:
          fileMessageData.fileUrl || fileMessageData.storagePath || file.name,
        messageType,
        fileData: fileMessageData,
        replyTo: replyToMessageId,
      });

      const serverMessage = response?.data || {};

      const finalMessage = {
        ...optimisticMessage,
        ...serverMessage,
        // CRITICAL: Preserve ALL file data from fileMessageData
        ...fileMessageData,
        _id: serverMessage._id || optimisticMessage._id,
        chatHeadId: serverMessage.chatHeadId || chatId,
        // For file messages, don't show the URL as text - let the UI handle display
        message: serverMessage.message || "",
        text: serverMessage.message || "",
        // Preserve reply data from optimistic message
        replyTo: replyToData,
        replyToMessageId: replyToMessageId,
        isOptimistic: false,
        isUploading: false,
        uploadProgress: 100,
        // CRITICAL: Explicitly set file properties to ensure they're not lost
        messageType: messageType,
        fileUrl: fileMessageData.fileUrl,
        imageUrl: fileMessageData.imageUrl || fileMessageData.fileUrl,
        fileName: fileMessageData.fileName,
        fileSize: fileMessageData.fileSize,
        fileType: fileMessageData.fileType,
        fileCategory: fileMessageData.fileCategory,
        fileIcon: fileMessageData.fileIcon,
        // Additional file metadata
        fileId: fileMessageData.fileId,
        storagePath: fileMessageData.storagePath,
        uploadedAt: fileMessageData.uploadedAt,
        originalName: fileMessageData.originalName,
        // CRITICAL: Explicitly ensure new file messages are NOT marked as deleted
        // Backend might send isDeleted or deletedBy in response, but for new messages they should be false/empty
        isDeleted: false,
        deletedBy: [],
      };

      // Update the optimistic message with server response
      dispatch(
        updateMessage({
          chatId,
          messageId: optimisticMessage._id,
          updates: finalMessage,
        })
      );

      // Clear draft for this chat on successful file send
      dispatch(deleteDraft({ chatId }));

      return { message: finalMessage, chatId };
    } catch (error) {
      // Remove optimistic message if sending fails
      if (optimisticMessage && optimisticMessage._id) {
        dispatch(
          removeOptimisticMessage({ chatId, messageId: optimisticMessage._id })
        );
      }
      return rejectWithValue(error.message);
    }
  }
);

// Async thunk to load messages from API
export const loadMessages = createAsyncThunk(
  "chat/loadMessages",
  async (chatHeadId, { rejectWithValue, getState }) => {
    try {
      const response = await messageService.getMessageList(chatHeadId);

      if (response.success && response.processedMessages) {
        // Update sender names with actual user data
        const state = getState();
        const currentUser = state.socket.currentUser;

        const messagesWithNames = response.processedMessages.map((message) => {
          const isFromCurrentUser = message.senderId === currentUser._id;

          // CRITICAL: Validate and sanitize isDeleted and deletedBy from backend
          // Backend might send inconsistent data (e.g., deletedBy populated but isDeleted false)
          // We ensure consistency: only mark as deleted if isDeleted is explicitly true
          let sanitizedIsDeleted = false;
          let sanitizedDeletedBy = [];

          // Only trust isDeleted if it's explicitly true
          if (message.isDeleted === true || message.isDeleted === "true") {
            sanitizedIsDeleted = true;
            // Only set deletedBy if message is actually deleted
            if (
              Array.isArray(message.deletedBy) &&
              message.deletedBy.length > 0
            ) {
              sanitizedDeletedBy = message.deletedBy;
            }
          } else {
            // If isDeleted is false/undefined, ensure deletedBy is empty
            sanitizedIsDeleted = false;
            sanitizedDeletedBy = [];
          }

          // Create sanitized message object
          const sanitizedMessage = {
            ...message,
            isDeleted: sanitizedIsDeleted,
            deletedBy: sanitizedDeletedBy,
          };

          if (isFromCurrentUser) {
            const youName = `${currentUser.firstName || ""} ${
              currentUser.lastName || ""
            }`.trim();
            return { ...sanitizedMessage, senderName: youName || "You" };
          }

          // Preserve senderName provided by API processing; fallback to nested shapes if missing
          let name = message.senderName;
          if (!name) {
            const s = message.sender || message.senderId;
            const uinfo = s && s.userInfo ? s.userInfo : null;
            if (uinfo && (uinfo.firstName || uinfo.lastName)) {
              name = `${uinfo.firstName || ""} ${uinfo.lastName || ""}`.trim();
            } else if (s && (s.firstName || s.lastName)) {
              name = `${s.firstName || ""} ${s.lastName || ""}`.trim();
            } else if (s && (s.username || s.email)) {
              name = s.username || s.email;
            }
          }
          return { ...sanitizedMessage, senderName: name || "User" };
        });

        return { chatHeadId, messages: messagesWithNames };
      }

      return { chatHeadId, messages: [] };
    } catch (error) {
      return rejectWithValue(error.message);
    }
  }
);

const chatSlice = createSlice({
  name: "chat",
  initialState,
  reducers: {
    // Set active chat
    setActiveChat: (state, action) => {
      state.activeChat = action.payload;
    },

    // Add message to chat
    addMessage: (state, action) => {
      const { chatId, message } = action.payload;
      if (!state.messages[chatId]) {
        state.messages[chatId] = [];
      }

      // Check if message already exists to prevent duplicates
      const existingMessageIndex = state.messages[chatId].findIndex(
        (msg) => msg._id === message._id || msg.id === message._id
      );

      if (existingMessageIndex === -1) {
        // Message doesn't exist, add it
        state.messages[chatId].push(message);
      } else {
        // Message exists, update it (for optimistic updates)
        state.messages[chatId][existingMessageIndex] = {
          ...state.messages[chatId][existingMessageIndex],
          ...message,
        };
      }

      // Sort messages by timestamp to maintain chronological order
      state.messages[chatId].sort(
        (a, b) => new Date(a.timestamp) - new Date(b.timestamp)
      );
    },

    // Update message (for optimistic updates)
    updateMessage: (state, action) => {
      const { chatId, messageId, updates } = action.payload;
      if (state.messages[chatId]) {
        const messageIndex = state.messages[chatId].findIndex(
          (msg) =>
            msg._id === messageId ||
            msg.id === messageId ||
            msg.messageId === messageId
        );
        if (messageIndex !== -1) {
          const currentMessage = state.messages[chatId][messageIndex];

          state.messages[chatId][messageIndex] = {
            ...currentMessage,
            ...updates,
            // Preserve replyTo data if it exists in current message but not in updates
            replyTo:
              updates.replyTo !== undefined
                ? updates.replyTo
                : currentMessage.replyTo,
            replyToMessageId:
              updates.replyToMessageId !== undefined
                ? updates.replyToMessageId
                : currentMessage.replyToMessageId,
            // Preserve tags (mentions) if they exist in current message but not in updates
            tags:
              updates.tags !== undefined
                ? updates.tags
                : currentMessage.tags || [],
          };
        }
      }
    },

    // Update message reactions
    updateMessageReactions: (state, action) => {
      const { chatId, messageId, reactions, reactionsDetail } = action.payload;
      if (state.messages[chatId]) {
        const messageIndex = state.messages[chatId].findIndex(
          (msg) => msg._id === messageId
        );
        if (messageIndex !== -1) {
          state.messages[chatId][messageIndex].reactions = reactions;
          // Also update reactionsDetail if provided
          if (reactionsDetail) {
            state.messages[chatId][messageIndex].reactionsDetail =
              reactionsDetail;
          }
        }
      }
    },

    // Remove optimistic message
    removeOptimisticMessage: (state, action) => {
      const { chatId, messageId } = action.payload;
      if (state.messages[chatId]) {
        state.messages[chatId] = state.messages[chatId].filter(
          (msg) => msg._id !== messageId
        );
      }
    },

    // Set typing users for a chat
    setTypingUsers: (state, action) => {
      const { chatId, users } = action.payload;
      state.typingUsers[chatId] = users;
    },

    // Add typing user
    addTypingUser: (state, action) => {
      const { chatId, user } = action.payload;
      if (!state.typingUsers[chatId]) {
        state.typingUsers[chatId] = [];
      }
      if (!state.typingUsers[chatId].find((u) => u._id === user._id)) {
        state.typingUsers[chatId].push(user);
      }
    },

    // Remove typing user
    removeTypingUser: (state, action) => {
      const { chatId, userId } = action.payload;
      if (state.typingUsers[chatId]) {
        state.typingUsers[chatId] = state.typingUsers[chatId].filter(
          (u) => u._id !== userId
        );
      }
    },

    // Save draft
    saveDraft: (state, action) => {
      const { chatId, text, autoSaved = false } = action.payload;
      state.drafts[chatId] = {
        text,
        autoSaved,
        timestamp: new Date().toISOString(),
      };
    },

    // Delete draft
    deleteDraft: (state, action) => {
      const { chatId } = action.payload;
      delete state.drafts[chatId];
    },

    // Set unread count
    setUnreadCount: (state, action) => {
      const { chatId, count } = action.payload;
      state.unreadCounts[chatId] = count;
    },

    // Increment unread count
    incrementUnreadCount: (state, action) => {
      const { chatId } = action.payload;
      state.unreadCounts[chatId] = (state.unreadCounts[chatId] || 0) + 1;
    },

    // Clear unread count
    clearUnreadCount: (state, action) => {
      const { chatId } = action.payload;
      state.unreadCounts[chatId] = 0;
    },

    // Clear all chat data
    clearAllChatData: (state) => {
      state.activeChat = null;
      state.messages = {};
      state.typingUsers = {};
      state.drafts = {};
      state.unreadCounts = {};
    },

    // Set loading state
    setLoading: (state, action) => {
      state.loading = action.payload;
    },

    // Set error state
    setError: (state, action) => {
      state.error = action.payload;
    },
  },
  extraReducers: (builder) => {
    builder
      // Access chat
      .addCase(accessChat.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(accessChat.fulfilled, (state, action) => {
        state.loading = false;
        state.activeChat = action.payload.chatHeadId;
      })
      .addCase(accessChat.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      })

      // Send message
      .addCase(sendMessage.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(sendMessage.fulfilled, (state, action) => {
        state.loading = false;
        // Message is already added optimistically and updated in the thunk
        // No need to add it again here
      })
      .addCase(sendMessage.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      })

      // Send reply message
      .addCase(sendReplyMessage.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(sendReplyMessage.fulfilled, (state, action) => {
        state.loading = false;
        // Message is already added optimistically and updated in the thunk
        // No need to add it again here
      })
      .addCase(sendReplyMessage.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      })

      // Load messages
      .addCase(loadMessages.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(loadMessages.fulfilled, (state, action) => {
        state.loading = false;
        const { chatHeadId, messages } = action.payload;
        state.messages[chatHeadId] = messages;
      })
      .addCase(loadMessages.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      });
  },
});

export const {
  setActiveChat,
  addMessage,
  updateMessage,
  updateMessageReactions,
  removeOptimisticMessage,
  setTypingUsers,
  addTypingUser,
  removeTypingUser,
  saveDraft,
  deleteDraft,
  setUnreadCount,
  incrementUnreadCount,
  clearUnreadCount,
  clearAllChatData,
  setLoading,
  setError,
} = chatSlice.actions;

// Async thunks are already exported above with their definitions

// Memoized selectors
const selectChatState = (state) => state.chat;

export const selectActiveChat = createSelector(
  [selectChatState],
  (chatState) => chatState.activeChat
);

export const selectMessages = createSelector(
  [selectChatState],
  (chatState) => chatState.messages
);

export const selectMessagesForChat = createSelector(
  [selectMessages, (state, chatId) => chatId],
  (messages, chatId) => messages[chatId] || []
);

export const selectTypingUsers = createSelector(
  [selectChatState],
  (chatState) => chatState.typingUsers
);

export const selectTypingUsersForChat = createSelector(
  [selectTypingUsers, (state, chatId) => chatId],
  (typingUsers, chatId) => typingUsers[chatId] || []
);

export const selectDrafts = createSelector(
  [selectChatState],
  (chatState) => chatState.drafts
);

export const selectDraftForChat = createSelector(
  [selectDrafts, (state, chatId) => chatId],
  (drafts, chatId) => drafts[chatId] || null
);

export const selectUnreadCounts = createSelector(
  [selectChatState],
  (chatState) => chatState.unreadCounts
);

export const selectUnreadCountForChat = createSelector(
  [selectUnreadCounts, (state, chatId) => chatId],
  (unreadCounts, chatId) => unreadCounts[chatId] || 0
);

export const selectChatLoading = createSelector(
  [selectChatState],
  (chatState) => chatState.loading
);

export const selectChatError = createSelector(
  [selectChatState],
  (chatState) => chatState.error
);

export default chatSlice.reducer;
