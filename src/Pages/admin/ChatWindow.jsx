// import React, { useState, useRef, useEffect, useContext, useMemo } from "react";
// import { useParams, useNavigate, useLocation } from "react-router-dom";
// import { useTheme } from "../../store/useTheme";
// import { useChatContext } from "../../contexts/ChatContext";
// import { useUserStatus } from "../../store/hooks/useUserStatus";
// import { useChat } from "../../store/hooks/useChat";
// import {
//   ChatHeader,
//   ChatMessages,
//   ChatInput,
//   ReplyPreview,
// } from "../../Components/chat";
// import MentionInput from "../../Components/chat/MentionInput";
// import { CallModal } from "../../Components/call";
// import { VideoCallModal } from "../../Components/call";
// import ForwardMessageModal from "../../Components/chat/ForwardMessageModal";
// import EditMessageModal from "../../Components/chat/EditMessageModal";
// import DiscardDraftModal from "../../Components/chat/DiscardDraftModal";
// import ThreadDrawer from "../../Components/chat/ThreadDrawer";
// import {
//   MessageCircle,
//   Loader2,
//   PenTool,
//   Smile,
//   Paperclip,
//   Send,
// } from "lucide-react";
// import messageService from "../../services/messageService";
// import { userService } from "../../services/userService";
// // socket service (single import)
// import socketService from "../../services/socketService";
// import { toast } from "react-toastify";
// import { Skeleton } from "../../Components/ui/skeleton";

// export default function ChatWindow() {
//   // Helper to format names in Title Case for display
//   const toTitleCase = (value) => {
//     if (typeof value !== "string") return value;
//     return value
//       .split(" ")
//       .filter(Boolean)
//       .map((w) => (w[0] ? w[0].toUpperCase() + w.slice(1).toLowerCase() : w))
//       .join(" ");
//   };
//   const { darkMode } = useTheme();
//   const { username: chatHeadId } = useParams(); // Now it's actually chatHeadId from URL
//   const navigate = useNavigate();
//   const location = useLocation();

//   // Check if we're in new chat mode
//   const isNewChatMode = chatHeadId === "new" && location.state?.newChatMode;
//   const isSearchMode = location.state?.searchMode;
//   // Get messageId to highlight from navigation state (from notification click)
//   const highlightMessageId = location.state?.highlightMessageId;

//   const {
//     currentUser: chatUser,
//     activeChat,
//     setActiveChat,
//     getMessagesForChat,
//     sendMessage,
//     sendReplyMessage,
//     sendTypingIndicator,
//     sendMessageReaction,
//     saveDraft,
//     deleteDraft,
//     getTypingUser,
//     getDraft,
//     isConnected,
//     isAuthenticated,
//     joinChatRoom,
//     updateOnlineStatus,
//   } = useChatContext();

//   // Use Redux for user status management
//   const { getUserStatus: getReduxUserStatus } = useUserStatus();

//   // Use Redux for chat management
//   const {
//     loadMessages,
//     setActiveChat: setActiveChatRedux,
//     getMessagesForChat: getMessagesForChatRedux,
//     sendFileMessage,
//   } = useChat();

//   // Get selected user ID for status checking (moved up to avoid hoisting issues)
//   const selectedUserId = useMemo(() => {
//     if (!chatHeadId) return null;
//     // Find the userId associated with this chatHeadId
//     const chatList = JSON.parse(localStorage.getItem("chatList") || "[]");
//     const chat = chatList.find(
//       (c) => c._id === chatHeadId || c.chatHeadId === chatHeadId
//     );
//     return chat ? chat.to : null;
//   }, [chatHeadId]);

//   // State declarations (moved before useEffect to avoid hoisting issues)
//   const [input, setInput] = useState("");
//   const [mentions, setMentions] = useState([]); // Track mentions for current input
//   const [groupUsers, setGroupUsers] = useState([]); // Store group users from API
//   const [loadingGroupUsers, setLoadingGroupUsers] = useState(false);
//   const [showSearch, setShowSearch] = useState(false);
//   const [searchQuery, setSearchQuery] = useState("");
//   const [showEmojiPicker, setShowEmojiPicker] = useState(false);
//   const [showAttachmentMenu, setShowAttachmentMenu] = useState(false);
//   const [pendingImage, setPendingImage] = useState(null);
//   const [modalImage, setModalImage] = useState(null);
//   const [isTyping, setIsTyping] = useState(false);
//   const [typingTimeout, setTypingTimeout] = useState(null);
//   const [messagesLoaded, setMessagesLoaded] = useState(false);
//   // Explicit API loading state for messages list
//   const [isMessagesLoading, setIsMessagesLoading] = useState(false);
//   // State to track loading when joining room and refreshing messages
//   const [isRefreshingAfterJoin, setIsRefreshingAfterJoin] = useState(false);
//   // Local, per-chat unsent drafts captured when switching chats
//   const pendingDraftsRef = useRef({});
//   // State to force re-computation of selectedUser when chat list changes
//   const [chatListVersion, setChatListVersion] = useState(0);

//   // State for isLeft status (fetched from API)
//   const [isLeft, setIsLeft] = useState(false);

//   // Ref to track current chatHeadId for isLeft check (prevent re-checking on chatListVersion changes)
//   const isLeftChatHeadIdRef = useRef(null);

//   // Get isLeft status from chat list (for group chats where user has left)
//   // Only check when chatHeadId changes, not on chatListVersion changes
//   useEffect(() => {
//     const checkIsLeft = async () => {
//       if (!chatHeadId) {
//         setIsLeft(false);
//         isLeftChatHeadIdRef.current = null;
//         return;
//       }

//       // Only check if chatHeadId actually changed
//       if (isLeftChatHeadIdRef.current === chatHeadId) {
//         return;
//       }

//       isLeftChatHeadIdRef.current = chatHeadId;

//       try {
//         // First check localStorage
//         const chatList = JSON.parse(localStorage.getItem("chatList") || "[]");
//         const chat = chatList.find(
//           (c) => c._id === chatHeadId || c.chatHeadId === chatHeadId
//         );

//         // If it's a group chat, fetch latest from API
//         if (chat?.isGroup || chat?.isGroupChat) {
//           try {
//             const chatHeadListing = await messageService.getChatHeadListing();
//             if (chatHeadListing.success && chatHeadListing.data?.chatHeads) {
//               const chatHead = chatHeadListing.data.chatHeads.find(
//                 (ch) => ch._id === chatHeadId
//               );
//               if (chatHead) {
//                 const leftStatus = chatHead.isLeft === true;
//                 setIsLeft(leftStatus);
//                 // Update localStorage with latest isLeft status (silently, don't trigger events)
//                 const updatedChatList = chatList.map((c) =>
//                   c._id === chatHeadId || c.chatHeadId === chatHeadId
//                     ? { ...c, isLeft: leftStatus }
//                     : c
//                 );
//                 localStorage.setItem(
//                   "chatList",
//                   JSON.stringify(updatedChatList)
//                 );
//                 return;
//               }
//             }
//           } catch (error) {
//             // API failed, use localStorage value
//           }
//         }

//         // Fallback to localStorage value
//         setIsLeft(chat?.isLeft === true);
//       } catch {
//         setIsLeft(false);
//       }
//     };

//     checkIsLeft();
//   }, [chatHeadId]); // Only depend on chatHeadId, NOT chatListVersion

//   // Separate effect to update isLeft when chat-list-updated event fires (only if current chat)
//   useEffect(() => {
//     const handleChatListUpdated = () => {
//       // Only update isLeft if this is the current chat and we haven't checked recently
//       if (!chatHeadId || isLeftChatHeadIdRef.current !== chatHeadId) {
//         return;
//       }

//       try {
//         const chatList = JSON.parse(localStorage.getItem("chatList") || "[]");
//         const chat = chatList.find(
//           (c) => c._id === chatHeadId || c.chatHeadId === chatHeadId
//         );
//         if (chat) {
//           const newIsLeft = chat?.isLeft === true;
//           setIsLeft((prev) => {
//             // Only update if value actually changed
//             if (prev !== newIsLeft) {
//               return newIsLeft;
//             }
//             return prev;
//           });
//         }
//       } catch {
//         // Failed to update
//       }

//       // Increment chatListVersion for selectedUser re-computation
//       setChatListVersion((prev) => prev + 1);
//     };

//     window.addEventListener("chat-list-updated", handleChatListUpdated);
//     return () => {
//       window.removeEventListener("chat-list-updated", handleChatListUpdated);
//     };
//   }, [chatHeadId]);

//   // New chat search functionality (server-side search on demand)
//   const [userSearchQuery, setUserSearchQuery] = useState("");
//   const [searchResults, setSearchResults] = useState([]);
//   const [showUserSearch, setShowUserSearch] = useState(false);
//   const [loadingUsers, setLoadingUsers] = useState(false);

//   // Blocked users state for immediate UI updates
//   const [blockedUsers, setBlockedUsers] = useState(() => {
//     try {
//       const raw = localStorage.getItem("blockedUsers") || "[]";
//       return JSON.parse(raw);
//     } catch {
//       return [];
//     }
//   });

//   // Debug logging removed to reduce console noise

//   // Transform helper for user results
//   const transformUsers = (usersArray) =>
//     (usersArray || []).map((user) => ({
//       _id: user._id || user.id,
//       id: user._id || user.id,
//       username:
//         `${user.userInfo?.firstName || ""} ${
//           user.userInfo?.lastName || ""
//         }`.trim() || user.email,
//       firstName: user.userInfo?.firstName || "",
//       lastName: user.userInfo?.lastName || "",
//       email: user.email,
//       initials:
//         (
//           user.userInfo?.firstName?.[0] ||
//           user.userInfo?.lastName?.[0] ||
//           user.email?.[0]
//         )?.toUpperCase?.() || "U",
//       avatar: user.userInfo?.profileImage || null,
//       status: user.status || "Active",
//     }));

//   // Handle user search input (immediate state update for responsive UI)
//   const handleUserSearch = (query) => {
//     setUserSearchQuery(query);
//   };

//   // Debounced API call - triggers after user stops typing for 300ms
//   useEffect(() => {
//     const q = userSearchQuery.trim();

//     // Clear results immediately if query is empty
//     if (q.length === 0) {
//       setSearchResults([]);
//       setShowUserSearch(false);
//       setLoadingUsers(false);
//       return;
//     }

//     // Show search UI immediately (but don't set loading yet)
//     setShowUserSearch(true);

//     // Debounce: wait 300ms after user stops typing before making API call
//     const debounceTimer = setTimeout(async () => {
//       // Only set loading when we're actually about to make the API call
//       setLoadingUsers(true);

//       try {
//         // Server-side search
//         const response = await userService.searchUsers(q);
//         // console.log("📡 ChatWindow search API response:", response);

//         // Extract users from the response - handle multiple possible response structures
//         let usersArray = [];

//         if (response) {
//           if (Array.isArray(response)) {
//             usersArray = response;
//           } else if (response.success && Array.isArray(response.message)) {
//             usersArray = response.message;
//           } else if (response.success && Array.isArray(response.data)) {
//             usersArray = response.data;
//           } else if (Array.isArray(response.data)) {
//             usersArray = response.data;
//           } else if (Array.isArray(response.message)) {
//             usersArray = response.message;
//           } else if (response.data && Array.isArray(response.data.message)) {
//             usersArray = response.data.message;
//           } else if (response.data && Array.isArray(response.data.data)) {
//             usersArray = response.data.data;
//           }
//         }

//         // console.log("📡 Extracted users array:", usersArray.length, "users");

//         let transformed = transformUsers(usersArray);
//         // Filter out current user
//         transformed = transformed.filter(
//           (u) => (u._id || u.id) !== (chatUser?._id || chatUser?.id)
//         );
//         // console.log(
//         //   "✅ Transformed search results:",
//         //   transformed.length,
//         //   "users"
//         // );
//         setSearchResults(transformed);
//       } catch (error) {
//         console.error("❌ Failed to search users:", error);
//         toast.error("Failed to search users");
//         setSearchResults([]);
//       } finally {
//         setLoadingUsers(false);
//       }
//     }, 300); // 300ms debounce delay

//     // Cleanup: cancel the API call if user continues typing
//     return () => {
//       clearTimeout(debounceTimer);
//     };
//   }, [userSearchQuery, chatUser?._id, chatUser?.id]);

//   // Handle user selection from search
//   const handleUserSelect = async (user) => {
//     try {
//       // Access chat with the selected user
//       const chatHeadId = await socketService.accessChat(user._id);

//       // Navigate to the chat
//       navigate(`/chatwindow/${chatHeadId}`, {
//         state: {
//           requestName:
//             `${user.firstName} ${user.lastName}`.trim() ||
//             user.username ||
//             user.email,
//           toUserId: user._id,
//           isRequest: false,
//         },
//       });
//     } catch (error) {
//       toast.error("Failed to start chat with user");
//     }
//   };

//   // Do not prefetch users for new chat; search is performed on demand

//   // Refresh messages when a call ends (either participant)
//   useEffect(() => {
//     if (!chatHeadId) return;
//     let unsubFromService = () => {};
//     let removeSocketHandlers = () => {};

//     const refreshMessages = async () => {
//       try {
//         await loadMessages(chatHeadId);
//       } catch (e) {
//         // Failed to refresh messages after call ended
//       }
//     };

//     try {
//       // High-level helper
//       unsubFromService = socketService.onCallEnded(() => {
//         refreshMessages();
//       });
//     } catch {}

//     try {
//       // Also listen directly in case server emits different event names
//       if (socketService.socket) {
//         const handler = () => refreshMessages();
//         socketService.socket.on("call_ended", handler);
//         socketService.socket.on("call_left", handler);
//         removeSocketHandlers = () => {
//           try {
//             socketService.socket.off("call_ended", handler);
//             socketService.socket.off("call_left", handler);
//           } catch {}
//         };
//       }
//     } catch {}

//     return () => {
//       try {
//         unsubFromService && unsubFromService();
//       } catch {}
//       try {
//         removeSocketHandlers && removeSocketHandlers();
//       } catch {}
//     };
//   }, [chatHeadId, loadMessages]);

//   // Refresh messages when on_receive event is received and chatHeadId is in URL
//   useEffect(() => {
//     if (!chatHeadId) return;

//     const handleOnReceive = async (payload) => {
//       try {
//         // CRITICAL: Skip refresh for chat requests - they don't have messages yet
//         const routerState = (location && location.state) || {};
//         const legacyState =
//           (window.history.state && window.history.state.usr) || {};
//         const navState = Object.keys(routerState).length
//           ? routerState
//           : legacyState;
//         const isRequest = navState?.isRequest === true;
        
//         if (isRequest) {
//           // Don't refresh messages for chat requests
//           return;
//         }

//         // Extract chatHeadId from payload structure
//         // Payload structure: { status, data: { chatHeadId, ...message } }
//         const incomingMessage = payload?.data || payload;
//         const receivedChatHeadId =
//           incomingMessage?.chatHeadId || payload?.chatHeadId;

//         // Only refresh if the received message is for the current chat
//         if (receivedChatHeadId === chatHeadId) {
//           // Refresh message list for the current chat
//           await loadMessages(chatHeadId);
//         }
//       } catch (error) {
//         // Failed to refresh messages after on_receive
//       }
//     };

//     let socketHandler = null;

//     try {
//       // Get socket from socketService
//       if (socketService.socket) {
//         socketService.socket.on("on_receive", handleOnReceive);
//         socketHandler = handleOnReceive;
//       }
//     } catch (error) {
//       // Failed to set up on_receive listener
//     }

//     return () => {
//       try {
//         if (socketService.socket && socketHandler) {
//           socketService.socket.off("on_receive", socketHandler);
//         }
//       } catch (error) {
//         // Failed to remove on_receive listener
//       }
//     };
//   }, [chatHeadId, loadMessages, location]); // Add location to detect isRequest changes

//   // Refresh messages when message is forwarded to current chat
//   useEffect(() => {
//     if (!chatHeadId) return;

//     const handleMessageForwarded = async (event) => {
//       try {
//         const { targetChatHeads, success } = event.detail || {};

//         // Only refresh if the current chat is in the target chat heads
//         if (
//           success &&
//           Array.isArray(targetChatHeads) &&
//           targetChatHeads.includes(chatHeadId)
//         ) {
//           // Refresh message list for the current chat
//           await loadMessages(chatHeadId);
//         }
//       } catch (error) {
//         // Failed to refresh messages after message forward
//       }
//     };

//     window.addEventListener("message-forwarded", handleMessageForwarded);

//     return () => {
//       window.removeEventListener("message-forwarded", handleMessageForwarded);
//     };
//   }, [chatHeadId, loadMessages]);

//   // Refresh messages when people are added to group
//   useEffect(() => {
//     if (!chatHeadId) return;

//     const handleRefreshMessages = async (event) => {
//       try {
//         const { chatHeadId: eventChatHeadId } = event.detail || {};

//         // Only refresh if the event is for the current chat
//         if (eventChatHeadId === chatHeadId) {
//           // Refresh message list for the current chat
//           await loadMessages(chatHeadId);
//         }
//       } catch (error) {
//         // Failed to refresh messages after people added
//       }
//     };

//     window.addEventListener("refresh-messages", handleRefreshMessages);

//     return () => {
//       window.removeEventListener("refresh-messages", handleRefreshMessages);
//     };
//   }, [chatHeadId, loadMessages]);

//   // Handle when current user is removed from group (by someone else)
//   useEffect(() => {
//     if (!chatHeadId) return;

//     const handleRemovedFromGroup = (data) => {
//       try {
//         if (data && data.status && data.data) {
//           const { chatHeadId: removedChatHeadId } = data.data;

//           // Only handle if it's the current chat
//           if (removedChatHeadId === chatHeadId) {
//             // Show notification
//             toast.info("You were removed from this group");

//             // Update the chat in localStorage with isLeft: true instead of removing it
//             const savedChatList = localStorage.getItem("chatList");
//             if (savedChatList) {
//               try {
//                 const chatList = JSON.parse(savedChatList);
//                 const updatedList = chatList.map((chat) =>
//                   chat._id === chatHeadId ||
//                   chat.chatHeadId === chatHeadId ||
//                   chat.id === chatHeadId
//                     ? { ...chat, isLeft: true }
//                     : chat
//                 );
//                 localStorage.setItem("chatList", JSON.stringify(updatedList));
//               } catch (error) {
//                 console.error("Failed to update localStorage:", error);
//               }
//             }

//             // Trigger chat list refresh event
//             window.dispatchEvent(new Event("chat-list-updated"));

//             // Dispatch event to refresh messages to show the system message
//             window.dispatchEvent(
//               new CustomEvent("refresh-messages", {
//                 detail: { chatHeadId },
//               })
//             );

//             // Stay on the chat window - don't navigate away
//             // The isLeft state will be updated via chat-list-updated event
//           }
//         }
//       } catch (error) {
//         console.error("Error handling removed_from_group:", error);
//       }
//     };

//     // Handle when current user leaves group (from this tab or another tab)
//     const handleLeftGroup = (data) => {
//       try {
//         if (data && data.status && data.data) {
//           const { chatHeadId: leftChatHeadId } = data.data;

//           // Only handle if it's the current chat
//           if (leftChatHeadId === chatHeadId) {
//             // Update the chat in localStorage with isLeft: true
//             const savedChatList = localStorage.getItem("chatList");
//             if (savedChatList) {
//               try {
//                 const chatList = JSON.parse(savedChatList);
//                 const updatedList = chatList.map((chat) =>
//                   chat._id === chatHeadId ||
//                   chat.chatHeadId === chatHeadId ||
//                   chat.id === chatHeadId
//                     ? { ...chat, isLeft: true }
//                     : chat
//                 );
//                 localStorage.setItem("chatList", JSON.stringify(updatedList));
//               } catch (error) {
//                 console.error("Failed to update localStorage:", error);
//               }
//             }

//             // Trigger chat list refresh event
//             window.dispatchEvent(new Event("chat-list-updated"));

//             // Dispatch event to refresh messages to show the "left the group" system message
//             window.dispatchEvent(
//               new CustomEvent("refresh-messages", {
//                 detail: { chatHeadId },
//               })
//             );

//             // Stay on the chat window - don't navigate away
//             // The isLeft state will be updated via chat-list-updated event
//           }
//         }
//       } catch (error) {
//         console.error("Error handling left_group:", error);
//       }
//     };

//     // Listen for socket events
//     if (socketService.socket) {
//       socketService.socket.on("removed_from_group", handleRemovedFromGroup);
//       socketService.socket.on("left_group", handleLeftGroup);
//     }

//     return () => {
//       if (socketService.socket) {
//         socketService.socket.off("removed_from_group", handleRemovedFromGroup);
//         socketService.socket.off("left_group", handleLeftGroup);
//       }
//     };
//   }, [chatHeadId]);

//   // Listen for blocked users updates to immediately update UI
//   useEffect(() => {
//     const handleBlockedUpdated = () => {
//       try {
//         const raw = localStorage.getItem("blockedUsers") || "[]";
//         const updated = JSON.parse(raw);
//         setBlockedUsers(Array.isArray(updated) ? updated : []);
//       } catch {
//         setBlockedUsers([]);
//       }
//     };

//     // Update state immediately when blocked users change
//     window.addEventListener("blocked-updated", handleBlockedUpdated);

//     // Also update when selectedUserId changes (in case blocked list changed while viewing another chat)
//     if (selectedUserId) {
//       handleBlockedUpdated();
//     }

//     return () => {
//       window.removeEventListener("blocked-updated", handleBlockedUpdated);
//     };
//   }, [selectedUserId]);

//   // Listen for chat deletion events to immediately clear the chat window
//   useEffect(() => {
//     const handleChatDeleted = (event) => {
//       const { chatHeadId: deletedChatId, success } = event.detail;

//       // If the deleted chat matches the current chat, clear immediately
//       if (success && deletedChatId === chatHeadId) {
//         // Clear all chat-related state
//         setActiveChatRedux(null);
//         setMessagesLoaded(false);
//         setInput("");
//         setShowSearch(false);
//         setSearchQuery("");
//         setShowEmojiPicker(false);
//         setShowAttachmentMenu(false);
//         setPendingImage(null);
//         setModalImage(null);
//         setReplyToMessage(null);
//         setShowContextMenu(null);
//         setShowReactionPicker(null);
//         setShowHeaderMenu(false);
//         setShowCallModal(false);
//         setShowVideoCallModal(false);

//         // Clear any previous chat tracking
//         localStorage.removeItem("previousActiveChat");

//         // Reset isLeft ref
//         isLeftChatHeadIdRef.current = null;

//         // Force re-computation of selectedUser
//         setChatListVersion((prev) => prev + 1);

//         // Navigate to the default chat window state
//         navigate("/chatwindow");
//       }
//     };

//     window.addEventListener("chat-deleted-immediate", handleChatDeleted);
//     return () => {
//       window.removeEventListener("chat-deleted-immediate", handleChatDeleted);
//     };
//   }, [chatHeadId, setActiveChatRedux, navigate]);

//   // Note: Backend doesn't emit response for accept_new_request
//   // The acceptance is handled by the frontend state management
//   // and the next getChatHeadListing call will reflect the change

//   // Ref to track initialization and prevent re-initialization for same chatHeadId
//   const initializedChatRef = useRef(null);

//   // Refs to store latest function references without causing re-runs
//   const loadMessagesRef = useRef(loadMessages);
//   const getMessagesForChatReduxRef = useRef(getMessagesForChatRedux);
//   const isLeftRef = useRef(isLeft);

//   // Update refs when values change (but don't trigger re-initialization)
//   useEffect(() => {
//     loadMessagesRef.current = loadMessages;
//     getMessagesForChatReduxRef.current = getMessagesForChatRedux;
//   }, [loadMessages, getMessagesForChatRedux]);

//   useEffect(() => {
//     isLeftRef.current = isLeft;
//   }, [isLeft]);

//   // Set active chat when component mounts and implement the correct flow
//   useEffect(() => {
//     const initializeChat = async () => {
//       if (chatHeadId && chatUser && isConnected && isAuthenticated) {
//         // Prevent re-initialization for the same chatHeadId
//         if (initializedChatRef.current === chatHeadId) {
//           return;
//         }

//         // Mark as initializing
//         initializedChatRef.current = chatHeadId;

//         try {
//           // CRITICAL: Check if this is a chat request
//           // For requests, we don't need to load messages or join socket room
//           const routerState = (location && location.state) || {};
//           const legacyState =
//             (window.history.state && window.history.state.usr) || {};
//           const navState = Object.keys(routerState).length
//             ? routerState
//             : legacyState;
//           const isRequest = navState?.isRequest === true;

//           // Step 1: Set active chat with chatHeadId (using Redux)
//           setActiveChatRedux(chatHeadId);

//           // For chat requests, skip message loading and socket room joining
//           if (isRequest) {
//             // Chat requests don't have messages yet - show request UI immediately
//             setMessagesLoaded(true);
//             setIsMessagesLoading(false);
//             setIsRefreshingAfterJoin(false);
//             // Initialize previous chat tracking
//             localStorage.setItem("previousActiveChat", chatHeadId);
//             return; // Exit early - no need to load messages or join room
//           }

//           // Check if messages are already cached before resetting state
//           const existingMessages =
//             getMessagesForChatReduxRef.current(chatHeadId);
//           // If messages exist (even if empty array), we've loaded them, so set messagesLoaded to true
//           // Empty array means no messages, which ChatMessages will handle by showing "new conversation" UI
//           if (existingMessages !== undefined && existingMessages !== null) {
//             setMessagesLoaded(true);
//           } else {
//             setMessagesLoaded(false);
//           }

//           // Step 2: Check if messages are already cached, only load if not
//           try {
//             const existingMessages =
//               getMessagesForChatReduxRef.current(chatHeadId);
//             // If messages are already cached (even if empty array), we've loaded them
//             if (existingMessages !== undefined && existingMessages !== null) {
//               setMessagesLoaded(true);
//             } else {
//               // Messages not cached yet, load them from API
//               setIsMessagesLoading(true);
//               await loadMessagesRef.current(chatHeadId);
//               // Always set messagesLoaded to true after loadMessages completes
//               // Even if messages array is empty (404 or no messages), we want to show the UI
//               // ChatMessages component will handle empty arrays by showing "new conversation" UI
//               setMessagesLoaded(true);
//             }
//           } catch (apiError) {
//             // Even if API fails, set messagesLoaded to true so we can show empty state
//             // This handles cases where API returns 404 or error but we still want to show UI
//             setMessagesLoaded(true);
//           } finally {
//             setIsMessagesLoading(false);
//           }

//           // Step 3: Join the room using socket (CRITICAL for receiving messages)
//           // Read isLeft from ref (but don't re-initialize when it changes)
//           const currentIsLeft = isLeftRef.current;
//           // Skip joining room if user has left the group
//           if (!currentIsLeft) {
//             try {
//               // Set loading state before joining room
//               setIsRefreshingAfterJoin(true);

//               const joinRoomResponse = await socketService.joinRoom(
//                 chatHeadId,
//                 chatUser._id
//               );

//               // After joining room, refresh message list API with chatHeadId from response
//               if (joinRoomResponse && joinRoomResponse.status) {
//                 // Extract chatHeadId from response (or use the one we already have)
//                 const responseChatHeadId =
//                   joinRoomResponse.data?.chatHeadId ||
//                   joinRoomResponse.chatHeadId ||
//                   chatHeadId;

//                 // Refresh message list API
//                 try {
//                   setIsMessagesLoading(true);
//                   await loadMessagesRef.current(responseChatHeadId);
//                   // Ensure messagesLoaded is true even if messages array is empty
//                   // ChatMessages component will handle empty arrays by showing "new conversation" UI
//                   setMessagesLoaded(true);
//                 } catch (refreshError) {
//                   // Even if refresh fails, set messagesLoaded to true to show empty state
//                   setMessagesLoaded(true);
//                 } finally {
//                   // Clear loading state after refresh completes (success or error)
//                   setIsRefreshingAfterJoin(false);
//                   setIsMessagesLoading(false);
//                 }
//               } else {
//                 // If join room failed, clear loading state
//                 // But ensure messagesLoaded is still true if we've already loaded messages
//                 setIsRefreshingAfterJoin(false);
//                 // Check if messages were already loaded before join room attempt
//                 const messagesAfterJoin =
//                   getMessagesForChatReduxRef.current(chatHeadId);
//                 if (
//                   messagesAfterJoin !== undefined &&
//                   messagesAfterJoin !== null
//                 ) {
//                   setMessagesLoaded(true);
//                 }
//               }

//               // After joining room, locally clear unread count for this chat
//               try {
//                 const saved = localStorage.getItem("chatList");
//                 if (saved) {
//                   const list = JSON.parse(saved);
//                   const updated = Array.isArray(list)
//                     ? list.map((c) =>
//                         c &&
//                         (c._id === chatHeadId || c.chatHeadId === chatHeadId)
//                           ? { ...c, unreadCount: 0 }
//                           : c
//                       )
//                     : list;
//                   localStorage.setItem("chatList", JSON.stringify(updated));
//                   // Don't notify sidebars to refresh - prevents unnecessary sidebar reload
//                   // window.dispatchEvent(new Event("chat-list-updated"));
//                 }
//               } catch {}
//             } catch (joinError) {
//               // Clear loading state on error
//               setIsRefreshingAfterJoin(false);
//               // Even if join fails, ensure messagesLoaded is true if messages were already loaded
//               const messagesAfterJoinError =
//                 getMessagesForChatReduxRef.current(chatHeadId);
//               if (
//                 messagesAfterJoinError !== undefined &&
//                 messagesAfterJoinError !== null
//               ) {
//                 setMessagesLoaded(true);
//               }
//               // Even if join fails, continue - user can still send messages
//             }
//           } else {
//             // User has left, skip joining room but ensure messages are loaded
//             setIsRefreshingAfterJoin(false);
//             const messagesAfterLeave =
//               getMessagesForChatReduxRef.current(chatHeadId);
//             if (
//               messagesAfterLeave !== undefined &&
//               messagesAfterLeave !== null
//             ) {
//               setMessagesLoaded(true);
//             }
//           }

//           // Initialize previous chat tracking
//           localStorage.setItem("previousActiveChat", chatHeadId);
//         } catch (error) {
//           // Error initializing chat
//           // Reset initialization ref on error so we can retry
//           initializedChatRef.current = null;
//         }
//       }
//     };

//     initializeChat();

//     // Reset initialization ref when chatHeadId changes (so new chat can initialize)
//     return () => {
//       if (initializedChatRef.current === chatHeadId) {
//         initializedChatRef.current = null;
//       }
//     };
//   }, [
//     chatHeadId,
//     chatUser,
//     isConnected,
//     isAuthenticated,
//     setActiveChatRedux,
//     location, // Add location to detect isRequest changes
//     // Removed loadMessages, getMessagesForChatRedux, and isLeft from dependencies
//     // Using refs instead to prevent infinite loops when these values change
//   ]);

//   // Handle input field when switching between users/chats (only when activeChat changes)
//   useEffect(() => {
//     if (activeChat && getDraft) {
//       try {
//         // First, save current input as draft for previous chat (if any)
//         const previousChat = localStorage.getItem("previousActiveChat");
//         if (previousChat && previousChat !== activeChat && input.trim()) {
//           pendingDraftsRef.current[previousChat] = input;
//         }

//         // Clear current input when switching users
//         setInput("");

//         // Do not push draft text into input. Draft is displayed separately.

//         // Store current chat as previous for next switch
//         localStorage.setItem("previousActiveChat", activeChat);
//       } catch (error) {
//         // Fallback: just clear input and continue
//         setInput("");
//       }
//     }
//   }, [activeChat]); // Only depend on activeChat, not input or other functions

//   // Legacy global online status emission removed per new backend contract
//   useEffect(() => {
//     if (isConnected && isAuthenticated && chatUser) {
//       // Connected
//     }
//   }, [isConnected, isAuthenticated, chatUser]);

//   // Fetch status for the selected user when chat window opens
//   useEffect(() => {
//     if (selectedUserId && isConnected && isAuthenticated) {
//       // The status will be updated via real-time socket events
//       // For now, we'll show offline as default until real-time update comes
//     }
//   }, [selectedUserId, isConnected, isAuthenticated]);

//   // Remove offline emission on unmount; backend no longer uses it
//   useEffect(() => {
//     const handleBeforeUnload = () => {};
//     window.addEventListener("beforeunload", handleBeforeUnload);
//     return () => {
//       window.removeEventListener("beforeunload", handleBeforeUnload);
//     };
//   }, []);

//   // Auto-save draft when leaving chat or component unmounts
//   useEffect(() => {
//     return () => {
//       // Clear typing timeout
//       if (typingTimeout) {
//         clearTimeout(typingTimeout);
//       }

//       // Save draft when leaving this chat only to local ref; server draft is managed on explicit actions
//       if (activeChat && input.trim()) {
//         pendingDraftsRef.current[activeChat] = input;
//       }

//       // Clean up localStorage tracking
//       localStorage.removeItem("previousActiveChat");
//     };
//   }, [activeChat, input, saveDraft, typingTimeout]);

//   const selectedUser = useMemo(() => {
//     if (!chatHeadId) return null;

//     // Prefer react-router location.state for request context
//     const routerState = (location && location.state) || {};
//     const legacyState =
//       (window.history.state && window.history.state.usr) || {};
//     const navState = Object.keys(routerState).length
//       ? routerState
//       : legacyState;
//     const isRequest = navState?.isRequest === true;

//     // Priority 1: If we have requestName from navigation state, use it directly
//     if (
//       typeof navState?.requestName === "string" &&
//       navState.requestName.trim()
//     ) {
//       return navState.requestName.trim();
//     }

//     // Priority 2: If we have toUserId in navigation state, look up user from allUsers
//     // This ensures we get firstName + lastName even if requestName wasn't passed
//     if (navState?.toUserId) {
//       try {
//         const allUsersRaw = localStorage.getItem("allUsers");
//         if (allUsersRaw) {
//           const users = JSON.parse(allUsersRaw);
//           const user = users.find(
//             (u) =>
//               u._id === navState.toUserId ||
//               u.id === navState.toUserId ||
//               u.userId === navState.toUserId
//           );
//           if (user) {
//             // Prioritize firstName + lastName
//             const displayName =
//               user.firstName && user.lastName
//                 ? `${user.firstName} ${user.lastName}`.trim()
//                 : user.firstName ||
//                   user.lastName ||
//                   user.username ||
//                   user.email ||
//                   "User";
//             return displayName;
//           }
//         }
//       } catch (error) {
//         // Failed to lookup user from navigation state
//       }
//     }

//     // Priority 3: Try to find user by chatHeadId from localStorage
//     try {
//       // First, try to get from chat list
//       const savedChatList = localStorage.getItem("chatList");
//       if (savedChatList) {
//         const chatList = JSON.parse(savedChatList);
//         const chat = chatList.find(
//           (c) => c._id === chatHeadId || c.chatHeadId === chatHeadId
//         );
//         if (chat && chat.name) {
//           // If it's a group, return composite header info
//           if (chat.isGroup) {
//             try {
//               // Priority 1: Use groupUsers from API (most accurate)
//               // Priority 2: Fallback to localStorage allUsers
//               const currentUserId = chatUser?._id || chatUser?.id;

//               let members = [];

//               // Try to use groupUsers from API first (if available)
//               if (groupUsers && groupUsers.length > 0) {
//                 members = groupUsers
//                   // Exclude current user from avatar
//                   .filter((u) => {
//                     const userId = u._id || u.id;
//                     return userId && userId !== currentUserId;
//                   })
//                   .map((u) => {
//                     const firstName =
//                       u.firstName || u.userInfo?.firstName || "";
//                     const lastName = u.lastName || u.userInfo?.lastName || "";
//                     if (firstName && lastName) {
//                       return `${firstName} ${lastName}`.trim();
//                     }
//                     return firstName || lastName || u.username || u.email || "";
//                   })
//                   .filter((name) => name && name.trim() !== "");
//               } else {
//                 // Fallback: Use localStorage allUsers
//                 const allUsers = JSON.parse(
//                   localStorage.getItem("allUsers") || "[]"
//                 );
//                 members = chat.participants
//                   .filter((id) => {
//                     // Exclude current user
//                     if (!id || !currentUserId) return true;
//                     return id !== currentUserId;
//                   })
//                   .map((id) =>
//                     allUsers.find((u) => u._id === id || u.id === id)
//                   )
//                   .filter(Boolean)
//                   .map((u) => {
//                     const firstName =
//                       u.firstName || u.userInfo?.firstName || "";
//                     const lastName = u.lastName || u.userInfo?.lastName || "";
//                     if (firstName && lastName) {
//                       return `${firstName} ${lastName}`.trim();
//                     }
//                     return firstName || lastName || u.username || u.email || "";
//                   })
//                   .filter((name) => name && name.trim() !== "");
//               }

//               // Get group name initial as fallback (never use "U")
//               const groupNameInitial =
//                 chat.name && chat.name.trim()
//                   ? chat.name.trim()[0].toUpperCase()
//                   : "G";

//               // Build avatar initials array - use actual user initials, never default to "U"
//               const avatarInitials = [];

//               if (members.length >= 2) {
//                 // We have at least 2 members - use first two
//                 avatarInitials.push(members[0], members[1]);
//               } else if (members.length === 1) {
//                 // Only one member - use that member and group name initial
//                 avatarInitials.push(members[0], groupNameInitial);
//               } else {
//                 // No members found (shouldn't happen, but handle gracefully)
//                 // Use group name initial twice instead of "U"
//                 avatarInitials.push(groupNameInitial, groupNameInitial);
//               }

//               return Object.assign(avatarInitials, { label: chat.name });
//             } catch (e) {
//               // On error, return group name with its initial
//               const groupInitial =
//                 chat.name && chat.name.trim()
//                   ? chat.name.trim()[0].toUpperCase()
//                   : "G";
//               return Object.assign([groupInitial, groupInitial], {
//                 label: chat.name,
//               });
//             }
//           }

//           // For individual chats, if chat.name is an email, try to get firstName + lastName from allUsers
//           if (chat.to && !chat.isGroup) {
//             try {
//               const allUsers = JSON.parse(
//                 localStorage.getItem("allUsers") || "[]"
//               );
//               const user = allUsers.find(
//                 (u) =>
//                   u._id === chat.to || u.id === chat.to || u.userId === chat.to
//               );
//               if (user) {
//                 // Check if chat.name is just an email or email prefix
//                 const isEmail =
//                   chat.name.includes("@") || chat.name.match(/^[a-zA-Z0-9]+$/);
//                 if (isEmail && (user.firstName || user.lastName)) {
//                   const displayName =
//                     user.firstName && user.lastName
//                       ? `${user.firstName} ${user.lastName}`.trim()
//                       : user.firstName || user.lastName || chat.name;
//                   return displayName;
//                 }
//               }
//             } catch (e) {
//               // Failed to lookup user from allUsers
//             }
//           }

//           return chat.name;
//         }
//       }

//       // For requests, try to get user name using passed toUserId or from chat list
//       if (isRequest) {
//         try {
//           const allUsersRaw = localStorage.getItem("allUsers");
//           const users = allUsersRaw ? JSON.parse(allUsersRaw) : [];

//           // 1) Prefer toUserId passed via state
//           if (navState?.toUserId) {
//             const user = users.find(
//               (u) =>
//                 u._id === navState.toUserId ||
//                 u.id === navState.toUserId ||
//                 u.userId === navState.toUserId
//             );
//             if (user) {
//               return (
//                 (user.firstName && user.lastName
//                   ? `${user.firstName} ${user.lastName}`.trim()
//                   : user.firstName || user.username || user.email) || "User"
//               );
//             }
//           }

//           // 2) Fallback: get 'to' from chatList
//           const savedChatList = localStorage.getItem("chatList");
//           if (savedChatList) {
//             const chatList = JSON.parse(savedChatList);
//             const chat = chatList.find(
//               (c) => c._id === chatHeadId || c.chatHeadId === chatHeadId
//             );
//             if (chat && chat.to) {
//               const user = users.find(
//                 (u) =>
//                   u._id === chat.to || u.id === chat.to || u.userId === chat.to
//               );
//               if (user) {
//                 return (
//                   (user.firstName && user.lastName
//                     ? `${user.firstName} ${user.lastName}`.trim()
//                     : user.firstName || user.username || user.email) ||
//                   `User ${chat.to}`
//                 );
//               }
//             }
//           }
//         } catch {}
//       }

//       // Fallback: try to get from all users using the userId from chat or navigation state
//       const allUsers = localStorage.getItem("allUsers");
//       if (allUsers) {
//         const users = JSON.parse(allUsers);

//         // First, try to get user from navigation state toUserId if available
//         if (navState?.toUserId) {
//           const user = users.find(
//             (u) =>
//               u._id === navState.toUserId ||
//               u.id === navState.toUserId ||
//               u.userId === navState.toUserId
//           );
//           if (user) {
//             const displayName =
//               user.firstName && user.lastName
//                 ? `${user.firstName} ${user.lastName}`.trim()
//                 : user.firstName || user.username || user.email || "User";
//             return displayName;
//           }
//         }

//         // Then try to get from chat list
//         const savedChatList = localStorage.getItem("chatList");
//         if (savedChatList) {
//           const chatList = JSON.parse(savedChatList);
//           const chat = chatList.find(
//             (c) => c._id === chatHeadId || c.chatHeadId === chatHeadId
//           );
//           if (chat && chat.to) {
//             const user = users.find(
//               (u) =>
//                 u._id === chat.to || u.id === chat.to || u.userId === chat.to
//             );
//             if (user) {
//               const displayName =
//                 user.firstName && user.lastName
//                   ? `${user.firstName} ${user.lastName}`.trim()
//                   : user.firstName ||
//                     user.username ||
//                     user.email ||
//                     `User ${chat.to}`;
//               return displayName;
//             }
//           }
//         }
//       }
//     } catch (error) {
//       // Failed to parse saved data
//     }

//     return `User ${chatHeadId}`;
//   }, [chatHeadId, chatListVersion, location, chatUser, groupUsers]);

//   const selectedUserFormatted = useMemo(() => {
//     if (Array.isArray(selectedUser)) {
//       // For group header which returns array with label
//       try {
//         return Object.assign([...selectedUser], {
//           label: toTitleCase(selectedUser.label || "Group Chat"),
//         });
//       } catch {
//         return selectedUser;
//       }
//     }
//     return toTitleCase(selectedUser);
//   }, [selectedUser]);

//   // Show skeleton for header name while name is still resolving
//   const nameLoading = useMemo(() => {
//     if (Array.isArray(selectedUserFormatted)) return false;
//     const s = String(selectedUserFormatted || "");
//     return !s || s === "User" || s.startsWith("User ");
//   }, [selectedUserFormatted]);

//   // Fetch group users from API
//   const fetchGroupUsers = React.useCallback(async () => {
//     if (!chatHeadId) {
//       setGroupUsers([]);
//       return;
//     }

//     // Check if this is a group chat
//     const checkIsGroupChat = () => {
//       try {
//         const chatList = JSON.parse(localStorage.getItem("chatList") || "[]");
//         const chat = chatList.find(
//           (c) => c._id === chatHeadId || c.chatHeadId === chatHeadId
//         );
//         return chat?.isGroup || chat?.isGroupChat || false;
//       } catch {
//         return false;
//       }
//     };

//     const isGroup = checkIsGroupChat();

//     if (!isGroup) {
//       setGroupUsers([]);
//       return;
//     }

//     try {
//       setLoadingGroupUsers(true);
//       const response = await messageService.getGroupDetails(chatHeadId);

//       if (response.success && response.data && response.data.users) {
//         // Transform users to match expected format
//         // CRITICAL: Preserve status field from API for accurate online/offline detection
//         const transformedUsers = response.data.users.map((user) => {
//           const userId = user._id || user.id;
//           const userInfo = user.userInfo || {};

//           return {
//             _id: userId,
//             id: userId,
//             userId: userId,
//             firstName: userInfo.firstName || user.firstName || "",
//             lastName: userInfo.lastName || user.lastName || "",
//             username: userInfo.username || user.username || user.email || "",
//             email: user.email || userInfo.email || "",
//             profileImage:
//               userInfo.profileImage || user.profileImage || user.avatar || null,
//             avatar:
//               userInfo.profileImage || user.profileImage || user.avatar || null,
//             userInfo: userInfo,
//             // CRITICAL: Preserve status from API response for @online/@offline mentions
//             status: user.status || userInfo.status || null,
//           };
//         });

//         setGroupUsers(transformedUsers);
//       } else {
//         // Fallback to localStorage if API fails
//         console.warn(
//           "Group details API response missing users, falling back to localStorage"
//         );
//         setGroupUsers([]);
//       }
//     } catch (error) {
//       console.error("Failed to fetch group users for mentions:", error);
//       // Fallback to empty array - will use localStorage fallback in chatUsers
//       setGroupUsers([]);
//     } finally {
//       setLoadingGroupUsers(false);
//     }
//   }, [chatHeadId]);

//   // Fetch group users when chatHeadId changes (for group chats only)
//   useEffect(() => {
//     fetchGroupUsers();
//   }, [fetchGroupUsers]);

//   // Refresh group users when group members are added/removed
//   useEffect(() => {
//     if (!chatHeadId) return;

//     const handleGroupUpdated = (data) => {
//       // Socket events pass data directly, not in event.detail
//       const eventChatHeadId = data?.data?.chatHeadId || data?.chatHeadId;

//       // Only refresh if it's for the current chat
//       if (eventChatHeadId === chatHeadId) {
//         fetchGroupUsers();
//       }
//     };

//     const handlePeopleAdded = (data) => {
//       const eventChatHeadId = data?.chatHeadId || data?.data?.chatHeadId;

//       if (eventChatHeadId === chatHeadId) {
//         fetchGroupUsers();
//       }
//     };

//     const handleMemberRemoved = (data) => {
//       const eventChatHeadId = data?.chatHeadId || data?.data?.chatHeadId;

//       if (eventChatHeadId === chatHeadId) {
//         fetchGroupUsers();
//       }
//     };

//     // Listen to socket events for group updates
//     if (socketService.socket) {
//       socketService.socket.on("group_updated", handleGroupUpdated);
//       socketService.socket.on("people_added_to_group", handlePeopleAdded);
//       socketService.socket.on("member_removed", handleMemberRemoved);
//     }

//     // Also listen to custom events (these use event.detail)
//     const handleChatListUpdated = () => {
//       // Only refresh if current chat is a group chat
//       try {
//         const chatList = JSON.parse(localStorage.getItem("chatList") || "[]");
//         const chat = chatList.find(
//           (c) => c._id === chatHeadId || c.chatHeadId === chatHeadId
//         );
//         if (chat?.isGroup || chat?.isGroupChat) {
//           fetchGroupUsers();
//         }
//       } catch {
//         // Ignore errors
//       }
//     };

//     window.addEventListener("chat-list-updated", handleChatListUpdated);

//     return () => {
//       if (socketService.socket) {
//         socketService.socket.off("group_updated", handleGroupUpdated);
//         socketService.socket.off("people_added_to_group", handlePeopleAdded);
//         socketService.socket.off("member_removed", handleMemberRemoved);
//       }
//       window.removeEventListener("chat-list-updated", handleChatListUpdated);
//     };
//   }, [chatHeadId, fetchGroupUsers]);

//   // Get messages from Redux (using chatHeadId directly) - moved before chatUsers to avoid initialization error
//   const messages = useMemo(() => {
//     if (chatHeadId && getMessagesForChatRedux && messagesLoaded) {
//       const chatMessages = getMessagesForChatRedux(chatHeadId);
//       return Array.isArray(chatMessages) ? chatMessages : [];
//     }
//     return [];
//   }, [chatHeadId, getMessagesForChatRedux, messagesLoaded]);

//   // Get users for mentions
//   const chatUsers = useMemo(() => {
//     try {
//       const chatList = JSON.parse(localStorage.getItem("chatList") || "[]");
//       const chat = chatList.find(
//         (c) => c._id === chatHeadId || c.chatHeadId === chatHeadId
//       );

//       if (chat?.isGroup || chat?.isGroupChat) {
//         // For group chats, use API-fetched users if available, otherwise fallback to localStorage
//         if (groupUsers.length > 0) {
//           return groupUsers;
//         }

//         // Fallback: get users from allUsers based on participants (if API hasn't loaded yet)
//         const allUsers = JSON.parse(localStorage.getItem("allUsers") || "[]");
//         const participantIds = chat.participants || [];
//         return allUsers.filter((u) => {
//           const userId = u._id || u.id || u.userId;
//           return userId && participantIds.includes(userId);
//         });
//       } else {
//         // For one-on-one chats, get the other user (opponent)
//         const currentUserId = chatUser?._id || chatUser?.id;
//         const allUsers = JSON.parse(localStorage.getItem("allUsers") || "[]");

//         // Try multiple sources to find the opponent user
//         let otherUserId = chat?.to || selectedUserId;

//         // Also try to get from chat name if it contains user info
//         // Sometimes chat.name might have the formatted name we can use

//         // If not found in chat data, try to find from messages
//         if (!otherUserId && messages && messages.length > 0) {
//           // Find a message that's not from current user to get opponent
//           const opponentMessage = messages.find((msg) => {
//             const msgSenderId =
//               msg.senderId?._id ||
//               msg.senderId?.id ||
//               msg.senderId ||
//               msg.sender;
//             return msgSenderId && msgSenderId !== currentUserId;
//           });

//           if (opponentMessage) {
//             const msgSenderId =
//               opponentMessage.senderId?._id ||
//               opponentMessage.senderId?.id ||
//               opponentMessage.senderId ||
//               opponentMessage.sender;
//             if (msgSenderId) {
//               otherUserId = msgSenderId;
//             }
//           }
//         }

//         if (otherUserId) {
//           const otherUser = allUsers.find((u) => {
//             const userId = u._id || u.id || u.userId;
//             return userId && userId === otherUserId;
//           });

//           // If found in allUsers, return formatted user
//           if (otherUser) {
//             // Extract user info - check both direct properties and userInfo nested object
//             let firstName =
//               otherUser.firstName || otherUser.userInfo?.firstName || "";
//             let lastName =
//               otherUser.lastName || otherUser.userInfo?.lastName || "";
//             let username =
//               otherUser.username || otherUser.userInfo?.username || "";
//             let email = otherUser.email || otherUser.userInfo?.email || "";
//             const profileImage =
//               otherUser.profileImage ||
//               otherUser.userInfo?.profileImage ||
//               otherUser.avatar ||
//               null;

//             // If firstName/lastName are empty, try to extract from username (which might be "FirstName LastName")
//             if (
//               (!firstName || !firstName.trim()) &&
//               (!lastName || !lastName.trim()) &&
//               username
//             ) {
//               const nameParts = username.trim().split(/\s+/);
//               if (nameParts.length >= 2) {
//                 firstName = nameParts[0];
//                 lastName = nameParts.slice(1).join(" ");
//               } else if (nameParts.length === 1) {
//                 firstName = nameParts[0];
//               }
//             }

//             // If still no name, try to use chat name as fallback
//             if ((!firstName || !firstName.trim()) && chat?.name) {
//               const nameParts = chat.name.trim().split(/\s+/);
//               if (nameParts.length >= 2) {
//                 firstName = nameParts[0];
//                 lastName = nameParts.slice(1).join(" ");
//               } else if (nameParts.length === 1) {
//                 firstName = nameParts[0];
//               }
//             }

//             return [
//               {
//                 _id: otherUser._id || otherUser.id || otherUser.userId,
//                 id: otherUser._id || otherUser.id || otherUser.userId,
//                 userId: otherUser._id || otherUser.id || otherUser.userId,
//                 firstName: firstName.trim(),
//                 lastName: lastName.trim(),
//                 username:
//                   username || email || `${firstName} ${lastName}`.trim() || "",
//                 email: email,
//                 profileImage: profileImage,
//                 avatar: profileImage,
//                 userInfo: otherUser.userInfo || {
//                   firstName: firstName.trim(),
//                   lastName: lastName.trim(),
//                   username: username,
//                   email: email,
//                   profileImage: profileImage,
//                 },
//               },
//             ];
//           }

//           // If not found in allUsers but we have otherUserId, try to construct from messages
//           if (messages && messages.length > 0) {
//             const opponentMessage = messages.find((msg) => {
//               const msgSenderId =
//                 msg.senderId?._id ||
//                 msg.senderId?.id ||
//                 msg.senderId ||
//                 msg.sender;
//               return msgSenderId && msgSenderId === otherUserId;
//             });

//             if (opponentMessage && opponentMessage.senderId) {
//               const senderInfo = opponentMessage.senderId.userInfo || {};
//               let firstName = senderInfo.firstName || "";
//               let lastName = senderInfo.lastName || "";
//               const email = opponentMessage.senderId.email || "";
//               let username = senderInfo.username || email || "";

//               // If no firstName/lastName, try to extract from email or use chat name
//               if (
//                 (!firstName || !firstName.trim()) &&
//                 (!lastName || !lastName.trim())
//               ) {
//                 // Try to extract from email (before @)
//                 if (email) {
//                   const emailPrefix = email.split("@")[0];
//                   const nameParts = emailPrefix.split(/[._-]/);
//                   if (nameParts.length >= 2) {
//                     firstName = nameParts[0];
//                     lastName = nameParts.slice(1).join(" ");
//                   } else if (nameParts.length === 1) {
//                     firstName = nameParts[0];
//                   }
//                 }

//                 // Fallback to chat name
//                 if ((!firstName || !firstName.trim()) && chat?.name) {
//                   const nameParts = chat.name.trim().split(/\s+/);
//                   if (nameParts.length >= 2) {
//                     firstName = nameParts[0];
//                     lastName = nameParts.slice(1).join(" ");
//                   } else if (nameParts.length === 1) {
//                     firstName = nameParts[0];
//                   }
//                 }
//               }

//               return [
//                 {
//                   _id: otherUserId,
//                   id: otherUserId,
//                   userId: otherUserId,
//                   firstName: firstName.trim(),
//                   lastName: lastName.trim(),
//                   username:
//                     username ||
//                     `${firstName} ${lastName}`.trim() ||
//                     email ||
//                     "",
//                   email: email,
//                   profileImage: senderInfo.profileImage || null,
//                   avatar: senderInfo.profileImage || null,
//                   userInfo: {
//                     ...senderInfo,
//                     firstName: firstName.trim(),
//                     lastName: lastName.trim(),
//                     username: username,
//                     email: email,
//                   },
//                 },
//               ];
//             }
//           }

//           // Last resort: use chat name if available
//           if (
//             chat?.name &&
//             chat.name.trim() &&
//             chat.name !== "User" &&
//             !chat.name.startsWith("User ")
//           ) {
//             const nameParts = chat.name.trim().split(/\s+/);
//             let firstName = "";
//             let lastName = "";
//             if (nameParts.length >= 2) {
//               firstName = nameParts[0];
//               lastName = nameParts.slice(1).join(" ");
//             } else if (nameParts.length === 1) {
//               firstName = nameParts[0];
//             }

//             if (firstName) {
//               return [
//                 {
//                   _id: otherUserId,
//                   id: otherUserId,
//                   userId: otherUserId,
//                   firstName: firstName,
//                   lastName: lastName,
//                   username: chat.name.trim(),
//                   email: "",
//                   profileImage: null,
//                   avatar: null,
//                   userInfo: {
//                     firstName: firstName,
//                     lastName: lastName,
//                     username: chat.name.trim(),
//                   },
//                 },
//               ];
//             }
//           }
//         }

//         return [];
//       }
//       return [];
//     } catch {
//       return [];
//     }
//   }, [chatHeadId, selectedUserId, groupUsers, messages, chatUser]);

//   // Check if this is a group chat
//   const isGroupChat = useMemo(() => {
//     try {
//       const chatList = JSON.parse(localStorage.getItem("chatList") || "[]");
//       const chat = chatList.find(
//         (c) => c._id === chatHeadId || c.chatHeadId === chatHeadId
//       );
//       return chat?.isGroup || chat?.isGroupChat || false;
//     } catch {
//       return false;
//     }
//   }, [chatHeadId]);

//   // Check if this is a request (from navigation state or stored flag)
//   const isRequest = useMemo(() => {
//     const routerState = (location && location.state) || {};
//     const legacyState =
//       (window.history.state && window.history.state.usr) || {};
//     const navState = Object.keys(routerState).length
//       ? routerState
//       : legacyState;
//     return navState?.isRequest === true;
//   }, [location]);

//   // Normalize sender display for UI (Title Case name and uppercase initial)
//   const messagesForView = useMemo(() => {
//     return (messages || []).map((m) => {
//       try {
//         const rawName =
//           m.senderName ||
//           m.sender?.name ||
//           [m.sender?.firstName, m.sender?.lastName].filter(Boolean).join(" ") ||
//           m.sender?.username ||
//           m.sender?.email ||
//           "";
//         const displayName = toTitleCase(String(rawName).trim());
//         const initial = (
//           displayName[0] ||
//           (m.sender?.username || "U")[0] ||
//           "U"
//         ).toUpperCase();

//         const normalizedSender = m.sender ? { ...m.sender } : undefined;
//         if (normalizedSender) {
//           if (normalizedSender.name)
//             normalizedSender.name = toTitleCase(String(normalizedSender.name));
//           if (normalizedSender.firstName)
//             normalizedSender.firstName = toTitleCase(
//               String(normalizedSender.firstName)
//             );
//           if (normalizedSender.lastName)
//             normalizedSender.lastName = toTitleCase(
//               String(normalizedSender.lastName)
//             );
//         }

//         return {
//           ...m,
//           senderName: displayName || m.senderName,
//           senderInitial: initial,
//           sender: normalizedSender || m.sender,
//         };
//       } catch {
//         return m;
//       }
//     });
//   }, [messages]);

//   // Keep hover bar visible while emoji picker is open
//   const [hoveredMessageId, setHoveredMessageIdState] = useState(null);
//   const lastHoveredMessageIdRef = useRef(null);
//   const setHoveredMessageIdSafe = (id) => {
//     // When emoji picker or context menu is open, ignore attempts to clear hover
//     if (
//       (showReactionPicker || showContextMenu) &&
//       (id === null || id === undefined)
//     )
//       return;
//     setHoveredMessageIdState(id);
//     if (id) lastHoveredMessageIdRef.current = id;
//   };
//   const [showContextMenu, setShowContextMenu] = useState(null);
//   const [contextMenuPosition, setContextMenuPosition] = useState({
//     x: 0,
//     y: 0,
//   });
//   const [replyToMessage, setReplyToMessage] = useState(null);
//   const [showReactionPicker, setShowReactionPicker] = useState(null);
//   const [reactionPickerPosition, setReactionPickerPosition] = useState({
//     x: 0,
//     y: 0,
//   });

//   const [showHeaderMenu, setShowHeaderMenu] = useState(false);
//   const [headerMenuPosition, setHeaderMenuPosition] = useState({ x: 0, y: 0 });
//   const [showCallModal, setShowCallModal] = useState(false);
//   const [showVideoCallModal, setShowVideoCallModal] = useState(false);
//   const [incomingCall, setIncomingCall] = useState(null);
//   const [preJoinData, setPreJoinData] = useState(null);
//   // Listen to incoming_call once per mount
//   useEffect(() => {
//     const unsubscribe = socketService.onIncomingCall((payload) => {
//       try {
//         if (payload?.status && payload?.data?.callId) {
//           setIncomingCall({
//             callId: payload.data.callId,
//             callType: payload.data.callType,
//             from: payload.data.initiator?.name,
//             chatName: payload.data.chatName,
//           });
//         }
//       } catch {}
//     });
//     return () => unsubscribe();
//   }, []);

//   const handleAcceptIncoming = async () => {
//     if (!incomingCall) return;
//     try {
//       const resp = await socketService.joinCall(incomingCall.callId);
//       setPreJoinData({
//         token: resp.token,
//         liveKitUrl: resp.liveKitUrl,
//         callId: incomingCall.callId,
//       });
//       setIncomingCall(null);
//       // Open the appropriate modal based on call type
//       if (incomingCall.callType === "video") setShowVideoCallModal(true);
//       else setShowCallModal(true);
//     } catch (e) {
//       // Failed to join incoming call
//     }
//   };

//   const [showForwardModal, setShowForwardModal] = useState(false);
//   const [forwardSourceMessage, setForwardSourceMessage] = useState(null);
//   const [showEditModal, setShowEditModal] = useState(false);
//   const [editSourceMessage, setEditSourceMessage] = useState(null);
//   const [showDiscardModal, setShowDiscardModal] = useState(false);
//   const [discardCallback, setDiscardCallback] = useState(null);
//   // Thread drawer state
//   const [showThreadDrawer, setShowThreadDrawer] = useState(false);
//   const [threadParentMessage, setThreadParentMessage] = useState(null);

//   const bottomRef = useRef(null);
//   const messageRefs = useRef({});
//   const searchRef = useRef(null);
//   const emojiRef = useRef(null);
//   const attachmentRef = useRef(null);
//   const fileInputRef = useRef(null);
//   const textareaRef = useRef(null);
//   const contextMenuRef = useRef(null);
//   const reactionPickerRef = useRef(null);

//   // Get real-time status for the selected user from Redux (populated via join_room)
//   const userStatus = selectedUserId ? getReduxUserStatus(selectedUserId) : null;
//   const status =
//     userStatus?.status === "online"
//       ? "Online"
//       : userStatus?.lastSeen
//       ? `Last seen ${new Date(userStatus.lastSeen).toLocaleString()}`
//       : "Offline";

//   // Track if user is near bottom to decide whether to auto-scroll
//   const [isNearBottom, setIsNearBottom] = useState(true);
//   const messagesContainerRef = useRef(null);
//   // Force scroll to bottom after sending a message/file even if user is reading old messages
//   const [forceScrollToBottom, setForceScrollToBottom] = useState(false);

//   // Disabled periodic refresh to prevent unnecessary API calls and loading
//   // Real-time updates are handled by socket events, not periodic API calls
//   // useEffect(() => {
//   //   if (!chatHeadId || !isConnected || !isAuthenticated) return;

//   //   const refreshInterval = setInterval(async () => {
//   //     try {
//   //       console.log("🔄 Periodic message refresh for chatHeadId:", chatHeadId);

//   //       // Store current scroll position before refresh
//   //       const container = messagesContainerRef.current;
//   //       const scrollTop = container?.scrollTop;
//   //       const scrollHeight = container?.scrollHeight;

//   //       await loadMessages(chatHeadId);

//   //       // Restore scroll position after refresh if user was not near bottom
//   //       if (container && !isNearBottom && scrollTop !== undefined) {
//   //         setTimeout(() => {
//   //           // Calculate new scroll position accounting for potential new messages
//   //           const newScrollHeight = container.scrollHeight;
//   //           const heightDifference = newScrollHeight - scrollHeight;
//   //           container.scrollTop = scrollTop + heightDifference;
//   //         }, 50);
//   //       }
//   //     } catch (error) {
//   //       console.error("❌ Periodic refresh failed:", error);
//   //     }
//   //   }, 5000); // Refresh every 5 seconds

//   //   return () => clearInterval(refreshInterval);
//   // }, [chatHeadId, isConnected, isAuthenticated, loadMessages, isNearBottom]);

//   // Handle scroll detection to know if user is reading old messages
//   const handleScroll = () => {
//     const container = messagesContainerRef.current;
//     if (!container) return;

//     const { scrollTop, scrollHeight, clientHeight } = container;
//     const threshold = 100; // pixels from bottom
//     const nearBottom = scrollHeight - scrollTop - clientHeight < threshold;
//     setIsNearBottom(nearBottom);
//   };

//   useEffect(() => {
//     // Auto-scroll to bottom when:
//     // - user is near bottom (normal behavior), OR
//     // - a send action requested a forced scroll
//     if (messages.length > 0 && (isNearBottom || forceScrollToBottom)) {
//       bottomRef.current?.scrollIntoView({ behavior: "smooth" });
//       if (forceScrollToBottom) {
//         // reset flag after performing the forced scroll
//         setForceScrollToBottom(false);
//       }
//     }
//   }, [messages, isNearBottom, forceScrollToBottom]);

//   // Ensure we scroll to the latest message once the list is fully loaded
//   // and when switching chats. This avoids landing at the top for long threads.
//   useEffect(() => {
//     if (!chatHeadId) return;
//     if (messagesLoaded && !isMessagesLoading && !isRefreshingAfterJoin) {
//       // Next paint to allow DOM to render the list before scrolling
//       setTimeout(() => {
//         try {
//           bottomRef.current?.scrollIntoView({ behavior: "auto" });
//           setIsNearBottom(true);
//         } catch {}
//       }, 0);
//     }
//   }, [chatHeadId, messagesLoaded, isMessagesLoading, isRefreshingAfterJoin]);

//   // Handle message highlighting when navigating from notification
//   useEffect(() => {
//     if (
//       !highlightMessageId ||
//       !messagesLoaded ||
//       isMessagesLoading ||
//       isRefreshingAfterJoin
//     ) {
//       return;
//     }

//     // Wait for messages to render, then scroll to and highlight the message
//     const timer = setTimeout(() => {
//       const messageElement = messageRefs.current[highlightMessageId];
//       if (messageElement) {
//         // Scroll to message
//         messageElement.scrollIntoView({
//           behavior: "smooth",
//           block: "center",
//         });

//         // Trigger highlight animation (will be handled by ChatMessages component)
//         // The highlight will automatically clear after 3 seconds
//       }
//     }, 500); // Small delay to ensure DOM is ready

//     return () => clearTimeout(timer);
//   }, [
//     highlightMessageId,
//     messagesLoaded,
//     isMessagesLoading,
//     isRefreshingAfterJoin,
//     messages,
//   ]);

//   // Clear reply state when a new message is added (after successful send)
//   useEffect(() => {
//     if (replyToMessage && messages.length > 0) {
//       // Check if the last message is from current user and contains the reply text
//       const lastMessage = messages[messages.length - 1];

//       // Only clear if the reply was actually sent (matches the replyToMessage ID)
//       if (
//         lastMessage &&
//         lastMessage.senderId === chatUser?._id &&
//         lastMessage.replyTo &&
//         (lastMessage.replyTo._id === replyToMessage._id ||
//           lastMessage.replyTo.id === replyToMessage._id)
//       ) {
//         // Clear reply state after a short delay to ensure message is displayed
//         const timer = setTimeout(() => {
//           setReplyToMessage(null);
//         }, 100);
//         return () => clearTimeout(timer);
//       }
//     }
//   }, [messages, replyToMessage, chatUser]);

//   useEffect(() => {
//     const textarea = textareaRef.current;
//     if (!textarea) return;
//     const handlePaste = (e) => {
//       if (
//         e.clipboardData &&
//         e.clipboardData.files &&
//         e.clipboardData.files.length > 0
//       ) {
//         const file = e.clipboardData.files[0];
//         if (file.type.startsWith("image/")) {
//           setPendingImage({ file, url: URL.createObjectURL(file) });
//           e.preventDefault();
//         } else {
//           e.preventDefault();
//         }
//       }
//     };
//     textarea.addEventListener("paste", handlePaste);
//     return () => textarea.removeEventListener("paste", handlePaste);
//   }, [textareaRef, setPendingImage]);

//   const handleQuickReaction = async (messageId, emoji, isRemove = false) => {
//     // Prevent reactions on call meta messages (audio/video)
//     try {
//       const msg = messages.find(
//         (m) =>
//           m._id === messageId || m.id === messageId || m.messageId === messageId
//       );
//       const mt =
//         typeof msg?.messageType === "string"
//           ? parseInt(msg.messageType, 10)
//           : msg?.messageType;
//       if (mt === 11 || mt === 12) {
//         return; // do not allow reactions
//       }
//     } catch {}

//     const messagesContainer = document.querySelector(".overflow-y-auto");
//     const scrollPosition = messagesContainer?.scrollTop;
//     const scrollHeight = messagesContainer?.scrollHeight;

//     try {
//       // When removing, backend expects the string "remove" instead of the emoji
//       const payload = isRemove ? "remove" : emoji;
//       await sendMessageReaction(messageId, payload);
//     } catch (error) {
//       // Failed to send reaction
//     }

//     setTimeout(() => {
//       if (messagesContainer && scrollPosition !== undefined) {
//         const isNearBottom = scrollHeight - scrollPosition < 100;
//         if (!isNearBottom) {
//           messagesContainer.scrollTop = scrollPosition;
//         }
//       }
//     }, 10);
//   };

//   const handleShowContextMenu = (messageId, e) => {
//     e.preventDefault();
//     e.stopPropagation();

//     const viewportWidth = window.innerWidth;
//     const viewportHeight = window.innerHeight;

//     const clickX = e.clientX;
//     const clickY = e.clientY;

//     const menuWidth = 200;
//     const menuHeight = 200;

//     let x = clickX;
//     let y = clickY;

//     if (clickX + menuWidth > viewportWidth) {
//       x = clickX - menuWidth;
//     }

//     if (clickY + menuHeight > viewportHeight) {
//       y = clickY - menuHeight;
//     }

//     if (x < 0) {
//       x = 10;
//     }

//     if (y < 0) {
//       y = 10;
//     }

//     setContextMenuPosition({ x, y });
//     // Keep hover visible while the menu is open
//     setHoveredMessageIdState(messageId);
//     setShowContextMenu(showContextMenu === messageId ? null : messageId);
//   };

//   const handleShowReactionPicker = (messageId, e) => {
//     // Prevent opening reaction picker on call meta messages (audio/video)
//     try {
//       const msg = messages.find(
//         (m) =>
//           m._id === messageId || m.id === messageId || m.messageId === messageId
//       );
//       const mt =
//         typeof msg?.messageType === "string"
//           ? parseInt(msg.messageType, 10)
//           : msg?.messageType;
//       if (mt === 11 || mt === 12) {
//         return; // do not show reaction picker
//       }
//     } catch {}
//     e.preventDefault();
//     e.stopPropagation();
//     setReactionPickerPosition({ x: e.clientX, y: e.clientY });
//     // Ensure the hover bar stays visible for the active message
//     setHoveredMessageIdState(messageId);
//     setShowReactionPicker(showReactionPicker === messageId ? null : messageId);
//   };

//   const handleContextMenuAction = (action, messageId) => {
//     if (action === "forward") {
//       const message = messages.find(
//         (m) =>
//           m._id === messageId || m.id === messageId || m.messageId === messageId
//       );
//       setForwardSourceMessage(message || null);
//       setShowForwardModal(true);
//     } else if (action === "copy-text") {
//       const message = messages.find(
//         (m) =>
//           m._id === messageId || m.id === messageId || m.messageId === messageId
//       );
//       if (message) {
//         // Copy the message text to clipboard
//         const textToCopy = message.text || message.message || "";
//         navigator.clipboard
//           .writeText(textToCopy)
//           .then(() => {
//             toast.success("Message copied to clipboard");
//           })
//           .catch(() => {
//             // Fallback for older browsers
//             const textArea = document.createElement("textarea");
//             textArea.value = textToCopy;
//             document.body.appendChild(textArea);
//             textArea.select();
//             document.execCommand("copy");
//             document.body.removeChild(textArea);
//             toast.success("Message copied to clipboard");
//           });
//       }
//     } else if (action === "edit-message") {
//       // Inline editing is now handled in ChatMessages component
//       // This handler is kept for backward compatibility but won't be used
//       // The edit action is handled directly in ChatMessages via handleEditAction
//     } else if (action === "delete-message") {
//       const message = messages.find(
//         (m) =>
//           m._id === messageId || m.id === messageId || m.messageId === messageId
//       );
//       if (message) {
//         // Check if message is already deleted
//         // CRITICAL: Only mark as deleted if isDeleted is explicitly true
//         // deletedBy alone should NOT mark a message as deleted
//         const isDeleted =
//           message.isDeleted === true || message.isDeleted === "true"
//             ? true
//             : false;

//         if (isDeleted) {
//           toast.error("Message is already deleted");
//           return;
//         }

//         // Only allow deleting own messages
//         const currentUserId = chatUser?._id || chatUser?.id;
//         const messageSenderId = message.senderId || message.sender;
//         if (currentUserId && messageSenderId === currentUserId) {
//           // Delete message handler will be called from ChatMessages
//           // This is handled via onDeleteMessage prop
//         } else {
//           toast.error("You can only delete your own messages");
//         }
//       }
//     }
//     setShowContextMenu(null);
//   };

//   // Close emoji picker and hover bar on outside click
//   useEffect(() => {
//     if (!showReactionPicker) return;
//     const handleOutside = (event) => {
//       const pickerEl = reactionPickerRef.current;
//       if (pickerEl && !pickerEl.contains(event.target)) {
//         setShowReactionPicker(null);
//         setHoveredMessageIdState(null);
//       }
//     };
//     document.addEventListener("mousedown", handleOutside);
//     return () => document.removeEventListener("mousedown", handleOutside);
//   }, [showReactionPicker]);

//   // Close context menu and hover bar on outside click
//   useEffect(() => {
//     if (!showContextMenu) return;
//     const handleOutside = (event) => {
//       const menuEl = contextMenuRef.current;
//       if (menuEl && !menuEl.contains(event.target)) {
//         setShowContextMenu(null);
//         setShowReactionPicker(null);
//         setHoveredMessageIdState(null);
//       }
//     };
//     document.addEventListener("mousedown", handleOutside);
//     return () => document.removeEventListener("mousedown", handleOutside);
//   }, [showContextMenu]);

//   const handleReply = (messageId) => {
//     // Be tolerant of different id shapes coming from API/socket
//     const message = messages.find(
//       (m) =>
//         m.id === messageId || m._id === messageId || m.messageId === messageId
//     );
//     if (message) {
//       setReplyToMessage({
//         // Normalize minimal fields ReplyPreview expects
//         _id: message._id || message.id || message.messageId,
//         senderName:
//           message.senderName ||
//           message.sender?.name ||
//           message.sender?.firstName + " " + message.sender?.lastName ||
//           message.sender?.username ||
//           message.sender?.email ||
//           (message.senderId === chatUser?._id ? "You" : "Unknown User"),
//         text: message.text || message.message || "",
//         time: message.time || null,
//         // Include message type and file/image data for proper preview
//         messageType: message.messageType || message.type,
//         type: message.type,
//         fileCategory: message.fileCategory,
//         fileType: message.fileType,
//         imageUrl: message.imageUrl,
//         fileUrl: message.fileUrl,
//         fileName: message.fileName,
//         fileSize: message.fileSize,
//         fileIcon: message.fileIcon,
//       });
//     }
//     setShowContextMenu(null);
//     textareaRef.current?.focus();
//   };

//   const handleEmojiClick = ({ emoji }) => {
//     const messagesContainer = document.querySelector(".overflow-y-auto");
//     const scrollPosition = messagesContainer?.scrollTop;

//     const txt = textareaRef.current;
//     const start = txt.selectionStart;
//     const end = txt.selectionEnd;
//     const before = input.slice(0, start);
//     const after = input.slice(end);
//     setInput(before + emoji + after);

//     setTimeout(() => {
//       txt.focus();
//       txt.setSelectionRange(start + emoji.length, start + emoji.length);
//       if (messagesContainer && scrollPosition !== undefined) {
//         messagesContainer.scrollTop = scrollPosition;
//       }
//     }, 0);
//   };

//   // Cloud files option removed

//   const handleDeviceUpload = () => {
//     fileInputRef.current?.click();
//     setShowAttachmentMenu(false);
//   };

//   const handleFileSelect = (event) => {
//     const files = event.target.files;
//     if (files && files.length > 0) {
//       const file = files[0];

//       // Import fileService to validate file
//       import("../../services/fileService")
//         .then(({ default: fileService }) => {
//           const validation = fileService.validateFile(file);
//           if (!validation.isValid) {
//             // Show as success toast (green) instead of error (red)
//             toast.success(validation.errors.join(", "));
//             return;
//           }

//           if (file.type.startsWith("image/")) {
//             setPendingImage({ file, url: URL.createObjectURL(file) });
//           } else {
//             // For non-image files, show a preview with file info
//             const fileInfo = {
//               name: file.name,
//               size: fileService.formatFileSize(file.size),
//               type: file.type,
//               category: fileService.getFileTypeCategory(file.type),
//               icon: fileService.getFileIcon(file.type),
//             };
//             setPendingImage({ file, url: null, fileInfo });
//           }
//         })
//         .catch((error) => {
//           toast.error("Failed to process file");
//         });
//     }
//     event.target.value = "";
//   };

//   const handleSend = async () => {
//     // Prevent sending messages if user has left the group
//     if (isLeft) {
//       toast.error(
//         "You can't send messages because you are not a member of the chat."
//       );
//       return;
//     }

//     if (pendingImage) {
//       // Handle file upload
//       try {
//         if (!chatHeadId) {
//           return;
//         }

//         // Store the file reference before clearing preview
//         const fileToUpload = pendingImage.file;

//         // Clear pending image immediately to remove preview
//         setPendingImage(null);

//         // Use sendFileMessage for file uploads
//         await sendFileMessage(
//           chatHeadId,
//           fileToUpload,
//           2, // messageType 2 for file messages
//           replyToMessage?._id || null,
//           replyToMessage
//         );

//         // After sending, ensure we jump to the latest message
//         setForceScrollToBottom(true);

//         // Update chat list if this is the first message in a new conversation
//         try {
//           const savedChatList = localStorage.getItem("chatList");
//           if (savedChatList) {
//             const chatList = JSON.parse(savedChatList);
//             const existingChat = chatList.find(
//               (c) => c._id === chatHeadId || c.chatHeadId === chatHeadId
//             );

//             if (!existingChat) {
//               // This is a new conversation, add it to the chat list
//               const newChat = {
//                 _id: chatHeadId,
//                 chatHeadId: chatHeadId,
//                 name: selectedUser,
//                 to: selectedUserId,
//                 participants: [chatUser._id, selectedUserId].filter(Boolean),
//                 profileImage: (() => {
//                   try {
//                     const allUsers = JSON.parse(
//                       localStorage.getItem("allUsers") || "[]"
//                     );
//                     const u = allUsers.find(
//                       (x) =>
//                         x._id === selectedUserId ||
//                         x.id === selectedUserId ||
//                         x.userId === selectedUserId
//                     );
//                     return u?.avatar || u?.userInfo?.profileImage || null;
//                   } catch {
//                     return null;
//                   }
//                 })(),
//                 lastMessage: fileToUpload.name,
//                 unreadCount: 0,
//                 isOnline: false,
//                 isRequest: false,
//                 lastMessageTime: new Date().toISOString(),
//               };

//               const updatedList = [newChat, ...chatList];
//               localStorage.setItem("chatList", JSON.stringify(updatedList));

//               // Trigger chat list update event
//               window.dispatchEvent(new Event("chat-list-updated"));
//             }
//           }
//         } catch (error) {
//           // Failed to update chat list
//         }
//       } catch (error) {
//         // Show error to user
//         const errorMessage =
//           error?.message || error?.toString() || "Unknown error occurred";
//         toast.error("Failed to upload file: " + errorMessage);
//       }
//       return;
//     }

//     const text = input.trim();
//     if (!text || !activeChat) return;

//     // Prevent sending messages if user has left the group
//     if (isLeft) {
//       toast.error(
//         "You can't send messages because you are not a member of the chat."
//       );
//       return;
//     }

//     // Declare extractedMentions outside try-catch so it's accessible in error handling
//     let extractedMentions = [];

//     try {
//       if (!chatHeadId) {
//         return;
//       }

//       // Always re-extract mentions from text to ensure accuracy
//       // This ensures mentions are always detected correctly, even when typing manually or when text comes after mention
//       const mentionRegex = /@(\w+(?:\s+\w+)*)/g;
//       extractedMentions = [];
//       let match;

//       // Debug: Log initial state before extraction
//       console.log("🔍 Starting mention extraction:", {
//         text,
//         isGroupChat,
//         groupUsersCount: groupUsers.length,
//         chatUsersCount: chatUsers.length,
//         hasGroupUsers: groupUsers.length > 0,
//       });

//       while ((match = mentionRegex.exec(text)) !== null) {
//         const mentionText = match[0]; // e.g., "@Everyone with text"
//         const query = match[1]; // e.g., "Everyone with text"
//         const offset = match.index;

//         // Check if it's @everyone, @online, or @offline
//         const queryLower = query.toLowerCase().trim();
//         if (queryLower === "everyone" || queryLower.startsWith("everyone ")) {
//           // For @everyone, use fixed length of 9 characters (for "@Everyone")
//           // The regex might match more (e.g., "@Everyone with text"), but we only want "@Everyone"
//           const mentionLength = 9; // Fixed length for "@Everyone"

//           if (isGroupChat && groupUsers.length > 0) {
//             groupUsers.forEach((user) => {
//               const userId = user._id || user.id || user.userId;
//               if (userId) {
//                 extractedMentions.push({
//                   userId,
//                   offset,
//                   length: mentionLength,
//                   type: "everyone",
//                 });
//               }
//             });
//           }
//         } else if (queryLower === "online" || queryLower.startsWith("online ")) {
//           // For @online, calculate length based on actual matched text
//           const actualMentionText = text.substring(offset);
//           const onlineMatch = actualMentionText.match(/^(@online)/i);
//           const mentionLength = onlineMatch ? onlineMatch[0].length : 7; // "@Online" = 7 characters

//           // CRITICAL: Use same user list as @everyone (groupUsers from API)
//           // CRITICAL: Exclude current user from @online mentions (per team requirement)
//           if (isGroupChat && groupUsers.length > 0) {
//             // Filter online users - EXCLUDE current user
//             // Use multi-source status check for accurate detection
//             groupUsers.forEach((user) => {
//               const userId = user._id || user.id || user.userId;
//               if (userId) {
//                 // CRITICAL: Exclude current user - don't include them in @online mentions
//                 if (userId === chatUser?._id || userId === chatUser?.id) {
//                   return; // Skip current user
//                 }

//                 // Multi-source status check (same pattern as GroupDetailsDropdown)
//                 let isOnline = false;

//                 // Priority 1: Check status directly from API response (groupUsers from API)
//                 // This is the most reliable source as it comes from getGroupDetails API
//                 if (
//                   user.status &&
//                   (user.status === "online" || user.status === "offline")
//                 ) {
//                   isOnline = user.status === "online";
//                 } else {
//                   // Priority 2: Check Redux state for real-time updates (from socket events)
//                   // This ensures status updates in real-time when users connect/disconnect
//                   const statusInfo = getReduxUserStatus(userId);
//                   if (
//                     statusInfo &&
//                     (statusInfo.status === "online" ||
//                       statusInfo.status === "offline")
//                   ) {
//                     isOnline = statusInfo.status === "online";
//                   } else {
//                     // Priority 3: Fallback to userInfo.status === "active" (backward compatibility)
//                     if (user?.userInfo?.status === "active") {
//                       isOnline = true;
//                     }
//                     // If no status found, default to offline (don't include in @online)
//                   }
//                 }

//                 // Only add to mentions if user is actually online
//                 if (isOnline) {
//                   extractedMentions.push({
//                     userId,
//                     offset,
//                     length: mentionLength,
//                     type: "online",
//                   });
//                 }
//               }
//             });
//           }
//           // Note: If groupUsers is empty, mentions array will be empty but message will still send
//         } else if (queryLower === "offline" || queryLower.startsWith("offline ")) {
//           // For @offline, calculate length based on actual matched text
//           const actualMentionText = text.substring(offset);
//           const offlineMatch = actualMentionText.match(/^(@offline)/i);
//           const mentionLength = offlineMatch ? offlineMatch[0].length : 8; // "@Offline" = 8 characters

//           // CRITICAL: Use same user list as @everyone (groupUsers from API)
//           // CRITICAL: Exclude current user from @offline mentions (per team requirement)
//           if (isGroupChat && groupUsers.length > 0) {
//             // Filter offline users - EXCLUDE current user
//             // Use multi-source status check for accurate detection
//             groupUsers.forEach((user) => {
//               const userId = user._id || user.id || user.userId;
//               if (userId) {
//                 // CRITICAL: Exclude current user - don't include them in @offline mentions
//                 if (userId === chatUser?._id || userId === chatUser?.id) {
//                   return; // Skip current user
//                 }

//                 // Multi-source status check (same pattern as GroupDetailsDropdown)
//                 let isOffline = false;

//                 // Priority 1: Check status directly from API response (groupUsers from API)
//                 // This is the most reliable source as it comes from getGroupDetails API
//                 if (
//                   user.status &&
//                   (user.status === "online" || user.status === "offline")
//                 ) {
//                   isOffline = user.status === "offline";
//                 } else {
//                   // Priority 2: Check Redux state for real-time updates (from socket events)
//                   // This ensures status updates in real-time when users connect/disconnect
//                   const statusInfo = getReduxUserStatus(userId);
//                   if (
//                     statusInfo &&
//                     (statusInfo.status === "online" ||
//                       statusInfo.status === "offline")
//                   ) {
//                     isOffline = statusInfo.status === "offline";
//                   } else {
//                     // Priority 3: Fallback to userInfo.status === "active" means online
//                     if (user?.userInfo?.status === "active") {
//                       isOffline = false;
//                     } else {
//                       // Priority 4: Default to offline if no status found
//                       isOffline = true;
//                     }
//                   }
//                 }

//                 // Only add to mentions if user is actually offline
//                 if (isOffline) {
//                   extractedMentions.push({
//                     userId,
//                     offset,
//                     length: mentionLength,
//                     type: "offline",
//                   });
//                 }
//               }
//             });
//           }
//           // Note: If groupUsers is empty, mentions array will be empty but message will still send
//         } else {
//           // For user mentions, extract only the actual mention text (stop at first space or punctuation)
//           // The regex might match too much (e.g., "@John Doe with text"), so we need to find the actual user name
//           const queryTrimmed = query.trim();
//           const queryParts = queryTrimmed.split(/\s+/);

//           // Try to find the user by matching progressively longer parts of the query
//           let matchedUser = null;
//           let matchedName = "";

//           // Try matching from longest to shortest (e.g., "John Doe", then "John")
//           for (let i = queryParts.length; i > 0; i--) {
//             const testQuery = queryParts.slice(0, i).join(" ").toLowerCase();

//             const user = chatUsers.find((u) => {
//               const fullName = `${u.firstName || ""} ${u.lastName || ""}`
//                 .trim()
//                 .toLowerCase();
//               const username = u.username?.toLowerCase() || "";
//               const email = u.email?.toLowerCase() || "";

//               return (
//                 fullName === testQuery ||
//                 fullName.startsWith(testQuery + " ") ||
//                 username === testQuery ||
//                 email === testQuery
//               );
//             });

//             if (user) {
//               matchedUser = user;
//               matchedName = queryParts.slice(0, i).join(" ");
//               break;
//             }
//           }

//           if (matchedUser) {
//             const userId =
//               matchedUser._id || matchedUser.id || matchedUser.userId;
//             // Calculate length based on the actual matched name
//             const actualMentionLength = `@${matchedName}`.length;

//             extractedMentions.push({
//               userId,
//               offset,
//               length: actualMentionLength,
//               type: "user",
//             });
//           }
//         }
//       }

//       const finalMentions = extractedMentions;

//       // Debug: Log mentions extraction for troubleshooting
//       console.log("📤 Sending message with mentions:", {
//         text,
//         mentionCount: finalMentions.length,
//         mentions: finalMentions,
//         isGroupChat,
//         groupUsersCount: groupUsers.length,
//         chatUsersCount: chatUsers.length,
//         hasGroupUsers: groupUsers.length > 0,
//         mentionTypes: finalMentions.map((m) => m.type),
//         onlineCount: finalMentions.filter((m) => m.type === "online").length,
//         offlineCount: finalMentions.filter((m) => m.type === "offline").length,
//         everyoneCount: finalMentions.filter((m) => m.type === "everyone").length,
//       });

//       // CRITICAL: Console log payload for @everyone and @online mentions
//       const hasEveryoneMention = finalMentions.some((m) => m.type === "everyone");
//       const hasOnlineMention = finalMentions.some((m) => m.type === "online");
//       const hasOfflineMention = finalMentions.some((m) => m.type === "offline");

//       if (hasEveryoneMention) {
//         const everyoneMentions = finalMentions.filter((m) => m.type === "everyone");
//         console.log("🔵 @EVERYONE Payload:", {
//           message: text,
//           chatHeadId,
//           messageType: 1,
//           mentions: everyoneMentions,
//           mentionCount: everyoneMentions.length,
//           userIds: everyoneMentions.map((m) => m.userId),
//           payload: {
//             senderId: chatUser?._id || chatUser?.id,
//             chatHeadId: chatHeadId,
//             message: text,
//             messageType: 1,
//             mentions: everyoneMentions,
//           },
//         });
//       }

//       if (hasOnlineMention) {
//         const onlineMentions = finalMentions.filter((m) => m.type === "online");
//         console.log("🟢 @ONLINE Payload:", {
//           message: text,
//           chatHeadId,
//           messageType: 1,
//           mentions: onlineMentions,
//           mentionCount: onlineMentions.length,
//           userIds: onlineMentions.map((m) => m.userId),
//           payload: {
//             senderId: chatUser?._id || chatUser?.id,
//             chatHeadId: chatHeadId,
//             message: text,
//             messageType: 1,
//             mentions: onlineMentions,
//           },
//         });
//       }

//       if (hasOfflineMention) {
//         const offlineMentions = finalMentions.filter((m) => m.type === "offline");
//         console.log("⚫ @OFFLINE Payload:", {
//           message: text,
//           chatHeadId,
//           messageType: 1,
//           mentions: offlineMentions,
//           mentionCount: offlineMentions.length,
//           userIds: offlineMentions.map((m) => m.userId),
//           payload: {
//             senderId: chatUser?._id || chatUser?.id,
//             chatHeadId: chatHeadId,
//             message: text,
//             messageType: 1,
//             mentions: offlineMentions,
//           },
//         });
//       }

//       // Use sendReplyMessage if replying, otherwise use regular sendMessage
//       // CRITICAL: Message should send even if mentions array is empty (for @online/@offline when no users match)
//       if (replyToMessage?._id) {
//         await sendReplyMessage(
//           chatHeadId,
//           text,
//           1,
//           replyToMessage._id,
//           replyToMessage,
//           finalMentions // Pass extracted mentions (can be empty array)
//         );
//       } else {
//         await sendMessage(chatHeadId, text, 1, finalMentions); // Pass extracted mentions (can be empty array)
//       }

//       // Clear input field and mentions immediately after sending
//       setInput("");
//       setMentions([]);

//       // Don't clear replyToMessage immediately - let it clear after the message is processed
//       // setReplyToMessage(null);

//       // Clear Redux draft immediately after send (backend also deletes)
//       if (chatHeadId && deleteDraft) {
//         try {
//           deleteDraft(chatHeadId);
//         } catch {}
//       }

//       // Force clear any local draft as well
//       if (chatHeadId) {
//         try {
//           localStorage.removeItem(`draft_${chatHeadId}`);
//         } catch {}
//       }

//       // After sending, ensure we jump to the latest message
//       setForceScrollToBottom(true);

//       // Update chat list if this is the first message in a new conversation
//       try {
//         const savedChatList = localStorage.getItem("chatList");
//         if (savedChatList) {
//           const chatList = JSON.parse(savedChatList);
//           const existingChat = chatList.find(
//             (c) => c._id === chatHeadId || c.chatHeadId === chatHeadId
//           );

//           if (!existingChat) {
//             // This is a new conversation, add it to the chat list
//             const newChat = {
//               _id: chatHeadId,
//               chatHeadId: chatHeadId,
//               name: selectedUser,
//               to: selectedUserId,
//               participants: [chatUser._id, selectedUserId].filter(Boolean),
//               profileImage: (() => {
//                 try {
//                   const allUsers = JSON.parse(
//                     localStorage.getItem("allUsers") || "[]"
//                   );
//                   const u = allUsers.find(
//                     (x) =>
//                       x._id === selectedUserId ||
//                       x.id === selectedUserId ||
//                       x.userId === selectedUserId
//                   );
//                   return u?.avatar || u?.userInfo?.profileImage || null;
//                 } catch {
//                   return null;
//                 }
//               })(),
//               lastMessage: text,
//               unreadCount: 0,
//               isOnline: false,
//               isRequest: false,
//               lastMessageTime: new Date().toISOString(),
//             };

//             const updatedList = [newChat, ...chatList];
//             localStorage.setItem("chatList", JSON.stringify(updatedList));

//             // Don't trigger chat list update event - prevents sidebar refresh
//             // window.dispatchEvent(new Event("chat-list-updated"));
//           }
//         }
//       } catch (error) {
//         // Failed to update chat list (non-critical, don't block message send)
//         console.warn("Failed to update chat list after send:", error);
//       }
//     } catch (error) {
//       // CRITICAL: Log error to help debug why messages aren't sending
//       console.error("❌ Error sending message:", error);
//       console.error("Error details:", {
//         chatHeadId,
//         text: text?.substring(0, 50) + "...",
//         isGroupChat,
//         groupUsersCount: groupUsers.length,
//         extractedMentionsCount: extractedMentions?.length || 0,
//         errorMessage: error?.message,
//         errorStack: error?.stack,
//       });
//       toast.error("Failed to send message. Please try again.");
//       // Don't clear input on error - let user retry
//     }
//   };

//   const onKeyDown = (e) => {
//     if (e.key === "Enter" && !e.shiftKey) {
//       e.preventDefault();
//       handleSend();
//     }
//     if (e.ctrlKey || e.metaKey) {
//       if (e.key === "b") {
//         e.preventDefault();
//         formatSelectedText("**", "**");
//       } else if (e.key === "i") {
//         e.preventDefault();
//         formatSelectedText("*", "*");
//       } else if (e.key === "u") {
//         e.preventDefault();
//         formatSelectedText("__", "__");
//       } else if (e.key === "`") {
//         e.preventDefault();
//         formatSelectedText("`", "`");
//       }
//     }
//   };

//   // Handle typing indicator and improved draft logic
//   const handleInputChange = (value) => {
//     // Prevent typing if user has left the group
//     if (isLeft) {
//       return;
//     }

//     setInput(value);
//     setIsTyping(true);

//     // Clear existing timeout
//     if (typingTimeout) {
//       clearTimeout(typingTimeout);
//     }

//     // Send typing indicator
//     if (activeChat && value.trim()) {
//       sendTypingIndicator(activeChat, value);
//     }

//     // Set timeout to mark as not typing after 1 second of no input
//     const newTimeout = setTimeout(() => {
//       setIsTyping(false);
//     }, 1000);
//     setTypingTimeout(newTimeout);

//     // Do not clear server draft while typing; only clear when sending
//   };

//   const formatSelectedText = (before, after) => {
//     const textarea = textareaRef.current;
//     if (!textarea) return;

//     const start = textarea.selectionStart;
//     const end = textarea.selectionEnd;
//     const selectedText = input.slice(start, end);

//     if (selectedText) {
//       const beforeText = input.slice(0, start);
//       const afterText = input.slice(end);
//       const newText = beforeText + before + selectedText + after + afterText;
//       setInput(newText);
//       setTimeout(() => {
//         textarea.focus();
//         textarea.setSelectionRange(start + before.length, end + before.length);
//       }, 0);
//     } else {
//       const beforeText = input.slice(0, start);
//       const afterText = input.slice(end);
//       const newText = beforeText + before + after + afterText;
//       setInput(newText);

//       setTimeout(() => {
//         textarea.focus();
//         textarea.setSelectionRange(
//           start + before.length,
//           start + before.length
//         );
//       }, 0);
//     }
//   };

//   // Messages are now managed by the chat context
//   // No need to filter from messagesData anymore

//   if (!selectedUser && !isNewChatMode) {
//     return (
//       <div className="flex items-center justify-center h-full sidebar-bg sidebar-secondary-text">
//         <p className="text-lg sidebar-text">Please tap to select a chat.</p>
//       </div>
//     );
//   }

//   // Add error boundary for debugging
//   if (!chatUser) {
//     // Show minimal loading in messages area instead of full screen
//     return (
//       <div className="flex flex-col h-screen sidebar-bg sidebar-text">
//         {/* Header placeholder */}
//         <div className="flex items-center justify-between p-4 border-b sidebar-border">
//           <div className="flex items-center gap-3">
//             <Skeleton className="h-10 w-10 rounded-full" />
//             <Skeleton className="h-4 w-32" />
//           </div>
//         </div>

//         {/* Messages area with loading */}
//         <div className="flex-1 flex flex-col justify-center p-4 space-y-4">
//           {/* Incoming message skeletons (left side) */}
//           <div className="flex items-start space-x-3">
//             <Skeleton className="h-8 w-8 rounded-full flex-shrink-0" />
//             <div className="flex flex-col space-y-2">
//               <Skeleton className="h-4 w-16 rounded" />
//               <Skeleton className="h-12 w-48 rounded-2xl" />
//             </div>
//           </div>

//           <div className="flex items-start space-x-3">
//             <Skeleton className="h-8 w-8 rounded-full flex-shrink-0" />
//             <div className="flex flex-col space-y-2">
//               <Skeleton className="h-4 w-16 rounded" />
//               <Skeleton className="h-8 w-32 rounded-2xl" />
//             </div>
//           </div>

//           {/* Outgoing message skeletons (right side) */}
//           <div className="flex items-start space-x-3 justify-end">
//             <div className="flex flex-col space-y-2 items-end">
//               <Skeleton className="h-4 w-12 rounded" />
//               <Skeleton className="h-10 w-40 rounded-2xl" />
//             </div>
//             <Skeleton className="h-8 w-8 rounded-full flex-shrink-0" />
//           </div>

//           <div className="flex items-start space-x-3 justify-end">
//             <div className="flex flex-col space-y-2 items-end">
//               <Skeleton className="h-4 w-12 rounded" />
//               <Skeleton className="h-14 w-36 rounded-2xl" />
//             </div>
//             <Skeleton className="h-8 w-8 rounded-full flex-shrink-0" />
//           </div>
//         </div>

//         {/* Footer placeholder */}
//         <div className="p-4 border-t sidebar-border">
//           <div className="flex items-center space-x-3">
//             {/* Emoji button skeleton */}
//             <Skeleton className="h-10 w-10 rounded-full" />
//             {/* Attachment button skeleton */}
//             <Skeleton className="h-10 w-10 rounded-full" />
//             {/* Input box skeleton */}
//             <Skeleton className="flex-1 h-11 rounded-xl" />
//             {/* Send button skeleton */}
//             <Skeleton className="h-11 w-11 rounded-full" />
//           </div>
//         </div>
//       </div>
//     );
//   }

//   if (!activeChat) {
//     // No active chat, creating one
//   }

//   // No full-screen loading - chat window always renders with header and footer

//   return (
//     <div className="flex flex-col h-screen sidebar-bg sidebar-text">
//       {/* Hidden file input */}
//       <input
//         ref={fileInputRef}
//         type="file"
//         onChange={handleFileSelect}
//         style={{ display: "none" }}
//         accept="*/*"
//       />

//       {/* Header */}
//       <ChatHeader
//         selectedUser={selectedUserFormatted}
//         nameLoading={nameLoading}
//         status={status}
//         showSearch={showSearch}
//         setShowSearch={setShowSearch}
//         searchQuery={searchQuery}
//         setSearchQuery={setSearchQuery}
//         showHeaderMenu={showHeaderMenu}
//         setShowHeaderMenu={setShowHeaderMenu}
//         headerMenuPosition={headerMenuPosition}
//         setHeaderMenuPosition={setHeaderMenuPosition}
//         darkMode={darkMode}
//         onVoiceCall={() => setShowCallModal(true)}
//         onVideoCall={() => setShowVideoCallModal(true)}
//         isConnected={isConnected}
//         getUserStatus={getReduxUserStatus}
//         selectedUserId={selectedUserId}
//         chatHeadId={chatHeadId}
//         onDeleteChat={() => navigate("/chatwindow")}
//         onBack={(() => {
//           const navState =
//             (window.history.state && window.history.state.usr) || {};
//           const isRequest = navState?.isRequest === true;
//           // Always provide a back handler on small screens to return to chat list
//           const isMobile =
//             typeof window !== "undefined" && window.innerWidth < 768;
//           if (isMobile) {
//             return () => navigate("/chatwindow");
//           }
//           if (!isRequest) return null;
//           return () => navigate(-1); // Go back to requests list
//         })()}
//         // New chat search props
//         isNewChatMode={isNewChatMode}
//         userSearchQuery={userSearchQuery}
//         setUserSearchQuery={setUserSearchQuery}
//         handleUserSearch={handleUserSearch}
//         searchResults={searchResults}
//         showUserSearch={showUserSearch}
//         setShowUserSearch={setShowUserSearch}
//         handleUserSelect={handleUserSelect}
//         loadingUsers={loadingUsers}
//         currentUserId={chatUser?._id || chatUser?.id}
//         isLeft={isLeft}
//         // Message search navigation props
//         messages={messagesForView}
//         messageRefs={messageRefs}
//       />

//       {/* Voice Call Modal */}
//       <CallModal
//         open={showCallModal}
//         onClose={() => setShowCallModal(false)}
//         caller={{
//           fullName:
//             chatUser?.firstName && chatUser?.lastName
//               ? `${chatUser.firstName} ${chatUser.lastName}`.trim()
//               : chatUser?.firstName ||
//                 chatUser?.username ||
//                 chatUser?.email ||
//                 "You",
//           initials: (
//             chatUser?.firstName?.[0] ||
//             chatUser?.username?.[0] ||
//             "Y"
//           ).toUpperCase(),
//         }}
//         callee={{
//           fullName: Array.isArray(selectedUserFormatted)
//             ? selectedUserFormatted.label || "Group Chat"
//             : selectedUserFormatted || "Unknown User",
//           initials: Array.isArray(selectedUser)
//             ? "G"
//             : (String(selectedUserFormatted || "U")[0] || "U").toUpperCase(),
//         }}
//         chatHeadId={chatHeadId}
//         preJoin={preJoinData}
//         onSwitchToVideo={() => {
//           setShowCallModal(false);
//           setShowVideoCallModal(true);
//         }}
//       />
//       {/* Video Call Modal */}
//       <VideoCallModal
//         open={showVideoCallModal}
//         onClose={() => setShowVideoCallModal(false)}
//         caller={{
//           fullName:
//             chatUser?.firstName && chatUser?.lastName
//               ? `${chatUser.firstName} ${chatUser.lastName}`.trim()
//               : chatUser?.firstName ||
//                 chatUser?.username ||
//                 chatUser?.email ||
//                 "You",
//           initials: (
//             chatUser?.firstName?.[0] ||
//             chatUser?.username?.[0] ||
//             "Y"
//           ).toUpperCase(),
//         }}
//         callee={{
//           fullName: Array.isArray(selectedUserFormatted)
//             ? selectedUserFormatted.label || "Group Chat"
//             : selectedUserFormatted || "Unknown User",
//           initials: Array.isArray(selectedUser)
//             ? "G"
//             : (String(selectedUserFormatted || "U")[0] || "U").toUpperCase(),
//         }}
//         chatHeadId={chatHeadId}
//       />

//       {/* Incoming Call Banner */}
//       {incomingCall && (
//         <div className="fixed top-4 left-1/2 -translate-x-1/2 z-50 bg-white dark:bg-[#23272f] border sidebar-border rounded-md shadow-lg px-4 py-3 flex items-center gap-3">
//           <div className="sidebar-text text-sm font-semibold">
//             Incoming {incomingCall.callType} call {incomingCall.from}
//           </div>
//           <button
//             className="px-3 py-1 rounded bg-green-600 text-white text-sm font-semibold hover:bg-green-700"
//             onClick={async () => {
//               try {
//                 const resp = await socketService.joinCall(incomingCall.callId);
//                 setPreJoinData({
//                   token: resp.token,
//                   liveKitUrl: resp.liveKitUrl,
//                   callId: incomingCall.callId,
//                 });
//                 setIncomingCall(null);
//                 if (incomingCall.callType === "video")
//                   setShowVideoCallModal(true);
//                 else setShowCallModal(true);
//               } catch (e) {
//                 // Error joining call
//               }
//             }}
//           >
//             Join
//           </button>
//           <button
//             className="px-3 py-1 rounded bg-gray-200 dark:bg-gray-700 text-sm font-semibold sidebar-text hover:bg-gray-300 dark:hover:bg-gray-600"
//             onClick={() => setIncomingCall(null)}
//           >
//             Dismiss
//           </button>
//         </div>
//       )}

//       {/* Forward Message Modal */}
//       <ForwardMessageModal
//         open={showForwardModal}
//         onClose={() => setShowForwardModal(false)}
//         message={forwardSourceMessage}
//         allUsers={(() => {
//           try {
//             return JSON.parse(localStorage.getItem("allUsers") || "[]");
//           } catch {
//             return [];
//           }
//         })()}
//         onForward={async (selectedUsers) => {
//           try {
//             const { default: socket } = await import(
//               "../../services/socketService"
//             );
//             const current = JSON.parse(localStorage.getItem("user") || "{}");
//             const senderId = current?._id || current?.id;
//             const chatHeadIds = [];
//             for (const u of selectedUsers) {
//               const id = u._id || u.id;
//               let existingId = null;
//               const savedChatList = localStorage.getItem("chatList");
//               if (savedChatList) {
//                 try {
//                   const list = JSON.parse(savedChatList);
//                   const match = list.find(
//                     (c) =>
//                       Array.isArray(c.participants) &&
//                       c.participants.includes(id)
//                   );
//                   if (match) existingId = match._id || match.chatHeadId;
//                 } catch {}
//               }
//               const chatId = existingId || (await socket.accessChat(id));
//               chatHeadIds.push(chatId);
//             }
//             if (!forwardSourceMessage || !forwardSourceMessage._id)
//               throw new Error("Missing source message");
//             await socket.forwardMessage({
//               messageId: forwardSourceMessage._id,
//               senderId,
//               targetChatHeads: chatHeadIds,
//             });
//             setShowForwardModal(false);
//             // Don't trigger chat list update event - prevents sidebar refresh
//             // try {
//             //   window.dispatchEvent(new Event("chat-list-updated"));
//             // } catch {}
//           } catch (e) {
//             toast.error(e.message || "Failed to forward message");
//           }
//         }}
//       />

//       {/* Discard Draft Modal */}
//       <DiscardDraftModal
//         open={showDiscardModal}
//         onClose={() => {
//           setShowDiscardModal(false);
//           setDiscardCallback(null);
//         }}
//         onDiscard={() => {
//           if (discardCallback) {
//             discardCallback();
//             setDiscardCallback(null);
//           }
//         }}
//       />

//       {/* Thread Drawer - Only for group chats */}
//       {isGroupChat && (
//         <ThreadDrawer
//           open={showThreadDrawer}
//           onOpenChange={(open) => {
//             setShowThreadDrawer(open);
//             if (!open) {
//               setThreadParentMessage(null);
//             }
//           }}
//           parentMessage={threadParentMessage}
//           darkMode={darkMode}
//           currentUser={chatUser}
//           users={chatUsers}
//           isGroupChat={isGroupChat}
//           currentUserId={chatUser?._id || chatUser?.id}
//           chatHeadId={chatHeadId}
//           channelName={
//             Array.isArray(selectedUserFormatted)
//               ? selectedUserFormatted.label || "Group Chat"
//               : selectedUserFormatted || "channel"
//           }
//           handleQuickReaction={handleQuickReaction}
//           handleReply={handleReply}
//           handleContextMenuAction={handleContextMenuAction}
//           onEditMessage={async (messageId, newContent, mentions) => {
//             try {
//               const current = JSON.parse(localStorage.getItem("user") || "{}");
//               const userId = current?._id || current?.id;

//               if (!userId || !chatHeadId) {
//                 toast.error("Missing user ID or chat ID");
//                 return;
//               }

//               await socketService.editMessage({
//                 messageId,
//                 userId,
//                 chatHeadId,
//                 newContent,
//                 mentions: mentions || [],
//               });

//               toast.success("Message edited successfully");
//             } catch (error) {
//               console.error("Failed to edit message:", error);
//               toast.error(error?.message || "Failed to edit message");
//               throw error;
//             }
//           }}
//           onDeleteMessage={async (messageId, isDelete) => {
//             try {
//               const current = JSON.parse(localStorage.getItem("user") || "{}");
//               const userId = current?._id || current?.id;

//               if (!userId || !chatHeadId) {
//                 toast.error("Missing user ID or chat ID");
//                 return;
//               }

//               await socketService.deleteMessage({
//                 messageId,
//                 userId,
//                 chatHeadId,
//                 isDelete: isDelete || "true",
//               });

//               if (isDelete === "false") {
//                 toast.success("Message restored successfully");
//               } else {
//                 toast.success("Message deleted successfully");
//               }
//             } catch (error) {
//               console.error("Failed to delete message:", error);
//               toast.error(error?.message || "Failed to delete message");
//               throw error;
//             }
//           }}
//           onShowDiscardModal={(onDiscard) => {
//             setDiscardCallback(() => onDiscard);
//             setShowDiscardModal(true);
//           }}
//         />
//       )}

//       {/* Main Content Area - Single UI with conditional content */}
//       {isRequest ? (
//         /* Request View - Teams-style banner */
//         <div className="flex-1 flex flex-col items-center justify-center px-6 py-8">
//           {/* Teams-style graphic */}
//           <div className="mb-8">
//             <div className="relative">
//               <div className="w-32 h-32 rounded-full bg-gradient-to-br from-purple-500/20 to-blue-500/20 flex items-center justify-center">
//                 <div className="w-24 h-24 rounded-full bg-gradient-to-br from-orange-500/20 to-pink-500/20 flex items-center justify-center">
//                   <MessageCircle className="w-12 h-12 text-blue-400" />
//                 </div>
//               </div>
//             </div>
//           </div>

//           {/* Request message */}
//           <div className="text-center mb-6 ">
//             <h2 className="text-xl font-semibold sidebar-text mb-2">
//               {selectedUser} wants to chat with you
//             </h2>
//           </div>

//           {/* Warning box */}
//           <div className="bg-gray-100 dark:bg-gray-800 rounded-lg p-4 mb-6 max-w-md">
//             <p className="text-sm sidebar-secondary-text text-center">
//               Messages from unknown or unexpected people could be spam or
//               phishing attempts. Never share your account information or
//               authorize sign-in requests over chat.
//             </p>
//           </div>

//           {/* Action buttons */}
//           <div className="flex gap-3">
//             <button
//               className="px-6 py-2 rounded border sidebar-border sidebar-text font-semibold hover:bg-sidebar-hover"
//               onClick={() => {
//                 // For now, do nothing (no block logic implemented per request)
//               }}
//             >
//               Block
//             </button>
//             <button
//               className="px-6 py-2 rounded bg-blue-600 text-white font-semibold hover:bg-blue-700"
//               onClick={async () => {
//                 // Accept -> move from requests to regular chat
//                 try {
//                   // Get navState for this specific action
//                   const routerState = (location && location.state) || {};
//                   const legacyState =
//                     (window.history.state && window.history.state.usr) || {};
//                   const currentNavState = Object.keys(routerState).length
//                     ? routerState
//                     : legacyState;

//                   // Call backend API to accept the request
//                   const response = await messageService.acceptChatRequest(
//                     chatHeadId
//                   );

//                   // Check for success (response.status or response.success)
//                   if (response.status || response.success) {
//                     // Find the request data
//                     const savedChatList = localStorage.getItem("chatList");
//                     let requestData = null;
//                     let chatList = [];

//                     if (savedChatList) {
//                       chatList = JSON.parse(savedChatList);
//                       requestData = chatList.find(
//                         (chat) =>
//                           chat._id === chatHeadId ||
//                           chat.chatHeadId === chatHeadId
//                       );
//                     }

//                     if (requestData) {
//                       // Update chat list to mark as accepted (remove isRequest flag)
//                       const updatedList = chatList.map((chat) => {
//                         if (
//                           chat._id === chatHeadId ||
//                           chat.chatHeadId === chatHeadId
//                         ) {
//                           return { ...chat, isRequest: false };
//                         }
//                         return chat;
//                       });
//                       localStorage.setItem(
//                         "chatList",
//                         JSON.stringify(updatedList)
//                       );
//                     } else {
//                       // If request data not found, create a new chat entry
//                       const newChat = {
//                         _id: chatHeadId,
//                         chatHeadId: chatHeadId,
//                         name: selectedUser,
//                         to: currentNavState?.toUserId || null,
//                         participants: [
//                           chatUser._id,
//                           currentNavState?.toUserId,
//                         ].filter(Boolean),
//                         lastMessage: null,
//                         unreadCount: 0,
//                         isOnline: false,
//                         isRequest: false,
//                       };
//                       const updatedList = [newChat, ...chatList];
//                       localStorage.setItem(
//                         "chatList",
//                         JSON.stringify(updatedList)
//                       );
//                     }

//                     // Trigger requests count update only - don't refresh chat list
//                     window.dispatchEvent(new Event("requests-updated"));
//                     window.dispatchEvent(new Event("chat-list-updated"));

//                     // CRITICAL: Switch sidebar filter back to "all" (Messages view)
//                     // This closes the chat requests window and shows all messages
//                     window.dispatchEvent(
//                       new CustomEvent("set-sidebar-filter", {
//                         detail: { filter: "all" },
//                       })
//                     );

//                     // Force reload chat requests to ensure UI updates
//                     window.dispatchEvent(new Event("force-reload-requests"));

//                     // Show success message
//                     toast.success("Chat request accepted!");

//                     // Navigate to normal chat (without request state but preserve user name)
//                     navigate(`/chatwindow/${chatHeadId}`, {
//                       state: {
//                         requestName: selectedUser,
//                         toUserId: currentNavState?.toUserId,
//                         isRequest: false, // Mark as accepted
//                       },
//                     });
//                   } else {
//                     throw new Error(
//                       response.message || "Failed to accept chat request"
//                     );
//                   }
//                 } catch (error) {
//                   toast.error("Failed to accept chat request");
//                 }
//               }}
//             >
//               Accept
//             </button>
//           </div>
//         </div>
//       ) : isNewChatMode ? (
//         /* New Chat Mode - Show new conversation message */
//         <div className="flex-1 flex flex-col items-center justify-center px-6 py-8 min-h-[60vh]">
//           {/* Teams-style graphic */}
//           <div className="mb-6">
//             <div className="relative">
//               <div className="w-32 h-32 rounded-full bg-gradient-to-br from-purple-500/20 to-blue-500/20 flex items-center justify-center">
//                 <div className="w-24 h-24 rounded-full bg-gradient-to-br from-orange-500/20 to-pink-500/20 flex items-center justify-center">
//                   <div className="relative">
//                     <MessageCircle className="w-12 h-12 text-blue-400" />
//                     <div className="absolute -top-1 -right-1 w-6 h-6 rounded-full bg-gradient-to-br from-orange-400 to-pink-400 flex items-center justify-center">
//                       <PenTool className="w-3 h-3 text-white" />
//                     </div>
//                   </div>
//                 </div>
//               </div>
//               {/* Floating dots */}
//               <div className="absolute top-2 left-2 w-3 h-3 rounded-full bg-purple-400 animate-pulse"></div>
//               <div className="absolute top-4 right-3 w-2 h-2 rounded-full bg-green-400 animate-pulse delay-100"></div>
//               <div className="absolute bottom-3 left-4 w-2.5 h-2.5 rounded-full bg-yellow-400 animate-pulse delay-200"></div>
//             </div>
//           </div>

//           {/* New conversation message */}
//           <div className="text-center">
//             <h2 className="text-xl font-semibold sidebar-text mb-2">
//               You're starting a new conversation
//             </h2>
//             <p className="text-sm sidebar-secondary-text">
//               Type your first message below.
//             </p>
//           </div>
//         </div>
//       ) : (
//         /* Normal Chat View - Messages and Input */
//         <>
//           {/* Messages Area - Scrollable */}
//           <div
//             className="flex-1 overflow-y-auto"
//             ref={messagesContainerRef}
//             onScroll={handleScroll}
//           >
//             {messagesLoaded && !isMessagesLoading && !isRefreshingAfterJoin ? (
//               <ChatMessages
//                 messages={messagesForView}
//                 searchQuery={searchQuery}
//                 hoveredMessageId={hoveredMessageId}
//                 setHoveredMessageId={setHoveredMessageIdSafe}
//                 showContextMenu={showContextMenu}
//                 setShowContextMenu={setShowContextMenu}
//                 contextMenuPosition={contextMenuPosition}
//                 setContextMenuPosition={setContextMenuPosition}
//                 showReactionPicker={showReactionPicker}
//                 setShowReactionPicker={setShowReactionPicker}
//                 reactionPickerPosition={reactionPickerPosition}
//                 setReactionPickerPosition={setReactionPickerPosition}
//                 modalImage={modalImage}
//                 setModalImage={setModalImage}
//                 darkMode={darkMode}
//                 currentUser={chatUser}
//                 messageRefs={messageRefs}
//                 bottomRef={bottomRef}
//                 contextMenuRef={contextMenuRef}
//                 reactionPickerRef={reactionPickerRef}
//                 handleQuickReaction={handleQuickReaction}
//                 handleShowContextMenu={handleShowContextMenu}
//                 handleShowReactionPicker={handleShowReactionPicker}
//                 handleContextMenuAction={handleContextMenuAction}
//                 handleReply={handleReply}
//                 typingUser={getTypingUser(activeChat)?.[0] || null}
//                 users={chatUsers}
//                 isGroupChat={isGroupChat}
//                 currentUserId={chatUser?._id || chatUser?.id}
//                 chatHeadId={chatHeadId}
//                 onEditMessage={async (messageId, newContent, mentions) => {
//                   try {
//                     const current = JSON.parse(
//                       localStorage.getItem("user") || "{}"
//                     );
//                     const userId = current?._id || current?.id;

//                     if (!userId || !chatHeadId) {
//                       toast.error("Missing user ID or chat ID");
//                       return;
//                     }

//                     await socketService.editMessage({
//                       messageId,
//                       userId,
//                       chatHeadId,
//                       newContent,
//                       mentions: mentions || [],
//                     });

//                     toast.success("Message edited successfully");
//                   } catch (error) {
//                     console.error("Failed to edit message:", error);
//                     toast.error(error?.message || "Failed to edit message");
//                     throw error; // Re-throw to let ChatMessages handle it
//                   }
//                 }}
//                 onShowDiscardModal={(onDiscard) => {
//                   setDiscardCallback(() => onDiscard);
//                   setShowDiscardModal(true);
//                 }}
//                 onDeleteMessage={async (messageId, isDelete) => {
//                   try {
//                     const current = JSON.parse(
//                       localStorage.getItem("user") || "{}"
//                     );
//                     const userId = current?._id || current?.id;

//                     if (!userId || !chatHeadId) {
//                       toast.error("Missing user ID or chat ID");
//                       return;
//                     }

//                     await socketService.deleteMessage({
//                       messageId,
//                       userId,
//                       chatHeadId,
//                       isDelete: isDelete || "true",
//                     });

//                     if (isDelete === "false") {
//                       toast.success("Message restored successfully");
//                     } else {
//                       toast.success("Message deleted successfully");
//                     }
//                   } catch (error) {
//                     console.error("Failed to delete message:", error);
//                     toast.error(error?.message || "Failed to delete message");
//                     throw error; // Re-throw to let ChatMessages handle it
//                   }
//                 }}
//                 selectedUser={selectedUser}
//                 isLeft={isLeft}
//                 highlightMessageId={highlightMessageId}
//                 onReplyInThread={async (messageId) => {
//                   // Only allow threads in group chats
//                   if (!isGroupChat) {
//                     // console.log("⚠️ Threads only available for group chats");
//                     return;
//                   }

//                   // Find the message to open thread for
//                   const message = messagesForView.find(
//                     (m) =>
//                       m._id === messageId ||
//                       m.id === messageId ||
//                       m.messageId === messageId
//                   );

//                   if (!message) {
//                     console.error(
//                       "❌ Message not found for thread:",
//                       messageId
//                     );
//                     return;
//                   }

//                   // Get threadRootId (parent message's threadRootId or _id)
//                   const threadRootId =
//                     message.threadRootId ||
//                     message._id ||
//                     message.id ||
//                     message.messageId;

//                   if (!threadRootId) {
//                     // console.error(
//                     //   "❌ No threadRootId found in message:",
//                     //   message
//                     // );
//                     return;
//                   }

//                   // console.log("📤 Opening thread for message:", {
//                   //   messageId,
//                   //   threadRootId,
//                   //   chatHeadId,
//                   // });

//                   // Open drawer immediately with loading state
//                   setThreadParentMessage(message);
//                   setShowThreadDrawer(true);

//                   // Fetch thread messages in background (drawer will show loading state)
//                   // Don't await - let it load in the background
//                   socketService
//                     .getThreadMessages({
//                       threadRootId: threadRootId,
//                     })
//                     .then((response) => {
//                       // console.log(
//                       //   "✅ Thread messages fetched:",
//                       //   response?.status
//                       // );
//                     })
//                     .catch((error) => {
//                       console.error(
//                         "❌ Error fetching thread messages:",
//                         error
//                       );
//                     });
//                 }}
//               />
//             ) : (
//               <div className="h-full w-full flex flex-col justify-center p-4 space-y-4">
//                 {/* Incoming message skeletons (left side) */}
//                 <div className="flex items-start space-x-3">
//                   <Skeleton className="h-8 w-8 rounded-full flex-shrink-0" />
//                   <div className="flex flex-col space-y-2">
//                     <Skeleton className="h-4 w-16 rounded" />
//                     <Skeleton className="h-12 w-48 rounded-2xl" />
//                   </div>
//                 </div>

//                 <div className="flex items-start space-x-3">
//                   <Skeleton className="h-8 w-8 rounded-full flex-shrink-0" />
//                   <div className="flex flex-col space-y-2">
//                     <Skeleton className="h-4 w-16 rounded" />
//                     <Skeleton className="h-8 w-32 rounded-2xl" />
//                   </div>
//                 </div>

//                 {/* Outgoing message skeletons (right side) */}
//                 <div className="flex items-start space-x-3 justify-end">
//                   <div className="flex flex-col space-y-2 items-end">
//                     <Skeleton className="h-4 w-12 rounded" />
//                     <Skeleton className="h-10 w-40 rounded-2xl" />
//                   </div>
//                   <Skeleton className="h-8 w-8 rounded-full flex-shrink-0" />
//                 </div>

//                 <div className="flex items-start space-x-3 justify-end">
//                   <div className="flex flex-col space-y-2 items-end">
//                     <Skeleton className="h-4 w-12 rounded" />
//                     <Skeleton className="h-14 w-36 rounded-2xl" />
//                   </div>
//                   <Skeleton className="h-8 w-8 rounded-full flex-shrink-0" />
//                 </div>
//               </div>
//             )}
//           </div>

//           {/* Reply Preview - Fixed at bottom */}
//           <ReplyPreview
//             replyToMessage={replyToMessage}
//             setReplyToMessage={setReplyToMessage}
//           />

//           {/* Input or blocked notice - Fixed at bottom */}
//           {!isNewChatMode &&
//             (() => {
//               // If one-to-one and blocked, show banner instead of input
//               const isGroup = Array.isArray(selectedUser);
//               const isBlocked =
//                 !isGroup &&
//                 selectedUserId &&
//                 Array.isArray(blockedUsers) &&
//                 blockedUsers.includes(selectedUserId);
//               if (isBlocked) {
//                 return (
//                   <div className="px-4 py-3 text-center border-t sidebar-border sidebar-secondary-text">
//                     You blocked this contact. Select to unblock.
//                   </div>
//                 );
//               }
//               // Show disabled input when user has left the group
//               if (isLeft) {
//                 return (
//                   <div className="px-6 pb-6 pt-2 border-t sidebar-border sidebar-bg">
//                     <div className="flex items-center space-x-3 relative">
//                       {/* Disabled emoji button */}
//                       <button
//                         disabled
//                         className="p-2 rounded-full transition sidebar-secondary-text opacity-50 cursor-not-allowed"
//                         aria-label="Emoji"
//                       >
//                         <Smile className="h-6 w-6" />
//                       </button>
//                       {/* Disabled attachment button */}
//                       <button
//                         disabled
//                         className="p-2 rounded-full transition sidebar-secondary-text opacity-50 cursor-not-allowed"
//                         aria-label="Attachment"
//                       >
//                         <Paperclip className="h-6 w-6" />
//                       </button>
//                       {/* Disabled input field with message */}
//                       <div
//                         className="flex-1 rounded-xl px-4 py-2 sidebar-input opacity-50 cursor-not-allowed flex items-center"
//                         style={{ minHeight: 44 }}
//                       >
//                         <span className="text-sm sidebar-secondary-text">
//                           You can't send messages because you are not a member
//                           of the chat.
//                         </span>
//                       </div>
//                       {/* Disabled send button */}
//                       <button
//                         disabled
//                         className="p-3 bg-gradient-to-br from-blue-500 to-blue-600 rounded-full opacity-50 cursor-not-allowed"
//                         aria-label="Send message"
//                       >
//                         <Send className="h-5 w-5 text-white" />
//                       </button>
//                     </div>
//                   </div>
//                 );
//               }
//               return (
//                 <ChatInput
//                   input={input}
//                   setInput={handleInputChange}
//                   mentions={mentions}
//                   setMentions={setMentions}
//                   pendingImage={pendingImage}
//                   setPendingImage={setPendingImage}
//                   showEmojiPicker={showEmojiPicker}
//                   setShowEmojiPicker={setShowEmojiPicker}
//                   showAttachmentMenu={showAttachmentMenu}
//                   setShowAttachmentMenu={setShowAttachmentMenu}
//                   replyToMessage={replyToMessage}
//                   setReplyToMessage={setReplyToMessage}
//                   darkMode={darkMode}
//                   emojiRef={emojiRef}
//                   attachmentRef={attachmentRef}
//                   fileInputRef={fileInputRef}
//                   textareaRef={textareaRef}
//                   handleSend={handleSend}
//                   handleEmojiClick={handleEmojiClick}
//                   handleDeviceUpload={handleDeviceUpload}
//                   handleFileSelect={handleFileSelect}
//                   onKeyDown={onKeyDown}
//                   formatSelectedText={formatSelectedText}
//                   draft={null} // Temporarily disable draft to isolate reply issue
//                   onDraftChange={() => {}}
//                   users={chatUsers}
//                   isGroupChat={isGroupChat}
//                   currentUserId={chatUser?._id || chatUser?.id}
//                 />
//               );
//             })()}
//         </>
//       )}
//     </div>
//   );
// }


import React, { useState, useRef, useEffect, useContext, useMemo } from "react";
import { useParams, useNavigate, useLocation } from "react-router-dom";
import { useTheme } from "../../store/useTheme";
import { useChatContext } from "../../contexts/ChatContext";
import { useUserStatus } from "../../store/hooks/useUserStatus";
import { useChat } from "../../store/hooks/useChat";
import {
  ChatHeader,
  ChatMessages,
  ChatInput,
  ReplyPreview,
} from "../../Components/chat";
import MentionInput from "../../Components/chat/MentionInput";
import { CallModal, VideoCallModal, IncomingCallModal } from "../../Components/call";
import ForwardMessageModal from "../../Components/chat/ForwardMessageModal";
import EditMessageModal from "../../Components/chat/EditMessageModal";
import DiscardDraftModal from "../../Components/chat/DiscardDraftModal";
import ThreadDrawer from "../../Components/chat/ThreadDrawer";
import CreatePollModal from "../../Components/chat/CreatePollModal";
import {
  MessageCircle,
  Loader2,
  PenTool,
  Smile,
  Paperclip,
  Send,
} from "lucide-react";
import messageService from "../../services/messageService";
import { userService } from "../../services/userService";
// socket service (single import)
import socketService from "../../services/socketService";
import { toast } from "react-toastify";
import { Skeleton } from "../../Components/ui/skeleton";

export default function ChatWindow() {
  // Helper to format names in Title Case for display
  const toTitleCase = (value) => {
    if (typeof value !== "string") return value;
    return value
      .split(" ")
      .filter(Boolean)
      .map((w) => (w[0] ? w[0].toUpperCase() + w.slice(1).toLowerCase() : w))
      .join(" ");
  };
  const { darkMode } = useTheme();
  const { username: chatHeadId } = useParams(); // Now it's actually chatHeadId from URL
  const navigate = useNavigate();
  const location = useLocation();

  // Check if we're in new chat mode
  const isNewChatMode = chatHeadId === "new" && location.state?.newChatMode;
  const isSearchMode = location.state?.searchMode;
  // Get messageId to highlight from navigation state (from notification click)
  const highlightMessageId = location.state?.highlightMessageId;
  // Get threadRootId from navigation state (from chat head click with thread message)
  const threadRootIdFromState = location.state?.threadRootId;

  const {
    currentUser: chatUser,
    activeChat,
    setActiveChat,
    getMessagesForChat,
    sendMessage,
    sendReplyMessage,
    sendTypingIndicator,
    sendMessageReaction,
    saveDraft,
    deleteDraft,
    getTypingUser,
    getDraft,
    isConnected,
    isAuthenticated,
    joinChatRoom,
    updateOnlineStatus,
  } = useChatContext();

  // Use Redux for user status management
  const { getUserStatus: getReduxUserStatus } = useUserStatus();

  // Use Redux for chat management
  const {
    loadMessages,
    setActiveChat: setActiveChatRedux,
    getMessagesForChat: getMessagesForChatRedux,
    sendFileMessage,
  } = useChat();

  // Get selected user ID for status checking (moved up to avoid hoisting issues)
  const selectedUserId = useMemo(() => {
    if (!chatHeadId) return null;
    // Find the userId associated with this chatHeadId
    const chatList = JSON.parse(localStorage.getItem("chatList") || "[]");
    const chat = chatList.find(
      (c) => c._id === chatHeadId || c.chatHeadId === chatHeadId
    );
    return chat ? chat.to : null;
  }, [chatHeadId]);

  // State declarations (moved before useEffect to avoid hoisting issues)
  const [input, setInput] = useState("");
  const [mentions, setMentions] = useState([]); // Track mentions for current input
  const [groupUsers, setGroupUsers] = useState([]); // Store group users from API
  const [loadingGroupUsers, setLoadingGroupUsers] = useState(false);
  const [showSearch, setShowSearch] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [showAttachmentMenu, setShowAttachmentMenu] = useState(false);
  const [showPlusMenu, setShowPlusMenu] = useState(false);
  const [showPollModal, setShowPollModal] = useState(false);
  const [pendingImage, setPendingImage] = useState(null);
  const [modalImage, setModalImage] = useState(null);
  const [isTyping, setIsTyping] = useState(false);
  const [typingTimeout, setTypingTimeout] = useState(null);
  const [messagesLoaded, setMessagesLoaded] = useState(false);
  // Explicit API loading state for messages list
  const [isMessagesLoading, setIsMessagesLoading] = useState(false);
  // State to track loading when joining room and refreshing messages
  const [isRefreshingAfterJoin, setIsRefreshingAfterJoin] = useState(false);
  // Local, per-chat unsent drafts captured when switching chats
  const pendingDraftsRef = useRef({});
  // State to force re-computation of selectedUser when chat list changes
  const [chatListVersion, setChatListVersion] = useState(0);

  // State for isLeft status (fetched from API)
  const [isLeft, setIsLeft] = useState(false);

  // Ref to track current chatHeadId for isLeft check (prevent re-checking on chatListVersion changes)
  const isLeftChatHeadIdRef = useRef(null);

  // Get isLeft status from chat list (for group chats where user has left)
  // Only check when chatHeadId changes, not on chatListVersion changes
  useEffect(() => {
    const checkIsLeft = async () => {
      if (!chatHeadId) {
        setIsLeft(false);
        isLeftChatHeadIdRef.current = null;
        return;
      }

      // Only check if chatHeadId actually changed
      if (isLeftChatHeadIdRef.current === chatHeadId) {
        return;
      }

      isLeftChatHeadIdRef.current = chatHeadId;

      try {
        // First check localStorage
        const chatList = JSON.parse(localStorage.getItem("chatList") || "[]");
        const chat = chatList.find(
          (c) => c._id === chatHeadId || c.chatHeadId === chatHeadId
        );

        // If it's a group chat, fetch latest from API
        if (chat?.isGroup || chat?.isGroupChat) {
          try {
            const chatHeadListing = await messageService.getChatHeadListing();
            if (chatHeadListing.success && chatHeadListing.data?.chatHeads) {
              const chatHead = chatHeadListing.data.chatHeads.find(
                (ch) => ch._id === chatHeadId
              );
              if (chatHead) {
                const leftStatus = chatHead.isLeft === true;
                setIsLeft(leftStatus);
                // Update localStorage with latest isLeft status (silently, don't trigger events)
                const updatedChatList = chatList.map((c) =>
                  c._id === chatHeadId || c.chatHeadId === chatHeadId
                    ? { ...c, isLeft: leftStatus }
                    : c
                );
                localStorage.setItem(
                  "chatList",
                  JSON.stringify(updatedChatList)
                );
                return;
              }
            }
          } catch (error) {
            // API failed, use localStorage value
          }
        }

        // Fallback to localStorage value
        setIsLeft(chat?.isLeft === true);
      } catch {
        setIsLeft(false);
      }
    };

    checkIsLeft();
  }, [chatHeadId]); // Only depend on chatHeadId, NOT chatListVersion

  // Separate effect to update isLeft when chat-list-updated event fires (only if current chat)
  useEffect(() => {
    const handleChatListUpdated = () => {
      // Only update isLeft if this is the current chat and we haven't checked recently
      if (!chatHeadId || isLeftChatHeadIdRef.current !== chatHeadId) {
        return;
      }

      try {
        const chatList = JSON.parse(localStorage.getItem("chatList") || "[]");
        const chat = chatList.find(
          (c) => c._id === chatHeadId || c.chatHeadId === chatHeadId
        );
        if (chat) {
          const newIsLeft = chat?.isLeft === true;
          setIsLeft((prev) => {
            // Only update if value actually changed
            if (prev !== newIsLeft) {
              return newIsLeft;
            }
            return prev;
          });
        }
      } catch {
        // Failed to update
      }

      // Increment chatListVersion for selectedUser re-computation
      setChatListVersion((prev) => prev + 1);
    };

    window.addEventListener("chat-list-updated", handleChatListUpdated);
    return () => {
      window.removeEventListener("chat-list-updated", handleChatListUpdated);
    };
  }, [chatHeadId]);

  // New chat search functionality (server-side search on demand)
  const [userSearchQuery, setUserSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState([]);
  const [showUserSearch, setShowUserSearch] = useState(false);
  const [loadingUsers, setLoadingUsers] = useState(false);

  // Blocked users state for immediate UI updates
  const [blockedUsers, setBlockedUsers] = useState(() => {
    try {
      const raw = localStorage.getItem("blockedUsers") || "[]";
      return JSON.parse(raw);
    } catch {
      return [];
    }
  });

  // Debug logging removed to reduce console noise

  // Transform helper for user results
  const transformUsers = (usersArray) =>
    (usersArray || []).map((user) => ({
      _id: user._id || user.id,
      id: user._id || user.id,
      username:
        `${user.userInfo?.firstName || ""} ${
          user.userInfo?.lastName || ""
        }`.trim() || user.email,
      firstName: user.userInfo?.firstName || "",
      lastName: user.userInfo?.lastName || "",
      email: user.email,
      initials:
        (
          user.userInfo?.firstName?.[0] ||
          user.userInfo?.lastName?.[0] ||
          user.email?.[0]
        )?.toUpperCase?.() || "U",
      avatar: user.userInfo?.profileImage || null,
      status: user.status || "Active",
    }));

  // Handle user search input (immediate state update for responsive UI)
  const handleUserSearch = (query) => {
    setUserSearchQuery(query);
  };

  // Debounced API call - triggers after user stops typing for 300ms
  useEffect(() => {
    const q = userSearchQuery.trim();

    // Clear results immediately if query is empty
    if (q.length === 0) {
      setSearchResults([]);
      setShowUserSearch(false);
      setLoadingUsers(false);
      return;
    }

    // Show search UI immediately (but don't set loading yet)
    setShowUserSearch(true);

    // Debounce: wait 300ms after user stops typing before making API call
    const debounceTimer = setTimeout(async () => {
      // Only set loading when we're actually about to make the API call
      setLoadingUsers(true);

      try {
        // Server-side search
        const response = await userService.searchUsers(q);
        console.log("📡 ChatWindow search API response:", response);

        // Extract users from the response - handle multiple possible response structures
        let usersArray = [];

        if (response) {
          if (Array.isArray(response)) {
            usersArray = response;
          } else if (response.success && Array.isArray(response.message)) {
            usersArray = response.message;
          } else if (response.success && Array.isArray(response.data)) {
            usersArray = response.data;
          } else if (Array.isArray(response.data)) {
            usersArray = response.data;
          } else if (Array.isArray(response.message)) {
            usersArray = response.message;
          } else if (response.data && Array.isArray(response.data.message)) {
            usersArray = response.data.message;
          } else if (response.data && Array.isArray(response.data.data)) {
            usersArray = response.data.data;
          }
        }

        console.log("📡 Extracted users array:", usersArray.length, "users");

        let transformed = transformUsers(usersArray);
        // Filter out current user
        transformed = transformed.filter(
          (u) => (u._id || u.id) !== (chatUser?._id || chatUser?.id)
        );
        console.log(
          "✅ Transformed search results:",
          transformed.length,
          "users"
        );
        setSearchResults(transformed);
      } catch (error) {
        console.error("❌ Failed to search users:", error);
        toast.error("Failed to search users");
        setSearchResults([]);
      } finally {
        setLoadingUsers(false);
      }
    }, 300); // 300ms debounce delay

    // Cleanup: cancel the API call if user continues typing
    return () => {
      clearTimeout(debounceTimer);
    };
  }, [userSearchQuery, chatUser?._id, chatUser?.id]);

  // Handle user selection from search
  const handleUserSelect = async (user) => {
    try {
      // Access chat with the selected user
      const chatHeadId = await socketService.accessChat(user._id);

      // Navigate to the chat
      navigate(`/chatwindow/${chatHeadId}`, {
        state: {
          requestName:
            `${user.firstName} ${user.lastName}`.trim() ||
            user.username ||
            user.email,
          toUserId: user._id,
          isRequest: false,
        },
      });
    } catch (error) {
      toast.error("Failed to start chat with user");
    }
  };

  // Do not prefetch users for new chat; search is performed on demand

  // Refresh messages when a call ends (either participant)
  useEffect(() => {
    if (!chatHeadId) return;
    let unsubFromService = () => {};
    let removeSocketHandlers = () => {};

    const refreshMessages = async () => {
      try {
        await loadMessages(chatHeadId);
      } catch (e) {
        // Failed to refresh messages after call ended
      }
    };

    try {
      // High-level helper
      unsubFromService = socketService.onCallEnded(() => {
        refreshMessages();
      });
    } catch {}

    try {
      // Also listen directly in case server emits different event names
      if (socketService.socket) {
        const handler = () => refreshMessages();
        socketService.socket.on("call_ended", handler);
        socketService.socket.on("call_left", handler);
        removeSocketHandlers = () => {
          try {
            socketService.socket.off("call_ended", handler);
            socketService.socket.off("call_left", handler);
          } catch {}
        };
      }
    } catch {}

    return () => {
      try {
        unsubFromService && unsubFromService();
      } catch {}
      try {
        removeSocketHandlers && removeSocketHandlers();
      } catch {}
    };
  }, [chatHeadId, loadMessages]);

  // Refresh messages when on_receive event is received and chatHeadId is in URL
  useEffect(() => {
    if (!chatHeadId) return;

    const handleOnReceive = async (payload) => {
      try {
        // CRITICAL: Skip refresh for chat requests - they don't have messages yet
        const routerState = (location && location.state) || {};
        const legacyState =
          (window.history.state && window.history.state.usr) || {};
        const navState = Object.keys(routerState).length
          ? routerState
          : legacyState;
        const isRequest = navState?.isRequest === true;
        
        if (isRequest) {
          // Don't refresh messages for chat requests
          return;
        }

        // Extract chatHeadId from payload structure
        // Payload structure: { status, data: { chatHeadId, ...message } }
        const incomingMessage = payload?.data || payload;
        const receivedChatHeadId =
          incomingMessage?.chatHeadId || payload?.chatHeadId;

        // Only refresh if the received message is for the current chat
        if (receivedChatHeadId === chatHeadId) {
          // Refresh message list for the current chat
          await loadMessages(chatHeadId);
        }
      } catch (error) {
        // Failed to refresh messages after on_receive
      }
    };

    let socketHandler = null;

    try {
      // Get socket from socketService
      if (socketService.socket) {
        socketService.socket.on("on_receive", handleOnReceive);
        socketHandler = handleOnReceive;
      }
    } catch (error) {
      // Failed to set up on_receive listener
    }

    return () => {
      try {
        if (socketService.socket && socketHandler) {
          socketService.socket.off("on_receive", socketHandler);
        }
      } catch (error) {
        // Failed to remove on_receive listener
      }
    };
  }, [chatHeadId, loadMessages, location]); // Add location to detect isRequest changes

  // Refresh messages when message is forwarded to current chat
  useEffect(() => {
    if (!chatHeadId) return;

    const handleMessageForwarded = async (event) => {
      try {
        const { targetChatHeads, success } = event.detail || {};

        // Only refresh if the current chat is in the target chat heads
        if (
          success &&
          Array.isArray(targetChatHeads) &&
          targetChatHeads.includes(chatHeadId)
        ) {
          // Refresh message list for the current chat
          await loadMessages(chatHeadId);
        }
      } catch (error) {
        // Failed to refresh messages after message forward
      }
    };

    window.addEventListener("message-forwarded", handleMessageForwarded);

    return () => {
      window.removeEventListener("message-forwarded", handleMessageForwarded);
    };
  }, [chatHeadId, loadMessages]);

  // Refresh messages when people are added to group
  useEffect(() => {
    if (!chatHeadId) return;

    const handleRefreshMessages = async (event) => {
      try {
        const { chatHeadId: eventChatHeadId } = event.detail || {};

        // Only refresh if the event is for the current chat
        if (eventChatHeadId === chatHeadId) {
          // Refresh message list for the current chat
          await loadMessages(chatHeadId);
        }
      } catch (error) {
        // Failed to refresh messages after people added
      }
    };

    window.addEventListener("refresh-messages", handleRefreshMessages);

    return () => {
      window.removeEventListener("refresh-messages", handleRefreshMessages);
    };
  }, [chatHeadId, loadMessages]);

  // Handle when current user is removed from group (by someone else)
  useEffect(() => {
    if (!chatHeadId) return;

    const handleRemovedFromGroup = (data) => {
      try {
        if (data && data.status && data.data) {
          const { chatHeadId: removedChatHeadId } = data.data;

          // Only handle if it's the current chat
          if (removedChatHeadId === chatHeadId) {
            // Show notification
            toast.info("You were removed from this group");

            // Update the chat in localStorage with isLeft: true instead of removing it
            const savedChatList = localStorage.getItem("chatList");
            if (savedChatList) {
              try {
                const chatList = JSON.parse(savedChatList);
                const updatedList = chatList.map((chat) =>
                  chat._id === chatHeadId ||
                  chat.chatHeadId === chatHeadId ||
                  chat.id === chatHeadId
                    ? { ...chat, isLeft: true }
                    : chat
                );
                localStorage.setItem("chatList", JSON.stringify(updatedList));
              } catch (error) {
                console.error("Failed to update localStorage:", error);
              }
            }

            // Trigger chat list refresh event
            window.dispatchEvent(new Event("chat-list-updated"));

            // Dispatch event to refresh messages to show the system message
            window.dispatchEvent(
              new CustomEvent("refresh-messages", {
                detail: { chatHeadId },
              })
            );

            // Stay on the chat window - don't navigate away
            // The isLeft state will be updated via chat-list-updated event
          }
        }
      } catch (error) {
        console.error("Error handling removed_from_group:", error);
      }
    };

    // Handle when current user leaves group (from this tab or another tab)
    const handleLeftGroup = (data) => {
      try {
        if (data && data.status && data.data) {
          const { chatHeadId: leftChatHeadId } = data.data;

          // Only handle if it's the current chat
          if (leftChatHeadId === chatHeadId) {
            // Update the chat in localStorage with isLeft: true
            const savedChatList = localStorage.getItem("chatList");
            if (savedChatList) {
              try {
                const chatList = JSON.parse(savedChatList);
                const updatedList = chatList.map((chat) =>
                  chat._id === chatHeadId ||
                  chat.chatHeadId === chatHeadId ||
                  chat.id === chatHeadId
                    ? { ...chat, isLeft: true }
                    : chat
                );
                localStorage.setItem("chatList", JSON.stringify(updatedList));
              } catch (error) {
                console.error("Failed to update localStorage:", error);
              }
            }

            // Trigger chat list refresh event
            window.dispatchEvent(new Event("chat-list-updated"));

            // Dispatch event to refresh messages to show the "left the group" system message
            window.dispatchEvent(
              new CustomEvent("refresh-messages", {
                detail: { chatHeadId },
              })
            );

            // Stay on the chat window - don't navigate away
            // The isLeft state will be updated via chat-list-updated event
          }
        }
      } catch (error) {
        console.error("Error handling left_group:", error);
      }
    };

    // Listen for socket events
    if (socketService.socket) {
      socketService.socket.on("removed_from_group", handleRemovedFromGroup);
      socketService.socket.on("left_group", handleLeftGroup);
    }

    return () => {
      if (socketService.socket) {
        socketService.socket.off("removed_from_group", handleRemovedFromGroup);
        socketService.socket.off("left_group", handleLeftGroup);
      }
    };
  }, [chatHeadId]);

  // Listen for blocked users updates to immediately update UI
  useEffect(() => {
    const handleBlockedUpdated = () => {
      try {
        const raw = localStorage.getItem("blockedUsers") || "[]";
        const updated = JSON.parse(raw);
        setBlockedUsers(Array.isArray(updated) ? updated : []);
      } catch {
        setBlockedUsers([]);
      }
    };

    // Update state immediately when blocked users change
    window.addEventListener("blocked-updated", handleBlockedUpdated);

    // Also update when selectedUserId changes (in case blocked list changed while viewing another chat)
    if (selectedUserId) {
      handleBlockedUpdated();
    }

    return () => {
      window.removeEventListener("blocked-updated", handleBlockedUpdated);
    };
  }, [selectedUserId]);

  // Listen for chat deletion events to immediately clear the chat window
  useEffect(() => {
    const handleChatDeleted = (event) => {
      const { chatHeadId: deletedChatId, success } = event.detail;

      // If the deleted chat matches the current chat, clear immediately
      if (success && deletedChatId === chatHeadId) {
        // Clear all chat-related state
        setActiveChatRedux(null);
        setMessagesLoaded(false);
        setInput("");
        setShowSearch(false);
        setSearchQuery("");
        setShowEmojiPicker(false);
        setShowAttachmentMenu(false);
        setPendingImage(null);
        setModalImage(null);
        setReplyToMessage(null);
        setShowContextMenu(null);
        setShowReactionPicker(null);
        setShowHeaderMenu(false);
        setShowCallModal(false);
        setShowVideoCallModal(false);

        // Clear any previous chat tracking
        localStorage.removeItem("previousActiveChat");

        // Reset isLeft ref
        isLeftChatHeadIdRef.current = null;

        // Force re-computation of selectedUser
        setChatListVersion((prev) => prev + 1);

        // Navigate to the default chat window state
        navigate("/chatwindow");
      }
    };

    window.addEventListener("chat-deleted-immediate", handleChatDeleted);
    return () => {
      window.removeEventListener("chat-deleted-immediate", handleChatDeleted);
    };
  }, [chatHeadId, setActiveChatRedux, navigate]);

  // Note: Backend doesn't emit response for accept_new_request
  // The acceptance is handled by the frontend state management
  // and the next getChatHeadListing call will reflect the change

  // Ref to track initialization and prevent re-initialization for same chatHeadId
  const initializedChatRef = useRef(null);

  // Refs to store latest function references without causing re-runs
  const loadMessagesRef = useRef(loadMessages);
  const getMessagesForChatReduxRef = useRef(getMessagesForChatRedux);
  const isLeftRef = useRef(isLeft);

  // Update refs when values change (but don't trigger re-initialization)
  useEffect(() => {
    loadMessagesRef.current = loadMessages;
    getMessagesForChatReduxRef.current = getMessagesForChatRedux;
  }, [loadMessages, getMessagesForChatRedux]);

  useEffect(() => {
    isLeftRef.current = isLeft;
  }, [isLeft]);

  // Set active chat when component mounts and implement the correct flow
  useEffect(() => {
    const initializeChat = async () => {
      if (chatHeadId && chatUser && isConnected && isAuthenticated) {
        // Prevent re-initialization for the same chatHeadId
        if (initializedChatRef.current === chatHeadId) {
          return;
        }

        // Mark as initializing
        initializedChatRef.current = chatHeadId;

        try {
          // CRITICAL: Check if this is a chat request
          // For requests, we don't need to load messages or join socket room
          const routerState = (location && location.state) || {};
          const legacyState =
            (window.history.state && window.history.state.usr) || {};
          const navState = Object.keys(routerState).length
            ? routerState
            : legacyState;
          const isRequest = navState?.isRequest === true;

          // Step 1: Set active chat with chatHeadId (using Redux)
          setActiveChatRedux(chatHeadId);

          // For chat requests, skip message loading and socket room joining
          if (isRequest) {
            // Chat requests don't have messages yet - show request UI immediately
            setMessagesLoaded(true);
            setIsMessagesLoading(false);
            setIsRefreshingAfterJoin(false);
            // Initialize previous chat tracking
            localStorage.setItem("previousActiveChat", chatHeadId);
            return; // Exit early - no need to load messages or join room
          }

          // Check if messages are already cached before resetting state
          const existingMessages =
            getMessagesForChatReduxRef.current(chatHeadId);
          // If messages exist (even if empty array), we've loaded them, so set messagesLoaded to true
          // Empty array means no messages, which ChatMessages will handle by showing "new conversation" UI
          if (existingMessages !== undefined && existingMessages !== null) {
            setMessagesLoaded(true);
          } else {
            setMessagesLoaded(false);
          }

          // Step 2: Check if messages are already cached, only load if not
          try {
            const existingMessages =
              getMessagesForChatReduxRef.current(chatHeadId);
            // If messages are already cached (even if empty array), we've loaded them
            if (existingMessages !== undefined && existingMessages !== null) {
              setMessagesLoaded(true);
            } else {
              // Messages not cached yet, load them from API
              setIsMessagesLoading(true);
              await loadMessagesRef.current(chatHeadId);
              // Always set messagesLoaded to true after loadMessages completes
              // Even if messages array is empty (404 or no messages), we want to show the UI
              // ChatMessages component will handle empty arrays by showing "new conversation" UI
              setMessagesLoaded(true);
            }
          } catch (apiError) {
            // Even if API fails, set messagesLoaded to true so we can show empty state
            // This handles cases where API returns 404 or error but we still want to show UI
            setMessagesLoaded(true);
          } finally {
            setIsMessagesLoading(false);
          }

          // Step 3: Join the room using socket (CRITICAL for receiving messages)
          // Read isLeft from ref (but don't re-initialize when it changes)
          const currentIsLeft = isLeftRef.current;
          // Skip joining room if user has left the group
          if (!currentIsLeft) {
            try {
              // Set loading state before joining room
              setIsRefreshingAfterJoin(true);

              const joinRoomResponse = await socketService.joinRoom(
                chatHeadId,
                chatUser._id
              );

              // After joining room, refresh message list API with chatHeadId from response
              if (joinRoomResponse && joinRoomResponse.status) {
                // Extract chatHeadId from response (or use the one we already have)
                const responseChatHeadId =
                  joinRoomResponse.data?.chatHeadId ||
                  joinRoomResponse.chatHeadId ||
                  chatHeadId;

                // Refresh message list API
                try {
                  setIsMessagesLoading(true);
                  await loadMessagesRef.current(responseChatHeadId);
                  // Ensure messagesLoaded is true even if messages array is empty
                  // ChatMessages component will handle empty arrays by showing "new conversation" UI
                  setMessagesLoaded(true);
                } catch (refreshError) {
                  // Even if refresh fails, set messagesLoaded to true to show empty state
                  setMessagesLoaded(true);
                } finally {
                  // Clear loading state after refresh completes (success or error)
                  setIsRefreshingAfterJoin(false);
                  setIsMessagesLoading(false);
                }
              } else {
                // If join room failed, clear loading state
                // But ensure messagesLoaded is still true if we've already loaded messages
                setIsRefreshingAfterJoin(false);
                // Check if messages were already loaded before join room attempt
                const messagesAfterJoin =
                  getMessagesForChatReduxRef.current(chatHeadId);
                if (
                  messagesAfterJoin !== undefined &&
                  messagesAfterJoin !== null
                ) {
                  setMessagesLoaded(true);
                }
              }

              // After joining room, mark messages as read via API and clear unread count locally
              try {
                // Call API to mark messages as read (this updates the backend)
                try {
                  await messageService.markAsRead(chatHeadId);
                  console.log("✅ Messages marked as read via API for chat:", chatHeadId);
                } catch (markReadError) {
                  console.error("❌ Failed to mark messages as read:", markReadError);
                  // Continue even if API call fails - still update local state
                }

                // Update local state and localStorage
                const saved = localStorage.getItem("chatList");
                if (saved) {
                  const list = JSON.parse(saved);
                  const updated = Array.isArray(list)
                    ? list.map((c) =>
                        c &&
                        (c._id === chatHeadId || c.chatHeadId === chatHeadId)
                          ? { ...c, unreadCount: 0 }
                          : c
                      )
                    : list;
                  localStorage.setItem("chatList", JSON.stringify(updated));
                  
                  // Dispatch event to update sidebar (but don't trigger full refresh)
                  window.dispatchEvent(
                    new CustomEvent("chat-marked-as-read", {
                      detail: { chatHeadId, unreadCount: 0 },
                    })
                  );
                }
              } catch {}
            } catch (joinError) {
              // Clear loading state on error
              setIsRefreshingAfterJoin(false);
              // Even if join fails, ensure messagesLoaded is true if messages were already loaded
              const messagesAfterJoinError =
                getMessagesForChatReduxRef.current(chatHeadId);
              if (
                messagesAfterJoinError !== undefined &&
                messagesAfterJoinError !== null
              ) {
                setMessagesLoaded(true);
              }
              // Even if join fails, continue - user can still send messages
            }
          } else {
            // User has left, skip joining room but ensure messages are loaded
            setIsRefreshingAfterJoin(false);
            const messagesAfterLeave =
              getMessagesForChatReduxRef.current(chatHeadId);
            if (
              messagesAfterLeave !== undefined &&
              messagesAfterLeave !== null
            ) {
              setMessagesLoaded(true);
            }
          }

          // Initialize previous chat tracking
          localStorage.setItem("previousActiveChat", chatHeadId);
        } catch (error) {
          // Error initializing chat
          // Reset initialization ref on error so we can retry
          initializedChatRef.current = null;
        }
      }
    };

    initializeChat();

    // Reset initialization ref when chatHeadId changes (so new chat can initialize)
    return () => {
      if (initializedChatRef.current === chatHeadId) {
        initializedChatRef.current = null;
      }
    };
  }, [
    chatHeadId,
    chatUser,
    isConnected,
    isAuthenticated,
    setActiveChatRedux,
    location, // Add location to detect isRequest changes
    // Removed loadMessages, getMessagesForChatRedux, and isLeft from dependencies
    // Using refs instead to prevent infinite loops when these values change
  ]);

  // Handle input field when switching between users/chats (only when activeChat changes)
  useEffect(() => {
    if (activeChat && getDraft) {
      try {
        // First, save current input as draft for previous chat (if any)
        const previousChat = localStorage.getItem("previousActiveChat");
        if (previousChat && previousChat !== activeChat && input.trim()) {
          pendingDraftsRef.current[previousChat] = input;
        }

        // Clear current input when switching users
        setInput("");

        // Do not push draft text into input. Draft is displayed separately.

        // Store current chat as previous for next switch
        localStorage.setItem("previousActiveChat", activeChat);
      } catch (error) {
        // Fallback: just clear input and continue
        setInput("");
      }
    }
  }, [activeChat]); // Only depend on activeChat, not input or other functions

  // Legacy global online status emission removed per new backend contract
  useEffect(() => {
    if (isConnected && isAuthenticated && chatUser) {
      // Connected
    }
  }, [isConnected, isAuthenticated, chatUser]);

  // Fetch status for the selected user when chat window opens
  useEffect(() => {
    if (selectedUserId && isConnected && isAuthenticated) {
      // The status will be updated via real-time socket events
      // For now, we'll show offline as default until real-time update comes
    }
  }, [selectedUserId, isConnected, isAuthenticated]);

  // Remove offline emission on unmount; backend no longer uses it
  useEffect(() => {
    const handleBeforeUnload = () => {};
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => {
      window.removeEventListener("beforeunload", handleBeforeUnload);
    };
  }, []);

  // Auto-save draft when leaving chat or component unmounts
  useEffect(() => {
    return () => {
      // Clear typing timeout
      if (typingTimeout) {
        clearTimeout(typingTimeout);
      }

      // Save draft when leaving this chat only to local ref; server draft is managed on explicit actions
      if (activeChat && input.trim()) {
        pendingDraftsRef.current[activeChat] = input;
      }

      // Clean up localStorage tracking
      localStorage.removeItem("previousActiveChat");
    };
  }, [activeChat, input, saveDraft, typingTimeout]);

  const selectedUser = useMemo(() => {
    if (!chatHeadId) return null;

    // Prefer react-router location.state for request context
    const routerState = (location && location.state) || {};
    const legacyState =
      (window.history.state && window.history.state.usr) || {};
    const navState = Object.keys(routerState).length
      ? routerState
      : legacyState;
    const isRequest = navState?.isRequest === true;

    // Priority 1: If we have requestName from navigation state, use it directly
    if (
      typeof navState?.requestName === "string" &&
      navState.requestName.trim()
    ) {
      return navState.requestName.trim();
    }

    // Priority 2: If we have toUserId in navigation state, look up user from allUsers
    // This ensures we get firstName + lastName even if requestName wasn't passed
    if (navState?.toUserId) {
      try {
        const allUsersRaw = localStorage.getItem("allUsers");
        if (allUsersRaw) {
          const users = JSON.parse(allUsersRaw);
          const user = users.find(
            (u) =>
              u._id === navState.toUserId ||
              u.id === navState.toUserId ||
              u.userId === navState.toUserId
          );
          if (user) {
            // Prioritize firstName + lastName
            const displayName =
              user.firstName && user.lastName
                ? `${user.firstName} ${user.lastName}`.trim()
                : user.firstName ||
                  user.lastName ||
                  user.username ||
                  user.email ||
                  "User";
            return displayName;
          }
        }
      } catch (error) {
        // Failed to lookup user from navigation state
      }
    }

    // Priority 3: Try to find user by chatHeadId from localStorage
    try {
      // First, try to get from chat list
      const savedChatList = localStorage.getItem("chatList");
      if (savedChatList) {
        const chatList = JSON.parse(savedChatList);
        const chat = chatList.find(
          (c) => c._id === chatHeadId || c.chatHeadId === chatHeadId
        );
        if (chat && chat.name) {
          // If it's a group, return composite header info
          if (chat.isGroup) {
            try {
              // Priority 1: Use groupUsers from API (most accurate)
              // Priority 2: Fallback to localStorage allUsers
              const currentUserId = chatUser?._id || chatUser?.id;

              let members = [];

              // Try to use groupUsers from API first (if available)
              if (groupUsers && groupUsers.length > 0) {
                members = groupUsers
                  // Exclude current user from avatar
                  .filter((u) => {
                    const userId = u._id || u.id;
                    return userId && userId !== currentUserId;
                  })
                  .map((u) => {
                    const firstName =
                      u.firstName || u.userInfo?.firstName || "";
                    const lastName = u.lastName || u.userInfo?.lastName || "";
                    if (firstName && lastName) {
                      return `${firstName} ${lastName}`.trim();
                    }
                    return firstName || lastName || u.username || u.email || "";
                  })
                  .filter((name) => name && name.trim() !== "");
              } else {
                // Fallback: Use localStorage allUsers
                const allUsers = JSON.parse(
                  localStorage.getItem("allUsers") || "[]"
                );
                members = chat.participants
                  .filter((id) => {
                    // Exclude current user
                    if (!id || !currentUserId) return true;
                    return id !== currentUserId;
                  })
                  .map((id) =>
                    allUsers.find((u) => u._id === id || u.id === id)
                  )
                  .filter(Boolean)
                  .map((u) => {
                    const firstName =
                      u.firstName || u.userInfo?.firstName || "";
                    const lastName = u.lastName || u.userInfo?.lastName || "";
                    if (firstName && lastName) {
                      return `${firstName} ${lastName}`.trim();
                    }
                    return firstName || lastName || u.username || u.email || "";
                  })
                  .filter((name) => name && name.trim() !== "");
              }

              // Get group name initial as fallback (never use "U")
              const groupNameInitial =
                chat.name && chat.name.trim()
                  ? chat.name.trim()[0].toUpperCase()
                  : "G";

              // Build avatar initials array - use actual user initials, never default to "U"
              const avatarInitials = [];

              if (members.length >= 2) {
                // We have at least 2 members - use first two
                avatarInitials.push(members[0], members[1]);
              } else if (members.length === 1) {
                // Only one member - use that member and group name initial
                avatarInitials.push(members[0], groupNameInitial);
              } else {
                // No members found (shouldn't happen, but handle gracefully)
                // Use group name initial twice instead of "U"
                avatarInitials.push(groupNameInitial, groupNameInitial);
              }

              return Object.assign(avatarInitials, { label: chat.name });
            } catch (e) {
              // On error, return group name with its initial
              const groupInitial =
                chat.name && chat.name.trim()
                  ? chat.name.trim()[0].toUpperCase()
                  : "G";
              return Object.assign([groupInitial, groupInitial], {
                label: chat.name,
              });
            }
          }

          // For individual chats, if chat.name is an email, try to get firstName + lastName from allUsers
          if (chat.to && !chat.isGroup) {
            try {
              const allUsers = JSON.parse(
                localStorage.getItem("allUsers") || "[]"
              );
              const user = allUsers.find(
                (u) =>
                  u._id === chat.to || u.id === chat.to || u.userId === chat.to
              );
              if (user) {
                // Check if chat.name is just an email or email prefix
                const isEmail =
                  chat.name.includes("@") || chat.name.match(/^[a-zA-Z0-9]+$/);
                if (isEmail && (user.firstName || user.lastName)) {
                  const displayName =
                    user.firstName && user.lastName
                      ? `${user.firstName} ${user.lastName}`.trim()
                      : user.firstName || user.lastName || chat.name;
                  return displayName;
                }
              }
            } catch (e) {
              // Failed to lookup user from allUsers
            }
          }

          return chat.name;
        }
      }

      // For requests, try to get user name using passed toUserId or from chat list
      if (isRequest) {
        try {
          const allUsersRaw = localStorage.getItem("allUsers");
          const users = allUsersRaw ? JSON.parse(allUsersRaw) : [];

          // 1) Prefer toUserId passed via state
          if (navState?.toUserId) {
            const user = users.find(
              (u) =>
                u._id === navState.toUserId ||
                u.id === navState.toUserId ||
                u.userId === navState.toUserId
            );
            if (user) {
              return (
                (user.firstName && user.lastName
                  ? `${user.firstName} ${user.lastName}`.trim()
                  : user.firstName || user.username || user.email) || "User"
              );
            }
          }

          // 2) Fallback: get 'to' from chatList
          const savedChatList = localStorage.getItem("chatList");
          if (savedChatList) {
            const chatList = JSON.parse(savedChatList);
            const chat = chatList.find(
              (c) => c._id === chatHeadId || c.chatHeadId === chatHeadId
            );
            if (chat && chat.to) {
              const user = users.find(
                (u) =>
                  u._id === chat.to || u.id === chat.to || u.userId === chat.to
              );
              if (user) {
                return (
                  (user.firstName && user.lastName
                    ? `${user.firstName} ${user.lastName}`.trim()
                    : user.firstName || user.username || user.email) ||
                  `User ${chat.to}`
                );
              }
            }
          }
        } catch {}
      }

      // Fallback: try to get from all users using the userId from chat or navigation state
      const allUsers = localStorage.getItem("allUsers");
      if (allUsers) {
        const users = JSON.parse(allUsers);

        // First, try to get user from navigation state toUserId if available
        if (navState?.toUserId) {
          const user = users.find(
            (u) =>
              u._id === navState.toUserId ||
              u.id === navState.toUserId ||
              u.userId === navState.toUserId
          );
          if (user) {
            const displayName =
              user.firstName && user.lastName
                ? `${user.firstName} ${user.lastName}`.trim()
                : user.firstName || user.username || user.email || "User";
            return displayName;
          }
        }

        // Then try to get from chat list
        const savedChatList = localStorage.getItem("chatList");
        if (savedChatList) {
          const chatList = JSON.parse(savedChatList);
          const chat = chatList.find(
            (c) => c._id === chatHeadId || c.chatHeadId === chatHeadId
          );
          if (chat && chat.to) {
            const user = users.find(
              (u) =>
                u._id === chat.to || u.id === chat.to || u.userId === chat.to
            );
            if (user) {
              const displayName =
                user.firstName && user.lastName
                  ? `${user.firstName} ${user.lastName}`.trim()
                  : user.firstName ||
                    user.username ||
                    user.email ||
                    `User ${chat.to}`;
              return displayName;
            }
          }
        }
      }
    } catch (error) {
      // Failed to parse saved data
    }

    return `User ${chatHeadId}`;
  }, [chatHeadId, chatListVersion, location, chatUser, groupUsers]);

  const selectedUserFormatted = useMemo(() => {
    if (Array.isArray(selectedUser)) {
      // For group header which returns array with label
      try {
        return Object.assign([...selectedUser], {
          label: toTitleCase(selectedUser.label || "Group Chat"),
        });
      } catch {
        return selectedUser;
      }
    }
    return toTitleCase(selectedUser);
  }, [selectedUser]);

  // Show skeleton for header name while name is still resolving
  const nameLoading = useMemo(() => {
    if (Array.isArray(selectedUserFormatted)) return false;
    const s = String(selectedUserFormatted || "");
    return !s || s === "User" || s.startsWith("User ");
  }, [selectedUserFormatted]);

  // Fetch group users from API
  const fetchGroupUsers = React.useCallback(async () => {
    if (!chatHeadId) {
      setGroupUsers([]);
      return;
    }

    // Check if this is a group chat
    const checkIsGroupChat = () => {
      try {
        const chatList = JSON.parse(localStorage.getItem("chatList") || "[]");
        const chat = chatList.find(
          (c) => c._id === chatHeadId || c.chatHeadId === chatHeadId
        );
        return chat?.isGroup || chat?.isGroupChat || false;
      } catch {
        return false;
      }
    };

    const isGroup = checkIsGroupChat();

    if (!isGroup) {
      setGroupUsers([]);
      return;
    }

    try {
      setLoadingGroupUsers(true);
      const response = await messageService.getGroupDetails(chatHeadId);

      if (response.success && response.data && response.data.users) {
        // Transform users to match expected format
        // CRITICAL: Preserve status field from API for accurate online/offline detection
        const transformedUsers = response.data.users.map((user) => {
          const userId = user._id || user.id;
          const userInfo = user.userInfo || {};

          return {
            _id: userId,
            id: userId,
            userId: userId,
            firstName: userInfo.firstName || user.firstName || "",
            lastName: userInfo.lastName || user.lastName || "",
            username: userInfo.username || user.username || user.email || "",
            email: user.email || userInfo.email || "",
            profileImage:
              userInfo.profileImage || user.profileImage || user.avatar || null,
            avatar:
              userInfo.profileImage || user.profileImage || user.avatar || null,
            userInfo: userInfo,
            // CRITICAL: Preserve status from API response for @online/@offline mentions
            status: user.status || userInfo.status || null,
          };
        });

        setGroupUsers(transformedUsers);
      } else {
        // Fallback to localStorage if API fails
        console.warn(
          "Group details API response missing users, falling back to localStorage"
        );
        setGroupUsers([]);
      }
    } catch (error) {
      console.error("Failed to fetch group users for mentions:", error);
      // Fallback to empty array - will use localStorage fallback in chatUsers
      setGroupUsers([]);
    } finally {
      setLoadingGroupUsers(false);
    }
  }, [chatHeadId]);

  // Fetch group users when chatHeadId changes (for group chats only)
  useEffect(() => {
    fetchGroupUsers();
  }, [fetchGroupUsers]);

  // Refresh group users when group members are added/removed
  useEffect(() => {
    if (!chatHeadId) return;

    const handleGroupUpdated = (data) => {
      // Socket events pass data directly, not in event.detail
      const eventChatHeadId = data?.data?.chatHeadId || data?.chatHeadId;

      // Only refresh if it's for the current chat
      if (eventChatHeadId === chatHeadId) {
        fetchGroupUsers();
      }
    };

    const handlePeopleAdded = (data) => {
      const eventChatHeadId = data?.chatHeadId || data?.data?.chatHeadId;

      if (eventChatHeadId === chatHeadId) {
        fetchGroupUsers();
      }
    };

    const handleMemberRemoved = (data) => {
      const eventChatHeadId = data?.chatHeadId || data?.data?.chatHeadId;

      if (eventChatHeadId === chatHeadId) {
        fetchGroupUsers();
      }
    };

    // Listen to socket events for group updates
    if (socketService.socket) {
      socketService.socket.on("group_updated", handleGroupUpdated);
      socketService.socket.on("people_added_to_group", handlePeopleAdded);
      socketService.socket.on("member_removed", handleMemberRemoved);
    }

    // Also listen to custom events (these use event.detail)
    const handleChatListUpdated = () => {
      // Only refresh if current chat is a group chat
      try {
        const chatList = JSON.parse(localStorage.getItem("chatList") || "[]");
        const chat = chatList.find(
          (c) => c._id === chatHeadId || c.chatHeadId === chatHeadId
        );
        if (chat?.isGroup || chat?.isGroupChat) {
          fetchGroupUsers();
        }
      } catch {
        // Ignore errors
      }
    };

    window.addEventListener("chat-list-updated", handleChatListUpdated);

    return () => {
      if (socketService.socket) {
        socketService.socket.off("group_updated", handleGroupUpdated);
        socketService.socket.off("people_added_to_group", handlePeopleAdded);
        socketService.socket.off("member_removed", handleMemberRemoved);
      }
      window.removeEventListener("chat-list-updated", handleChatListUpdated);
    };
  }, [chatHeadId, fetchGroupUsers]);

  // Get messages from Redux (using chatHeadId directly) - moved before chatUsers to avoid initialization error
  const messages = useMemo(() => {
    if (chatHeadId && getMessagesForChatRedux && messagesLoaded) {
      const chatMessages = getMessagesForChatRedux(chatHeadId);
      return Array.isArray(chatMessages) ? chatMessages : [];
    }
    return [];
  }, [chatHeadId, getMessagesForChatRedux, messagesLoaded]);

  // Get users for mentions
  const chatUsers = useMemo(() => {
    try {
      const chatList = JSON.parse(localStorage.getItem("chatList") || "[]");
      const chat = chatList.find(
        (c) => c._id === chatHeadId || c.chatHeadId === chatHeadId
      );

      if (chat?.isGroup || chat?.isGroupChat) {
        // For group chats, use API-fetched users if available, otherwise fallback to localStorage
        if (groupUsers.length > 0) {
          return groupUsers;
        }

        // Fallback: get users from allUsers based on participants (if API hasn't loaded yet)
        const allUsers = JSON.parse(localStorage.getItem("allUsers") || "[]");
        const participantIds = chat.participants || [];
        return allUsers.filter((u) => {
          const userId = u._id || u.id || u.userId;
          return userId && participantIds.includes(userId);
        });
      } else {
        // For one-on-one chats, get the other user (opponent)
        const currentUserId = chatUser?._id || chatUser?.id;
        const allUsers = JSON.parse(localStorage.getItem("allUsers") || "[]");

        // Try multiple sources to find the opponent user
        let otherUserId = chat?.to || selectedUserId;

        // Also try to get from chat name if it contains user info
        // Sometimes chat.name might have the formatted name we can use

        // If not found in chat data, try to find from messages
        if (!otherUserId && messages && messages.length > 0) {
          // Find a message that's not from current user to get opponent
          const opponentMessage = messages.find((msg) => {
            const msgSenderId =
              msg.senderId?._id ||
              msg.senderId?.id ||
              msg.senderId ||
              msg.sender;
            return msgSenderId && msgSenderId !== currentUserId;
          });

          if (opponentMessage) {
            const msgSenderId =
              opponentMessage.senderId?._id ||
              opponentMessage.senderId?.id ||
              opponentMessage.senderId ||
              opponentMessage.sender;
            if (msgSenderId) {
              otherUserId = msgSenderId;
            }
          }
        }

        if (otherUserId) {
          const otherUser = allUsers.find((u) => {
            const userId = u._id || u.id || u.userId;
            return userId && userId === otherUserId;
          });

          // If found in allUsers, return formatted user
          if (otherUser) {
            // Extract user info - check both direct properties and userInfo nested object
            let firstName =
              otherUser.firstName || otherUser.userInfo?.firstName || "";
            let lastName =
              otherUser.lastName || otherUser.userInfo?.lastName || "";
            let username =
              otherUser.username || otherUser.userInfo?.username || "";
            let email = otherUser.email || otherUser.userInfo?.email || "";
            const profileImage =
              otherUser.profileImage ||
              otherUser.userInfo?.profileImage ||
              otherUser.avatar ||
              null;

            // If firstName/lastName are empty, try to extract from username (which might be "FirstName LastName")
            if (
              (!firstName || !firstName.trim()) &&
              (!lastName || !lastName.trim()) &&
              username
            ) {
              const nameParts = username.trim().split(/\s+/);
              if (nameParts.length >= 2) {
                firstName = nameParts[0];
                lastName = nameParts.slice(1).join(" ");
              } else if (nameParts.length === 1) {
                firstName = nameParts[0];
              }
            }

            // If still no name, try to use chat name as fallback
            if ((!firstName || !firstName.trim()) && chat?.name) {
              const nameParts = chat.name.trim().split(/\s+/);
              if (nameParts.length >= 2) {
                firstName = nameParts[0];
                lastName = nameParts.slice(1).join(" ");
              } else if (nameParts.length === 1) {
                firstName = nameParts[0];
              }
            }

            return [
              {
                _id: otherUser._id || otherUser.id || otherUser.userId,
                id: otherUser._id || otherUser.id || otherUser.userId,
                userId: otherUser._id || otherUser.id || otherUser.userId,
                firstName: firstName.trim(),
                lastName: lastName.trim(),
                username:
                  username || email || `${firstName} ${lastName}`.trim() || "",
                email: email,
                profileImage: profileImage,
                avatar: profileImage,
                userInfo: otherUser.userInfo || {
                  firstName: firstName.trim(),
                  lastName: lastName.trim(),
                  username: username,
                  email: email,
                  profileImage: profileImage,
                },
              },
            ];
          }

          // If not found in allUsers but we have otherUserId, try to construct from messages
          if (messages && messages.length > 0) {
            const opponentMessage = messages.find((msg) => {
              const msgSenderId =
                msg.senderId?._id ||
                msg.senderId?.id ||
                msg.senderId ||
                msg.sender;
              return msgSenderId && msgSenderId === otherUserId;
            });

            if (opponentMessage && opponentMessage.senderId) {
              const senderInfo = opponentMessage.senderId.userInfo || {};
              let firstName = senderInfo.firstName || "";
              let lastName = senderInfo.lastName || "";
              const email = opponentMessage.senderId.email || "";
              let username = senderInfo.username || email || "";

              // If no firstName/lastName, try to extract from email or use chat name
              if (
                (!firstName || !firstName.trim()) &&
                (!lastName || !lastName.trim())
              ) {
                // Try to extract from email (before @)
                if (email) {
                  const emailPrefix = email.split("@")[0];
                  const nameParts = emailPrefix.split(/[._-]/);
                  if (nameParts.length >= 2) {
                    firstName = nameParts[0];
                    lastName = nameParts.slice(1).join(" ");
                  } else if (nameParts.length === 1) {
                    firstName = nameParts[0];
                  }
                }

                // Fallback to chat name
                if ((!firstName || !firstName.trim()) && chat?.name) {
                  const nameParts = chat.name.trim().split(/\s+/);
                  if (nameParts.length >= 2) {
                    firstName = nameParts[0];
                    lastName = nameParts.slice(1).join(" ");
                  } else if (nameParts.length === 1) {
                    firstName = nameParts[0];
                  }
                }
              }

              return [
                {
                  _id: otherUserId,
                  id: otherUserId,
                  userId: otherUserId,
                  firstName: firstName.trim(),
                  lastName: lastName.trim(),
                  username:
                    username ||
                    `${firstName} ${lastName}`.trim() ||
                    email ||
                    "",
                  email: email,
                  profileImage: senderInfo.profileImage || null,
                  avatar: senderInfo.profileImage || null,
                  userInfo: {
                    ...senderInfo,
                    firstName: firstName.trim(),
                    lastName: lastName.trim(),
                    username: username,
                    email: email,
                  },
                },
              ];
            }
          }

          // Last resort: use chat name if available
          if (
            chat?.name &&
            chat.name.trim() &&
            chat.name !== "User" &&
            !chat.name.startsWith("User ")
          ) {
            const nameParts = chat.name.trim().split(/\s+/);
            let firstName = "";
            let lastName = "";
            if (nameParts.length >= 2) {
              firstName = nameParts[0];
              lastName = nameParts.slice(1).join(" ");
            } else if (nameParts.length === 1) {
              firstName = nameParts[0];
            }

            if (firstName) {
              return [
                {
                  _id: otherUserId,
                  id: otherUserId,
                  userId: otherUserId,
                  firstName: firstName,
                  lastName: lastName,
                  username: chat.name.trim(),
                  email: "",
                  profileImage: null,
                  avatar: null,
                  userInfo: {
                    firstName: firstName,
                    lastName: lastName,
                    username: chat.name.trim(),
                  },
                },
              ];
            }
          }
        }

        return [];
      }
      return [];
    } catch {
      return [];
    }
  }, [chatHeadId, selectedUserId, groupUsers, messages, chatUser]);

  // Check if this is a group chat
  const isGroupChat = useMemo(() => {
    try {
      const chatList = JSON.parse(localStorage.getItem("chatList") || "[]");
      const chat = chatList.find(
        (c) => c._id === chatHeadId || c.chatHeadId === chatHeadId
      );
      return chat?.isGroup || chat?.isGroupChat || false;
    } catch {
      return false;
    }
  }, [chatHeadId]);

  // Check if this is a request (from navigation state or stored flag)
  const isRequest = useMemo(() => {
    const routerState = (location && location.state) || {};
    const legacyState =
      (window.history.state && window.history.state.usr) || {};
    const navState = Object.keys(routerState).length
      ? routerState
      : legacyState;
    return navState?.isRequest === true;
  }, [location]);

  // Normalize sender display for UI (Title Case name and uppercase initial)
  const messagesForView = useMemo(() => {
    return (messages || []).map((m) => {
      try {
        const rawName =
          m.senderName ||
          m.sender?.name ||
          [m.sender?.firstName, m.sender?.lastName].filter(Boolean).join(" ") ||
          m.sender?.username ||
          m.sender?.email ||
          "";
        const displayName = toTitleCase(String(rawName).trim());
        const initial = (
          displayName[0] ||
          (m.sender?.username || "U")[0] ||
          "U"
        ).toUpperCase();

        const normalizedSender = m.sender ? { ...m.sender } : undefined;
        if (normalizedSender) {
          if (normalizedSender.name)
            normalizedSender.name = toTitleCase(String(normalizedSender.name));
          if (normalizedSender.firstName)
            normalizedSender.firstName = toTitleCase(
              String(normalizedSender.firstName)
            );
          if (normalizedSender.lastName)
            normalizedSender.lastName = toTitleCase(
              String(normalizedSender.lastName)
            );
        }

        return {
          ...m,
          senderName: displayName || m.senderName,
          senderInitial: initial,
          sender: normalizedSender || m.sender,
        };
      } catch {
        return m;
      }
    });
  }, [messages]);

  // Keep hover bar visible while emoji picker is open
  const [hoveredMessageId, setHoveredMessageIdState] = useState(null);
  const lastHoveredMessageIdRef = useRef(null);
  const setHoveredMessageIdSafe = (id) => {
    // When emoji picker or context menu is open, ignore attempts to clear hover
    if (
      (showReactionPicker || showContextMenu) &&
      (id === null || id === undefined)
    )
      return;
    setHoveredMessageIdState(id);
    if (id) lastHoveredMessageIdRef.current = id;
  };
  const [showContextMenu, setShowContextMenu] = useState(null);
  const [contextMenuPosition, setContextMenuPosition] = useState({
    x: 0,
    y: 0,
  });
  const [replyToMessage, setReplyToMessage] = useState(null);
  const [showReactionPicker, setShowReactionPicker] = useState(null);
  const [reactionPickerPosition, setReactionPickerPosition] = useState({
    x: 0,
    y: 0,
  });

  const [showHeaderMenu, setShowHeaderMenu] = useState(false);
  const [headerMenuPosition, setHeaderMenuPosition] = useState({ x: 0, y: 0 });
  const [showCallModal, setShowCallModal] = useState(false);
  const [showVideoCallModal, setShowVideoCallModal] = useState(false);
  const [incomingCall, setIncomingCall] = useState(null);
  const [preJoinData, setPreJoinData] = useState(null);
  // Listen to incoming_call once per mount
  useEffect(() => {
    const unsubscribe = socketService.onIncomingCall((payload) => {
      try {
        if (payload?.status && payload?.data?.callId) {
          const initiator = payload.data.initiator || {};
          const initiatorName =
            initiator.name ||
            `${initiator.firstName || ""} ${initiator.lastName || ""}`.trim() ||
            initiator.email?.split("@")[0] ||
            "Unknown User";
          
          // Determine if it's a group call
          // Check multiple indicators: explicit flag, chatHeadId structure, or chatName pattern
          const chatName = payload.data.chatName;
          const chatHeadId = payload.data.chatHeadId;
          const isGroupCall = !!(
            payload.data.isGroupCall ||
            chatHeadId?.isGroupChat ||
            (chatName &&
              chatName !== initiatorName &&
              chatName.toLowerCase() !== initiatorName.toLowerCase())
          );

          // Get caller avatar from initiator
          const callerAvatar =
            initiator.avatar ||
            initiator.profileImage ||
            initiator.userInfo?.profileImage ||
            null;

          setIncomingCall({
            callId: payload.data.callId,
            callType: payload.data.callType,
            from: initiatorName,
            chatName: chatName,
            isGroupCall: isGroupCall,
            callerAvatar: callerAvatar,
            groupName: isGroupCall ? chatName : null,
          });
        }
      } catch {}
    });
    return () => unsubscribe();
  }, []);

  const handleAcceptIncoming = async () => {
    if (!incomingCall) return;
    try {
      const resp = await socketService.joinCall(incomingCall.callId);
      setPreJoinData({
        token: resp.token,
        liveKitUrl: resp.liveKitUrl,
        callId: incomingCall.callId,
      });
      setIncomingCall(null);
      // Open the appropriate modal based on call type
      if (incomingCall.callType === "video") setShowVideoCallModal(true);
      else setShowCallModal(true);
    } catch (e) {
      // Failed to join incoming call
    }
  };

  const [showForwardModal, setShowForwardModal] = useState(false);
  const [forwardSourceMessage, setForwardSourceMessage] = useState(null);
  const [showEditModal, setShowEditModal] = useState(false);
  const [editSourceMessage, setEditSourceMessage] = useState(null);
  const [showDiscardModal, setShowDiscardModal] = useState(false);
  const [discardCallback, setDiscardCallback] = useState(null);
  // Thread drawer state
  const [showThreadDrawer, setShowThreadDrawer] = useState(false);
  const [threadParentMessage, setThreadParentMessage] = useState(null);
  // Track if we've already opened thread drawer from navigation state (prevent reopening)
  const threadDrawerOpenedRef = useRef(false);
  const lastThreadRootIdRef = useRef(null);

  const bottomRef = useRef(null);
  const messageRefs = useRef({});
  const searchRef = useRef(null);
  const emojiRef = useRef(null);
  const attachmentRef = useRef(null);
  const plusRef = useRef(null);
  const fileInputRef = useRef(null);
  const textareaRef = useRef(null);
  const contextMenuRef = useRef(null);
  const reactionPickerRef = useRef(null);

  // Get real-time status for the selected user from Redux (populated via join_room)
  const userStatus = selectedUserId ? getReduxUserStatus(selectedUserId) : null;
  const status =
    userStatus?.status === "online"
      ? "Online"
      : userStatus?.lastSeen
      ? `Last seen ${new Date(userStatus.lastSeen).toLocaleString()}`
      : "Offline";

  // Track if user is near bottom to decide whether to auto-scroll
  const [isNearBottom, setIsNearBottom] = useState(true);
  const messagesContainerRef = useRef(null);
  // Force scroll to bottom after sending a message/file even if user is reading old messages
  const [forceScrollToBottom, setForceScrollToBottom] = useState(false);

  // Disabled periodic refresh to prevent unnecessary API calls and loading
  // Real-time updates are handled by socket events, not periodic API calls
  // useEffect(() => {
  //   if (!chatHeadId || !isConnected || !isAuthenticated) return;

  //   const refreshInterval = setInterval(async () => {
  //     try {
  //       console.log("🔄 Periodic message refresh for chatHeadId:", chatHeadId);

  //       // Store current scroll position before refresh
  //       const container = messagesContainerRef.current;
  //       const scrollTop = container?.scrollTop;
  //       const scrollHeight = container?.scrollHeight;

  //       await loadMessages(chatHeadId);

  //       // Restore scroll position after refresh if user was not near bottom
  //       if (container && !isNearBottom && scrollTop !== undefined) {
  //         setTimeout(() => {
  //           // Calculate new scroll position accounting for potential new messages
  //           const newScrollHeight = container.scrollHeight;
  //           const heightDifference = newScrollHeight - scrollHeight;
  //           container.scrollTop = scrollTop + heightDifference;
  //         }, 50);
  //       }
  //     } catch (error) {
  //       console.error("❌ Periodic refresh failed:", error);
  //     }
  //   }, 5000); // Refresh every 5 seconds

  //   return () => clearInterval(refreshInterval);
  // }, [chatHeadId, isConnected, isAuthenticated, loadMessages, isNearBottom]);

  // Handle scroll detection to know if user is reading old messages
  const handleScroll = () => {
    const container = messagesContainerRef.current;
    if (!container) return;

    const { scrollTop, scrollHeight, clientHeight } = container;
    const threshold = 100; // pixels from bottom
    const nearBottom = scrollHeight - scrollTop - clientHeight < threshold;
    setIsNearBottom(nearBottom);
  };

  useEffect(() => {
    // Auto-scroll to bottom when:
    // - user is near bottom (normal behavior), OR
    // - a send action requested a forced scroll
    if (messages.length > 0 && (isNearBottom || forceScrollToBottom)) {
      bottomRef.current?.scrollIntoView({ behavior: "smooth" });
      if (forceScrollToBottom) {
        // reset flag after performing the forced scroll
        setForceScrollToBottom(false);
      }
    }
  }, [messages, isNearBottom, forceScrollToBottom]);

  // Ensure we scroll to the latest message once the list is fully loaded
  // and when switching chats. This avoids landing at the top for long threads.
  useEffect(() => {
    if (!chatHeadId) return;
    if (messagesLoaded && !isMessagesLoading && !isRefreshingAfterJoin) {
      // Next paint to allow DOM to render the list before scrolling
      setTimeout(() => {
        try {
          bottomRef.current?.scrollIntoView({ behavior: "auto" });
          setIsNearBottom(true);
        } catch {}
      }, 0);
    }
  }, [chatHeadId, messagesLoaded, isMessagesLoading, isRefreshingAfterJoin]);

  // Handle message highlighting when navigating from notification
  useEffect(() => {
    if (
      !highlightMessageId ||
      !messagesLoaded ||
      isMessagesLoading ||
      isRefreshingAfterJoin
    ) {
      return;
    }

    // Wait for messages to render, then scroll to and highlight the message
    const timer = setTimeout(() => {
      const messageElement = messageRefs.current[highlightMessageId];
      if (messageElement) {
        // Scroll to message
        messageElement.scrollIntoView({
          behavior: "smooth",
          block: "center",
        });

        // Trigger highlight animation (will be handled by ChatMessages component)
        // The highlight will automatically clear after 3 seconds
      }
    }, 500); // Small delay to ensure DOM is ready

    return () => clearTimeout(timer);
  }, [
    highlightMessageId,
    messagesLoaded,
    isMessagesLoading,
    isRefreshingAfterJoin,
    messages,
  ]);

  // Clear reply state when a new message is added (after successful send)
  useEffect(() => {
    if (replyToMessage && messages.length > 0) {
      // Check if the last message is from current user and contains the reply text
      const lastMessage = messages[messages.length - 1];

      // Only clear if the reply was actually sent (matches the replyToMessage ID)
      if (
        lastMessage &&
        lastMessage.senderId === chatUser?._id &&
        lastMessage.replyTo &&
        (lastMessage.replyTo._id === replyToMessage._id ||
          lastMessage.replyTo.id === replyToMessage._id)
      ) {
        // Clear reply state after a short delay to ensure message is displayed
        const timer = setTimeout(() => {
          setReplyToMessage(null);
        }, 100);
        return () => clearTimeout(timer);
      }
    }
  }, [messages, replyToMessage, chatUser]);

  // Reset thread drawer tracking when chatHeadId changes (new chat opened)
  useEffect(() => {
    threadDrawerOpenedRef.current = false;
    lastThreadRootIdRef.current = null;
  }, [chatHeadId]);

  // Handle opening thread drawer when threadRootId is present in navigation state
  useEffect(() => {
    if (
      !threadRootIdFromState ||
      !isGroupChat ||
      !messagesLoaded ||
      isMessagesLoading ||
      isRefreshingAfterJoin ||
      showThreadDrawer || // Don't open if already open
      threadDrawerOpenedRef.current || // Don't open if we've already opened it for this navigation
      lastThreadRootIdRef.current === threadRootIdFromState // Don't reopen for same threadRootId
    ) {
      return;
    }

    // Wait for messages to render, then find and open the thread
    const timer = setTimeout(() => {
      // Find the parent message with the threadRootId
      const parentMessage = messages.find(
        (m) =>
          m._id === threadRootIdFromState ||
          m.id === threadRootIdFromState ||
          m.messageId === threadRootIdFromState ||
          m.threadRootId === threadRootIdFromState
      );

      if (parentMessage) {
        console.log("📤 Opening thread drawer from chat head click:", {
          threadRootId: threadRootIdFromState,
          parentMessageId: parentMessage._id || parentMessage.id,
          chatHeadId,
        });

        // Mark as opened and store the threadRootId
        threadDrawerOpenedRef.current = true;
        lastThreadRootIdRef.current = threadRootIdFromState;

        // Set the parent message and open the drawer
        setThreadParentMessage(parentMessage);
        setShowThreadDrawer(true);

        // Fetch thread messages in background (drawer will show loading state)
        socketService
          .getThreadMessages({
            threadRootId: threadRootIdFromState,
          })
          .then((response) => {
            console.log(
              "✅ Thread messages fetched from chat head:",
              response?.status
            );
          })
          .catch((error) => {
            console.error(
              "❌ Error fetching thread messages from chat head:",
              error
            );
          });
      } else {
        console.warn(
          "⚠️ Parent message not found for threadRootId:",
          threadRootIdFromState
        );
      }
    }, 500); // Small delay to ensure messages are loaded

    return () => clearTimeout(timer);
  }, [
    threadRootIdFromState,
    isGroupChat,
    messagesLoaded,
    isMessagesLoading,
    isRefreshingAfterJoin,
    messages,
    chatHeadId,
    showThreadDrawer,
  ]);

  useEffect(() => {
    const textarea = textareaRef.current;
    if (!textarea) return;
    const handlePaste = (e) => {
      if (
        e.clipboardData &&
        e.clipboardData.files &&
        e.clipboardData.files.length > 0
      ) {
        const file = e.clipboardData.files[0];
        if (file.type.startsWith("image/")) {
          setPendingImage({ file, url: URL.createObjectURL(file) });
          e.preventDefault();
        } else {
          e.preventDefault();
        }
      }
    };
    textarea.addEventListener("paste", handlePaste);
    return () => textarea.removeEventListener("paste", handlePaste);
  }, [textareaRef, setPendingImage]);

  const handleQuickReaction = async (messageId, emoji, isRemove = false) => {
    // Prevent reactions on call meta messages (audio/video)
    try {
      const msg = messages.find(
        (m) =>
          m._id === messageId || m.id === messageId || m.messageId === messageId
      );
      const mt =
        typeof msg?.messageType === "string"
          ? parseInt(msg.messageType, 10)
          : msg?.messageType;
      if (mt === 11 || mt === 12) {
        return; // do not allow reactions
      }
    } catch {}

    const messagesContainer = document.querySelector(".overflow-y-auto");
    const scrollPosition = messagesContainer?.scrollTop;
    const scrollHeight = messagesContainer?.scrollHeight;

    try {
      // When removing, backend expects the string "remove" instead of the emoji
      const payload = isRemove ? "remove" : emoji;
      await sendMessageReaction(messageId, payload);
    } catch (error) {
      // Failed to send reaction
    }

    setTimeout(() => {
      if (messagesContainer && scrollPosition !== undefined) {
        const isNearBottom = scrollHeight - scrollPosition < 100;
        if (!isNearBottom) {
          messagesContainer.scrollTop = scrollPosition;
        }
      }
    }, 10);
  };

  const handleShowContextMenu = (messageId, e) => {
    e.preventDefault();
    e.stopPropagation();

    const viewportWidth = window.innerWidth;
    const viewportHeight = window.innerHeight;

    const clickX = e.clientX;
    const clickY = e.clientY;

    const menuWidth = 200;
    const menuHeight = 200;

    let x = clickX;
    let y = clickY;

    if (clickX + menuWidth > viewportWidth) {
      x = clickX - menuWidth;
    }

    if (clickY + menuHeight > viewportHeight) {
      y = clickY - menuHeight;
    }

    if (x < 0) {
      x = 10;
    }

    if (y < 0) {
      y = 10;
    }

    setContextMenuPosition({ x, y });
    // Keep hover visible while the menu is open
    setHoveredMessageIdState(messageId);
    setShowContextMenu(showContextMenu === messageId ? null : messageId);
  };

  const handleShowReactionPicker = (messageId, e) => {
    // Prevent opening reaction picker on call meta messages (audio/video)
    try {
      const msg = messages.find(
        (m) =>
          m._id === messageId || m.id === messageId || m.messageId === messageId
      );
      const mt =
        typeof msg?.messageType === "string"
          ? parseInt(msg.messageType, 10)
          : msg?.messageType;
      if (mt === 11 || mt === 12) {
        return; // do not show reaction picker
      }
    } catch {}
    e.preventDefault();
    e.stopPropagation();
    setReactionPickerPosition({ x: e.clientX, y: e.clientY });
    // Ensure the hover bar stays visible for the active message
    setHoveredMessageIdState(messageId);
    setShowReactionPicker(showReactionPicker === messageId ? null : messageId);
  };

  const handleContextMenuAction = (action, messageId) => {
    if (action === "forward") {
      const message = messages.find(
        (m) =>
          m._id === messageId || m.id === messageId || m.messageId === messageId
      );
      setForwardSourceMessage(message || null);
      setShowForwardModal(true);
    } else if (action === "copy-text") {
      const message = messages.find(
        (m) =>
          m._id === messageId || m.id === messageId || m.messageId === messageId
      );
      if (message) {
        // Copy the message text to clipboard
        const textToCopy = message.text || message.message || "";
        navigator.clipboard
          .writeText(textToCopy)
          .then(() => {
            toast.success("Message copied to clipboard");
          })
          .catch(() => {
            // Fallback for older browsers
            const textArea = document.createElement("textarea");
            textArea.value = textToCopy;
            document.body.appendChild(textArea);
            textArea.select();
            document.execCommand("copy");
            document.body.removeChild(textArea);
            toast.success("Message copied to clipboard");
          });
      }
    } else if (action === "edit-message") {
      // Inline editing is now handled in ChatMessages component
      // This handler is kept for backward compatibility but won't be used
      // The edit action is handled directly in ChatMessages via handleEditAction
    } else if (action === "delete-message") {
      const message = messages.find(
        (m) =>
          m._id === messageId || m.id === messageId || m.messageId === messageId
      );
      if (message) {
        // Check if message is already deleted
        // CRITICAL: Only mark as deleted if isDeleted is explicitly true
        // deletedBy alone should NOT mark a message as deleted
        const isDeleted =
          message.isDeleted === true || message.isDeleted === "true"
            ? true
            : false;

        if (isDeleted) {
          toast.error("Message is already deleted");
          return;
        }

        // Only allow deleting own messages
        const currentUserId = chatUser?._id || chatUser?.id;
        const messageSenderId = message.senderId || message.sender;
        if (currentUserId && messageSenderId === currentUserId) {
          // Delete message handler will be called from ChatMessages
          // This is handled via onDeleteMessage prop
        } else {
          toast.error("You can only delete your own messages");
        }
      }
    }
    setShowContextMenu(null);
  };

  // Close emoji picker and hover bar on outside click
  useEffect(() => {
    if (!showReactionPicker) return;
    const handleOutside = (event) => {
      const pickerEl = reactionPickerRef.current;
      if (pickerEl && !pickerEl.contains(event.target)) {
        setShowReactionPicker(null);
        setHoveredMessageIdState(null);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, [showReactionPicker]);

  // Close context menu and hover bar on outside click
  useEffect(() => {
    if (!showContextMenu) return;
    const handleOutside = (event) => {
      const menuEl = contextMenuRef.current;
      if (menuEl && !menuEl.contains(event.target)) {
        setShowContextMenu(null);
        setShowReactionPicker(null);
        setHoveredMessageIdState(null);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, [showContextMenu]);

  const handleReply = (messageId) => {
    // Be tolerant of different id shapes coming from API/socket
    const message = messages.find(
      (m) =>
        m.id === messageId || m._id === messageId || m.messageId === messageId
    );
    if (message) {
      setReplyToMessage({
        // Normalize minimal fields ReplyPreview expects
        _id: message._id || message.id || message.messageId,
        senderName:
          message.senderName ||
          message.sender?.name ||
          message.sender?.firstName + " " + message.sender?.lastName ||
          message.sender?.username ||
          message.sender?.email ||
          (message.senderId === chatUser?._id ? "You" : "Unknown User"),
        text: message.text || message.message || "",
        time: message.time || null,
        // Include message type and file/image data for proper preview
        messageType: message.messageType || message.type,
        type: message.type,
        fileCategory: message.fileCategory,
        fileType: message.fileType,
        imageUrl: message.imageUrl,
        fileUrl: message.fileUrl,
        fileName: message.fileName,
        fileSize: message.fileSize,
        fileIcon: message.fileIcon,
      });
    }
    setShowContextMenu(null);
    textareaRef.current?.focus();
  };

  const handleEmojiClick = ({ emoji }) => {
    const messagesContainer = document.querySelector(".overflow-y-auto");
    const scrollPosition = messagesContainer?.scrollTop;

    const txt = textareaRef.current;
    const start = txt.selectionStart;
    const end = txt.selectionEnd;
    const before = input.slice(0, start);
    const after = input.slice(end);
    setInput(before + emoji + after);

    setTimeout(() => {
      txt.focus();
      txt.setSelectionRange(start + emoji.length, start + emoji.length);
      if (messagesContainer && scrollPosition !== undefined) {
        messagesContainer.scrollTop = scrollPosition;
      }
    }, 0);
  };

  // Cloud files option removed

  const handleDeviceUpload = () => {
    fileInputRef.current?.click();
    setShowAttachmentMenu(false);
  };

  const handleFileSelect = (event) => {
    const files = event.target.files;
    if (files && files.length > 0) {
      const file = files[0];

      // Import fileService to validate file
      import("../../services/fileService")
        .then(({ default: fileService }) => {
          const validation = fileService.validateFile(file);
          if (!validation.isValid) {
            // Show as success toast (green) instead of error (red)
            toast.success(validation.errors.join(", "));
            return;
          }

          if (file.type.startsWith("image/")) {
            setPendingImage({ file, url: URL.createObjectURL(file) });
          } else {
            // For non-image files, show a preview with file info
            const fileInfo = {
              name: file.name,
              size: fileService.formatFileSize(file.size),
              type: file.type,
              category: fileService.getFileTypeCategory(file.type),
              icon: fileService.getFileIcon(file.type),
            };
            setPendingImage({ file, url: null, fileInfo });
          }
        })
        .catch((error) => {
          toast.error("Failed to process file");
        });
    }
    event.target.value = "";
  };

  const handleSend = async () => {
    // Prevent sending messages if user has left the group
    if (isLeft) {
      toast.error(
        "You can't send messages because you are not a member of the chat."
      );
      return;
    }

    if (pendingImage) {
      // Handle file upload
      try {
        if (!chatHeadId) {
          return;
        }

        // Store the file reference before clearing preview
        const fileToUpload = pendingImage.file;

        // Clear pending image immediately to remove preview
        setPendingImage(null);

        // Use sendFileMessage for file uploads
        await sendFileMessage(
          chatHeadId,
          fileToUpload,
          2, // messageType 2 for file messages
          replyToMessage?._id || null,
          replyToMessage
        );

        // After sending, ensure we jump to the latest message
        setForceScrollToBottom(true);

        // Update chat list if this is the first message in a new conversation
        try {
          const savedChatList = localStorage.getItem("chatList");
          if (savedChatList) {
            const chatList = JSON.parse(savedChatList);
            const existingChat = chatList.find(
              (c) => c._id === chatHeadId || c.chatHeadId === chatHeadId
            );

            if (!existingChat) {
              // This is a new conversation, add it to the chat list
              const newChat = {
                _id: chatHeadId,
                chatHeadId: chatHeadId,
                name: selectedUser,
                to: selectedUserId,
                participants: [chatUser._id, selectedUserId].filter(Boolean),
                profileImage: (() => {
                  try {
                    const allUsers = JSON.parse(
                      localStorage.getItem("allUsers") || "[]"
                    );
                    const u = allUsers.find(
                      (x) =>
                        x._id === selectedUserId ||
                        x.id === selectedUserId ||
                        x.userId === selectedUserId
                    );
                    return u?.avatar || u?.userInfo?.profileImage || null;
                  } catch {
                    return null;
                  }
                })(),
                lastMessage: fileToUpload.name,
                unreadCount: 0,
                isOnline: false,
                isRequest: false,
                lastMessageTime: new Date().toISOString(),
              };

              const updatedList = [newChat, ...chatList];
              localStorage.setItem("chatList", JSON.stringify(updatedList));

              // Trigger chat list update event
              window.dispatchEvent(new Event("chat-list-updated"));
            }
          }
        } catch (error) {
          // Failed to update chat list
        }
      } catch (error) {
        // Show error to user
        const errorMessage =
          error?.message || error?.toString() || "Unknown error occurred";
        toast.error("Failed to upload file: " + errorMessage);
      }
      return;
    }

    const text = input.trim();
    if (!text || !activeChat) return;

    // Prevent sending messages if user has left the group
    if (isLeft) {
      toast.error(
        "You can't send messages because you are not a member of the chat."
      );
      return;
    }

    // Declare extractedMentions outside try-catch so it's accessible in error handling
    let extractedMentions = [];

    try {
      if (!chatHeadId) {
        return;
      }

      // Always re-extract mentions from text to ensure accuracy
      // This ensures mentions are always detected correctly, even when typing manually or when text comes after mention
      const mentionRegex = /@(\w+(?:\s+\w+)*)/g;
      extractedMentions = [];
      let match;

      // Debug: Log initial state before extraction
      console.log("🔍 Starting mention extraction:", {
        text,
        isGroupChat,
        groupUsersCount: groupUsers.length,
        chatUsersCount: chatUsers.length,
        hasGroupUsers: groupUsers.length > 0,
      });

      while ((match = mentionRegex.exec(text)) !== null) {
        const mentionText = match[0]; // e.g., "@Everyone with text"
        const query = match[1]; // e.g., "Everyone with text"
        const offset = match.index;

        // Check if it's @everyone, @online, or @offline
        const queryLower = query.toLowerCase().trim();
        if (queryLower === "everyone" || queryLower.startsWith("everyone ")) {
          // For @everyone, use fixed length of 9 characters (for "@Everyone")
          // The regex might match more (e.g., "@Everyone with text"), but we only want "@Everyone"
          const mentionLength = 9; // Fixed length for "@Everyone"

          if (isGroupChat && groupUsers.length > 0) {
            groupUsers.forEach((user) => {
              const userId = user._id || user.id || user.userId;
              if (userId) {
                extractedMentions.push({
                  userId,
                  offset,
                  length: mentionLength,
                  type: "everyone",
                });
              }
            });
          }
        } else if (queryLower === "online" || queryLower.startsWith("online ")) {
          // For @online, calculate length based on actual matched text
          const actualMentionText = text.substring(offset);
          const onlineMatch = actualMentionText.match(/^(@online)/i);
          const mentionLength = onlineMatch ? onlineMatch[0].length : 7; // "@Online" = 7 characters

          // CRITICAL: Use same user list as @everyone (groupUsers from API)
          // CRITICAL: Exclude current user from @online mentions (per team requirement)
          if (isGroupChat && groupUsers.length > 0) {
            // Filter online users - EXCLUDE current user
            // Use multi-source status check for accurate detection
            groupUsers.forEach((user) => {
              const userId = user._id || user.id || user.userId;
              if (userId) {
                // CRITICAL: Exclude current user - don't include them in @online mentions
                if (userId === chatUser?._id || userId === chatUser?.id) {
                  return; // Skip current user
                }

                // Multi-source status check (same pattern as GroupDetailsDropdown)
                let isOnline = false;

                // Priority 1: Check status directly from API response (groupUsers from API)
                // This is the most reliable source as it comes from getGroupDetails API
                if (
                  user.status &&
                  (user.status === "online" || user.status === "offline")
                ) {
                  isOnline = user.status === "online";
                } else {
                  // Priority 2: Check Redux state for real-time updates (from socket events)
                  // This ensures status updates in real-time when users connect/disconnect
                  const statusInfo = getReduxUserStatus(userId);
                  if (
                    statusInfo &&
                    (statusInfo.status === "online" ||
                      statusInfo.status === "offline")
                  ) {
                    isOnline = statusInfo.status === "online";
                  } else {
                    // Priority 3: Fallback to userInfo.status === "active" (backward compatibility)
                    if (user?.userInfo?.status === "active") {
                      isOnline = true;
                    }
                    // If no status found, default to offline (don't include in @online)
                  }
                }

                // Only add to mentions if user is actually online
                if (isOnline) {
                  extractedMentions.push({
                    userId,
                    offset,
                    length: mentionLength,
                    type: "online",
                  });
                }
              }
            });
          }
          // Note: If groupUsers is empty, mentions array will be empty but message will still send
        } else if (queryLower === "offline" || queryLower.startsWith("offline ")) {
          // For @offline, calculate length based on actual matched text
          const actualMentionText = text.substring(offset);
          const offlineMatch = actualMentionText.match(/^(@offline)/i);
          const mentionLength = offlineMatch ? offlineMatch[0].length : 8; // "@Offline" = 8 characters

          // CRITICAL: Use same user list as @everyone (groupUsers from API)
          // CRITICAL: Exclude current user from @offline mentions (per team requirement)
          if (isGroupChat && groupUsers.length > 0) {
            // Filter offline users - EXCLUDE current user
            // Use multi-source status check for accurate detection
            groupUsers.forEach((user) => {
              const userId = user._id || user.id || user.userId;
              if (userId) {
                // CRITICAL: Exclude current user - don't include them in @offline mentions
                if (userId === chatUser?._id || userId === chatUser?.id) {
                  return; // Skip current user
                }

                // Multi-source status check (same pattern as GroupDetailsDropdown)
                let isOffline = false;

                // Priority 1: Check status directly from API response (groupUsers from API)
                // This is the most reliable source as it comes from getGroupDetails API
                if (
                  user.status &&
                  (user.status === "online" || user.status === "offline")
                ) {
                  isOffline = user.status === "offline";
                } else {
                  // Priority 2: Check Redux state for real-time updates (from socket events)
                  // This ensures status updates in real-time when users connect/disconnect
                  const statusInfo = getReduxUserStatus(userId);
                  if (
                    statusInfo &&
                    (statusInfo.status === "online" ||
                      statusInfo.status === "offline")
                  ) {
                    isOffline = statusInfo.status === "offline";
                  } else {
                    // Priority 3: Fallback to userInfo.status === "active" means online
                    if (user?.userInfo?.status === "active") {
                      isOffline = false;
                    } else {
                      // Priority 4: Default to offline if no status found
                      isOffline = true;
                    }
                  }
                }

                // Only add to mentions if user is actually offline
                if (isOffline) {
                  extractedMentions.push({
                    userId,
                    offset,
                    length: mentionLength,
                    type: "offline",
                  });
                }
              }
            });
          }
          // Note: If groupUsers is empty, mentions array will be empty but message will still send
        } else {
          // For user mentions, extract only the actual mention text (stop at first space or punctuation)
          // The regex might match too much (e.g., "@John Doe with text"), so we need to find the actual user name
          const queryTrimmed = query.trim();
          const queryParts = queryTrimmed.split(/\s+/);

          // Try to find the user by matching progressively longer parts of the query
          let matchedUser = null;
          let matchedName = "";

          // Try matching from longest to shortest (e.g., "John Doe", then "John")
          for (let i = queryParts.length; i > 0; i--) {
            const testQuery = queryParts.slice(0, i).join(" ").toLowerCase();

            const user = chatUsers.find((u) => {
              const fullName = `${u.firstName || ""} ${u.lastName || ""}`
                .trim()
                .toLowerCase();
              const username = u.username?.toLowerCase() || "";
              const email = u.email?.toLowerCase() || "";

              return (
                fullName === testQuery ||
                fullName.startsWith(testQuery + " ") ||
                username === testQuery ||
                email === testQuery
              );
            });

            if (user) {
              matchedUser = user;
              matchedName = queryParts.slice(0, i).join(" ");
              break;
            }
          }

          if (matchedUser) {
            const userId =
              matchedUser._id || matchedUser.id || matchedUser.userId;
            // Calculate length based on the actual matched name
            const actualMentionLength = `@${matchedName}`.length;

            extractedMentions.push({
              userId,
              offset,
              length: actualMentionLength,
              type: "user",
            });
          }
        }
      }

      const finalMentions = extractedMentions;

      // Debug: Log mentions extraction for troubleshooting
      console.log("📤 Sending message with mentions:", {
        text,
        mentionCount: finalMentions.length,
        mentions: finalMentions,
        isGroupChat,
        groupUsersCount: groupUsers.length,
        chatUsersCount: chatUsers.length,
        hasGroupUsers: groupUsers.length > 0,
        mentionTypes: finalMentions.map((m) => m.type),
        onlineCount: finalMentions.filter((m) => m.type === "online").length,
        offlineCount: finalMentions.filter((m) => m.type === "offline").length,
        everyoneCount: finalMentions.filter((m) => m.type === "everyone").length,
      });

      // CRITICAL: Console log payload for @everyone and @online mentions
      const hasEveryoneMention = finalMentions.some((m) => m.type === "everyone");
      const hasOnlineMention = finalMentions.some((m) => m.type === "online");
      const hasOfflineMention = finalMentions.some((m) => m.type === "offline");

      if (hasEveryoneMention) {
        const everyoneMentions = finalMentions.filter((m) => m.type === "everyone");
        console.log("🔵 @EVERYONE Payload:", {
          message: text,
          chatHeadId,
          messageType: 1,
          mentions: everyoneMentions,
          mentionCount: everyoneMentions.length,
          userIds: everyoneMentions.map((m) => m.userId),
          payload: {
            senderId: chatUser?._id || chatUser?.id,
            chatHeadId: chatHeadId,
            message: text,
            messageType: 1,
            mentions: everyoneMentions,
          },
        });
      }

      if (hasOnlineMention) {
        const onlineMentions = finalMentions.filter((m) => m.type === "online");
        console.log("🟢 @ONLINE Payload:", {
          message: text,
          chatHeadId,
          messageType: 1,
          mentions: onlineMentions,
          mentionCount: onlineMentions.length,
          userIds: onlineMentions.map((m) => m.userId),
          payload: {
            senderId: chatUser?._id || chatUser?.id,
            chatHeadId: chatHeadId,
            message: text,
            messageType: 1,
            mentions: onlineMentions,
          },
        });
      }

      if (hasOfflineMention) {
        const offlineMentions = finalMentions.filter((m) => m.type === "offline");
        console.log("⚫ @OFFLINE Payload:", {
          message: text,
          chatHeadId,
          messageType: 1,
          mentions: offlineMentions,
          mentionCount: offlineMentions.length,
          userIds: offlineMentions.map((m) => m.userId),
          payload: {
            senderId: chatUser?._id || chatUser?.id,
            chatHeadId: chatHeadId,
            message: text,
            messageType: 1,
            mentions: offlineMentions,
          },
        });
      }

      // Use sendReplyMessage if replying, otherwise use regular sendMessage
      // CRITICAL: Message should send even if mentions array is empty (for @online/@offline when no users match)
      if (replyToMessage?._id) {
        await sendReplyMessage(
          chatHeadId,
          text,
          1,
          replyToMessage._id,
          replyToMessage,
          finalMentions // Pass extracted mentions (can be empty array)
        );
      } else {
        await sendMessage(chatHeadId, text, 1, finalMentions); // Pass extracted mentions (can be empty array)
      }

      // Clear input field and mentions immediately after sending
      setInput("");
      setMentions([]);

      // Don't clear replyToMessage immediately - let it clear after the message is processed
      // setReplyToMessage(null);

      // Clear Redux draft immediately after send (backend also deletes)
      if (chatHeadId && deleteDraft) {
        try {
          deleteDraft(chatHeadId);
        } catch {}
      }

      // Force clear any local draft as well
      if (chatHeadId) {
        try {
          localStorage.removeItem(`draft_${chatHeadId}`);
        } catch {}
      }

      // After sending, ensure we jump to the latest message
      setForceScrollToBottom(true);

      // Update chat list if this is the first message in a new conversation
      try {
        const savedChatList = localStorage.getItem("chatList");
        if (savedChatList) {
          const chatList = JSON.parse(savedChatList);
          const existingChat = chatList.find(
            (c) => c._id === chatHeadId || c.chatHeadId === chatHeadId
          );

          if (!existingChat) {
            // This is a new conversation, add it to the chat list
            const newChat = {
              _id: chatHeadId,
              chatHeadId: chatHeadId,
              name: selectedUser,
              to: selectedUserId,
              participants: [chatUser._id, selectedUserId].filter(Boolean),
              profileImage: (() => {
                try {
                  const allUsers = JSON.parse(
                    localStorage.getItem("allUsers") || "[]"
                  );
                  const u = allUsers.find(
                    (x) =>
                      x._id === selectedUserId ||
                      x.id === selectedUserId ||
                      x.userId === selectedUserId
                  );
                  return u?.avatar || u?.userInfo?.profileImage || null;
                } catch {
                  return null;
                }
              })(),
              lastMessage: text,
              unreadCount: 0,
              isOnline: false,
              isRequest: false,
              lastMessageTime: new Date().toISOString(),
            };

            const updatedList = [newChat, ...chatList];
            localStorage.setItem("chatList", JSON.stringify(updatedList));

            // Don't trigger chat list update event - prevents sidebar refresh
            // window.dispatchEvent(new Event("chat-list-updated"));
          }
        }
      } catch (error) {
        // Failed to update chat list (non-critical, don't block message send)
        console.warn("Failed to update chat list after send:", error);
      }
    } catch (error) {
      // CRITICAL: Log error to help debug why messages aren't sending
      console.error("❌ Error sending message:", error);
      console.error("Error details:", {
        chatHeadId,
        text: text?.substring(0, 50) + "...",
        isGroupChat,
        groupUsersCount: groupUsers.length,
        extractedMentionsCount: extractedMentions?.length || 0,
        errorMessage: error?.message,
        errorStack: error?.stack,
      });
      toast.error("Failed to send message. Please try again.");
      // Don't clear input on error - let user retry
    }
  };

  const onKeyDown = (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
    if (e.ctrlKey || e.metaKey) {
      if (e.key === "b") {
        e.preventDefault();
        formatSelectedText("**", "**");
      } else if (e.key === "i") {
        e.preventDefault();
        formatSelectedText("*", "*");
      } else if (e.key === "u") {
        e.preventDefault();
        formatSelectedText("__", "__");
      } else if (e.key === "`") {
        e.preventDefault();
        formatSelectedText("`", "`");
      }
    }
  };

  // Handle typing indicator and improved draft logic
  const handleInputChange = (value) => {
    // Prevent typing if user has left the group
    if (isLeft) {
      return;
    }

    setInput(value);
    setIsTyping(true);

    // Clear existing timeout
    if (typingTimeout) {
      clearTimeout(typingTimeout);
    }

    // Send typing indicator
    if (activeChat && value.trim()) {
      sendTypingIndicator(activeChat, value);
    }

    // Set timeout to mark as not typing after 1 second of no input
    const newTimeout = setTimeout(() => {
      setIsTyping(false);
    }, 1000);
    setTypingTimeout(newTimeout);

    // Do not clear server draft while typing; only clear when sending
  };

  const formatSelectedText = (before, after) => {
    const textarea = textareaRef.current;
    if (!textarea) return;

    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const selectedText = input.slice(start, end);

    if (selectedText) {
      const beforeText = input.slice(0, start);
      const afterText = input.slice(end);
      const newText = beforeText + before + selectedText + after + afterText;
      setInput(newText);
      setTimeout(() => {
        textarea.focus();
        textarea.setSelectionRange(start + before.length, end + before.length);
      }, 0);
    } else {
      const beforeText = input.slice(0, start);
      const afterText = input.slice(end);
      const newText = beforeText + before + after + afterText;
      setInput(newText);

      setTimeout(() => {
        textarea.focus();
        textarea.setSelectionRange(
          start + before.length,
          start + before.length
        );
      }, 0);
    }
  };

  // Messages are now managed by the chat context
  // No need to filter from messagesData anymore

  if (!selectedUser && !isNewChatMode) {
    return (
      <div className="flex items-center justify-center h-full sidebar-bg sidebar-secondary-text">
        <p className="text-lg sidebar-text">Please tap to select a chat.</p>
      </div>
    );
  }

  // Add error boundary for debugging
  if (!chatUser) {
    // Show minimal loading in messages area instead of full screen
    return (
      <div className="flex flex-col h-screen sidebar-bg sidebar-text">
        {/* Header placeholder */}
        <div className="flex items-center justify-between p-4 border-b sidebar-border">
          <div className="flex items-center gap-3">
            <Skeleton className="h-10 w-10 rounded-full" />
            <Skeleton className="h-4 w-32" />
          </div>
        </div>

        {/* Messages area with loading */}
        <div className="flex-1 flex flex-col justify-center p-4 space-y-4">
          {/* Incoming message skeletons (left side) */}
          <div className="flex items-start space-x-3">
            <Skeleton className="h-8 w-8 rounded-full flex-shrink-0" />
            <div className="flex flex-col space-y-2">
              <Skeleton className="h-4 w-16 rounded" />
              <Skeleton className="h-12 w-48 rounded-2xl" />
            </div>
          </div>

          <div className="flex items-start space-x-3">
            <Skeleton className="h-8 w-8 rounded-full flex-shrink-0" />
            <div className="flex flex-col space-y-2">
              <Skeleton className="h-4 w-16 rounded" />
              <Skeleton className="h-8 w-32 rounded-2xl" />
            </div>
          </div>

          {/* Outgoing message skeletons (right side) */}
          <div className="flex items-start space-x-3 justify-end">
            <div className="flex flex-col space-y-2 items-end">
              <Skeleton className="h-4 w-12 rounded" />
              <Skeleton className="h-10 w-40 rounded-2xl" />
            </div>
            <Skeleton className="h-8 w-8 rounded-full flex-shrink-0" />
          </div>

          <div className="flex items-start space-x-3 justify-end">
            <div className="flex flex-col space-y-2 items-end">
              <Skeleton className="h-4 w-12 rounded" />
              <Skeleton className="h-14 w-36 rounded-2xl" />
            </div>
            <Skeleton className="h-8 w-8 rounded-full flex-shrink-0" />
          </div>
        </div>

        {/* Footer placeholder */}
        <div className="p-4 border-t sidebar-border">
          <div className="flex items-center space-x-3">
            {/* Emoji button skeleton */}
            <Skeleton className="h-10 w-10 rounded-full" />
            {/* Attachment button skeleton */}
            <Skeleton className="h-10 w-10 rounded-full" />
            {/* Input box skeleton */}
            <Skeleton className="flex-1 h-11 rounded-xl" />
            {/* Send button skeleton */}
            <Skeleton className="h-11 w-11 rounded-full" />
          </div>
        </div>
      </div>
    );
  }

  if (!activeChat) {
    // No active chat, creating one
  }

  // No full-screen loading - chat window always renders with header and footer

  return (
    <div className="flex flex-col h-screen sidebar-bg sidebar-text">
      {/* Hidden file input */}
      <input
        ref={fileInputRef}
        type="file"
        onChange={handleFileSelect}
        style={{ display: "none" }}
        accept="*/*"
      />

      {/* Header */}
      <ChatHeader
        selectedUser={selectedUserFormatted}
        nameLoading={nameLoading}
        status={status}
        showSearch={showSearch}
        setShowSearch={setShowSearch}
        searchQuery={searchQuery}
        setSearchQuery={setSearchQuery}
        showHeaderMenu={showHeaderMenu}
        setShowHeaderMenu={setShowHeaderMenu}
        headerMenuPosition={headerMenuPosition}
        setHeaderMenuPosition={setHeaderMenuPosition}
        darkMode={darkMode}
        onVoiceCall={() => setShowCallModal(true)}
        onVideoCall={() => setShowVideoCallModal(true)}
        isConnected={isConnected}
        getUserStatus={getReduxUserStatus}
        selectedUserId={selectedUserId}
        chatHeadId={chatHeadId}
        onDeleteChat={() => navigate("/chatwindow")}
        onBack={(() => {
          const navState =
            (window.history.state && window.history.state.usr) || {};
          const isRequest = navState?.isRequest === true;
          // Always provide a back handler on small screens to return to chat list
          const isMobile =
            typeof window !== "undefined" && window.innerWidth < 768;
          if (isMobile) {
            return () => navigate("/chatwindow");
          }
          if (!isRequest) return null;
          return () => navigate(-1); // Go back to requests list
        })()}
        // New chat search props
        isNewChatMode={isNewChatMode}
        userSearchQuery={userSearchQuery}
        setUserSearchQuery={setUserSearchQuery}
        handleUserSearch={handleUserSearch}
        searchResults={searchResults}
        showUserSearch={showUserSearch}
        setShowUserSearch={setShowUserSearch}
        handleUserSelect={handleUserSelect}
        loadingUsers={loadingUsers}
        currentUserId={chatUser?._id || chatUser?.id}
        isLeft={isLeft}
        // Message search navigation props
        messages={messagesForView}
        messageRefs={messageRefs}
      />

      {/* Voice Call Modal */}
      <CallModal
        open={showCallModal}
        onClose={() => setShowCallModal(false)}
        caller={{
          fullName:
            chatUser?.firstName && chatUser?.lastName
              ? `${chatUser.firstName} ${chatUser.lastName}`.trim()
              : chatUser?.firstName ||
                chatUser?.username ||
                chatUser?.email ||
                "You",
          initials: (
            chatUser?.firstName?.[0] ||
            chatUser?.username?.[0] ||
            "Y"
          ).toUpperCase(),
        }}
        callee={{
          fullName: Array.isArray(selectedUserFormatted)
            ? selectedUserFormatted.label || "Group Chat"
            : selectedUserFormatted || "Unknown User",
          initials: Array.isArray(selectedUser)
            ? "G"
            : (String(selectedUserFormatted || "U")[0] || "U").toUpperCase(),
        }}
        chatHeadId={chatHeadId}
        preJoin={preJoinData}
        onSwitchToVideo={() => {
          setShowCallModal(false);
          setShowVideoCallModal(true);
        }}
      />
      {/* Video Call Modal */}
      <VideoCallModal
        open={showVideoCallModal}
        onClose={() => setShowVideoCallModal(false)}
        caller={{
          fullName:
            chatUser?.firstName && chatUser?.lastName
              ? `${chatUser.firstName} ${chatUser.lastName}`.trim()
              : chatUser?.firstName ||
                chatUser?.username ||
                chatUser?.email ||
                "You",
          initials: (
            chatUser?.firstName?.[0] ||
            chatUser?.username?.[0] ||
            "Y"
          ).toUpperCase(),
        }}
        callee={{
          fullName: Array.isArray(selectedUserFormatted)
            ? selectedUserFormatted.label || "Group Chat"
            : selectedUserFormatted || "Unknown User",
          initials: Array.isArray(selectedUser)
            ? "G"
            : (String(selectedUserFormatted || "U")[0] || "U").toUpperCase(),
        }}
        chatHeadId={chatHeadId}
      />

      {/* Incoming Call Modal - Teams-like design */}
      <IncomingCallModal
        open={!!incomingCall}
        onAccept={async () => {
          if (!incomingCall) return;
          try {
            const resp = await socketService.joinCall(incomingCall.callId);
            setPreJoinData({
              token: resp.token,
              liveKitUrl: resp.liveKitUrl,
              callId: incomingCall.callId,
            });
            setIncomingCall(null);
            if (incomingCall.callType === "video")
              setShowVideoCallModal(true);
            else setShowCallModal(true);
          } catch (e) {
            toast.error("Failed to join call. Please try again.");
            setIncomingCall(null);
          }
        }}
        onDecline={() => {
          setIncomingCall(null);
        }}
        callerName={incomingCall?.from || "Unknown User"}
        callerAvatar={incomingCall?.callerAvatar || null}
        callType={incomingCall?.callType || "audio"}
        isGroupCall={incomingCall?.isGroupCall || false}
        groupName={incomingCall?.groupName || null}
      />

      {/* Forward Message Modal */}
      <ForwardMessageModal
        open={showForwardModal}
        onClose={() => setShowForwardModal(false)}
        message={forwardSourceMessage}
        allUsers={(() => {
          try {
            return JSON.parse(localStorage.getItem("allUsers") || "[]");
          } catch {
            return [];
          }
        })()}
        onForward={async (selectedUsers) => {
          try {
            const { default: socket } = await import(
              "../../services/socketService"
            );
            const current = JSON.parse(localStorage.getItem("user") || "{}");
            const senderId = current?._id || current?.id;
            const chatHeadIds = [];
            for (const u of selectedUsers) {
              const id = u._id || u.id;
              let existingId = null;
              const savedChatList = localStorage.getItem("chatList");
              if (savedChatList) {
                try {
                  const list = JSON.parse(savedChatList);
                  const match = list.find(
                    (c) =>
                      Array.isArray(c.participants) &&
                      c.participants.includes(id)
                  );
                  if (match) existingId = match._id || match.chatHeadId;
                } catch {}
              }
              const chatId = existingId || (await socket.accessChat(id));
              chatHeadIds.push(chatId);
            }
            if (!forwardSourceMessage || !forwardSourceMessage._id)
              throw new Error("Missing source message");
            await socket.forwardMessage({
              messageId: forwardSourceMessage._id,
              senderId,
              targetChatHeads: chatHeadIds,
            });
            setShowForwardModal(false);
            // Don't trigger chat list update event - prevents sidebar refresh
            // try {
            //   window.dispatchEvent(new Event("chat-list-updated"));
            // } catch {}
          } catch (e) {
            toast.error(e.message || "Failed to forward message");
          }
        }}
      />

      {/* Discard Draft Modal */}
      <DiscardDraftModal
        open={showDiscardModal}
        onClose={() => {
          setShowDiscardModal(false);
          setDiscardCallback(null);
        }}
        onDiscard={() => {
          if (discardCallback) {
            discardCallback();
            setDiscardCallback(null);
          }
        }}
      />

      {/* Thread Drawer - Only for group chats */}
      {isGroupChat && (
        <ThreadDrawer
          open={showThreadDrawer}
          onOpenChange={(open) => {
            setShowThreadDrawer(open);
            if (!open) {
              setThreadParentMessage(null);
              // Don't reset threadDrawerOpenedRef here - we want to prevent reopening
              // The ref will be reset when chatHeadId changes (new chat opened)
            }
          }}
          parentMessage={threadParentMessage}
          darkMode={darkMode}
          currentUser={chatUser}
          users={chatUsers}
          isGroupChat={isGroupChat}
          currentUserId={chatUser?._id || chatUser?.id}
          chatHeadId={chatHeadId}
          channelName={
            Array.isArray(selectedUserFormatted)
              ? selectedUserFormatted.label || "Group Chat"
              : selectedUserFormatted || "channel"
          }
          handleQuickReaction={handleQuickReaction}
          handleReply={handleReply}
          handleContextMenuAction={handleContextMenuAction}
          onEditMessage={async (messageId, newContent, mentions) => {
            try {
              const current = JSON.parse(localStorage.getItem("user") || "{}");
              const userId = current?._id || current?.id;

              if (!userId || !chatHeadId) {
                toast.error("Missing user ID or chat ID");
                return;
              }

              await socketService.editMessage({
                messageId,
                userId,
                chatHeadId,
                newContent,
                mentions: mentions || [],
              });

              toast.success("Message edited successfully");
            } catch (error) {
              console.error("Failed to edit message:", error);
              toast.error(error?.message || "Failed to edit message");
              throw error;
            }
          }}
          onDeleteMessage={async (messageId, isDelete) => {
            try {
              const current = JSON.parse(localStorage.getItem("user") || "{}");
              const userId = current?._id || current?.id;

              if (!userId || !chatHeadId) {
                toast.error("Missing user ID or chat ID");
                return;
              }

              await socketService.deleteMessage({
                messageId,
                userId,
                chatHeadId,
                isDelete: isDelete || "true",
              });

              if (isDelete === "false") {
                toast.success("Message restored successfully");
              } else {
                toast.success("Message deleted successfully");
              }
            } catch (error) {
              console.error("Failed to delete message:", error);
              toast.error(error?.message || "Failed to delete message");
              throw error;
            }
          }}
          onShowDiscardModal={(onDiscard) => {
            setDiscardCallback(() => onDiscard);
            setShowDiscardModal(true);
          }}
        />
      )}

      {/* Main Content Area - Single UI with conditional content */}
      {isRequest ? (
        /* Request View - Teams-style banner */
        <div className="flex-1 flex flex-col items-center justify-center px-6 py-8">
          {/* Teams-style graphic */}
          <div className="mb-8">
            <div className="relative">
              <div className="w-32 h-32 rounded-full bg-gradient-to-br from-purple-500/20 to-blue-500/20 flex items-center justify-center">
                <div className="w-24 h-24 rounded-full bg-gradient-to-br from-orange-500/20 to-pink-500/20 flex items-center justify-center">
                  <MessageCircle className="w-12 h-12 text-blue-400" />
                </div>
              </div>
            </div>
          </div>

          {/* Request message */}
          <div className="text-center mb-6 ">
            <h2 className="text-xl font-semibold sidebar-text mb-2">
              {selectedUser} wants to chat with you
            </h2>
          </div>

          {/* Warning box */}
          <div className="bg-gray-100 dark:bg-gray-800 rounded-lg p-4 mb-6 max-w-md">
            <p className="text-sm sidebar-secondary-text text-center">
              Messages from unknown or unexpected people could be spam or
              phishing attempts. Never share your account information or
              authorize sign-in requests over chat.
            </p>
          </div>

          {/* Action buttons */}
          <div className="flex gap-3">
            <button
              className="px-6 py-2 rounded border sidebar-border sidebar-text font-semibold hover:bg-sidebar-hover"
              onClick={() => {
                // For now, do nothing (no block logic implemented per request)
              }}
            >
              Block
            </button>
            <button
              className="px-6 py-2 rounded bg-blue-600 text-white font-semibold hover:bg-blue-700"
              onClick={async () => {
                // Accept -> move from requests to regular chat
                try {
                  // Get navState for this specific action
                  const routerState = (location && location.state) || {};
                  const legacyState =
                    (window.history.state && window.history.state.usr) || {};
                  const currentNavState = Object.keys(routerState).length
                    ? routerState
                    : legacyState;

                  // Call backend API to accept the request
                  const response = await messageService.acceptChatRequest(
                    chatHeadId
                  );

                  // Check for success (response.status or response.success)
                  if (response.status || response.success) {
                    // Find the request data
                    const savedChatList = localStorage.getItem("chatList");
                    let requestData = null;
                    let chatList = [];

                    if (savedChatList) {
                      chatList = JSON.parse(savedChatList);
                      requestData = chatList.find(
                        (chat) =>
                          chat._id === chatHeadId ||
                          chat.chatHeadId === chatHeadId
                      );
                    }

                    if (requestData) {
                      // Update chat list to mark as accepted (remove isRequest flag)
                      const updatedList = chatList.map((chat) => {
                        if (
                          chat._id === chatHeadId ||
                          chat.chatHeadId === chatHeadId
                        ) {
                          return { ...chat, isRequest: false };
                        }
                        return chat;
                      });
                      localStorage.setItem(
                        "chatList",
                        JSON.stringify(updatedList)
                      );
                    } else {
                      // If request data not found, create a new chat entry
                      const newChat = {
                        _id: chatHeadId,
                        chatHeadId: chatHeadId,
                        name: selectedUser,
                        to: currentNavState?.toUserId || null,
                        participants: [
                          chatUser._id,
                          currentNavState?.toUserId,
                        ].filter(Boolean),
                        lastMessage: null,
                        unreadCount: 0,
                        isOnline: false,
                        isRequest: false,
                      };
                      const updatedList = [newChat, ...chatList];
                      localStorage.setItem(
                        "chatList",
                        JSON.stringify(updatedList)
                      );
                    }

                    // Trigger requests count update only - don't refresh chat list
                    window.dispatchEvent(new Event("requests-updated"));
                    window.dispatchEvent(new Event("chat-list-updated"));

                    // CRITICAL: Switch sidebar filter back to "all" (Messages view)
                    // This closes the chat requests window and shows all messages
                    window.dispatchEvent(
                      new CustomEvent("set-sidebar-filter", {
                        detail: { filter: "all" },
                      })
                    );

                    // Force reload chat requests to ensure UI updates
                    window.dispatchEvent(new Event("force-reload-requests"));

                    // Show success message
                    toast.success("Chat request accepted!");

                    // Navigate to normal chat (without request state but preserve user name)
                    navigate(`/chatwindow/${chatHeadId}`, {
                      state: {
                        requestName: selectedUser,
                        toUserId: currentNavState?.toUserId,
                        isRequest: false, // Mark as accepted
                      },
                    });
                  } else {
                    throw new Error(
                      response.message || "Failed to accept chat request"
                    );
                  }
                } catch (error) {
                  toast.error("Failed to accept chat request");
                }
              }}
            >
              Accept
            </button>
          </div>
        </div>
      ) : isNewChatMode ? (
        /* New Chat Mode - Show new conversation message */
        <div className="flex-1 flex flex-col items-center justify-center px-6 py-8 min-h-[60vh]">
          {/* Teams-style graphic */}
          <div className="mb-6">
            <div className="relative">
              <div className="w-32 h-32 rounded-full bg-gradient-to-br from-purple-500/20 to-blue-500/20 flex items-center justify-center">
                <div className="w-24 h-24 rounded-full bg-gradient-to-br from-orange-500/20 to-pink-500/20 flex items-center justify-center">
                  <div className="relative">
                    <MessageCircle className="w-12 h-12 text-blue-400" />
                    <div className="absolute -top-1 -right-1 w-6 h-6 rounded-full bg-gradient-to-br from-orange-400 to-pink-400 flex items-center justify-center">
                      <PenTool className="w-3 h-3 text-white" />
                    </div>
                  </div>
                </div>
              </div>
              {/* Floating dots */}
              <div className="absolute top-2 left-2 w-3 h-3 rounded-full bg-purple-400 animate-pulse"></div>
              <div className="absolute top-4 right-3 w-2 h-2 rounded-full bg-green-400 animate-pulse delay-100"></div>
              <div className="absolute bottom-3 left-4 w-2.5 h-2.5 rounded-full bg-yellow-400 animate-pulse delay-200"></div>
            </div>
          </div>

          {/* New conversation message */}
          <div className="text-center">
            <h2 className="text-xl font-semibold sidebar-text mb-2">
              You're starting a new conversation
            </h2>
            <p className="text-sm sidebar-secondary-text">
              Type your first message below.
            </p>
          </div>
        </div>
      ) : (
        /* Normal Chat View - Messages and Input */
        <>
          {/* Messages Area - Scrollable */}
          <div
            className="flex-1 overflow-y-auto"
            ref={messagesContainerRef}
            onScroll={handleScroll}
          >
            {messagesLoaded && !isMessagesLoading && !isRefreshingAfterJoin ? (
              <ChatMessages
                messages={messagesForView}
                searchQuery={searchQuery}
                hoveredMessageId={hoveredMessageId}
                setHoveredMessageId={setHoveredMessageIdSafe}
                showContextMenu={showContextMenu}
                setShowContextMenu={setShowContextMenu}
                contextMenuPosition={contextMenuPosition}
                setContextMenuPosition={setContextMenuPosition}
                showReactionPicker={showReactionPicker}
                setShowReactionPicker={setShowReactionPicker}
                reactionPickerPosition={reactionPickerPosition}
                setReactionPickerPosition={setReactionPickerPosition}
                modalImage={modalImage}
                setModalImage={setModalImage}
                darkMode={darkMode}
                currentUser={chatUser}
                messageRefs={messageRefs}
                bottomRef={bottomRef}
                contextMenuRef={contextMenuRef}
                reactionPickerRef={reactionPickerRef}
                handleQuickReaction={handleQuickReaction}
                handleShowContextMenu={handleShowContextMenu}
                handleShowReactionPicker={handleShowReactionPicker}
                handleContextMenuAction={handleContextMenuAction}
                handleReply={handleReply}
                typingUser={getTypingUser(activeChat)?.[0] || null}
                users={chatUsers}
                isGroupChat={isGroupChat}
                currentUserId={chatUser?._id || chatUser?.id}
                chatHeadId={chatHeadId}
                onEditMessage={async (messageId, newContent, mentions) => {
                  try {
                    const current = JSON.parse(
                      localStorage.getItem("user") || "{}"
                    );
                    const userId = current?._id || current?.id;

                    if (!userId || !chatHeadId) {
                      toast.error("Missing user ID or chat ID");
                      return;
                    }

                    await socketService.editMessage({
                      messageId,
                      userId,
                      chatHeadId,
                      newContent,
                      mentions: mentions || [],
                    });

                    toast.success("Message edited successfully");
                  } catch (error) {
                    console.error("Failed to edit message:", error);
                    toast.error(error?.message || "Failed to edit message");
                    throw error; // Re-throw to let ChatMessages handle it
                  }
                }}
                onShowDiscardModal={(onDiscard) => {
                  setDiscardCallback(() => onDiscard);
                  setShowDiscardModal(true);
                }}
                onDeleteMessage={async (messageId, isDelete) => {
                  try {
                    const current = JSON.parse(
                      localStorage.getItem("user") || "{}"
                    );
                    const userId = current?._id || current?.id;

                    if (!userId || !chatHeadId) {
                      toast.error("Missing user ID or chat ID");
                      return;
                    }

                    await socketService.deleteMessage({
                      messageId,
                      userId,
                      chatHeadId,
                      isDelete: isDelete || "true",
                    });

                    if (isDelete === "false") {
                      toast.success("Message restored successfully");
                    } else {
                      toast.success("Message deleted successfully");
                    }
                  } catch (error) {
                    console.error("Failed to delete message:", error);
                    toast.error(error?.message || "Failed to delete message");
                    throw error; // Re-throw to let ChatMessages handle it
                  }
                }}
                selectedUser={selectedUser}
                isLeft={isLeft}
                highlightMessageId={highlightMessageId}
                onReplyInThread={async (messageId) => {
                  // Only allow threads in group chats
                  if (!isGroupChat) {
                    console.log("⚠️ Threads only available for group chats");
                    return;
                  }

                  // Find the message to open thread for
                  const message = messagesForView.find(
                    (m) =>
                      m._id === messageId ||
                      m.id === messageId ||
                      m.messageId === messageId
                  );

                  if (!message) {
                    console.error(
                      "❌ Message not found for thread:",
                      messageId
                    );
                    return;
                  }

                  // Get threadRootId (parent message's threadRootId or _id)
                  const threadRootId =
                    message.threadRootId ||
                    message._id ||
                    message.id ||
                    message.messageId;

                  if (!threadRootId) {
                    console.error(
                      "❌ No threadRootId found in message:",
                      message
                    );
                    return;
                  }

                  console.log("📤 Opening thread for message:", {
                    messageId,
                    threadRootId,
                    chatHeadId,
                  });

                  // Open drawer immediately with loading state
                  setThreadParentMessage(message);
                  setShowThreadDrawer(true);

                  // Fetch thread messages in background (drawer will show loading state)
                  // Don't await - let it load in the background
                  socketService
                    .getThreadMessages({
                      threadRootId: threadRootId,
                    })
                    .then((response) => {
                      console.log(
                        "✅ Thread messages fetched:",
                        response?.status
                      );
                    })
                    .catch((error) => {
                      console.error(
                        "❌ Error fetching thread messages:",
                        error
                      );
                    });
                }}
              />
            ) : (
              <div className="h-full w-full flex flex-col justify-center p-4 space-y-4">
                {/* Incoming message skeletons (left side) */}
                <div className="flex items-start space-x-3">
                  <Skeleton className="h-8 w-8 rounded-full flex-shrink-0" />
                  <div className="flex flex-col space-y-2">
                    <Skeleton className="h-4 w-16 rounded" />
                    <Skeleton className="h-12 w-48 rounded-2xl" />
                  </div>
                </div>

                <div className="flex items-start space-x-3">
                  <Skeleton className="h-8 w-8 rounded-full flex-shrink-0" />
                  <div className="flex flex-col space-y-2">
                    <Skeleton className="h-4 w-16 rounded" />
                    <Skeleton className="h-8 w-32 rounded-2xl" />
                  </div>
                </div>

                {/* Outgoing message skeletons (right side) */}
                <div className="flex items-start space-x-3 justify-end">
                  <div className="flex flex-col space-y-2 items-end">
                    <Skeleton className="h-4 w-12 rounded" />
                    <Skeleton className="h-10 w-40 rounded-2xl" />
                  </div>
                  <Skeleton className="h-8 w-8 rounded-full flex-shrink-0" />
                </div>

                <div className="flex items-start space-x-3 justify-end">
                  <div className="flex flex-col space-y-2 items-end">
                    <Skeleton className="h-4 w-12 rounded" />
                    <Skeleton className="h-14 w-36 rounded-2xl" />
                  </div>
                  <Skeleton className="h-8 w-8 rounded-full flex-shrink-0" />
                </div>
              </div>
            )}
          </div>

          {/* Reply Preview - Fixed at bottom */}
          <ReplyPreview
            replyToMessage={replyToMessage}
            setReplyToMessage={setReplyToMessage}
          />

          {/* Input or blocked notice - Fixed at bottom */}
          {!isNewChatMode &&
            (() => {
              // If one-to-one and blocked, show banner instead of input
              const isGroup = Array.isArray(selectedUser);
              const isBlocked =
                !isGroup &&
                selectedUserId &&
                Array.isArray(blockedUsers) &&
                blockedUsers.includes(selectedUserId);
              if (isBlocked) {
                return (
                  <div className="px-4 py-3 text-center border-t sidebar-border sidebar-secondary-text">
                    You blocked this contact. Select to unblock.
                  </div>
                );
              }
              // Show disabled input when user has left the group
              if (isLeft) {
                return (
                  <div className="px-6 pb-6 pt-2 border-t sidebar-border sidebar-bg">
                    <div className="flex items-center space-x-3 relative">
                      {/* Disabled emoji button */}
                      <button
                        disabled
                        className="p-2 rounded-full transition sidebar-secondary-text opacity-50 cursor-not-allowed"
                        aria-label="Emoji"
                      >
                        <Smile className="h-6 w-6" />
                      </button>
                      {/* Disabled attachment button */}
                      <button
                        disabled
                        className="p-2 rounded-full transition sidebar-secondary-text opacity-50 cursor-not-allowed"
                        aria-label="Attachment"
                      >
                        <Paperclip className="h-6 w-6" />
                      </button>
                      {/* Disabled input field with message */}
                      <div
                        className="flex-1 rounded-xl px-4 py-2 sidebar-input opacity-50 cursor-not-allowed flex items-center"
                        style={{ minHeight: 44 }}
                      >
                        <span className="text-sm sidebar-secondary-text">
                          You can't send messages because you are not a member
                          of the chat.
                        </span>
                      </div>
                      {/* Disabled send button */}
                      <button
                        disabled
                        className="p-3 bg-gradient-to-br from-blue-500 to-blue-600 rounded-full opacity-50 cursor-not-allowed"
                        aria-label="Send message"
                      >
                        <Send className="h-5 w-5 text-white" />
                      </button>
                    </div>
                  </div>
                );
              }
              return (
                <ChatInput
                  input={input}
                  setInput={handleInputChange}
                  mentions={mentions}
                  setMentions={setMentions}
                  pendingImage={pendingImage}
                  setPendingImage={setPendingImage}
                  showEmojiPicker={showEmojiPicker}
                  setShowEmojiPicker={setShowEmojiPicker}
                  showAttachmentMenu={showAttachmentMenu}
                  setShowAttachmentMenu={setShowAttachmentMenu}
                  showPlusMenu={showPlusMenu}
                  setShowPlusMenu={setShowPlusMenu}
                  replyToMessage={replyToMessage}
                  setReplyToMessage={setReplyToMessage}
                  darkMode={darkMode}
                  emojiRef={emojiRef}
                  attachmentRef={attachmentRef}
                  plusRef={plusRef}
                  fileInputRef={fileInputRef}
                  textareaRef={textareaRef}
                  handleSend={handleSend}
                  handleEmojiClick={handleEmojiClick}
                  handleDeviceUpload={handleDeviceUpload}
                  handleFileSelect={handleFileSelect}
                  onKeyDown={onKeyDown}
                  formatSelectedText={formatSelectedText}
                  draft={null} // Temporarily disable draft to isolate reply issue
                  onDraftChange={() => {}}
                  users={chatUsers}
                  isGroupChat={isGroupChat}
                  currentUserId={chatUser?._id || chatUser?.id}
                  onCreatePoll={() => setShowPollModal(true)}
                />
              );
            })()}
        </>
      )}

      {/* Create Poll Modal */}
      <CreatePollModal
        open={showPollModal}
        onClose={() => setShowPollModal(false)}
        darkMode={darkMode}
        chatHeadId={chatHeadId}
      />
    </div>
  );
}
