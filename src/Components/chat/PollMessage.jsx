import React, { useState, useEffect } from "react";
import { Check, CheckCircle2, Users } from "lucide-react";
import { cn } from "../../lib/utils";
import ViewPollVotesModal from "./ViewPollVotesModal";
import socketService from "../../services/socketService";
import messageService from "../../services/messageService";
import { useChat } from "../../store/hooks/useChat";

export default function PollMessage({
  message,
  isSelf,
  darkMode,
  onViewVotes,
}) {
  const { loadMessages: loadMessagesForChat } = useChat();

  const [showVotesModal, setShowVotesModal] = useState(false);
  
  // Parse poll data from message
  // Priority: message.pollId (from API) > message.pollData (from socket) > parse message.message (legacy)
  let pollData = {};
  let pollIdObj = null;
  
  try {
    // First, try to get poll data from message.pollId (from API response)
    if (message.pollId && typeof message.pollId === 'object') {
      pollIdObj = message.pollId;
      pollData = {
        title: pollIdObj.question || "",
        description: pollIdObj.description || "",
        type: pollIdObj.allowMultiple ? "multiple" : "single",
        options: (pollIdObj.options || []).map(opt => opt.text || opt),
        pollId: pollIdObj._id || pollIdObj.id,
      };
    } 
    // Second, try message.pollData (from socket event)
    else if (message.pollData) {
      pollData = message.pollData;
    } 
    // Third, try to parse message.message as JSON (legacy format)
    else if (message.message) {
      if (typeof message.message === 'string') {
        try {
          pollData = JSON.parse(message.message);
        } catch (e) {
          // If parsing fails, message.message is just the question string, not poll data
          console.warn("message.message is not JSON, trying to find pollId in message");
        }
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
    type = "single", // "single" or "multiple"
    options = [],
    pollId,
  } = pollData;

  // Get pollId from message.pollId (object or string), pollData, or message.pollId (string)
  const messagePollId = 
    (message.pollId && typeof message.pollId === 'object' ? (message.pollId._id || message.pollId.id) : null) ||
    (typeof message.pollId === 'string' ? message.pollId : null) ||
    pollId;

  // If no valid poll data, show fallback
  if (!title || !options || options.length === 0) {
    return (
      <div
        className={cn(
          "rounded-xl p-4 min-w-[320px] max-w-[500px] w-full",
          isSelf
            ? "bg-gradient-to-br from-blue-500 to-blue-600 text-white shadow-lg"
            : "sidebar-input sidebar-border border sidebar-text"
        )}
      >
        <div className="text-sm opacity-75">Invalid poll data</div>
      </div>
    );
  }

  // User's selected options (local state for UI interaction)
  const [selectedOptions, setSelectedOptions] = useState(() => {
    try {
      const rawUser = localStorage.getItem("user");
      const user = rawUser ? JSON.parse(rawUser) : {};
      const userId = user?._id || user?.id;
      if (!userId || !messagePollId) return [];

      const storageKey = `pollSelections_${userId}_${messagePollId}`;
      const saved = JSON.parse(localStorage.getItem(storageKey) || "[]");
      return Array.isArray(saved) ? saved : [];
    } catch {
      return [];
    }
  });
  
  // Votes from backend - get from message.pollOptions or message.pollId.options or initialize
  const [pollOptions, setPollOptions] = useState(() => {
    // If message has pollOptions from backend (from socket updates), use them
    if (message.pollOptions && Array.isArray(message.pollOptions)) {
      return message.pollOptions.map(opt => ({
        optionId: opt.optionId || opt._id || opt.id,
        text: opt.text,
        voteCount: opt.voteCount || 0,
      }));
    }
    // If message has pollId object with options (from API), use them
    if (pollIdObj && pollIdObj.options && Array.isArray(pollIdObj.options)) {
      return pollIdObj.options.map(opt => ({
        optionId: opt.optionId || opt._id || opt.id,
        text: opt.text,
        voteCount: Math.max(0, opt.voteCount || 0), // Ensure non-negative
      }));
    }
    // Otherwise initialize with zero votes - this should rarely happen
    return options.map((opt, index) => ({
      optionId: null, // Will be set when we get real data
      text: opt,
      voteCount: 0,
    }));
  });
  
  // Update pollOptions when message.pollOptions or message.pollId changes
  useEffect(() => {
    if (message.pollOptions && Array.isArray(message.pollOptions)) {
      const updated = message.pollOptions.map(opt => ({
        optionId: opt.optionId || opt._id || opt.id,
        text: opt.text,
        voteCount: Math.max(0, opt.voteCount || 0), // Ensure non-negative
      }));
      setPollOptions(updated);
    } else if (pollIdObj && pollIdObj.options && Array.isArray(pollIdObj.options)) {
      const updated = pollIdObj.options.map(opt => ({
        optionId: opt.optionId || opt._id || opt.id,
        text: opt.text,
        voteCount: Math.max(0, opt.voteCount || 0), // Ensure non-negative
      }));
      setPollOptions(updated);
    }
  }, [message.pollOptions, pollIdObj]);

  // Calculate total votes from backend data - ensure we only sum non-negative values
  const totalVotes = pollOptions.reduce((sum, opt) => {
    const count = Math.max(0, opt.voteCount || 0); // Ensure non-negative
    return sum + count;
  }, 0);
  
  // For UI display: show votes only if user has selected an option or there are actual votes
  const shouldShowVotes = selectedOptions.length > 0 || totalVotes > 0;

  // Listen for poll_updated events
  useEffect(() => {
    if (!messagePollId || !socketService.socket) return;

    const handlePollUpdated = (data) => {
      console.log("📊 poll_updated event received:", data);
      // Check if this update is for our poll
      const dataPollId = data.pollId?._id || data.pollId?.id || data.pollId;
      const currentPollId = 
        (message.pollId && typeof message.pollId === 'object' ? (message.pollId._id || message.pollId.id) : null) ||
        (typeof message.pollId === 'string' ? message.pollId : null) ||
        messagePollId;
      
      if (String(dataPollId) === String(currentPollId) && data.options) {
        // Update poll options with new vote counts
        // Backend sends options with optionId and voteCount
        console.log("📊 Updating poll options:", data.options);
        // Use the options directly from backend - they have the correct structure
        // Ensure voteCount is never negative (safeguard against backend issues)
        const updatedOptions = data.options.map((updatedOpt) => ({
          optionId: updatedOpt.optionId || updatedOpt._id || updatedOpt.id,
          text: updatedOpt.text,
          voteCount: Math.max(0, updatedOpt.voteCount || 0), // Ensure non-negative
        }));
        setPollOptions(updatedOptions);
      }
    };

    socketService.socket.on("poll_updated", handlePollUpdated);

    return () => {
      if (socketService.socket) {
        socketService.socket.off("poll_updated", handlePollUpdated);
      }
    };
  }, [messagePollId]);

  const handleOptionClick = async (optionIndex) => {
    if (!messagePollId) {
      console.error("No pollId found");
      return;
    }

    const user = JSON.parse(localStorage.getItem("user") || "{}");
    const userId = user?._id || user?.id;

    if (!userId) {
      console.error("User not found");
      return;
    }

    // Get optionId from pollOptions - find by index or by text match
    let option = pollOptions.find(
      (opt, idx) => idx === optionIndex || opt.text === options[optionIndex]
    ) || pollOptions[optionIndex];
    
    // If option doesn't have optionId, try to get it from pollIdObj
    if (!option || !option.optionId) {
      if (pollIdObj && pollIdObj.options && pollIdObj.options[optionIndex]) {
        const backendOption = pollIdObj.options[optionIndex];
        option = {
          optionId: backendOption.optionId || backendOption._id || backendOption.id,
          text: backendOption.text || options[optionIndex],
          voteCount: backendOption.voteCount || 0,
        };
        // Update pollOptions with the correct optionId
        const updatedOptions = [...pollOptions];
        updatedOptions[optionIndex] = option;
        setPollOptions(updatedOptions);
      } else {
        console.error("Invalid option at index:", optionIndex, "No optionId found");
        return;
      }
    }
    
    // Get optionId - should be MongoDB ObjectId from backend
    const optionId = option.optionId || option._id || option.id;
    if (!optionId) {
      console.error("No optionId found for option:", option);
      return;
    }

    let newSelectedOptions;
    if (type === "single") {
      newSelectedOptions = [optionIndex];
    } else {
      // Multiple choice
      if (selectedOptions.includes(optionIndex)) {
        newSelectedOptions = selectedOptions.filter((i) => i !== optionIndex);
      } else {
        newSelectedOptions = [...selectedOptions, optionIndex];
      }
    }

    // Update local state immediately for better UX
    setSelectedOptions(newSelectedOptions);

    // Get optionIds to send to backend - ensure we use actual optionIds
    const optionIds = newSelectedOptions.map(idx => {
      let opt = pollOptions[idx];
      // If option doesn't have optionId, try to get from pollIdObj
      if (!opt || !opt.optionId) {
        if (pollIdObj && pollIdObj.options && pollIdObj.options[idx]) {
          const backendOption = pollIdObj.options[idx];
          opt = {
            optionId: backendOption.optionId || backendOption._id || backendOption.id,
            text: backendOption.text,
            voteCount: Math.max(0, backendOption.voteCount || 0), // Ensure non-negative
          };
        }
      }
      return opt?.optionId || opt?._id || opt?.id;
    }).filter(Boolean);
    
    if (optionIds.length === 0) {
      console.error("No valid optionIds found for voting");
      setSelectedOptions(selectedOptions); // Revert selection
      return;
    }

    // Send vote to backend
    try {
      await socketService.votePoll({
        pollId: messagePollId,
        optionIds,
        userId,
      });

      // Persist the user's selection locally so it stays selected after refresh / logout
      try {
        const storageKey = `pollSelections_${userId}_${messagePollId}`;
        localStorage.setItem(storageKey, JSON.stringify(newSelectedOptions));
      } catch (e) {
        console.error("Failed to persist poll selection:", e);
      }

      // Refresh message list API for updated data (visible in network tab)
      try {
        if (message.chatHeadId) {
          await loadMessagesForChat(message.chatHeadId);
        }
      } catch (e) {
        console.error("Failed to refresh messages after poll vote:", e);
      }

      // Refresh chat head list API (visible in network tab)
      try {
        await messageService.getChatHeadListing({
          forceRefresh: Date.now(),
        });
      } catch (e) {
        console.error("Failed to refresh chat head listing after poll vote:", e);
      }
    } catch (error) {
      console.error("Error voting on poll:", error);
      // Revert selection on error
      setSelectedOptions(selectedOptions);
    }
  };

  const isOptionSelected = (index) => selectedOptions.includes(index);

  return (
    <div
      className={cn(
        "rounded-xl p-4 min-w-[320px] max-w-[500px] w-full",
        isSelf
          ? "bg-gradient-to-br from-blue-500 to-blue-600 text-white shadow-lg"
          : "sidebar-input sidebar-border border sidebar-text"
      )}
    >
      {/* Poll Title */}
      <div className="font-semibold text-base mb-1 break-words">
        {title}
      </div>

      {/* Description */}
      {description && (
        <div
          className={cn(
            "text-sm mb-3 break-words",
            isSelf
              ? "text-white/90"
              : "sidebar-secondary-text"
          )}
        >
          {description}
        </div>
      )}

      {/* Poll Type Indicator */}
      <div
        className={cn(
          "text-xs mb-3 font-medium",
          isSelf
            ? "text-white/80"
            : "sidebar-secondary-text"
        )}
      >
        {type === "single" ? "Select one" : "Select one or more"}
      </div>

      {/* Options */}
      <div className="space-y-2 mb-3">
        {options.map((option, index) => {
          // Find matching pollOption by index or by text
          let pollOption = pollOptions.find(
            (opt, idx) => idx === index || opt.text === option
          ) || pollOptions[index];
          
          // If pollOption doesn't exist or doesn't have optionId, try to get from pollIdObj
          if (!pollOption || !pollOption.optionId) {
            if (pollIdObj && pollIdObj.options && pollIdObj.options[index]) {
              const backendOption = pollIdObj.options[index];
              pollOption = {
                optionId: backendOption.optionId || backendOption._id || backendOption.id,
                text: backendOption.text || option,
                voteCount: Math.max(0, backendOption.voteCount || 0), // Ensure non-negative
              };
            } else {
              pollOption = { text: option, voteCount: 0, optionId: null };
            }
          }
          
          // Ensure voteCount is never negative (safeguard against backend issues)
          const voteCount = Math.max(0, pollOption.voteCount || 0);
          const percentage = totalVotes > 0 ? (voteCount / totalVotes) * 100 : 0;
          const isSelected = isOptionSelected(index);

          return (
            <div
              key={index}
              onClick={() => handleOptionClick(index)}
              className={cn(
                "relative rounded-lg p-2.5 cursor-pointer transition-all",
                isSelected
                  ? isSelf
                    ? "bg-white/20 ring-2 ring-white/40"
                    : "bg-primary/10 ring-2 ring-primary/30"
                  : isSelf
                  ? "bg-white/10 hover:bg-white/20"
                  : "bg-gray-100/60 dark:bg-gray-800/40 hover:bg-gray-200/70 dark:hover:bg-gray-700/50"
              )}
            >
              <div className="flex items-center gap-2.5">
                {/* Checkbox/Radio Icon */}
                <div className="flex-shrink-0">
                  {isSelected ? (
                    <div
                      className={cn(
                        "h-5 w-5 rounded-full border-2 flex items-center justify-center",
                        isSelf
                          ? "border-white/60 bg-white/20"
                          : "border-primary bg-primary/10"
                      )}
                    >
                      <Check
                        className={cn(
                          "h-3.5 w-3.5",
                          isSelf ? "text-white" : "text-primary"
                        )}
                      />
                    </div>
                  ) : (
                    <div
                      className={cn(
                        "h-5 w-5 rounded-full border-2 flex items-center justify-center",
                        isSelf
                          ? "border-white/40 bg-transparent"
                          : "border-gray-400 dark:border-gray-500 bg-transparent"
                      )}
                    />
                  )}
                </div>

                {/* Option Text */}
                <div className="flex-1 min-w-0">
                  <div
                    className={cn(
                      "text-sm font-medium break-words",
                      isSelf ? "text-white" : "sidebar-text"
                    )}
                  >
                    {option}
                  </div>
                </div>

                {/* Vote Count - Show actual vote count from backend */}
                {(voteCount > 0 || (isSelected && shouldShowVotes)) ? (
                  <div
                    className={cn(
                      "text-xs font-medium flex items-center gap-1.5",
                      isSelf
                        ? "text-white/90"
                        : "sidebar-secondary-text"
                    )}
                  >
                    <span>{voteCount}</span>
                  </div>
                ) : null}
              </div>

              {/* Progress Bar - Show fill based on actual vote percentage */}
              <div className="mt-2 h-1.5 rounded-full overflow-hidden bg-black/10 dark:bg-white/10">
                {(shouldShowVotes && voteCount > 0) || isSelected ? (
                  <div
                    className={cn(
                      "h-full rounded-full transition-all duration-500",
                      isSelf
                        ? "bg-white/40"
                        : "bg-primary"
                    )}
                    style={{
                      width: `${isSelected && voteCount === 0 ? 100 : Math.max(percentage, 5)}%`,
                    }}
                  />
                ) : null}
              </div>
            </div>
          );
        })}
      </div>

      {/* View Votes Button - Disabled if no votes (from backend) and no user selections */}
      <button
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          // Always open the modal when button is clicked
          setShowVotesModal(true);
          // Also call the callback if provided (for additional functionality)
          if (onViewVotes) {
            onViewVotes(message);
          }
        }}
        disabled={totalVotes === 0 && !shouldShowVotes}
        className={cn(
          "w-full py-2 px-3 rounded-lg text-sm font-medium transition-colors",
          (totalVotes === 0 && !shouldShowVotes)
            ? isSelf
              ? "bg-white/10 text-white/50 cursor-not-allowed"
              : "bg-muted/50 text-muted-foreground/50 cursor-not-allowed"
            : isSelf
            ? "bg-white/20 hover:bg-white/30 text-white"
            : "bg-muted hover:bg-accent sidebar-text"
        )}
      >
        View votes
      </button>

      {/* View Votes Modal */}
      <ViewPollVotesModal
        open={showVotesModal}
        onClose={() => setShowVotesModal(false)}
        message={message}
        darkMode={darkMode}
        chatHeadId={message.chatHeadId}
      />
    </div>
  );
}
