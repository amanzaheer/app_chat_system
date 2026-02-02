import React, { useState, useMemo, useEffect, useRef } from "react";
import { Search, Plus, X, Edit, Trash2, Loader2, Download } from "lucide-react";
import { AgGridReact } from "ag-grid-react";
import { AllCommunityModule, ModuleRegistry } from "ag-grid-community";
import "ag-grid-community/styles/ag-grid.css";
import "ag-grid-community/styles/ag-theme-alpine.css";

import {
  teamMembersData,
  staticDepartmentsData,
  staticReferenceData,
} from "../../assets/data";
// API calls commented out - using static data temporarily
// import { departmentService, userService } from "../../services";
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

export default function DepartmentsTable() {
  const { hasPermission, permissions } = usePermissions();
  // Initialize with static data
  const [departments, setDepartments] = useState([...staticDepartmentsData]);
  const [loading, setLoading] = useState(false); // No loading needed for static data
  const [search, setSearch] = useState("");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingDepartmentId, setEditingDepartmentId] = useState(null);
  const [formData, setFormData] = useState({
    departmentName: "",
    description: "",
    managerId: "",
    status: "active",
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [users, setUsers] = useState([]);
  const [modalPosition, setModalPosition] = useState({ top: 0, left: 0 });

  // AG Grid ref for export functionality
  const gridRef = useRef(null);

  // Export functionality
  const handleExport = () => {
    const columns = colDefs.filter((col) => col.field && col.headerName);
    exportGridToCSV(gridRef, columns, "departments");
  };

  // Handle search with AG Grid quick filter
  const handleSearch = (value) => {
    setSearch(value);
    if (gridRef.current && gridRef.current.api) {
      gridRef.current.api.setQuickFilter(value);
    }
  };

  // API calls commented out - using static data temporarily
  // useEffect(() => {
  //   fetchDepartments();
  //   fetchUsers();
  // }, []);

  // const fetchDepartments = async () => {
  //   try {
  //     setLoading(true);
  //     const response = await departmentService.getAll();
  //     if (response.success) {
  //       setDepartments(response.data || []);
  //     } else {
  //       toast.error(response.message || "Failed to fetch departments");
  //     }
  //   } catch (error) {
  //     console.error("Error fetching departments:", error);
  //     toast.error("Failed to fetch departments");
  //   } finally {
  //     setLoading(false);
  //   }
  // };

  // Initialize users from static reference data
  useEffect(() => {
    setUsers(staticReferenceData.users);
  }, []);

  const openAddModal = (event) => {
    const button = event.currentTarget;
    const rect = button.getBoundingClientRect();
    const modalWidth = 400;
    const windowWidth = window.innerWidth;

    // Check if modal would go outside the right edge
    let leftPosition = rect.left;
    if (rect.left + modalWidth > windowWidth) {
      // Position modal to the left of the button
      leftPosition = rect.left - modalWidth;
    }

    setModalPosition({
      top: rect.bottom + 5,
      left: leftPosition,
    });
    setEditingDepartmentId(null);
    setFormData({
      departmentName: "",
      description: "",
      managerId: "",
      status: "active",
    });
    setIsModalOpen(true);
  };

  const openEditModal = (department, event) => {
    const button = event.currentTarget;
    const rect = button.getBoundingClientRect();
    const modalWidth = 400;
    const padding = 20;

    // For edit buttons, always open to the left side
    let leftPosition = rect.left - modalWidth;

    // If opening to the left would go outside the window, adjust to stay within bounds
    if (leftPosition < padding) {
      leftPosition = padding;
    }

    setModalPosition({
      top: rect.bottom + 5,
      left: leftPosition,
    });
    setEditingDepartmentId(department._id || department.id);
    setFormData({
      departmentName: department.departmentName || "",
      description: department.description || "",
      managerId: department.managerId || "",
      status: department.status || "active",
    });
    setIsModalOpen(true);
  };

  const handleDelete = async (id) => {
    if (!window.confirm("Are you sure you want to delete this department?")) {
      return;
    }

    try {
      // API call commented out - using local state management
      // const response = await departmentService.delete(id);
      // if (response.success) {
      //   toast.success("Department deleted successfully");
      //   fetchDepartments();
      // } else {
      //   toast.error(response.message || "Failed to delete department");
      // }

      // Local state management for static data
      setDepartments((prev) => prev.filter((d) => (d._id || d.id) !== id));
      toast.success("Department deleted successfully");
    } catch (error) {
      toast.error("Failed to delete department");
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsSubmitting(true);

    try {
      const payload = {
        _id: editingDepartmentId || `dept_${Date.now()}`,
        departmentName: formData.departmentName,
        description: formData.description,
        managerId: formData.managerId === "" ? null : formData.managerId,
        status: formData.status,
      };

      // API calls commented out - using local state management
      // let response;
      // if (editingDepartmentId) {
      //   response = await departmentService.update(editingDepartmentId, payload);
      // } else {
      //   response = await departmentService.create(payload);
      // }
      // if (response.success) {
      //   toast.success(
      //     editingDepartmentId
      //       ? "Department updated successfully"
      //       : "Department added successfully"
      //   );
      //   closeModal();
      //   fetchDepartments();
      // } else {
      //   toast.error(response.message || "Operation failed");
      // }

      // Local state management for static data
      if (editingDepartmentId) {
        // Update existing department
        setDepartments((prev) =>
          prev.map((d) =>
            (d._id || d.id) === editingDepartmentId ? payload : d
          )
        );
      } else {
        // Add new department
        setDepartments((prev) => [...prev, payload]);
      }
      toast.success(
        editingDepartmentId
          ? "Department updated successfully"
          : "Department added successfully"
      );
      closeModal();
    } catch (error) {
      toast.error("Failed to save department");
    } finally {
      setIsSubmitting(false);
    }
  };

  const closeModal = () => {
    setIsModalOpen(false);
    setEditingDepartmentId(null);
    setFormData({
      departmentName: "",
      description: "",
      managerId: "",
      status: "active",
    });
  };

  // Close modal when clicking outside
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

  const getManagerName = (managerId) => {
    if (!managerId) return "No Manager";
    const user = users.find((u) => u._id === managerId || u.id === managerId);
    return user ? user.name || user.username : managerId;
  };

  // Column Definitions: Defines the columns to be displayed.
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
        headerName: "Department Name",
        field: "departmentName",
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
        headerName: "Manager",
        field: "managerId",
        width: 180,
        minWidth: 150,
        cellRenderer: (params) => getManagerName(params.value),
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
          const department = params.data;
          return (
            <div className="space-x-3">
              {hasPermission(subPermissionMap.departments.editIcon) && (
                <button
                  onClick={(e) => openEditModal(department, e)}
                  className="text-blue-600 cursor-pointer p-1 rounded transition"
                  title="Edit"
                >
                  <Edit className="w-5 h-5" />
                </button>
              )}
              {hasPermission(subPermissionMap.departments.deleteIcon) && (
                <button
                  onClick={() => handleDelete(department._id || department.id)}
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
    [users, permissions] // Include permissions so colDefs updates when permissions change
  );

  const rowData = useMemo(() => {
    return departments.map((department, index) => ({
      ...department,
      srNumber: index + 1, // Add serial number to each row
    }));
  }, [departments]);

  return (
    <div className="p-4 h-screen px-10 sidebar-bg sidebar-text">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between my-6">
        <h2 className="font-semibold text-xl">Departments</h2>
        <div className="flex flex-col sm:flex-row items-center gap-4 mt-4 md:mt-0">
          <div className="flex items-center border rounded-md px-2 py-2 sidebar-border sidebar-input w-full sm:w-auto">
            <Search className="h-5 w-5 sidebar-secondary-text mr-2" />
            <input
              type="text"
              placeholder="Search departments..."
              className="outline-none bg-transparent text-sm sidebar-text w-full"
              value={search}
              onChange={(e) => handleSearch(e.target.value)}
            />
          </div>
          {hasPermission(subPermissionMap.departments.downloadButton) && (
            <button
              onClick={handleExport}
              className="bg-green-600 text-white px-4 py-2 rounded-md flex items-center hover:bg-green-700 w-full sm:w-auto"
              title="Export to CSV"
            >
              <Download className="h-5 w-5" />
            </button>
          )}
          {hasPermission(subPermissionMap.departments.addButton) && (
            <button
              onClick={openAddModal}
              className="bg-primary text-white px-4 py-2 rounded-md flex items-center hover:bg-primary/90 w-full sm:w-auto"
            >
              <Plus className="h-5 w-5 mr-1" /> Add Department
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
                Loading departments...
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
                  No departments found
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
              {editingDepartmentId ? "Edit Department" : "Add Department"}
            </h2>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-medium mb-1 sidebar-text">
                  Department Name
                </label>
                <input
                  type="text"
                  placeholder="Enter department name"
                  className="w-full px-3 py-2 rounded-sm outline-none sidebar-input sidebar-border sidebar-text"
                  value={formData.departmentName}
                  onChange={(e) =>
                    setFormData((prev) => ({
                      ...prev,
                      departmentName: e.target.value,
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
                  placeholder="Enter department description"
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
                  Manager
                </label>
                <select
                  value={formData.managerId}
                  onChange={(e) =>
                    setFormData((prev) => ({
                      ...prev,
                      managerId: e.target.value,
                    }))
                  }
                  className="w-full px-3 py-2 rounded-sm outline-none sidebar-input sidebar-border sidebar-text"
                >
                  <option value="">Select Manager (Optional)</option>
                  {users.map((user) => (
                    <option
                      key={user._id || user.id}
                      value={user._id || user.id}
                    >
                      {user.name || user.username}
                    </option>
                  ))}
                </select>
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
                    : editingDepartmentId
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
