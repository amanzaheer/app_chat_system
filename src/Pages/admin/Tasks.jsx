import React, { useState, useMemo, useEffect, useRef } from "react";
import { Search, Plus, X, Edit, Trash2, Loader2, Download } from "lucide-react";
import { AgGridReact } from "ag-grid-react";
import { AllCommunityModule, ModuleRegistry } from "ag-grid-community";
import "ag-grid-community/styles/ag-grid.css";
import "ag-grid-community/styles/ag-theme-alpine.css";
import { taskService, projectService } from "../../services";
import {
  exportToCSV,
  exportGridToCSV,
  getPaginationConfig,
  getSearchConfig,
  getDefaultColDef,
  getTableClasses,
} from "../../utils/tableUtils";
import usePermissions from "../../lib/userPermission";
import { subPermissionMap } from "../../config/subPermissionMap";

ModuleRegistry.registerModules([AllCommunityModule]);

const statusOptions = ["pending", "active", "completed", "on hold"];

export default function TasksTable() {
  const { hasPermission } = usePermissions();
  const [tasks, setTasks] = useState([]);
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [form, setForm] = useState({
    name: "",
    description: "",
    status: statusOptions[0],
    project: "",
  });

  // AG Grid ref for export functionality
  const gridRef = useRef(null);

  // Export functionality
  const handleExport = () => {
    const columns = colDefs.filter((col) => col.field && col.headerName);
    exportGridToCSV(gridRef, columns, "tasks");
  };

  // Handle search with AG Grid quick filter
  const handleSearch = (value) => {
    setSearch(value);
    if (gridRef.current && gridRef.current.api) {
      gridRef.current.api.setQuickFilter(value);
    }
  };

  // Fetch tasks and projects on component mount
  const fetchData = async () => {
    try {
      setLoading(true);
      const [tasksResponse, projectsResponse] = await Promise.all([
        taskService.getAll(),
        projectService.getAll(),
      ]);

      if (tasksResponse.success) {
        setTasks(tasksResponse.data);
      }

      if (projectsResponse.success) {
        setProjects(projectsResponse.data);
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

  // Remove filtered logic as we'll use AG Grid's quick filter

  // Input/select common classes
  const formControl =
    "w-full px-3 py-2 rounded-md outline-none focus:ring-2 focus:ring-indigo-500 sidebar-input sidebar-auth-text sidebar-auth-placeholder sidebar-auth-bg sidebar-auth-border border";

  const openAdd = () => {
    setEditingId(null);
    setForm({
      name: "",
      description: "",
      status: statusOptions[0],
      project: projects[0]?._id || "",
    });
    setIsModalOpen(true);
  };

  const openEdit = (t) => {
    setEditingId(t._id);
    setForm({
      name: t.name,
      description: t.description,
      status: t.status,
      project: t.project[0]?._id || "",
    });
    setIsModalOpen(true);
  };
  const handleDelete = async (id) => {
    if (window.confirm("Delete this task?")) {
      try {
        const response = await taskService.delete(id);
        if (response.success) {
          // Refresh the data to ensure consistency
          await fetchData();
        }
      } catch (error) {
        alert("Failed to delete task");
      }
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const { name, description, status, project } = form;
    if (!name.trim() || !description.trim()) return;

    try {
      setIsSubmitting(true);
      const taskData = {
        name: name.trim(),
        description: description.trim(),
        status,
        project: [project], // API expects project as an array
      };

      if (editingId) {
        const response = await taskService.update(editingId, taskData);
        if (response.success) {
          // Refresh the data to get the updated task with populated project
          await fetchData();
        }
      } else {
        const response = await taskService.create(taskData);
        if (response.success) {
          // Refresh the data to get the new task with populated project
          await fetchData();
        }
      }
      setIsModalOpen(false);
    } catch (error) {
      alert("Failed to save task");
    } finally {
      setIsSubmitting(false);
    }
  };

  const colDefs = useMemo(
    () => [
      {
        headerName: "Name",
        field: "name",
        width: 180,
        minWidth: 150,
      },
      {
        headerName: "Description",
        field: "description",
        width: 250,
        minWidth: 200,
      },
      {
        headerName: "Status",
        field: "status",
        width: 140,
        minWidth: 120,
        cellRenderer: (params) => {
          const status = params.value;
          const statusColors = {
            pending: "bg-yellow-100 text-yellow-800",
            active: "bg-green-100 text-green-800",
            completed: "bg-blue-100 text-blue-800",
            "on hold": "bg-gray-100 text-gray-800",
          };
          return (
            <span
              className={`px-2 py-1 rounded-full text-xs font-medium ${
                statusColors[status] || statusColors.pending
              }`}
            >
              {status}
            </span>
          );
        },
      },
      {
        headerName: "Project",
        field: "project",
        width: 180,
        minWidth: 150,
        cellRenderer: (params) => {
          const project = params.value;
          return project && project.length > 0
            ? project[0].projectName
            : "No Project";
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
          const task = params.data;
          return (
            <div className="space-x-3">
              {hasPermission(subPermissionMap.tasks.editIcon) && (
                <button
                  onClick={() => openEdit(task)}
                  className="text-blue-600 cursor-pointer p-1 rounded transition"
                  title="Edit"
                >
                  <Edit className="w-5 h-5" />
                </button>
              )}
              {hasPermission(subPermissionMap.tasks.deleteIcon) && (
                <button
                  onClick={() => handleDelete(task._id)}
                  className="text-red-600 cursor-pointer p-1 rounded transition"
                  title="Delete"
                >
                  <Trash2 className="w-5 h-5" />
                </button>
              )}
            </div>
          );
        },
      },
    ],
    []
  );

  // Row Data: The data to be displayed.
  const rowData = useMemo(() => {
    return tasks;
  }, [tasks]);

  return (
    <div className="p-6 h-screen px-10 sidebar-bg sidebar-text">
      {/* Top Bar */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between my-6">
        <h2 className="text-xl font-semibold">Tasks</h2>
        <div className="flex flex-col sm:flex-row items-center gap-4 mt-4 md:mt-0">
          <div className="flex items-center border rounded-md px-2 py-2 sidebar-border sidebar-input w-full sm:w-auto">
            <Search className="h-5 w-5 sidebar-secondary-text mr-2" />
            <input
              type="text"
              placeholder="Search tasks..."
              className="outline-none bg-transparent text-sm sidebar-text w-full"
              value={search}
              onChange={(e) => handleSearch(e.target.value)}
            />
          </div>
          {hasPermission(subPermissionMap.tasks.downloadButton) && (
            <button
              onClick={handleExport}
              className="bg-green-600 text-white px-4 py-2 rounded-md flex items-center hover:bg-green-700 w-full sm:w-auto"
              title="Export to CSV"
            >
              <Download className="h-5 w-5" />
            </button>
          )}
          {hasPermission(subPermissionMap.tasks.addButton) && (
            <button
              onClick={openAdd}
              className="flex items-center bg-primary text-white px-4 py-2 rounded-md hover:bg-primary/90 w-full sm:w-auto"
            >
              <Plus className="h-5 w-5 mr-1" /> Add Task
            </button>
          )}
        </div>
      </div>

      {/* AG Grid Table with Loading State */}
      <div className="ag-theme-alpine w-full rounded-lg shadow sidebar-table-bg h-[600px] overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center h-full">
            <div className="text-center">
              <Loader2 className="w-8 h-8 animate-spin text-primary mx-auto mb-2" />
              <span className="text-sm sidebar-secondary-text">
                Loading tasks...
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
                  No tasks found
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
              {editingId ? "Edit Task" : "Add New Task"}
            </h3>
            <form onSubmit={handleSubmit} className="space-y-4">
              {/* Name */}
              <div>
                <label className="block text-sm font-medium mb-1 sidebar-auth-text">
                  Name
                </label>
                <input
                  type="text"
                  value={form.name}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, name: e.target.value }))
                  }
                  className={formControl}
                  required
                  disabled={isSubmitting}
                />
              </div>
              {/* Description */}
              <div>
                <label className="block text-sm font-medium mb-1 sidebar-auth-text">
                  Description
                </label>
                <textarea
                  rows={3}
                  value={form.description}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, description: e.target.value }))
                  }
                  className={formControl}
                  required
                  disabled={isSubmitting}
                />
              </div>
              {/* Status */}
              <div>
                <label className="block text-sm font-medium mb-1 sidebar-auth-text">
                  Status
                </label>
                <select
                  value={form.status}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, status: e.target.value }))
                  }
                  className={formControl}
                  disabled={isSubmitting}
                >
                  {statusOptions.map((s) => (
                    <option key={s}>{s}</option>
                  ))}
                </select>
              </div>
              {/* Project */}
              <div>
                <label className="block text-sm font-medium mb-1 sidebar-auth-text">
                  Project
                </label>
                <select
                  value={form.project}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, project: e.target.value }))
                  }
                  className={formControl}
                  disabled={isSubmitting}
                >
                  <option value="">Select a project</option>
                  {projects.map((p) => (
                    <option key={p._id} value={p._id}>
                      {p.projectName}
                    </option>
                  ))}
                </select>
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
                      {editingId ? "Saving..." : "Adding Task..."}
                    </>
                  ) : editingId ? (
                    "Save Changes"
                  ) : (
                    "Add Task"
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
