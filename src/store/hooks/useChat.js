import { useCallback } from "react";
import { useAppDispatch, useAppSelector } from "../hooks";
import {
  selectActiveChat,
  selectMessages,
  selectMessagesForChat,
  selectTypingUsers,
  selectTypingUsersForChat,
  selectDrafts,
  selectDraftForChat,
  selectUnreadCounts,
  selectUnreadCountForChat,
  selectChatLoading,
  selectChatError,
  setActiveChat,
  addMessage,
  updateMessage,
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
  accessChat,
  sendMessage,
  sendReplyMessage,
  sendFileMessage,
  loadMessages,
} from "../slices/chatSlice";

// Custom hook for chat management
export const useChat = () => {
  const dispatch = useAppDispatch();

  // Selectors
  const activeChat = useAppSelector(selectActiveChat);
  const messages = useAppSelector(selectMessages);
  const typingUsers = useAppSelector(selectTypingUsers);
  const drafts = useAppSelector(selectDrafts);
  const unreadCounts = useAppSelector(selectUnreadCounts);
  const loading = useAppSelector(selectChatLoading);
  const error = useAppSelector(selectChatError);

  // Get messages for specific chat - use the selector directly
  const getMessagesForChat = useCallback(
    (chatId) => {
      return messages[chatId] || [];
    },
    [messages]
  );

  // Get typing users for specific chat - use the selector directly
  const getTypingUsersForChat = useCallback(
    (chatId) => {
      return typingUsers[chatId] || [];
    },
    [typingUsers]
  );

  // Get draft for specific chat - use the selector directly
  const getDraftForChat = useCallback(
    (chatId) => {
      return drafts[chatId] || null;
    },
    [drafts]
  );

  // Get unread count for specific chat - use the selector directly
  const getUnreadCountForChat = useCallback(
    (chatId) => {
      return unreadCounts[chatId] || 0;
    },
    [unreadCounts]
  );

  // Set active chat
  const setActiveChatId = useCallback(
    (chatId) => {
      dispatch(setActiveChat(chatId));
    },
    [dispatch]
  );

  // Access chat
  const accessChatWithUser = useCallback(
    async (otherUserId) => {
      try {
        const result = await dispatch(accessChat(otherUserId)).unwrap();
        return result.chatHeadId;
      } catch (error) {
        throw error;
      }
    },
    [dispatch]
  );

  // Send message
  const sendMessageToChat = useCallback(
    async (chatId, text, messageType = 1, mentions = []) => {
      try {
        await dispatch(sendMessage({ chatId, text, messageType, mentions })).unwrap();
      } catch (error) {
        throw error;
      }
    },
    [dispatch]
  );

  // Send reply message
  const sendReplyMessageToChat = useCallback(
    async (chatId, text, messageType = 1, replyToMessageId, replyToMessage, mentions = []) => {
      try {
        await dispatch(
          sendReplyMessage({
            chatId,
            text,
            messageType,
            replyToMessageId,
            replyToMessage,
            mentions,
          })
        ).unwrap();
      } catch (error) {
        throw error;
      }
    },
    [dispatch]
  );

  // Send file message
  const sendFileMessageToChat = useCallback(
    async (
      chatId,
      file,
      messageType = 2,
      replyToMessageId = null,
      replyToMessage = null
    ) => {
      try {
        await dispatch(
          sendFileMessage({
            chatId,
            file,
            messageType,
            replyToMessageId,
            replyToMessage,
          })
        ).unwrap();
      } catch (error) {
        throw error;
      }
    },
    [dispatch]
  );

  // Add message
  const addMessageToChat = useCallback(
    (chatId, message) => {
      dispatch(addMessage({ chatId, message }));
    },
    [dispatch]
  );

  // Update message
  const updateMessageInChat = useCallback(
    (chatId, messageId, updates) => {
      dispatch(updateMessage({ chatId, messageId, updates }));
    },
    [dispatch]
  );

  // Remove optimistic message
  const removeOptimisticMessageFromChat = useCallback(
    (chatId, messageId) => {
      dispatch(removeOptimisticMessage({ chatId, messageId }));
    },
    [dispatch]
  );

  // Set typing users
  const setTypingUsersForChat = useCallback(
    (chatId, users) => {
      dispatch(setTypingUsers({ chatId, users }));
    },
    [dispatch]
  );

  // Add typing user
  const addTypingUserToChat = useCallback(
    (chatId, user) => {
      dispatch(addTypingUser({ chatId, user }));
    },
    [dispatch]
  );

  // Remove typing user
  const removeTypingUserFromChat = useCallback(
    (chatId, userId) => {
      dispatch(removeTypingUser({ chatId, userId }));
    },
    [dispatch]
  );

  // Save draft
  const saveDraftForChat = useCallback(
    (chatId, text, autoSaved = false) => {
      dispatch(saveDraft({ chatId, text, autoSaved }));
    },
    [dispatch]
  );

  // Delete draft
  const deleteDraftForChat = useCallback(
    (chatId) => {
      dispatch(deleteDraft({ chatId }));
    },
    [dispatch]
  );

  // Set unread count
  const setUnreadCountForChat = useCallback(
    (chatId, count) => {
      dispatch(setUnreadCount({ chatId, count }));
    },
    [dispatch]
  );

  // Increment unread count
  const incrementUnreadCountForChat = useCallback(
    (chatId) => {
      dispatch(incrementUnreadCount({ chatId }));
    },
    [dispatch]
  );

  // Clear unread count
  const clearUnreadCountForChat = useCallback(
    (chatId) => {
      dispatch(clearUnreadCount({ chatId }));
    },
    [dispatch]
  );

  // Clear all chat data
  const clearAllChat = useCallback(() => {
    dispatch(clearAllChatData());
  }, [dispatch]);

  // Load messages
  const loadMessagesForChat = useCallback(
    async (chatHeadId) => {
      try {
        await dispatch(loadMessages(chatHeadId)).unwrap();
      } catch (error) {
        throw error;
      }
    },
    [dispatch]
  );

  return {
    // State
    activeChat,
    messages,
    typingUsers,
    drafts,
    unreadCounts,
    loading,
    error,

    // Actions
    setActiveChat: setActiveChatId,
    getMessagesForChat,
    getTypingUsersForChat,
    getDraftForChat,
    getUnreadCountForChat,
    accessChat: accessChatWithUser,
    sendMessage: sendMessageToChat,
    sendReplyMessage: sendReplyMessageToChat,
    sendFileMessage: sendFileMessageToChat,
    addMessage: addMessageToChat,
    updateMessage: updateMessageInChat,
    removeOptimisticMessage: removeOptimisticMessageFromChat,
    setTypingUsers: setTypingUsersForChat,
    addTypingUser: addTypingUserToChat,
    removeTypingUser: removeTypingUserFromChat,
    saveDraft: saveDraftForChat,
    deleteDraft: deleteDraftForChat,
    setUnreadCount: setUnreadCountForChat,
    incrementUnreadCount: incrementUnreadCountForChat,
    clearUnreadCount: clearUnreadCountForChat,
    clearAllChat,
    loadMessages: loadMessagesForChat,
  };
};
