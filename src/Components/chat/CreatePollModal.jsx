import React, { useState } from "react";
import { X, Plus, Loader2 } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "../ui/dialog";
import { cn } from "../../lib/utils";
import socketService from "../../services/socketService";
import messageService from "../../services/messageService";
import { useChat } from "../../store/hooks/useChat";

export default function CreatePollModal({
  open,
  onClose,
  darkMode,
  chatHeadId,
}) {
  const { loadMessages: loadMessagesForChat } = useChat();

  const [pollTitle, setPollTitle] = useState("");
  const [description, setDescription] = useState("");
  const [pollType, setPollType] = useState("single"); // "single" or "multiple"
  const [options, setOptions] = useState(["", ""]); // Minimum 2 options
  const [isCreating, setIsCreating] = useState(false);

  const handleAddOption = () => {
    setOptions([...options, ""]);
  };

  const handleOptionChange = (index, value) => {
    const newOptions = [...options];
    newOptions[index] = value;
    setOptions(newOptions);
  };

  const handleRemoveOption = (index) => {
    if (options.length > 2) {
      const newOptions = options.filter((_, i) => i !== index);
      setOptions(newOptions);
    }
  };

  const handleCreatePoll = async () => {
    // Validation
    if (!pollTitle.trim() || isCreating) {
      return;
    }
    const validOptions = options.filter((opt) => opt.trim());
    if (validOptions.length < 2) {
      return;
    }

    if (!chatHeadId) {
      console.error("No chatHeadId provided");
      return;
    }

    // Set loading state
    setIsCreating(true);

    try {
      // Create poll via socket event
      await socketService.createPoll({
        chatHeadId,
        question: pollTitle.trim(),
        description: description.trim() || undefined,
        options: validOptions,
        allowMultiple: pollType === "multiple",
        expiresAt: null, // Can be extended later if needed
      });

      // After successful creation, refresh message list API so the new poll message
      // is fetched from backend (also visible in Network tab)
      try {
        if (chatHeadId) {
          await loadMessagesForChat(chatHeadId);
        }
      } catch (e) {
        console.error("Failed to refresh messages after poll creation:", e);
      }

      // Also refresh chat head list API for updated latest message / counts
      try {
        await messageService.getChatHeadListing({
          forceRefresh: Date.now(),
        });
      } catch (e) {
        console.error("Failed to refresh chat head listing after poll creation:", e);
      }

      // Close modal and reset form on success
      handleClose();
    } catch (error) {
      console.error("Error creating poll:", error);
      // Reset loading state on error so user can retry
      setIsCreating(false);
      // Don't close modal on error so user can retry
    }
  };

  const handleClose = () => {
    // Reset all form state
    setPollTitle("");
    setDescription("");
    setPollType("single");
    setOptions(["", ""]);
    setIsCreating(false);
    // Close the modal by calling onClose
    onClose();
  };

  const isValid =
    pollTitle.trim() && options.filter((opt) => opt.trim()).length >= 2;

  return (
    <Dialog open={open} onOpenChange={(isOpen) => {
      if (!isOpen) {
        handleClose();
      }
    }}>
      <DialogContent
        className="sm:max-w-[500px] max-h-[90vh] overflow-y-auto p-5 [&>button]:right-4 [&>button]:top-4"
        onClose={handleClose}
      >
        <DialogHeader className="mb-2">
          <DialogTitle className="text-xl font-semibold text-gray-900 dark:text-white">
            Create a New Poll
          </DialogTitle>
          <DialogDescription className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
            Create an interactive poll to gather responses from your team
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3">
          {/* Poll Title */}
          <div className="space-y-1.5">
            <label className="text-sm font-medium text-gray-700 dark:text-gray-300">
              Poll Title <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              value={pollTitle}
              onChange={(e) => setPollTitle(e.target.value)}
              placeholder="e.g., What's your favorite programming language?"
              className="w-full px-3 py-2 text-sm rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-900 dark:text-white placeholder-gray-400 dark:placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
            />
          </div>

          {/* Description */}
          <div className="space-y-1.5">
            <label className="text-sm font-medium text-gray-700 dark:text-gray-300">
              Description (Optional)
            </label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Add more context about this poll..."
              rows={2}
              className="w-full px-3 py-2 text-sm rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-900 dark:text-white placeholder-gray-400 dark:placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all resize-y"
            />
          </div>

          {/* Poll Type */}
          <div className="space-y-2">
            <label className="text-sm font-medium text-gray-700 dark:text-gray-300">
              Poll Type <span className="text-red-500">*</span>
            </label>
            <div className="space-y-2">
              {/* Single Choice */}
              <label
                className={cn(
                  "flex items-center gap-2.5 p-3 rounded-lg border-2 cursor-pointer transition-all",
                  pollType === "single"
                    ? "border-blue-500 bg-blue-50 dark:bg-blue-900/20"
                    : "border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 hover:border-gray-300 dark:hover:border-gray-600"
                )}
              >
                <input
                  type="radio"
                  name="pollType"
                  value="single"
                  checked={pollType === "single"}
                  onChange={(e) => setPollType(e.target.value)}
                  className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 dark:border-gray-600"
                />
                <div className="flex-1 text-sm">
                  <span className="font-medium text-gray-900 dark:text-white">
                    Single Choice
                  </span>
                  <span className="text-gray-500 dark:text-gray-400 ml-1.5">
                    Respondents can select only one option
                  </span>
                </div>
              </label>

              {/* Multiple Choice */}
              <label
                className={cn(
                  "flex items-center gap-2.5 p-3 rounded-lg border-2 cursor-pointer transition-all",
                  pollType === "multiple"
                    ? "border-blue-500 bg-blue-50 dark:bg-blue-900/20"
                    : "border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 hover:border-gray-300 dark:hover:border-gray-600"
                )}
              >
                <input
                  type="radio"
                  name="pollType"
                  value="multiple"
                  checked={pollType === "multiple"}
                  onChange={(e) => setPollType(e.target.value)}
                  className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 dark:border-gray-600"
                />
                <div className="flex-1 text-sm">
                  <span className="font-medium text-gray-900 dark:text-white">
                    Multiple Choice
                  </span>
                  <span className="text-gray-500 dark:text-gray-400 ml-1.5">
                    Respondents can select multiple options
                  </span>
                </div>
              </label>
            </div>
          </div>

          {/* Options */}
          <div className="space-y-2">
            <label className="text-sm font-medium text-gray-700 dark:text-gray-300">
              Options <span className="text-red-500">*</span>{" "}
              <span className="text-gray-500 dark:text-gray-400 font-normal">
                (minimum 2)
              </span>
            </label>
            <div className="space-y-1.5">
              {options.map((option, index) => (
                <div key={index} className="flex items-center gap-2">
                  <input
                    type="text"
                    value={option}
                    onChange={(e) => handleOptionChange(index, e.target.value)}
                    placeholder={`Option ${index + 1}`}
                    className="flex-1 px-3 py-2 text-sm rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-900 dark:text-white placeholder-gray-400 dark:placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
                  />
                  {options.length > 2 && (
                    <button
                      onClick={() => handleRemoveOption(index)}
                      className="p-1.5 rounded-lg text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors"
                      aria-label="Remove option"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              ))}
            </div>
            <button
              onClick={handleAddOption}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors text-sm font-medium"
            >
              <Plus className="h-3.5 w-3.5" />
              Add Option
            </button>
          </div>
        </div>

        <DialogFooter className="mt-4">
          <button
            onClick={handleClose}
            className="px-4 py-2 text-sm rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors font-medium"
          >
            Cancel
          </button>
          <button
            onClick={handleCreatePoll}
            disabled={!isValid || isCreating}
            className={cn(
              "px-4 py-2 text-sm rounded-lg font-medium transition-colors flex items-center justify-center gap-2",
              isValid && !isCreating
                ? "bg-gray-900 dark:bg-white text-white dark:text-gray-900 hover:bg-gray-800 dark:hover:bg-gray-100"
                : "bg-gray-300 dark:bg-gray-700 text-gray-500 dark:text-gray-400 cursor-not-allowed"
            )}
          >
            {isCreating && (
              <Loader2 className="h-4 w-4 animate-spin" />
            )}
            Create Poll
          </button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
