import React, { useState, useMemo, useEffect, useRef } from "react";
import { Search, Plus, X, Edit, Trash2, Loader2, Download } from "lucide-react";
import { AgGridReact } from "ag-grid-react";
import { AllCommunityModule, ModuleRegistry } from "ag-grid-community";
import "ag-grid-community/styles/ag-grid.css";
import "ag-grid-community/styles/ag-theme-alpine.css";
import { taskStatusService } from "../../services";
import { toast } from "react-toastify";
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

export default function TaskStatus() {
  const { hasPermission } = usePermissions();
  const [taskStatuses, setTaskStatuses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [formData, setFormData] = useState({
    name: "",
    description: "",
    status: "active",
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [modalPosition, setModalPosition] = useState({ top: 0, left: 0 });

  const gridRef = useRef(null);

  const handleExport = () => {
    const columns = colDefs.filter((col) => col.field && col.headerName);
    exportGridToCSV(gridRef, columns, "task-statuses");
  };

  const handleSearch = (value) => {
    setSearch(value);
    if (gridRef.current && gridRef.current.api) {
      gridRef.current.api.setQuickFilter(value);
    }
  };

  // Fetch task statuses
  const fetchData = async () => {
    try {
      setLoading(true);
      const response = await taskStatusService.getAll();
      if (response?.success && response?.data) {
        setTaskStatuses(Array.isArray(response.data) ? response.data : []);
      }
    } catch (error) {
      console.error("Error fetching data:", error);
      toast.error("Failed to load data. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const openAddModal = (event) => {
    const button = event.currentTarget;
    const rect = button.getBoundingClientRect();
    const modalWidth = 400;
    const windowWidth = window.innerWidth;

    let leftPosition = rect.left;
    if (rect.left + modalWidth > windowWidth) {
      leftPosition = rect.left - modalWidth;
    }

    setModalPosition({
      top: rect.bottom + 5,
      left: leftPosition,
    });
    setEditingId(null);
    setFormData({
      name: "",
      description: "",
      status: "active",
    });
    setIsModalOpen(true);
  };

  const openEditModal = (taskStatus, event) => {
    const button = event.currentTarget;
    const rect = button.getBoundingClientRect();
    const modalWidth = 400;
    const padding = 20;
    let leftPosition = rect.left - modalWidth;

    if (leftPosition < padding) {
      leftPosition = padding;
    }

    setModalPosition({
      top: rect.bottom + 5,
      left: leftPosition,
    });
    setEditingId(taskStatus._id || taskStatus.id);
    setFormData({
      name: taskStatus.name || "",
      description: taskStatus.description || "",
      status: taskStatus.status || "active",
    });
    setIsModalOpen(true);
  };

  const handleDelete = async (id) => {
    if (!window.confirm("Are you sure you want to delete this task status?")) {
      return;
    }

    try {
      const response = await taskStatusService.delete(id);
      if (response?.success) {
        toast.success("Task status deleted successfully");
        await fetchData();
      } else {
        toast.error(response?.message || "Failed to delete task status");
      }
    } catch (error) {
      console.error("Delete error:", error);
      toast.error(error?.response?.data?.message || "Failed to delete task status");
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsSubmitting(true);

    try {
      const payload = {
        name: formData.name,
        description: formData.description,
        status: formData.status,
      };

      let response;
      if (editingId) {
        response = await taskStatusService.update(editingId, payload);
      } else {
        response = await taskStatusService.create(payload);
      }

      if (response?.success) {
        toast.success(
          editingId
            ? "Task status updated successfully"
            : "Task status added successfully"
        );
        closeModal();
        await fetchData();
      } else {
        toast.error(response?.message || "Failed to save task status");
      }
    } catch (error) {
      console.error("Submit error:", error);
      toast.error(error?.response?.data?.message || "Failed to save task status");
    } finally {
      setIsSubmitting(false);
    }
  };

  const closeModal = () => {
    setIsModalOpen(false);
    setEditingId(null);
    setFormData({
      name: "",
      description: "",
      status: "active",
    });
  };

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (isModalOpen && !event.target.closest(".inline-modal")) {
        closeModal();
      }
    };

    if (isModalOpen) {
      document.addEventListener("mousedown", handleClickOutside);
      return () =>
        document.removeEventListener("mousedown", handleClickOutside);
    }
  }, [isModalOpen]);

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
          const serialNumber = params.value || params.rowIndex + 1;
          return serialNumber < 10
            ? `0${serialNumber}`
            : serialNumber.toString();
        },
      },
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
        width: 120,
        minWidth: 100,
        cellRenderer: (params) => (
          <span
            className={`px-2 py-1 rounded-full text-xs font-medium ${
              params.value === "active"
                ? "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200"
                : "bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200"
            }`}
          >
            {params.value}
          </span>
        ),
      },
      {
        headerName: "Actions",
        field: "actions",
        width: 150,
        minWidth: 120,
        sortable: false,
        filter: false,
        cellRenderer: (params) => {
          const taskStatus = params.data;
          return (
            <div className="space-x-3">
              {hasPermission(subPermissionMap.taskStatus?.editIcon) && (
                <button
                  onClick={(e) => openEditModal(taskStatus, e)}
                  className="text-blue-600 cursor-pointer p-1 rounded transition"
                  title="Edit"
                >
                  <Edit className="w-5 h-5" />
                </button>
              )}
              {hasPermission(subPermissionMap.taskStatus?.deleteIcon) && (
                <button
                  onClick={() => handleDelete(taskStatus._id || taskStatus.id)}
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

  const rowData = useMemo(() => {
    return taskStatuses.map((taskStatus, index) => ({
      ...taskStatus,
      srNumber: index + 1,
    }));
  }, [taskStatuses]);

  return (
    <div className="p-4 h-screen px-10 sidebar-bg sidebar-text">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between my-6">
        <h2 className="font-semibold text-xl">Task Status</h2>
        <div className="flex flex-col sm:flex-row items-center gap-4 mt-4 md:mt-0">
          <div className="flex items-center border rounded-md px-2 py-2 sidebar-border sidebar-input w-full sm:w-auto">
            <Search className="h-5 w-5 sidebar-secondary-text mr-2" />
            <input
              type="text"
              placeholder="Search task statuses..."
              className="outline-none bg-transparent text-sm sidebar-text w-full"
              value={search}
              onChange={(e) => handleSearch(e.target.value)}
            />
          </div>
          {hasPermission(subPermissionMap.taskStatus?.downloadButton) && (
            <button
              onClick={handleExport}
              className="bg-green-600 text-white px-4 py-2 rounded-md flex items-center hover:bg-green-700 w-full sm:w-auto"
              title="Export to CSV"
            >
              <Download className="h-5 w-5" />
            </button>
          )}
          {hasPermission(subPermissionMap.taskStatus?.addButton) && (
            <button
              onClick={openAddModal}
              className="bg-primary text-white px-4 py-2 rounded-md flex items-center hover:bg-primary/90 w-full sm:w-auto"
            >
              <Plus className="h-5 w-5 mr-1" /> Add Task Status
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
                Loading task statuses...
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
                  No task statuses found
                </span>
              </div>
            )}
          />
        )}
      </div>

      {isModalOpen && (
        <div
          className="inline-modal fixed z-50"
          style={{
            top: `${modalPosition.top}px`,
            left: `${modalPosition.left}px`,
          }}
        >
          <div className="w-96 rounded-sm p-6 relative sidebar-modal-bg sidebar-modal-text shadow-lg border sidebar-border">
            <button
              onClick={closeModal}
              className="absolute top-3 right-3 sidebar-secondary-text hover:text-red-500"
            >
              <X className="h-5 w-5" />
            </button>
            <h2 className="text-xl font-bold mb-4">
              {editingId ? "Edit Task Status" : "Add Task Status"}
            </h2>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-medium mb-1 sidebar-text">
                  Name
                </label>
                <input
                  type="text"
                  placeholder="Enter task status name"
                  className="w-full px-3 py-2 rounded-sm outline-none sidebar-input sidebar-border sidebar-text"
                  value={formData.name}
                  onChange={(e) =>
                    setFormData((prev) => ({
                      ...prev,
                      name: e.target.value,
                    }))
                  }
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1 sidebar-text">
                  Description
                </label>
                <textarea
                  placeholder="Enter description"
                  className="w-full px-3 py-2 rounded-sm outline-none sidebar-input sidebar-border sidebar-text resize-none"
                  rows="3"
                  value={formData.description}
                  onChange={(e) =>
                    setFormData((prev) => ({
                      ...prev,
                      description: e.target.value,
                    }))
                  }
                  required
                />
              </div>

              <div>
                <label className="block text-sm font-medium mb-1 sidebar-text">
                  Status
                </label>
                <select
                  value={formData.status}
                  onChange={(e) =>
                    setFormData((prev) => ({ ...prev, status: e.target.value }))
                  }
                  className="w-full px-3 py-2 rounded-sm outline-none sidebar-input sidebar-border sidebar-text"
                  required
                >
                  <option value="active">Active</option>
                  <option value="inactive">Inactive</option>
                </select>
              </div>
              <div className="flex justify-end pt-4">
                <button
                  type="button"
                  onClick={closeModal}
                  className="px-4 py-2 rounded-md border mr-2 sidebar-border sidebar-secondary-text"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="bg-primary text-white px-4 py-2 rounded-md hover:bg-primary/90 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {isSubmitting
                    ? "Saving..."
                    : editingId
                    ? "Update"
                    : "Add"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

