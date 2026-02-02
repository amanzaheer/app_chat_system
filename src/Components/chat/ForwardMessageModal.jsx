import React, { useEffect, useMemo, useRef, useState } from "react";
import { userService } from "../../services/userService";
import { toast } from "react-toastify";

export default function ForwardMessageModal({
  open,
  onClose,
  message,
  onForward,
  allUsers = [],
}) {
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState([]); // array of user objects
  const [searchResults, setSearchResults] = useState([]);
  const [loadingUsers, setLoadingUsers] = useState(false);
  const inputRef = useRef(null);
  const dropdownRef = useRef(null);

  // Determine current logged-in user to exclude from suggestions
  const currentUserId = useMemo(() => {
    try {
      const u = JSON.parse(localStorage.getItem("user") || "{}");
      return u?._id || u?.id || null;
    } catch {
      return null;
    }
  }, []);

  // Transform helper for user results (same as ChatWindow)
  const transformUsers = (usersArray) =>
    (usersArray || []).map((user) => ({
      _id: user._id || user.id,
      id: user._id || user.id,
      username:
        `${user.userInfo?.firstName || ""} ${
          user.userInfo?.lastName || ""
        }`.trim() || user.email,
      firstName: user.userInfo?.firstName || "",
      lastName: user.userInfo?.lastName || "",
      email: user.email,
      initials:
        (
          user.userInfo?.firstName?.[0] ||
          user.userInfo?.lastName?.[0] ||
          user.email?.[0]
        )?.toUpperCase?.() || "U",
      avatar: user.userInfo?.profileImage || null,
      status: user.status || "Active",
    }));

  useEffect(() => {
    if (open) {
      setQuery("");
      setSearchResults([]);
      setLoadingUsers(false);
      // keep previously selected when reopening in same session
      setTimeout(() => inputRef.current?.focus(), 50);
    }
  }, [open]);

  // Debounced API call - triggers after user stops typing for 300ms
  useEffect(() => {
    const q = query.trim();

    // Clear results immediately if query is empty
    if (q.length === 0) {
      setSearchResults([]);
      setLoadingUsers(false);
      return;
    }

    // Debounce: wait 300ms after user stops typing before making API call
    const debounceTimer = setTimeout(async () => {
      // Only set loading when we're actually about to make the API call
      setLoadingUsers(true);

      try {
        // Server-side search
        const response = await userService.searchUsers(q);
        // console.log("📡 ForwardMessageModal search API response:", response);

        // Extract users from the response - handle multiple possible response structures
        let usersArray = [];

        if (response) {
          if (Array.isArray(response)) {
            usersArray = response;
          } else if (response.success && Array.isArray(response.message)) {
            usersArray = response.message;
          } else if (response.success && Array.isArray(response.data)) {
            usersArray = response.data;
          } else if (Array.isArray(response.data)) {
            usersArray = response.data;
          } else if (Array.isArray(response.message)) {
            usersArray = response.message;
          } else if (response.data && Array.isArray(response.data.message)) {
            usersArray = response.data.message;
          } else if (response.data && Array.isArray(response.data.data)) {
            usersArray = response.data.data;
          }
        }

        // console.log("📡 Extracted users array:", usersArray.length, "users");

        let transformed = transformUsers(usersArray);

        // Filter out current user and already selected recipients
        const selectedIds = new Set(selected.map((u) => u._id || u.id));
        transformed = transformed.filter((u) => {
          const id = u._id || u.id;
          if (!id) return false;
          // Exclude current user and already selected recipients
          if ((currentUserId && id === currentUserId) || selectedIds.has(id)) {
            return false;
          }
          return true;
        });

        // console.log(
        //   "✅ Transformed search results:",
        //   transformed.length,
        //   "users"
        // );
        setSearchResults(transformed);
      } catch (error) {
        console.error("❌ Failed to search users:", error);
        toast.error("Failed to search users");
        setSearchResults([]);
      } finally {
        setLoadingUsers(false);
      }
    }, 300); // 300ms debounce delay

    // Cleanup: cancel the API call if user continues typing
    return () => {
      clearTimeout(debounceTimer);
    };
  }, [query, selected, currentUserId]);

  // Use searchResults for filtered users
  const filteredUsers = useMemo(() => {
    return searchResults;
  }, [searchResults]);

  const removeRecipient = (id) => {
    setSelected((prev) => prev.filter((u) => (u._id || u.id) !== id));
  };

  const addRecipient = (user) => {
    const id = user._id || user.id;
    setSelected((prev) =>
      prev.some((u) => (u._id || u.id) === id) ? prev : [...prev, user]
    );
    setQuery("");
    inputRef.current?.focus();
  };

  const canForward = selected.length > 0;

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      <div className="absolute inset-0 bg-black/40" onClick={onClose} />
      <div className="relative z-10 w-full max-w-2xl sidebar-bg sidebar-border border rounded-xl shadow-2xl">
        <div className="px-6 py-4 border-b sidebar-border">
          <h2 className="text-lg font-semibold sidebar-text">
            Forward this message
          </h2>
          <p className="text-sm sidebar-secondary-text mt-1">
            You can forward to any chat or channel.
          </p>
        </div>

        <div className="px-6 py-4 space-y-5">
          <div className="relative">
            <label className="block text-sm font-medium sidebar-secondary-text mb-1">
              Add recipients *
            </label>
            <div className="flex items-center flex-wrap gap-2 sidebar-input sidebar-border border rounded px-2 py-1">
              {selected.map((u) => (
                <span
                  key={u._id || u.id}
                  className="flex items-center gap-2 px-2 py-1 rounded-full bg-sidebar-hover sidebar-text text-sm"
                >
                  {(u.firstName && u.lastName
                    ? `${u.firstName} ${u.lastName}`
                    : u.firstName || u.username || u.email || "User"
                  ).trim()}
                  <button
                    className="text-xs sidebar-secondary-text"
                    onClick={() => removeRecipient(u._id || u.id)}
                  >
                    ×
                  </button>
                </span>
              ))}
              <input
                ref={inputRef}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                className="flex-1 bg-transparent outline-none py-1 text-sm sidebar-text"
                placeholder="Enter name or email"
              />
            </div>
            {/* Floating suggestions dropdown - scrollable box with max height */}
            {query.trim() && (
              <div
                ref={dropdownRef}
                className="absolute left-0 right-0 mt-1 rounded-lg border sidebar-border sidebar-card-bg shadow-xl z-20 overflow-hidden"
              >
                {/* Scrollable container - shows ~3 users initially, rest scrollable */}
                <div className="max-h-[12rem] overflow-y-auto">
                  {loadingUsers ? (
                    // Skeleton loaders while searching
                    <>
                      {[1, 2, 3].map((index) => (
                        <div
                          key={`skeleton-${index}`}
                          className="w-full px-3 py-2 flex items-center gap-3 animate-pulse"
                        >
                          <div className="w-8 h-8 rounded-full bg-gray-300 dark:bg-gray-700 flex-shrink-0"></div>
                          <div className="flex-1 min-w-0 space-y-2">
                            <div className="h-4 w-3/4 bg-gray-300 dark:bg-gray-700 rounded"></div>
                            <div className="h-3 w-1/2 bg-gray-300 dark:bg-gray-700 rounded"></div>
                          </div>
                        </div>
                      ))}
                    </>
                  ) : filteredUsers.length === 0 ? (
                    <div className="px-3 py-2 text-sm sidebar-secondary-text">
                      No matches found
                    </div>
                  ) : (
                    filteredUsers.map((u, idx) => (
                      <button
                        key={u._id || u.id}
                        className={`w-full flex items-center gap-3 px-3 py-2 text-left hover:bg-sidebar-hover transition-colors ${
                          idx !== filteredUsers.length - 1
                            ? "border-b sidebar-border"
                            : ""
                        }`}
                        onClick={() => addRecipient(u)}
                      >
                        <div className="w-8 h-8 rounded-full bg-gradient-to-br from-blue-500 to-blue-600 text-white flex items-center justify-center text-sm font-medium flex-shrink-0">
                          {(
                            u.firstName ||
                            u.lastName ||
                            u.username ||
                            u.email ||
                            "U"
                          )
                            .charAt(0)
                            .toUpperCase()}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="text-sm sidebar-text font-medium truncate">
                            {(u.firstName && u.lastName
                              ? `${u.firstName} ${u.lastName}`
                              : u.firstName ||
                                u.lastName ||
                                u.username ||
                                u.email ||
                                "User"
                            ).trim()}
                          </div>
                          {u.email && (
                            <div className="text-xs sidebar-secondary-text truncate">
                              {u.email}
                            </div>
                          )}
                        </div>
                      </button>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>

          <div>
            <label className="block text-sm font-medium sidebar-secondary-text mb-1">
              Message preview
            </label>
            <div className="rounded-lg border sidebar-border p-3 bg-gray-100 dark:bg-gray-800">
              <div className="text-xs sidebar-secondary-text mb-1">
                {message?.senderName} ·{" "}
                {new Date(message?.timestamp || Date.now()).toLocaleString()}
              </div>
              <div className="text-sm sidebar-text">
                {message?.text || message?.message || "Message"}
              </div>
            </div>
          </div>
        </div>

        <div className="px-6 py-4 border-t sidebar-border flex justify-end gap-3">
          <button
            className="px-4 py-2 rounded sidebar-border border sidebar-text hover:bg-sidebar-hover"
            onClick={onClose}
          >
            Cancel
          </button>
          <button
            className={`px-4 py-2 rounded ${
              canForward
                ? "bg-blue-600 text-white hover:bg-blue-700"
                : "bg-gray-500/40 text-white/50"
            }`}
            disabled={!canForward}
            onClick={() => onForward(selected)}
          >
            Forward
          </button>
        </div>
      </div>
    </div>
  );
}
