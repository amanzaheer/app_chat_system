import React, { useState, useMemo, useEffect, useRef } from "react";
import { Search, Plus, X, Edit, Trash2, Loader2, Download } from "lucide-react";
import { AgGridReact } from "ag-grid-react";
import { AllCommunityModule, ModuleRegistry } from "ag-grid-community";
import "ag-grid-community/styles/ag-grid.css";
import "ag-grid-community/styles/ag-theme-alpine.css";
import {
  taskAssignmentService,
  taskService,
  userService,
} from "../../services";
import {
  exportToCSV,
  exportGridToCSV,
  getPaginationConfig,
  getSearchConfig,
  getDefaultColDef,
  getTableClasses,
} from "../../utils/tableUtils";

ModuleRegistry.registerModules([AllCommunityModule]);

const statusOptions = ["todo", "in-progress", "completed", "review"];

export default function TaskAssignments() {
  const [taskAssignments, setTaskAssignments] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [form, setForm] = useState({
    userId: "",
    taskId: [],
  });

  // AG Grid ref for export functionality
  const gridRef = useRef(null);

  // Export functionality
  const handleExport = () => {
    const columns = colDefs.filter((col) => col.field && col.headerName);
    exportGridToCSV(gridRef, columns, "task_assignments");
  };

  // Handle search with AG Grid quick filter
  const handleSearch = (value) => {
    setSearch(value);
    if (gridRef.current && gridRef.current.api) {
      gridRef.current.api.setQuickFilter(value);
    }
  };

  // Fetch task assignments, tasks, and users on component mount
  const fetchData = async () => {
    try {
      setLoading(true);
      const [assignmentsResponse, tasksResponse, usersResponse] =
        await Promise.all([
          taskAssignmentService.getAll(),
          taskService.getAll(),
          userService.getAllUsers(),
        ]);

      if (assignmentsResponse.success) {
        // Ensure taskAssignments is always an array
        const assignmentsData = Array.isArray(assignmentsResponse.data)
          ? assignmentsResponse.data
          : [];
        setTaskAssignments(assignmentsData);
      } else {
        setTaskAssignments([]);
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

  const getTaskNames = (taskIds) => {
    if (!taskIds || taskIds.length === 0) return "No Tasks";

    // Handle populated task objects from API
    if (Array.isArray(taskIds) && taskIds.length > 0 && taskIds[0].name) {
      return taskIds.map((task) => task.name).join(", ");
    }

    // Fallback to ID lookup
    if (Array.isArray(tasks)) {
      const taskNames = taskIds.map((taskId) => {
        // Try multiple ways to find the task
        const task = tasks.find(
          (t) =>
            t._id === taskId ||
            t.id === taskId ||
            t._id === taskId?._id ||
            t.id === taskId?._id
        );
        return task ? task.name : `Unknown Task (${taskId})`;
      });
      return taskNames.join(", ");
    }

    return "No Tasks";
  };

  // Remove filtered logic as we'll use AG Grid's quick filter

  // Input/select common classes
  const formControl =
    "w-full px-3 py-2 rounded-md outline-none focus:ring-2 focus:ring-indigo-500 sidebar-input sidebar-auth-text sidebar-auth-placeholder sidebar-auth-bg sidebar-auth-border border";

  const openAdd = () => {
    setEditingId(null);
    setForm({
      userId: "",
      taskId: [],
    });
    setIsModalOpen(true);
  };

  const openEdit = (assignment) => {
    setEditingId(assignment._id);
    setForm({
      userId: assignment.userId?._id || assignment.userId || "",
      taskId: Array.isArray(assignment.taskId)
        ? assignment.taskId.map((task) => task._id || task)
        : [],
    });
    setIsModalOpen(true);
  };

  const handleDelete = async (id) => {
    if (window.confirm("Delete this task assignment?")) {
      try {
        const response = await taskAssignmentService.delete(id);
        if (response.success) {
          await fetchData();
        }
      } catch (error) {
        alert("Failed to delete task assignment");
      }
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const { userId, taskId } = form;
    if (!userId || taskId.length === 0) {
      alert("Please select a user and at least one task");
      return;
    }

    try {
      setIsSubmitting(true);
      const assignmentData = {
        userId,
        taskId,
      };

      if (editingId) {
        const response = await taskAssignmentService.update(
          editingId,
          assignmentData
        );
        if (response.success) {
          await fetchData();
        }
      } else {
        const response = await taskAssignmentService.create(assignmentData);
        if (response.success) {
          await fetchData();
        }
      }
      setIsModalOpen(false);
    } catch (error) {
      alert("Failed to save task assignment");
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
        field: "user;Id",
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
        headerName: "Assigned Tasks",
        field: "taskId",
        width: 350,
        minWidth: 250,
        cellRenderer: (params) => {
          try {
            return getTaskNames(params.value);
          } catch (error) {
            return "No Tasks";
          }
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
          const assignment = params.data;
          return (
            <div className="space-x-3">
              <button
                onClick={() => openEdit(assignment)}
                className="text-blue-600 cursor-pointer p-1 rounded transition"
                title="Edit"
              >
                <Edit className="w-5 h-5" />
              </button>
              <button
                onClick={() => handleDelete(assignment._id)}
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
    return taskAssignments.map((assignment, index) => ({
      ...assignment,
      srNumber: index + 1, // Add serial number to each row
    }));
  }, [taskAssignments]);

  return (
    <div className="p-4 h-screen px-10 sidebar-bg sidebar-text">
      {/* Top Bar */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between my-6">
        <h2 className="text-xl font-semibold">Task Assignments</h2>
        <div className="flex flex-col sm:flex-row items-center gap-4 mt-4 md:mt-0">
          <div className="flex items-center border rounded-md px-2 py-2 sidebar-border sidebar-input w-full sm:w-auto">
            <Search className="h-5 w-5 sidebar-secondary-text mr-2" />
            <input
              type="text"
              placeholder="Search task assignments..."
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
                Loading task assignments...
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
                  No task assignments found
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
              {editingId ? "Edit Task Assignment" : "Assign Tasks to User"}
            </h3>
            <form onSubmit={handleSubmit} className="space-y-4">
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
              {/* Tasks */}
              <div>
                <label className="block text-sm font-medium mb-1 sidebar-auth-text">
                  Tasks
                </label>
                <select
                  multiple
                  value={form.taskId}
                  onChange={(e) => {
                    const selectedOptions = Array.from(
                      e.target.selectedOptions,
                      (option) => option.value
                    );
                    setForm((f) => ({ ...f, taskId: selectedOptions }));
                  }}
                  className={formControl}
                  disabled={isSubmitting}
                  required
                  size="4"
                >
                  {Array.isArray(tasks) &&
                    tasks.map((task) => (
                      <option key={task._id} value={task._id}>
                        {task.name}
                      </option>
                    ))}
                </select>
                <p className="text-xs text-gray-500 mt-1">
                  Hold Ctrl (or Cmd on Mac) to select multiple tasks
                </p>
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
                      {editingId ? "Saving..." : "Assigning Tasks..."}
                    </>
                  ) : editingId ? (
                    "Save Changes"
                  ) : (
                    "Assign Tasks"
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
