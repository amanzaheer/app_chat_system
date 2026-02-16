import React, { useState, useRef, useEffect, useContext } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../../services";
import { useTheme } from "../../store/useTheme";
import { LogOut, User, Settings } from "lucide-react";
import { userService } from "../../services/userService";
import ImageAvatar from "../ui/ImageAvatar";
import usePermissions from "../../lib/userPermission";
const UserProfile = () => {
  const { getCurrentUser, logout, isAuthenticated } = useAuth();
  const { darkMode } = useTheme();
  const navigate = useNavigate();
  const { hasPermission } = usePermissions();
  const [showDropdown, setShowDropdown] = useState(false);
  const dropdownRef = useRef(null);
  const isInIframe = window.self !== window.top;
  const [currentUser, setCurrentUser] = useState(getCurrentUser());
  const [profileName, setProfileName] = useState("");
  const [profileAvatarUrl, setProfileAvatarUrl] = useState("");
  useEffect(() => {
    const updateUser = () => {
      try {
        const user = getCurrentUser();
        setCurrentUser(user);
      } catch {}
    };

    updateUser();
    const onAuthChanged = () => updateUser();
    const onProfileUpdated = (e) => {
      const { profileImage } = e.detail || {};
      if (profileImage) setProfileAvatarUrl(profileImage);
      updateUser();
    };
    window.addEventListener("auth-changed", onAuthChanged);
    window.addEventListener("user-profile-updated", onProfileUpdated);
    return () => {
      window.removeEventListener("auth-changed", onAuthChanged);
      window.removeEventListener("user-profile-updated", onProfileUpdated);
    };
  }, [getCurrentUser]);
  useEffect(() => {
    const toTitleCase = (value) => {
      if (typeof value !== "string") return value;
      return value
        .split(" ")
        .filter(Boolean)
        .map((w) => (w[0] ? w[0].toUpperCase() + w.slice(1).toLowerCase() : w))
        .join(" ");
    };

    const loadFromApiIfNeeded = async () => {
      try {
        const id = currentUser?._id || currentUser?.id;
        if (!id) return;
        const resp = await userService.getUserDashboardData(id);
        const first = resp?.data?.userInfo?.firstName || "";
        const last = resp?.data?.userInfo?.lastName || "";
        const avatar =
          resp?.data?.userInfo?.profileImage ||
          resp?.data?.user?.userInfo?.profileImage ||
          "";
        const composed = `${first} ${last}`.trim();
        if (composed) setProfileName(toTitleCase(composed));
        if (avatar) setProfileAvatarUrl(avatar);
      } catch {}
    };
    const localName = `${currentUser?.firstName || ""} ${
      currentUser?.lastName || ""
    }`.trim();
    if (localName) setProfileName(toTitleCase(localName));
    const localAvatar =
      currentUser?.userInfo?.profileImage || currentUser?.avatar || "";
    if (localAvatar) setProfileAvatarUrl(localAvatar);
    if (!localName || !localAvatar) {
      loadFromApiIfNeeded();
    }
  }, [currentUser]);
  useEffect(() => {
    const handler = (e) => {
      const { firstName, lastName, profileImage } = e.detail || {};
      if (firstName || lastName) {
        const composed = `${firstName || ""} ${lastName || ""}`.trim();
        if (composed) setProfileName(composed);
      }
      if (profileImage) {
        const busted = `${profileImage}${
          profileImage.includes("?") ? "&" : "?"
        }v=${Date.now()}`;
        setProfileAvatarUrl(busted);
      }
    };
    window.addEventListener("user-profile-updated", handler);
    return () => window.removeEventListener("user-profile-updated", handler);
  }, []);
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setShowDropdown(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, []);
  const handleLogout = async () => {
    setShowDropdown(false);
    await logout();
  };
  const toggleDropdown = () => {
    setShowDropdown(!showDropdown);
  };
  if (!isAuthenticated || !currentUser) {
    return null;
  }
  const getUserInitials = (user) => {
    if (!user) {
      return "U";
    }
    const nameForInitial = (profileName || user.firstName || "").trim();
    if (nameForInitial) {
      const initial = nameForInitial.charAt(0).toUpperCase();
      return initial;
    }
    if (user.email) {
      const name = user.email.split("@")[0];
      const initial = name.charAt(0).toUpperCase();
      return initial;
    }
    return "U";
  };

  const getUserDisplayName = (user) => {
    if (!user) return "User";

    if (
      (profileName && profileName.trim() !== "") ||
      (user.firstName &&
        user.firstName.trim() !== "" &&
        user.lastName &&
        user.lastName.trim() !== "")
    ) {
      return profileName || `${user.firstName} ${user.lastName}`;
    }

    if (
      (profileName && profileName.trim() !== "") ||
      (user.firstName && user.firstName.trim() !== "")
    ) {
      return profileName || user.firstName;
    }

    if (user.email) {
      return user.email.split("@")[0];
    }

    return "User";
  };

  return (
    <div className="relative" ref={dropdownRef}>
      <button
        onClick={toggleDropdown}
        className="flex items-center justify-center w-8 h-8 rounded-full bg-primary text-white font-semibold text-sm hover:bg-primary/90 transition-colors duration-200 focus:outline-none focus:ring-2 focus:ring-primary/50"
        title={getUserDisplayName(currentUser) || "User Profile"}
      >
        {profileAvatarUrl || currentUser.avatar ? (
          <ImageAvatar
            src={profileAvatarUrl || currentUser.avatar}
            alt="User Avatar"
            size={32}
            className=""
            fallbackInitial={getUserInitials(currentUser)}
            priority
          />
        ) : (
          getUserInitials(currentUser)
        )}
      </button>

      {showDropdown && (
        <div className="absolute bottom-full left-[100px] transform -translate-x-1/2 mb-2 w-48 rounded-lg shadow-lg border sidebar-bg sidebar-border sidebar-text z-50">
          <div className="absolute top-full left-1/2 transform -translate-x-1/2 w-0 h-0 border-l-4 border-r-4 border-t-4 border-transparent dark:border-t-[hsl(var(--background))] border-t-white" />

          <div className="px-4 py-3 border-b sidebar-border">
            <p className="text-sm font-medium sidebar-text">
              {getUserDisplayName(currentUser)}
            </p>
            <p className="text-xs sidebar-secondary-text truncate">
              {currentUser.email}
            </p>
          </div>

          <div className="py-1">
            {hasPermission("profile") && (
              <button
                onClick={() => {
                  setShowDropdown(false);
                  navigate("/profile");
                }}
                className="w-full flex items-center px-4 py-2 text-sm sidebar-hover transition-colors duration-150 sidebar-text"
              >
                <User className="w-4 h-4 mr-3" />
                Profile
              </button>
            )}

            {hasPermission("settings") && (
              <button
                onClick={() => {
                  setShowDropdown(false);
                  navigate("/setting", { replace: false });
                }}
                className="w-full flex items-center px-4 py-2 text-sm sidebar-hover transition-colors duration-150 sidebar-text"
              >
                <Settings className="w-4 h-4 mr-3" />
                Settings
              </button>
            )}

            {!isInIframe && (hasPermission("profile") || hasPermission("settings")) && (
              <hr className="my-1 sidebar-border" />
            )}

            {!isInIframe && (
            <button
              onClick={handleLogout}
              className="w-full flex items-center px-4 py-2 text-sm hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors duration-150 text-red-600 dark:text-red-400"
            >
              <LogOut className="w-4 h-4 mr-3" />
              Logout
            </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default UserProfile;
