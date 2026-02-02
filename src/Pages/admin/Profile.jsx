import React, { useState, useEffect } from "react";
import { Upload } from "lucide-react";
import { toast } from "react-toastify";
import { useAuth } from "../../store/useAuth";
import { useSocket } from "../../store/hooks/useSocket";
import { userService } from "../../services/userService";
import fileService from "../../services/fileService";
import profileImg from "../../assets/profileimg.jpg";

const Profile = () => {
  // Get user data from Redux store
  const { user } = useAuth();
  const { currentUser } = useSocket();

  // State for inputs
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [avatar, setAvatar] = useState(null); // holds File for pending upload
  const [avatarPreviewUrl, setAvatarPreviewUrl] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // Save profile handler
  const handleSaveProfile = async (e) => {
    e.preventDefault();

    if (loading) {
      toast.warning("Please wait while user data is loading...");
      return;
    }

    try {
      setSaving(true);
      // Get user ID
      let userId = user?._id || user?.id || currentUser?._id || currentUser?.id;

      if (!userId) {
        const storedUser = localStorage.getItem("user");
        if (storedUser) {
          const parsedUser = JSON.parse(storedUser);
          userId = parsedUser._id || parsedUser.id;
        }
      }

      if (!userId) {
        toast.error("Unable to identify user. Please try logging in again.");
        return;
      }

      // Prepare update data
      const updateData = {
        firstName: firstName.trim(),
        lastName: lastName.trim(),
      };

      // Validate required fields
      if (!updateData.firstName) {
        toast.error("First name is required");
        return;
      }

      if (!updateData.lastName) {
        toast.error("Last name is required");
        return;
      }

      // If a new avatar file is selected, upload to S3 first
      if (avatar instanceof File) {
        try {
          const uploaded = await fileService.uploadFile(avatar);
          const uploadedUrl = fileService.getFileUrl(uploaded);
          if (uploadedUrl) {
            updateData.profileImage = uploadedUrl;
          }
        } catch (e) {
          toast.error(e.message || "Failed to upload profile picture.");
          // Continue updating name if provided, do not abort entirely
        }
      }

      // Call update API
      const response = await userService.updateUser(userId, updateData);

      if (response.success) {
        toast.success("Your profile has been updated successfully");
        if (updateData.profileImage) {
          setAvatarPreviewUrl(updateData.profileImage);
        }
        // Update local storage user for immediate UI reflection
        try {
          const stored = localStorage.getItem("user");
          if (stored) {
            const parsed = JSON.parse(stored);
            const updated = {
              ...parsed,
              firstName: updateData.firstName || parsed.firstName,
              lastName: updateData.lastName || parsed.lastName,
              avatar: updateData.profileImage || parsed.avatar,
              userInfo: {
                ...(parsed.userInfo || {}),
                firstName: updateData.firstName || parsed.userInfo?.firstName,
                lastName: updateData.lastName || parsed.userInfo?.lastName,
                profileImage:
                  updateData.profileImage || parsed.userInfo?.profileImage,
              },
            };
            localStorage.setItem("user", JSON.stringify(updated));
          }
        } catch {}
        // Notify sidebar/avatar listeners for immediate refresh
        try {
          window.dispatchEvent(
            new CustomEvent("user-profile-updated", {
              detail: {
                firstName: updateData.firstName,
                lastName: updateData.lastName,
                profileImage: updateData.profileImage,
              },
            })
          );
        } catch {}
        // Clear pending avatar after successful save
        setAvatar(null);
      } else {
        toast.error("Failed to update profile. Please try again.");
      }
    } catch (error) {
      toast.error("Failed to save profile. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  const handleAvatarChange = (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    // Only preview and stage the file for upload; actual upload happens on Save
    try {
      const url = URL.createObjectURL(file);
      setAvatarPreviewUrl(url);
    } catch {}
    setAvatar(file);
  };

  // Fetch and populate user data on component mount
  useEffect(() => {
    const fetchUserData = async () => {
      try {
        setLoading(true);

        // Get user ID from various sources
        let userId =
          user?._id || user?.id || currentUser?._id || currentUser?.id;

        if (!userId) {
          // Try to get from localStorage as fallback
          const storedUser = localStorage.getItem("user");
          if (storedUser) {
            try {
              const parsedUser = JSON.parse(storedUser);
              userId = parsedUser._id || parsedUser.id;
            } catch (error) {
              // Error parsing stored user
            }
          }
        }

        if (!userId) {
          setFirstName("User");
          setLastName("");
          setEmail("user@example.com");
          setLoading(false);
          return;
        }

        // Fetch user dashboard data which includes user info
        const response = await userService.getUserDashboardData(userId);

        if (response.success && response.data) {
          const { user: userData, userInfo } = response.data;

          // Populate form fields with user data
          setFirstName(userInfo?.firstName || userData?.firstName || "");
          setLastName(userInfo?.lastName || userData?.lastName || "");
          setEmail(userInfo?.email || userData?.email || "");

          // Avatar from API (S3 stored URL)
          const apiAvatar =
            userInfo?.profileImage || userData?.userInfo?.profileImage || "";
          if (apiAvatar) setAvatarPreviewUrl(apiAvatar);
        } else {
          // Fallback to Redux store data
          const fallbackUser = user || currentUser;
          setFirstName(fallbackUser?.firstName || "");
          setLastName(fallbackUser?.lastName || "");
          setEmail(fallbackUser?.email || "");
        }
      } catch (error) {
        // Fallback to Redux store data on error
        const fallbackUser = user || currentUser;
        setFirstName(fallbackUser?.firstName || "");
        setLastName(fallbackUser?.lastName || "");
        setEmail(fallbackUser?.email || "");

        toast.error("Failed to load user data. Using cached information.");
      } finally {
        setLoading(false);
      }
    };

    fetchUserData();
  }, [user, currentUser]);

  return (
    <div className="min-h-screen sidebar-bg sidebar-text py-10 px-2 flex justify-center">
      <div className="w-full max-w-3xl space-y-8">
        <h1 className="text-3xl font-bold mb-6 sidebar-text">Profile</h1>

        {/* Profile Section */}
        <section className="sidebar-card-bg sidebar-card-border border rounded-2xl shadow-lg p-8 space-y-6">
          <h2 className="text-xl font-semibold mb-2 sidebar-text">Profile</h2>
          <form className="space-y-6" onSubmit={handleSaveProfile}>
            <div className="flex flex-col sm:flex-row items-center gap-6">
              <div className="flex flex-col items-center gap-2">
                <div className="relative group">
                  {avatarPreviewUrl ? (
                    <img
                      src={avatarPreviewUrl}
                      alt="Avatar Preview"
                      className="w-20 h-20 rounded-full object-cover border-4 border-blue-500 shadow-lg"
                    />
                  ) : (
                    <div className="w-20 h-20 rounded-full border-4 border-blue-500 shadow-lg sidebar-card-bg sidebar-card-border" />
                  )}
                  <label
                    htmlFor="avatar"
                    className="absolute bottom-0 right-0 bg-blue-600 hover:bg-blue-700 text-white p-2 rounded-full shadow-lg cursor-pointer transition-all border-2 border-white"
                  >
                    <Upload className="w-4 h-4" />
                  </label>
                  <input
                    type="file"
                    id="avatar"
                    accept="image/*"
                    onChange={handleAvatarChange}
                    className="hidden"
                  />
                </div>
                <span className="text-xs text-gray-500">
                  Choose a profile picture
                </span>
              </div>
              <div className="flex-1 space-y-4">
                <div>
                  <label className="block text-sm font-medium sidebar-text mb-1">
                    Name
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <input
                      type="text"
                      value={firstName}
                      onChange={(e) => setFirstName(e.target.value)}
                      className="w-full px-4 py-2 rounded-sm border sidebar-card-border sidebar-card-bg sidebar-text focus:outline-none focus:ring-2 focus:ring-blue-500"
                      placeholder={loading ? "Loading..." : "First name"}
                      disabled={loading}
                    />
                    <input
                      type="text"
                      value={lastName}
                      onChange={(e) => setLastName(e.target.value)}
                      className="w-full px-4 py-2 rounded-sm border sidebar-card-border sidebar-card-bg sidebar-text focus:outline-none focus:ring-2 focus:ring-blue-500"
                      placeholder={loading ? "Loading..." : "Last name"}
                      disabled={loading}
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-sm font-medium sidebar-text mb-1">
                    Email
                  </label>
                  <input
                    type="email"
                    value={email}
                    disabled
                    className="w-full px-4 py-2 rounded-sm border sidebar-card-border sidebar-card-bg sidebar-text focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:opacity-60 disabled:cursor-not-allowed"
                    placeholder={loading ? "Loading..." : "Your email"}
                  />
                  <p className="text-xs text-gray-500 mt-1">
                    Email cannot be changed
                  </p>
                </div>
              </div>
            </div>
            <div className="flex justify-end">
              <button
                type="submit"
                disabled={loading || saving}
                className={`flex items-center gap-2 px-6 py-2 rounded-lg font-semibold shadow transition-all focus:outline-none focus:ring-2 focus:ring-blue-400 ${
                  loading || saving
                    ? "bg-gray-400 text-gray-200 cursor-not-allowed"
                    : "bg-gradient-to-tr from-blue-600 to-indigo-500 text-white hover:from-blue-700 hover:to-indigo-600"
                }`}
              >
                <Upload className="w-4 h-4" />
                {loading || saving ? "Saving..." : "Save Profile"}
              </button>
            </div>
          </form>
        </section>
      </div>
    </div>
  );
};

export default Profile;
