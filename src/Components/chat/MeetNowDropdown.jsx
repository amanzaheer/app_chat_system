import React, { useRef, useEffect } from "react";
import { Video, Phone, ChevronDown } from "lucide-react";

export default function MeetNowDropdown({
  open,
  onClose,
  onVideoCall,
  onVoiceCall,
  position,
}) {
  const dropdownRef = useRef(null);

  useEffect(() => {
    if (!open) return;

    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        const meetNowButton = document.querySelector('[aria-label="Meet now"]');
        if (meetNowButton && !meetNowButton.contains(event.target)) {
          onClose();
        }
      }
    };

    const timeoutId = setTimeout(() => {
      document.addEventListener("click", handleClickOutside);
    }, 10);

    return () => {
      clearTimeout(timeoutId);
      document.removeEventListener("click", handleClickOutside);
    };
  }, [open, onClose]);

  useEffect(() => {
    if (!open) return;

    const handleEscape = (e) => {
      if (e.key === "Escape") {
        onClose();
      }
    };

    document.addEventListener("keydown", handleEscape);
    return () => document.removeEventListener("keydown", handleEscape);
  }, [open, onClose]);

  if (!open) return null;

  const dropdownStyle = {
    left: position?.x !== undefined ? `${position.x}px` : "0px",
    top: position?.y !== undefined ? `${position.y}px` : "100%",
    zIndex: 50,
  };
  return (
    <div
      ref={dropdownRef}
      className="absolute min-w-[180px] rounded-md shadow-xl sidebar-card-bg sidebar-card-border border py-2 z-50"
      style={dropdownStyle}
    >
      <button
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          if (onVideoCall) {
            onVideoCall();
          }
          onClose();
        }}
        onMouseDown={(e) => {
          e.stopPropagation();
        }}
        className="w-full flex items-center gap-3 px-4 py-2.5 sidebar-text hover:bg-sidebar-hover transition text-left"
      >
        <Video className="h-4 w-4 sidebar-secondary-text" />
        Video call
      </button>
      <button
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          if (onVoiceCall) {
            onVoiceCall();
          }
          onClose();
        }}
        onMouseDown={(e) => {
          e.stopPropagation();
        }}
        className="w-full flex items-center gap-3 px-4 py-2.5 sidebar-text hover:bg-sidebar-hover transition text-left"
      >
        <Phone className="h-4 w-4 sidebar-secondary-text" />
        Audio call
      </button>
    </div>
  );
}



