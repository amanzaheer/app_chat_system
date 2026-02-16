import React, { useRef, useState, useEffect, useCallback } from "react";
import ImageAvatar from "../ui/ImageAvatar";
import {
  Phone,
  Video,
  Search,
  MoreHorizontal,
  X,
  ArrowLeft,
  Trash2,
  FileText,
  Ban,
  Loader2,
  Pencil,
  Users,
  ChevronDown,
  LogOut,
} from "lucide-react";
import { Tooltip } from "react-tooltip";
import { useUserStatus } from "../../store/hooks/useUserStatus";
import socketService from "../../services/socketService";
import messageService from "../../services/messageService";
import fileService from "../../services/fileService";
import { toast } from "react-toastify";
import MediaLinksDocsModal from "./MediaLinksDocsModal";
import EditGroupNameModal from "./EditGroupNameModal";
import ChooseGroupPictureModal from "./ChooseGroupPictureModal";
import MeetNowDropdown from "./MeetNowDropdown";
import GroupDetailsDropdown from "./GroupDetailsDropdown";
import MessageSearch from "./MessageSearch";

const headerActions = [
  { icon: Phone, onClick: () => { }, label: "call" },
  { icon: Video, onClick: () => { }, label: "video" },
  { icon: Search, onClick: null, label: "search-toggle" },
  { icon: MoreHorizontal, onClick: () => { }, label: "more" },
];

export default function ChatHeader({
  selectedUser,
  status,
  showSearch,
  setShowSearch,
  searchQuery,
  setSearchQuery,
  showHeaderMenu,
  setShowHeaderMenu,
  headerMenuPosition,
  setHeaderMenuPosition,
  darkMode,
  onVoiceCall,
  onVideoCall,
  isConnected,
  getUserStatus,
  selectedUserId,
  onBack,
  chatHeadId,
  onDeleteChat,

  isNewChatMode,
  userSearchQuery,
  setUserSearchQuery,
  handleUserSearch,
  searchResults,
  showUserSearch,
  setShowUserSearch,
  handleUserSelect,
  loadingUsers,
  nameLoading = false,
  currentUserId,
  isLeft = false,

  messages = [],
  messageRefs = { current: {} },
}) {
  const headerMenuRef = useRef(null);
  const headerMenuButtonRef = useRef(null);
  const [showBlockConfirm, setShowBlockConfirm] = useState(false);
  const [showUnblockConfirm, setShowUnblockConfirm] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [showLeaveConfirm, setShowLeaveConfirm] = useState(false);
  const [isBlocking, setIsBlocking] = useState(false);
  const [isUnblocking, setIsUnblocking] = useState(false);
  const [isLeaving, setIsLeaving] = useState(false);
  const [showMediaLinksDocsModal, setShowMediaLinksDocsModal] = useState(false);
  const [showEditGroupNameModal, setShowEditGroupNameModal] = useState(false);
  const [editGroupNamePosition, setEditGroupNamePosition] = useState({
    x: 0,
    y: 0,
  });
  const editGroupNameButtonRef = useRef(null);
  const [showChooseGroupPictureModal, setShowChooseGroupPictureModal] =
    useState(false);
  const [showMeetNowDropdown, setShowMeetNowDropdown] = useState(false);
  const [meetNowPosition, setMeetNowPosition] = useState({ x: 0, y: 0 });
  const meetNowButtonRef = useRef(null);
  const [showGroupDetailsDropdown, setShowGroupDetailsDropdown] =
    useState(false);
  const [groupDetailsPosition, setGroupDetailsPosition] = useState({
    x: 0,
    y: 0,
  });
  const groupDetailsButtonRef = useRef(null);


  const isGroupChat = Array.isArray(selectedUser)
  const { getUserStatus: getReduxUserStatus } = useUserStatus();
  const userStatus = selectedUserId ? getReduxUserStatus(selectedUserId) : null;
  const rawStatus =
    userStatus?.status ||
    (typeof status === "string" ? status.toLowerCase() : "offline");
  const isOnline = rawStatus === "online";

  const formatLastSeen = (iso) => {
    try {
      const d = new Date(iso);
      const now = new Date();
      const sameDay =
        d.getFullYear() === now.getFullYear() &&
        d.getMonth() === now.getMonth() &&
        d.getDate() === now.getDate();
      const y = new Date(now);
      y.setDate(now.getDate() - 1);
      const isYesterday =
        d.getFullYear() === y.getFullYear() &&
        d.getMonth() === y.getMonth() &&
        d.getDate() === y.getDate();
      const time = d.toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
      });
      if (sameDay) return `Last seen today at ${time}`;
      if (isYesterday) return `Last seen yesterday at ${time}`;
      const date = d.toLocaleDateString();
      return `Last seen ${date} at ${time}`;
    } catch {
      return "Offline";
    }
  };

  const displayStatus = (() => {
    if (!userStatus) return status;
    if (isOnline) return "Online";
    if (userStatus.lastSeen) return formatLastSeen(userStatus.lastSeen);
    return "Offline";
  })();

  useEffect(() => {
    const handle = (e) => {
      if (
        showHeaderMenu &&
        headerMenuRef.current &&
        !headerMenuRef.current.contains(e.target) &&
        !e.target.closest('[aria-label="chat-header-menu-toggle"]')
      ) {
        setShowHeaderMenu(false);
      }

    };
    document.addEventListener("mousedown", handle);
    return () => document.removeEventListener("mousedown", handle);
  }, [showHeaderMenu, setShowHeaderMenu]);

  const toggleSearch = () => {
    setShowSearch((v) => !v);
    setSearchQuery("");
  };


  useEffect(() => {
    const handleKeyDown = (e) => {

      if ((e.ctrlKey || e.metaKey) && e.key === "f") {
        e.preventDefault();

        if (!showSearch) {
          setShowSearch(true);

        }
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [showSearch, setShowSearch]);
  const isMac =
    navigator.platform.toLowerCase().includes("mac") ||
    navigator.userAgent.toLowerCase().includes("mac");
  const tooltipText = isMac ? "Cmd+F to search" : "Ctrl+F to search";

  const updateMenuPosition = useCallback(() => {
    if (!headerMenuButtonRef.current) return;
    const rect = headerMenuButtonRef.current.getBoundingClientRect();
    const menuWidth = 200;
    const windowWidth = window.innerWidth;
    const margin = 8;


    let x = rect.right - menuWidth;


    if (x < margin) {
      x = margin;
    }


    if (x + menuWidth > windowWidth - margin) {
      x = windowWidth - menuWidth - margin;
    }

    setHeaderMenuPosition({ x, y: rect.bottom + 8 });
  }, []);

  const handleShowHeaderMenu = (e) => {
    e.preventDefault();
    e.stopPropagation();
    updateMenuPosition();
    setShowHeaderMenu((v) => !v);
  };


  useEffect(() => {
    if (!showHeaderMenu) return;

    const handleResize = () => {
      updateMenuPosition();
    };

    window.addEventListener("resize", handleResize);
    window.addEventListener("scroll", handleResize, true);

    return () => {
      window.removeEventListener("resize", handleResize);
      window.removeEventListener("scroll", handleResize, true);
    };
  }, [showHeaderMenu, updateMenuPosition]);

  const getBlockedUsers = () => {
    try {
      const raw = localStorage.getItem("blockedUsers") || "[]";
      const arr = JSON.parse(raw);
      return Array.isArray(arr) ? arr : [];
    } catch {
      return [];
    }
  };

  const setBlockedUsers = (arr) => {
    try {
      localStorage.setItem("blockedUsers", JSON.stringify(arr));
      window.dispatchEvent(new CustomEvent("blocked-updated"));
    } catch { }
  };

  const isBlocked = !!(
    selectedUserId && getBlockedUsers().includes(selectedUserId)
  );


  const [groupPhotoUrl, setGroupPhotoUrl] = useState("");
  const [isGroupPhotoUpdating, setIsGroupPhotoUpdating] = useState(false);
  const [expectedNewPhotoUrl, setExpectedNewPhotoUrl] = useState(null);

  useEffect(() => {
    const resolve = () => {
      try {
        if (!chatHeadId) return;
        const saved = localStorage.getItem("chatList");
        if (!saved) return;
        const list = JSON.parse(saved) || [];
        const entry = list.find(
          (c) => c && (c._id === chatHeadId || c.chatHeadId === chatHeadId),
        );
        const url = entry?.groupPhoto || entry?.groupIcon || entry?.image;
        if (url) {
          setGroupPhotoUrl(url);
        } else {
          setGroupPhotoUrl("");
        }
      } catch { }
    };
    resolve();
    const handler = () => resolve();
    window.addEventListener("chat-list-updated", handler);


    const handleGroupPhotoUpdating = (event) => {
      const { chatHeadId: updatingChatHeadId } = event.detail || {};
      if (updatingChatHeadId === chatHeadId) {
        setIsGroupPhotoUpdating(true);
      }
    };

    const handleGroupPhotoUpdated = (event) => {
      const { chatHeadId: updatedChatHeadId, photoUrl } = event.detail || {};
      if (updatedChatHeadId === chatHeadId) {

        if (photoUrl) {
          setExpectedNewPhotoUrl(photoUrl);
        }

        resolve();

      }
    };

    window.addEventListener("group-photo-updating", handleGroupPhotoUpdating);
    window.addEventListener("group-photo-updated", handleGroupPhotoUpdated);

    return () => {
      window.removeEventListener("chat-list-updated", handler);
      window.removeEventListener(
        "group-photo-updating",
        handleGroupPhotoUpdating,
      );
      window.removeEventListener(
        "group-photo-updated",
        handleGroupPhotoUpdated,
      );
    };
  }, [chatHeadId]);

  useEffect(() => {
    if (!isGroupPhotoUpdating || !expectedNewPhotoUrl) return;

    if (groupPhotoUrl === expectedNewPhotoUrl) {

      const img = new Image();
      img.onload = () => {
        setIsGroupPhotoUpdating(false);
        setExpectedNewPhotoUrl(null);
      };
      img.onerror = () => {

        setTimeout(() => {
          setIsGroupPhotoUpdating(false);
          setExpectedNewPhotoUrl(null);
        }, 1000);
      };
      img.src = expectedNewPhotoUrl;
    }
  }, [groupPhotoUrl, expectedNewPhotoUrl, isGroupPhotoUpdating]);


  const [userAvatarUrl, setUserAvatarUrl] = useState("");
  useEffect(() => {
    const resolve = () => {
      try {
        if (!selectedUserId || Array.isArray(selectedUser)) return;
        const allUsersRaw = localStorage.getItem("allUsers");
        if (allUsersRaw) {
          const allUsers = JSON.parse(allUsersRaw);
          const user = allUsers.find(
            (u) =>
              u._id === selectedUserId ||
              u.id === selectedUserId ||
              u.userId === selectedUserId,
          );
          const url = user?.avatar || user?.userInfo?.profileImage;
          if (url) {
            setUserAvatarUrl(url);
          } else {
            setUserAvatarUrl("");
          }
        }
      } catch { }
    };
    resolve();
    const handler = () => resolve();
    window.addEventListener("chat-list-updated", handler);
    window.addEventListener("user-profile-updated", handler);
    return () => {
      window.removeEventListener("chat-list-updated", handler);
      window.removeEventListener("user-profile-updated", handler);
    };
  }, [selectedUserId, selectedUser]);

  const handleConfirmBlock = async () => {
    try {
      if (!selectedUserId) return;
      setIsBlocking(true);


      const next = Array.from(new Set([...getBlockedUsers(), selectedUserId]));
      setBlockedUsers(next);


      await socketService.blockUser(selectedUserId);

      toast.success("User blocked successfully");
    } catch (e) {

      const current = getBlockedUsers();
      const reverted = current.filter((id) => id !== selectedUserId);
      setBlockedUsers(reverted);
      toast.error("Failed to block user");
    } finally {
      setIsBlocking(false);
      setShowBlockConfirm(false);
      setShowHeaderMenu(false);
    }
  };

  const handleConfirmUnblock = async () => {
    try {
      if (!selectedUserId) return;
      setIsUnblocking(true);


      const next = getBlockedUsers().filter((id) => id !== selectedUserId);
      setBlockedUsers(next);


      await socketService.unblockUser(selectedUserId);

      toast.success("User unblocked successfully");
    } catch (e) {

      const current = getBlockedUsers();
      const reverted = Array.from(new Set([...current, selectedUserId]));
      setBlockedUsers(reverted);
      toast.error("Failed to unblock user");
    } finally {
      setIsUnblocking(false);
      setShowUnblockConfirm(false);
      setShowHeaderMenu(false);
    }
  };

  const handleConfirmDelete = async () => {
    try {
      if (!chatHeadId) {
        toast.error("Error: No chat ID found");
        return;
      }
      const result = await socketService.deleteChatHead(chatHeadId);

      if (result.status) {

        const savedChatList = localStorage.getItem("chatList");
        if (savedChatList) {
          const chatList = JSON.parse(savedChatList);
          const updatedList = chatList.filter(
            (chat) =>
              chat._id !== chatHeadId &&
              chat.chatHeadId !== chatHeadId &&
              chat.id !== chatHeadId,
          );
          localStorage.setItem("chatList", JSON.stringify(updatedList));
        }

        window.dispatchEvent(new Event("chat-list-updated"));

        window.dispatchEvent(
          new CustomEvent("chat-deleted-immediate", {
            detail: { chatHeadId, success: true },
          }),
        );

        if (onDeleteChat) {
          onDeleteChat();
        } else {

          window.location.href = "/chatwindow";
        }

        toast.success("Chat deleted successfully!");
      } else {
        toast.error(`Failed to delete chat: ${result.message}`);
      }
    } catch (error) {
      toast.error(`Error deleting chat: ${error.message}`);
    } finally {
      setShowDeleteConfirm(false);
      setShowHeaderMenu(false);
    }
  };

  const handleConfirmLeave = async () => {
    try {
      if (!chatHeadId) {
        toast.error("Error: No chat ID found");
        return;
      }

      setIsLeaving(true);


      const user = JSON.parse(localStorage.getItem("user") || "{}");
      const currentUserId = user._id || user.id;

      if (!currentUserId) {
        toast.error("User not found. Please log in again.");
        setIsLeaving(false);
        setShowLeaveConfirm(false);
        setShowHeaderMenu(false);
        return;
      }

      if (!socketService.socket || !socketService.socket.connected) {
        toast.error("Connection error. Please try again.");
        setIsLeaving(false);
        setShowLeaveConfirm(false);
        setShowHeaderMenu(false);
        return;
      }

      const successHandler = (data) => {
        if (data.status) {

          const savedChatList = localStorage.getItem("chatList");
          if (savedChatList) {
            try {
              const chatList = JSON.parse(savedChatList);
              const updatedList = chatList.map((chat) =>
                chat._id === chatHeadId ||
                  chat.chatHeadId === chatHeadId ||
                  chat.id === chatHeadId
                  ? { ...chat, isLeft: true }
                  : chat,
              );
              localStorage.setItem("chatList", JSON.stringify(updatedList));
            } catch (error) {
              console.error("Failed to update localStorage:", error);
            }
          }

          window.dispatchEvent(new Event("chat-list-updated"));

          window.dispatchEvent(
            new CustomEvent("refresh-messages", {
              detail: { chatHeadId },
            }),
          );


          toast.success("Left group successfully!");


        }


        if (socketService.socket) {
          socketService.socket.off("left_group", successHandler);
          socketService.socket.off("group_update_error", errorHandler);
        }
        setIsLeaving(false);
        setShowLeaveConfirm(false);
        setShowHeaderMenu(false);
      };

      const errorHandler = (errorData) => {
        const errorMessage = errorData?.message || "Failed to leave group";
        toast.error(errorMessage);


        if (socketService.socket) {
          socketService.socket.off("left_group", successHandler);
          socketService.socket.off("group_update_error", errorHandler);
        }
        setIsLeaving(false);
        setShowLeaveConfirm(false);
        setShowHeaderMenu(false);
      };
      socketService.socket.once("left_group", successHandler);
      socketService.socket.once("group_update_error", errorHandler);

      socketService.socket.emit("leave_group", {
        chatHeadId,
        userId: currentUserId,
      });
    } catch (error) {
      console.error("Error leaving group:", error);
      toast.error(error.message || "Failed to leave group");
      setIsLeaving(false);
      setShowLeaveConfirm(false);
      setShowHeaderMenu(false);
    }
  };

  if (!selectedUser) {
    return (
      <div className="flex items-center justify-center h-full sidebar-bg sidebar-secondary-text">
        <p className="text-lg sidebar-text">Please tap to select a chat.</p>
      </div>
    );
  }

  return (
    <div className="relative flex items-center justify-between p-3 border-b sidebar-border sidebar-bg">
      <div
        className={
          isNewChatMode
            ? "flex-1 flex justify-center"
            : "flex items-center gap-4"
        }
      >
        {(onBack ||
          (typeof window !== "undefined" && window.innerWidth < 768)) && (
            <button
              onClick={() => {
                if (onBack) return onBack();

                try {
                  if (window.location.pathname.startsWith("/chatwindow/")) {
                    window.history.pushState({}, "", "/chatwindow");

                    window.dispatchEvent(new Event("pushstate"));
                    window.dispatchEvent(new Event("chat-list-updated"));
                  }
                } catch { }
              }}
              className="p-1 rounded sidebar-hover sidebar-secondary-text"
              aria-label="Back"
            >
              <ArrowLeft className="h-6 w-6" />
            </button>
          )}

        {isNewChatMode ? (

          <div className="flex-1 relative">
            <div className="relative w-[60%] max-w-[720px] mx-auto rounded-2xl border sidebar-card-border sidebar-card-bg shadow-sm">
              <input
                type="text"
                value={userSearchQuery}
                onChange={(e) => handleUserSearch(e.target.value)}
                placeholder="To: Enter name or email"
                className="w-full px-4 py-2.5 text-base bg-transparent sidebar-text focus:outline-none placeholder:sidebar-secondary-text"
              />
            </div>

            {showUserSearch && userSearchQuery.trim().length > 0 && (
              <div className="absolute top-full left-1/2 -translate-x-1/2 w-[60%] max-w-[720px] mt-3 rounded-lg shadow-2xl z-[100] max-h-64 overflow-y-auto p-1 sidebar-card-bg border sidebar-card-border">
                {loadingUsers ? (

                  <>
                    {[1, 2].map((index) => (
                      <div
                        key={`skeleton-${index}`}
                        className="w-full h-14 px-4 flex items-center gap-3 rounded-md animate-pulse"
                      >
                        <div className="w-9 h-9 rounded-full bg-gray-300 dark:bg-gray-700 flex-shrink-0"></div>
                        <div className="flex-1 min-w-0 space-y-2">
                          <div className="h-4 w-3/4 bg-gray-300 dark:bg-gray-700 rounded"></div>
                          <div className="h-3 w-1/2 bg-gray-300 dark:bg-gray-700 rounded"></div>
                        </div>
                      </div>
                    ))}
                  </>
                ) : searchResults.length > 0 ? (

                  searchResults.map((user) => (
                    <button
                      key={user._id}
                      onClick={() => handleUserSelect(user)}
                      className="w-full h-14 px-4 text-left hover:bg-accent flex items-center gap-3 rounded-md"
                    >
                      <div className="w-9 h-9 rounded-full bg-gradient-to-br from-blue-500 to-blue-600 flex items-center justify-center text-sm font-bold text-white flex-shrink-0">
                        {(
                          user.firstName?.[0] ||
                          user.username?.[0] ||
                          user.email?.[0] ||
                          "U"
                        ).toUpperCase()}
                      </div>
                      <div className="min-w-0">
                        <div className="font-medium sidebar-text leading-5 truncate">
                          {`${user.firstName || ""} ${user.lastName || ""
                            }`.trim() ||
                            user.username ||
                            user.email}
                        </div>
                        {user.email && (
                          <div className="text-xs sidebar-secondary-text truncate">
                            {user.email}
                          </div>
                        )}
                      </div>
                    </button>
                  ))
                ) : (

                  <div className="px-4 py-3 text-center sidebar-secondary-text">
                    No users found
                  </div>
                )}
              </div>
            )}
          </div>
        ) : (

          <>
            {nameLoading ? (
              <div className="w-12 h-12 rounded-full bg-gray-200 dark:bg-gray-700 animate-pulse flex-shrink-0" />
            ) : Array.isArray(selectedUser) ? (
              groupPhotoUrl ? (
                <button
                  onClick={() => {
                    if (!isLeft) {
                      setShowChooseGroupPictureModal(true);
                    }
                  }}
                  className={`rounded-full transition-transform relative ${!isLeft
                    ? "hover:scale-105 cursor-pointer"
                    : "cursor-default"
                    }`}
                  disabled={isLeft}
                  aria-label="Choose group picture"
                >
                  {isGroupPhotoUpdating && (
                    <div className="absolute inset-0 rounded-full bg-black/40 flex items-center justify-center z-10 backdrop-blur-sm">
                      <Loader2 className="h-5 w-5 text-white animate-spin" />
                    </div>
                  )}
                  <ImageAvatar
                    key={groupPhotoUrl}
                    src={groupPhotoUrl}
                    alt={selectedUser.label || "Group"}
                    size={48}
                    className={`shadow border sidebar-border transition-opacity duration-300 ${isGroupPhotoUpdating ? "opacity-30" : "opacity-100"
                      }`}
                    fallbackInitial={(selectedUser.label || "G").charAt(0)}
                  />
                </button>
              ) : (
                <button
                  onClick={() => {
                    if (!isLeft) {
                      setShowChooseGroupPictureModal(true);
                    }
                  }}
                  className={`w-12 h-12 relative transition-transform ${!isLeft
                    ? "hover:scale-105 cursor-pointer"
                    : "cursor-default"
                    }`}
                  disabled={isLeft}
                  aria-label="Choose group picture"
                >
                  {isGroupPhotoUpdating && (
                    <div className="absolute inset-0 rounded-full bg-black/40 flex items-center justify-center z-10 backdrop-blur-sm">
                      <Loader2 className="h-5 w-5 text-white animate-spin" />
                    </div>
                  )}
                  <div
                    className={`transition-opacity duration-300 ${isGroupPhotoUpdating ? "opacity-30" : "opacity-100"
                      }`}
                  >
                    {(() => {

                      const hasValidMemberData =
                        Array.isArray(selectedUser) &&
                        selectedUser.length >= 2 &&
                        typeof selectedUser[0] === "string" &&
                        selectedUser[0].trim().length > 0 &&
                        typeof selectedUser[1] === "string" &&
                        selectedUser[1].trim().length > 0;

                      const groupNameInitial =
                        selectedUser.label && selectedUser.label.trim()
                          ? selectedUser.label.trim()[0].toUpperCase()
                          : "G";

                      const firstInitial =
                        selectedUser[0]?.[0]?.toUpperCase() || groupNameInitial;
                      const secondInitial =
                        selectedUser[1]?.[0]?.toUpperCase() || groupNameInitial;


                      const firstMemberName = selectedUser[0]?.trim() || "";
                      const secondMemberName = selectedUser[1]?.trim() || "";
                      const isUsingFallbackInitials =
                        !hasValidMemberData ||
                        (firstMemberName.length <= 1 &&
                          secondMemberName.length <= 1 &&
                          firstInitial === groupNameInitial &&
                          secondInitial === groupNameInitial);


                      if (isUsingFallbackInitials) {
                        return (
                          <div className="w-12 h-12 rounded-full bg-gray-200 dark:bg-gray-700 animate-pulse flex-shrink-0" />
                        );
                      }
                      return (
                        <>
                          <div className="absolute -left-1 top-1 w-8 h-8 rounded-full bg-gradient-to-br from-blue-500 to-blue-600 flex items-center justify-center text-sm font-bold text-white shadow-lg">
                            {firstInitial}
                          </div>
                          <div className="absolute right-0 bottom-0 w-8 h-8 rounded-full bg-gradient-to-br from-indigo-500 to-indigo-600 flex items-center justify-center text-sm font-bold text-white shadow-lg">
                            {secondInitial}
                          </div>
                        </>
                      );
                    })()}
                  </div>
                </button>
              )
            ) : userAvatarUrl ? (
              <ImageAvatar
                src={userAvatarUrl}
                alt={selectedUser || "User"}
                size={48}
                className="shadow border sidebar-border"
                fallbackInitial={(selectedUser[0] || "U").toUpperCase()}
              />
            ) : (
              <div className="w-12 h-12 rounded-full bg-gradient-to-br from-blue-500 to-blue-600 flex items-center justify-center text-xl font-bold text-white shadow-lg">
                {(selectedUser[0] || "U").toUpperCase()}
              </div>
            )}
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-xl font-semibold sidebar-text">
                  {nameLoading ? (
                    <span className="inline-block h-5 w-40 bg-gray-200 dark:bg-gray-700 rounded animate-pulse" />
                  ) : Array.isArray(selectedUser) ? (
                    selectedUser.label
                  ) : (
                    selectedUser
                  )}
                </h2>
              
                {Array.isArray(selectedUser) && !nameLoading && !isLeft && (
                  <button
                    ref={editGroupNameButtonRef}
                    onClick={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      if (editGroupNameButtonRef.current) {
                        const buttonRect =
                          editGroupNameButtonRef.current.getBoundingClientRect();

                        const headerContainer =
                          e.currentTarget.closest(".relative");
                        const headerRect =
                          headerContainer?.getBoundingClientRect();

                        if (headerRect) {

                          const relativeX =
                            buttonRect.left -
                            headerRect.left +
                            buttonRect.width / 2;
                          const relativeY =
                            buttonRect.bottom - headerRect.top + 8;
                          setEditGroupNamePosition({
                            x: relativeX,
                            y: relativeY,
                          });
                        } else {

                          setEditGroupNamePosition({
                            x: buttonRect.left + buttonRect.width / 2,
                            y: buttonRect.bottom + 8,
                          });
                        }
                      }
                      setShowEditGroupNameModal(true);
                    }}
                    className="p-1 rounded sidebar-hover sidebar-secondary-text hover:sidebar-text transition-colors"
                    aria-label="Edit group name"
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                )}
              </div>
              {!Array.isArray(selectedUser) && (
                <div className="flex items-center gap-2">
                  <span className="text-sm sidebar-secondary-text">
                    {displayStatus}
                  </span>
                  {isOnline && (
                    <div
                      className="w-2 h-2 rounded-full bg-green-500"
                      title="Online"
                    />
                  )}
                </div>
              )}
            </div>
          </>
        )}
      </div>
      {!isNewChatMode && (
        <div className="flex items-center gap-2">
          
          {isGroupChat ? (
            <>
             
              {!isLeft && (
                <div className="relative">
                  <button
                    ref={meetNowButtonRef}
                    onClick={(e) => {
                      e.preventDefault();
                      e.stopPropagation();

                      if (meetNowButtonRef.current) {
                        const buttonRect =
                          meetNowButtonRef.current.getBoundingClientRect();


                        setMeetNowPosition({
                          x: buttonRect.left,
                          y: buttonRect.bottom + 8,
                        });
                      }
                      setShowMeetNowDropdown((v) => !v);
                    }}
                    className="px-3 py-1.5 rounded-md sidebar-hover sidebar-text text-sm font-medium flex items-center gap-1.5 transition"
                    aria-label="Meet now"
                  >
                    <Video className="h-4 w-4 sidebar-secondary-text" />
                    Meet now
                    <span
                      data-tooltip-id="meet-now-dropdown-tooltip"
                      data-tooltip-content="More call options"
                      data-tooltip-place="bottom"
                      className="inline-flex items-center"
                    >
                      <ChevronDown className="h-3 w-3 sidebar-secondary-text" />
                    </span>
                  </button>
                  <Tooltip
                    id="meet-now-dropdown-tooltip"
                    className={`${darkMode ? "dark-tooltip" : "light-tooltip"}`}
                    style={{
                      backgroundColor: darkMode ? "#1e1e1e" : "#f3f4f6",
                      color: darkMode ? "#f3f4f6" : "#1a202c",
                      border: darkMode
                        ? "1px solid #262626"
                        : "1px solid #e5e7eb",
                      borderRadius: "6px",
                      padding: "6px 10px",
                      fontSize: "12px",
                      fontWeight: "500",
                      boxShadow: "0 4px 12px rgba(0,0,0,0.15)",
                      zIndex: 9999,
                    }}
                  />
                  <MeetNowDropdown
                    open={showMeetNowDropdown}
                    onClose={() => setShowMeetNowDropdown(false)}
                    onVideoCall={onVideoCall}
                    onVoiceCall={onVoiceCall}
                    position={meetNowPosition}
                  />
                </div>
              )}

              {/* People button */}
              <div className="relative">
                <button
                  ref={groupDetailsButtonRef}
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    if (groupDetailsButtonRef.current) {
                      const buttonRect =
                        groupDetailsButtonRef.current.getBoundingClientRect();
                      const headerContainer =
                        e.currentTarget.closest(".relative");
                      const headerRect =
                        headerContainer?.getBoundingClientRect();
                      setGroupDetailsPosition({
                        x: buttonRect.right,
                        y: buttonRect.bottom + 8,
                      });
                    }
                    setShowGroupDetailsDropdown((v) => !v);
                  }}
                  className="p-2 rounded-full transition sidebar-hover relative"
                  aria-label="People"
                  data-tooltip-id="group-details-tooltip"
                  data-tooltip-content="View and add participants"
                  data-tooltip-place="bottom"
                >
                  <Users className="h-5 w-5 sidebar-secondary-text" />
                </button>
                <Tooltip
                  id="group-details-tooltip"
                  className={`${darkMode ? "dark-tooltip" : "light-tooltip"}`}
                  style={{
                    backgroundColor: darkMode ? "#1e1e1e" : "#f3f4f6",
                    color: darkMode ? "#f3f4f6" : "#1a202c",
                    border: darkMode
                      ? "1px solid #262626"
                      : "1px solid #e5e7eb",
                    borderRadius: "6px",
                    padding: "6px 10px",
                    fontSize: "12px",
                    fontWeight: "500",
                    boxShadow: "0 4px 12px rgba(0,0,0,0.15)",
                    zIndex: 9999,
                  }}
                />
                <GroupDetailsDropdown
                  open={showGroupDetailsDropdown}
                  onClose={() => setShowGroupDetailsDropdown(false)}
                  chatHeadId={chatHeadId}
                  position={groupDetailsPosition}
                  currentUserId={currentUserId}
                  isLeft={isLeft}
                />
              </div>
            </>
          ) : (

            <>
              {onVoiceCall && (
                <button
                  onClick={onVoiceCall}
                  aria-label="call"
                  className="p-2 rounded-full transition sidebar-hover"
                >
                  <Phone className="h-5 w-5 sidebar-secondary-text" />
                </button>
              )}
              {onVideoCall && (
                <button
                  onClick={onVideoCall}
                  aria-label="video"
                  className="p-2 rounded-full transition sidebar-hover"
                >
                  <Video className="h-5 w-5 sidebar-secondary-text" />
                </button>
              )}
              <button
                onClick={toggleSearch}
                aria-label="search-toggle"
                className="p-2 rounded-full transition sidebar-hover"
                data-tooltip-id="search-tooltip-individual"
                data-tooltip-content={tooltipText}
                data-tooltip-place="bottom"
              >
                <Search className="h-5 w-5 sidebar-secondary-text" />
              </button>
              <Tooltip
                id="search-tooltip-individual"
                className={`${darkMode ? "dark-tooltip" : "light-tooltip"}`}
                style={{
                  backgroundColor: darkMode ? "#1e1e1e" : "#f3f4f6",
                  color: darkMode ? "#f3f4f6" : "#1a202c",
                  border: darkMode ? "1px solid #262626" : "1px solid #e5e7eb",
                  borderRadius: "6px",
                  padding: "6px 10px",
                  fontSize: "12px",
                  fontWeight: "500",
                  boxShadow: "0 4px 12px rgba(0,0,0,0.15)",
                  zIndex: 9999,
                }}
              />
              <button
                ref={headerMenuButtonRef}
                onClick={handleShowHeaderMenu}
                aria-label="chat-header-menu-toggle"
                className="p-2 rounded-full transition sidebar-hover"
                data-tooltip-id="more-options-tooltip"
                data-tooltip-content="More options"
                data-tooltip-place="bottom"
              >
                <MoreHorizontal className="h-5 w-5 sidebar-secondary-text" />
              </button>
              <Tooltip
                id="more-options-tooltip"
                className={`${darkMode ? "dark-tooltip" : "light-tooltip"}`}
                style={{
                  backgroundColor: darkMode ? "#1e1e1e" : "#f3f4f6",
                  color: darkMode ? "#f3f4f6" : "#1a202c",
                  border: darkMode ? "1px solid #262626" : "1px solid #e5e7eb",
                  borderRadius: "6px",
                  padding: "6px 10px",
                  fontSize: "12px",
                  fontWeight: "500",
                  boxShadow: "0 4px 12px rgba(0,0,0,0.15)",
                  zIndex: 9999,
                }}
              />
            </>
          )}

          {isGroupChat && (
            <>
              <button
                onClick={toggleSearch}
                aria-label="search-toggle"
                className="p-2 rounded-full transition sidebar-hover"
                data-tooltip-id="search-tooltip-group"
                data-tooltip-content={tooltipText}
                data-tooltip-place="bottom"
              >
                <Search className="h-5 w-5 sidebar-secondary-text" />
              </button>
              <Tooltip
                id="search-tooltip-group"
                className={`${darkMode ? "dark-tooltip" : "light-tooltip"}`}
                style={{
                  backgroundColor: darkMode ? "#1e1e1e" : "#f3f4f6",
                  color: darkMode ? "#f3f4f6" : "#1a202c",
                  border: darkMode ? "1px solid #262626" : "1px solid #e5e7eb",
                  borderRadius: "6px",
                  padding: "6px 10px",
                  fontSize: "12px",
                  fontWeight: "500",
                  boxShadow: "0 4px 12px rgba(0,0,0,0.15)",
                  zIndex: 9999,
                }}
              />
              <button
                ref={headerMenuButtonRef}
                onClick={handleShowHeaderMenu}
                aria-label="chat-header-menu-toggle"
                className="p-2 rounded-full transition sidebar-hover"
                data-tooltip-id="more-options-tooltip-group"
                data-tooltip-content="More options"
                data-tooltip-place="bottom"
              >
                <MoreHorizontal className="h-5 w-5 sidebar-secondary-text" />
              </button>
              <Tooltip
                id="more-options-tooltip-group"
                className={`${darkMode ? "dark-tooltip" : "light-tooltip"}`}
                style={{
                  backgroundColor: darkMode ? "#1e1e1e" : "#f3f4f6",
                  color: darkMode ? "#f3f4f6" : "#1a202c",
                  border: darkMode ? "1px solid #262626" : "1px solid #e5e7eb",
                  borderRadius: "6px",
                  padding: "6px 10px",
                  fontSize: "12px",
                  fontWeight: "500",
                  boxShadow: "0 4px 12px rgba(0,0,0,0.15)",
                  zIndex: 9999,
                }}
              />
            </>
          )}
        </div>
      )}
      
      <MessageSearch
        showSearch={showSearch}
        setShowSearch={setShowSearch}
        searchQuery={searchQuery}
        setSearchQuery={setSearchQuery}
        messages={messages}
        messageRefs={messageRefs}
      />

    
      {showHeaderMenu && (
        <div
          ref={headerMenuRef}
          className="fixed z-50 rounded-md shadow-xl sidebar-card-bg sidebar-card-border border py-2"
          style={{
            left: headerMenuPosition.x,
            top: headerMenuPosition.y,
            minWidth: 200,
          }}
        >

         
          <button
            onClick={() => {
              setShowHeaderMenu(false);
              toast.info("This functionality is coming soon!");
            }}
            className="w-full flex items-center gap-3 px-4 py-2.5 sidebar-text hover:bg-sidebar-hover transition text-left"
          >
            <FileText className="h-4 w-4 sidebar-secondary-text" />
            Media, links and docs
          </button>
          {!Array.isArray(selectedUser) && (
            <button
              className="w-full flex items-center gap-3 px-4 py-2.5 text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 transition text-left"
              onClick={() =>
                isBlocked
                  ? setShowUnblockConfirm(true)
                  : setShowBlockConfirm(true)
              }
            >
              <Ban className="h-4 w-4" />
              {isBlocked ? "Unblock user" : "Block user"}
            </button>
          )}
          {isGroupChat && !isLeft && (
            <>
              <div className="my-1 border-t sidebar-border" />
              <button
                onClick={() => {
                  setShowHeaderMenu(false);
                  setShowLeaveConfirm(true);
                }}
                className="w-full flex items-center gap-3 px-4 py-2.5 text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 transition text-left"
              >
                <LogOut className="h-4 w-4" />
                Leave
              </button>
            </>
          )}
          <div className="my-1 border-t sidebar-border" />
          <button
            onClick={() => {
              setShowHeaderMenu(false);
              setShowDeleteConfirm(true);
            }}
            className="w-full flex items-center gap-3 px-4 py-2.5 text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 transition text-left"
          >
            <Trash2 className="h-4 w-4" />
            Delete chat
          </button>
        </div>
      )}

      {showBlockConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
          <div className="w-[440px] rounded-lg p-5 sidebar-bg sidebar-text border sidebar-border">
            <h3 className="text-lg font-semibold mb-2">
              Block{" "}
              {Array.isArray(selectedUser) ? "this contact" : selectedUser}?
            </h3>
            <p className="text-sm sidebar-secondary-text mb-5">
              This person won't be able to message or call you. They won't know
              you blocked or reported them.
            </p>
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setShowBlockConfirm(false)}
                disabled={isBlocking}
                className="px-4 py-2 rounded sidebar-hover disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Cancel
              </button>
              <button
                onClick={handleConfirmBlock}
                disabled={isBlocking}
                className="px-4 py-2 rounded bg-green-600 text-white hover:bg-green-700 disabled:opacity-70 disabled:cursor-not-allowed flex items-center gap-2"
              >
                {isBlocking && <Loader2 className="h-4 w-4 animate-spin" />}
                Block
              </button>
            </div>
          </div>
        </div>
      )}

      {showUnblockConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
          <div className="w-[380px] rounded-lg p-5 sidebar-bg sidebar-text border sidebar-border">
            <h3 className="text-lg font-semibold mb-5">
              Unblock{" "}
              {Array.isArray(selectedUser) ? "this contact" : selectedUser}?
            </h3>
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setShowUnblockConfirm(false)}
                disabled={isUnblocking}
                className="px-4 py-2 rounded sidebar-hover disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Cancel
              </button>
              <button
                onClick={handleConfirmUnblock}
                disabled={isUnblocking}
                className="px-4 py-2 rounded bg-green-600 text-white hover:bg-green-700 disabled:opacity-70 disabled:cursor-not-allowed flex items-center gap-2"
              >
                {isUnblocking && <Loader2 className="h-4 w-4 animate-spin" />}
                Unblock
              </button>
            </div>
          </div>
        </div>
      )}

      {showDeleteConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
          <div className="w-[440px] rounded-lg p-5 sidebar-bg sidebar-text border sidebar-border">
            <h3 className="text-lg font-semibold mb-2">
              Delete chat with{" "}
              {Array.isArray(selectedUser) ? selectedUser.label : selectedUser}?
            </h3>
            <p className="text-sm sidebar-secondary-text mb-5">
              This will permanently delete this chat and all its messages. This
              action cannot be undone.
            </p>
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setShowDeleteConfirm(false)}
                className="px-4 py-2 rounded sidebar-hover"
              >
                Cancel
              </button>
              <button
                onClick={handleConfirmDelete}
                className="px-4 py-2 rounded bg-red-600 text-white hover:bg-red-700"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}

      <MediaLinksDocsModal
        open={showMediaLinksDocsModal}
        onClose={() => setShowMediaLinksDocsModal(false)}
        darkMode={darkMode}
      />

      <EditGroupNameModal
        open={showEditGroupNameModal}
        onClose={() => setShowEditGroupNameModal(false)}
        currentGroupName={Array.isArray(selectedUser) ? selectedUser.label : ""}
        chatHeadId={chatHeadId}
        position={editGroupNamePosition}
      />

      {isGroupChat && (
        <ChooseGroupPictureModal
          open={showChooseGroupPictureModal}
          onClose={() => setShowChooseGroupPictureModal(false)}
          currentGroupPhoto={groupPhotoUrl}
          groupName={Array.isArray(selectedUser) ? selectedUser.label : ""}
          chatHeadId={chatHeadId}
          onSave={async (chatHeadId, file) => {
            try {

              window.dispatchEvent(
                new CustomEvent("group-photo-updating", {
                  detail: { chatHeadId },
                }),
              );


              const uploadedFile = await fileService.uploadFile(file);


              const photoUrl = fileService.getFileUrl(uploadedFile);

              if (!photoUrl) {
                throw new Error("Failed to get file URL after upload");
              }


              const currentGroupName = Array.isArray(selectedUser)
                ? selectedUser.label
                : "";


              const user = JSON.parse(localStorage.getItem("user") || "{}");
              const currentUserId = user._id || user.id;

              if (!currentUserId) {
                toast.error("User not found. Please log in again.");

                window.dispatchEvent(
                  new CustomEvent("group-photo-updated", {
                    detail: { chatHeadId },
                  }),
                );
                throw new Error("User not found");
              }

              if (!socketService.socket || !socketService.socket.connected) {
                toast.error("Connection error. Please try again.");

                window.dispatchEvent(
                  new CustomEvent("group-photo-updated", {
                    detail: { chatHeadId },
                  }),
                );
                throw new Error("Connection error");
              }


              const successHandler = (data) => {
                if (data.status) {

                  try {
                    const savedChatList = localStorage.getItem("chatList");
                    if (savedChatList) {
                      const chatList = JSON.parse(savedChatList);
                      const updatedList = chatList.map((chat) => {
                        if (
                          chat &&
                          (chat._id === chatHeadId ||
                            chat.chatHeadId === chatHeadId)
                        ) {
                          return { ...chat, groupPhoto: photoUrl };
                        }
                        return chat;
                      });
                      localStorage.setItem(
                        "chatList",
                        JSON.stringify(updatedList),
                      );

                      window.dispatchEvent(new Event("chat-list-updated"));


                      window.dispatchEvent(
                        new CustomEvent("group-photo-updated", {
                          detail: { chatHeadId, photoUrl },
                        }),
                      );


                      window.dispatchEvent(
                        new CustomEvent("refresh-messages", {
                          detail: { chatHeadId },
                        }),
                      );
                    }
                  } catch (error) {

                  }

                  toast.success("Group picture updated successfully");
                }

                if (socketService.socket) {
                  socketService.socket.off(
                    "group_chat_updated",
                    successHandler,
                  );
                  socketService.socket.off("group_update_error", errorHandler);
                }
              };

              const errorHandler = (errorData) => {
                const errorMessage =
                  errorData?.message || "Failed to update group picture";
                toast.error(errorMessage);


                window.dispatchEvent(
                  new CustomEvent("group-photo-updated", {
                    detail: { chatHeadId },
                  }),
                );


                if (socketService.socket) {
                  socketService.socket.off(
                    "group_chat_updated",
                    successHandler,
                  );
                  socketService.socket.off("group_update_error", errorHandler);
                }
                throw new Error(errorMessage);
              };


              socketService.socket.once("group_chat_updated", successHandler);
              socketService.socket.once("group_update_error", errorHandler);


              socketService.socket.emit("update_group_chat", {
                chatHeadId,
                groupName: currentGroupName,
                groupPhoto: photoUrl,
                userId: currentUserId,
              });
            } catch (error) {

              window.dispatchEvent(
                new CustomEvent("group-photo-updated", {
                  detail: { chatHeadId },
                }),
              );
              const errorMessage =
                error?.response?.data?.message ||
                error?.message ||
                "Failed to update group picture";
              toast.error(errorMessage);
              throw error;
            }
          }}
          onRemove={async (chatHeadId) => {
            try {

              const currentGroupName = Array.isArray(selectedUser)
                ? selectedUser.label
                : "";


              const user = JSON.parse(localStorage.getItem("user") || "{}");
              const currentUserId = user._id || user.id;

              if (!currentUserId) {
                toast.error("User not found. Please log in again.");
                throw new Error("User not found");
              }


              if (!socketService.socket || !socketService.socket.connected) {
                toast.error("Connection error. Please try again.");
                throw new Error("Connection error");
              }


              const successHandler = (data) => {
                if (data.status) {

                  try {
                    const savedChatList = localStorage.getItem("chatList");
                    if (savedChatList) {
                      const chatList = JSON.parse(savedChatList);
                      const updatedList = chatList.map((chat) => {
                        if (
                          chat &&
                          (chat._id === chatHeadId ||
                            chat.chatHeadId === chatHeadId)
                        ) {
                          return { ...chat, groupPhoto: "" };
                        }
                        return chat;
                      });
                      localStorage.setItem(
                        "chatList",
                        JSON.stringify(updatedList),
                      );


                      window.dispatchEvent(new Event("chat-list-updated"));


                      window.dispatchEvent(
                        new CustomEvent("refresh-messages", {
                          detail: { chatHeadId },
                        }),
                      );
                    }
                  } catch (error) {
                    succeeded
                  }


                }


                if (socketService.socket) {
                  socketService.socket.off(
                    "group_chat_updated",
                    successHandler,
                  );
                  socketService.socket.off("group_update_error", errorHandler);
                }
              };

              const errorHandler = (errorData) => {
                const errorMessage =
                  errorData?.message || "Failed to remove group picture";
                toast.error(errorMessage);
                if (socketService.socket) {
                  socketService.socket.off(
                    "group_chat_updated",
                    successHandler,
                  );
                  socketService.socket.off("group_update_error", errorHandler);
                }
                throw new Error(errorMessage);
              };


              socketService.socket.once("group_chat_updated", successHandler);
              socketService.socket.once("group_update_error", errorHandler);

              socketService.socket.emit("update_group_chat", {
                chatHeadId,
                groupName: currentGroupName,
                groupPhoto: "",
                userId: currentUserId,
              });
            } catch (error) {
              const errorMessage =
                error?.response?.data?.message ||
                error?.message ||
                "Failed to remove group picture";
              toast.error(errorMessage);
              throw error;
            }
          }}
        />
      )}

      {showLeaveConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
          <div className="w-[440px] rounded-lg p-5 sidebar-bg sidebar-text border sidebar-border">
            <h3 className="text-lg mb-2">
              Leave{" "}
              <span className="font-bold">
                {Array.isArray(selectedUser)
                  ? selectedUser.label
                  : "this group"}
              </span>{" "}
              group?
            </h3>
            <p className="text-sm sidebar-secondary-text mb-5">
              You will no longer receive messages from this group. This action
              cannot be undone.
            </p>
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setShowLeaveConfirm(false)}
                disabled={isLeaving}
                className="px-4 py-2 rounded sidebar-hover disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Cancel
              </button>
              <button
                onClick={handleConfirmLeave}
                disabled={isLeaving}
                className="px-4 py-2 rounded bg-red-600 text-white hover:bg-red-700 disabled:opacity-70 disabled:cursor-not-allowed flex items-center gap-2"
              >
                {isLeaving && <Loader2 className="h-4 w-4 animate-spin" />}
                Leave
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
