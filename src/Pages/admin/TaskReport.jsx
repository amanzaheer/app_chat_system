import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  BarChart3,
  Download,
  Edit,
  Eye,
  Filter,
  Loader2,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { AgGridReact } from "ag-grid-react";
import { AllCommunityModule, ModuleRegistry } from "ag-grid-community";
import "ag-grid-community/styles/ag-grid.css";
import "ag-grid-community/styles/ag-theme-alpine.css";
import { toast } from "react-toastify";

import { projectService, taskService } from "../../services";
import usePermissions from "../../lib/userPermission";
import { subPermissionMap } from "../../config/subPermissionMap";
import {
  exportGridToCSV,
  getDefaultColDef,
  getPaginationConfig,
  getSearchConfig,
} from "../../utils/tableUtils";

import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
} from "../../Components/ui/drawer";

ModuleRegistry.registerModules([AllCommunityModule]);

const statusOptions = ["pending", "active", "completed", "on hold"];

const formatDateTime = (value) => {
  if (!value) return "-";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "-";
  return d.toLocaleString();
};

const safeText = (value) => {
  if (value === null || value === undefined) return "";
  return String(value);
};

export default function TaskReport() {
  const { hasPermission } = usePermissions();

  const [tasks, setTasks] = useState([]);
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [projectFilter, setProjectFilter] = useState("");

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [form, setForm] = useState({
    name: "",
    description: "",
    status: statusOptions[0],
    project: "",  
  });

  const [detailsOpen, setDetailsOpen] = useState(false);
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [selectedTask, setSelectedTask] = useState(null);

  const gridRef = useRef(null);

  const formControl =
    "w-full px-3 py-2 rounded-md outline-none focus:ring-2 focus:ring-indigo-500 sidebar-input sidebar-auth-text sidebar-auth-placeholder sidebar-auth-bg sidebar-auth-border border";

  const fetchData = async () => {
    try {
      setLoading(true);
      const [tasksResponse, projectsResponse] = await Promise.all([
        taskService.getAll(),
        projectService.getAll(),
      ]);

      if (tasksResponse?.success) setTasks(tasksResponse.data || []);
      else setTasks([]);

      if (projectsResponse?.success) setProjects(projectsResponse.data || []);
      else setProjects([]);
    } catch {
      toast.error("Failed to load Task Report data");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleSearch = (value) => {
    setSearch(value);
    if (gridRef.current && gridRef.current.api) {
      gridRef.current.api.setQuickFilter(value);
    }
  };

  const handleExport = () => {
    const columns = colDefs.filter((col) => col.field && col.headerName);
    exportGridToCSV(gridRef, columns, "task_report");
  };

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
      name: safeText(t.name),
      description: safeText(t.description),
      status: t.status || statusOptions[0],
      project: t.project?.[0]?._id || "",
    });
    setIsModalOpen(true);
  };

  const handleDelete = async (id) => {
    if (!id) return;
    if (!window.confirm("Delete this task?")) return;
    try {
      const response = await taskService.delete(id);
      if (response?.success) {
        toast.success("Task deleted");
        await fetchData();
      } else {
        toast.error(response?.message || "Failed to delete task");
      }
    } catch {
      toast.error("Failed to delete task");
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const { name, description, status, project } = form;
    if (!name.trim() || !description.trim()) {
      toast.error("Name and description are required");
      return;
    }

    try {
      setIsSubmitting(true);
      const payload = {
        name: name.trim(),
        description: description.trim(),
        status,
        project: project ? [project] : [],
      };

      const response = editingId
        ? await taskService.update(editingId, payload)
        : await taskService.create(payload);

      if (response?.success) {
        toast.success(editingId ? "Task updated" : "Task created");
        setIsModalOpen(false);
        await fetchData();
      } else {
        toast.error(response?.message || "Failed to save task");
      }
    } catch {
      toast.error("Failed to save task");
    } finally {
      setIsSubmitting(false);
    }
  };

  const openDetails = async (taskOrId) => {
    const id = typeof taskOrId === "string" ? taskOrId : taskOrId?._id;
    if (!id) return;
    setDetailsOpen(true);
    setSelectedTask(null);
    setDetailsLoading(true);
    try {
      const res = await taskService.getById(id);
      if (res?.success) {
        setSelectedTask(res.data || null);
      } else {
        toast.error(res?.message || "Failed to load task details");
      }
    } catch {
      toast.error("Failed to load task details");
    } finally {
      setDetailsLoading(false);
    }
  };

  const filteredTasks = useMemo(() => {
    return (tasks || []).filter((t) => {
      const matchStatus = statusFilter ? t.status === statusFilter : true;
      const matchProject = projectFilter
        ? (t.project?.[0]?._id || "") === projectFilter
        : true;
      return matchStatus && matchProject;
    });
  }, [tasks, statusFilter, projectFilter]);

  const stats = useMemo(() => {
    const all = filteredTasks || [];
    const counts = all.reduce(
      (acc, t) => {
        const s = (t.status || "").toLowerCase();
        if (acc[s] !== undefined) acc[s] += 1;
        return acc;
      },
      { pending: 0, active: 0, completed: 0, "on hold": 0 }
    );
    return {
      total: all.length,
      pending: counts.pending,
      active: counts.active,
      completed: counts.completed,
      onHold: counts["on hold"],
    };
  }, [filteredTasks]);

  const colDefs = useMemo(
    () => [
      {
        headerName: "Name",
        field: "name",
        width: 220,
        minWidth: 160,
      },
      {
        headerName: "Status",
        field: "status",
        width: 140,
        minWidth: 120,
        cellRenderer: (params) => {
          const status = (params.value || "pending").toLowerCase();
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
        width: 240,
        minWidth: 180,
        cellRenderer: (params) => {
          const project = params.value;
          return project && project.length > 0
            ? project[0]?.projectName || "—"
            : "No Project";
        },
      },
      {
        headerName: "Created",
        field: "createdAt",
        width: 190,
        minWidth: 170,
        valueFormatter: (params) => formatDateTime(params.value),
      },
      {
        headerName: "Actions",
        field: "actions",
        width: 190,
        minWidth: 160,
        sortable: false,
        filter: false,
        cellRenderer: (params) => {
          const task = params.data;
          return (
            <div className="space-x-3">
              <button
                onClick={() => openDetails(task)}
                className="text-indigo-600 cursor-pointer p-1 rounded transition"
                title="View"
              >
                <Eye className="w-5 h-5" />
              </button>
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
    [hasPermission]
  );

  return (
    <div className="p-6 h-screen px-10 sidebar-bg sidebar-text">
      <div className="flex flex-col gap-4">
        <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <div className="h-9 w-9 rounded-lg bg-gradient-to-br from-indigo-500 to-violet-500 flex items-center justify-center shadow-sm">
                <BarChart3 className="h-5 w-5 text-white" />
              </div>
              <h2 className="text-xl font-semibold">Task Report</h2>
            </div>
            <p className="text-sm sidebar-secondary-text">
              Monitor tasks, filter by status/project, view details, and export.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
            <div className="flex items-center border rounded-md px-2 py-2 sidebar-border sidebar-input w-full sm:w-[260px]">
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
                className="bg-green-600 text-white px-4 py-2 rounded-md flex items-center hover:bg-green-700"
                title="Export to CSV"
              >
                <Download className="h-5 w-5" />
              </button>
            )}

            {hasPermission(subPermissionMap.tasks.addButton) && (
              <button
                onClick={openAdd}
                className="flex items-center bg-primary text-white px-4 py-2 rounded-md hover:bg-primary/90"
              >
                <Plus className="h-5 w-5 mr-1" /> New Task
              </button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="rounded-xl border sidebar-border sidebar-table-bg p-4">
            <div className="text-xs sidebar-secondary-text">Total</div>
            <div className="text-2xl font-semibold mt-1">{stats.total}</div>
          </div>
          <div className="rounded-xl border sidebar-border sidebar-table-bg p-4">
            <div className="text-xs sidebar-secondary-text">Active</div>
            <div className="text-2xl font-semibold mt-1">{stats.active}</div>
          </div>
          <div className="rounded-xl border sidebar-border sidebar-table-bg p-4">
            <div className="text-xs sidebar-secondary-text">Completed</div>
            <div className="text-2xl font-semibold mt-1">{stats.completed}</div>
          </div>
          <div className="rounded-xl border sidebar-border sidebar-table-bg p-4">
            <div className="text-xs sidebar-secondary-text">On hold</div>
            <div className="text-2xl font-semibold mt-1">{stats.onHold}</div>
          </div>
        </div>

        <div className="rounded-xl border sidebar-border sidebar-table-bg p-4">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
            <div className="flex items-center gap-2">
              <Filter className="h-4 w-4 sidebar-secondary-text" />
              <span className="text-sm font-medium">Filters</span>
            </div>

            <div className="flex flex-col sm:flex-row gap-3">
              <select
                className={formControl}
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
              >
                <option value="">All statuses</option>
                {statusOptions.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>

              <select
                className={formControl}
                value={projectFilter}
                onChange={(e) => setProjectFilter(e.target.value)}
              >
                <option value="">All projects</option>
                {projects.map((p) => (
                  <option key={p._id} value={p._id}>
                    {p.projectName}
                  </option>
                ))}
              </select>

              <button
                onClick={() => {
                  setStatusFilter("");
                  setProjectFilter("");
                }}
                className="px-4 py-2 border rounded-md sidebar-border sidebar-secondary-text hover:bg-accent"
                title="Clear filters"
              >
                Clear
              </button>
            </div>
          </div>
        </div>

        <div className="ag-theme-alpine w-full rounded-xl shadow sidebar-table-bg h-[560px] overflow-hidden">
          {loading ? (
            <div className="flex items-center justify-center h-full">
              <div className="text-center">
                <Loader2 className="w-8 h-8 animate-spin text-primary mx-auto mb-2" />
                <span className="text-sm sidebar-secondary-text">
                  Loading report...
                </span>
              </div>
            </div>
          ) : (
            <AgGridReact
              ref={gridRef}
              rowData={filteredTasks}
              columnDefs={colDefs}
              defaultColDef={{ ...getDefaultColDef(), filter: false }}
              {...getPaginationConfig(25)}
              {...getSearchConfig()}
              suppressMenuFilterPanel={true}
              rowHeight={60}
              headerHeight={50}
              suppressCellFocus={true}
              suppressRowClickSelection={true}
              onRowDoubleClicked={(e) => openDetails(e.data)}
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
      </div>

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
              {editingId ? "Edit Task" : "Create Task"}
            </h3>
            <form onSubmit={handleSubmit} className="space-y-4">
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
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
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
              </div>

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
                      <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2" />
                      {editingId ? "Saving..." : "Creating..."}
                    </>
                  ) : editingId ? (
                    "Save Changes"
                  ) : (
                    "Create Task"
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <Drawer open={detailsOpen} onOpenChange={setDetailsOpen}>
        <DrawerContent
          side="right"
          open={detailsOpen}
          onClose={() => setDetailsOpen(false)}
          className="w-full sm:w-[420px]"
        >
          <DrawerHeader>
            <DrawerTitle>Task Details</DrawerTitle>
            <DrawerDescription>
              {detailsLoading
                ? "Loading task..."
                : selectedTask?.name
                ? selectedTask.name
                : "—"}
            </DrawerDescription>
            <DrawerClose onClick={() => setDetailsOpen(false)} />
          </DrawerHeader>

          <div className="flex-1 overflow-y-auto px-6 py-4 space-y-4">
            {detailsLoading ? (
              <div className="flex items-center gap-2 sidebar-secondary-text">
                <Loader2 className="h-4 w-4 animate-spin" />
                Loading details...
              </div>
            ) : selectedTask ? (
              <>
                <div>
                  <div className="text-xs sidebar-secondary-text">ID</div>
                  <div className="text-sm break-all">{selectedTask._id}</div>
                </div>
                <div>
                  <div className="text-xs sidebar-secondary-text">Status</div>
                  <div className="text-sm">{safeText(selectedTask.status)}</div>
                </div>
                <div>
                  <div className="text-xs sidebar-secondary-text">Project</div>
                  <div className="text-sm">
                    {selectedTask.project?.[0]?.projectName || "No Project"}
                  </div>
                </div>
                <div>
                  <div className="text-xs sidebar-secondary-text">Created</div>
                  <div className="text-sm">
                    {formatDateTime(selectedTask.createdAt)}
                  </div>
                </div>
                <div>
                  <div className="text-xs sidebar-secondary-text">
                    Description
                  </div>
                  <div className="text-sm whitespace-pre-wrap">
                    {safeText(selectedTask.description) || "—"}
                  </div>
                </div>
              </>
            ) : (
              <div className="text-sm sidebar-secondary-text">
                No task selected.
              </div>
            )}
          </div>

          <DrawerFooter>
            {selectedTask &&
              hasPermission(subPermissionMap.tasks.editIcon) && (
                <button
                  onClick={() => {
                    openEdit(selectedTask);
                    setDetailsOpen(false);
                  }}
                  className="px-4 py-2 bg-primary text-white rounded-md hover:bg-primary/90 flex items-center justify-center gap-2"
                >
                  <Edit className="h-4 w-4" />
                  Edit
                </button>
              )}

            {selectedTask &&
              hasPermission(subPermissionMap.tasks.deleteIcon) && (
                <button
                  onClick={async () => {
                    await handleDelete(selectedTask._id);
                    setDetailsOpen(false);
                  }}
                  className="px-4 py-2 border rounded-md sidebar-border text-red-600 hover:bg-red-50"
                >
                  Delete
                </button>
              )}

            <button
              onClick={() => setDetailsOpen(false)}
              className="px-4 py-2 border rounded-md sidebar-border sidebar-secondary-text hover:bg-accent"
            >
              Close
            </button>
          </DrawerFooter>
        </DrawerContent>
      </Drawer>
    </div>
  );
}


