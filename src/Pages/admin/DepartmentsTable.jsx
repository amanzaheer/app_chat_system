import React, { useState, useMemo, useEffect, useRef, useCallback } from "react";
import { Search, Plus, X, Edit, Trash2, Loader2, Download } from "lucide-react";
import { AgGridReact } from "ag-grid-react";
import { AllCommunityModule, ModuleRegistry } from "ag-grid-community";
import "ag-grid-community/styles/ag-grid.css";
import "ag-grid-community/styles/ag-theme-alpine.css";
import { departmentService, userService } from "../../services";
import { toast } from "react-toastify";
import {
  exportGridToCSV,
  getPaginationConfig,
  getSearchConfig,
  getDefaultColDef,
} from "../../utils/tableUtils";
import usePermissions from "../../lib/userPermission";
import { subPermissionMap } from "../../config/subPermissionMap";

ModuleRegistry.registerModules([AllCommunityModule]);

export default function DepartmentsTable() {
  const { hasPermission } = usePermissions();

  const [departments, setDepartments] = useState([]);
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingDepartmentId, setEditingDepartmentId] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [formData, setFormData] = useState({
    departmentName: "",
    description: "",
    managerId: "",
    status: "active",
  });

  const [modalPosition, setModalPosition] = useState({ top: 0, left: 0 });

  const gridRef = useRef(null);

  /* ================= FETCH DATA ================= */

  const fetchData = async () => {
    try {
      setLoading(true);
      const [depRes, userRes] = await Promise.all([
        departmentService.getAll(),
        userService.getAllUsers(),
      ]);

      setDepartments(depRes?.data || depRes || []);
      setUsers(userRes?.data || userRes || []);
    } catch (error) {
      toast.error("Failed to load data");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  /* ================= SEARCH ================= */

  const handleSearch = (value) => {
    setSearch(value);
    if (gridRef.current?.api) {
      gridRef.current.api.setQuickFilter(value);
    }
  };

  /* ================= MODAL ================= */

  const openAddModal = (event) => {
    const rect = event.currentTarget.getBoundingClientRect();
    setModalPosition({ top: rect.bottom + 5, left: rect.left });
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
    const rect = event.currentTarget.getBoundingClientRect();
    setModalPosition({ top: rect.bottom + 5, left: rect.left - 400 });

    setEditingDepartmentId(department._id || department.id);
    setFormData({
      departmentName: department.departmentName,
      description: department.description,
      managerId: department.managerId || "",
      status: department.status,
    });

    setIsModalOpen(true);
  };

  const closeModal = () => {
    setIsModalOpen(false);
  };

  /* ================= CRUD ================= */

  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsSubmitting(true);

    try {
      if (editingDepartmentId) {
        await departmentService.update(editingDepartmentId, formData);
        toast.success("Department updated");
      } else {
        await departmentService.create(formData);
        toast.success("Department created");
      }

      closeModal();
      fetchData();
    } catch {
      toast.error("Operation failed");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm("Delete this department?")) return;

    try {
      await departmentService.delete(id);
      toast.success("Deleted successfully");
      fetchData();
    } catch {
      toast.error("Delete failed");
    }
  };

  /* ================= GRID ================= */

  const getManagerName = (id) => {
    const user = users.find((u) => u._id === id || u.id === id);
    return user?.name || user?.email || "No Manager";
  };

  const colDefs = useMemo(
    () => [
      {
        headerName: "SR#",
        valueGetter: (params) => params.node.rowIndex + 1,
        width: 80,
      },
      { headerName: "Department", field: "departmentName" },
      { headerName: "Description", field: "description" },
      {
        headerName: "Manager",
        field: "managerId",
        cellRenderer: (params) => getManagerName(params.value),
      },
      {
        headerName: "Status",
        field: "status",
      },
      {
        headerName: "Actions",
        cellRenderer: (params) => (
          <div className="flex gap-3">
            {hasPermission(subPermissionMap.departments.editIcon) && (
              <Edit
                className="cursor-pointer text-blue-600"
                onClick={(e) => openEditModal(params.data, e)}
              />
            )}
            {hasPermission(subPermissionMap.departments.deleteIcon) && (
              <Trash2
                className="cursor-pointer text-red-600"
                onClick={() =>
                  handleDelete(params.data._id || params.data.id)
                }
              />
            )}
          </div>
        ),
      },
    ],
    [users]
  );

  const rowData = useMemo(() => departments || [], [departments]);

  const handleExport = useCallback(() => {
    exportGridToCSV(gridRef, colDefs, "departments");
  }, [colDefs]);

  /* ================= RETURN ================= */

  return (
    <div className="p-6 sidebar-bg sidebar-text">

      {/* HEADER */}
      <div className="flex justify-between items-center mb-6 flex-wrap gap-4">
        <h2 className="text-xl font-semibold">Departments</h2>

        <div className="flex items-center gap-3 flex-wrap">

          <div className="flex items-center border px-3 py-2 rounded">
            <Search className="w-4 h-4 mr-2" />
            <input
              type="text"
              placeholder="Search..."
              value={search}
              onChange={(e) => handleSearch(e.target.value)}
              className="outline-none bg-transparent"
            />
          </div>

          {hasPermission(subPermissionMap.departments.downloadButton) && (
            <button
              onClick={handleExport}
              className="bg-green-600 text-white px-4 py-2 rounded flex items-center gap-1"
            >
              <Download size={16} /> Export
            </button>
          )}

          {hasPermission(subPermissionMap.departments.addButton) && (
            <button
              onClick={openAddModal}
              className="bg-primary text-white px-4 py-2 rounded flex items-center gap-1"
            >
              <Plus size={16} /> Add
            </button>
          )}
        </div>
      </div>

      {/* GRID */}
      <div
        className="ag-theme-alpine rounded shadow"
        style={{ height: 600 }}
      >
        {loading ? (
          <div className="flex items-center justify-center h-full">
            <div className="text-center">
              <Loader2 className="w-8 h-8 animate-spin mx-auto mb-2" />
              <span>Loading departments...</span>
            </div>
          </div>
        ) : (
          <AgGridReact
            ref={gridRef}
            rowData={rowData}
            columnDefs={colDefs}
            defaultColDef={getDefaultColDef()}
            {...getPaginationConfig(25)}
            {...getSearchConfig()}
            animateRows
          />
        )}
      </div>

      {/* MODAL */}
      {isModalOpen && (
        <div
          className="fixed z-50 bg-white shadow-lg p-6 rounded w-96"
          style={{ top: modalPosition.top, left: modalPosition.left }}
        >
          <button
            onClick={closeModal}
            className="absolute top-3 right-3"
          >
            <X size={18} />
          </button>

          <h3 className="text-lg font-semibold mb-4">
            {editingDepartmentId ? "Edit Department" : "Add Department"}
          </h3>

          <form onSubmit={handleSubmit} className="space-y-4">

            <input
              type="text"
              placeholder="Department Name"
              value={formData.departmentName}
              onChange={(e) =>
                setFormData({ ...formData, departmentName: e.target.value })
              }
              required
              className="w-full border px-3 py-2 rounded"
            />

            <textarea
              placeholder="Description"
              value={formData.description}
              onChange={(e) =>
                setFormData({ ...formData, description: e.target.value })
              }
              required
              className="w-full border px-3 py-2 rounded"
            />

            <select
              value={formData.managerId}
              onChange={(e) =>
                setFormData({ ...formData, managerId: e.target.value })
              }
              className="w-full border px-3 py-2 rounded"
            >
              <option value="">Select Manager</option>
              {users.map((u) => (
                <option key={u._id || u.id} value={u._id || u.id}>
                  {u.name || u.email}
                </option>
              ))}
            </select>

            <select
              value={formData.status}
              onChange={(e) =>
                setFormData({ ...formData, status: e.target.value })
              }
              className="w-full border px-3 py-2 rounded"
            >
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </select>

            <div className="flex justify-end gap-2">
              <button type="button" onClick={closeModal} className="border px-4 py-2 rounded">
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                className="bg-primary text-white px-4 py-2 rounded"
              >
                {isSubmitting ? "Saving..." : "Save"}
              </button>
            </div>

          </form>
        </div>
      )}

    </div>
  );
}