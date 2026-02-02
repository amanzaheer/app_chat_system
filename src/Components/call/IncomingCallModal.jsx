import React, { useEffect } from "react";
import { Phone, PhoneOff, Video, X } from "lucide-react";
import { useTheme } from "../../store/useTheme";
import ImageAvatar from "../ui/ImageAvatar";
 
const IncomingCallModal = ({
  open,
  onAccept,
  onDecline,
  callerName,
  callerAvatar,
  callType,
  isGroupCall,
  groupName,
}) => {
  const { darkMode } = useTheme();
 
  // Prevent body scroll when modal is open
  useEffect(() => {
    if (open) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
    return () => {
      document.body.style.overflow = "";
    };
  }, [open]);
 
  if (!open) return null;
 
  // Get caller initials for avatar fallback
  const getInitials = (name) => {
    if (!name) return "U";
    const parts = name.trim().split(/\s+/);
    if (parts.length >= 2) {
      return (
        (parts[0][0] || "").toUpperCase() +
        (parts[parts.length - 1][0] || "").toUpperCase()
      );
    }
    return (parts[0][0] || "U").toUpperCase();
  };
 
  const initials = getInitials(callerName);
 
  // Determine call message text
  const callMessage = isGroupCall
    ? `${callerName} is calling you from a group`
    : `${callerName} is calling you`;
 
  return (
    <>
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/20 dark:bg-black/40 z-[9998] transition-opacity"
        onClick={onDecline}
      />
 
      {/* Modal - Compact box that slides in from right */}
      <div
        className={`fixed right-6 top-[35%] -translate-y-0 z-[9999] w-[400px] max-w-[calc(100vw-3rem)] bg-white dark:bg-[#1b1e22] shadow-2xl border border-gray-200 dark:border-gray-700 transform transition-all duration-300 ease-out ${
          open ? "translate-x-0 opacity-100" : "translate-x-full opacity-0"
        }`}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-200 dark:border-gray-700">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-full bg-gradient-to-br from-blue-500 to-blue-600 flex items-center justify-center">
              {callType === "video" ? (
                <Video className="w-4 h-4 text-white" />
              ) : (
                <Phone className="w-4 h-4 text-white" />
              )}
            </div>
            <span className="text-sm font-semibold sidebar-text">
              {callType === "video" ? "Incoming Video Call" : "Incoming Audio Call"}
            </span>
          </div>
          <button
            onClick={onDecline}
            className="p-1.5 rounded-full hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
            aria-label="Close"
          >
            <X className="w-5 h-5 sidebar-secondary-text" />
          </button>
        </div>
 
        {/* Content */}
        <div className="flex flex-col items-center px-6 py-5">
          {/* Avatar */}
          <div className="mb-4">
            {callerAvatar ? (
              <ImageAvatar
                src={callerAvatar}
                alt={callerName || "Caller"}
                size={90}
                className="shadow-lg border-4 border-white dark:border-gray-700"
                fallbackInitial={initials}
              />
            ) : (
              <div className="w-[90px] h-[90px] rounded-full bg-gradient-to-br from-blue-500 to-blue-600 flex items-center justify-center text-2xl font-bold text-white shadow-lg border-4 border-white dark:border-gray-700">
                {initials}
              </div>
            )}
          </div>
 
          {/* Caller Name */}
          <h3 className="text-lg font-semibold sidebar-text mb-1.5 text-center">
            {callerName || "Unknown User"}
          </h3>
 
          {/* Call Message */}
          <p className="text-sm sidebar-secondary-text mb-5 text-center px-2">
            {callMessage}
          </p>
 
          {/* Action Buttons - Icon and text side by side */}
          <div className="flex items-center gap-3 w-full">
            {/* Accept Button */}
            <button
              onClick={onAccept}
              className="flex-1 flex items-center justify-center gap-2 py-2.5 px-4 font-semibold text-white bg-blue-600 hover:bg-blue-700 border border-blue-700 transition-colors duration-200 shadow-md"
            >
              {callType === "video" ? (
                <>
                  <Video className="w-5 h-5" />
                  <span>Accept</span>
                </>
              ) : (
                <>
                  <Phone className="w-5 h-5" />
                  <span>Accept</span>
                </>
              )}
            </button>
 
            {/* Decline Button */}
            <button
              onClick={onDecline}
              className="flex-1 flex items-center justify-center gap-2 py-2.5 px-4 font-semibold text-white bg-red-600 hover:bg-red-700 border border-red-700 transition-colors duration-200 shadow-md"
            >
              <PhoneOff className="w-5 h-5" />
              <span>Decline</span>
            </button>
          </div>
        </div>
      </div>
 
    </>
  );
};
 
export default IncomingCallModal;
 
 
 
 