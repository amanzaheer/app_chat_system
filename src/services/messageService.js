import api from "./api";

class MessageService {
  async getMessageList(chatHeadId) {
    try {
      const response = await api.get(`/message/${chatHeadId}`);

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
  processGroupedMessages(groupedData) {
    const allMessages = [];

    groupedData.forEach((group) => {
      if (group.messages && Array.isArray(group.messages)) {
        group.messages.forEach((message) => {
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
          const lowerMsg = (message.message || "").toLowerCase();
          const isSystem =
            message.messageType === 99 ||
            message.messageType === 7 ||
            message.messageType === 8 ||
            message.isSystem === true ||
            (lowerMsg.includes("created") && lowerMsg.includes("group"));
          const senderNameFromApi =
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
            (message.userInfo &&
              (
                (message.userInfo.firstName || "") +
                " " +
                (message.userInfo.lastName || "")
              ).trim()) ||
            (message.senderId &&
              (message.senderId.username || message.senderId.email)) ||
            (message.userInfo &&
              (message.userInfo.username || message.userInfo.email)) ||
            undefined;
          let replyToData = null;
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
          } else if (message.replyTo && typeof message.replyTo === "object") {
            const r = message.replyTo;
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
            replyToData = {
              sender: "Unknown User",
              time: "Unknown",
              text: "Reply message data not available",
              _id: message.replyTo,
            };
          }
          const inferUrl =
            message.messageType === 2 &&
            typeof message.message === "string" &&
            message.message.startsWith("http");
          const inferredUrl = inferUrl ? message.message : undefined;
          let isImageUrl = false;
          let inferredFileName = undefined;
          if (inferredUrl) {
            try {
              const urlObj = new URL(inferredUrl);
              const pathname = urlObj.pathname || "";
              inferredFileName = pathname.split("/").pop();
              isImageUrl = /(\.png|\.jpg|\.jpeg|\.gif|\.webp)$/i.test(pathname);
            } catch {
              const urlLower = inferredUrl.toLowerCase();
              isImageUrl =
                urlLower.includes(".png") ||
                urlLower.includes(".jpg") ||
                urlLower.includes(".jpeg") ||
                urlLower.includes(".gif") ||
                urlLower.includes(".webp");
            }
          }
          let pollData = null;
          let pollId = null;
          let pollOptions = null;
          if (message.messageType === 14 && message.pollId) {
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
            tags: message.tags || [], 
            timestamp: message.createdAt,
            time: new Date(message.createdAt).toLocaleTimeString([], {
              hour: "2-digit",
              minute: "2-digit",
            }),
            isRead: message.isRead,
            isForwarded: message.isForwarded,
            isDraft: message.isDraft,
            isEdited: message.isEdited || false, 
            editedAt: message.editedAt || message.updatedAt || null, 
            isDeleted:
              message.isDeleted === true || message.isDeleted === "true"
                ? true
                : false,
            reactions,
            reactionsDetail,
            readBy: message.readBy || [],
            deletedBy:
              (message.isDeleted === true || message.isDeleted === "true") &&
              Array.isArray(message.deletedBy) &&
              message.deletedBy.length > 0
                ? message.deletedBy
                : [],
            createdAt: message.createdAt,
            updatedAt: message.updatedAt,
            date: group.date, 
            isSystem,
            fileUrl: message.fileUrl || inferredUrl,
            imageUrl:
              message.imageUrl || (isImageUrl ? inferredUrl : undefined),
            fileType: message.fileType || (isImageUrl ? "image/*" : undefined),
            fileCategory:
              message.fileCategory || (isImageUrl ? "image" : undefined),
            fileName: message.fileName || inferredFileName,
            threadMeta: message.threadMeta || null,
            threadRootId: message.threadRootId || null,
            ...(message.messageType === 14 && {
              pollId: pollId || (typeof message.pollId === 'string' ? message.pollId : null),
              pollData: pollData,
              pollOptions: pollOptions ? pollOptions.map(opt => ({
                ...opt,
                voteCount: Math.max(0, opt.voteCount || 0), 
              })) : null,
              ...(typeof message.pollId === 'object' && { pollIdObj: message.pollId }),
            }),
          };
          allMessages.push(processedMessage);
        });
      }
    });

    allMessages.sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp));

    return allMessages;
  }

  async getChatHeadListing({
    onlyNewRequest = false,
    forceRefresh = undefined,
  } = {}) {
    try {
      let url = onlyNewRequest
        ? `/chatHead/chatHeadListing?onlyNewRequest=true`
        : `/chatHead/chatHeadListing`;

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

  async markAsRead(chatHeadId) {
    try {
      const response = await api.post(`/chatHead/markAsRead/${chatHeadId}`, {});
      return response.data;
    } catch (error) {
      throw error;
    }
  }

  async createGroupChat(groupName, users) {
    try {
      if (!groupName || !users || users.length < 2) {
        throw new Error("Group name and at least 2 users are required");
      }

      const payload = { groupName, users };

      const token = localStorage.getItem("token");

      const response = await api.post("/chatHead/createGroupChat", payload);
      return response.data;
    } catch (error) {
      if (error.response) {
      }

      throw error;
    }
  }

  async acceptChatRequest(chatHeadId) {
    try {
      const { default: socketService } = await import("./socketService");

      const response = await socketService.acceptChatRequest(chatHeadId);

      return response;
    } catch (error) {
      throw error;
    }
  }

  async blockChatRequest(chatHeadId) {
    try {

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

  async muteChat(chatHeadId, duration) {
    try {
      if (!chatHeadId) throw new Error("chatHeadId is required");
      if (!duration) throw new Error("duration is required");

      let normalized = String(duration).toLowerCase();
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

  async updateGroupChat(chatHeadId, groupName, groupPhoto = null) {
    try {
      if (!chatHeadId) throw new Error("chatHeadId is required");
      if (!groupName || !groupName.trim()) {
        throw new Error("Group name is required");
      }
      const url = `/chatHead/updateGroupChat/${chatHeadId}`;

      const payload = {
        groupName: groupName.trim(),
      };

      if (groupPhoto !== null) {
        payload.groupPhoto = groupPhoto || "";
      }

      const response = await api.put(url, payload);
      return response.data || { success: true };
    } catch (error) {
      throw error;
    }
  }

  async getGroupDetails(chatHeadId) {
    try {
      if (!chatHeadId) throw new Error("chatHeadId is required");
      const response = await api.get(`/chatHead/groupDetails/${chatHeadId}`);
      return response.data || {};
    } catch (error) {
      throw error;
    }
  }

  async addPeopleToGroup(chatHeadId, userIds, chatHistory = false) {
    try {
      if (!chatHeadId) throw new Error("chatHeadId is required");
      if (!userIds || !Array.isArray(userIds) || userIds.length === 0) {
        throw new Error("User IDs array is required");
      }
      const chatHistoryValue = Boolean(chatHistory);
      const url = `/chatHead/add/people/${chatHeadId}?chatHistory=${chatHistoryValue}`;
      const response = await api.put(url, { users: userIds });
      return response.data || { success: true };
    } catch (error) {
      throw error;
    }
  }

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
