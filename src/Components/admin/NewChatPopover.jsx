import React from "react";
import { X, Search, Users, ArrowLeft, Loader2 } from "lucide-react";

export default function NewChatPopover({
  popoverPosition,
  setShowNewChat,
  modalSearch,
  setModalSearch,
  groupMode,
  setGroupMode,
  groupStep,
  setGroupStep,
  selectedGroupUsers,
  setSelectedGroupUsers,
  groupIcon,
  setGroupIcon,
  groupName,
  setGroupName,
  groupIconInputRef,
  showGroupCancelModal,
  setShowGroupCancelModal,
  userDataChats, // This will now contain allUsers from the application
  handleCreateGroup,
  darkMode,
  filteredModalUsers,
  handleContactClick,
  loadingUsers,
  isCreatingGroup = false,
  /* New props */
  disableBack = false,
  onCloseReset,
}) {
  return (
    <div
      className="fixed z-50 new-chat-popover rounded-md shadow-2xl sidebar-card-bg sidebar-card-border border flex flex-col"
      style={{
        top: popoverPosition.top,
        left: popoverPosition.left,
        width: 360,
        minHeight: 400,
        maxHeight: "80vh",
        padding: 0,
      }}
    >
      {/* Close button */}
      <button
        className="absolute top-4 right-4 p-2 rounded-full sidebar-hover sidebar-secondary-text"
        onClick={() => {
          setShowNewChat(false);
          setGroupMode(false);
          setGroupStep(1);
          setSelectedGroupUsers([]);
          setGroupIcon(null);
          setGroupName("");
          if (typeof onCloseReset === "function") onCloseReset();
        }}
        aria-label="Close new chat"
      >
        <X className="h-5 w-5" />
      </button>
      {/* Title */}
      <div className="px-6 pt-6 pb-2 flex items-center gap-2 flex-shrink-0">
        {groupMode && !disableBack && (
          <button
            className="p-1 rounded sidebar-hover"
            onClick={() => {
              if (selectedGroupUsers.length > 0) {
                setShowGroupCancelModal(true);
              } else {
                setGroupMode(false);
                setGroupStep(1);
              }
            }}
            aria-label="Back to new chat"
          >
            <ArrowLeft className="h-6 w-6 sidebar-secondary-text" />
          </button>
        )}
        <h3 className="text-2xl font-bold sidebar-text">
          {groupMode ? "New group" : "New chat"}
        </h3>
      </div>
      {/* Search bar */}
      <div className="px-6 pb-2 flex-shrink-0">
        <div className="relative">
          <Search className="absolute left-3 top-3 h-4 w-4 sidebar-secondary-text" />
          <input
            type="text"
            placeholder={
              groupMode ? "Search contacts" : "Search name or number"
            }
            value={modalSearch}
            onChange={(e) => setModalSearch(e.target.value)}
            className="w-full pl-10 pr-4 py-2 text-sm rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 sidebar-input"
          />
        </div>
      </div>
      {/* New group button (no bg) */}
      {!groupMode && (
        <div className="px-6 pb-2 flex-shrink-0">
          <button
            className="w-full flex items-center gap-3 py-3 px-4 rounded-lg font-semibold text-blue-700 dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-800 transition-all mb-2"
            onClick={() => setGroupMode(true)}
          >
            <Users className="h-5 w-5" />
            New group
          </button>
        </div>
      )}
      {/* Tag input for selected group users and Next/Cancel */}
      {groupMode && groupStep === 1 && (
        <div className="px-6 pb-2 flex-shrink-0">
          <div
            className="flex flex-wrap items-center gap-2 min-h-[44px] p-2 rounded-lg border sidebar-border bg-sidebar-input overflow-x-auto max-h-24"
            style={{ minWidth: 40 }}
          >
            {selectedGroupUsers.map((id) => {
              const user = userDataChats.find((u) => u.id === id);
              if (!user) return null;
              return (
                <span
                  key={id}
                  className="flex items-center gap-1 px-2 py-1 rounded bg-blue-100 dark:bg-blue-900/40 text-blue-800 dark:text-blue-200 font-medium text-sm shadow-sm border border-blue-200 dark:border-blue-800"
                >
                  {user.username}
                  <button
                    className="ml-1 text-blue-500 hover:text-red-500"
                    onClick={() =>
                      setSelectedGroupUsers((prev) =>
                        prev.filter((uid) => uid !== id)
                      )
                    }
                    aria-label="Remove user"
                  >
                    ×
                  </button>
                </span>
              );
            })}
            <input
              type="text"
              className="flex-1 bg-transparent outline-none border-0 text-sm sidebar-text min-w-[40px]"
              style={{ minWidth: 40 }}
              placeholder={
                selectedGroupUsers.length === 0 ? "Add participants" : ""
              }
              disabled
            />
          </div>
          <div className="flex gap-2 mt-3">
            <button
              className="flex-1 px-4 py-2 rounded bg-blue-600 text-white font-semibold hover:bg-blue-700 transition disabled:opacity-60"
              disabled={selectedGroupUsers.length === 0}
              onClick={() => setGroupStep(2)}
            >
              Next
            </button>
            <button
              className="flex-1 px-4 py-2 rounded sidebar-bg sidebar-text font-semibold hover:bg-blue-100 dark:hover:bg-blue-900/30 transition border sidebar-border"
              onClick={() => setShowGroupCancelModal(true)}
            >
              Cancel
            </button>
          </div>
        </div>
      )}
      {/* Group details step: add icon, name, create/cancel */}
      {groupMode && groupStep === 2 && (
        <div className="px-6 pb-2 flex flex-col gap-6 flex-shrink-0">
          {/* Tag input preview (vertical scroll if needed) */}
          <div
            className="flex flex-wrap items-center gap-2 min-h-[44px] max-h-32 p-2 rounded-lg border sidebar-border bg-sidebar-input overflow-y-auto"
            style={{ minWidth: 40 }}
          >
            {selectedGroupUsers.map((id) => {
              const user = userDataChats.find((u) => u.id === id);
              if (!user) return null;
              return (
                <span
                  key={id}
                  className="flex items-center gap-1 px-2 py-1 rounded bg-blue-100 dark:bg-blue-900/40 text-blue-800 dark:text-blue-200 font-medium text-sm shadow-sm border border-blue-200 dark:border-blue-800"
                >
                  {user.username}
                  <button
                    className="ml-1 text-blue-500 hover:text-red-500"
                    onClick={() =>
                      setSelectedGroupUsers((prev) =>
                        prev.filter((uid) => uid !== id)
                      )
                    }
                    aria-label="Remove user"
                  >
                    ×
                  </button>
                </span>
              );
            })}
          </div>
          {/* Add group icon */}
          <div className="flex items-center gap-4">
            <button
              className="w-12 h-12 rounded-full bg-sidebar-input border sidebar-border flex items-center justify-center text-2xl text-gray-400 hover:bg-blue-100 dark:hover:bg-blue-900/30 transition relative"
              onClick={() => groupIconInputRef.current?.click()}
              aria-label="Add group icon"
            >
              {groupIcon ? (
                <img
                  src={groupIcon.url}
                  alt="Group icon preview"
                  className="w-12 h-12 rounded-full object-cover"
                />
              ) : (
                <span className="text-2xl">📷</span>
              )}
              <input
                ref={groupIconInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) {
                    setGroupIcon({ file, url: URL.createObjectURL(file) });
                  }
                }}
              />
            </button>
            <span className="sidebar-secondary-text text-base">
              Add group icon <span className="text-xs">(optional)</span>
            </span>
          </div>
          {/* Group name input */}
          <div>
            <label className="block sidebar-secondary-text mb-1 text-sm">
              Provide a group name
            </label>
            <input
              type="text"
              value={groupName}
              onChange={(e) => setGroupName(e.target.value)}
              placeholder="Group name (optional)"
              className="w-full px-3 py-2 rounded-lg border sidebar-border bg-sidebar-input focus:outline-none focus:ring-2 focus:ring-blue-500 placeholder:sidebar-secondary-text"
              style={{
                color: darkMode ? "#ffffff" : "#000000",
                backgroundColor: "inherit",
              }}
            />
          </div>
          {/* Create/Cancel buttons */}
          <div className="flex gap-2 mt-3">
            <button
              className="flex-1 px-4 py-2 rounded bg-blue-600 text-white font-semibold hover:bg-blue-700 transition disabled:opacity-60 disabled:cursor-not-allowed flex items-center justify-center gap-2"
              onClick={handleCreateGroup}
              disabled={isCreatingGroup}
            >
              {isCreatingGroup ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Creating...</span>
                </>
              ) : (
                "Create"
              )}
            </button>
            <button
              className="flex-1 px-4 py-2 rounded sidebar-bg sidebar-text font-semibold hover:bg-blue-100 dark:hover:bg-blue-900/30 transition border sidebar-border disabled:opacity-50 disabled:cursor-not-allowed"
              onClick={() => setShowGroupCancelModal(true)}
              disabled={isCreatingGroup}
            >
              Cancel
            </button>
          </div>
        </div>
      )}
      {/* Contact list for group mode */}
      {!(groupMode && groupStep === 2) && (
        <div
          className="flex-1 px-6 pb-6 overflow-y-auto overflow-x-hidden"
          style={{
            minHeight: 0, // Important for flex children to allow scrolling
          }}
        >
          <div className="text-xs sidebar-secondary-text uppercase mb-2 mt-2">
            All contacts
          </div>
          {loadingUsers ? (
            // Show skeleton loaders while loading users
            <div className="space-y-2">
              {[1, 2, 3, 4, 5].map((index) => (
                <div
                  key={`skeleton-${index}`}
                  className="w-full flex items-center gap-3 py-2 px-2 rounded-lg animate-pulse"
                >
                  <div className="w-9 h-9 rounded-full bg-gray-300 dark:bg-gray-700 flex-shrink-0"></div>
                  <div className="flex flex-col items-start flex-1 min-w-0 gap-1">
                    <div className="h-4 w-24 bg-gray-300 dark:bg-gray-700 rounded"></div>
                  </div>
                  {groupMode && (
                    <div className="w-5 h-5 rounded bg-gray-300 dark:bg-gray-700 flex-shrink-0"></div>
                  )}
                </div>
              ))}
            </div>
          ) : filteredModalUsers.length === 0 ? (
            <div className="text-center text-gray-400 py-10">
              No contacts found.
            </div>
          ) : groupMode ? (
            filteredModalUsers.map((user) => (
              <label
                key={user.id}
                className="w-full flex items-center gap-3 py-2 px-2 rounded-lg sidebar-hover transition-colors mb-1 cursor-pointer"
              >
                <div className="w-9 h-9 rounded-full bg-blue-500 flex items-center justify-center text-white font-semibold text-sm shadow">
                  {user.username.charAt(0).toUpperCase()}
                </div>
                <div className="flex flex-col items-start flex-1 min-w-0">
                  <span className="font-medium sidebar-text truncate">
                    {user.username}
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={selectedGroupUsers.includes(user.id)}
                  onChange={() => {
                    setSelectedGroupUsers((prev) =>
                      prev.includes(user.id)
                        ? prev.filter((id) => id !== user.id)
                        : [...prev, user.id]
                    );
                  }}
                  className="form-checkbox h-5 w-5 text-blue-600 rounded focus:ring-blue-500 border-gray-300 dark:border-gray-700"
                  style={{ accentColor: darkMode ? "#2563eb" : "#2563eb" }}
                />
              </label>
            ))
          ) : (
            filteredModalUsers.map((user) => (
              <button
                key={user.id}
                className="w-full flex items-center gap-3 py-2 px-2 rounded-lg sidebar-hover transition-colors mb-1"
                onClick={() => handleContactClick(user)}
              >
                <div className="w-9 h-9 rounded-full bg-blue-500 flex items-center justify-center text-white font-semibold text-sm shadow">
                  {user.username.charAt(0).toUpperCase()}
                </div>
                <div className="flex flex-col items-start flex-1 min-w-0">
                  <span className="font-medium sidebar-text truncate">
                    {user.username}
                  </span>
                </div>
              </button>
            ))
          )}
        </div>
      )}
      {/* Group cancel confirmation modal */}
      {showGroupCancelModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
          <div className="sidebar-bg rounded-xl shadow-2xl p-8 w-full max-w-md flex flex-col items-center border sidebar-border">
            <h2 className="text-xl font-bold mb-2 sidebar-text">
              Cancel creating group?
            </h2>
            <p className="mb-6 sidebar-secondary-text text-center">
              Your group members, group name and icon will not be saved.
            </p>
            <div className="flex gap-4 w-full justify-center">
              <button
                className="px-6 py-2 rounded bg-blue-600 text-white font-semibold hover:bg-blue-700 transition"
                onClick={() => {
                  setGroupMode(false);
                  setGroupStep(1);
                  setSelectedGroupUsers([]);
                  setGroupIcon(null);
                  setGroupName("");
                  setShowGroupCancelModal(false);
                }}
              >
                Yes, cancel
              </button>
              <button
                className="px-6 py-2 rounded sidebar-bg sidebar-text font-semibold hover:bg-blue-100 dark:hover:bg-blue-900/30 transition border sidebar-border"
                onClick={() => setShowGroupCancelModal(false)}
              >
                Go back
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
