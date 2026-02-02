import React, { useState, useMemo, useEffect, useRef } from "react";
import {
  Search,
  Plus,
  X,
  Edit,
  Trash2,
  Loader2,
  Clock,
  Download,
} from "lucide-react";
import { AgGridReact } from "ag-grid-react";
import { AllCommunityModule, ModuleRegistry } from "ag-grid-community";
import "ag-grid-community/styles/ag-grid.css";
import "ag-grid-community/styles/ag-theme-alpine.css";
import { userTaskService, taskService, userService } from "../../services";
import {
  exportToCSV,
  exportGridToCSV,
  getPaginationConfig,
  getSearchConfig,
  getDefaultColDef,
  getTableClasses,
} from "../../utils/tableUtils";

ModuleRegistry.registerModules([AllCommunityModule]);

export default function UserTasks() {
  const [userTasks, setUserTasks] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [form, setForm] = useState({
    taskId: "",
    userId: "",
    hoursTaken: "",
    startDate: "",
    endDate: "",
  });

  // AG Grid ref for export functionality
  const gridRef = useRef(null);

  // Export functionality
  const handleExport = () => {
    const columns = colDefs.filter((col) => col.field && col.headerName);
    exportGridToCSV(gridRef, columns, "user_tasks");
  };

  // Handle search with AG Grid quick filter
  const handleSearch = (value) => {
    setSearch(value);
    if (gridRef.current && gridRef.current.api) {
      gridRef.current.api.setQuickFilter(value);
    }
  };

  // Fetch user tasks, tasks, and users on component mount
  const fetchData = async () => {
    try {
      setLoading(true);
      const [userTasksResponse, tasksResponse, usersResponse] =
        await Promise.all([
          userTaskService.getAll(),
          taskService.getAll(),
          userService.getAllUsers(),
        ]);

      if (userTasksResponse.success) {
        // Check if data is in data field or message field
        let userTasksData = [];
        if (Array.isArray(userTasksResponse.data)) {
          userTasksData = userTasksResponse.data;
        } else if (Array.isArray(userTasksResponse.message)) {
          userTasksData = userTasksResponse.message;
        } else if (
          userTasksResponse.data &&
          typeof userTasksResponse.data === "object"
        ) {
          // If data is an object, try to extract array from it
          userTasksData = Array.isArray(userTasksResponse.data.data)
            ? userTasksResponse.data.data
            : [];
        }
        setUserTasks(userTasksData);
      } else {
        setUserTasks([]);
      }

      if (tasksResponse.success) {
        // Ensure tasks is always an array
        const tasksData = Array.isArray(tasksResponse.data)
          ? tasksResponse.data
          : [];
        setTasks(tasksData);
      } else {
        setTasks([]);
      }

      if (usersResponse.success) {
        // Extract users from the message field based on API response structure
        const usersArray =
          usersResponse &&
          usersResponse.success &&
          Array.isArray(usersResponse.message)
            ? usersResponse.message
            : Array.isArray(usersResponse)
            ? usersResponse
            : usersResponse && Array.isArray(usersResponse.data)
            ? usersResponse.data
            : [];

        // Transform the data to flatten the nested userInfo structure
        const transformedUsers = usersArray.map((user) => ({
          _id: user._id,
          id: user._id,
          email: user.email,
          // Extract data from userInfo if it exists
          firstName: user.userInfo?.firstName || "",
          lastName: user.userInfo?.lastName || "",
          phoneNumber: user.userInfo?.phoneNumber || "",
          // Role can be at both levels, prefer userInfo.role if available
          role: user.userInfo?.role || user.role || "",
        }));

        setUsers(transformedUsers);
      } else {
        setUsers([]);
      }
    } catch (error) {
      alert("Failed to load data. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  // Helper functions to get user and task names
  const getUserName = (userId) => {
    if (!userId) return "Not Assigned";

    // Handle populated user object from API
    if (userId.email) {
      const displayName =
        userId.firstName && userId.lastName
          ? `${userId.firstName} ${userId.lastName}`
          : userId.email;
      return displayName;
    }

    // Fallback to ID lookup
    if (Array.isArray(users)) {
      const user = users.find((u) => u._id === userId || u.id === userId);
      if (user) {
        const displayName =
          user.firstName && user.lastName
            ? `${user.firstName} ${user.lastName}`
            : user.email;
        return displayName;
      }
      return "Not Assigned";
    }

    return "Not Assigned";
  };

  const getTaskName = (taskId) => {
    if (!taskId) return "No Task";

    // Handle populated task object from API
    if (taskId.name) {
      return taskId.name;
    }

    // Fallback to ID lookup
    if (Array.isArray(tasks)) {
      const task = tasks.find(
        (t) =>
          t._id === taskId ||
          t.id === taskId ||
          t._id === taskId?._id ||
          t.id === taskId?._id
      );
      return task ? task.name : `Unknown Task (${taskId})`;
    }

    return "No Task";
  };

  const formatDate = (dateString) => {
    if (!dateString) return "Not Set";
    try {
      return new Date(dateString).toLocaleDateString();
    } catch (error) {
      return "Invalid Date";
    }
  };

  // Remove filtered logic as we'll use AG Grid's quick filter

  // Input/select common classes
  const formControl =
    "w-full px-3 py-2 rounded-md outline-none focus:ring-2 focus:ring-indigo-500 sidebar-input sidebar-auth-text sidebar-auth-placeholder sidebar-auth-bg sidebar-auth-border border";

  const openAdd = () => {
    setEditingId(null);
    setForm({
      taskId: "",
      userId: "",
      hoursTaken: "",
      startDate: "",
      endDate: "",
    });
    setIsModalOpen(true);
  };

  const openEdit = (userTask) => {
    setEditingId(userTask._id);
    setForm({
      taskId: userTask.taskId?._id || userTask.taskId || "",
      userId: userTask.userId?._id || userTask.userId || "",
      hoursTaken: userTask.hoursTaken?.toString() || "",
      startDate: userTask.startDate
        ? new Date(userTask.startDate).toISOString().split("T")[0]
        : "",
      endDate: userTask.endDate
        ? new Date(userTask.endDate).toISOString().split("T")[0]
        : "",
    });
    setIsModalOpen(true);
  };

  const handleDelete = async (id) => {
    if (window.confirm("Delete this user task?")) {
      try {
        const response = await userTaskService.delete(id);
        if (response.success) {
          await fetchData();
        }
      } catch (error) {
        alert("Failed to delete user task");
      }
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const { taskId, userId, hoursTaken, startDate, endDate } = form;
    if (!taskId || !userId || !hoursTaken) {
      alert("Please select a task, user, and enter hours taken");
      return;
    }

    if (isNaN(hoursTaken) || parseInt(hoursTaken) <= 0) {
      alert("Please enter a valid number of hours");
      return;
    }

    try {
      setIsSubmitting(true);
      const userTaskData = {
        taskId,
        userId,
        hoursTaken: parseInt(hoursTaken),
        startDate: startDate || undefined,
        endDate: endDate || undefined,
      };

      if (editingId) {
        const response = await userTaskService.update(editingId, userTaskData);
        if (response.success) {
          await fetchData();
        } else {
          alert(
            "Failed to update user task: " +
              (response.message || "Unknown error")
          );
        }
      } else {
        const response = await userTaskService.create(userTaskData);
        if (response.success) {
          await fetchData();
        } else {
          alert(
            "Failed to create user task: " +
              (response.message || "Unknown error")
          );
        }
      }
      setIsModalOpen(false);
    } catch (error) {
      alert("Failed to save user task");
    } finally {
      setIsSubmitting(false);
    }
  };

  const colDefs = useMemo(
    () => [
      {
        headerName: "SR#",
        field: "srNumber",
        width: 80,
        minWidth: 80,
        sortable: false,
        filter: false,
        cellRenderer: (params) => {
          // Add leading zero for single digits (01, 02, 03, etc.)
          const serialNumber = params.value || params.rowIndex + 1;
          return serialNumber < 10
            ? `0${serialNumber}`
            : serialNumber.toString();
        },
      },
      {
        headerName: "User",
        field: "userId",
        width: 220,
        minWidth: 180,
        cellRenderer: (params) => {
          try {
            return getUserName(params.value);
          } catch (error) {
            return "Not Assigned";
          }
        },
      },
      {
        headerName: "Task",
        field: "taskId",
        width: 250,
        minWidth: 200,
        cellRenderer: (params) => {
          try {
            return getTaskName(params.value);
          } catch (error) {
            return "No Task";
          }
        },
      },
      {
        headerName: "Hours",
        field: "hoursTaken",
        width: 120,
        minWidth: 100,
        cellRenderer: (params) => {
          const hours = params.value;
          return hours ? `${hours} hrs` : "0 hrs";
        },
      },
      {
        headerName: "Start Date",
        field: "startDate",
        width: 140,
        minWidth: 120,
        cellRenderer: (params) => {
          return formatDate(params.value);
        },
      },
      {
        headerName: "End Date",
        field: "endDate",
        width: 140,
        minWidth: 120,
        cellRenderer: (params) => {
          return formatDate(params.value);
        },
      },
      {
        headerName: "Actions",
        field: "actions",
        width: 150,
        minWidth: 120,
        sortable: false,
        filter: false,
        cellRenderer: (params) => {
          const userTask = params.data;
          return (
            <div className="space-x-3">
              <button
                onClick={() => openEdit(userTask)}
                className="text-blue-600 cursor-pointer p-1 rounded transition"
                title="Edit"
              >
                <Edit className="w-5 h-5" />
              </button>
              <button
                onClick={() => handleDelete(userTask._id)}
                className="text-red-600 cursor-pointer p-1 rounded transition"
                title="Delete"
              >
                <Trash2 className="w-5 h-5" />
              </button>
            </div>
          );
        },
      },
    ],
    [users, tasks]
  );

  // Row Data: The data to be displayed with serial numbers.
  const rowData = useMemo(() => {
    return userTasks.map((userTask, index) => ({
      ...userTask,
      srNumber: index + 1, // Add serial number to each row
    }));
  }, [userTasks]);

  return (
    <div className="p-4 h-screen px-10 sidebar-bg sidebar-text">
      {/* Top Bar */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between my-6">
        <h2 className="text-xl font-semibold">User Tasks</h2>
        <div className="flex flex-col sm:flex-row items-center gap-4 mt-4 md:mt-0">
          <div className="flex items-center border rounded-md px-2 py-2 sidebar-border sidebar-input w-full sm:w-auto">
            <Search className="h-5 w-5 sidebar-secondary-text mr-2" />
            <input
              type="text"
              placeholder="Search user tasks..."
              className="outline-none bg-transparent text-sm sidebar-text w-full"
              value={search}
              onChange={(e) => handleSearch(e.target.value)}
            />
          </div>
          <button
            onClick={handleExport}
            className="bg-green-600 text-white px-4 py-2 rounded-md flex items-center hover:bg-green-700 w-full sm:w-auto"
            title="Export to CSV"
          >
            <Download className="h-5 w-5" />
          </button>
          <button
            onClick={openAdd}
            className="flex items-center bg-primary text-white px-4 py-2 rounded-md hover:bg-primary/90 w-full sm:w-auto"
          >
            <Plus className="h-5 w-5 mr-1" /> Assign Task
          </button>
        </div>
      </div>

      {/* AG Grid Table with Loading State */}
      <div className="ag-theme-alpine w-full rounded-lg shadow sidebar-table-bg h-[600px] overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center h-full">
            <div className="text-center">
              <Loader2 className="w-8 h-8 animate-spin text-primary mx-auto mb-2" />
              <span className="text-sm sidebar-secondary-text">
                Loading user tasks...
              </span>
            </div>
          </div>
        ) : (
          <AgGridReact
            ref={gridRef}
            rowData={rowData}
            columnDefs={colDefs}
            defaultColDef={{ ...getDefaultColDef(), filter: false }}
            {...getPaginationConfig(25)}
            {...getSearchConfig()}
            suppressMenuFilterPanel={true}
            rowHeight={60}
            headerHeight={50}
            suppressRowHoverHighlight={false}
            suppressCellFocus={true}
            suppressRowClickSelection={true}
            suppressColumnVirtualisation={false}
            suppressRowVirtualisation={false}
            domLayout="normal"
            noRowsOverlayComponent={() => (
              <div className="flex items-center justify-center h-32">
                <span className="text-sm sidebar-secondary-text">
                  No user tasks found
                </span>
              </div>
            )}
          />
        )}
      </div>

      {/* Add/Edit Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50">
          <div className="w-full max-w-md p-6 rounded-lg shadow-lg sidebar-modal-bg sidebar-modal-text relative">
            <button
              onClick={() => setIsModalOpen(false)}
              disabled={isSubmitting}
              className="absolute top-4 right-4 sidebar-secondary-text hover:text-red-500 disabled:opacity-50"
            >
              <X className="h-5 w-5" />
            </button>
            <h3 className="text-xl font-semibold mb-4">
              {editingId ? "Edit User Task" : "Assign Task to User"}
            </h3>
            <form onSubmit={handleSubmit} className="space-y-4">
              {/* Task */}
              <div>
                <label className="block text-sm font-medium mb-1 sidebar-auth-text">
                  Task
                </label>
                <select
                  value={form.taskId}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, taskId: e.target.value }))
                  }
                  className={formControl}
                  disabled={isSubmitting}
                  required
                >
                  <option value="">Select a task</option>
                  {Array.isArray(tasks) &&
                    tasks.map((task) => (
                      <option key={task._id} value={task._id}>
                        {task.name}
                      </option>
                    ))}
                </select>
              </div>
              {/* User */}
              <div>
                <label className="block text-sm font-medium mb-1 sidebar-auth-text">
                  User
                </label>
                <select
                  value={form.userId}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, userId: e.target.value }))
                  }
                  className={formControl}
                  disabled={isSubmitting}
                  required
                >
                  <option value="">Select a user</option>
                  {Array.isArray(users) &&
                    users.map((user) => {
                      const displayName =
                        user.firstName && user.lastName
                          ? `${user.firstName} ${user.lastName}`
                          : user.email;
                      return (
                        <option key={user._id} value={user._id}>
                          {displayName}
                        </option>
                      );
                    })}
                </select>
              </div>
              {/* Hours Taken */}
              <div>
                <label className="block text-sm font-medium mb-1 sidebar-auth-text">
                  Hours Taken
                </label>
                <div className="relative">
                  <input
                    type="number"
                    min="1"
                    value={form.hoursTaken}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, hoursTaken: e.target.value }))
                    }
                    className={formControl}
                    disabled={isSubmitting}
                    required
                    placeholder="Enter hours (e.g., 30)"
                  />
                  <Clock className="absolute right-3 top-1/2 transform -translate-y-1/2 h-4 w-4 sidebar-secondary-text" />
                </div>
              </div>
              {/* Start Date */}
              <div>
                <label className="block text-sm font-medium mb-1 sidebar-auth-text">
                  Start Date (Optional)
                </label>
                <input
                  type="date"
                  value={form.startDate}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, startDate: e.target.value }))
                  }
                  className={formControl}
                  disabled={isSubmitting}
                />
              </div>
              {/* End Date */}
              <div>
                <label className="block text-sm font-medium mb-1 sidebar-auth-text">
                  End Date (Optional)
                </label>
                <input
                  type="date"
                  value={form.endDate}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, endDate: e.target.value }))
                  }
                  className={formControl}
                  disabled={isSubmitting}
                />
              </div>
              {/* Actions */}
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  disabled={isSubmitting}
                  className="px-4 py-2 border rounded-md sidebar-border sidebar-secondary-text disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-4 py-2 bg-primary text-white rounded-md hover:bg-primary/90 disabled:opacity-50 flex items-center"
                >
                  {isSubmitting ? (
                    <>
                      <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                      {editingId ? "Saving..." : "Assigning Task..."}
                    </>
                  ) : editingId ? (
                    "Save Changes"
                  ) : (
                    "Assign Task"
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
