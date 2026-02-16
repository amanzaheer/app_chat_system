import React, { useEffect, useMemo, useRef, useState } from "react";
import { userService } from "../../services/userService";
import { toast } from "react-toastify";
import { X, Check, Loader2 } from "lucide-react";
import ImageAvatar from "../ui/ImageAvatar";

export default function AddPeopleModal({
  open,
  onClose,
  chatHeadId,
  currentUserId,
  existingUserIds = [], 
  onSuccess,
}) {
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState([]); 
  const [searchResults, setSearchResults] = useState([]);
  const [loadingUsers, setLoadingUsers] = useState(false);
  const [adding, setAdding] = useState(false);
  const [chatHistoryOption, setChatHistoryOption] = useState("dont_include");
  const inputRef = useRef(null);
  const dropdownRef = useRef(null);
  const modalRef = useRef(null);

 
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
      setSelected([]);
      setLoadingUsers(false);
      setChatHistoryOption("dont_include");
      setTimeout(() => inputRef.current?.focus(), 50);
    }
  }, [open]);


  useEffect(() => {
    const q = query.trim();

   
    if (q.length === 0) {
      setSearchResults([]);
      setLoadingUsers(false);
      return;
    }

    
    const debounceTimer = setTimeout(async () => {
      setLoadingUsers(true);

      try {
        
        const response = await userService.searchUsers(q);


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

        let transformed = transformUsers(usersArray);

       
        const existingIds = new Set(existingUserIds);
        const selectedIds = new Set(selected.map((u) => u._id || u.id));
        transformed = transformed.filter((u) => {
          const id = u._id || u.id;
          if (!id) return false;
       
          if (
            (currentUserId && id === currentUserId) ||
            existingIds.has(id) ||
            selectedIds.has(id)
          ) {
            return false;
          }
          return true;
        });

        setSearchResults(transformed);
      } catch (error) {
        console.error("Failed to search users:", error);
        toast.error("Failed to search users");
        setSearchResults([]);
      } finally {
        setLoadingUsers(false);
      }
    }, 300);

    return () => {
      clearTimeout(debounceTimer);
    };
  }, [query, selected, currentUserId, existingUserIds]);

  const filteredUsers = useMemo(() => {
    return searchResults;
  }, [searchResults]);

  const removeUser = (id) => {
    setSelected((prev) => prev.filter((u) => (u._id || u.id) !== id));
  };

  const toggleUser = (user) => {
    const id = user._id || user.id;
    setSelected((prev) => {
      const isSelected = prev.some((u) => (u._id || u.id) === id);
      if (isSelected) {
        return prev.filter((u) => (u._id || u.id) !== id);
      } else {
      
        setQuery("");
        return [...prev, user];
      }
    });
  };

  const isUserSelected = (userId) => {
    return selected.some((u) => (u._id || u.id) === userId);
  };

  const getUserDisplayName = (user) => {
    if (user.firstName && user.lastName) {
      return `${user.firstName} ${user.lastName}`.trim();
    }
    return (
      user.firstName || user.lastName || user.username || user.email || "User"
    );
  };

  const getUserInitials = (user) => {
    const name = getUserDisplayName(user);
    const parts = name.split(" ");
    if (parts.length >= 2) {
      return (parts[0][0] || "") + (parts[1][0] || "");
    }
    return name[0] || "U";
  };

  const handleAdd = async () => {
    if (selected.length === 0) {
      toast.error("Please select at least one user");
      return;
    }

    setAdding(true);
    try {
      const userIds = selected.map((u) => u._id || u.id).filter(Boolean);
     
      const chatHistory =
        chatHistoryOption === "include_all" ? "true" : "false";


      const user = JSON.parse(localStorage.getItem("user") || "{}");
      const currentUserId = user._id || user.id;

      if (!currentUserId) {
        toast.error("User not found. Please log in again.");
        setAdding(false);
        return;
      }

 
      const socketService = (await import("../../services/socketService"))
        .default;

      if (!socketService.socket || !socketService.socket.connected) {
        toast.error("Connection error. Please try again.");
        setAdding(false);
        return;
      }


      const successHandler = (data) => {
        if (data.status) {
          toast.success(
            `${selected.length} user${
              selected.length > 1 ? "s" : ""
            } added successfully`
          );

      
          window.dispatchEvent(
            new CustomEvent("refresh-messages", {
              detail: { chatHeadId },
            })
          );

          window.dispatchEvent(new Event("chat-list-updated"));

          if (onSuccess) {
            onSuccess();
          }
          onClose();
        }
        if (socketService.socket) {
          socketService.socket.off("people_added_to_group", successHandler);
          socketService.socket.off("group_update_error", errorHandler);
        }
        setAdding(false);
      };

      const errorHandler = (errorData) => {
        const errorMessage =
          errorData?.message || "Failed to add users to group";
        toast.error(errorMessage);

       
        if (socketService.socket) {
          socketService.socket.off("people_added_to_group", successHandler);
          socketService.socket.off("group_update_error", errorHandler);
        }
        setAdding(false);
      };
      socketService.socket.once("people_added_to_group", successHandler);
      socketService.socket.once("group_update_error", errorHandler);

      socketService.socket.emit("add_people_to_group", {
        chatHeadId,
        users: userIds,
        chatHistory,
        userId: currentUserId,
      });
    } catch (error) {
      console.error("Failed to add people:", error);
      toast.error(error.message || "Failed to add users");
      setAdding(false);
    }
  };
  useEffect(() => {
    if (!open) return;

    const handleClickOutside = (event) => {
    
      if (
        (modalRef.current && modalRef.current.contains(event.target)) ||
        (dropdownRef.current && dropdownRef.current.contains(event.target))
      ) {
        return;
      }
      onClose();
    };

    const timeoutId = setTimeout(() => {
      document.addEventListener("mousedown", handleClickOutside);
    }, 100);

    return () => {
      clearTimeout(timeoutId);
      document.removeEventListener("mousedown", handleClickOutside);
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

  const canAdd = selected.length > 0 && !adding;

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center">
      <div className="absolute inset-0 bg-black/40" onClick={onClose} />
      <div
        ref={modalRef}
        className="relative z-10 w-full max-w-md sidebar-bg sidebar-border border rounded-xl shadow-2xl"
        onClick={(e) => {
        
          e.stopPropagation();
        }}
        onMouseDown={(e) => {
        
          e.stopPropagation();
        }}
      >
        <div className="px-6 py-4 border-b sidebar-border flex items-center justify-between">
          <h2 className="text-lg font-semibold sidebar-text">Add People</h2>
          <button
            onClick={onClose}
            className="p-1 rounded-full hover:bg-sidebar-hover transition sidebar-secondary-text"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="px-6 py-4 space-y-4">
         
          <div className="relative">
            <label className="block text-sm font-medium sidebar-secondary-text mb-1">
              Enter name or email
            </label>
           
            <div className="flex items-center flex-wrap gap-2 sidebar-input sidebar-border border rounded-lg px-2 py-1 min-h-[42px]">
              {selected.map((u) => (
                <span
                  key={u._id || u.id}
                  className="flex items-center gap-1 px-2 py-1 rounded bg-blue-100 dark:bg-blue-900/40 text-blue-800 dark:text-blue-200 font-medium text-sm shadow-sm border border-blue-200 dark:border-blue-800"
                >
                  {getUserDisplayName(u)}
                  <button
                    className="ml-1 text-blue-800 dark:text-blue-200 hover:text-blue-900 dark:hover:text-blue-100 transition font-semibold"
                    onClick={(e) => {
                      e.stopPropagation();
                      removeUser(u._id || u.id);
                    }}
                  >
                    ×
                  </button>
                </span>
              ))}
              <input
                ref={inputRef}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => {
                 
                  if (
                    e.key === "Backspace" &&
                    query === "" &&
                    selected.length > 0
                  ) {
                    e.preventDefault();
                    const lastUser = selected[selected.length - 1];
                    removeUser(lastUser._id || lastUser.id);
                  }
                }}
                className="flex-1 bg-transparent outline-none py-1 text-sm sidebar-text min-w-[200px]"
                placeholder="Enter name or email"
              />
            </div>

         
            {query.trim() && (
              <div
                ref={dropdownRef}
                className="absolute left-0 right-0 mt-1 rounded-lg border sidebar-border sidebar-card-bg shadow-xl z-20 overflow-hidden"
                onClick={(e) => {
               
                  e.stopPropagation();
                }}
                onMouseDown={(e) => {
              
                  e.stopPropagation();
                }}
              >
               
                <div className="max-h-[12rem] overflow-y-auto">
                  {loadingUsers ? (
                    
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
                    filteredUsers.map((u, idx) => {
                      const userId = u._id || u.id;
                      const isSelected = isUserSelected(userId);
                      return (
                        <button
                          key={userId}
                          className={`w-full flex items-center gap-3 px-3 py-2 text-left hover:bg-sidebar-hover transition-colors ${
                            idx !== filteredUsers.length - 1
                              ? "border-b sidebar-border"
                              : ""
                          }`}
                          onClick={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            toggleUser(u);
                          }}
                        >
                          {/* Checkbox */}
                          <div className="flex-shrink-0">
                            <div
                              className={`w-5 h-5 rounded border-2 flex items-center justify-center transition-colors ${
                                isSelected
                                  ? "bg-primary border-primary"
                                  : "border-sidebar-border hover:border-primary/50"
                              }`}
                            >
                              {isSelected && (
                                <Check className="h-3.5 w-3.5 text-white" />
                              )}
                            </div>
                          </div>

                          <div className="flex-shrink-0">
                            {u.avatar ? (
                              <ImageAvatar
                                src={u.avatar}
                                alt={getUserDisplayName(u)}
                                size={32}
                                className="rounded-full"
                                fallbackInitial={getUserInitials(u)}
                              />
                            ) : (
                              <div className="w-8 h-8 rounded-full bg-gradient-to-br from-blue-500 to-blue-600 text-white flex items-center justify-center text-sm font-medium">
                                {getUserInitials(u)}
                              </div>
                            )}
                          </div>

                          {/* User info */}
                          <div className="flex-1 min-w-0">
                            <div className="text-sm sidebar-text font-medium truncate">
                              {getUserDisplayName(u)}
                            </div>
                            {u.email && (
                              <div className="text-xs sidebar-secondary-text truncate">
                                {u.email}
                              </div>
                            )}
                          </div>
                        </button>
                      );
                    })
                  )}
                </div>
              </div>
            )}
          </div>

          <div className="space-y-3">
            <div className="flex items-center gap-3">
              <input
                type="radio"
                id="dont_include"
                name="chatHistory"
                value="dont_include"
                checked={chatHistoryOption === "dont_include"}
                onChange={(e) => setChatHistoryOption(e.target.value)}
                className="w-4 h-4 text-primary focus:ring-primary focus:ring-2 border-sidebar-border"
              />
              <label
                htmlFor="dont_include"
                className="text-sm sidebar-text cursor-pointer flex-1"
              >
                Don't include chat history
              </label>
            </div>
            <div className="flex items-center gap-3">
              <input
                type="radio"
                id="include_all"
                name="chatHistory"
                value="include_all"
                checked={chatHistoryOption === "include_all"}
                onChange={(e) => setChatHistoryOption(e.target.value)}
                className="w-4 h-4 text-primary focus:ring-primary focus:ring-2 border-sidebar-border"
              />
              <label
                htmlFor="include_all"
                className="text-sm sidebar-text cursor-pointer flex-1"
              >
                Include all chat history
              </label>
            </div>
          </div>
        </div>

        <div className="px-6 py-4 border-t sidebar-border flex justify-end gap-3">
          <button
            className="px-4 py-2 rounded sidebar-border border sidebar-text hover:bg-sidebar-hover transition"
            onClick={onClose}
            disabled={adding}
          >
            Cancel
          </button>
          <button
            className={`px-4 py-2 rounded transition flex items-center justify-center gap-2 ${
              canAdd
                ? "bg-primary text-primary-foreground hover:bg-primary/90"
                : "bg-gray-500/40 text-white/50 cursor-not-allowed"
            }`}
            disabled={!canAdd}
            onClick={handleAdd}
          >
            {adding ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Adding...</span>
              </>
            ) : (
              "Add"
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
