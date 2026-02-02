import { useEffect, useState, useCallback, useRef } from "react";
import { Bell, Clock, Pencil, Settings, Trash2, X } from "lucide-react";
import socketService from "../../services/socketService";
import { useAuth } from "@/store/useAuth";
import { toast } from "react-toastify";

/* ================= MAIN ANNOUNCEMENTS COMPONENT ================= */
export default function Announcements() {
  const { user } = useAuth();
  const USER_ID = user?._id;

  const [open, setOpen] = useState(false);
  const [editingAnnouncement, setEditingAnnouncement] = useState(null);
  const [activeTab, setActiveTab] = useState("active");
  const [announcements, setAnnouncements] = useState([]);
  const [groups, setGroups] = useState([]);

  /* PAGINATION + LOADING */
  const PAGE_LIMIT = 10;
  const [loading, setLoading] = useState(false);
  const [pageLoading, setPageLoading] = useState(false);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1 });
  const [hasMore, setHasMore] = useState(true);

  /* ================= SETTINGS STATE ================= */
  const [settings, setSettings] = useState({
    email: true,
    desktop: true,
    sound: true,
  });

  /* ================= FETCH GROUPS ================= */
  useEffect(() => {
    if (!USER_ID || !socketService?.socket) return;
    socketService.socket.emit("fetch_my_groups", { userId: USER_ID });

    const handleGroups = (res) => {
      if (res?.status) setGroups(res.data || []);
    };

    socketService.socket.on("my_groups_fetched", handleGroups);
    return () => socketService.socket.off("my_groups_fetched", handleGroups);
  }, [USER_ID]);

  /* ================= FETCH ANNOUNCEMENTS ================= */
  const fetchAnnouncements = useCallback(
    (pageToFetch = 1, append = false, status = "active") => {
      if (!socketService?.socket || !USER_ID) return;

      append ? setPageLoading(true) : setLoading(true);
      socketService.socket.emit("fetch_announcements", {
        userId: USER_ID,
        page: pageToFetch,
        limit: PAGE_LIMIT,
        status: status,
      });
    },
    [USER_ID]
  );

  /* ================= HANDLE FETCH RESPONSE ================= */
  const handleAnnouncements = (res) => {
    setLoading(false);
    setPageLoading(false);

    if (!res?.status) return;

    const newData = res.data || [];
    const { page: currentPage, totalPages } = res.pagination || {};

    setPagination({ page: currentPage, totalPages });
    setHasMore(currentPage < totalPages);

    setAnnouncements((prev) => {
      if (currentPage === 1) return newData;

      const map = new Map(prev.map((a) => [a.announcementRootId, a]));
      newData.forEach((a) => map.set(a.announcementRootId, a));
      return Array.from(map.values());
    });
  };

  useEffect(() => {
    if (!socketService?.socket) return;
    socketService.socket.on("announcements_fetched", handleAnnouncements);
    return () =>
      socketService.socket.off("announcements_fetched", handleAnnouncements);
  }, []);

  /* ================= INITIAL LOAD ================= */
  useEffect(() => {
    if (!["active", "archived"].includes(activeTab)) return;
    setAnnouncements([]);
    setPagination({ page: 1, totalPages: 1 });
    setHasMore(true);
    fetchAnnouncements(
      1,
      false,
      activeTab === "active" ? "active" : "inactive"
    );
  }, [activeTab, fetchAnnouncements]);

  /* ================= REALTIME REFRESH ================= */
  useEffect(() => {
    if (!socketService?.socket) return;

    const refresh = () => {
      setPagination({ page: 1, totalPages: 1 });
      setHasMore(true);
      fetchAnnouncements(1);
    };

    [
      "announcement_created",
      "announcement_updated",
      "announcement_deleted",
    ].forEach((event) => socketService.socket.on(event, refresh));

    return () => {
      [
        "announcement_created",
        "announcement_updated",
        "announcement_deleted",
      ].forEach((event) => socketService.socket.off(event, refresh));
    };
  }, [fetchAnnouncements]);

  /* ================= LOAD PAGE ================= */
  const goToPage = (pageNum) => {
    if (pageNum === pagination.page || pageLoading) return;
    fetchAnnouncements(
      pageNum,
      false,
      activeTab === "active" ? "active" : "inactive"
    );
  };

  /* ================= DELETE ================= */
  const deleteAnnouncement = useCallback(
    (item) => {
      if (!socketService?.socket) return;
      setAnnouncements((prev) =>
        prev.filter((a) => a.announcementRootId !== item.announcementRootId)
      );
      socketService.socket.emit("delete_announcement", {
        senderId: USER_ID,
        announcementRootId: item.announcementRootId,
      });
    },
    [USER_ID]
  );

  useEffect(() => {
  if (!socketService?.socket) return;

  const handleDeleteSuccess = (response) => {
    if (!response?.status ) return;
    if(response?.message !== "Announcement Deleted Succesfully") return
    toast.success(
      response.message || "Announcement deleted successfully"
    );
  };

  socketService.socket.on("announcement_success", handleDeleteSuccess);

  return () => {
    socketService.socket.off("announcement_success", handleDeleteSuccess);
  };
}, [deleteAnnouncement]);


  /* ================= EDIT ================= */
  const handleEdit = (announcement) => {
    setEditingAnnouncement(announcement);
    setOpen(true);
  };

  /* ================= SETTINGS HANDLERS ================= */
  const toggleSetting = (key) =>
    setSettings((prev) => ({ ...prev, [key]: !prev[key] }));
  const saveSettings = () => alert("Settings saved! (Implement API call here)");

  /* ================= RENDER ================= */
  return (
    <div className="p-6 max-w-6xl mx-auto text-gray-900 dark:text-gray-100">
      {/* Header */}
      <div className="flex items-center gap-3 mb-2">
        <Bell className="h-7 w-7" />
        <h1 className="text-3xl font-bold">Announcements</h1>
      </div>
      <p className="text-gray-500 dark:text-gray-400 mb-6">
        Create and manage announcements across your chat groups
      </p>

      {/* Tabs + Button */}
      <div className="flex items-center justify-between mb-6">
        <div className="flex gap-2 bg-gray-100 dark:bg-gray-800 p-1 rounded-lg">
          {["active", "archived", "settings"].map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`px-4 py-1.5 rounded-md text-sm font-medium capitalize ${
                activeTab === tab
                  ? "bg-white dark:bg-gray-900 shadow"
                  : "text-gray-600 dark:text-gray-400"
              }`}
            >
              {tab === "active"
                ? "Active Announcements"
                : tab === "archived"
                ? "Archived"
                : "Settings"}
            </button>
          ))}
        </div>

        {activeTab !== "settings" && (
          <button
            onClick={() => setOpen(true)}
            className="bg-black dark:bg-white text-white dark:text-black px-4 py-2 rounded-lg text-sm font-medium"
          >
            Create New Announcement
          </button>
        )}
      </div>

      {/* Active Announcements */}
      {activeTab === "active" && (
        <AnnouncementsList
          announcements={announcements}
          loading={loading}
          pagination={pagination}
          pageLoading={pageLoading}
          onPageChange={goToPage}
          onDelete={deleteAnnouncement}
          onEdit={handleEdit}
        />
      )}

      {/* Archived Announcements */}

      {activeTab === "archived" && (
        <AnnouncementsList
          announcements={announcements}
          loading={loading}
          pagination={pagination}
          pageLoading={pageLoading}
          onPageChange={goToPage}
          onDelete={deleteAnnouncement}
          onEdit={null}
          archived
        />
      )}

      {/* Settings */}
      {activeTab === "settings" && <AnnouncementSettings />}

      {/* Create/Edit Modal */}
      {open && (
        <CreateAnnouncementModal
          groups={groups}
          userId={USER_ID}
          onClose={() => {
            setOpen(false);
            setEditingAnnouncement(null);
          }}
          fetchAnnouncements={fetchAnnouncements}
          announcement={editingAnnouncement}
        />
      )}
    </div>
  );
}

/* ================= ANNOUNCEMENTS LIST + PAGINATION ================= */
function AnnouncementsList({
  announcements,
  loading,
  pagination,
  pageLoading,
  onPageChange,
  onDelete,
  onEdit,
  archived = false,
}) {
  const [expandedItems, setExpandedItems] = useState({});
  const [modalOpen, setModalOpen] = useState(false);
  const [selectedItem, setSelectedItem] = useState(null);
  if (loading) {
    return (
      <div className="space-y-6">
        {Array.from({ length: 3 }).map((_, i) => (
          <SkeletonAnnouncement key={i} />
        ))}
      </div>
    );
  }

  if (!announcements.length && !loading) {
    return <p className="text-gray-500">No announcements.</p>;
  }

  const handleToggle = (id) =>
    setExpandedItems((prev) => ({ ...prev, [id]: !prev[id] }));

  const handleDeleteClick = (item) => {
    setSelectedItem(item);
    setModalOpen(true);
  };

  const handleConfirmDelete = () => {
    if (selectedItem && onDelete) onDelete(selectedItem);
    setSelectedItem(null);
    setModalOpen(false);
  };

  const truncateMessage = (msg) => {
    const words = msg?.split(/\s+/);
    if (words.length <= 50) return msg;
    return words.slice(0, 50).join(" ") + " ...";
  };

  const capitalize = (text = "") =>
    text.charAt(0).toUpperCase() + text.slice(1);

  const getGroupNames = (item) => {
    if (!Array.isArray(item?.groups) || item.groups.length === 0)
      return ["All Groups"];
    return item.groups.map((g) => g.groupName);
  };

  return (
    <div className="space-y-6">
      {announcements.map((item) => {
        const isExpanded = expandedItems[item._id];
        const displayMessage = isExpanded
          ? item.message
          : truncateMessage(item.message);
        const displayTitle = item?.announcementMeta?.title;

        return (
          <div
            key={item._id}
            className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-xl p-6 shadow-sm"
          >
            <div className="flex justify-between gap-4">
              <div className="flex-1 space-y-2">
                <h3 className="text-lg font-semibold">
                  {capitalize(displayTitle)}
                </h3>
                <p className="text-sm text-gray-700 dark:text-gray-300">
                  {displayMessage}
                </p>
                <p className="text-xs text-gray-700 dark:text-gray-300">
                  Posted on : {new Date(item.createdAt).toLocaleString()}
                </p>

                <p className="text-xs font-medium">
                  Group:
                  <span className="ml-1">
                    {getGroupNames(item).map((group, index) => (
                      <span
                        key={index}
                        className="inline-block px-3 py-1 mr-3 text-xs font-semibold text-white bg-green-500 dark:bg-green-600 rounded-full"
                      >
                        {group}
                      </span>
                    ))}
                  </span>
                </p>

                {item.message.split(/\s+/).length > 50 && (
                  <button
                    onClick={() => handleToggle(item._id)}
                    className="text-sm text-indigo-500 hover:underline"
                  >
                    {isExpanded ? "Show Less" : "Show More"}
                  </button>
                )}
              </div>

              <div className="flex flex-col gap-3">
                {/* Edit only for active */}
                {!archived && onEdit && (
                  <Pencil
                    onClick={() => onEdit(item)}
                    className="h-4 w-4 cursor-pointer text-blue-500 hover:scale-110 transition"
                  />
                )}

                {/* Delete for both active & archived */}
                {onDelete && (
                  <Trash2
                    onClick={() => handleDeleteClick(item)}
                    className="h-4 w-4 cursor-pointer text-red-500 hover:scale-110 transition"
                  />
                )}
              </div>
            </div>
          </div>
        );
      })}

      {/* Pagination */}
      <div className="flex justify-center mt-4 gap-2 flex-wrap">
        {Array.from({ length: pagination.totalPages }, (_, i) => i + 1).map(
          (num) => (
            <button
              key={num}
              onClick={() => onPageChange(num)}
              disabled={pageLoading || num === pagination.page}
              className={`px-3 py-1 rounded-md border ${
                num === pagination.page
                  ? "bg-indigo-500 text-white border-indigo-500"
                  : "bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-200 border-gray-300 dark:border-gray-700"
              }`}
            >
              {num}
            </button>
          )
        )}
      </div>

      {/* Delete Confirm */}
      {onDelete && (
        <ConfirmModal
          isOpen={modalOpen}
          onClose={() => setModalOpen(false)}
          onConfirm={handleConfirmDelete}
          message={
            selectedItem ? (
              <span>
                Are you sure you want to delete the announcement:{" "}
                <span className="text-red-500 font-semibold">
                  {capitalize(selectedItem?.announcementMeta?.title)}
                </span>
                ?
              </span>
            ) : (
              "Are you sure you want to delete this announcement?"
            )
          }
        />
      )}
    </div>
  );
}

/* ================= CREATE/EDIT MODAL ================= */
function CreateAnnouncementModal({
  groups = [],
  userId,
  onClose,
  fetchAnnouncements,
  announcement,
}) {
  /* ================= STATE ================= */
  const [title, setTitle] = useState("");
  const [message, setMessage] = useState("");
  const [typeInput, setTypeInput] = useState("");
  const [typeDropdownOpen, setTypeDropdownOpen] = useState(false);
  const [isTyping, setIsTyping] = useState(false);
  const [announcementTypes, setAnnouncementTypes] = useState([]);
  const [selectedGroups, setSelectedGroups] = useState([]);
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);
  const [typeId, setTypeId] = useState(""); 
  const [deletingTypeIds, setDeletingTypeIds] = useState([]);
  const wrapperRef = useRef(null);

  /* ================= FETCH ANNOUNCEMENT TYPES ================= */

useEffect(() => {
  if (!socketService?.socket) return;

  const socket = socketService.socket; 
  socket.emit("fetch_announcement_types");

  // ================= Handlers =================
  const handleFetched = (res) => {
    if (res.status) setAnnouncementTypes(res.data || []);
  };

  const handleCreated = (res) => {
    if (res.status) {
      setAnnouncementTypes((prev) =>
        prev.some((t) => t._id === res.data._id) ? prev : [res.data, ...prev]
      );
      setTypeInput(res.data.name || "");
      setTypeId(res.data._id);
      toast.success(res.message || "Type created successfully");
    } else {
      toast.error(res.message || "Failed to create type");
    }
    setLoading(false);
  };

  const handleError = (res) => {
    if (!res.status) toast.error(res.message || "Something went wrong");
    setLoading(false);
  };

  // ================= Attach Listeners =================
  socket.off("announcement_types_fetched", handleFetched);
  socket.off("announcement_type_created", handleCreated);
  socket.off("announcement_error", handleError);

  socket.on("announcement_types_fetched", handleFetched);
  socket.on("announcement_type_created", handleCreated);
  socket.on("announcement_error", handleError);

  // ================= Cleanup =================
  return () => {
    socket.off("announcement_types_fetched", handleFetched);
    socket.off("announcement_type_created", handleCreated);
    socket.off("announcement_error", handleError);
  };
}, [socketService?.socket]); 



  /* ================= HANDLE CLICK OUTSIDE ================= */
  useEffect(() => {
    function handleClickOutside(event) {
      if (wrapperRef.current && !wrapperRef.current.contains(event.target)) {
        setTypeDropdownOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  /* ================= FILTER TYPES ================= */
  const filteredTypes = isTyping
    ? announcementTypes.filter((t) => {
        const typeName = typeof t.name === "string" ? t.name : "";
        return typeName.toLowerCase().includes(typeInput.toLowerCase());
      })
    : announcementTypes;

  const canCreate =
    typeInput.trim() &&
    !announcementTypes.some(
      (t) => (t.name || "").toLowerCase() === typeInput.toLowerCase()
    );

  /* ================= EDIT MODE SYNC ================= */
 

useEffect(() => {
  if (!announcement) {
    setTitle("");
    setMessage("");
    setTypeInput("");
    setTypeId(null);
    setSelectedGroups([]);
    setStartDate("");
    setEndDate("");
    return;
  }

  setTitle(announcement?.announcementMeta?.title || "");
  setMessage(announcement?.message || "");

  const typeIdFromAnnouncement = announcement?.announcementMeta?.type;

  // ✅ If backend already sent populated type
  if (announcement?.announcementType) {
    setTypeInput(announcement.announcementType.name);
    setTypeId(announcement.announcementType._id);
  } else {
    // fallback (resolved after types are fetched)
    setTypeId(typeIdFromAnnouncement);
  }

  setSelectedGroups(
    Array.isArray(announcement?.groups)
      ? announcement.groups.map((g) => g._id)
      : []
  );

  setStartDate(
    announcement?.announcementMeta?.startAt
      ? announcement.announcementMeta.startAt.split("T")[0]
      : ""
  );

  setEndDate(
    announcement?.announcementMeta?.expiresAt
      ? announcement.announcementMeta.expiresAt.split("T")[0]
      : ""
  );
}, [announcement]);




  const toggleGroup = (groupId) => {
  setSelectedGroups((prev) => {
    const updated = prev.includes(groupId)
      ? prev.filter((id) => id !== groupId)
      : [...prev, groupId];

    // ✅ Clear group error when at least one group is selected
    if (updated.length > 0) {
      setErrors((prevErrors) => ({
        ...prevErrors,
        groups: "",
      }));
    }

    return updated;
  });
};

  /* ================= SUBMIT ================= */
  const submit = (e) => {
    e.preventDefault();
    if (loading || !socketService?.socket?.connected) return;

    let hasError = false;
const newErrors = {
  title: "",
  message: "",
  type: "",
  groups: "",
  dates: "",
};

    if (!title.trim()) {
      newErrors.title = "Announcement title is required.";
      hasError = true;
    }
    if (!message.trim()) {
      newErrors.message = "Announcement message is required.";
      hasError = true;
    }
    if (!typeId && !typeInput.trim()) {
  newErrors.type = "Please select or create an announcement type.";
  hasError = true;
}
const isValidType =
  typeId ||
  announcementTypes.some(
    (t) => t.name.toLowerCase() === typeInput.toLowerCase()
  );

if (!isValidType) {
  newErrors.type = "Please select announcement type.";
  hasError = true;
}

    if (!selectedGroups.length) {
      newErrors.groups = "Please select at least one group.";
      hasError = true;
    }
    if ((!startDate && !endDate) || (startDate && !endDate) || (!startDate && endDate)) {
      newErrors.dates = "Please select both start & end dates.";
      hasError = true;
    }
    if ((startDate && !endDate) ) {
      newErrors.dates = "Please select end date.";
      hasError = true;
    }
    if (startDate && endDate && new Date(endDate) < new Date(startDate)) {
      newErrors.dates = "End date cannot be before start date.";
      hasError = true;
    }

    setErrors(newErrors);
    if (hasError) return;
// debugger
    const payload = {
      senderId: userId,
      chatHeadIds: selectedGroups,
      title: title.trim(),
      message: message.trim(),
      type: typeId || typeInput,
      priority: "normal",
      isPinned: true,
      startAt: startDate || null,
      expiresAt: endDate || null,
    };

    setLoading(true);

    if (announcement?._id) {
      socketService.socket.emit("update_announcement", {
        ...payload,
        announcementRootId: announcement.announcementRootId,
      });
    } else {
      socketService.socket.emit("create_announcement", payload);
    }
  };

  /* ================= SUCCESS HANDLER ================= */
  useEffect(() => {
    if (!socketService?.socket) return;
    setLoading(false);

    const handleSuccess = (response) => {
      if (!response?.status) {
        toast.error(response?.message || "Something went wrong");
        setLoading(false)
        return;
      }
      toast.success(response.message || "Announcement saved");
      fetchAnnouncements(1);
      onClose();
    };

    socketService.socket.on("announcement_success", handleSuccess);
    return () => {
      socketService.socket.off("announcement_success", handleSuccess);
    };
  }, []);


useEffect(() => {
  const handleDeleted = ({ status, typeId }) => {
    if (status) {
      setAnnouncementTypes((prev) => prev.filter((t) => t._id !== typeId));
      setDeletingTypeIds((prev) => prev.filter((id) => id !== typeId));
      if (typeId === typeId) setTypeInput("");
      toast.success("Type deleted successfully");
    } else {
      setDeletingTypeIds((prev) => prev.filter((id) => id !== typeId));
      toast.error("Failed to delete type");
    }
  };

  socketService.socket.on("announcement_type_deleted", handleDeleted);
  return () => socketService.socket.off("announcement_type_deleted", handleDeleted);
}, []);





  /* ================= UI ================= */
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      <div className="absolute inset-0 bg-black/50" />
      <div className="relative w-full max-w-lg rounded-2xl p-6 shadow-xl bg-white text-gray-900 dark:bg-gray-900 dark:text-gray-100">
        {/* HEADER */}
        <div className="flex justify-between items-start mb-4 sticky top-0 bg-white dark:bg-gray-900 z-10 pb-3">
          <div>
            <h2 className="text-xl font-semibold">
              {announcement?._id ? "Edit Announcement" : "Create New Announcement"}
            </h2>
            <p className="text-sm text-gray-500 dark:text-gray-400">
              {announcement?._id
                ? "Update your announcement and target groups"
                : "Create and distribute announcements across selected chat groups"}
            </p>
          </div>
          <X
            onClick={onClose}
            className="cursor-pointer text-gray-500 hover:text-gray-700 dark:hover:text-gray-300"
          />
        </div>

        <form
          onSubmit={submit}
          className="space-y-4 overflow-y-auto px-6 pb-4"
          style={{ maxHeight: "calc(90vh - 160px)" }}
        >
          {/* TITLE */}
          <div>
            <label className="block text-sm font-medium mb-1">
              Announcement Title <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                setErrors((prev) => ({ ...prev, title: "" }));
              }}
              placeholder="Enter announcement title"
              className="w-full rounded-lg border px-3 py-2 bg-white text-gray-900 border-gray-300 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 dark:bg-gray-800 dark:text-gray-100 dark:border-gray-700 dark:placeholder-gray-500"
            />
            {errors.title && <p className="text-xs text-red-500 mt-1">{errors.title}</p>}
          </div>

          {/* MESSAGE */}
          <div>
            <label className="block text-sm font-medium mb-1">
              Message <span className="text-red-500">*</span>
            </label>
            <textarea
              rows={3}
              value={message}
              onChange={(e) => {
                setMessage(e.target.value);
                setErrors((prev) => ({ ...prev, message: "" }));
              }}
              placeholder="Enter announcement message"
              className="w-full rounded-lg border px-3 py-2 resize-none bg-white text-gray-900 border-gray-300 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 dark:bg-gray-800 dark:text-gray-100 dark:border-gray-700 dark:placeholder-gray-500"
            />
            {errors.message && <p className="text-xs text-red-500 mt-1">{errors.message}</p>}
          </div>

          {/* TYPE DROPDOWN */}
          <div className="relative" ref={wrapperRef}>
            <label className="block text-sm font-medium mb-1">Announcement Type</label>
         
            <input
  type="text"
  value={typeInput}
  placeholder="Search or create type..."
  onFocus={() => {
    setTypeDropdownOpen(true);
    setIsTyping(false);
    setErrors((prev) => ({ ...prev, type: "" }));
  }}
  onChange={(e) => {
    setTypeInput(e.target.value);
    setIsTyping(true);
    setTypeDropdownOpen(true);
    setErrors((prev) => ({ ...prev, type: "" }));
  }}
  className={`w-full rounded-lg border px-3 py-2 bg-white text-gray-900
    focus:outline-none focus:ring-2
    ${
      errors.type
        ? "border-red-500 focus:ring-red-500"
        : "border-gray-300 focus:ring-indigo-500"
    }
    dark:bg-gray-800 dark:text-gray-100 dark:border-gray-700
  `}
/>
{errors.type && (
  <p className="text-xs text-red-500 mt-1">{errors.type}</p>
)}

            {typeDropdownOpen && (
              <div className="absolute z-50 mt-1 w-full rounded-lg border bg-white shadow-lg max-h-48 overflow-y-auto dark:bg-gray-800 dark:border-gray-700">
                
               {filteredTypes.map((t) => {
  const typeName = typeof t.name === "string" ? t.name : "Unnamed";
  const isDeleting = deletingTypeIds.includes(t._id);

  return (
    <div
      key={t._id || typeName}
      className="flex justify-between items-center px-3 py-2 text-sm hover:bg-gray-100 dark:hover:bg-gray-700 cursor-pointer"
      onClick={() => {
        if (isDeleting) return; 
        setTypeInput(typeName);
        setTypeId(t._id);
        setTypeDropdownOpen(false);
          setErrors((prev) => ({ ...prev, type: "" }));
      }}
    >
      <span>{typeName}</span>

      {/* Delete icon / loader */}
      <span
        onClick={(e) => {
          e.stopPropagation(); 
          if (isDeleting) return;

          setDeletingTypeIds((prev) => [...prev, t._id]);
          socketService.socket.emit("delete_announcement_type", { typeId: t._id });
        }}
        className={`ml-2 ${isDeleting ? "text-gray-400 cursor-not-allowed" : "text-red-500 hover:text-red-700"}`}
      >
        {isDeleting ? (
          <span className="inline-block w-4 h-4 border-2 border-gray-400 border-t-transparent rounded-full animate-spin"></span>
        ) : (
          "🗑"
        )}
      </span>
    </div>
  );
})}


                {canCreate && (
                  <div
                    key="create-new-type"
                    onClick={() => {
                      socketService.socket.emit("create_announcement_type", { name: typeInput });
                      setTypeDropdownOpen(false);
                      setErrors((prev) => ({ ...prev, type: "" }));
                    }}
                    className="px-3 py-2 cursor-pointer text-sm text-indigo-600 hover:bg-indigo-50 dark:hover:bg-gray-700"
                  >
                    ➕ Create “{typeInput}”
                  </div>
                )}
                {!filteredTypes.length && !canCreate && (
                  <div className="px-3 py-2 text-sm text-gray-500">No results</div>
                )}
              </div>
            )}
          </div>

          {/* GROUPS */}
          <div>
            <label className="block text-sm font-medium mb-1">
              Target Groups <span className="text-red-500">*</span>
            </label>
            <div
              className={`border rounded-lg p-3 space-y-2 bg-gray-50 dark:bg-gray-800 border-gray-300 dark:border-gray-700 ${
                groups.length > 3 ? "max-h-[120px] overflow-y-auto" : ""
              }`}
            >
              {groups.map((g) => (
                <label
                  key={g._id}
                  className="flex items-center gap-2 text-sm text-gray-800 dark:text-gray-200"
                >
                  <input
                    type="checkbox"
                    checked={selectedGroups.includes(g._id)}
                    onChange={() => toggleGroup(g._id)}
                    className="h-4 w-4 accent-indigo-500"
                  />
                  {g.groupName}
                </label>
              ))}
            </div>
            {errors.groups && <p className="text-xs text-red-500 mt-1">{errors.groups}</p>}
          </div>

          {/* DATES */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium mb-1">
                Start Date <span className="text-red-500">*</span>
              </label>
              <input
                type="date"
                value={startDate}
                min={new Date().toISOString().split("T")[0]}
                onChange={(e) => {
                  setStartDate(e.target.value);
                  setEndDate("");
                  setErrors((prev) => ({ ...prev, dates: "" }));
                }}
                className="w-full rounded-lg border px-3 py-2 bg-white text-gray-900 border-gray-300 focus:outline-none focus:ring-2 focus:ring-indigo-500 dark:bg-gray-800 dark:text-gray-100 dark:border-gray-700"
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">
                End Date <span className="text-red-500">*</span>
              </label>
              <input
                type="date"
                value={endDate}
                disabled={!startDate}
                min={startDate}
                onChange={(e) => {
                  setEndDate(e.target.value);
                  setErrors((prev) => ({ ...prev, dates: "" }));
                }}
                className="w-full rounded-lg border px-3 py-2 bg-white text-gray-900 border-gray-300 focus:outline-none focus:ring-2 focus:ring-indigo-500 disabled:opacity-50 disabled:cursor-not-allowed dark:bg-gray-800 dark:text-gray-100 dark:border-gray-700"
              />
              {errors.dates && <p className="text-xs text-red-500 mt-1">{errors.dates}</p>}
            </div>
          </div>

          {/* ACTIONS */}
          <div className="sticky bg-white dark:bg-gray-900 pt-4 border-t border-gray-200 dark:border-gray-700">
            <div className="flex justify-end gap-3">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-lg text-sm border border-gray-300 text-gray-700 hover:bg-gray-100 dark:border-gray-700 dark:text-gray-200 dark:hover:bg-gray-800"
              >
                Cancel
              </button>

              <button
                type="submit"
                disabled={loading}
                className={`px-4 py-2 rounded-lg text-sm font-medium flex items-center gap-2 ${
                  loading ? "bg-indigo-400 cursor-not-allowed" : "bg-indigo-600 hover:bg-indigo-700"
                } text-white dark:bg-indigo-500 dark:hover:bg-indigo-600`}
              >
                {loading && <span className="h-4 w-4 border-2 border-white border-t-transparent rounded-full animate-spin" />}
                {announcement?._id
                  ? loading
                    ? "Updating..."
                    : "Update Announcement"
                  : loading
                  ? "Creating..."
                  : "Create Announcement"}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}

/* ================= ANNOUNCEMENT SETTINGS ================= */
function AnnouncementSettings() {
  const settingsList = [
    { title: "Email Notifications", desc: "Receive announcements via email" },
    {
      title: "Desktop Notifications",
      desc: "Get desktop notifications for new announcements",
    },
    {
      title: "Sound Notifications",
      desc: "Play a sound when announcements arrive",
    },
  ];

  return (
    <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-2xl p-10 shadow-md max-w-md mx-auto mt-10 flex flex-col items-center justify-center text-center">
      {/* Icon */}
      <div className="bg-indigo-100 dark:bg-indigo-900 rounded-full p-5 mb-6">
        <Clock className="h-10 w-10 text-indigo-600 dark:text-indigo-300" />
      </div>

      {/* Title */}
      <h2 className="text-2xl font-bold mb-2 text-gray-900 dark:text-gray-100">
        Announcement Settings
      </h2>

      {/* Subtitle / Message */}
      <p className="text-gray-500 dark:text-gray-400 text-sm">
        This feature is coming soon! Stay tuned for updates 🚀
      </p>
    </div>
    // <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-xl p-6 shadow-sm max-w-3xl">
    //   <div className="flex items-center gap-2 mb-1">
    //     <Settings className="h-5 w-5" />
    //     <h2 className="text-lg font-semibold">Notification Settings</h2>
    //   </div>

    //   <p className="text-sm text-gray-500 dark:text-gray-400 mb-6">
    //     Configure how you receive announcement notifications
    //   </p>

    //   {settingsList.map((item) => (
    //     <div
    //       key={item.title}
    //       className="flex items-center justify-between py-4 border-b border-gray-200 dark:border-gray-700"
    //     >
    //       <div>
    //         <p className="font-medium">{item.title}</p>
    //         <p className="text-sm text-gray-500 dark:text-gray-400">
    //           {item.desc}
    //         </p>
    //       </div>
    //       <input
    //         type="checkbox"
    //         defaultChecked
    //         className="h-4 w-4 accent-indigo-500"
    //       />
    //     </div>
    //   ))}

    //   <div className="mt-6">
    //     <p className="font-medium">Privacy & Security</p>
    //     <p className="text-sm text-gray-500 dark:text-gray-400 mb-4">
    //       Manage who can create announcements and distribution policies
    //     </p>
    //     <button className="w-full border rounded-lg py-2 text-sm">
    //       Configure Permissions
    //     </button>
    //   </div>

    //   <div className="flex gap-3 mt-6">
    //     <button className="bg-black dark:bg-white text-white dark:text-black px-4 py-2 rounded-lg text-sm">
    //       Save Settings
    //     </button>
    //     <button className="border px-4 py-2 rounded-lg text-sm">
    //       Reset to Default
    //     </button>
    //   </div>
    // </div>
  );
}

/* ================= CONFIRM DELETE MODAL ================= */
function ConfirmModal({ isOpen, onClose, onConfirm, message, announcements }) {
  if (!isOpen) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      <div className="absolute inset-0 bg-black/50" onClick={onClose} />
      <div className="relative w-full max-w-md p-6 bg-white dark:bg-gray-900 rounded-xl shadow">
        <p className="mb-4">{message}</p>
        <div className="flex justify-end gap-3">
          <button onClick={onClose} className="px-4 py-2 border rounded-lg">
            Cancel
          </button>
          <button
            onClick={onConfirm}
            className="px-4 py-2 bg-red-500 text-white rounded-lg"
          >
            Delete
          </button>
        </div>
      </div>
    </div>
  );
}

function SkeletonAnnouncement() {
  return (
    <div className="animate-pulse bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-xl p-6 shadow-sm">
      <div className="h-5 bg-gray-300 dark:bg-gray-700 rounded w-3/4 mb-2"></div>
      <div className="h-4 bg-gray-300 dark:bg-gray-700 rounded w-full mb-1"></div>
      <div className="h-4 bg-gray-300 dark:bg-gray-700 rounded w-5/6 mb-1"></div>
      <div className="h-3 bg-gray-300 dark:bg-gray-700 rounded w-1/2 mt-2"></div>
    </div>
  );
}
