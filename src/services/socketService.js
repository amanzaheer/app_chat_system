import { io } from "socket.io-client";

class SocketService {
  constructor() {
    this.socket = null;
    this.isConnected = false;
    this.isAuthenticated = false;
    this.currentUser = null;
    this.userStatuses = {}; // Store user online/offline statuses
    this.statusCallbacks = []; // Callbacks for status updates
    this.incomingCallListeners = [];
  }

  // Initialize socket connection after login
  connect() {
    const user = JSON.parse(localStorage.getItem("user") || "{}");
    const token = localStorage.getItem("token");

    if (!token || !user._id) {
      console.log("❌ No token or user found, cannot connect socket");
      return Promise.reject(new Error("No token or user found"));
    }

    // Check if user changed - if socket is connected but user ID is different, disconnect and reconnect
    if (this.socket && this.socket.connected && this.currentUser) {
      const currentUserId = this.currentUser._id || this.currentUser.id;
      const newUserId = user._id || user.id;

      if (currentUserId && newUserId && currentUserId !== newUserId) {
        console.log(
          "🔄 User changed, disconnecting old socket and reconnecting..."
        );
        this.disconnect();
        // Continue to reconnect below
      } else if (currentUserId === newUserId) {
        console.log(
          "✅ SocketService: Already connected with same user, returning..."
        );
        return Promise.resolve();
      }
    }

    // If already connected with same user, return immediately
    if (this.socket && this.socket.connected) {
      console.log("✅ SocketService: Already connected, returning...");
      return Promise.resolve();
    }

    // If socket exists but not connected, disconnect it first
    if (this.socket && !this.socket.connected) {
      console.log("🧹 SocketService: Disconnecting old socket...");
      this.socket.disconnect();
    }

    console.log("🔌 Initializing socket connection from Dashboard...");

    return new Promise((resolve, reject) => {
      const socketUrl =
        import.meta.env.VITE_SOCKET_URL || "https://dev_api.replyway.com/";

      // Get origin from URL
      const origin = window.location.origin;
      const parseUrl = new URL(origin);
      const hostname = parseUrl.hostname;

      // Prepare extra headers based on origin
      // Note: socket.io-client uses 'extraHeaders' not 'headers'
      // extraHeaders only works reliably with polling transport
      const extraHeaders = {};
      if (
        hostname === "localhost" ||
        hostname === "localhost:5173" ||
        hostname.includes("localhost")
      ) {
        // For localhost: send Custom-Origin with actual domain
        // Backend checks both "custom-origin" and "Custom-Origin" (case-insensitive)
        // Only set one to avoid duplication
        extraHeaders["Custom-Origin"] = "https://dev.replyway.com";
      } else {
        // For non-localhost: send origin header
        extraHeaders["origin"] = origin;
      }

      // For localhost, use polling transport to ensure custom headers are sent
      // WebSocket cannot send custom headers, so polling is required
      const transports =
        hostname === "localhost" ||
        hostname === "localhost:5173" ||
        hostname.includes("localhost")
          ? ["polling"]
          : ["websocket", "polling"];

      this.socket = io(socketUrl, {
        transports: transports,
        query: { token },
        extraHeaders: extraHeaders,
      });

      this.socket.on("connect", () => {
        console.log("✅ Socket connected to backend");
        this.isConnected = true;
      });

      this.socket.on("connection", (data) => {
        console.log("📡 Backend connection response:", data);
        if (data.status) {
          this.currentUser = data.data;
          this.isAuthenticated = true;
          console.log("✅ User authenticated successfully");

          // Fetch unread notification count after successful authentication
          const userId =
            this.currentUser?._id ||
            this.currentUser?.id ||
            user._id ||
            user.id;
          if (userId) {
            // Call getUnreadNotificationCount after a short delay to ensure socket is fully ready
            setTimeout(() => {
              this.getUnreadNotificationCount({ userId }).catch((error) => {
                console.error(
                  "Failed to fetch unread notification count on login:",
                  error
                );
                // Don't reject the connection promise if notification count fails
              });
            }, 500);
          }

          // Dispatch custom event for components to listen to
          try {
            window.dispatchEvent(
              new CustomEvent("socket-authenticated", {
                detail: { user: this.currentUser, userId },
              })
            );
          } catch (e) {
            console.error("Failed to dispatch socket-authenticated event:", e);
          }

          resolve(data);
        } else {
          console.error("❌ Authentication failed:", data.message);
          this.isAuthenticated = false;
          reject(new Error(data.message));
        }
      });

      // Listen for incoming call notifications from backend
      this.socket.on("incoming_call", (payload) => {
        console.log(
          "📞 Incoming call payload------------------------ 1:",
          payload
        );
        try {
          console.log(
            "📞 Incoming call payload---------------------- 2:",
            payload
          );
          const callId = payload?.data?.callId;
          const chatName = payload?.data?.chatName;
          const callType = payload?.data?.callType;
          // Persist pending call for quick join per chat if backend supplies chatHead in message in future
          if (callId) {
            try {
              localStorage.setItem(
                "last_incoming_call",
                JSON.stringify(payload.data)
              );
            } catch {}
          }
          // Fan out to subscribers (UI can show toast/open modal)
          this.incomingCallListeners.forEach((cb) => {
            try {
              cb(payload);
            } catch (e) {
              console.error(e);
            }
          });
          // Also dispatch DOM event for non-subscribed consumers
          try {
            window.dispatchEvent(
              new CustomEvent("incoming-call", { detail: payload })
            );
          } catch {}
        } catch (e) {
          console.error("Failed to process incoming_call payload", e);
        }
      });

      this.socket.on("disconnect", (reason) => {
        console.log("🔌 Socket disconnected:", reason);
        this.isConnected = false;
        this.isAuthenticated = false;

        if (reason !== "io client disconnect") {
          setTimeout(() => {
            console.log("🔄 Attempting to reconnect...");
            this.connect().catch((err) => {
              console.error("❌ Reconnection failed:", err);
            });
          }, 3000);
        }
      });

      this.socket.on("connect_error", (err) => {
        console.error("❌ Socket connection error:", err);
        this.isConnected = false;
        this.isAuthenticated = false;
        reject(err);
      });

      // New: Backend provides other user's status in join_room response
      // Remove legacy user_status_updated channel usage
      this.socket.on("join_room", (data) => {
        try {
          if (data && data.status && data.data && data.data.userId) {
            const payload = {
              userId: data.data.userId,
              status: data.data.status || "offline",
              lastSeen: data.data.lastSeen || null,
              timestamp: new Date().toISOString(),
            };

            this.userStatuses[payload.userId] = {
              status: payload.status,
              lastSeen: payload.lastSeen,
              timestamp: payload.timestamp,
            };

            // Notify subscribers (e.g., Redux middleware)
            this.statusCallbacks.forEach((callback) => {
              try {
                callback(payload);
              } catch (error) {
                console.error("Error in status callback:", error);
              }
            });
          }
        } catch (e) {
          console.error("Failed to process join_room status payload:", e);
        }
      });

      // Listen for chat deletion events from other users
      this.socket.on("delete_chatHead", (data) => {
        console.log("📡 Received delete_chatHead event:", data);
        if (data && data.status) {
          // Dispatch a custom event to notify the UI components
          window.dispatchEvent(
            new CustomEvent("chat-deleted-by-other-user", {
              detail: {
                chatHeadId: data.chatHead_id || data.chatHeadId,
                success: data.status,
                message: data.message,
              },
            })
          );
          console.log("✅ Chat deletion event dispatched to UI");
        }
      });

      // Listen for message forward events (when messages are forwarded to chats)
      this.socket.on("on_forward", (data) => {
        console.log("📡 Received on_forward event:", data);
        try {
          if (data && data.status && data.data) {
            // Extract target chat heads from the response
            const targetChatHeads =
              data.data.targetChatHeads ||
              data.data.chatHeads ||
              data.data.chatHeadIds ||
              (Array.isArray(data.data) ? data.data : []);

            // Dispatch a custom event to notify the UI components
            window.dispatchEvent(
              new CustomEvent("message-forwarded", {
                detail: {
                  success: data.status,
                  targetChatHeads: Array.isArray(targetChatHeads)
                    ? targetChatHeads
                    : [],
                  messageId: data.data.messageId,
                  senderId: data.data.senderId,
                  forwardedMessage: data.data.message || data.data,
                },
              })
            );
            console.log("✅ Message forward event dispatched to UI:", {
              targetChatHeads,
            });
          }
        } catch (e) {
          console.error("❌ Failed to process on_forward event:", e);
        }
      });
    });
  }

  // Access chat function
  accessChat(otherUserId) {
    if (!this.socket || !this.isConnected) {
      return Promise.reject(new Error("Socket not connected"));
    }

    const user = JSON.parse(localStorage.getItem("user") || "{}");
    const authUserId = user._id;

    if (!authUserId) {
      return Promise.reject(new Error("No current user ID"));
    }

    console.log("🚪 Accessing chat with user:", otherUserId);

    return new Promise((resolve, reject) => {
      this.socket.emit("access_chat", {
        authId: authUserId,
        user_id: otherUserId,
      });

      this.socket.once("access_chat", (data) => {
        console.log("📡 Access chat response:", data);

        if (typeof data === "string" || (data && data._id)) {
          const chatHeadId = typeof data === "string" ? data : data._id;
          console.log("✅ Chat accessed successfully:", chatHeadId);
          resolve(chatHeadId);
        } else if (data && data.status === false) {
          reject(new Error(data.message || "Failed to access chat"));
        } else {
          reject(new Error("Failed to access chat"));
        }
      });
    });
  }

  // Join a chat room
  joinRoom(chatHeadId, userId) {
    if (!this.socket || !this.isConnected) {
      return Promise.reject(new Error("Socket not connected"));
    }

    console.log("🚪 Joining room:", { chatHeadId, userId });

    return new Promise((resolve, reject) => {
      this.socket.emit("join_room", {
        chatHeadId,
        userId,
      });

      this.socket.once("join_room", (data) => {
        console.log("📡 Join room response:", data);
        if (data && data.status) {
          console.log(
            "✅ Successfully joined room - user can now receive messages from other users in this chat head"
          );
          // Note: Global listener above will broadcast status to subscribers
          resolve(data);
        } else {
          console.error(
            "❌ Failed to join room:",
            data?.message || "Unknown error"
          );
          reject(new Error(data?.message || "Failed to join room"));
        }
      });

      // Add timeout to prevent hanging
      setTimeout(() => {
        console.warn(
          "⚠️ Join room timeout - user may not be able to receive messages"
        );
        reject(new Error("Timeout while joining room"));
      }, 5000);
    });
  }

  // Send message in a chat
  sendMessage({
    senderId,
    chatHeadId,
    message,
    messageType = 1,
    fileData = null,
    replyTo = null,
    mentions = null,
  }) {
    if (!this.socket || !this.isConnected) {
      return Promise.reject(new Error("Socket not connected"));
    }

    console.log("📤 Sending message:", {
      senderId,
      chatHeadId,
      message,
      messageType,
      fileData,
      replyTo,
      mentions,
    });

    // Debug file data specifically
    if (fileData) {
      console.log("📤 File data being sent:", {
        fileUrl: fileData.fileUrl,
        fileName: fileData.fileName,
        fileType: fileData.fileType,
        fileCategory: fileData.fileCategory,
        imageUrl: fileData.imageUrl,
        storagePath: fileData.storagePath,
      });
    }

    // Debug mentions data
    if (mentions && mentions.length > 0) {
      console.log("📤 Mentions being sent:", mentions);
    }

    // CRITICAL: Console log payload for @everyone and @online mentions
    const hasEveryoneMention = mentions?.some((m) => m?.type === "everyone");
    const hasOnlineMention = mentions?.some((m) => m?.type === "online");
    const hasOfflineMention = mentions?.some((m) => m?.type === "offline");

    const socketPayload = {
      senderId,
      chatHeadId,
      message,
      messageType,
      fileData,
      replyTo,
      mentions: mentions || [], // Always send as array (empty if no mentions)
    };

    if (hasEveryoneMention) {
      const everyoneMentions = mentions.filter((m) => m?.type === "everyone");
      console.log("🔵 @EVERYONE Socket Payload (send_message):", {
        event: "send_message",
        payload: socketPayload,
        everyoneMentions: everyoneMentions,
        everyoneCount: everyoneMentions.length,
        allUserIds: everyoneMentions.map((m) => m.userId),
      });
    }

    if (hasOnlineMention) {
      const onlineMentions = mentions.filter((m) => m?.type === "online");
      console.log("🟢 @ONLINE Socket Payload (send_message):", {
        event: "send_message",
        payload: socketPayload,
        onlineMentions: onlineMentions,
        onlineCount: onlineMentions.length,
        allUserIds: onlineMentions.map((m) => m.userId),
      });
    }

    if (hasOfflineMention) {
      const offlineMentions = mentions.filter((m) => m?.type === "offline");
      console.log("⚫ @OFFLINE Socket Payload (send_message):", {
        event: "send_message",
        payload: socketPayload,
        offlineMentions: offlineMentions,
        offlineCount: offlineMentions.length,
        allUserIds: offlineMentions.map((m) => m.userId),
      });
    }

    return new Promise((resolve, reject) => {
      this.socket.emit("send_message", socketPayload);

      // Backend now emits 'on_receive' as the acknowledgement for send_message
      this.socket.once("on_receive", (data) => {
        console.log("📡 Send message response:", data);

        // Debug the response data structure
        if (data && data.data) {
          console.log("📡 Response data structure:", {
            messageType: data.data.messageType,
            fileUrl: data.data.fileUrl,
            fileName: data.data.fileName,
            fileType: data.data.fileType,
            fileCategory: data.data.fileCategory,
            imageUrl: data.data.imageUrl,
            storagePath: data.data.storagePath,
          });
        }

        if (data && data.status) {
          console.log(
            "✅ Message sent successfully - other users in the same chat head will receive it"
          );
          resolve(data);
        } else {
          console.error(
            "❌ Failed to send message:",
            data?.message || "Unknown error"
          );
          reject(new Error(data?.message || "Failed to send message"));
        }
      });

      // Add timeout to prevent hanging
      setTimeout(() => {
        console.warn("⚠️ Send message timeout");
        reject(new Error("Timeout while sending message"));
      }, 10000);
    });
  }

  // Send reply message in a chat
  sendReplyMessage({
    senderId,
    chatHeadId,
    message,
    messageType = 1,
    replyTo,
    mentions = null,
  }) {
    if (!this.socket || !this.isConnected) {
      return Promise.reject(new Error("Socket not connected"));
    }

    console.log("📤 Sending reply message:", {
      senderId,
      chatHeadId,
      message,
      messageType,
      replyTo,
      mentions,
    });

    return new Promise((resolve, reject) => {
      this.socket.emit("reply_message", {
        senderId,
        chatHeadId,
        message,
        messageType,
        replyTo,
        mentions: mentions || [], // Always send as array (required by backend, empty if no mentions)
      });

      // Backend now emits 'on_receive' as the acknowledgement for reply_message
      // We distinguish reply responses by checking for replyToMessage in the response data
      const handleResponse = (data) => {
        // Check if this response is for our reply (has replyToMessage field)
        const isReplyResponse =
          data?.data?.replyToMessage ||
          (data?.data?.replyTo && data?.data?.replyTo === replyTo);

        if (isReplyResponse) {
          this.socket.off("on_receive", handleResponse);
          console.log("📡 Reply message response:", data);
          if (data && data.status) {
            console.log(
              "✅ Reply message sent successfully - other users in the same chat head will receive it"
            );
            resolve(data);
          } else {
            console.error(
              "❌ Failed to send reply message:",
              data?.message || "Unknown error"
            );
            reject(new Error(data?.message || "Failed to send reply message"));
          }
        }
      };

      this.socket.on("on_receive", handleResponse);

      // Add timeout to prevent hanging
      setTimeout(() => {
        this.socket.off("on_receive", handleResponse);
        console.warn("⚠️ Reply message timeout");
        reject(new Error("Timeout while sending reply message"));
      }, 10000);
    });
  }

  // Update user online status (deprecated - backend no longer uses this)
  // Keep a no-op/local update to avoid breaking callers; do not emit
  updateOnlineStatus(status) {
    const user = JSON.parse(localStorage.getItem("user") || "{}");
    const userId = user._id;
    if (!userId) {
      return Promise.reject(new Error("No current user ID"));
    }
    // Update only local cache for current user
    this.userStatuses[userId] = {
      status: status,
      lastSeen: null,
      timestamp: new Date().toISOString(),
    };
    return Promise.resolve({
      status: true,
      message: "Local status updated",
      data: {
        userId,
        status,
        lastSeen: null,
        timestamp: new Date().toISOString(),
      },
    });
  }

  // Get user status
  getUserStatus(userId) {
    return (
      this.userStatuses[userId] || {
        status: "offline",
        lastSeen: null,
        timestamp: null,
      }
    );
  }

  // Fetch all users' statuses from server
  fetchAllUsersStatus() {
    if (!this.socket || !this.isConnected) {
      return Promise.reject(new Error("Socket not connected"));
    }

    console.log("📡 Fetching all users' statuses from server...");

    return new Promise((resolve, reject) => {
      this.socket.emit("get_all_users_status");

      this.socket.once("all_users_status", (data) => {
        console.log("📡 All users status response:", data);
        if (data.status) {
          // Update local statuses
          if (data.data && Array.isArray(data.data)) {
            data.data.forEach((userStatus) => {
              this.userStatuses[userStatus.userId] = {
                status: userStatus.status,
                lastSeen: userStatus.lastSeen,
                timestamp: userStatus.timestamp,
              };
            });
          }
          resolve(data.data || []);
        } else {
          reject(new Error(data.message || "Failed to fetch users status"));
        }
      });

      // Timeout after 10 seconds
      setTimeout(() => {
        reject(new Error("Timeout while fetching users status"));
      }, 10000);
    });
  }

  // Subscribe to status updates
  onStatusUpdate(callback) {
    this.statusCallbacks.push(callback);
    return () => {
      const index = this.statusCallbacks.indexOf(callback);
      if (index > -1) {
        this.statusCallbacks.splice(index, 1);
      }
    };
  }

  // Get connection status
  getStatus() {
    return {
      isConnected: this.isConnected,
      isAuthenticated: this.isAuthenticated,
      socketId: this.socket?.id,
      currentUser: this.currentUser,
    };
  }

  // Send message reaction
  sendMessageReaction(messageId, senderId, emoji) {
    if (!this.socket || !this.isConnected) {
      return Promise.reject(new Error("Socket not connected"));
    }

    console.log("😀 Sending message reaction:", { messageId, senderId, emoji });

    return new Promise((resolve, reject) => {
      this.socket.emit("message_reaction", {
        messageId,
        senderId,
        emoji,
      });

      this.socket.once("on_reaction", (data) => {
        console.log("📡 Message reaction response:", data);
        if (data && data.status) {
          console.log("✅ Message reaction sent successfully");
          resolve(data);
        } else {
          console.error(
            "❌ Failed to send message reaction:",
            data?.message || "Unknown error"
          );
          reject(new Error(data?.message || "Failed to send message reaction"));
        }
      });

      // Add timeout to prevent hanging
      setTimeout(() => {
        console.warn("⚠️ Message reaction timeout");
        reject(new Error("Timeout while sending message reaction"));
      }, 5000);
    });
  }

  // Delete chat head or exit group
  deleteChatHead(chatHeadId) {
    if (!this.socket || !this.isConnected) {
      return Promise.reject(new Error("Socket not connected"));
    }

    const user = JSON.parse(localStorage.getItem("user") || "{}");
    let authId = user?._id || user?.id;

    // Fallback: try to get authId from currentUser if available
    if (!authId && this.currentUser) {
      authId = this.currentUser._id || this.currentUser.id;
    }

    console.log("🔍 Debug deleteChatHead:", {
      chatHeadId,
      user,
      authId,
      currentUser: this.currentUser,
      hasSocket: !!this.socket,
      isConnected: this.isConnected,
    });

    if (!chatHeadId || !authId) {
      console.error("❌ Missing required parameters:", {
        chatHeadId,
        authId,
        user,
        currentUser: this.currentUser,
        localStorageUser: localStorage.getItem("user"),
      });
      return Promise.reject(new Error("Missing chatHeadId or authId"));
    }

    // Room id format per spec: paxTravel_<chatHeadId>_room
    const roomId = `paxTravel_${chatHeadId}_room`;

    console.log("🗑️ Deleting chat head:", { chatHeadId, authId, roomId });

    return new Promise((resolve) => {
      const done = (data) => {
        console.log("📡 delete_chatHead response:", data);

        // Clean up listeners to prevent memory leaks
        this.socket.off("delete_chatHead", done);
        this.socket.off("chat_head_deleted", done);
        this.socket.off("chatHead_deleted", done);

        if (data && data.status) {
          console.log("✅ Chat head deleted successfully on backend");
          // Emit a DOM event so sidebars can remove the chat head immediately
          try {
            window.dispatchEvent(
              new CustomEvent("chat-head-deleted", {
                detail: { chatHeadId },
              })
            );
          } catch {}
          return resolve(data);
        }

        console.error("❌ Backend deletion failed:", data?.message);
        return resolve({
          status: false,
          message: data?.message || "Failed to delete chat head",
        });
      };

      console.log("📤 Emitting delete_chatHead event:", {
        chatHead_id: chatHeadId,
        authId,
        roomId,
      });

      this.socket.emit("delete_chatHead", {
        chatHead_id: chatHeadId,
        authId,
        roomId,
      });

      // Listen for the response - backend emits back on the same event name
      this.socket.once("delete_chatHead", done);
      this.socket.once("chat_head_deleted", done);
      this.socket.once("chatHead_deleted", done);

      // Timeout after 10 seconds
      setTimeout(() => {
        console.warn("⚠️ delete_chatHead timeout - cleaning up listeners");

        // Clean up listeners on timeout
        this.socket.off("delete_chatHead", done);
        this.socket.off("chat_head_deleted", done);
        this.socket.off("chatHead_deleted", done);

        resolve({ status: false, message: "Timeout while deleting chat head" });
      }, 10000);
    });
  }

  // Block a user (one-to-one)
  blockUser(targetUserId) {
    if (!this.socket || !this.isConnected) {
      return Promise.reject(new Error("Socket not connected"));
    }

    const user = JSON.parse(localStorage.getItem("user") || "{}");
    const authId = user._id;
    if (!authId || !targetUserId) {
      return Promise.reject(new Error("Missing user id(s)"));
    }

    console.log("🚫 Blocking user:", { authId, targetUserId });

    return new Promise((resolve) => {
      const done = (data) => {
        console.log("📡 Block user response:", data);
        if (data && data.status) return resolve(data);
        return resolve({
          status: false,
          message: data?.message || "Failed to block user",
        });
      };

      this.socket.emit("block_user", { authId, user_id: targetUserId });

      this.socket.once("block_user", done);
      this.socket.once("block_user_response", done);
      this.socket.once("user_blocked", done);

      setTimeout(() => {
        console.warn("⚠️ Block user timeout");
        resolve({ status: false, message: "Timeout while blocking user" });
      }, 8000);
    });
  }

  // Unblock a user (one-to-one)
  unblockUser(targetUserId) {
    if (!this.socket || !this.isConnected) {
      return Promise.reject(new Error("Socket not connected"));
    }

    const user = JSON.parse(localStorage.getItem("user") || "{}");
    const authId = user._id;
    if (!authId || !targetUserId) {
      return Promise.reject(new Error("Missing user id(s)"));
    }

    console.log("✅ Unblocking user:", { authId, targetUserId });

    return new Promise((resolve) => {
      const done = (data) => {
        console.log("📡 Unblock user response:", data);
        if (data && data.status) return resolve(data);
        return resolve({
          status: false,
          message: data?.message || "Failed to unblock user",
        });
      };

      this.socket.emit("block_unblock", { authId, user_id: targetUserId });

      this.socket.once("block_unblock", done);
      this.socket.once("block_unblock_response", done);
      this.socket.once("user_unblocked", done);

      setTimeout(() => {
        console.warn("⚠️ Unblock user timeout");
        resolve({ status: false, message: "Timeout while unblocking user" });
      }, 8000);
    });
  }

  // Forward message to multiple chat heads
  forwardMessage({ messageId, senderId, targetChatHeads }) {
    if (!this.socket || !this.isConnected) {
      return Promise.reject(new Error("Socket not connected"));
    }

    if (
      !messageId ||
      !senderId ||
      !Array.isArray(targetChatHeads) ||
      targetChatHeads.length === 0
    ) {
      return Promise.reject(
        new Error("Missing messageId, senderId or targetChatHeads")
      );
    }

    console.log("📤 Forwarding message:", {
      messageId,
      senderId,
      targetChatHeadsCount: targetChatHeads.length,
    });

    return new Promise((resolve, reject) => {
      this.socket.emit("forward_message", {
        messageId,
        senderId,
        targetChatHeads,
      });

      const onForward = (data) => {
        console.log("📡 on_forward response:", data);
        if (data && data.status) return resolve(data);
        return reject(new Error(data?.message || "Failed to forward message"));
      };

      this.socket.once("on_forward", onForward);

      setTimeout(() => {
        this.socket.off("on_forward", onForward);
        reject(new Error("Timeout while forwarding message"));
      }, 15000);
    });
  }

  // Edit a message
  editMessage({ messageId, userId, chatHeadId, newContent, mentions }) {
    if (!this.socket || !this.isConnected) {
      return Promise.reject(new Error("Socket not connected"));
    }

    if (!messageId || !userId || !chatHeadId || !newContent) {
      return Promise.reject(
        new Error("Missing messageId, userId, chatHeadId, or newContent")
      );
    }

    console.log("✏️ Editing message:", {
      messageId,
      userId,
      chatHeadId,
      newContent,
      mentionsCount: mentions?.length || 0,
    });

    return new Promise((resolve, reject) => {
      this.socket.emit("edit_message", {
        messageId,
        userId,
        chatHeadId,
        newContent,
        mentions: mentions || [], // Always send as array (empty if no mentions)
      });

      const onEditMessage = (data) => {
        console.log("📡 on_edit_message response:", data);
        if (data && data.status) {
          console.log("✅ Message edited successfully");
          resolve(data);
        } else {
          console.error(
            "❌ Failed to edit message:",
            data?.message || "Unknown error"
          );
          reject(new Error(data?.message || "Failed to edit message"));
        }
      };

      this.socket.once("on_edit_message", onEditMessage);

      setTimeout(() => {
        this.socket.off("on_edit_message", onEditMessage);
        reject(new Error("Timeout while editing message"));
      }, 10000);
    });
  }

  // Delete a message (or undo deletion)
  deleteMessage({ messageId, userId, chatHeadId, isDelete = "true" }) {
    if (!this.socket || !this.isConnected) {
      return Promise.reject(new Error("Socket not connected"));
    }

    if (!messageId || !userId || !chatHeadId) {
      return Promise.reject(
        new Error("Missing messageId, userId, or chatHeadId")
      );
    }

    console.log("🗑️ Deleting message:", {
      messageId,
      userId,
      chatHeadId,
      isDelete,
    });

    return new Promise((resolve, reject) => {
      this.socket.emit("delete_message", {
        messageId,
        userId,
        chatHeadId,
        isDelete: String(isDelete), // Backend expects string "true" or "false"
      });

      const onDeleteMessage = (data) => {
        console.log("📡 on_delete_message response:", data);
        if (data && data.status) {
          console.log("✅ Message deleted/undone successfully");
          resolve(data);
        } else {
          console.error(
            "❌ Failed to delete message:",
            data?.message || "Unknown error"
          );
          reject(new Error(data?.message || "Failed to delete message"));
        }
      };

      this.socket.once("on_delete_message", onDeleteMessage);

      setTimeout(() => {
        this.socket.off("on_delete_message", onDeleteMessage);
        reject(new Error("Timeout while deleting message"));
      }, 10000);
    });
  }

  // Get unread notification count
  getUnreadNotificationCount({ userId }) {
    if (!this.socket || !this.isConnected) {
      return Promise.reject(new Error("Socket not connected"));
    }

    if (!userId) {
      return Promise.reject(new Error("Missing userId"));
    }

    console.log("🔔 Fetching unread notification count:", { userId });

    return new Promise((resolve, reject) => {
      this.socket.emit("unread_notification_count", { userId });

      const onUnreadCount = (data) => {
        console.log("📡 unread_notification_count response:", data);
        if (data && data.status && data.data) {
          console.log(
            "✅ Unread notification count retrieved:",
            data.data.unreadCount
          );
          resolve(data);
        } else {
          console.error(
            "❌ Failed to get unread count:",
            data?.message || "Unknown error"
          );
          reject(new Error(data?.message || "Failed to get unread count"));
        }
      };

      this.socket.once("unread_notification_count", onUnreadCount);

      setTimeout(() => {
        this.socket.off("unread_notification_count", onUnreadCount);
        reject(new Error("Timeout while fetching unread notification count"));
      }, 10000);
    });
  }

  // Accept a chat request via socket
  acceptChatRequest(chatHeadId) {
    if (!this.socket || !this.isConnected) {
      return Promise.reject(new Error("Socket not connected"));
    }

    const user = JSON.parse(localStorage.getItem("user") || "{}");
    const userId = user?._id || user?.id;

    console.log("📡 Accepting chat request via socket:", {
      chatHeadId,
      userId,
    });

    if (!chatHeadId || !userId) {
      console.error("❌ Missing required parameters:", { chatHeadId, userId });
      return Promise.reject(new Error("Missing chatHeadId or userId"));
    }

    return new Promise((resolve) => {
      console.log("📤 Emitting accept_new_request event:", {
        chatHeadId,
        userId,
      });

      // Emit the event to backend
      this.socket.emit("accept_new_request", {
        chatHeadId,
        userId,
      });

      // Since backend doesn't emit a response, we'll assume success after a short delay
      // The backend processes the request and updates the database
      setTimeout(() => {
        console.log("✅ Chat request acceptance sent to backend");
        resolve({
          status: true,
          message: "Chat request accepted successfully",
          data: {
            chatHeadId: chatHeadId,
            accepted: true,
          },
        });
      }, 1000); // Short delay to allow backend processing
    });
  }

  // ===== LiveKit Call: Start (socket) =====
  startCall({ chatHeadId, callType = "audio" }) {
    if (!this.socket || !this.isConnected) {
      return Promise.reject(new Error("Socket not connected"));
    }
    if (!chatHeadId) {
      return Promise.reject(new Error("chatHeadId is required"));
    }
    if (!["audio", "video"].includes(callType)) {
      return Promise.reject(new Error("callType must be 'audio' or 'video'"));
    }

    // Get current user ID (robustly)
    let currentUserId = this.currentUser?._id || this.currentUser?.id;
    if (!currentUserId) {
      try {
        const raw = localStorage.getItem("user");
        const parsed = (raw ? JSON.parse(raw) : {}) || {};
        currentUserId = parsed._id || parsed.id;
      } catch {}
    }
    if (!currentUserId) {
      return Promise.reject(new Error("Current user ID not found"));
    }

    console.log("📤 Emitting startCall:", {
      chatHeadId,
      callType,
      currentUserId,
    });
    return new Promise((resolve, reject) => {
      // Prefer server push event (call_started); keep ack as fallback
      const onStarted = (data) => {
        try {
          this.socket.off("call_error", onError);
          if (data?.status) return resolve(data.data || data);
          return reject(new Error(data?.message || "Failed to start call"));
        } catch (e) {
          return reject(new Error("Malformed call_started response"));
        }
      };
      const onError = (err) => {
        this.socket.off("call_started", onStarted);
        reject(new Error(err?.message || "Call error"));
      };
      this.socket.once("call_started", onStarted);
      this.socket.once("call_error", onError);

      this.socket
        .timeout(15000)
        .emit(
          "startCall",
          { chatHeadId, callType, initiatedBy: currentUserId },
          (response) => {
            // Fallback if server uses ack style
            try {
              if (response?.success || response?.status) {
                this.socket.off("call_started", onStarted);
                this.socket.off("call_error", onError);
                return resolve(response.data || response);
              }
              // otherwise, wait for push events
            } catch {}
          }
        );

      // Safety timeout
      setTimeout(() => {
        this.socket.off("call_started", onStarted);
        this.socket.off("call_error", onError);
        reject(new Error("Timeout while starting call"));
      }, 20000);
    });
  }

  // Subscribe to incoming_call push notifications from server
  onIncomingCall(callback) {
    if (typeof callback === "function") {
      this.incomingCallListeners.push(callback);
      return () => {
        const idx = this.incomingCallListeners.indexOf(callback);
        if (idx > -1) this.incomingCallListeners.splice(idx, 1);
      };
    }
    return () => {};
  }

  // ===== LiveKit Call: Join (socket) =====
  joinCall(callId) {
    if (!this.socket || !this.isConnected) {
      return Promise.reject(new Error("Socket not connected"));
    }
    if (!callId) return Promise.reject(new Error("callId is required"));

    // Get current user ID (robustly)
    let currentUserId = this.currentUser?._id || this.currentUser?.id;
    if (!currentUserId) {
      try {
        const raw = localStorage.getItem("user");
        const parsed = (raw ? JSON.parse(raw) : {}) || {};
        currentUserId = parsed._id || parsed.id;
      } catch {}
    }
    if (!currentUserId) {
      return Promise.reject(new Error("Current user ID not found"));
    }

    console.log("📤 Emitting joinCall:", { callId, currentUserId });
    return new Promise((resolve, reject) => {
      // Prefer server push event (call_joined); handle call_error
      const onJoined = (data) => {
        try {
          this.socket.off("call_error", onError);
          if (data?.status) return resolve(data.data || data);
          return reject(new Error(data?.message || "Failed to join call"));
        } catch (e) {
          return reject(new Error("Malformed call_joined response"));
        }
      };
      const onError = (err) => {
        this.socket.off("call_joined", onJoined);
        reject(new Error(err?.message || "Call error"));
      };
      this.socket.once("call_joined", onJoined);
      this.socket.once("call_error", onError);

      this.socket
        .timeout(15000)
        .emit("joinCall", { callId, userId: currentUserId }, (response) => {
          // Fallback if server uses ack style
          try {
            if (response?.success || response?.status) {
              this.socket.off("call_joined", onJoined);
              this.socket.off("call_error", onError);
              return resolve(response.data || response);
            }
            // otherwise, wait for push events
          } catch {}
        });

      // Safety timeout
      setTimeout(() => {
        this.socket.off("call_joined", onJoined);
        this.socket.off("call_error", onError);
        reject(new Error("Timeout while joining call"));
      }, 20000);
    });
  }

  // ===== LiveKit Call: Leave (socket) =====
  // leaveCall(callId) {
  //   if (!this.socket || !this.isConnected) {
  //     return Promise.reject(new Error("Socket not connected"));
  //   }
  //   if (!callId) return Promise.reject(new Error("callId is required"));

  //   // Get current user ID (robustly)
  //   let currentUserId = this.currentUser?._id || this.currentUser?.id;
  //   if (!currentUserId) {
  //     try {
  //       const raw = localStorage.getItem("user");
  //       const parsed = (raw ? JSON.parse(raw) : {}) || {};
  //       currentUserId = parsed._id || parsed.id;
  //     } catch {}
  //   }
  //   if (!currentUserId) {
  //     return Promise.reject(new Error("Current user ID not found"));
  //   }

  //   console.log("📤 Emitting leaveCall:", { callId, userId: currentUserId });
  //   return new Promise((resolve, reject) => {
  //     // Listen for call_left (confirmation) and call_error
  //     const onLeft = (data) => {
  //       this.socket.off("call_error", onError);
  //       if (data?.status) {
  //         return resolve(data.data || data);
  //       }
  //       return reject(new Error(data?.message || "Failed to leave call"));
  //     };
  //     const onError = (err) => {
  //       this.socket.off("call_left", onLeft);
  //       reject(new Error(err?.message || "Call error"));
  //     };

  //     this.socket.once("call_left", onLeft);
  //     this.socket.once("call_error", onError);

  //     this.socket
  //       .timeout(15000)
  //       .emit("leaveCall", { callId, userId: currentUserId }, (response) => {
  //         // Fallback if server uses ack style
  //         try {
  //           if (response?.success || response?.status) {
  //             this.socket.off("call_left", onLeft);
  //             this.socket.off("call_error", onError);
  //             return resolve(response.data || response);
  //           }
  //           // otherwise, wait for push events
  //         } catch {}
  //       });

  //     // Safety timeout
  //     setTimeout(() => {
  //       this.socket.off("call_left", onLeft);
  //       this.socket.off("call_error", onError);
  //       reject(new Error("Timeout while leaving call"));
  //     }, 20000);
  //   });
  // }


  // ===== LiveKit Call: Leave (socket) =====
leaveCall(callId) {
  if (!this.socket || !this.isConnected) {
    return Promise.resolve(); // silently succeed
  }
  if (!callId) return Promise.resolve();

  let currentUserId =
    this.currentUser?._id ||
    this.currentUser?.id ||
    (() => {
      try {
        const u = JSON.parse(localStorage.getItem("user"));
        return u?._id || u?.id;
      } catch {
        return null;
      }
    })();

  if (!currentUserId) return Promise.resolve();

  console.log("📤 Emitting leaveCall:", { callId, userId: currentUserId });

  return new Promise((resolve) => {
    let done = false;

    const cleanup = () => {
      this.socket.off("call_left", onLeft);
      this.socket.off("call_error", onError);
    };

    const onLeft = (data) => {
      if (done) return;
      done = true;
      cleanup();
      resolve(data?.data || data);
    };

    const onError = () => {
      // Leaving should NEVER break UI
      if (done) return;
      done = true;
      cleanup();
      resolve();
    };

    this.socket.once("call_left", onLeft);
    this.socket.once("call_error", onError);

    this.socket.emit("leaveCall", {
      callId,
      userId: currentUserId,
    });

    // Safety fallback
    setTimeout(() => {
      if (!done) {
        done = true;
        cleanup();
        resolve();
      }
    }, 5000);
  });
}


  // ===== LiveKit Call: Listen for call ended by other participant =====
  onCallEnded(callback) {
    if (!this.socket || !this.isConnected) {
      console.warn("Socket not connected, cannot listen for call_ended");
      return () => {};
    }

    const handleCallEnded = (data) => {
      console.log("📞 Call ended by another participant:", data);
      if (callback && typeof callback === "function") {
        callback(data);
      }
    };

    this.socket.on("call_ended", handleCallEnded);

    // Return unsubscribe function
    return () => {
      this.socket.off("call_ended", handleCallEnded);
    };
  }

  // Get user details via socket event
  getUserDetail(userId) {
    if (!this.socket || !this.isConnected) {
      return Promise.reject(new Error("Socket not connected"));
    }

    if (!userId) {
      return Promise.reject(new Error("UserId is required"));
    }

    console.log("📡 Requesting user details for userId:", userId);

    return new Promise((resolve, reject) => {
      // Set up timeout
      const timeout = setTimeout(() => {
        this.socket.off("user_detail", handleUserDetail);
        this.socket.off("user_detail_error", handleError);
        reject(new Error("Timeout: User detail request timed out"));
      }, 10000); // 10 second timeout

      // Handle successful response
      const handleUserDetail = (data) => {
        if (data && data.status && data.code === 200 && data.data) {
          console.log("✅ User details received:", data);
          clearTimeout(timeout);
          this.socket.off("user_detail", handleUserDetail);
          this.socket.off("user_detail_error", handleError);
          resolve(data.data);
        }
      };

      // Handle error response
      const handleError = (data) => {
        console.error("❌ User detail error:", data);
        clearTimeout(timeout);
        this.socket.off("user_detail", handleUserDetail);
        this.socket.off("user_detail_error", handleError);
        reject(new Error(data?.message || "Failed to fetch user details"));
      };

      // Listen for responses
      this.socket.once("user_detail", handleUserDetail);
      this.socket.once("user_detail_error", handleError);

      // Emit the request
      this.socket.emit("user_detail", { userId });
    });
  }

  // Disconnect socket
  disconnect() {
    if (this.socket) {
      // Clear Redux listeners flag
      this.socket._reduxListenersSet = false;
      this.socket.disconnect();
      this.socket = null;
    }
    this.isConnected = false;
    this.isAuthenticated = false;
    this.currentUser = null;
    this.userStatuses = {};
    this.statusCallbacks = [];
  }

  // Reply to a message in thread
  replyMessageThread({
    senderId,
    chatHeadId,
    message,
    messageType = 1,
    replyTo,
    mentions = null,
    fileData = null, // Add fileData parameter (same as sendMessage)
  }) {
    if (!this.socket) {
      console.error("❌ Socket not initialized");
      return Promise.reject(new Error("Socket not initialized"));
    }

    if (!this.isConnected) {
      console.error("❌ Socket not connected");
      return Promise.reject(new Error("Socket not connected"));
    }

    console.log("📤 Sending thread reply message:", {
      senderId,
      chatHeadId,
      message,
      messageType,
      replyTo,
      mentions: mentions || [],
      hasFileData: !!fileData,
    });

    return new Promise((resolve, reject) => {
      // Emit the event
      try {
        this.socket.emit("reply_message_thread", {
          senderId,
          chatHeadId,
          message,
          messageType,
          replyTo,
          mentions: mentions || [], // Always send as array
          fileData: fileData || null, // Include fileData if provided (same as sendMessage)
        });

        if (fileData) {
          console.log("📤 File data being sent in thread reply:", {
            fileUrl: fileData.fileUrl,
            fileName: fileData.fileName,
            fileType: fileData.fileType,
            fileCategory: fileData.fileCategory,
            imageUrl: fileData.imageUrl,
            storagePath: fileData.storagePath,
          });
        }
        console.log("✅ Event 'reply_message_thread' emitted successfully");
      } catch (error) {
        console.error("❌ Error emitting reply_message_thread:", error);
        reject(new Error("Failed to emit reply_message_thread event"));
        return;
      }

      // Backend emits 'on_receive' as acknowledgement
      let timeoutId;
      const handleResponse = (data) => {
        console.log("📡 Received on_receive response:", data);

        // Check if this response is for our thread reply
        // Backend sends threadRootId in data.data.threadRootId
        const responseData = data?.data || {};
        const isThreadReplyResponse =
          responseData.threadRootId ||
          (responseData.replyTo && responseData.replyTo === replyTo) ||
          (responseData.replyToMessage &&
            responseData.replyToMessage._id === replyTo);

        if (isThreadReplyResponse) {
          clearTimeout(timeoutId);
          this.socket.off("on_receive", handleResponse);
          console.log("📡 Thread reply message response (matched):", data);
          if (data && data.status) {
            console.log("✅ Thread reply sent successfully");
            resolve(data);
          } else {
            console.error(
              "❌ Failed to send thread reply:",
              data?.message || "Unknown error"
            );
            reject(new Error(data?.message || "Failed to send thread reply"));
          }
        } else {
          console.log(
            "⏳ Waiting for thread reply response... (received other message)"
          );
        }
      };

      this.socket.on("on_receive", handleResponse);

      // Add timeout to prevent hanging
      timeoutId = setTimeout(() => {
        this.socket.off("on_receive", handleResponse);
        console.warn("⚠️ Thread reply message timeout after 10 seconds");
        reject(new Error("Timeout while sending thread reply"));
      }, 10000);
    });
  }

  // Get thread messages
  getThreadMessages({ threadRootId }) {
    if (!this.socket) {
      console.error("❌ Socket not initialized");
      return Promise.reject(new Error("Socket not initialized"));
    }

    if (!this.isConnected) {
      console.error("❌ Socket not connected");
      return Promise.reject(new Error("Socket not connected"));
    }

    if (!threadRootId) {
      console.error("❌ threadRootId is required");
      return Promise.reject(new Error("threadRootId is required"));
    }

    console.log("📤 Fetching thread messages:", { threadRootId });

    return new Promise((resolve, reject) => {
      // Emit the event
      try {
        this.socket.emit("get_thread_messages", { threadRootId });
        console.log("✅ Event 'get_thread_messages' emitted successfully");
      } catch (error) {
        console.error("❌ Error emitting get_thread_messages:", error);
        reject(new Error("Failed to emit get_thread_messages event"));
        return;
      }

      // Backend emits 'on_thread_messages' as response
      let timeoutId;
      const handleResponse = (data) => {
        console.log("📡 Received on_thread_messages response:", data);
        clearTimeout(timeoutId);
        this.socket.off("on_thread_messages", handleResponse);

        if (data && data.status) {
          console.log("✅ Thread messages fetched successfully");
          resolve(data);
        } else {
          console.error(
            "❌ Failed to get thread messages:",
            data?.message || "Unknown error"
          );
          reject(new Error(data?.message || "Failed to get thread messages"));
        }
      };

      this.socket.on("on_thread_messages", handleResponse);

      // Add timeout to prevent hanging
      timeoutId = setTimeout(() => {
        this.socket.off("on_thread_messages", handleResponse);
        console.warn("⚠️ Get thread messages timeout after 10 seconds");
        reject(new Error("Timeout while fetching thread messages"));
      }, 10000);
    });
  }

  // Create poll
  createPoll({ chatHeadId, question, description, options, allowMultiple = false, expiresAt = null }) {
    if (!this.socket || !this.isConnected) {
      return Promise.reject(new Error("Socket not connected"));
    }

    const user = JSON.parse(localStorage.getItem("user") || "{}");
    const userId = user?._id || user?.id;

    if (!userId) {
      return Promise.reject(new Error("User not found"));
    }

    return new Promise((resolve, reject) => {
      this.socket.emit("create_poll", {
        userId,
        chatHeadId,
        question,
        description,
        options,
        allowMultiple,
        expiresAt,
      });

      // Listen for success response
      this.socket.once("poll_created_success", (data) => {
        console.log("✅ Poll created successfully:", data);
        if (data && data.pollId && data.messageId) {
          resolve(data);
        } else {
          reject(new Error("Invalid poll creation response"));
        }
      });

      // Listen for error response
      this.socket.once("poll_error", (data) => {
        console.error("❌ Poll creation error:", data);
        reject(new Error(data?.message || "Poll creation failed"));
      });

      // Add timeout to prevent hanging
      setTimeout(() => {
        console.warn("⚠️ Create poll timeout");
        reject(new Error("Timeout while creating poll"));
      }, 10000);
    });
  }

  // Vote on poll
  votePoll({ pollId, optionIds, userId }) {
    if (!this.socket || !this.isConnected) {
      return Promise.reject(new Error("Socket not connected"));
    }

    return new Promise((resolve, reject) => {
      this.socket.emit("vote_poll", {
        pollId,
        optionIds,
        userId,
      });

      // Listen for error response
      this.socket.once("poll_error", (data) => {
        console.error("❌ Poll vote error:", data);
        const errorMessage = typeof data === 'string' ? data : (data?.message || "Voting failed");
        reject(new Error(errorMessage));
      });

      // Vote updates come via poll_updated event (handled by listeners)
      // For now, resolve immediately after emitting
      // The actual update will come via poll_updated event
      setTimeout(() => {
        resolve({ success: true });
      }, 100);
    });
  }

  // View poll results
  viewPollResults({ pollId }) {
    if (!this.socket || !this.isConnected) {
      return Promise.reject(new Error("Socket not connected"));
    }

    return new Promise((resolve, reject) => {
      this.socket.emit("view_poll_results", { pollId });

      // Listen for results
      this.socket.once("poll_results", (data) => {
        console.log("📊 Poll results received:", data);
        if (data && data.pollId && data.results) {
          resolve(data);
        } else {
          reject(new Error("Invalid poll results response"));
        }
      });

      // Listen for error response
      this.socket.once("poll_error", (data) => {
        console.error("❌ Poll results error:", data);
        const errorMessage = typeof data === 'string' ? data : (data?.message || "Fetching poll results failed");
        reject(new Error(errorMessage));
      });

      // Add timeout to prevent hanging
      setTimeout(() => {
        console.warn("⚠️ View poll results timeout");
        reject(new Error("Timeout while fetching poll results"));
      }, 10000);
    });
  }

  fetchAllUsersStatus() {
    if (!this.socket || !this.isConnected) {
      return Promise.reject(new Error("Socket not connected"));
    }
 
    return new Promise((resolve, reject) => {
      this.socket.emit("get_all_users_status");
 
      this.socket.once("all_users_status", (data) => {
        if (data.status) {
          if (data.data && Array.isArray(data.data)) {
            data.data.forEach((userStatus) => {
              this.userStatuses[userStatus.userId] = {
                status: userStatus.status,
                lastSeen: userStatus.lastSeen,
                timestamp: userStatus.timestamp,
              };
            });
          }
          resolve(data.data || []);
        } else {
          reject(new Error(data.message || "Failed to fetch users status"));
        }
      });
 
      setTimeout(() => {
        reject(new Error("Timeout while fetching users status"));
      }, 10000);
    });
  }
  onStatusUpdate(callback) {
    this.statusCallbacks.push(callback);
    return () => {
      const index = this.statusCallbacks.indexOf(callback);
      if (index > -1) {
        this.statusCallbacks.splice(index, 1);
      }
    };
  }
}

const socketService = new SocketService();

export default socketService;
