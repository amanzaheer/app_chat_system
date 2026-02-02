import React, { useState, useEffect } from "react";
import {
  Video,
  Link2,
  MessageSquare,
  Phone,
  X,
  PhoneMissed,
  ArrowDownLeft,
  ArrowUpRight,
} from "lucide-react";
import { teamMembersData } from "../../assets/data";
import callService from "../../services/callService";
import { CallModal } from "../../Components/call";
import { VideoCallModal } from "../../Components/call";
import { useNavigate } from "react-router-dom";
import { Skeleton } from "../../Components/ui/skeleton";
import socketService from "../../services/socketService";
import { toast } from "react-toastify";

const getFullName = (username) =>
  teamMembersData.find((name) =>
    name.toLowerCase().includes(username.toLowerCase())
  ) || username;

const getCallTypeInfo = (type) => {
  if (type === "missed")
    return {
      icon: <PhoneMissed className="h-5 w-5 text-red-500" />,
      label: "Missed",
      color: "text-red-500",
      status: "Unanswered",
    };
  if (type === "incoming")
    return {
      icon: <ArrowDownLeft className="h-5 w-5 text-green-500" />,
      label: "Incoming",
      color: "text-green-500",
      status: "Answered",
    };
  return {
    icon: <ArrowUpRight className="h-5 w-5 text-blue-500" />,
    label: "Outgoing",
    color: "text-blue-500",
    status: "Answered",
  };
};

export default function Calls() {
  const [callsList, setCallsList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Map backend call to UI row
  const mapCallToRow = (call, currentUserId) => {
    const isGroup = call?.isGroupCall || call?.chatHeadId?.isGroupChat;
    const initiatorId = call?.initiatedBy?._id || call?.initiatedBy?.id;
    const youInitiated = initiatorId === currentUserId;

    // Find the "other" participant for 1:1; for group, use group name
    let otherUser = null;
    let otherUserId = null;
    let otherEmail = "User";
    let otherFirstName = "";
    let otherLastName = "";

    try {
      const others = (call?.participants || [])
        .map((p) => p?.userId)
        .filter(Boolean)
        .filter((u) => (u?._id || u?.id) !== currentUserId);

      if (others.length > 0) {
        otherUser = others[0];
        otherUserId = otherUser?._id || otherUser?.id || null;

        // Extract userInfo with firstName and lastName
        const userInfo = otherUser?.userInfo || {};
        otherFirstName = userInfo?.firstName || otherUser?.firstName || "";
        otherLastName = userInfo?.lastName || otherUser?.lastName || "";
        otherEmail = otherUser?.email || "User";
      }
    } catch {}

    // Use firstName and lastName if available, otherwise fallback to email
    const displayName = isGroup
      ? call?.chatHeadId?.groupName ||
        call?.chatHeadId?.chatName ||
        "Group Chat"
      : otherFirstName && otherLastName
      ? `${otherFirstName} ${otherLastName}`.trim()
      : otherFirstName ||
        otherLastName ||
        otherEmail?.split("@")[0] ||
        otherEmail;

    const initials = (displayName?.[0] || "U").toUpperCase();

    // Determine direction/status mapping to one of: missed | incoming | outgoing
    const you = (call?.participants || []).find(
      (p) => (p?.userId?._id || p?.userId?.id) === currentUserId
    );
    const youJoined = !!you?.joinedAt;
    let type;
    if (call?.callStatus === "ringing") {
      type = youInitiated ? "outgoing" : "incoming";
    } else {
      if (youInitiated) type = "outgoing";
      else type = youJoined ? "incoming" : "missed";
    }

    // Friendly time label
    const started = call?.startedAt ? new Date(call.startedAt) : null;
    let time = "";
    if (started) {
      const now = new Date();
      const sameDay =
        started.getFullYear() === now.getFullYear() &&
        started.getMonth() === now.getMonth() &&
        started.getDate() === now.getDate();
      const yesterday = new Date(now);
      yesterday.setDate(now.getDate() - 1);
      const isYesterday =
        started.getFullYear() === yesterday.getFullYear() &&
        started.getMonth() === yesterday.getMonth() &&
        started.getDate() === yesterday.getDate();
      if (sameDay) {
        time = started.toLocaleTimeString([], {
          hour: "2-digit",
          minute: "2-digit",
        });
      } else if (isYesterday) {
        time = "Yesterday";
      } else {
        const diffDays = Math.floor((now - started) / (1000 * 60 * 60 * 24));
        time = `${diffDays} days ago`;
      }
    }

    return {
      id: call?._id || call?.chatHeadId?._id,
      fullName: displayName,
      initials,
      type,
      time,
      // Store user ID and user info for proper navigation
      userId: otherUserId,
      firstName: otherFirstName,
      lastName: otherLastName,
      email: otherEmail,
      // Keep username for backward compatibility (but use email prefix as fallback)
      username:
        otherFirstName || otherLastName || (otherEmail || "user").split("@")[0],
      // Store chatHeadId if available
      chatHeadId: call?.chatHeadId?._id || call?.chatHeadId || null,
    };
  };

  useEffect(() => {
    const fetchCalls = async () => {
      setLoading(true);
      setError(null);
      try {
        const currentUserRaw = localStorage.getItem("user");
        const currentUser = currentUserRaw ? JSON.parse(currentUserRaw) : {};
        const currentUserId = currentUser?._id || currentUser?.id;

        const res = await callService.getAllCalls();
        const calls = res?.data?.calls || res?.calls || [];
        const mapped = calls.map((c) => mapCallToRow(c, currentUserId));
        setCallsList(mapped);
      } catch (e) {
        setError(e);
        setCallsList([]); // Clear list on error
      } finally {
        setLoading(false);
      }
    };
    fetchCalls();
  }, []);

  const [selectedCallId, setSelectedCallId] = useState(null);
  const selectedCall = callsList.find((c) => c.id === selectedCallId);

  const [showCallModal, setShowCallModal] = useState(false);
  const [showVideoCallModal, setShowVideoCallModal] = useState(false);
  // State to store chatHeadId for modals (in case we need to create/access chat)
  const [modalChatHeadId, setModalChatHeadId] = useState(null);

  const navigate = useNavigate();

  // Get current user from localStorage
  const currentUser = React.useMemo(() => {
    try {
      const userRaw = localStorage.getItem("user");
      if (userRaw) {
        const user = JSON.parse(userRaw);
        return {
          fullName:
            user?.firstName && user?.lastName
              ? `${user.firstName} ${user.lastName}`.trim()
              : user?.firstName || user?.username || user?.email || "You",
          initials: (
            user?.firstName?.[0] ||
            user?.username?.[0] ||
            user?.email?.[0] ||
            "Y"
          ).toUpperCase(),
          _id: user?._id || user?.id,
        };
      }
      return {
        fullName: "You",
        initials: "Y",
        _id: null,
      };
    } catch {
      return {
        fullName: "You",
        initials: "Y",
        _id: null,
      };
    }
  }, []);

  return (
    <div className="flex h-screen w-full">
      {/* Sidebar */}
      <div className="flex flex-col h-screen overflow-y-auto py-8 w-80 border-r shadow-lg sidebar-bg sidebar-border">
        {/* Header */}
        <div className="px-6 pb-6 flex items-center gap-2 border-b sidebar-border">
          <Phone className="h-6 w-6 text-blue-500" />
          <h2 className="text-xl font-bold sidebar-text">Calls</h2>
        </div>
        {/* Search */}
        <div className="px-6 py-4">
          <div className="relative">
            <input
              type="text"
              placeholder="Search calls"
              className="w-full pl-10 pr-4 py-2 text-sm rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 sidebar-input"
            />
            <svg
              className="absolute left-3 top-3 h-4 w-4 sidebar-secondary-text"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              viewBox="0 0 24 24"
            >
              <circle cx="11" cy="11" r="8" />
              <line x1="21" y1="21" x2="16.65" y2="16.65" />
            </svg>
          </div>
        </div>
        {/* Calls List */}
        <div className="flex-1 overflow-y-auto">
          {loading ? (
            // Skeleton Loaders - Matching the exact UI layout
            Array.from({ length: 6 }).map((_, index) => (
              <div
                key={`skeleton-${index}`}
                className="flex items-center gap-4 py-4 px-6 w-full border-b sidebar-border"
              >
                {/* Avatar Skeleton - Circular, matching the gradient avatar */}
                <Skeleton className="w-12 h-12 rounded-full flex-shrink-0" />
                {/* Content Skeleton */}
                <div className="flex-1 min-w-0">
                  {/* Name Skeleton - Matching font-semibold text-base */}
                  <Skeleton className="h-5 w-32 mb-1 rounded" />
                  {/* Call Type Skeleton - Matching icon + text layout */}
                  <div className="flex items-center gap-2 mt-0.5">
                    <Skeleton className="h-5 w-5 rounded" />
                    <Skeleton className="h-4 w-16 rounded" />
                  </div>
                </div>
                {/* Time Skeleton - Matching text-xs on the right */}
                <Skeleton className="h-4 w-16 rounded flex-shrink-0 ml-2" />
              </div>
            ))
          ) : error ? (
            // Error State
            <div className="flex flex-col items-center justify-center h-full px-6 py-8">
              <div className="text-center">
                <PhoneMissed className="h-12 w-12 text-red-500 mx-auto mb-4" />
                <p className="text-lg font-semibold sidebar-text mb-2">
                  Failed to load calls
                </p>
                <p className="text-sm sidebar-secondary-text">
                  {error.message || "Please try again later"}
                </p>
              </div>
            </div>
          ) : callsList.length === 0 ? (
            // Empty State
            <div className="flex flex-col items-center justify-center h-full px-6 py-8">
              <div className="text-center">
                <Phone className="h-12 w-12 text-blue-500 mx-auto mb-4 opacity-50" />
                <p className="text-lg font-semibold sidebar-text mb-2">
                  No calls yet
                </p>
                <p className="text-sm sidebar-secondary-text">
                  Your call history will appear here
                </p>
              </div>
            </div>
          ) : (
            // Actual Calls List
            callsList.map((call) => {
              const { icon, color, label } = getCallTypeInfo(call.type);
              return (
                <button
                  key={call.id}
                  onClick={() => setSelectedCallId(call.id)}
                  className={`group flex items-center gap-4 py-4 px-6 w-full text-left relative sidebar-hover sidebar-text border-b sidebar-border ${
                    selectedCallId === call.id
                      ? "bg-blue-100 dark:bg-blue-900/30"
                      : ""
                  }`}
                >
                  <div className="w-12 h-12 rounded-full bg-gradient-to-br from-blue-400 to-blue-600 flex items-center justify-center text-lg font-bold text-white shadow">
                    {call.initials}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="font-semibold text-base truncate sidebar-text">
                      {call.fullName}
                    </div>
                    <div className="flex items-center gap-2 mt-0.5">
                      {icon}
                      <span className={`text-xs font-medium ${color}`}>
                        {label}
                      </span>
                    </div>
                  </div>
                  <span className="ml-2 text-xs sidebar-secondary-text whitespace-nowrap">
                    {call.time}
                  </span>
                </button>
              );
            })
          )}
        </div>
      </div>
      {/* Main content */}
      <div className="flex-1 flex flex-col sidebar-bg">
        {selectedCall ? (
          <div className="w-full max-w-3xl mx-auto mt-0">
            {/* Top bar */}
            <div className="flex items-center justify-between px-8 pt-8 pb-4">
              <h2 className="text-2xl font-bold sidebar-text">Call info</h2>
              <button
                className="p-2 rounded-full sidebar-hover"
                onClick={() => setSelectedCallId(null)}
                title="Close"
              >
                <X className="h-6 w-6 sidebar-secondary-text" />
              </button>
            </div>
            {/* Card */}
            <div className="bg-sidebar-input rounded-xl shadow-lg mx-6 mb-8">
              <div className="flex items-center gap-4 px-8 py-6 border-b sidebar-border">
                <div className="w-14 h-14 rounded-full bg-gradient-to-br from-blue-400 to-blue-600 flex items-center justify-center text-xl font-bold text-white shadow">
                  {selectedCall.initials}
                </div>
                <div className="flex-1">
                  <div className="text-lg font-bold sidebar-text">
                    {selectedCall.fullName}
                  </div>
                </div>
                <div className="flex items-center gap-4">
                  <button
                    className="p-2 rounded-full sidebar-hover"
                    title="Message"
                    onClick={async () => {
                      try {
                        // Get the user ID from the selected call
                        const otherUserId = selectedCall.userId;

                        if (!otherUserId) {
                          toast.error(
                            "Unable to identify user. Please try again."
                          );
                          return;
                        }

                        // Use accessChat to get or create chatHeadId
                        const chatHeadId = await socketService.accessChat(
                          otherUserId
                        );

                        if (!chatHeadId) {
                          toast.error(
                            "Failed to access chat. Please try again."
                          );
                          return;
                        }

                        // Prepare user name for navigation state
                        // First try firstName + lastName from call data
                        let userName = "";
                        if (selectedCall.firstName && selectedCall.lastName) {
                          userName =
                            `${selectedCall.firstName} ${selectedCall.lastName}`.trim();
                        } else if (selectedCall.firstName) {
                          userName = selectedCall.firstName;
                        } else if (selectedCall.lastName) {
                          userName = selectedCall.lastName;
                        }

                        // If not available in call data, try to get from allUsers
                        if (!userName) {
                          try {
                            const allUsersRaw =
                              localStorage.getItem("allUsers");
                            if (allUsersRaw) {
                              const users = JSON.parse(allUsersRaw);
                              const user = users.find(
                                (u) =>
                                  u._id === otherUserId ||
                                  u.id === otherUserId ||
                                  u.userId === otherUserId
                              );
                              if (user) {
                                // Extract firstName and lastName from userInfo or direct fields
                                const userInfo = user.userInfo || {};
                                const firstName =
                                  userInfo.firstName || user.firstName || "";
                                const lastName =
                                  userInfo.lastName || user.lastName || "";
                                if (firstName && lastName) {
                                  userName = `${firstName} ${lastName}`.trim();
                                } else if (firstName) {
                                  userName = firstName;
                                } else if (lastName) {
                                  userName = lastName;
                                }
                              }
                            }
                          } catch (error) {
                            // Failed to lookup user from allUsers
                          }
                        }

                        // Final fallback to email prefix (but avoid showing full email)
                        if (!userName) {
                          userName =
                            selectedCall.email?.split("@")[0] || "User";
                        }

                        // Navigate to chat with proper chatHeadId and user info
                        navigate(`/chatwindow/${chatHeadId}`, {
                          state: {
                            requestName: userName,
                            toUserId: otherUserId,
                            isRequest: false,
                          },
                          replace: false, // Use push instead of replace to maintain history
                        });
                      } catch (error) {
                        toast.error("Failed to open chat. Please try again.");
                      }
                    }}
                  >
                    <MessageSquare className="h-5 w-5 sidebar-secondary-text" />
                  </button>
                  <button
                    className="p-2 rounded-full sidebar-hover"
                    title="Video call"
                    onClick={async () => {
                      try {
                        // Get chatHeadId from call data, or access/create chat if not available
                        let chatHeadId = selectedCall.chatHeadId;

                        if (!chatHeadId && selectedCall.userId) {
                          // If chatHeadId is not available, access/create the chat first
                          chatHeadId = await socketService.accessChat(
                            selectedCall.userId
                          );
                        }

                        if (!chatHeadId) {
                          toast.error(
                            "Failed to access chat. Please try again."
                          );
                          return;
                        }

                        // Store chatHeadId for the video call modal
                        setModalChatHeadId(chatHeadId);
                        setShowVideoCallModal(true);
                      } catch (error) {
                        toast.error(
                          "Failed to start video call. Please try again."
                        );
                      }
                    }}
                  >
                    <Video className="h-5 w-5 sidebar-secondary-text" />
                  </button>
                  <button
                    className="p-2 rounded-full sidebar-hover"
                    title="Voice call"
                    onClick={async () => {
                      try {
                        // Get chatHeadId from call data, or access/create chat if not available
                        let chatHeadId = selectedCall.chatHeadId;

                        if (!chatHeadId && selectedCall.userId) {
                          // If chatHeadId is not available, access/create the chat first
                          chatHeadId = await socketService.accessChat(
                            selectedCall.userId
                          );
                        }

                        if (!chatHeadId) {
                          toast.error(
                            "Failed to access chat. Please try again."
                          );
                          return;
                        }

                        // Store chatHeadId for the call modal
                        setModalChatHeadId(chatHeadId);
                        setShowCallModal(true);
                      } catch (error) {
                        toast.error(
                          "Failed to start voice call. Please try again."
                        );
                      }
                    }}
                  >
                    <Phone className="h-5 w-5 sidebar-secondary-text" />
                  </button>
                </div>
              </div>
              {/* Call details */}
              <div className="px-8 py-6">
                <div className="text-sm sidebar-secondary-text mb-2">Today</div>
                <div className="flex items-center justify-between bg-sidebar-bg rounded-lg p-4">
                  <div className="flex items-center gap-3">
                    {getCallTypeInfo(selectedCall.type).icon}
                    <span
                      className={`font-medium ${
                        getCallTypeInfo(selectedCall.type).color
                      }`}
                    >
                      {getCallTypeInfo(selectedCall.type).label} voice call at{" "}
                      {selectedCall.time}
                    </span>
                  </div>
                  <span className="text-xs sidebar-secondary-text font-semibold">
                    {getCallTypeInfo(selectedCall.type).status}
                  </span>
                </div>
              </div>
            </div>
            {/* Call Modal */}
            <CallModal
              open={showCallModal}
              onClose={() => {
                setShowCallModal(false);
                setModalChatHeadId(null);
              }}
              caller={currentUser}
              callee={selectedCall}
              chatHeadId={
                modalChatHeadId || selectedCall?.chatHeadId || selectedCall?.id
              }
              onSwitchToVideo={() => {
                setShowCallModal(false);
                setShowVideoCallModal(true);
              }}
            />
            <VideoCallModal
              open={showVideoCallModal}
              onClose={() => {
                setShowVideoCallModal(false);
                setModalChatHeadId(null);
              }}
              caller={currentUser}
              callee={selectedCall}
              chatHeadId={
                modalChatHeadId || selectedCall?.chatHeadId || selectedCall?.id
              }
            />
          </div>
        ) : (
          <div className="flex flex-col md:flex-row gap-8 items-center justify-center w-full h-full">
            <div className="flex flex-col items-center">
              <button
                onClick={() => toast.info("This functionality coming soon!")}
                className="rounded-xl bg-sidebar-input hover:bg-blue-100 dark:hover:bg-blue-900/30 p-6 mb-2 shadow-lg"
              >
                <Video className="h-10 w-10 text-green-500" />
              </button>
              <span className="mt-2 text-base font-semibold sidebar-text">
                Start call
              </span>
            </div>
            <div className="flex flex-col items-center">
              <button
                onClick={() => toast.info("This functionality coming soon!")}
                className="rounded-xl bg-sidebar-input hover:bg-blue-100 dark:hover:bg-blue-900/30 p-6 mb-2 shadow-lg"
              >
                <Link2 className="h-10 w-10 text-blue-500" />
              </button>
              <span className="mt-2 text-base font-semibold sidebar-text">
                New call link
              </span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
