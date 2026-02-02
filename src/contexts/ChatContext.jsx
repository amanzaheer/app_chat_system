import React, {
  createContext,
  useContext,
  useEffect,
  useState,
  useRef,
} from "react";
import { useSocket } from "../store/hooks/useSocket";
import { useChat } from "../store/hooks/useChat";
import { useUserStatus } from "../store/hooks/useUserStatus";
import socketService from "../services/socketService";

const ChatContext = createContext();

export const useChatContext = () => {
  const context = useContext(ChatContext);
  if (!context) {
    throw new Error("useChatContext must be used within a ChatProvider");
  }
  return context;
};

export const ChatProvider = ({ children }) => {
  // Use Redux hooks for all state management
  const socket = useSocket();
  const chat = useChat();
  const userStatus = useUserStatus();

  // Debug logging removed to reduce console noise

  // Legacy compatibility functions for existing components
  const sendTypingIndicator = (chatId, isTyping) => {
    // TODO: Implement typing indicator via socket
  };

  const sendMessageReaction = async (messageId, emoji) => {
    if (!socket.currentUser) {
      return;
    }

    try {
      const response = await socketService.sendMessageReaction(
        messageId,
        socket.currentUser._id,
        emoji
      );
      return response;
    } catch (error) {
      throw error;
    }
  };

  const sendReplyMessage = async (
    chatHeadId,
    message,
    messageType = 1,
    replyTo,
    replyToMessage,
    mentions = []
  ) => {
    if (!socket.currentUser) {
      return;
    }

    try {
      const response = await chat.sendReplyMessage(
        chatHeadId,
        message,
        messageType,
        replyTo,
        replyToMessage,
        mentions
      );
      return response;
    } catch (error) {
      throw error;
    }
  };

  const joinChatRoom = (chatId) => {
    // TODO: Implement join room via socket
  };

  const value = {
    // Socket state (from Redux)
    get currentUser() {
      return socket.currentUser;
    },
    get isConnected() {
      return socket.isConnected;
    },
    get isAuthenticated() {
      return socket.isAuthenticated;
    },
    get socket() {
      return socketService.socket; // Keep for backward compatibility
    },

    // Chat state (from Redux)
    activeChat: chat.activeChat,
    setActiveChat: chat.setActiveChat,
    messages: chat.messages,
    typingUsers: chat.typingUsers,
    drafts: chat.drafts,
    userStatuses: userStatus.userStatuses,

    // Functions (from Redux)
    accessChat: chat.accessChat,
    getMessagesForChat: chat.getMessagesForChat,
    sendMessage: chat.sendMessage,
    sendReplyMessage,
    sendTypingIndicator,
    sendMessageReaction,
    saveDraft: chat.saveDraft,
    deleteDraft: chat.deleteDraft,
    getDraft: chat.getDraftForChat,
    getTypingUser: chat.getTypingUsersForChat,
    joinChatRoom,
    updateOnlineStatus: userStatus.updateStatus,
    getUserStatus: userStatus.getUserStatus,
  };

  return <ChatContext.Provider value={value}>{children}</ChatContext.Provider>;
};
