import React from "react";
import { Users, UserPlus, Circle } from "lucide-react";
import ImageAvatar from "../ui/ImageAvatar";

/**
 * MentionSuggestions Component
 * Displays a dropdown list of users that can be mentioned
 * Supports @user and @everyone mentions
 */
export default function MentionSuggestions({
  suggestions = [],
  selectedIndex = 0,
  onSelect,
  onClose,
  isGroupChat = false,
  darkMode = false,
  position = { top: 0, left: 0 },
}) {
  if (!suggestions || suggestions.length === 0) {
    return null;
  }

  const handleSelect = (suggestion) => {
    if (onSelect) {
      onSelect(suggestion);
    }
  };

  const getDisplayName = (user) => {
    if (user.type === "everyone") {
      return "Everyone";
    }
    if (user.type === "online") {
      return "Online users";
    }
    if (user.type === "offline") {
      return "Offline users";
    }
    if (user.type === "add") {
      return "Add someone to the chat";
    }

    // Priority 1: Check userInfo (original API structure)
    let firstName = "";
    let lastName = "";
    if (user.userInfo) {
      firstName = user.userInfo.firstName || "";
      lastName = user.userInfo.lastName || "";
    }

    // Priority 2: Check direct properties (transformed structure)
    if (!firstName || firstName.trim() === "") {
      firstName = user.firstName || "";
    }
    if (!lastName || lastName.trim() === "") {
      lastName = user.lastName || "";
    }

    // Clean and trim
    firstName = firstName ? firstName.trim() : "";
    lastName = lastName ? lastName.trim() : "";

    // If we have first or last name, return formatted name
    if (firstName || lastName) {
      return `${firstName} ${lastName}`.trim();
    }

    // Fallback to username, email, or name
    return (
      user.username ||
      user.userInfo?.username ||
      user.email ||
      user.userInfo?.email ||
      user.name ||
      "User"
    );
  };

  const getInitials = (user) => {
    if (user.type === "everyone") {
      return "E";
    }
    if (user.type === "online") {
      return "O";
    }
    if (user.type === "offline") {
      return "O";
    }
    if (user.type === "add") {
      return "+";
    }

    // Match GroupDetailsDropdown logic: get display name first, then extract initials
    // Check userInfo first (like GroupDetailsDropdown does), then fallback to direct properties
    let firstName = "";
    let lastName = "";

    // Priority 1: Check userInfo (original API structure)
    if (user.userInfo) {
      firstName = user.userInfo.firstName || "";
      lastName = user.userInfo.lastName || "";
    }

    // Priority 2: Check direct properties (transformed structure)
    if (!firstName || firstName.trim() === "") {
      firstName = user.firstName || "";
    }
    if (!lastName || lastName.trim() === "") {
      lastName = user.lastName || "";
    }

    // Clean and trim the values
    firstName = firstName ? firstName.trim() : "";
    lastName = lastName ? lastName.trim() : "";

    // If we have both first and last name, return first letter of each (e.g., "NK" for "Nisar Khan", "WK" for "Waqar Khan")
    // This matches GroupDetailsDropdown's getUserInitials logic
    if (firstName && firstName.length > 0 && lastName && lastName.length > 0) {
      const firstInitial = firstName[0].toUpperCase();
      const lastInitial = lastName[0].toUpperCase();
      return firstInitial + lastInitial;
    }

    // If only first name, return first letter
    if (firstName && firstName.length > 0) {
      return firstName[0].toUpperCase();
    }

    // If only last name, return first letter
    if (lastName && lastName.length > 0) {
      return lastName[0].toUpperCase();
    }

    // Fallback to username or email - extract from the string
    const username = user.username || user.userInfo?.username || "";
    if (username && username.trim().length > 0) {
      return username.trim()[0].toUpperCase();
    }

    const email = user.email || user.userInfo?.email || "";
    if (email && email.trim().length > 0) {
      // Extract first letter from email (before @)
      const emailPrefix = email.split("@")[0];
      if (emailPrefix && emailPrefix.length > 0) {
        return emailPrefix[0].toUpperCase();
      }
    }

    // Final fallback - should rarely reach here
    return "U";
  };

  const getProfileImage = (user) => {
    if (user.type === "everyone" || user.type === "online" || user.type === "offline" || user.type === "add") {
      return null;
    }
    return (
      user.profileImage ||
      user.avatar ||
      user.userInfo?.profileImage ||
      user.userInfo?.avatar
    );
  };

  return (
    <div
      className="rounded-lg shadow-xl border overflow-hidden"
      style={{
        backgroundColor: darkMode ? "#1f2937" : "#ffffff",
        borderColor: darkMode ? "#374151" : "#d1d5db",
        minWidth: "280px",
        maxWidth: "320px",
        maxHeight: "400px",
        overflowY: "auto",
      }}
    >
      {/* Header */}
      <div
        className="px-4 py-2 border-b font-semibold text-sm"
        style={{
          borderColor: darkMode ? "#374151" : "#e5e7eb",
          color: darkMode ? "#f9fafb" : "#111827",
        }}
      >
        Suggestions
      </div>

      {/* Suggestions List */}
      <div className="py-1">
        {suggestions.map((suggestion, index) => {
          const isSelected = index === selectedIndex;
          const displayName = getDisplayName(suggestion);
          const initials = getInitials(suggestion);
          const profileImage = getProfileImage(suggestion);

          return (
            <div
              key={suggestion._id || suggestion.id || suggestion.type || index}
              onClick={() => handleSelect(suggestion)}
              className="px-4 py-2 cursor-pointer flex items-center gap-3 transition-colors"
              style={{
                backgroundColor: isSelected
                  ? darkMode
                    ? "#374151"
                    : "#f3f4f6"
                  : "transparent",
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.backgroundColor = darkMode
                  ? "#374151"
                  : "#f3f4f6";
              }}
              onMouseLeave={(e) => {
                if (!isSelected) {
                  e.currentTarget.style.backgroundColor = "transparent";
                }
              }}
            >
              {/* Avatar */}
              <div className="flex-shrink-0">
                {suggestion.type === "everyone" ? (
                  <div
                    className="w-10 h-10 rounded-full flex items-center justify-center"
                    style={{
                      backgroundColor: darkMode ? "#4b5563" : "#e5e7eb",
                    }}
                  >
                    <Users
                      className="h-5 w-5"
                      style={{ color: darkMode ? "#9ca3af" : "#6b7280" }}
                    />
                  </div>
                ) : suggestion.type === "online" ? (
                  <div
                    className="w-10 h-10 rounded-full flex items-center justify-center relative"
                    style={{
                      backgroundColor: darkMode ? "#1f2937" : "#f0fdf4",
                    }}
                  >
                    <Circle
                      className="h-6 w-6"
                      style={{ color: "#22c55e" }}
                      fill="#22c55e"
                    />
                  </div>
                ) : suggestion.type === "offline" ? (
                  <div
                    className="w-10 h-10 rounded-full flex items-center justify-center"
                    style={{
                      backgroundColor: darkMode ? "#4b5563" : "#e5e7eb",
                    }}
                  >
                    <Circle
                      className="h-6 w-6"
                      style={{ color: darkMode ? "#6b7280" : "#9ca3af" }}
                    />
                  </div>
                ) : (
                  // Always show initials div to support 2-character initials (e.g., "WK" for Waqar Khan)
                  // ImageAvatar only shows 1 character, so we use a div that supports full initials
                  // Show initials as base, overlay image when profileImage exists and loads successfully
                  <div className="relative w-10 h-10">
                    {/* Base: Always show initials div (supports 2 chars) - visible when no image or image fails */}
                    <div className="w-10 h-10 rounded-full bg-gradient-to-br from-blue-500 to-blue-600 flex items-center justify-center text-sm font-bold text-white">
                      {initials}
                    </div>
                    {/* Overlay: Show image when profileImage exists - will cover initials when loaded */}
                    {profileImage && (
                      <div className="absolute inset-0 rounded-full overflow-hidden">
                        <img
                          src={profileImage}
                          alt={displayName}
                          className="w-full h-full object-cover"
                          onError={(e) => {
                            // Hide image on error, show initials instead
                            e.target.style.display = "none";
                          }}
                          onLoad={(e) => {
                            // Show image when loaded
                            e.target.style.opacity = "1";
                          }}
                          style={{ opacity: 0, transition: "opacity 0.2s" }}
                        />
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* User Info */}
              <div className="flex-1 min-w-0">
                <div
                  className="font-medium text-sm truncate"
                  style={{
                    color: darkMode ? "#f9fafb" : "#111827",
                  }}
                >
                  {displayName}
                </div>
                {suggestion.type === "everyone" && (
                  <div
                    className="text-xs mt-0.5"
                    style={{
                      color: darkMode ? "#9ca3af" : "#6b7280",
                    }}
                  >
                    Notify everyone in the chat
                  </div>
                )}
                {suggestion.type === "online" && (
                  <div
                    className="text-xs mt-0.5"
                    style={{
                      color: darkMode ? "#9ca3af" : "#6b7280",
                    }}
                  >
                    {suggestion.userCount > 0
                      ? `Notify ${suggestion.userCount} user${suggestion.userCount === 1 ? "" : "s"} currently online`
                      : "No users are currently online"}
                  </div>
                )}
                {suggestion.type === "offline" && (
                  <div
                    className="text-xs mt-0.5"
                    style={{
                      color: darkMode ? "#9ca3af" : "#6b7280",
                    }}
                  >
                    {suggestion.userCount > 0
                      ? `Notify ${suggestion.userCount} user${suggestion.userCount === 1 ? "" : "s"} currently offline`
                      : "No users are currently offline"}
                  </div>
                )}
                {/* Commented out - "Add someone" option not showing in UI per user request */}
                {/* {suggestion.type === "add" && (
                  <div
                    className="text-xs mt-0.5"
                    style={{
                      color: darkMode ? "#9ca3af" : "#6b7280",
                    }}
                  >
                    Add someone to the chat
                  </div>
                )} */}
                {!suggestion.type && suggestion.email && (
                  <div
                    className="text-xs mt-0.5 truncate"
                    style={{
                      color: darkMode ? "#9ca3af" : "#6b7280",
                    }}
                  >
                    {suggestion.email}
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
