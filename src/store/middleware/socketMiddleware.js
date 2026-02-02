import { setUserStatus, setCurrentUserStatus } from "../slices/userStatusSlice";
import {
  updateConnectionStatus,
  disconnectSocket,
} from "../slices/socketSlice";
import {
  addMessage,
  addTypingUser,
  removeTypingUser,
  updateMessageReactions,
  updateMessage,
  loadMessages,
} from "../slices/chatSlice";
import socketService from "../../services/socketService";

// Socket middleware to handle real-time updates
export const socketMiddleware = (store) => (next) => (action) => {
  const result = next(action);

  // Handle socket connection and real-time updates
  if (action.type === "socket/connect/fulfilled") {
    // Update socket connection status
    store.dispatch(
      updateConnectionStatus({
        isConnected: socketService.isConnected,
        isAuthenticated: socketService.isAuthenticated,
        currentUser: socketService.currentUser,
        socketId: socketService.socket?.id,
      })
    );

    // Set up socket event listeners only once
    if (socketService.socket && !socketService.socket._reduxListenersSet) {
      // Mark that listeners are set to avoid duplicates
      socketService.socket._reduxListenersSet = true;

      // Listen for status updates propagated by socketService (from join_room)
      socketService.onStatusUpdate((statusData) => {
        store.dispatch(
          setUserStatus({
            userId: statusData.userId,
            status: statusData.status,
            lastSeen: statusData.lastSeen,
            timestamp: statusData.timestamp,
          })
        );
      });

      // Listen for new messages
      socketService.socket.on("new_message", (data) => {
        if (data.status && data.data) {
          // Process the incoming message to match frontend format
          const incomingMessage = data.data;
          const lower = (incomingMessage.message || "").toLowerCase();
          const isSystem =
            incomingMessage.messageType === 99 ||
            (lower.includes("created") && lower.includes("group"));
          // Extract sender fields (backend may send full sender object)
          const senderId =
            incomingMessage.senderId?._id || incomingMessage.senderId;
          const senderName =
            (incomingMessage.senderId &&
              incomingMessage.senderId.userInfo &&
              (
                (incomingMessage.senderId.userInfo.firstName || "") +
                " " +
                (incomingMessage.senderId.userInfo.lastName || "")
              ).trim()) ||
            (incomingMessage.senderId &&
              (
                (incomingMessage.senderId.firstName || "") +
                " " +
                (incomingMessage.senderId.lastName || "")
              ).trim()) ||
            incomingMessage.sender?.name ||
            incomingMessage.sender?.username ||
            incomingMessage.sender?.email ||
            undefined;

          // Process reply message data if it exists
          let replyToData = null;
          // Legacy shape (replyTo id + replyToMessage object)
          if (incomingMessage.replyTo && incomingMessage.replyToMessage) {
            const replySenderName =
              incomingMessage.replyToMessage.sender?.name ||
              (incomingMessage.replyToMessage.sender?.firstName &&
              incomingMessage.replyToMessage.sender?.lastName
                ? `${incomingMessage.replyToMessage.sender.firstName} ${incomingMessage.replyToMessage.sender.lastName}`.trim()
                : null) ||
              incomingMessage.replyToMessage.sender?.email ||
              "Unknown User";

            replyToData = {
              sender: replySenderName,
              time: new Date(
                incomingMessage.replyToMessage.createdAt ||
                  incomingMessage.replyToMessage.timestamp ||
                  new Date()
              ).toLocaleTimeString([], {
                hour: "2-digit",
                minute: "2-digit",
              }),
              text:
                incomingMessage.replyToMessage.message ||
                incomingMessage.replyToMessage.text ||
                "Message",
              _id: incomingMessage.replyToMessage._id,
            };
            // New shape (replyTo contains full message object)
          } else if (
            incomingMessage.replyTo &&
            typeof incomingMessage.replyTo === "object"
          ) {
            const r = incomingMessage.replyTo;
            const replySenderName =
              (r.senderId &&
                r.senderId.userInfo &&
                `${r.senderId.userInfo.firstName || ""} ${
                  r.senderId.userInfo.lastName || ""
                }`.trim()) ||
              (r.senderId &&
                `${r.senderId.firstName || ""} ${
                  r.senderId.lastName || ""
                }`.trim()) ||
              r.sender?.name ||
              r.sender?.username ||
              r.senderId?.email ||
              r.sender?.email ||
              "Unknown User";

            replyToData = {
              sender: replySenderName,
              time: new Date(
                r.createdAt || r.timestamp || new Date()
              ).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
              text: r.message || r.text || "Message",
              _id: r._id,
            };
          }

          // Infer file url for file messages when backend only sends URL in message
          const inferUrl =
            incomingMessage.messageType === 2 &&
            typeof incomingMessage.message === "string" &&
            incomingMessage.message.startsWith("http");
          const inferredUrl = inferUrl ? incomingMessage.message : undefined;
          const lowerName = (inferredUrl || "").toLowerCase();
          const isImageUrl = /\.(png|jpg|jpeg|gif|webp)$/i.test(lowerName);

          // Handle S3 file messages where backend sends storagePath in message field
          // but we need to use the fileUrl from fileData
          let fileUrl = incomingMessage.fileUrl || inferredUrl;
          let imageUrl =
            incomingMessage.imageUrl || (isImageUrl ? inferredUrl : undefined);

          // If this is a file message and we have fileData with fileUrl, use that instead
          if (incomingMessage.messageType === 2 && incomingMessage.fileData) {
            const fileData = incomingMessage.fileData;
            if (fileData.fileUrl) {
              fileUrl = fileData.fileUrl;
              // If it's an image, also set imageUrl
              if (
                fileData.fileCategory === "image" ||
                fileData.fileType?.startsWith("image/")
              ) {
                imageUrl = fileData.fileUrl;
              }
            }
          }

          // CRITICAL: Validate chatHeadId before processing message
          // This prevents messages from being added to wrong chats or invalid chat IDs
          const chatHeadId = incomingMessage.chatHeadId;
          if (!chatHeadId || typeof chatHeadId !== "string" || chatHeadId.trim() === "") {
            console.warn(
              "⚠️ new_message event received with invalid or missing chatHeadId:",
              {
                chatHeadId,
                messageId: incomingMessage._id,
                senderId: senderId,
              }
            );
            return; // Skip processing if chatHeadId is invalid
          }

          const processedMessage = {
            _id: incomingMessage._id,
            id: incomingMessage._id, // For compatibility
            text: incomingMessage.message, // For UI compatibility
            message: incomingMessage.message,
            sender: senderId,
            senderId: senderId,
            senderName: senderName || "User", // Use sender name from backend
            chatId: chatHeadId,
            chatHeadId: chatHeadId,
            messageType: isSystem ? "system" : incomingMessage.messageType || 1,
            replyTo: replyToData,
            replyToMessageId:
              (incomingMessage.replyTo &&
              typeof incomingMessage.replyTo === "object"
                ? incomingMessage.replyTo._id
                : incomingMessage.replyTo) || null,
            timestamp: incomingMessage.createdAt || new Date().toISOString(),
            time: new Date(
              incomingMessage.createdAt || new Date()
            ).toLocaleTimeString([], {
              hour: "2-digit",
              minute: "2-digit",
            }),
            isRead: incomingMessage.isRead || false,
            isForwarded: incomingMessage.isForwarded || false,
            isDraft: incomingMessage.isDraft || false,
            // CRITICAL: Explicitly set isDeleted to false for new messages
            // Backend might send isDeleted in new_message event, but new messages should never be deleted
            isDeleted: false,
            // reactions may come as array or map
            reactions: Array.isArray(incomingMessage.reactions)
              ? incomingMessage.reactions.reduce((acc, r) => {
                  if (r && r.emoji) acc[r.emoji] = (acc[r.emoji] || 0) + 1;
                  return acc;
                }, {})
              : incomingMessage.reactions || {},
            reactionsDetail: Array.isArray(incomingMessage.reactions)
              ? incomingMessage.reactions.filter(Boolean).map((r) => {
                  const user = r.userId || r.user || {};
                  const info = user.userInfo || {};
                  const userName =
                    (info.firstName && info.lastName
                      ? `${info.firstName} ${info.lastName}`.trim()
                      : info.firstName || info.lastName) ||
                    user.username ||
                    user.email ||
                    "User";
                  return {
                    userId: user._id || user.id || info.userId,
                    userName,
                    emoji: r.emoji,
                    createdAt: r.createdAt,
                  };
                })
              : [],
            // File fields inference - use corrected URLs
            fileUrl: fileUrl,
            imageUrl: imageUrl,
            fileType:
              incomingMessage.fileType || (isImageUrl ? "image/*" : undefined),
            // Add file metadata from fileData if available
            ...(incomingMessage.messageType === 2 &&
              incomingMessage.fileData && {
                fileName: incomingMessage.fileData.fileName,
                fileSize: incomingMessage.fileData.fileSize,
                fileCategory: incomingMessage.fileData.fileCategory,
                fileIcon: incomingMessage.fileData.fileIcon,
              }),
            readBy: incomingMessage.readBy || [],
            // CRITICAL: Only set deletedBy if it's a non-empty array from backend
            // Empty arrays should be treated as [] (not deleted), not undefined
            deletedBy:
              Array.isArray(incomingMessage.deletedBy) &&
              incomingMessage.deletedBy.length > 0
                ? incomingMessage.deletedBy
                : [],
            createdAt: incomingMessage.createdAt || new Date().toISOString(),
            updatedAt: incomingMessage.updatedAt || new Date().toISOString(),
            isSystem,
            // Preserve threadMeta if present (for thread indicators)
            threadMeta: incomingMessage.threadMeta || null,
            threadRootId: incomingMessage.threadRootId || null,
          };

          store.dispatch(
            addMessage({
              chatId: chatHeadId,
              message: processedMessage,
            })
          );
        }
      });

      // Listen for system group events (e.g., group created)
      if (!socketService.socket._groupSystemListener) {
        socketService.socket._groupSystemListener = true;
        socketService.socket.on("group_created", (data) => {
          if (data?.status && data?.data) {
            const g = data.data;
            const msg = {
              id: `sys-${g._id}-${Date.now()}`,
              chatHeadId: g._id,
              text: `${g.createdByName || "Someone"} created group "${
                g.chatName
              }"`,
              messageType: "system",
              isSystem: true,
              timestamp: new Date().toISOString(),
            };
            store.dispatch(addMessage({ chatId: g._id, message: msg }));
          }
        });
      }

      // Listen for poll created event (emitted to all users in chat)
      if (!socketService.socket._pollCreatedListener) {
        socketService.socket._pollCreatedListener = true;
        socketService.socket.on("poll_created", (data) => {
          console.log("📊 poll_created event received:", data);
          if (data?.poll && data?.message) {
            const { poll, message } = data;
            const chatHeadId = message.chatHeadId || poll.chatHeadId;
            
            // Extract sender fields
            const senderId = message.senderId?._id || message.senderId;
            const senderName =
              (message.senderId &&
                message.senderId.userInfo &&
                (
                  (message.senderId.userInfo.firstName || "") +
                  " " +
                  (message.senderId.userInfo.lastName || "")
                ).trim()) ||
              (message.senderId &&
                (
                  (message.senderId.firstName || "") +
                  " " +
                  (message.senderId.lastName || "")
                ).trim()) ||
              message.sender?.name ||
              message.sender?.username ||
              message.sender?.email ||
              "You";

            // Build poll data object for frontend
            const pollData = {
              title: poll.question,
              description: poll.description,
              type: poll.allowMultiple ? "multiple" : "single",
              options: poll.options.map(opt => opt.text || opt),
              pollId: poll._id || poll.id,
            };

            // Process message similar to new_message
            const processedMessage = {
              _id: message._id || message.id,
              id: message._id || message.id,
              message: poll.question, // Store question as message (not JSON, to match API format)
              text: poll.question, // Use question as text for display
              senderId: senderId,
              senderName: senderName,
              chatHeadId: chatHeadId,
              messageType: 14, // Poll type
              pollId: poll._id || poll.id,
              pollData: pollData, // Also store as object for easy access
              pollOptions: (poll.options || []).map(opt => ({
                ...opt,
                voteCount: Math.max(0, opt.voteCount || 0), // Ensure non-negative
              })), // Store poll options with voteCount for real-time updates
              // Also store pollId as object for compatibility with API format
              pollIdObj: poll,
              timestamp: message.createdAt || new Date().toISOString(),
              time: new Date(
                message.createdAt || new Date()
              ).toLocaleTimeString([], {
                hour: "2-digit",
                minute: "2-digit",
              }),
              isRead: message.isRead || false,
              isDeleted: false,
              readBy: message.readBy || [],
              createdAt: message.createdAt || new Date().toISOString(),
              updatedAt: message.updatedAt || new Date().toISOString(),
              isSystem: false,
            };

            console.log("📊 Adding poll message to chat:", processedMessage);
            store.dispatch(
              addMessage({
                chatId: chatHeadId,
                message: processedMessage,
              })
            );
          }
        });
      }

      // Listen for poll_updated event to update vote counts
      if (!socketService.socket._pollUpdatedListener) {
        socketService.socket._pollUpdatedListener = true;
        socketService.socket.on("poll_updated", (data) => {
          console.log("📊 poll_updated in middleware:", data);
          if (data?.pollId && data?.options) {
            // Find the message with this pollId and update its pollOptions
            const state = store.getState();
            const messages = state.chat.messages;
            
            // Find the chat that contains this poll message
            for (const [chatId, chatMessages] of Object.entries(messages)) {
              const pollMessage = chatMessages.find(
                (msg) => {
                  const msgPollId = 
                    (msg.pollId && typeof msg.pollId === 'object' ? (msg.pollId._id || msg.pollId.id) : null) ||
                    (typeof msg.pollId === 'string' ? msg.pollId : null) ||
                    msg.pollData?.pollId;
                  return msgPollId === data.pollId;
                }
              );
              
              if (pollMessage) {
                console.log("📊 Updating poll message with new options:", data.options);
                // Update the message with new poll options
                // Ensure voteCounts are never negative (safeguard against backend issues)
                const sanitizedOptions = data.options.map(opt => ({
                  ...opt,
                  voteCount: Math.max(0, opt.voteCount || 0), // Ensure non-negative
                }));
                store.dispatch(
                  updateMessage({
                    chatId,
                    messageId: pollMessage._id || pollMessage.id,
                    updates: {
                      pollOptions: sanitizedOptions,
                    },
                  })
                );
                break;
              }
            }
          }
        });
      }

      // Listen for on_receive (server ack for sent messages and delivery to others)
      socketService.socket.on("on_receive", (data) => {
        if (data.status && data.data) {
          // Treat this as a new message for other users
          const incomingMessage = data.data;
          const currentUser = store.getState().socket.currentUser;

          // If the event is for the sender themselves, skip here.
          // The sender flow is handled by the send thunk which updates the optimistic message.
          const senderIdRaw =
            (incomingMessage.senderId && incomingMessage.senderId._id) ||
            incomingMessage.senderId;
          if (currentUser && senderIdRaw === currentUser._id) {
            return; // avoid duplicate add for the sender
          }
          const senderId2 =
            incomingMessage.senderId?._id || incomingMessage.senderId;
          const senderName2 =
            (incomingMessage.senderId &&
              incomingMessage.senderId.userInfo &&
              (
                (incomingMessage.senderId.userInfo.firstName || "") +
                " " +
                (incomingMessage.senderId.userInfo.lastName || "")
              ).trim()) ||
            (incomingMessage.senderId &&
              (
                (incomingMessage.senderId.firstName || "") +
                " " +
                (incomingMessage.senderId.lastName || "")
              ).trim()) ||
            incomingMessage.sender?.name ||
            incomingMessage.sender?.username ||
            incomingMessage.sender?.email ||
            undefined;

          // CRITICAL: Validate chatHeadId before processing message
          // This prevents messages from being added to wrong chats or invalid chat IDs
          const chatHeadId = incomingMessage.chatHeadId;
          if (!chatHeadId || typeof chatHeadId !== "string" || chatHeadId.trim() === "") {
            console.warn(
              "⚠️ on_receive event received with invalid or missing chatHeadId:",
              {
                chatHeadId,
                messageId: incomingMessage._id,
                senderId: senderId2,
              }
            );
            return; // Skip processing if chatHeadId is invalid
          }

          const inferUrl2 =
            incomingMessage.messageType === 2 &&
            typeof incomingMessage.message === "string" &&
            incomingMessage.message.startsWith("http");
          const inferredUrl2 = inferUrl2 ? incomingMessage.message : undefined;
          const isImageUrl2 = /\.(png|jpg|jpeg|gif|webp)$/i.test(
            (inferredUrl2 || "").toLowerCase()
          );

          const processedMessage = {
            _id: incomingMessage._id,
            id: incomingMessage._id,
            // For file messages, backend now sends storagePath/URL
            text: incomingMessage.message,
            message: incomingMessage.message,
            sender: senderId2,
            senderId: senderId2,
            senderName: senderName2 || "User",
            chatId: chatHeadId,
            chatHeadId: chatHeadId,
            messageType: incomingMessage.messageType || 1,
            replyTo: incomingMessage.replyTo,
            replyToMessageId: incomingMessage.replyTo,
            tags: incomingMessage.tags || [], // Include mentions/tags
            isEdited: incomingMessage.isEdited || false,
            editedAt: incomingMessage.editedAt || incomingMessage.updatedAt,
            // CRITICAL: Explicitly set isDeleted to false for new messages received via on_receive
            // Only mark as deleted if backend explicitly sends isDeleted: true
            // This prevents new messages from being incorrectly marked as deleted
            isDeleted:
              incomingMessage.isDeleted === true ||
              incomingMessage.isDeleted === "true"
                ? true
                : false,
            timestamp: incomingMessage.createdAt || new Date().toISOString(),
            time: new Date(
              incomingMessage.createdAt || new Date()
            ).toLocaleTimeString([], {
              hour: "2-digit",
              minute: "2-digit",
            }),
            isRead: incomingMessage.isRead || false,
            isForwarded: incomingMessage.isForwarded || false,
            isDraft: incomingMessage.isDraft || false,
            reactions: incomingMessage.reactions || {},
            // Preserve or infer file-related fields
            fileUrl: incomingMessage.fileUrl || inferredUrl2,
            imageUrl:
              incomingMessage.imageUrl ||
              (isImageUrl2 ? inferredUrl2 : undefined),
            readBy: incomingMessage.readBy || [],
            // CRITICAL: Only set deletedBy if it's a non-empty array from backend
            // Empty arrays should be treated as [] (not deleted), not undefined
            deletedBy:
              Array.isArray(incomingMessage.deletedBy) &&
              incomingMessage.deletedBy.length > 0
                ? incomingMessage.deletedBy
                : [],
            createdAt: incomingMessage.createdAt || new Date().toISOString(),
            updatedAt: incomingMessage.updatedAt || new Date().toISOString(),
            // Preserve threadMeta if present (for thread indicators)
            threadMeta: incomingMessage.threadMeta || null,
            threadRootId: incomingMessage.threadRootId || null,
          };

          store.dispatch(
            addMessage({
              chatId: chatHeadId,
              message: processedMessage,
            })
          );
        }
      });

      // Listen for on_edit_message (message edited by sender or received edit notification)
      socketService.socket.on("on_edit_message", (data) => {
        if (data.status && data.data) {
          const editedMessage = data.data;
          const chatHeadId = editedMessage.chatHeadId;

          // Update the message in Redux
          store.dispatch(
            updateMessage({
              chatId: chatHeadId,
              messageId: editedMessage._id,
              updates: {
                message: editedMessage.message,
                text: editedMessage.message,
                tags: editedMessage.tags || [],
                isEdited: true,
                editedAt: editedMessage.updatedAt || new Date().toISOString(),
              },
            })
          );
        }
      });

      // Listen for on_delete_message (message deleted or undone)
      socketService.socket.on("on_delete_message", (data) => {
        // CRITICAL: Validate that this is actually a delete/undo event
        if (!data || !data.status || !data.data || !data.data.messageId) {
          console.warn("⚠️ Invalid on_delete_message event:", data);
          return;
        }

        const { messageId } = data.data;
        const messageText = data.message || "";

        // Determine isDeleted based on the success message
        // If message says "deleted successfully", isDeleted should be true
        // If message says "undo successfully" or "restored successfully", isDeleted should be false
        const isDeleted = messageText.includes("deleted successfully");
        const isUndo =
          messageText.includes("undo successfully") ||
          messageText.includes("restored successfully");

        // Only process if it's a clear delete or undo event
        if (!isDeleted && !isUndo) {
          console.warn(
            "⚠️ on_delete_message event doesn't contain delete/undo indicator:",
            messageText
          );
          return;
        }

        // Find the message in Redux and update its isDeleted status
        // We need to find which chat contains this message
        const state = store.getState();
        const chatState = state.chat;

        // Search through all chats to find the message
        for (const chatId in chatState.messages) {
          const chatMessages = chatState.messages[chatId];
          const messageIndex = chatMessages.findIndex(
            (msg) =>
              msg._id === messageId ||
              msg.id === messageId ||
              msg.messageId === messageId
          );

          if (messageIndex !== -1) {
            // Found the message, update its isDeleted status
            // CRITICAL: When deleting, set updatedAt to current time for undo functionality
            // When undoing, use the updatedAt from backend if available
            const updates = { isDeleted: isDeleted };
            if (data.data.updatedAt) {
              // Use backend's updatedAt if provided
              updates.updatedAt = data.data.updatedAt;
            } else if (isDeleted) {
              // For deletion, set updatedAt to current time to enable undo button
              updates.updatedAt = new Date().toISOString();
            }

            store.dispatch(
              updateMessage({
                chatId,
                messageId,
                updates,
              })
            );
            break; // Found and updated, exit loop
          }
        }
      });

      // Listen for on_mention (mention notifications)
      socketService.socket.on("on_mention", async (data) => {
        console.log("📢 Mention notification received:", data);
        try {
          if (data.chatHeadId && data.messageId) {
            const currentUser = store.getState().socket.currentUser;

            // Only show notification if not from current user
            if (!currentUser || data.senderId === currentUser._id) {
              return;
            }

            // Get chat name from localStorage
            let chatName = "Someone";
            try {
              const chatList = JSON.parse(
                localStorage.getItem("chatList") || "[]"
              );
              const chat = chatList.find(
                (c) =>
                  c._id === data.chatHeadId || c.chatHeadId === data.chatHeadId
              );
              if (chat) {
                if (chat.isGroup || chat.isGroupChat) {
                  chatName = chat.name || chat.groupName || "Group";
                } else {
                  chatName = chat.name || "User";
                }
              }
            } catch (error) {
              console.error("Error getting chat name:", error);
            }

            // Show toast notification
            // Dynamically import toast to avoid circular dependencies
            const { toast } = await import("react-toastify");
            const messagePreview = data.message
              ? data.message.length > 50
                ? data.message.substring(0, 50) + "..."
                : data.message
              : "mentioned you";

            toast.info(`${data.title}: ${messagePreview}`, {
              position: "top-right",
              autoClose: 5000,
              hideProgressBar: false,
              closeOnClick: true,
              pauseOnHover: true,
              draggable: true,
            });

            // Update unread notification count when mention happens
            if (currentUser && currentUser._id) {
              try {
                await socketService.getUnreadNotificationCount({
                  userId: currentUser._id,
                });
              } catch (error) {
                console.error("Failed to update notification count:", error);
              }
            }

            // Refresh Activity/Notifications API to show latest notification
            window.dispatchEvent(new CustomEvent("refresh-notifications"));

            // Optionally refresh messages for the mentioned chat if user is viewing it
            const activeChat = store.getState().chat.activeChat;
            if (activeChat === data.chatHeadId) {
              store.dispatch(loadMessages(data.chatHeadId));
            }
          }
        } catch (error) {
          console.error("Error handling mention notification:", error);
        }
      });

      // Listen for unread_notification_count response
      socketService.socket.on("unread_notification_count", (data) => {
        if (data && data.status && data.data) {
          const { unreadCount } = data.data;
          console.log("🔔 Unread notification count updated:", unreadCount);

          // Dispatch custom event to update sidebar badge
          window.dispatchEvent(
            new CustomEvent("unread-notification-count-updated", {
              detail: { count: unreadCount },
            })
          );
        }
      });

      // Listen for typing indicators
      socketService.socket.on("typing", (data) => {
        if (data.status && data.data) {
          store.dispatch(
            addTypingUser({
              chatId: data.data.chatHeadId,
              user: data.data.sender,
            })
          );
        }
      });

      // Listen for stop typing
      socketService.socket.on("stop_typing", (data) => {
        if (data.status && data.data) {
          store.dispatch(
            removeTypingUser({
              chatId: data.data.chatHeadId,
              userId: data.data.sender._id,
            })
          );
        }
      });

      // Listen for message reactions
      socketService.socket.on("on_reaction", async (data) => {
        if (data.status && data.data) {
          const currentUser = store.getState().socket?.currentUser;

          // Check if someone reacted to current user's message
          // First, try to get message sender ID from the reaction data
          const messageSenderId =
            data.data.senderId || data.data.messageSenderId;

          // If not in data, try to find the message in Redux state
          let isCurrentUserMessage = false;
          if (messageSenderId && currentUser) {
            isCurrentUserMessage =
              messageSenderId === currentUser._id ||
              messageSenderId === currentUser.id;
          } else if (data.data.chatHeadId && data.data.messageId) {
            // Try to find message in Redux state to get senderId
            const chatState = store.getState().chat;
            const chatMessages = chatState.messages[data.data.chatHeadId];
            if (chatMessages) {
              const message = chatMessages.find(
                (msg) =>
                  msg._id === data.data.messageId ||
                  msg.id === data.data.messageId ||
                  msg.messageId === data.data.messageId
              );
              if (message && currentUser) {
                const msgSenderId = message.senderId || message.sender;
                isCurrentUserMessage =
                  msgSenderId === currentUser._id ||
                  msgSenderId === currentUser.id;
              }
            }
          }

          // Get the latest reaction to check if it's from someone else
          const reactionsArray = data.data.reactions || [];
          const latestReaction =
            reactionsArray.length > 0
              ? reactionsArray[reactionsArray.length - 1]
              : null;

          // Check if latest reaction is from someone other than current user
          let isReactionFromOtherUser = false;
          if (latestReaction && currentUser) {
            const reactionUserId =
              latestReaction?.userId?._id ||
              latestReaction?.userId?.id ||
              latestReaction?.userId ||
              latestReaction?.user?._id ||
              latestReaction?.user?.id ||
              latestReaction?.userInfo?.userId;
            isReactionFromOtherUser =
              reactionUserId &&
              reactionUserId !== currentUser._id &&
              reactionUserId !== currentUser.id;
          }

          // Update notification count if someone reacted to current user's message
          if (isCurrentUserMessage && isReactionFromOtherUser && currentUser) {
            try {
              await socketService.getUnreadNotificationCount({
                userId: currentUser._id || currentUser.id,
              });
            } catch (error) {
              console.error(
                "Failed to update notification count for reaction:",
                error
              );
            }

            // Refresh Activity/Notifications API to show latest notification
            window.dispatchEvent(new CustomEvent("refresh-notifications"));
          }

          // Transform backend reaction format to UI format
          // Backend: [{userId, userName, emoji, createdAt}, ...] - each user has only one reaction
          // UI: {emoji: count, ...} - count represents number of users who reacted with that emoji
          const reactionsMap = {};

          // Count unique users per emoji (WhatsApp-style: one reaction per user)
          reactionsArray.forEach((reaction) => {
            if (reaction.emoji) {
              reactionsMap[reaction.emoji] =
                (reactionsMap[reaction.emoji] || 0) + 1;
            }
          });

          // Process reactionsDetail array for hover tooltip
          const reactionsDetailArray = Array.isArray(data.data.reactions)
            ? data.data.reactions
                .filter(Boolean)
                .map((r) => {
                  const user = r.userId || r.user || {};
                  const info = user.userInfo || {};

                  // Get current user from store to compare
                  const isCurrentUser =
                    (user._id || user.id || info.userId) ===
                    (currentUser?._id || currentUser?.id);

                  let userName;
                  if (isCurrentUser) {
                    // For current user, use the current user's name from store
                    userName =
                      currentUser?.firstName && currentUser?.lastName
                        ? `${currentUser.firstName} ${currentUser.lastName}`.trim()
                        : currentUser?.firstName ||
                          currentUser?.username ||
                          currentUser?.email ||
                          "You";
                  } else {
                    // For other users, use the reaction data
                    userName =
                      (info.firstName && info.lastName
                        ? `${info.firstName} ${info.lastName}`.trim()
                        : info.firstName || info.lastName) ||
                      user.username ||
                      user.email ||
                      "User";
                  }

                  return {
                    userId: user._id || user.id || info.userId,
                    userName,
                    emoji: r.emoji,
                    createdAt: r.createdAt,
                    isCurrentUser, // Add flag to sort current user first
                  };
                })
                .sort((a, b) => {
                  // Sort current user reactions to the top
                  if (a.isCurrentUser && !b.isCurrentUser) return -1;
                  if (!a.isCurrentUser && b.isCurrentUser) return 1;
                  return 0;
                })
            : [];

          store.dispatch(
            updateMessageReactions({
              chatId: data.data.chatHeadId,
              messageId: data.data.messageId,
              reactions: reactionsMap,
              reactionsDetail: reactionsDetailArray,
            })
          );

          // Refresh message list after reaction update
          if (data.data.chatHeadId) {
            store.dispatch(loadMessages(data.data.chatHeadId));
          }
        }
      });

      // Listen for chat head deletion
      socketService.socket.on("delete_chatHead", (data) => {
        if (data.status) {
          // Remove the chat from local storage
          const savedChatList = localStorage.getItem("chatList");
          if (savedChatList) {
            try {
              const chatList = JSON.parse(savedChatList);
              // Note: We don't have the specific chatHeadId in the response,
              // so we'll rely on the UI components to handle local storage updates
              // This listener is mainly for logging and potential future enhancements
            } catch (error) {}
          }

          // Trigger chat list refresh event
          window.dispatchEvent(new Event("chat-list-updated"));

          // Dispatch a custom event for components to listen to
          window.dispatchEvent(
            new CustomEvent("chat-deleted", {
              detail: { success: true, message: data.message },
            })
          );
        } else {
          // Dispatch error event
          window.dispatchEvent(
            new CustomEvent("chat-deleted", {
              detail: { success: false, message: data.message },
            })
          );
        }
      });

      // Listen for user_status_updated event from backend (when users disconnect/connect)
      // Backend emits this event when a user's status changes (online/offline)
      if (!socketService.socket._userStatusListener) {
        socketService.socket._userStatusListener = true;
        socketService.socket.on("user_status_updated", (data) => {
          try {
            if (data && data.status && data.data) {
              const payload = {
                userId: data.data.userId,
                status: data.data.status || "offline",
                lastSeen: data.data.lastSeen || null,
                timestamp: data.data.timestamp || new Date().toISOString(),
              };

              // Update user status in Redux store
              store.dispatch(
                setUserStatus({
                  userId: payload.userId,
                  status: payload.status,
                  lastSeen: payload.lastSeen,
                  timestamp: payload.timestamp,
                })
              );

              // If it's the current user going offline, update current user status
              const currentUser = store.getState().socket.currentUser;
              if (
                currentUser &&
                (currentUser._id === payload.userId ||
                  currentUser.id === payload.userId)
              ) {
                store.dispatch(setCurrentUserStatus(payload.status));
              }
            }
          } catch (error) {
            console.error("Error handling user_status_updated event:", error);
          }
        });
      }
    }

    // Set current user as online locally when connected (no backend emit)
    if (socketService.isAuthenticated && socketService.currentUser) {
      store.dispatch(setCurrentUserStatus("online"));
      store.dispatch(
        setUserStatus({
          userId: socketService.currentUser._id,
          status: "online",
          lastSeen: null,
          timestamp: new Date().toISOString(),
        })
      );
    }
  }

  // Handle socket disconnection
  if (action.type === "socket/disconnect/fulfilled") {
    store.dispatch(
      updateConnectionStatus({
        isConnected: false,
        isAuthenticated: false,
        currentUser: null,
        socketId: null,
      })
    );
  }

  // Handle login - ensure socket reconnects with new user
  if (action.type === "auth/login/fulfilled") {
    // Get fresh user from action payload
    const newUser = action.payload?.user;
    if (newUser) {
      // Update socket state with new user immediately
      // The socket will reconnect via globalSocketManager, but we update state here
      // to ensure components get the correct currentUser right away
      const currentSocketState = store.getState().socket;
      if (currentSocketState.isConnected && socketService.currentUser) {
        // If socket is connected but user changed, update currentUser
        const currentUserId =
          socketService.currentUser._id || socketService.currentUser.id;
        const newUserId = newUser._id || newUser.id;
        if (currentUserId !== newUserId) {
          // User changed, socket will reconnect via socketService.connect() check
          // But update state immediately
          store.dispatch(
            updateConnectionStatus({
              isConnected: currentSocketState.isConnected,
              isAuthenticated: currentSocketState.isAuthenticated,
              currentUser: newUser, // Use new user from login
              socketId: currentSocketState.socketId,
            })
          );
        }
      }
    }
  }

  // Handle logout - clear all data and disconnect socket
  if (action.type === "auth/logout" || action.type === "auth/clearAuth") {
    // Disconnect socket and clear socket state
    store.dispatch(disconnectSocket());
    // Clear user statuses
    store.dispatch({ type: "userStatus/clearAllStatuses" });
    // Clear chat data
    store.dispatch({ type: "chat/clearAllChatData" });
    // Explicitly clear currentUser in socket state
    store.dispatch(
      updateConnectionStatus({
        isConnected: false,
        isAuthenticated: false,
        currentUser: null,
        socketId: null,
      })
    );
  }

  return result;
};

// Action creators for socket integration
export const connectSocket = (socketService) => ({
  type: "socket/connect",
  payload: socketService,
});

// Note: disconnectSocket is imported from socketSlice, not exported here to avoid conflicts
