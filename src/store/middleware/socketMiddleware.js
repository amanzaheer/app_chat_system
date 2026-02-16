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
export const socketMiddleware = (store) => (next) => (action) => {
  const result = next(action);
  if (action.type === "socket/connect/fulfilled") {
    store.dispatch(
      updateConnectionStatus({
        isConnected: socketService.isConnected,
        isAuthenticated: socketService.isAuthenticated,
        currentUser: socketService.currentUser,
        socketId: socketService.socket?.id,
      })
    );
    if (socketService.socket && !socketService.socket._reduxListenersSet) {
      socketService.socket._reduxListenersSet = true;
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
      socketService.socket.on("new_message", (data) => {
        if (data.status && data.data) {
          const incomingMessage = data.data;
          const lower = (incomingMessage.message || "").toLowerCase();
          const isSystem =
            incomingMessage.messageType === 99 ||
            (lower.includes("created") && lower.includes("group"));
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

          let replyToData = null;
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

          const inferUrl =
            incomingMessage.messageType === 2 &&
            typeof incomingMessage.message === "string" &&
            incomingMessage.message.startsWith("http");
          const inferredUrl = inferUrl ? incomingMessage.message : undefined;
          const lowerName = (inferredUrl || "").toLowerCase();
          const isImageUrl = /\.(png|jpg|jpeg|gif|webp)$/i.test(lowerName);

          let fileUrl = incomingMessage.fileUrl || inferredUrl;
          let imageUrl =
            incomingMessage.imageUrl || (isImageUrl ? inferredUrl : undefined);

          if (incomingMessage.messageType === 2 && incomingMessage.fileData) {
            const fileData = incomingMessage.fileData;
            if (fileData.fileUrl) {
              fileUrl = fileData.fileUrl;
              if (
                fileData.fileCategory === "image" ||
                fileData.fileType?.startsWith("image/")
              ) {
                imageUrl = fileData.fileUrl;
              }
            }
          }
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
            return; 
          }
          const processedMessage = {
            _id: incomingMessage._id,
            id: incomingMessage._id, 
            text: incomingMessage.message, 
            message: incomingMessage.message,
            sender: senderId,
            senderId: senderId,
            senderName: senderName || "User", 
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
            isDeleted: false,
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
            fileUrl: fileUrl,
            imageUrl: imageUrl,
            fileType:
              incomingMessage.fileType || (isImageUrl ? "image/*" : undefined),
            ...(incomingMessage.messageType === 2 &&
              incomingMessage.fileData && {
                fileName: incomingMessage.fileData.fileName,
                fileSize: incomingMessage.fileData.fileSize,
                fileCategory: incomingMessage.fileData.fileCategory,
                fileIcon: incomingMessage.fileData.fileIcon,
              }),
            readBy: incomingMessage.readBy || [],
            deletedBy:
              Array.isArray(incomingMessage.deletedBy) &&
              incomingMessage.deletedBy.length > 0
                ? incomingMessage.deletedBy
                : [],
            createdAt: incomingMessage.createdAt || new Date().toISOString(),
            updatedAt: incomingMessage.updatedAt || new Date().toISOString(),
            isSystem,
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

      if (!socketService.socket._pollCreatedListener) {
        socketService.socket._pollCreatedListener = true;
        socketService.socket.on("poll_created", (data) => {
          console.log("📊 poll_created event received:", data);
          if (data?.poll && data?.message) {
            const { poll, message } = data;
            const chatHeadId = message.chatHeadId || poll.chatHeadId;
            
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

            const pollData = {
              title: poll.question,
              description: poll.description,
              type: poll.allowMultiple ? "multiple" : "single",
              options: poll.options.map(opt => opt.text || opt),
              pollId: poll._id || poll.id,
            };

            const processedMessage = {
              _id: message._id || message.id,
              id: message._id || message.id,
              message: poll.question,
              text: poll.question, 
              senderId: senderId,
              senderName: senderName,
              chatHeadId: chatHeadId,
              messageType: 14, 
              pollId: poll._id || poll.id,
              pollData: pollData, 
              pollOptions: (poll.options || []).map(opt => ({
                ...opt,
                voteCount: Math.max(0, opt.voteCount || 0), 
              })), 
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

      if (!socketService.socket._pollUpdatedListener) {
        socketService.socket._pollUpdatedListener = true;
        socketService.socket.on("poll_updated", (data) => {
          console.log("📊 poll_updated in middleware:", data);
          if (data?.pollId && data?.options) {
            const state = store.getState();
            const messages = state.chat.messages;
            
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
                const sanitizedOptions = data.options.map(opt => ({
                  ...opt,
                  voteCount: Math.max(0, opt.voteCount || 0), 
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

      socketService.socket.on("on_receive", (data) => {
        if (data.status && data.data) {
          const incomingMessage = data.data;
          const currentUser = store.getState().socket.currentUser;

          const senderIdRaw =
            (incomingMessage.senderId && incomingMessage.senderId._id) ||
            incomingMessage.senderId;
          if (currentUser && senderIdRaw === currentUser._id) {
            return; 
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
            return; 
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
            tags: incomingMessage.tags || [], 
            isEdited: incomingMessage.isEdited || false,
            editedAt: incomingMessage.editedAt || incomingMessage.updatedAt,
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
            fileUrl: incomingMessage.fileUrl || inferredUrl2,
            imageUrl:
              incomingMessage.imageUrl ||
              (isImageUrl2 ? inferredUrl2 : undefined),
            readBy: incomingMessage.readBy || [],
            deletedBy:
              Array.isArray(incomingMessage.deletedBy) &&
              incomingMessage.deletedBy.length > 0
                ? incomingMessage.deletedBy
                : [],
            createdAt: incomingMessage.createdAt || new Date().toISOString(),
            updatedAt: incomingMessage.updatedAt || new Date().toISOString(),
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

      socketService.socket.on("on_edit_message", (data) => {
        if (data.status && data.data) {
          const editedMessage = data.data;
          const chatHeadId = editedMessage.chatHeadId;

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

      socketService.socket.on("on_delete_message", (data) => {
        if (!data || !data.status || !data.data || !data.data.messageId) {
          console.warn("⚠️ Invalid on_delete_message event:", data);
          return;
        }

        const { messageId } = data.data;
        const messageText = data.message || "";

        const isDeleted = messageText.includes("deleted successfully");
        const isUndo =
          messageText.includes("undo successfully") ||
          messageText.includes("restored successfully");

        if (!isDeleted && !isUndo) {
          console.warn(
            "⚠️ on_delete_message event doesn't contain delete/undo indicator:",
            messageText
          );
          return;
        }

        const state = store.getState();
        const chatState = state.chat;

        for (const chatId in chatState.messages) {
          const chatMessages = chatState.messages[chatId];
          const messageIndex = chatMessages.findIndex(
            (msg) =>
              msg._id === messageId ||
              msg.id === messageId ||
              msg.messageId === messageId
          );

          if (messageIndex !== -1) {
           
            const updates = { isDeleted: isDeleted };
            if (data.data.updatedAt) {
              updates.updatedAt = data.data.updatedAt;
            } else if (isDeleted) {
              updates.updatedAt = new Date().toISOString();
            }

            store.dispatch(
              updateMessage({
                chatId,
                messageId,
                updates,
              })
            );
            break; 
          }
        }
      });

      socketService.socket.on("on_mention", async (data) => {
        console.log("📢 Mention notification received:", data);
        try {
          if (data.chatHeadId && data.messageId) {
            const currentUser = store.getState().socket.currentUser;

            if (!currentUser || data.senderId === currentUser._id) {
              return;
            }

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

            if (currentUser && currentUser._id) {
              try {
                await socketService.getUnreadNotificationCount({
                  userId: currentUser._id,
                });
              } catch (error) {
                console.error("Failed to update notification count:", error);
              }
            }

            window.dispatchEvent(new CustomEvent("refresh-notifications"));

            const activeChat = store.getState().chat.activeChat;
            if (activeChat === data.chatHeadId) {
              store.dispatch(loadMessages(data.chatHeadId));
            }
          }
        } catch (error) {
          console.error("Error handling mention notification:", error);
        }
      });

      socketService.socket.on("unread_notification_count", (data) => {
        if (data && data.status && data.data) {
          const { unreadCount } = data.data;
          console.log("🔔 Unread notification count updated:", unreadCount);

          window.dispatchEvent(
            new CustomEvent("unread-notification-count-updated", {
              detail: { count: unreadCount },
            })
          );
        }
      });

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

      socketService.socket.on("on_reaction", async (data) => {
        if (data.status && data.data) {
          const currentUser = store.getState().socket?.currentUser;

          
          const messageSenderId =
            data.data.senderId || data.data.messageSenderId;

          let isCurrentUserMessage = false;
          if (messageSenderId && currentUser) {
            isCurrentUserMessage =
              messageSenderId === currentUser._id ||
              messageSenderId === currentUser.id;
          } else if (data.data.chatHeadId && data.data.messageId) {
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

          const reactionsArray = data.data.reactions || [];
          const latestReaction =
            reactionsArray.length > 0
              ? reactionsArray[reactionsArray.length - 1]
              : null;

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
            window.dispatchEvent(new CustomEvent("refresh-notifications"));
          }
// presents number of users who reacted with that emoji
const reactionsMap = {};

reactionsArray.forEach((reaction) => {
  if (reaction.emoji) {
    reactionsMap[reaction.emoji] =
      (reactionsMap[reaction.emoji] || 0) + 1;
  }
});

          const reactionsDetailArray = Array.isArray(data.data.reactions)
            ? data.data.reactions
                .filter(Boolean)
                .map((r) => {
                  const user = r.userId || r.user || {};
                  const info = user.userInfo || {};

                  const isCurrentUser =
                    (user._id || user.id || info.userId) ===
                    (currentUser?._id || currentUser?.id);

                  let userName;
                  if (isCurrentUser) {
                    userName =
                      currentUser?.firstName && currentUser?.lastName
                        ? `${currentUser.firstName} ${currentUser.lastName}`.trim()
                        : currentUser?.firstName ||
                          currentUser?.username ||
                          currentUser?.email ||
                          "You";
                  } else {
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
                    isCurrentUser, 
                  };
                })
                .sort((a, b) => {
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

          if (data.data.chatHeadId) {
            store.dispatch(loadMessages(data.data.chatHeadId));
          }
        }
      });

      socketService.socket.on("delete_chatHead", (data) => {
        if (data.status) {
          const savedChatList = localStorage.getItem("chatList");
          if (savedChatList) {
            try {
              const chatList = JSON.parse(savedChatList);
            
            } catch (error) {}
          }

          window.dispatchEvent(new Event("chat-list-updated"));

          window.dispatchEvent(
            new CustomEvent("chat-deleted", {
              detail: { success: true, message: data.message },
            })
          );
        } else {
          window.dispatchEvent(
            new CustomEvent("chat-deleted", {
              detail: { success: false, message: data.message },
            })
          );
        }
      });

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

              store.dispatch(
                setUserStatus({
                  userId: payload.userId,
                  status: payload.status,
                  lastSeen: payload.lastSeen,
                  timestamp: payload.timestamp,
                })
              );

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

  if (action.type === "auth/login/fulfilled") {
    const newUser = action.payload?.user;
    if (newUser) {
      const currentSocketState = store.getState().socket;
      if (currentSocketState.isConnected && socketService.currentUser) {
        const currentUserId =
          socketService.currentUser._id || socketService.currentUser.id;
        const newUserId = newUser._id || newUser.id;
        if (currentUserId !== newUserId) {
          store.dispatch(
            updateConnectionStatus({
              isConnected: currentSocketState.isConnected,
              isAuthenticated: currentSocketState.isAuthenticated,
              currentUser: newUser, 
              socketId: currentSocketState.socketId,
            })
          );
        }
      }
    }
  }

  if (action.type === "auth/logout" || action.type === "auth/clearAuth") {
    store.dispatch(disconnectSocket());
    store.dispatch({ type: "userStatus/clearAllStatuses" });
    store.dispatch({ type: "chat/clearAllChatData" });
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

export const connectSocket = (socketService) => ({
  type: "socket/connect",
  payload: socketService,
});

