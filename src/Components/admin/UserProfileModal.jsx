import React, { useState, useContext } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../../services";
import { useTheme } from "../../store/useTheme";
import { X, User, Settings, Camera, Save, Edit } from "lucide-react";

const UserProfileModal = ({ isOpen, onClose }) => {
  const { getCurrentUser, logout } = useAuth();
  const { darkMode } = useTheme();
  const navigate = useNavigate();
  const currentUser = getCurrentUser();

  // Check if application is running in an iframe
  const isInIframe = window.self !== window.top;

  const [isEditing, setIsEditing] = useState(false);
  const [formData, setFormData] = useState({
    name: currentUser?.name || "",
    email: currentUser?.email || "",
    bio: currentUser?.bio || "",
  });

  if (!isOpen) return null;

  const handleSave = async () => {
    // TODO: Implement save functionality
    setIsEditing(false);
    // You can add API call here to update user profile
  };

  const handleCancel = () => {
    setIsEditing(false);
    setFormData({
      name: currentUser?.name || "",
      email: currentUser?.email || "",
      bio: currentUser?.bio || "",
    });
  };

  const handleLogout = async () => {
    onClose();
    await logout();
  };

  const getUserInitials = (user) => {
    if (!user) return "U";

    // Try to get first name first, then fallback to email
    if (user.firstName) {
      return user.firstName.charAt(0).toUpperCase();
    }

    // Fallback to email if no firstName
    if (user.email) {
      const name = user.email.split("@")[0];
      return name.charAt(0).toUpperCase();
    }

    return "U";
  };

  const getUserDisplayName = (user) => {
    if (!user) return "User";

    // Try to get full name first
    if (user.firstName && user.lastName) {
      return `${user.firstName} ${user.lastName}`;
    }

    // Fallback to first name only
    if (user.firstName) {
      return user.firstName;
    }

    // Fallback to email username
    if (user.email) {
      return user.email.split("@")[0];
    }

    return "User";
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
      <div
        className={`relative w-full max-w-md mx-4 rounded-2xl shadow-2xl border ${
          darkMode
            ? "sidebar-card-bg sidebar-card-border sidebar-text"
            : "bg-white border-gray-200 text-gray-900"
        }`}
      >
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-gray-200 dark:border-gray-700">
          <h2 className="text-xl font-semibold">User Profile</h2>
          <button
            onClick={onClose}
            className={`p-2 rounded-lg hover:bg-sidebar-hover transition-colors ${
              darkMode ? "sidebar-secondary-text" : "text-gray-500"
            }`}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6">
          {/* Avatar Section */}
          <div className="flex flex-col items-center mb-6">
            <div className="relative mb-4">
              <div className="w-20 h-20 rounded-full bg-primary text-white font-semibold text-2xl flex items-center justify-center">
                {currentUser?.avatar ? (
                  <img
                    src={currentUser.avatar}
                    alt="User Avatar"
                    className="w-full h-full rounded-full object-cover"
                  />
                ) : (
                  getUserInitials(currentUser)
                )}
              </div>
              <button
                className={`absolute -bottom-1 -right-1 p-2 rounded-full ${
                  darkMode
                    ? "sidebar-card-bg sidebar-border"
                    : "bg-white border-gray-200"
                } border shadow-lg hover:shadow-xl transition-shadow`}
              >
                <Camera className="w-4 h-4 text-primary" />
              </button>
            </div>
            <h3 className="text-lg font-medium">
              {getUserDisplayName(currentUser)}
            </h3>
            <p
              className={`text-sm ${
                darkMode ? "sidebar-secondary-text" : "text-gray-500"
              }`}
            >
              {currentUser?.email}
            </p>
          </div>

          {/* Form Fields */}
          <div className="space-y-4">
            <div>
              <label
                className={`block text-sm font-medium mb-2 ${
                  darkMode ? "sidebar-text" : "text-gray-700"
                }`}
              >
                Full Name
              </label>
              <input
                type="text"
                value={formData.name}
                onChange={(e) =>
                  setFormData({ ...formData, name: e.target.value })
                }
                disabled={!isEditing}
                className={`w-full px-3 py-2 rounded-lg border focus:outline-none focus:ring-2 focus:ring-primary transition-colors ${
                  isEditing
                    ? darkMode
                      ? "sidebar-input border-sidebar-border"
                      : "border-gray-300 focus:border-primary"
                    : darkMode
                    ? "sidebar-bg sidebar-border sidebar-secondary-text"
                    : "bg-gray-100 border-gray-200 text-gray-500"
                }`}
                placeholder="Enter your full name"
              />
            </div>

            <div>
              <label
                className={`block text-sm font-medium mb-2 ${
                  darkMode ? "sidebar-text" : "text-gray-700"
                }`}
              >
                Email
              </label>
              <input
                type="email"
                value={formData.email}
                onChange={(e) =>
                  setFormData({ ...formData, email: e.target.value })
                }
                disabled={!isEditing}
                className={`w-full px-3 py-2 rounded-lg border focus:outline-none focus:ring-2 focus:ring-primary transition-colors ${
                  isEditing
                    ? darkMode
                      ? "sidebar-input border-sidebar-border"
                      : "border-gray-300 focus:border-primary"
                    : darkMode
                    ? "sidebar-bg sidebar-border sidebar-secondary-text"
                    : "bg-gray-100 border-gray-200 text-gray-500"
                }`}
                placeholder="Enter your email"
              />
            </div>

            <div>
              <label
                className={`block text-sm font-medium mb-2 ${
                  darkMode ? "sidebar-text" : "text-gray-700"
                }`}
              >
                Bio
              </label>
              <textarea
                value={formData.bio}
                onChange={(e) =>
                  setFormData({ ...formData, bio: e.target.value })
                }
                disabled={!isEditing}
                rows={3}
                className={`w-full px-3 py-2 rounded-lg border focus:outline-none focus:ring-2 focus:ring-primary transition-colors resize-none ${
                  isEditing
                    ? darkMode
                      ? "sidebar-input border-sidebar-border"
                      : "border-gray-300 focus:border-primary"
                    : darkMode
                    ? "sidebar-bg sidebar-border sidebar-secondary-text"
                    : "bg-gray-100 border-gray-200 text-gray-500"
                }`}
                placeholder="Tell us about yourself..."
              />
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between p-6 border-t border-gray-200 dark:border-gray-700">
          {!isInIframe && (
          <button
            onClick={handleLogout}
            className="flex items-center px-4 py-2 text-sm text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg transition-colors"
          >
            <User className="w-4 h-4 mr-2" />
            Logout
          </button>
          )}

          <div className="flex items-center space-x-3">
            {isEditing ? (
              <>
                <button
                  onClick={handleCancel}
                  className={`px-4 py-2 text-sm rounded-lg transition-colors ${
                    darkMode
                      ? "sidebar-text hover:bg-sidebar-hover"
                      : "text-gray-700 hover:bg-gray-100"
                  }`}
                >
                  Cancel
                </button>
                <button
                  onClick={handleSave}
                  className="flex items-center px-4 py-2 text-sm bg-primary text-white rounded-lg hover:bg-primary/90 transition-colors"
                >
                  <Save className="w-4 h-4 mr-2" />
                  Save
                </button>
              </>
            ) : (
              <button
                onClick={() => setIsEditing(true)}
                className={`flex items-center px-4 py-2 text-sm rounded-lg transition-colors ${
                  darkMode
                    ? "sidebar-text hover:bg-sidebar-hover"
                    : "text-gray-700 hover:bg-gray-100"
                }`}
              >
                <Edit className="w-4 h-4 mr-2" />
                Edit Profile
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default UserProfileModal;
