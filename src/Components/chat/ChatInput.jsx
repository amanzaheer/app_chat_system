import React, { useRef, useState, useEffect, useCallback, useMemo } from "react";
import { Smile, Paperclip, Send, X, Upload , Plus} from "lucide-react";
import EmojiPicker from "emoji-picker-react";
import MentionInput from "./MentionInput";
import EmojiSuggestions from "./EmojiSuggestions";
import GiftPicker from "./GiftPicker";
import { findEmojiSuggestions, extractLastWord } from "../../utils/emojiKeywords";

export default function ChatInput({
  input,
  setInput,
  mentions = [],
  setMentions,
  pendingImage,
  setPendingImage,
  showEmojiPicker,
  setShowEmojiPicker,
  showAttachmentMenu,
  setShowAttachmentMenu,
  showPlusMenu = false,
  setShowPlusMenu,
  replyToMessage,
  setReplyToMessage,
  darkMode,
  emojiRef,
  attachmentRef,
  plusRef,
  fileInputRef,
  textareaRef,
  handleSend,
  handleEmojiClick,
  handleDeviceUpload,
  handleFileSelect,
  onKeyDown,
  formatSelectedText,
  draft,
  onDraftChange,
  users = [],
  isGroupChat = false,
  currentUserId = null,
  onCreatePoll,
}) {
  const containerRef = useRef(null);
  const emojiSuggestionsRef = useRef(null);
  const giftPickerRef = useRef(null);
  
  // Emoji suggestion state
  const [emojiSuggestions, setEmojiSuggestions] = useState({
    show: false,
    suggestions: [],
    selectedIndex: 0,
    word: "",
    startIndex: 0,
    endIndex: 0,
  });

  // Gift picker state
  const [showGiftPicker, setShowGiftPicker] = useState(false);
  const [giftPickerSearchTerm, setGiftPickerSearchTerm] = useState("");
  const [giftPreviewUrl, setGiftPreviewUrl] = useState(null);

  // Detect emoji suggestions from input text
  const detectEmojiSuggestions = useCallback((text, cursorPosition) => {
    if (!text || cursorPosition === undefined) {
      setEmojiSuggestions({
        show: false,
        suggestions: [],
        selectedIndex: 0,
        word: "",
        startIndex: 0,
        endIndex: 0,
      });
      return;
    }

    let checkPos = cursorPosition - 1;
    let foundAt = false;
    while (checkPos >= 0) {
      const char = text[checkPos];
      if (char === "@") {
        foundAt = true;
        break;
      }
      if (char === " " || char === "\n") {
        break;
      }
      checkPos--;
    }

    if (foundAt) {
      setEmojiSuggestions({
        show: false,
        suggestions: [],
        selectedIndex: 0,
        word: "",
        startIndex: 0,
        endIndex: 0,
      });
      return;
    }

    const wordInfo = extractLastWord(text, cursorPosition);
    
    if (!wordInfo || wordInfo.word.length < 2) {
      setEmojiSuggestions({
        show: false,
        suggestions: [],
        selectedIndex: 0,
        word: "",
        startIndex: 0,
        endIndex: 0,
      });
      return;
    }

    const suggestions = findEmojiSuggestions(wordInfo.word, 8);
    
    if (suggestions.length > 0) {
      setEmojiSuggestions({
        show: true,
        suggestions,
        selectedIndex: 0,
        word: wordInfo.word,
        startIndex: wordInfo.startIndex,
        endIndex: wordInfo.endIndex,
      });
    } else {
      setEmojiSuggestions({
        show: false,
        suggestions: [],
        selectedIndex: 0,
        word: "",
        startIndex: 0,
        endIndex: 0,
      });
    }
  }, []);

  const handleEmojiSelect = useCallback((emoji) => {
    if (!textareaRef.current || !emojiSuggestions.show) return;

    const textarea = textareaRef.current;
    const { startIndex, endIndex } = emojiSuggestions;
    const before = input.substring(0, startIndex);
    const after = input.substring(endIndex);
    
    // Replace the word with the emoji
    const newValue = before + emoji.emoji + " " + after;
    const newCursorPosition = before.length + emoji.emoji.length + 1;

    // Update input
    setInput(newValue);
    
    // Update cursor position
    setTimeout(() => {
      if (textarea) {
        textarea.setSelectionRange(newCursorPosition, newCursorPosition);
        textarea.focus();
      }
    }, 0);

    setEmojiSuggestions({
      show: false,
      suggestions: [],
      selectedIndex: 0,
      word: "",
      startIndex: 0,
      endIndex: 0,
    });
  }, [input, emojiSuggestions, setInput]);

  // Value shown in the textarea: strip any [GIFT:...] markup so user never sees raw URL
  // But preserve the user's actual typed text exactly as they type it, including all spaces
  const displayInput = useMemo(() => {
    if (!input || typeof input !== "string") return "";
    // Remove only the [GIFT:...] markup pattern, preserve everything else exactly
    // This ensures the displayed value matches what user typed, preventing cursor jumps
    let result = input.replace(/\[GIFT:[^\]]+\]/g, "");
    // Trim any trailing space that was added before gift markup
    // But preserve all other spaces the user typed
    return result;
  }, [input]);
  const handlePlusClickInSuggestions = useCallback(() => {
    // Get the current search word from emoji suggestions
    const searchWord = emojiSuggestions.word || "";
    setGiftPickerSearchTerm(searchWord);
    setShowGiftPicker(true);
    // Hide emoji suggestions
    setEmojiSuggestions({
      show: false,
      suggestions: [],
      selectedIndex: 0,
      word: "",
      startIndex: 0,
      endIndex: 0,
    });
  }, [emojiSuggestions.word]);

  const handleGiftSelect = useCallback(
    (gift) => {
      if (!textareaRef.current) return;

      // Close gift picker
      setShowGiftPicker(false);
      setGiftPickerSearchTerm("");

      const textarea = textareaRef.current;
      const cursorPosition = textarea.selectionStart || input.length;
      const before = input.substring(0, cursorPosition);
      const after = input.substring(cursorPosition);

      // Insert special GIFT markup that we render as an image in ChatMessages.
      // This markup is used when sending, but we’ll also show a visual preview
      // so the user doesn't have to look at the raw URL.
      const url = gift.previewUrl || gift.url;
      const giftMarkup = `[GIFT:${url}]`;
      const needsSpaceBefore = before && !before.endsWith(" ");
      const prefix = needsSpaceBefore ? before + " " : before;
      const newValue = prefix + giftMarkup + " " + after;
      const newCursorPosition = prefix.length + giftMarkup.length + 1;

      setInput(newValue);
      setGiftPreviewUrl(url);

      // Move cursor to after the inserted gift markup
      setTimeout(() => {
        if (textarea) {
          textarea.setSelectionRange(newCursorPosition, newCursorPosition);
          textarea.focus();
        }
      }, 0);
    },
    [input, setInput, setShowGiftPicker, setGiftPickerSearchTerm, textareaRef]
  );

  // Keep gift preview in sync with input content (e.g., after send or manual delete)
  useEffect(() => {
    if (!input || typeof input !== "string") {
      setGiftPreviewUrl(null);
      return;
    }
    const giftRegex = /\[GIFT:(.+?)\]/;
    const match = input.match(giftRegex);
    if (match && match[1]) {
      setGiftPreviewUrl(match[1].trim());
    } else {
      setGiftPreviewUrl(null);
    }
  }, [input]);

  const handleRemoveGiftPreview = () => {
    // Remove first [GIFT:...] token (and surrounding spaces) from input text
    const giftTokenRegex = /\s*\[GIFT:(.+?)\]\s*/;
    const newValue = (input || "").replace(giftTokenRegex, " ").replace(/\s{2,}/g, " ");
    setInput(newValue.trimStart());
    setGiftPreviewUrl(null);
  };

  const handleEnhancedKeyDown = useCallback((e) => {
    if (emojiSuggestions.show && emojiSuggestions.suggestions.length > 0) {
      if (e.key === "ArrowRight") {
        e.preventDefault();
        setEmojiSuggestions((prev) => ({
          ...prev,
          selectedIndex: Math.min(
            prev.selectedIndex + 1,
            prev.suggestions.length - 1
          ),
        }));
        return;
      }

      if (e.key === "ArrowLeft") {
        e.preventDefault();
        setEmojiSuggestions((prev) => ({
          ...prev,
          selectedIndex: Math.max(prev.selectedIndex - 1, 0),
        }));
        return;
      }

      if (e.key === "Tab" && !e.shiftKey) {
        e.preventDefault();
        const selected = emojiSuggestions.suggestions[emojiSuggestions.selectedIndex];
        if (selected) {
          handleEmojiSelect(selected);
        }
        return;
      }

      if (e.key === "Escape") {
        e.preventDefault();
        setEmojiSuggestions({
          show: false,
          suggestions: [],
          selectedIndex: 0,
          word: "",
          startIndex: 0,
          endIndex: 0,
        });
        return;
      }
    }

    if (onKeyDown) {
      onKeyDown(e);
    }
  }, [emojiSuggestions, handleEmojiSelect, onKeyDown]);

  const handleEnhancedChange = useCallback(
    (value, newMentions) => {
      // value is the textarea content (displayInput - without gift markup)
      // This is what the user actually typed, preserve it exactly
      let userText = value || "";
      
      // If there's a gift selected, append it directly without space during typing
      // The space will be added when sending the message
      let finalValue = userText;
      if (giftPreviewUrl) {
        // Append gift markup directly - no space during typing to avoid cursor issues
        finalValue = `${userText}[GIFT:${giftPreviewUrl}]`;
      }

      setInput(finalValue);
      if (setMentions) {
        setMentions(newMentions || []);
      }

      // Don't touch cursor position - let browser handle it naturally during typing
      // Only detect emoji suggestions after a delay
      if (textareaRef.current) {
        setTimeout(() => {
          if (textareaRef.current) {
            const cursorPos = textareaRef.current.selectionStart;
            detectEmojiSuggestions(userText, cursorPos);
          }
        }, 100);
      }
    },
    [setInput, setMentions, detectEmojiSuggestions, giftPreviewUrl]
  );

  useEffect(() => {
    if (textareaRef.current && input) {
      const handleCursorChange = () => {
        if (textareaRef.current) {
          const cursorPosition = textareaRef.current.selectionStart;
          detectEmojiSuggestions(input, cursorPosition);
        }
      };

      const textarea = textareaRef.current;
      textarea.addEventListener("click", handleCursorChange);
      textarea.addEventListener("keyup", handleCursorChange);
      textarea.addEventListener("keydown", handleCursorChange);

      return () => {
        textarea.removeEventListener("click", handleCursorChange);
        textarea.removeEventListener("keyup", handleCursorChange);
        textarea.removeEventListener("keydown", handleCursorChange);
      };
    }
  }, [input, detectEmojiSuggestions]);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (
        emojiSuggestions.show &&
        textareaRef.current &&
        !textareaRef.current.contains(e.target) &&
        emojiSuggestionsRef.current &&
        !emojiSuggestionsRef.current.contains(e.target) &&
        containerRef.current &&
        !containerRef.current.contains(e.target) &&
        giftPickerRef.current &&
        !giftPickerRef.current.contains(e.target)
      ) {
        setEmojiSuggestions({
          show: false,
          suggestions: [],
          selectedIndex: 0,
          word: "",
          startIndex: 0,
          endIndex: 0,
        });
      }
      if (
        showGiftPicker &&
        giftPickerRef.current &&
        !giftPickerRef.current.contains(e.target) &&
        textareaRef.current &&
        !textareaRef.current.contains(e.target) &&
        containerRef.current &&
        !containerRef.current.contains(e.target)
      ) {
        setShowGiftPicker(false);
        setGiftPickerSearchTerm("");
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [emojiSuggestions.show, showGiftPicker]);
  
  useEffect(() => {
    const handle = (e) => {
      if (
        showEmojiPicker &&
        emojiRef.current &&
        !emojiRef.current.contains(e.target) &&
        !e.target.closest('[aria-label="emoji-toggle"]')
      ) {
        setShowEmojiPicker(false);
      }
      if (
        showAttachmentMenu &&
        attachmentRef.current &&
        !attachmentRef.current.contains(e.target) &&
        !e.target.closest('[aria-label="attachment-toggle"]')
      ) {
        setShowAttachmentMenu(false);
      }
      if (
        showPlusMenu &&
        plusRef &&
        plusRef.current &&
        !plusRef.current.contains(e.target) &&
        !e.target.closest('[aria-label="plus-toggle"]')
      ) {
        if (setShowPlusMenu) {
          setShowPlusMenu(false);
        }
      }
    };
    document.addEventListener("mousedown", handle);
    return () => document.removeEventListener("mousedown", handle);
  }, [
    showEmojiPicker,
    showAttachmentMenu,
    showPlusMenu,
    setShowEmojiPicker,
    setShowAttachmentMenu,
    setShowPlusMenu,
  ]);

  const toggleEmoji = () => {
    setShowEmojiPicker((v) => !v);
    setShowAttachmentMenu(false);
    setShowPlusMenu(false);
  };
  const toggleAttachment = () => {
    setShowAttachmentMenu((v) => !v);
    setShowEmojiPicker(false);
    setShowPlusMenu(false);
  };
  const togglePlus = () => {
    if (setShowPlusMenu) {
      setShowPlusMenu((v) => !v);
    }
    setShowEmojiPicker(false);
    setShowAttachmentMenu(false);
  };
  const handleCreatePoll = () => {
    if (setShowPlusMenu) {
      setShowPlusMenu(false);
    }
    if (onCreatePoll) {
      onCreatePoll();
    }
  };

  return (
    <div className="px-6 pb-6 pt-2 border-t sidebar-border sidebar-bg">
      <style>{`
        @keyframes slideUp {
          from {
            opacity: 0;
            transform: translateY(8px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }
      `}</style>
      <div className="flex flex-col space-y-2 relative">
        {/* Draft Message Display */}
        {draft && (
          <div className="flex items-center gap-2 p-2 bg-blue-50 dark:bg-blue-900/20 rounded-lg border border-blue-200 dark:border-blue-800">
            <div className="flex-1">
              <div className="text-xs text-blue-600 dark:text-blue-400 font-medium">
                Draft
              </div>
              <div className="text-sm text-gray-700 dark:text-gray-300 truncate">
                {draft}
              </div>
            </div>
            <button
              onClick={onDraftChange}
              className="text-blue-600 dark:text-blue-400 hover:text-blue-800 dark:hover:text-blue-200"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        {/* File Preview inside input area */}
        {pendingImage && (
          <div
            className="flex items-center mb-2 bg-sidebar-input rounded-lg p-2 relative max-w-full"
            style={{ minHeight: 64 }}
          >
            {pendingImage.url ? (
              // Image preview
              <img
                src={pendingImage.url}
                alt="Preview"
                className="max-h-24 max-w-[160px] rounded-lg object-contain"
                style={{ background: "#222", border: "none" }}
              />
            ) : (
              // Non-image file preview
              <div className="flex items-center gap-3 p-2 bg-gray-100 dark:bg-gray-700 rounded-lg">
                <span className="text-2xl">
                  {pendingImage.fileInfo?.icon || "📎"}
                </span>
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-medium text-gray-900 dark:text-gray-100 truncate">
                    {pendingImage.fileInfo?.name || "File"}
                  </div>
                  <div className="text-xs text-gray-500 dark:text-gray-400">
                    {pendingImage.fileInfo?.size || "Unknown size"}
                  </div>
                </div>
              </div>
            )}
            <button
              className="absolute top-2 right-2 bg-white/80 hover:bg-white text-red-600 rounded-full p-1 shadow"
              onClick={() => setPendingImage(null)}
              title="Cancel"
              style={{ zIndex: 2 }}
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        )}

        {/* Gift preview for [GIFT:...] markup so user sees image instead of raw link */}
        {giftPreviewUrl && !pendingImage && (
          <div
            className="flex items-center mb-2 bg-sidebar-input rounded-lg p-2 relative max-w-full"
            style={{ minHeight: 64 }}
          >
            <img
              src={giftPreviewUrl}
              alt="Gift preview"
              className="max-h-24 max-w-[160px] rounded-lg object-contain"
              style={{ background: "#222", border: "none" }}
            />
            <button
              className="absolute top-2 right-2 bg-white/80 hover:bg-white text-red-600 rounded-full p-1 shadow"
              onClick={handleRemoveGiftPreview}
              title="Remove gift"
              style={{ zIndex: 2 }}
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        )}
        <div className="flex items-center space-x-3 relative" ref={containerRef}>
          {/* Emoji Button */}
          <button
            onClick={toggleEmoji}
            aria-label="emoji-toggle"
            className="p-2 rounded-full transition sidebar-hover"
          >
            <Smile className="h-6 w-6 sidebar-secondary-text" />
          </button>
          
          {/* Attachment Button */}
          <button
            onClick={toggleAttachment}
            aria-label="attachment-toggle"
            className={`p-2 rounded-full transition sidebar-hover ${
              showAttachmentMenu ? "bg-blue-100 dark:bg-blue-900/30" : ""
            }`}
          >
            <Paperclip
              className={`h-6 w-6 ${
                showAttachmentMenu
                  ? "text-blue-500"
                  : "sidebar-secondary-text"
              }`}
            />
          </button>

          {/* Plus Button - Only show if onCreatePoll is provided */}
          {onCreatePoll && (
            <button
              onClick={togglePlus}
              aria-label="plus-toggle"
              className={`p-2 rounded-full transition sidebar-hover ${
                showPlusMenu ? "bg-blue-100 dark:bg-blue-900/30" : ""
              }`}
            >
              <Plus
                className={`h-6 w-6 ${
                  showPlusMenu ? "text-blue-500" : "sidebar-secondary-text"
                }`}
              />
            </button>
          )}
          {showEmojiPicker && (
            <div ref={emojiRef} className="absolute bottom-12 left-2 z-50">
              <div className="rounded-lg shadow-lg border overflow-hidden bg-white dark:bg-[#1f2937] border-gray-200 dark:border-[#374151]">
                <EmojiPicker
                  onEmojiClick={handleEmojiClick}
                  theme={darkMode ? "dark" : "light"}
                  width={350}
                  height={400}
                />
              </div>
            </div>
          )}
          {showAttachmentMenu && (
            <div
              ref={attachmentRef}
              className="absolute bottom-12 left-2 z-50 w-56 border rounded-lg shadow-lg p-2 bg-white dark:bg-[#1f2937] border-gray-200 dark:border-[#374151]"
            >
              <div className="space-y-1">
                <button
                  onClick={handleDeviceUpload}
                  className="w-full flex items-center gap-3 p-2 rounded-md sidebar-hover transition-colors"
                >
                  <Upload className="h-4 w-4 sidebar-secondary-text" />
                  <span className="text-sm sidebar-text font-medium">
                    Upload from this device
                  </span>
                </button>
              </div>
            </div>
          )}
          {showPlusMenu && plusRef && onCreatePoll && (
            <div
              ref={plusRef}
              className="absolute bottom-12 left-2 z-50 w-56 border rounded-lg shadow-lg p-2 bg-white dark:bg-[#1f2937] border-gray-200 dark:border-[#374151]"
            >
              <div className="space-y-1">
                <button
                  onClick={handleCreatePoll}
                  className="w-full flex items-center gap-3 p-2 rounded-md sidebar-hover transition-colors"
                >
                  <Plus className="h-4 w-4 sidebar-secondary-text" />
                  <span className="text-sm sidebar-text font-medium">
                    Create new poll
                  </span>
                </button>
              </div>
            </div>
          )}
          <div className="flex-1 relative">
            {/* Emoji Suggestions - Show above input with premium styling */}
            {emojiSuggestions.show && emojiSuggestions.suggestions.length > 0 && (
              <div
                ref={emojiSuggestionsRef}
                className="absolute bottom-full left-0 mb-3 z-50"
                style={{
                  width: "100%",
                  animation: "slideUp 0.2s cubic-bezier(0.4, 0, 0.2, 1)",
                }}
              >
                <EmojiSuggestions
                  suggestions={emojiSuggestions.suggestions}
                  selectedIndex={emojiSuggestions.selectedIndex}
                  onSelect={handleEmojiSelect}
                  onPlusClick={handlePlusClickInSuggestions}
                  darkMode={darkMode}
                />
              </div>
            )}
            {/* Gift Picker - Show above input when plus icon is clicked */}
            {showGiftPicker && (
              <div
                ref={giftPickerRef}
                className="absolute bottom-full left-0 mb-3 z-50"
                style={{
                  animation: "slideUp 0.2s cubic-bezier(0.4, 0, 0.2, 1)",
                }}
              >
                <GiftPicker
                  onGiftSelect={handleGiftSelect}
                  darkMode={darkMode}
                  onClose={() => {
                    setShowGiftPicker(false);
                    setGiftPickerSearchTerm("");
                  }}
                  searchTerm={giftPickerSearchTerm}
                />
              </div>
            )}
            <MentionInput
              ref={textareaRef}
              value={displayInput}
              onChange={handleEnhancedChange}
              onKeyDown={handleEnhancedKeyDown}
              textareaRef={textareaRef}
              users={users}
              isGroupChat={isGroupChat}
              currentUserId={currentUserId}
              darkMode={darkMode}
              containerRef={containerRef}
              placeholder={
                replyToMessage
                  ? `Reply to ${replyToMessage.sender}...`
                  : "Type a message..."
              }
              className="w-full resize-none rounded-xl px-4 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500 scrollbar-hide sidebar-input"
              style={{ minHeight: 44 }}
              rows={1}
            />
          </div>
          <button
            onClick={handleSend}
            className="p-3 bg-gradient-to-br from-blue-500 to-blue-600 rounded-full hover:from-blue-600 hover:to-blue-700 transition-all shadow-lg"
          >
            <Send className="h-5 w-5 text-white" />
          </button>
        </div>
      </div>
    </div>
  );
}
