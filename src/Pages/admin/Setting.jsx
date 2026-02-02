import React, { useState } from "react";
import { Sun, Moon } from "lucide-react";
import { toast } from "react-toastify";
import { useTheme } from "../../store/useTheme";

const Setting = () => {
  // Get theme from Redux store
  const { darkMode, toggleTheme } = useTheme();

  // State for toggles and inputs
  const [notifications, setNotifications] = useState(true);
  const [sound, setSound] = useState(true);
  const [messagePreview, setMessagePreview] = useState(true);
  const [lastSeen, setLastSeen] = useState(true);
  const [readReceipts, setReadReceipts] = useState(true);
  const [language, setLanguage] = useState("en");

  // Theme toggle handler
  const handleThemeToggle = () => {
    toggleTheme();
    toast.success(
      darkMode ? "Switched to light theme" : "Switched to dark theme"
    );
  };

  // Toggle handlers with toast notifications
  const handleNotificationToggle = () => {
    setNotifications(!notifications);
    toast.success(
      notifications ? "Notifications disabled" : "Notifications enabled"
    );
  };

  const handleSoundToggle = () => {
    setSound(!sound);
    toast.success(sound ? "Sound disabled" : "Sound enabled");
  };

  const handleMessagePreviewToggle = () => {
    setMessagePreview(!messagePreview);
    toast.success(
      messagePreview ? "Message preview disabled" : "Message preview enabled"
    );
  };

  const handleLastSeenToggle = () => {
    setLastSeen(!lastSeen);
    toast.success(lastSeen ? "Last seen hidden" : "Last seen shown");
  };

  const handleReadReceiptsToggle = () => {
    setReadReceipts(!readReceipts);
    toast.success(
      readReceipts ? "Read receipts disabled" : "Read receipts enabled"
    );
  };

  const handleChangePassword = () => {
    // TODO: Implement change password
    toast.info("Change password functionality coming soon!");
  };

  const handleDeleteAccount = () => {
    // TODO: Implement delete account
    if (
      window.confirm(
        "Are you sure you want to delete your account? This action cannot be undone."
      )
    ) {
      toast.success("Account deleted successfully!");
    }
  };

  // Toggle switch component
  const Toggle = ({ checked, onChange, label, icon }) => (
    <label className="flex items-center gap-3 cursor-pointer select-none">
      {icon && <span className="text-xl">{icon}</span>}
      <span className="font-medium sidebar-text">{label}</span>
      <span className="relative inline-block w-12 h-7 align-middle select-none">
        <input
          type="checkbox"
          checked={checked}
          onChange={onChange}
          className="sr-only peer"
        />
        <span
          className={`block w-12 h-7 rounded-full transition-colors duration-300 border sidebar-card-border
            ${checked ? "bg-blue-600" : "bg-gray-300 dark:bg-gray-700"}`}
        ></span>
        <span
          className={`dot absolute left-1 top-1 w-5 h-5 rounded-full bg-white shadow transition-transform duration-300
            ${checked ? "translate-x-5" : ""}`}
        ></span>
      </span>
    </label>
  );

  return (
    <div className="min-h-screen sidebar-bg sidebar-text py-10 px-2 flex justify-center">
      <div className="w-full max-w-3xl space-y-8">
        <h1 className="text-3xl font-bold mb-6 sidebar-text">Settings</h1>

        {/* Theme Section */}
        <section className="sidebar-card-bg sidebar-card-border border rounded-2xl shadow-lg p-8 flex items-center justify-between">
          <div>
            <h2 className="text-xl font-semibold sidebar-text">Theme</h2>
            <p className="text-sm sidebar-secondary-text">
              Switch between light and dark mode.
            </p>
          </div>
          <Toggle
            checked={darkMode}
            onChange={handleThemeToggle}
            label={darkMode ? "Dark" : "Light"}
            icon={
              darkMode ? (
                <Moon className="text-yellow-400" />
              ) : (
                <Sun className="text-blue-500" />
              )
            }
          />
        </section>

        {/* Notifications Section */}
        <section className="sidebar-card-bg sidebar-card-border border rounded-2xl shadow-lg p-8 space-y-4">
          <h2 className="text-xl font-semibold mb-2 sidebar-text">
            Notifications
          </h2>
          <div className="flex flex-col gap-4">
            <Toggle
              checked={notifications}
              onChange={handleNotificationToggle}
              label="Enable Notifications"
            />
            <Toggle
              checked={sound}
              onChange={handleSoundToggle}
              label="Sound"
            />
            <Toggle
              checked={messagePreview}
              onChange={handleMessagePreviewToggle}
              label="Message Preview"
            />
          </div>
        </section>

        {/* Privacy Section */}
        <section className="sidebar-card-bg sidebar-card-border border rounded-2xl shadow-lg p-8 space-y-4">
          <h2 className="text-xl font-semibold mb-2 sidebar-text">Privacy</h2>
          <div className="flex flex-col gap-4">
            <Toggle
              checked={lastSeen}
              onChange={handleLastSeenToggle}
              label="Show Last Seen"
            />
            <Toggle
              checked={readReceipts}
              onChange={handleReadReceiptsToggle}
              label="Read Receipts"
            />
          </div>
        </section>

        {/* Account Section */}
        <section className="sidebar-card-bg sidebar-card-border border rounded-2xl shadow-lg p-8 space-y-4">
          <h2 className="text-xl font-semibold mb-2 sidebar-text">Account</h2>
          <div className="flex flex-wrap gap-4">
            <button
              onClick={handleChangePassword}
              className="bg-yellow-500 text-white px-5 py-2 rounded-lg font-semibold shadow hover:bg-yellow-600 transition-all focus:outline-none focus:ring-2 focus:ring-yellow-400"
            >
              Change Password
            </button>
            <button
              onClick={handleDeleteAccount}
              className="bg-red-600 text-white px-5 py-2 rounded-lg font-semibold shadow hover:bg-red-700 transition-all focus:outline-none focus:ring-2 focus:ring-red-400"
            >
              Delete Account
            </button>
          </div>
        </section>

        {/* Language Section */}
        <section className="sidebar-card-bg sidebar-card-border border rounded-2xl shadow-lg p-8 flex items-center justify-between">
          <div>
            <h2 className="text-xl font-semibold sidebar-text">Language</h2>
            <p className="text-sm sidebar-secondary-text">
              Select your preferred language.
            </p>
          </div>
          <select
            value={language}
            onChange={(e) => setLanguage(e.target.value)}
            className="border sidebar-card-border rounded-lg px-4 py-2 sidebar-card-bg sidebar-text focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="en">English</option>
            <option value="es">Spanish</option>
            <option value="fr">French</option>
            <option value="de">German</option>
            <option value="zh">Chinese</option>
          </select>
        </section>

        {/* About Section */}
        <section className="sidebar-card-bg sidebar-card-border border rounded-2xl shadow-lg p-8">
          <h2 className="text-xl font-semibold mb-2 sidebar-text">About</h2>
          <p className="text-sm sidebar-secondary-text">
            ReplyWay ChatApp v1.0.0
          </p>
          <p className="text-sm sidebar-secondary-text">
            For support, contact{" "}
            <a
              href="mailto:support@replyway.com"
              className="text-blue-500 underline hover:text-blue-700"
            >
              support@replyway.com
            </a>
          </p>
          <p className="text-sm sidebar-secondary-text mt-2">
            By using this app, you agree to our{" "}
            <a href="#" className="text-blue-500 underline hover:text-blue-700">
              Terms of Service
            </a>{" "}
            and{" "}
            <a href="#" className="text-blue-500 underline hover:text-blue-700">
              Privacy Policy
            </a>
            .
          </p>
        </section>
      </div>
    </div>
  );
};

export default Setting;
