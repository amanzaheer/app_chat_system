import React, { useState, useEffect } from "react";
import { X, MoreVertical, Star } from "lucide-react";
import {
  Drawer,
  DrawerContent,
  DrawerHeader,
  DrawerTitle,
  DrawerClose,
} from "../ui/drawer";
import { cn } from "../../lib/utils";
import ImageAvatar from "../ui/ImageAvatar";
import { Skeleton } from "../ui/skeleton";
import socketService from "../../services/socketService";
const formatVoteTimestamp = (timestamp) => {
  if (!timestamp) return "";
  try {
    const date = new Date(timestamp);
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const messageDate = new Date(
      date.getFullYear(),
      date.getMonth(),
      date.getDate()
    );
    const hours = date.getHours();
    const minutes = date.getMinutes();
    const timeStr = `${hours}:${minutes.toString().padStart(2, '0')}`;
    if (messageDate.getTime() === today.getTime()) {
      return `Today at ${timeStr}`;
    } else if (
      messageDate.getTime() === today.getTime() - 24 * 60 * 60 * 1000
    ) {
      return `Yesterday at ${timeStr}`;
    } else {
      const dateStr = date.toLocaleDateString([], {
        month: "short",
        day: "numeric",
      });
      return `${dateStr} at ${timeStr}`;
    }
  } catch (error) {
    return "";
  }
};
export default function ViewPollVotesModal({
  open,
  onClose,
  message,
  darkMode,
  chatHeadId,
}) {
  let pollData = {};
  try {
    if (message?.pollData) {
      pollData = message.pollData;
    } else if (message?.message) {
      if (typeof message.message === 'string') {
        pollData = JSON.parse(message.message);
      } else {
        pollData = message.message;
      }
    }
  } catch (e) {
    console.error("Error parsing poll data:", e);
    pollData = {};
  }
  const {
    title = "",
    description = "",
    type = "single",
    options = [],
    pollId,
  } = pollData;
  const messagePollId = 
    (message.pollId && typeof message.pollId === 'object' ? (message.pollId._id || message.pollId.id) : null) ||
    (typeof message.pollId === 'string' ? message.pollId : null) ||
    pollId;
  const [pollResults, setPollResults] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  useEffect(() => {
    if (open && messagePollId) {
      setLoading(true);
      setError(null);
      socketService
        .viewPollResults({ pollId: messagePollId })
        .then((data) => {
          setPollResults(data);
          setLoading(false);
        })
        .catch((err) => {
          console.error("Error fetching poll results:", err);
          setError(err.message);
          setLoading(false);
        });
    } else {
      setPollResults(null);
      setError(null);
    }
  }, [open, messagePollId]);
  const pollOptionsFromMessage = 
    message.pollOptions || 
    (message.pollId && typeof message.pollId === 'object' ? message.pollId.options : null) ||
    [];
  const resultsByOptionId = {};
  if (pollResults && pollResults.results) {
    pollResults.results.forEach((result) => {
      resultsByOptionId[result.optionId] = result;
    });
  }
  const optionsWithResults = options.map((option, index) => {
    const pollOption = pollOptionsFromMessage.find(
      (opt, idx) => idx === index || opt.text === option
    ) || pollOptionsFromMessage[index];
    const actualOptionId = pollOption?.optionId || pollOption?._id || pollOption?.id;
    const result = actualOptionId ? (
      resultsByOptionId[actualOptionId] ||
      resultsByOptionId[String(actualOptionId)] ||
      Object.values(resultsByOptionId).find(r => 
        String(r.optionId) === String(actualOptionId)
      )
    ) : null;
    return {
      option,
      optionIndex: index,
      result: result || { users: [], totalVotes: 0, optionId: actualOptionId || `opt_${index}` },
    };
  });
  const totalVotes = optionsWithResults.reduce(
    (sum, item) => {
      const count = Math.max(0, item.result.totalVotes || 0);
      return sum + count;
    },
    0
  );
  const [totalMembers, setTotalMembers] = useState(() => {
    if (chatHeadId) {
      try {
        const chatList = JSON.parse(localStorage.getItem("chatList") || "[]");
        const chat = chatList.find(
          (c) => c._id === chatHeadId || c.chatHeadId === chatHeadId
        );
        if (chat) {
          if (chat.isGroup && chat.participants) {
            return chat.participants.length || 0;
          } else {
            return 2; 
          }
        }
      } catch (e) {
        console.error("Error getting total members:", e);
      }
    }
  });
  useEffect(() => {
    if (chatHeadId) {
      try {
        const chatList = JSON.parse(localStorage.getItem("chatList") || "[]");
        const chat = chatList.find(
          (c) => c._id === chatHeadId || c.chatHeadId === chatHeadId
        );
        if (chat) {
          if (chat.isGroup && chat.participants) {
            setTotalMembers(chat.participants.length || 0);
          } else {
            setTotalMembers(2); 
          }
        }
      } catch (e) {
        console.error("Error getting total members:", e);
        setTotalMembers(totalVotes || 0); 
      }
    } else {
      setTotalMembers(totalVotes || 0); 
    }
  }, [chatHeadId, totalVotes]);
  const membersVoted = totalVotes;
  const maxVotes = Math.max(
    ...optionsWithResults.map((item) => item.result.totalVotes || 0)
  );
  const leadingOptions = optionsWithResults
    .map((item, idx) => ({
      count: item.result.totalVotes || 0,
      index: idx,
    }))
    .filter((v) => v.count === maxVotes && v.count > 0)
    .map((v) => v.index);
  const getUserDisplayName = (voter) => {
    if (!voter) return "User";
    if (voter.userName) return voter.userName;
    if (voter.firstName && voter.lastName) {
      return `${voter.firstName} ${voter.lastName}`;
    }
    if (voter.firstName) return voter.firstName;
    if (voter.email) return voter.email.split("@")[0];
    return "User";
  };
  const getUserInitials = (voter) => {
    const name = getUserDisplayName(voter);
    return name[0]?.toUpperCase() || "U";
  };
  const getUserAvatar = (voter) => {
    if (voter.userInfo?.profileImage) return voter.userInfo.profileImage;
    if (voter.avatar) return voter.avatar;
    if (voter.userInfo?.avatar) return voter.userInfo.avatar;
    return null;
  };
  const getUserPhone = (voter) => {
    if (voter.userInfo?.phoneNumber) return voter.userInfo.phoneNumber;
    if (voter.phoneNumber) return voter.phoneNumber;
    return null;
  };
  if (!title || !options || options.length === 0) {
    return null;
  }
  return (
    <Drawer open={open} onOpenChange={(isOpen) => {
      if (!isOpen) {
        onClose();
      }
    }}>
      <DrawerContent
        side="right"
        open={open}
        onClose={onClose}
        noOverlay={true}
        className="w-full sm:w-[400px] max-w-[90vw]"
      >
        <DrawerHeader className="flex flex-row items-center justify-between px-6 py-4 border-b sidebar-border">
          <div className="flex items-center gap-3">
            <button
              onClick={onClose}
              className="p-1 rounded-full hover:bg-muted/50 transition-colors sidebar-secondary-text hover:sidebar-text"
            >
              <X className="h-5 w-5" />
            </button>
            <DrawerTitle className="text-lg font-semibold sidebar-text">
              Poll details
            </DrawerTitle>
          </div>
          <button
            className="p-1 rounded-full hover:bg-muted/50 transition-colors sidebar-secondary-text hover:sidebar-text"
          >
            <MoreVertical className="h-5 w-5" />
          </button>
        </DrawerHeader>
        <div className="flex-1 overflow-y-auto px-6 py-4">
          <div className="mb-3">
            <h2 className="text-xl font-semibold sidebar-text">
              {title}
            </h2>
          </div>
          <div className="mb-6">
            <p className="text-sm sidebar-secondary-text">
              {membersVoted} of {totalMembers} members voted
            </p>
          </div>
          {loading && (
            <div className="space-y-6">
              {[0, 1].map((idx) => (
                <div key={idx} className="space-y-3">
                  <div className="flex items-center justify-between">
                    <Skeleton className="h-4 w-24 rounded-md" />
                    <Skeleton className="h-6 w-16 rounded-full" />
                  </div>
                  <div className="space-y-2 pl-2">
                    {[0, 1].map((row) => (
                      <div
                        key={row}
                        className="flex items-center gap-3 py-2"
                      >
                        <Skeleton className="h-10 w-10 rounded-full" />
                        <div className="flex-1 min-w-0 flex items-center justify-between gap-2">
                          <div className="flex-1 min-w-0">
                            <Skeleton className="h-3.5 w-32 rounded-md" />
                          </div>
                          <Skeleton className="h-3 w-20 rounded-md" />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
          {error && !loading && (
            <div className="text-sm text-red-500 dark:text-red-400 py-4">
              {error}
            </div>
          )}
          {!loading && (
            <div className="space-y-6">
              {optionsWithResults.map((item, index) => {
                const { option, result } = item;
                const count = Math.max(0, result.totalVotes || 0);
                const voters = result.users || [];
                const isLeading = leadingOptions.includes(index) && count > 0;
              return (
                <div key={index} className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-base font-semibold sidebar-text">
                      {option}
                    </h3>
                    <div className={cn(
                      "flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium",
                      isLeading
                        ? "bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400"
                        : "bg-muted text-muted-foreground"
                    )}>
                      <span>{count} vote{count !== 1 ? 's' : ''}</span>
                      {isLeading && (
                        <Star className="h-3 w-3 fill-current" />
                      )}
                    </div>
                  </div>
                  {voters.length > 0 ? (
                    <div className="space-y-2 pl-2">
                      {voters.map((voter, voterIndex) => {
                        const user = voter.user || voter;
                        const userInfo = user.userInfo || voter.userInfo || {};
                        const displayName = getUserDisplayName({
                          userName: user.name,
                          firstName: userInfo.firstName,
                          lastName: userInfo.lastName,
                          email: user.email,
                        });
                        const avatar = getUserAvatar({
                          userInfo,
                          avatar: user.avatar,
                        });
                        const voteTimestamp = voter.timestamp || voter.votedAt || voter.createdAt || voter.voteTimestamp;
                        return (
                          <div
                            key={voterIndex}
                            className="flex items-center gap-3 py-2"
                          >
                            <div className="flex-shrink-0">
                              {avatar ? (
                                <ImageAvatar
                                  src={avatar}
                                  alt={displayName}
                                  size={40}
                                  fallbackInitial={getUserInitials({
                                    userName: user.name,
                                    firstName: userInfo.firstName,
                                    lastName: userInfo.lastName,
                                    email: user.email,
                                  })}
                                />
                              ) : (
                                <div className="w-10 h-10 rounded-full bg-gradient-to-br from-blue-500 to-blue-600 flex items-center justify-center text-white font-semibold text-sm">
                                  {getUserInitials({
                                    userName: user.name,
                                    firstName: userInfo.firstName,
                                    lastName: userInfo.lastName,
                                    email: user.email,
                                  })}
                                </div>
                              )}
                            </div>
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center justify-between gap-2">
                                <div className="flex-1 min-w-0">
                                  <p className="text-sm font-medium sidebar-text truncate">
                                    {displayName}
                                  </p>
                                </div>
                                {voteTimestamp && (
                                  <p className="text-xs sidebar-secondary-text whitespace-nowrap">
                                    {formatVoteTimestamp(voteTimestamp)}
                                  </p>
                                )}
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="pl-2">
                      <p className="text-sm sidebar-secondary-text italic">
                        No votes yet
                      </p>
                    </div>
                  )}
                </div>
              );
            })}
            </div>
          )}
        </div>
      </DrawerContent>
    </Drawer>
  );
}
