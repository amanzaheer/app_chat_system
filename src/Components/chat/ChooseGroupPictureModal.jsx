import React, { useState, useEffect, useRef } from "react";
import { X, Upload, Users, Loader2 } from "lucide-react";
import ImageAvatar from "../ui/ImageAvatar";

export default function ChooseGroupPictureModal({
  open,
  onClose,
  currentGroupPhoto,
  groupName,
  chatHeadId,
  onSave,
  onRemove,
}) {
  const [selectedFile, setSelectedFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const fileInputRef = useRef(null);
  const modalRef = useRef(null);

  // Handle cancel
  const handleCancel = () => {
    if (!isLoading) {
      setSelectedFile(null);
      setPreviewUrl(null);
      setErrorMessage("");
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
      onClose();
    }
  };

  // Reset state when modal opens/closes
  useEffect(() => {
    if (open) {
      setSelectedFile(null);
      setPreviewUrl(null);
      setErrorMessage("");
    }
  }, [open]);

  // Handle outside click to close
  useEffect(() => {
    if (!open) return;

    const handleClickOutside = (event) => {
      if (modalRef.current && !modalRef.current.contains(event.target)) {
        handleCancel();
      }
    };

    const timeoutId = setTimeout(() => {
      document.addEventListener("mousedown", handleClickOutside);
    }, 100);

    return () => {
      clearTimeout(timeoutId);
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [open]);

  // Handle Escape key
  useEffect(() => {
    if (!open) return;

    const handleEscape = (e) => {
      if (e.key === "Escape" && !isLoading) {
        handleCancel();
      }
    };

    document.addEventListener("keydown", handleEscape);
    return () => document.removeEventListener("keydown", handleEscape);
  }, [open, isLoading]);

  // Handle file selection
  const handleFileSelect = (event) => {
    const file = event.target.files?.[0];
    if (!file) return;

    // Clear previous error
    setErrorMessage("");

    // Validate file type
    if (!file.type.startsWith("image/")) {
      setErrorMessage(
        "Please upload a supported image format (JPG, PNG, GIF)."
      );
      // Reset file input
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
      return;
    }

    // Validate file size (max 5MB)
    if (file.size > 5 * 1024 * 1024) {
      setErrorMessage(
        "File size exceeds 5MB limit. Please select a smaller image."
      );
      // Reset file input
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
      return;
    }

    // File is valid
    setSelectedFile(file);
    const reader = new FileReader();
    reader.onloadend = () => {
      setPreviewUrl(reader.result);
    };
    reader.readAsDataURL(file);
  };

  // Handle upload button click
  const handleUploadClick = () => {
    fileInputRef.current?.click();
  };

  // Handle save
  const handleSave = async () => {
    if (!selectedFile || !onSave) return;

    try {
      setIsLoading(true);
      await onSave(chatHeadId, selectedFile);
      handleCancel();
    } catch (error) {
      // Error handling will be done by parent component
    } finally {
      setIsLoading(false);
    }
  };

  if (!open) return null;

  // Determine which photo to display (preview > current > placeholder)
  const displayPhoto = previewUrl || currentGroupPhoto;
  const hasChanges = !!selectedFile;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
      {/* Overlay */}
      <div
        className="fixed inset-0 bg-black/50"
        onClick={handleCancel}
      />

      {/* Modal */}
      <div
        ref={modalRef}
        className="relative w-full max-w-md mx-4 rounded-lg sidebar-bg sidebar-text border sidebar-border shadow-xl"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b sidebar-border">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-gradient-to-br from-blue-500 to-blue-600 flex items-center justify-center">
              <Users className="h-5 w-5 text-white" />
            </div>
            <h3 className="text-lg font-semibold sidebar-text">
              Choose a group picture
            </h3>
          </div>
          <button
            onClick={handleCancel}
            disabled={isLoading}
            className="p-1 rounded sidebar-hover sidebar-secondary-text hover:sidebar-text disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            aria-label="Close"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6">
          {/* Group Photo Display */}
          <div className="flex justify-center mb-6">
            <div className="relative">
              {isLoading ? (
                <div className="w-[200px] h-[200px] rounded-full bg-gradient-to-br from-blue-500 to-blue-600 flex items-center justify-center border-4 sidebar-border shadow-lg relative overflow-hidden">
                  <div className="absolute inset-0 bg-black/30 flex items-center justify-center z-10">
                    <Loader2 className="h-12 w-12 text-white animate-spin" />
                  </div>
                  {displayPhoto ? (
                    <ImageAvatar
                      src={displayPhoto}
                      alt={groupName || "Group"}
                      size={200}
                      className="rounded-full opacity-50"
                      fallbackInitial={(groupName || "G").charAt(0).toUpperCase()}
                    />
                  ) : (
                    <Users className="h-24 w-24 text-white/80 opacity-50" />
                  )}
                </div>
              ) : displayPhoto ? (
                <ImageAvatar
                  src={displayPhoto}
                  alt={groupName || "Group"}
                  size={200}
                  className="rounded-full border-4 sidebar-border shadow-lg"
                  fallbackInitial={(groupName || "G").charAt(0).toUpperCase()}
                />
              ) : (
                <div className="w-[200px] h-[200px] rounded-full bg-gradient-to-br from-blue-500 to-blue-600 flex items-center justify-center border-4 sidebar-border shadow-lg">
                  <Users className="h-24 w-24 text-white/80" />
                </div>
              )}
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex flex-col gap-3">
            {/* Upload Picture Button */}
            <button
              onClick={handleUploadClick}
              disabled={isLoading}
              className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg sidebar-hover sidebar-text border sidebar-border transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <Upload className="h-4 w-4 sidebar-secondary-text" />
              <span className="font-medium">Upload picture</span>
            </button>

            {/* Error Message */}
            {errorMessage && (
              <p className="text-xs text-red-500 mt-1 px-1 text-center">
                {errorMessage}
              </p>
            )}
          </div>

          {/* Hidden file input */}
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={handleFileSelect}
            style={{ display: "none" }}
          />
        </div>

        {/* Footer */}
        <div className="flex justify-end gap-3 px-6 py-4 border-t sidebar-border">
          <button
            onClick={handleCancel}
            disabled={isLoading}
            className="px-4 py-2 rounded-lg sidebar-hover sidebar-text disabled:opacity-50 disabled:cursor-not-allowed font-medium transition-colors"
          >
            Close
          </button>
          <button
            onClick={handleSave}
            disabled={isLoading || !hasChanges}
            className="px-4 py-2 rounded-lg bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-70 disabled:cursor-not-allowed font-medium flex items-center gap-2 transition-colors"
          >
            {isLoading && <Loader2 className="h-4 w-4 animate-spin" />}
            Save
          </button>
        </div>
      </div>
    </div>
  );
}

