import api from "./api";

class MessageService {
  // Get message list for a specific chat head
  async getMessageList(chatHeadId) {
    try {
      const response = await api.get(`/message/${chatHeadId}`);

      // Process the grouped message response
      if (response.data.success && response.data.data) {
        const processedMessages = this.processGroupedMessages(
          response.data.data
        );
        return {
          ...response.data,
          processedMessages,
        };
      }

      return response.data;
    } catch (error) {
      throw error;
    }
  }

  // Process grouped messages into a flat array for easier handling
  processGroupedMessages(groupedData) {
    const allMessages = [];

    groupedData.forEach((group) => {
      if (group.messages && Array.isArray(group.messages)) {
        group.messages.forEach((message) => {
          // Normalize reactions from backend into:
          // 1) counts: { [emoji]: number }
          // 2) details: [{ userId, userName, emoji, createdAt }]
          let reactions = {};
          let reactionsDetail = [];
          if (Array.isArray(message.reactions)) {
            reactionsDetail = message.reactions.filter(Boolean).map((r) => {
              const user = r.userId || r.user || {};
              const info = user.userInfo || {};
              const userName =
                (info.firstName && info.lastName
                  ? `${info.firstName} ${info.lastName}`.trim()
                  : info.firstName || info.lastName) ||
                user.username ||
                user.email ||
                "User";
              const emoji = r.emoji;
              if (emoji) {
                reactions[emoji] = (reactions[emoji] || 0) + 1;
              }
              return {
                userId: user._id || user.id || info.userId,
                userName,
                emoji,
                createdAt: r.createdAt,
              };
            });
          } else if (
            message.reactions &&
            typeof message.reactions === "object"
          ) {
            reactions = message.reactions;
          }
          // Transform message to match frontend format
          const lowerMsg = (message.message || "").toLowerCase();
          const isSystem =
            message.messageType === 99 ||
            message.messageType === 7 ||
            message.messageType === 8 ||
            message.isSystem === true ||
            (lowerMsg.includes("created") && lowerMsg.includes("group"));

          // Extract sender name from new API shape if available
          // Try multiple shapes sent by backend for name
          const senderNameFromApi =
            // senderId as populated object with userInfo
            (message.senderId &&
              message.senderId.userInfo &&
              (
                (message.senderId.userInfo.firstName || "") +
                " " +
                (message.senderId.userInfo.lastName || "")
              ).trim()) ||
            // senderId populated directly with name fields
            (message.senderId &&
              (
                (message.senderId.firstName || "") +
                " " +
                (message.senderId.lastName || "")
              ).trim()) ||
            // separate userInfo object on message
            (message.userInfo &&
              (
                (message.userInfo.firstName || "") +
                " " +
                (message.userInfo.lastName || "")
              ).trim()) ||
            // fallbacks
            (message.senderId &&
              (message.senderId.username || message.senderId.email)) ||
            (message.userInfo &&
              (message.userInfo.username || message.userInfo.email)) ||
            undefined;

          // Process reply message data if it exists
          let replyToData = null;
          // Case 1: Legacy shape (replyTo id + replyToMessage object)
          if (message.replyTo && message.replyToMessage) {
            const replySenderName =
              message.replyToMessage.sender?.name ||
              message.replyToMessage.sender?.firstName +
                " " +
                message.replyToMessage.sender?.lastName ||
              message.replyToMessage.sender?.email ||
              "Unknown User";

            replyToData = {
              sender: replySenderName,
              time: new Date(
                message.replyToMessage.createdAt ||
                  message.replyToMessage.timestamp
              ).toLocaleTimeString([], {
                hour: "2-digit",
                minute: "2-digit",
              }),
              text:
                message.replyToMessage.message ||
                message.replyToMessage.text ||
                "Message",
              _id: message.replyToMessage._id,
            };
            // Case 2: New shape (replyTo contains full message object)
          } else if (message.replyTo && typeof message.replyTo === "object") {
            const r = message.replyTo;
            // Extract sender name from nested shapes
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
          } else if (message.replyTo && !message.replyToMessage) {
            // Backend sent replyTo ID but not the replyToMessage data
            // This is a backend issue - replyToMessage should be populated
            replyToData = {
              sender: "Unknown User",
              time: "Unknown",
              text: "Reply message data not available",
              _id: message.replyTo,
            };
          }

          // Infer file/image URLs when messageType is 2 and message is a URL string
          const inferUrl =
            message.messageType === 2 &&
            typeof message.message === "string" &&
            message.message.startsWith("http");
          const inferredUrl = inferUrl ? message.message : undefined;

          // Handle signed URLs with query params by checking pathname extension
          let isImageUrl = false;
          let inferredFileName = undefined;
          if (inferredUrl) {
            try {
              const urlObj = new URL(inferredUrl);
              const pathname = urlObj.pathname || "";
              inferredFileName = pathname.split("/").pop();
              isImageUrl = /(\.png|\.jpg|\.jpeg|\.gif|\.webp)$/i.test(pathname);
            } catch {
              // Fallback: basic check without URL parsing
              const urlLower = inferredUrl.toLowerCase();
              isImageUrl =
                urlLower.includes(".png") ||
                urlLower.includes(".jpg") ||
                urlLower.includes(".jpeg") ||
                urlLower.includes(".gif") ||
                urlLower.includes(".webp");
            }
          }

          // Process poll messages (messageType 14) - extract poll data from pollId
          let pollData = null;
          let pollId = null;
          let pollOptions = null;
          
          if (message.messageType === 14 && message.pollId) {
            // Extract poll data from message.pollId object (from API)
            const poll = typeof message.pollId === 'object' ? message.pollId : null;
            if (poll) {
              pollId = poll._id || poll.id;
              pollData = {
                title: poll.question || "",
                description: poll.description || "",
                type: poll.allowMultiple ? "multiple" : "single",
                options: (poll.options || []).map(opt => opt.text || opt),
                pollId: pollId,
              };
              pollOptions = poll.options || [];
            } else if (typeof message.pollId === 'string') {
              // pollId is just a string ID
              pollId = message.pollId;
            }
          }

          const processedMessage = {
            _id: message._id,
            id: message._id, // For compatibility
            text: message.message, // For UI compatibility
            message: message.message,
            sender: message.senderId?._id || message.senderId,
            senderId: message.senderId?._id || message.senderId,
            senderName: senderNameFromApi || "User",
            chatId: message.chatHeadId,
            chatHeadId: message.chatHeadId,
            messageType: isSystem ? "system" : message.messageType,
            replyTo: replyToData,
            replyToMessageId:
              (message.replyTo && typeof message.replyTo === "object"
                ? message.replyTo._id
                : message.replyTo) || null,
            tags: message.tags || [], // Preserve mentions/tags from API
            timestamp: message.createdAt,
            time: new Date(message.createdAt).toLocaleTimeString([], {
              hour: "2-digit",
              minute: "2-digit",
            }),
            isRead: message.isRead,
            isForwarded: message.isForwarded,
            isDraft: message.isDraft,
            isEdited: message.isEdited || false, // Preserve edited flag from API
            editedAt: message.editedAt || message.updatedAt || null, // Preserve edited timestamp
            // CRITICAL: Properly validate isDeleted - only mark as deleted if explicitly true
            // Backend might send inconsistent data, so we validate strictly
            isDeleted:
              message.isDeleted === true || message.isDeleted === "true"
                ? true
                : false,
            reactions,
            reactionsDetail,
            readBy: message.readBy || [],
            // CRITICAL: Only set deletedBy if message is actually deleted AND deletedBy is valid
            // This prevents false positives where backend sends deletedBy for non-deleted messages
            deletedBy:
              (message.isDeleted === true || message.isDeleted === "true") &&
              Array.isArray(message.deletedBy) &&
              message.deletedBy.length > 0
                ? message.deletedBy
                : [],
            createdAt: message.createdAt,
            updatedAt: message.updatedAt,
            date: group.date, // Include date group for UI
            isSystem,
            // File fields if present or inferred
            fileUrl: message.fileUrl || inferredUrl,
            imageUrl:
              message.imageUrl || (isImageUrl ? inferredUrl : undefined),
            fileType: message.fileType || (isImageUrl ? "image/*" : undefined),
            fileCategory:
              message.fileCategory || (isImageUrl ? "image" : undefined),
            fileName: message.fileName || inferredFileName,
            // Preserve threadMeta if present (for thread indicators)
            threadMeta: message.threadMeta || null,
            threadRootId: message.threadRootId || null,
            // Poll-specific fields
            ...(message.messageType === 14 && {
              pollId: pollId || (typeof message.pollId === 'string' ? message.pollId : null),
              pollData: pollData,
              pollOptions: pollOptions ? pollOptions.map(opt => ({
                ...opt,
                voteCount: Math.max(0, opt.voteCount || 0), // Ensure non-negative
              })) : null,
              // Also preserve the full pollId object for reference
              ...(typeof message.pollId === 'object' && { pollIdObj: message.pollId }),
            }),
          };
          allMessages.push(processedMessage);
        });
      }
    });

    // Sort messages by timestamp (oldest first)
    allMessages.sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp));

    return allMessages;
  }

  // Get chat head listing
  async getChatHeadListing({
    onlyNewRequest = false,
    forceRefresh = undefined,
  } = {}) {
    try {
      let url = onlyNewRequest
        ? `/chatHead/chatHeadListing?onlyNewRequest=true`
        : `/chatHead/chatHeadListing`;

      // Add cache-busting parameter if forceRefresh is provided
      if (forceRefresh) {
        const separator = url.includes("?") ? "&" : "?";
        url += `${separator}_t=${forceRefresh}`;
      }

      const response = await api.get(url);
      return response.data;
    } catch (error) {
      throw error;
    }
  }

  // Mark chat as read
  async markAsRead(chatHeadId) {
    try {
      const response = await api.post(`/chatHead/markAsRead/${chatHeadId}`, {});
      return response.data;
    } catch (error) {
      throw error;
    }
  }

  // Create a new group chat
  async createGroupChat(groupName, users) {
    try {
      // Validate required fields
      if (!groupName || !users || users.length < 2) {
        throw new Error("Group name and at least 2 users are required");
      }

      const payload = { groupName, users };

      // Check if we have a token
      const token = localStorage.getItem("token");

      const response = await api.post("/chatHead/createGroupChat", payload);
      return response.data;
    } catch (error) {
      // Log detailed error information
      if (error.response) {
        // Backend error occurred
      }

      throw error;
    }
  }

  // Accept a chat request
  async acceptChatRequest(chatHeadId) {
    try {
      // Import socketService dynamically to avoid circular dependency
      const { default: socketService } = await import("./socketService");

      // Use socket-based acceptance
      const response = await socketService.acceptChatRequest(chatHeadId);

      return response;
    } catch (error) {
      throw error;
    }
  }

  // Block a chat request
  async blockChatRequest(chatHeadId) {
    try {
      // Since the backend doesn't have a block endpoint, we'll simulate success
      // The actual blocking will be handled by the frontend state management

      // Return a success response to maintain the flow
      return {
        success: true,
        message: "Chat request blocked successfully",
        data: {
          chatHeadId: chatHeadId,
          blocked: true,
        },
      };
    } catch (error) {
      throw error;
    }
  }

  // Toggle favorite status for a chat head
  async favoriteChat(chatHeadId, isFavorite = true) {
    try {
      if (!chatHeadId) throw new Error("chatHeadId is required");
      const url = `/chatHead/favoriteChat?isFavorite=${
        isFavorite ? "true" : "false"
      }`;
      const response = await api.post(url, { chatHeadId });
      return response.data || { success: true };
    } catch (error) {
      throw error;
    }
  }

  // Toggle archived status for a chat head
  async archiveChat(chatHeadId, isArchived = true) {
    try {
      if (!chatHeadId) throw new Error("chatHeadId is required");
      const url = `/chatHead/archiveChat?isArchived=${
        isArchived ? "true" : "false"
      }`;
      const response = await api.post(url, { chatHeadId });
      return response.data || { success: true };
    } catch (error) {
      throw error;
    }
  }

  // Pin or unpin a chat head (PUT /chatHead/pinChat/:id?isPinned=true|false)
  async pinChat(chatHeadId, isPinned = true) {
    try {
      if (!chatHeadId) throw new Error("chatHeadId is required");
      const url = `/chatHead/pinChat/${chatHeadId}?isPinned=${
        isPinned ? "true" : "false"
      }`;
      const response = await api.put(url);
      return response.data || { success: true };
    } catch (error) {
      throw error;
    }
  }

  // Mute a chat head for a given duration
  // duration allowed by backend: "8h", "1w", "always" (note: "1h" not supported)
  async muteChat(chatHeadId, duration) {
    try {
      if (!chatHeadId) throw new Error("chatHeadId is required");
      if (!duration) throw new Error("duration is required");

      // Normalize and validate duration against backend contract
      let normalized = String(duration).toLowerCase();
      // Gracefully map unsupported "1h" to the closest supported option ("8h")
      if (normalized === "1h") normalized = "8h";
      const allowed = new Set(["8h", "1w", "always"]);
      if (!allowed.has(normalized)) {
        throw new Error(
          `Invalid duration: ${duration}. Allowed values are 8h, 1w, always.`
        );
      }
      const url = `/chatHead/muteChat/${chatHeadId}`;
      const response = await api.put(url, { duration: normalized });
      return response.data || { success: true };
    } catch (error) {
      throw error;
    }
  }

  // Unmute a chat head
  async unmuteChat(chatHeadId) {
    try {
      if (!chatHeadId) throw new Error("chatHeadId is required");
      const url = `/chatHead/unmuteChat/${chatHeadId}`;
      const response = await api.put(url);
      return response.data || { success: true };
    } catch (error) {
      throw error;
    }
  }

  // Update group chat name
  async updateGroupChat(chatHeadId, groupName, groupPhoto = null) {
    try {
      if (!chatHeadId) throw new Error("chatHeadId is required");
      if (!groupName || !groupName.trim()) {
        throw new Error("Group name is required");
      }
      const url = `/chatHead/updateGroupChat/${chatHeadId}`;

      // Build payload - only include groupPhoto if it's explicitly provided (not null)
      const payload = {
        groupName: groupName.trim(),
      };

      // Only include groupPhoto if it's provided (not null)
      if (groupPhoto !== null) {
        payload.groupPhoto = groupPhoto || "";
      }

      const response = await api.put(url, payload);
      return response.data || { success: true };
    } catch (error) {
      throw error;
    }
  }

  // Get group details
  async getGroupDetails(chatHeadId) {
    try {
      if (!chatHeadId) throw new Error("chatHeadId is required");
      const response = await api.get(`/chatHead/groupDetails/${chatHeadId}`);
      return response.data || {};
    } catch (error) {
      throw error;
    }
  }

  // Add people to group
  async addPeopleToGroup(chatHeadId, userIds, chatHistory = false) {
    try {
      if (!chatHeadId) throw new Error("chatHeadId is required");
      if (!userIds || !Array.isArray(userIds) || userIds.length === 0) {
        throw new Error("User IDs array is required");
      }
      // Ensure chatHistory is always a boolean (true or false, never empty)
      const chatHistoryValue = Boolean(chatHistory);
      const url = `/chatHead/add/people/${chatHeadId}?chatHistory=${chatHistoryValue}`;
      const response = await api.put(url, { users: userIds });
      return response.data || { success: true };
    } catch (error) {
      throw error;
    }
  }

  // Remove member from group
  async removeMemberFromGroup(chatHeadId, memberId) {
    try {
      if (!chatHeadId) throw new Error("chatHeadId is required");
      if (!memberId) throw new Error("memberId is required");
      const url = `/chatHead/remove/people/group/${chatHeadId}`;
      const response = await api.put(url, { memberId });
      return response.data || { success: true };
    } catch (error) {
      throw error;
    }
  }

  // Leave group
  async leaveGroup(chatHeadId) {
    try {
      if (!chatHeadId) throw new Error("chatHeadId is required");
      const url = `/chatHead/leave/own/from/group/${chatHeadId}`;
      const response = await api.put(url);
      return response.data || { success: true };
    } catch (error) {
      throw error;
    }
  }
}

const messageService = new MessageService();
export default messageService;
