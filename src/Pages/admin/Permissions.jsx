import React, { useEffect, useMemo, useRef, useState } from "react";
import { AgGridReact } from "ag-grid-react";
import { AllCommunityModule, ModuleRegistry } from "ag-grid-community";
import { Search, Plus, X, Edit, Trash2, Download, Loader2 } from "lucide-react";
import "ag-grid-community/styles/ag-grid.css";
import "ag-grid-community/styles/ag-theme-alpine.css";
import { toast } from "react-toastify";
import { useTheme } from "../../store/useTheme";
import {
  exportGridToCSV,
  getDefaultColDef,
  getPaginationConfig,
  getSearchConfig,
} from "../../utils/tableUtils";
import { permissionsService } from "../../services";
import usePermissions from "../../lib/userPermission";
import { subPermissionMap } from "../../config/subPermissionMap";

// Register all Community features
ModuleRegistry.registerModules([AllCommunityModule]);

// Helper function to format date
const formatDate = (dateString) => {
  if (!dateString) return "-";
  try {
    const date = new Date(dateString);
    return date.toLocaleString("en-US", {
      weekday: "short",
      month: "short",
      day: "numeric",
      year: "numeric",
      hour: "numeric",
      minute: "2-digit",
    });
  } catch {
    return dateString;
  }
};

// Helper function to map API response to table format
const mapPermissionToTableFormat = (apiPermission) => {
  return {
    id: apiPermission._id,
    name: apiPermission.permissionName || "",
    key: apiPermission.permissionKey || "",
    sequence: apiPermission.permissionSequence || 1,
    subPermissions: (apiPermission.subPermissions || []).map((sub) => ({
      name: sub.permissionName || "",
      key: sub.permissionKey || "",
      sequence: sub.permissionSequence || 1,
      _id: sub._id,
    })),
    createdAt: formatDate(apiPermission.createdAt),
    updatedAt: formatDate(apiPermission.updatedAt),
  };
};

function generateKeyFromName(name) {
  return (name || "").toLowerCase().trim().replace(/\s+/g, "_");
}

export default function Permissions() {
  const { darkMode } = useTheme();
  const { hasPermission } = usePermissions();
  const gridRef = useRef(null);

  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState("");
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 25,
    total: 0,
    totalPages: 0,
  });
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [showDrawerMount, setShowDrawerMount] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState({
    name: "",
    sequence: 1,
  });
  const [subForm, setSubForm] = useState({ name: "", sequence: 1 });
  const [subPermissions, setSubPermissions] = useState([]);
  // Track original sub-permissions when editing (to detect changes)
  const [originalSubPermissions, setOriginalSubPermissions] = useState([]);
  // Nested sub-permission add state
  const [nestedForm, setNestedForm] = useState({
    parentIndex: null,
    name: "",
    sequence: 1,
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const searchTimeoutRef = useRef(null);
  // Delete confirmation modal state
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [permissionToDelete, setPermissionToDelete] = useState(null);

  // Load permissions from API
  const loadPermissions = async (params = {}) => {
    try {
      setLoading(true);
      const {
        page = pagination.page,
        limit = pagination.limit,
        search: searchQuery = search,
      } = params;

      const response = await permissionsService.getAllPermissions({
        page,
        limit,
        search: searchQuery,
      });

      if (response && response.success && response.data) {
        const {
          permissions: permissionsArray,
          total,
          page: currentPage,
          limit: currentLimit,
          totalPages,
        } = response.data;

        const permissionsData = Array.isArray(permissionsArray)
          ? permissionsArray
          : [];

        // Map API response to table format
        const mappedPermissions = permissionsData.map(
          mapPermissionToTableFormat
        );

        setItems(mappedPermissions);
        setPagination({
          page: currentPage || page,
          limit: currentLimit || limit,
          total: total || 0,
          totalPages: totalPages || 0,
        });
      } else {
        console.warn("Unexpected API response format:", response);
        setItems([]);
        setPagination((prev) => ({ ...prev, total: 0, totalPages: 0 }));
      }
    } catch (error) {
      console.error("Failed to load permissions:", error);
      setItems([]);
      setPagination((prev) => ({ ...prev, total: 0, totalPages: 0 }));
    } finally {
      setLoading(false);
    }
  };

  // Load permissions on component mount
  useEffect(() => {
    loadPermissions();
  }, []);

  // Cleanup search timeout on unmount
  useEffect(() => {
    return () => {
      if (searchTimeoutRef.current) {
        clearTimeout(searchTimeoutRef.current);
      }
    };
  }, []);

  // Export
  const handleExport = () => {
    const columns = colDefs.filter((c) => c.field && c.headerName);
    exportGridToCSV(gridRef, columns, "permissions");
  };

  // Drawer mount/unmount for animation
  useEffect(() => {
    if (isDrawerOpen) setShowDrawerMount(true);
    else if (showDrawerMount) {
      const t = setTimeout(() => setShowDrawerMount(false), 300);
      return () => clearTimeout(t);
    }
  }, [isDrawerOpen]);

  const openAdd = () => {
    setEditingId(null);
    setForm({ name: "", sequence: 1 });
    setSubForm({ name: "", sequence: 1 });
    setSubPermissions([]);
    setOriginalSubPermissions([]);
    setIsDrawerOpen(true);
  };

  const openEdit = (row) => {
    setEditingId(row.id);
    setForm({ name: row.name, sequence: row.sequence || 1 });
    setSubForm({ name: "", sequence: 1 });
    const subPerms = Array.isArray(row.subPermissions)
      ? row.subPermissions
      : [];
    setSubPermissions(subPerms);
    // Store original sub-permissions to track changes
    setOriginalSubPermissions(subPerms.map((sp) => ({ ...sp })));
    setIsDrawerOpen(true);
  };

  const handleDelete = (id) => {
    const permission = items.find((p) => p.id === id);
    setPermissionToDelete({ id, name: permission?.name || "this permission" });
    setIsDeleteModalOpen(true);
  };

  const confirmDelete = async () => {
    if (!permissionToDelete) return;

    try {
      const deleteResponse = await permissionsService.deletePermission(
        permissionToDelete.id
      );

      // Delete API returns: { "message": "Permission deleted successfully." }
      const isSuccess =
        deleteResponse &&
        (deleteResponse.message?.toLowerCase().includes("success") ||
          deleteResponse.message?.toLowerCase().includes("deleted"));

      if (isSuccess) {
        // Show API success message if available, otherwise use default
        const successMessage =
          deleteResponse?.message || "Permission deleted successfully!";
        toast.success(successMessage);
        setIsDeleteModalOpen(false);
        setPermissionToDelete(null);
        // Reload permissions list to reflect the deletion
        await loadPermissions();
      } else {
        // Extract exact error message from response
        const errorMessage =
          deleteResponse?.message ||
          deleteResponse?.error ||
          deleteResponse?.data?.message ||
          deleteResponse?.data?.error ||
          "Failed to delete permission. Please try again.";
        toast.error(errorMessage);
      }
    } catch (error) {
      console.error("Failed to delete permission:", error);
      // Extract exact error message from API response
      const errorMessage =
        error.response?.data?.message ||
        error.response?.data?.error ||
        error.response?.message ||
        error.message ||
        "Failed to delete permission. Please try again.";
      toast.error(errorMessage);
    }
  };

  const cancelDelete = () => {
    setIsDeleteModalOpen(false);
    setPermissionToDelete(null);
  };

  const addSubPermission = () => {
    if (!subForm.name.trim()) return;
    // Just add to local state - will be saved when Update is clicked
    setSubPermissions((prev) => [
      ...prev,
      {
        name: subForm.name.trim().toUpperCase(),
        key: generateKeyFromName(subForm.name),
        sequence: Number(subForm.sequence) || 1,
        children: [],
      },
    ]);
    setSubForm({ name: "", sequence: 1 });
  };

  const removeSubPermission = (index) => {
    // Just remove from local state - will be saved when Update is clicked
    setSubPermissions((prev) => prev.filter((_, i) => i !== index));
  };

  // Nested controls
  const startAddNested = (parentIndex) => {
    setNestedForm({ parentIndex, name: "", sequence: 1 });
  };

  const cancelAddNested = () => {
    setNestedForm({ parentIndex: null, name: "", sequence: 1 });
  };

  const confirmAddNested = () => {
    const { parentIndex, name, sequence } = nestedForm;
    if (parentIndex === null || !name.trim()) return;
    setSubPermissions((prev) =>
      prev.map((sp, i) =>
        i === parentIndex
          ? {
              ...sp,
              children: [
                ...(Array.isArray(sp.children) ? sp.children : []),
                {
                  name: name.trim().toUpperCase(),
                  key: generateKeyFromName(name),
                  sequence: Number(sequence) || 1,
                },
              ],
            }
          : sp
      )
    );
    cancelAddNested();
  };

  const removeNested = (parentIndex, childIndex) => {
    setSubPermissions((prev) =>
      prev.map((sp, i) =>
        i === parentIndex
          ? {
              ...sp,
              children: sp.children.filter((_, ci) => ci !== childIndex),
            }
          : sp
      )
    );
  };

  const onSubmit = async (e) => {
    e.preventDefault();
    if (!form.name.trim()) {
      toast.error("Permission name is required!");
      return;
    }

    setIsSubmitting(true);
    try {
      if (editingId) {
        // Update existing permission - batch all changes
        // 1. Update permission name and sequence
        const apiPayload = {
          permissionName: form.name.trim(),
          permissionSequence: Number(form.sequence) || 1,
        };

        const updateResponse = await permissionsService.updatePermission(
          editingId,
          apiPayload
        );

        // Check for success
        const isUpdateSuccess =
          updateResponse &&
          (updateResponse.success === true ||
            updateResponse.data ||
            updateResponse.message?.toLowerCase().includes("success") ||
            updateResponse.message?.toLowerCase().includes("updated") ||
            updateResponse._id ||
            updateResponse.id);

        if (!isUpdateSuccess) {
          console.error("Update failed - Response:", updateResponse);
          // Extract exact error message from response
          const errorMessage =
            updateResponse?.message ||
            updateResponse?.error ||
            updateResponse?.data?.message ||
            updateResponse?.data?.error ||
            "Failed to update permission. Please try again.";
          toast.error(errorMessage);
          return;
        }

        // 2. Find sub-permissions to add (new ones without _id)
        const newSubPermissions = subPermissions.filter((sp) => !sp._id);

        // 3. Find sub-permissions to remove (ones in original but not in current)
        const originalKeys = new Set(
          originalSubPermissions.map((sp) => sp.key || sp._id)
        );
        const currentKeys = new Set(
          subPermissions.map((sp) => sp.key || sp._id)
        );
        const removedSubPermissions = originalSubPermissions.filter(
          (sp) => !currentKeys.has(sp.key || sp._id)
        );

        // 4. Add new sub-permissions
        for (const subPerm of newSubPermissions) {
          try {
            const subPermissionData = {
              permissionName: subPerm.name,
              permissionSequence: Number(subPerm.sequence) || 1,
            };

            const addResponse = await permissionsService.addSubPermission(
              editingId,
              subPermissionData
            );

            const isAddSuccess =
              addResponse &&
              (addResponse.success === true ||
                addResponse.data ||
                addResponse.message?.toLowerCase().includes("success") ||
                addResponse.message?.toLowerCase().includes("added"));

            if (!isAddSuccess) {
              const errorMsg =
                addResponse?.message ||
                addResponse?.error ||
                addResponse?.data?.message ||
                addResponse?.data?.error ||
                `Failed to add sub-permission: ${subPerm.name}`;
              console.warn(errorMsg);
              toast.error(errorMsg);
            }
          } catch (error) {
            console.error("Failed to add sub-permission:", error);
            const errorMsg =
              error.response?.data?.message ||
              error.response?.data?.error ||
              error.response?.message ||
              error.message ||
              `Failed to add sub-permission: ${subPerm.name}`;
            toast.error(errorMsg);
            // Continue with other operations even if one fails
          }
        }

        // 5. Remove deleted sub-permissions
        for (const subPerm of removedSubPermissions) {
          try {
            const removeResponse = await permissionsService.removeSubPermission(
              editingId,
              subPerm.key
            );

            const isRemoveSuccess =
              removeResponse &&
              (removeResponse.success === true ||
                removeResponse.data ||
                removeResponse.message?.toLowerCase().includes("success") ||
                removeResponse.message?.toLowerCase().includes("removed") ||
                removeResponse.message?.toLowerCase().includes("deleted"));

            if (!isRemoveSuccess) {
              const errorMsg =
                removeResponse?.message ||
                removeResponse?.error ||
                removeResponse?.data?.message ||
                removeResponse?.data?.error ||
                `Failed to remove sub-permission: ${subPerm.name}`;
              console.warn(errorMsg);
              toast.error(errorMsg);
            }
          } catch (error) {
            console.error("Failed to remove sub-permission:", error);
            const errorMsg =
              error.response?.data?.message ||
              error.response?.data?.error ||
              error.response?.message ||
              error.message ||
              `Failed to remove sub-permission: ${subPerm.name}`;
            toast.error(errorMsg);
            // Continue with other operations even if one fails
          }
        }

        // Show API success message if available, otherwise use default
        const successMessage =
          updateResponse?.message || "Permission updated successfully!";
        toast.success(successMessage);
        // Reload permissions list to show updated data
        await loadPermissions();
        setIsDrawerOpen(false);
        setEditingId(null);
        setForm({ name: "", sequence: 1 });
        setSubForm({ name: "", sequence: 1 });
        setSubPermissions([]);
        setOriginalSubPermissions([]);
      } else {
        // Create new permission
        const apiPayload = {
          permissionName: form.name.trim(),
          permissionSequence: Number(form.sequence) || 1,
          subPermissions: subPermissions.map((sub) => ({
            permissionName: sub.name,
            permissionSequence: Number(sub.sequence) || 1,
          })),
        };

        const createResponse = await permissionsService.createPermission(
          apiPayload
        );

        // Check for success - handle different response structures
        const message = createResponse?.message || "";
        const hasError =
          createResponse?.error === true ||
          (typeof message === "string" &&
            (message.toLowerCase().includes("error") ||
              message.toLowerCase().includes("failed") ||
              message.toLowerCase().includes("fail")));

        const hasSuccessMessage =
          typeof message === "string" &&
          (message.toLowerCase().includes("success") ||
            message.toLowerCase().includes("created"));

        const isSuccess =
          createResponse &&
          (createResponse.success === true ||
            createResponse.data ||
            createResponse._id ||
            createResponse.id ||
            hasSuccessMessage ||
            (!hasError && createResponse.success !== false));

        if (isSuccess) {
          // Show API success message if available, otherwise use default
          const successMessage =
            createResponse?.message || "Permission created successfully!";
          toast.success(successMessage);
          // Reload permissions list to show new permission (with loader)
          await loadPermissions();
          setIsDrawerOpen(false);
          setEditingId(null);
          setForm({ name: "", sequence: 1 });
          setSubForm({ name: "", sequence: 1 });
          setSubPermissions([]);
        } else {
          console.error("Create failed - Response:", createResponse);
          // Extract exact error message from response
          const errorMessage =
            createResponse?.message ||
            createResponse?.error ||
            createResponse?.data?.message ||
            createResponse?.data?.error ||
            "Failed to create permission. Please try again.";
          toast.error(errorMessage);
        }
      }
    } catch (error) {
      console.error(
        `Failed to ${editingId ? "update" : "create"} permission:`,
        error
      );
      // Extract exact error message from API response
      const errorMessage =
        error.response?.data?.message ||
        error.response?.data?.error ||
        error.response?.message ||
        error.message ||
        `Failed to ${
          editingId ? "update" : "create"
        } permission. Please try again.`;
      toast.error(errorMessage);
    } finally {
      setIsSubmitting(false);
    }
  };

  const colDefs = useMemo(
    () => [
      {
        headerName: "SR#",
        width: 80,
        minWidth: 80,
        valueGetter: (params) => params.node.rowIndex + 1,
        sortable: false,
        filter: false,
      },
      {
        headerName: "Permission Name",
        field: "name",
        minWidth: 180,
        width: 220,
      },
      { headerName: "Key", field: "key", minWidth: 140, width: 160 },
      { headerName: "Sequence", field: "sequence", minWidth: 110, width: 120 },
      {
        headerName: "Sub Permissions",
        field: "subPermissions",
        minWidth: 280,
        flex: 1,
        cellRenderer: (params) => {
          const list = Array.isArray(params.value) ? params.value : [];
          if (list.length === 0) return "-";
          const text = list.map((s) => s.name).join(", ");
          return (
            <span title={text}>
              {text.length > 60 ? `${text.slice(0, 60)}...` : text}
            </span>
          );
        },
      },
      {
        headerName: "Created At",
        field: "createdAt",
        minWidth: 180,
        width: 200,
      },
      {
        headerName: "Updated At",
        field: "updatedAt",
        minWidth: 180,
        width: 200,
      },
      {
        headerName: "Actions",
        field: "actions",
        width: 120,
        minWidth: 110,
        sortable: false,
        filter: false,
        cellRenderer: (params) => {
          const row = params.data;
          return (
            <div className="space-x-2">
              {hasPermission(subPermissionMap.permissions.editIcon) && (
                <button
                  onClick={() => openEdit(row)}
                  className="text-blue-600 cursor-pointer p-1 rounded transition"
                  title="Edit"
                >
                  <Edit className="w-5 h-5" />
                </button>
              )}
              {hasPermission(subPermissionMap.permissions.deleteIcon) && (
                <button
                  onClick={() => handleDelete(row.id)}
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

  const rowData = useMemo(() => items, [items]);

  return (
    <div className="p-4 h-screen px-10 sidebar-bg sidebar-text">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between my-6">
        <h2 className="font-semibold text-xl">Permissions</h2>
        <div className="flex flex-col sm:flex-row items-center gap-4 mt-4 md:mt-0">
          <div className="flex items-center border rounded-md px-2 py-2 sidebar-border sidebar-input w-full sm:w-auto">
            <Search className="h-5 w-5 sidebar-secondary-text mr-2" />
            <input
              type="text"
              placeholder="Search permissions..."
              className="outline-none bg-transparent text-sm sidebar-text w-full"
              value={search}
              onChange={(e) => {
                const value = e.target.value;
                setSearch(value);
                // Debounce search API call
                const timeoutId = setTimeout(() => {
                  loadPermissions({
                    page: 1,
                    limit: pagination.limit,
                    search: value,
                  });
                }, 500);
                // Store timeout ID for cleanup if needed
                if (searchTimeoutRef.current) {
                  clearTimeout(searchTimeoutRef.current);
                }
                searchTimeoutRef.current = timeoutId;
              }}
            />
          </div>
          {hasPermission(subPermissionMap.permissions.downloadButton) && (
            <button
              onClick={handleExport}
              className="bg-green-600 text-white px-4 py-2 rounded-md flex items-center hover:bg-green-700 w-full sm:w-auto"
              title="Export to CSV"
            >
              <Download className="h-5 w-5" />
            </button>
          )}
          {hasPermission(subPermissionMap.permissions.addButton) && (
            <button
              onClick={openAdd}
              className="bg-primary text-white px-4 py-2 rounded-md flex items-center hover:bg-primary/90 w-full sm:w-auto"
            >
              <Plus className="h-5 w-5 mr-1" /> Add Permission
            </button>
          )}
        </div>
      </div>

      <div className="ag-theme-alpine w-full rounded-lg shadow sidebar-table-bg h-[600px] overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center h-full">
            <div className="text-center">
              <Loader2 className="w-8 h-8 animate-spin text-primary mx-auto mb-2" />
              <span className="text-sm sidebar-secondary-text">
                Loading permissions...
              </span>
            </div>
          </div>
        ) : (
          <AgGridReact
            ref={gridRef}
            rowData={rowData}
            columnDefs={colDefs}
            defaultColDef={{ ...getDefaultColDef(), filter: false }}
            {...getPaginationConfig(pagination.limit)}
            {...getSearchConfig()}
            rowHeight={60}
            headerHeight={50}
            suppressRowHoverHighlight={false}
            suppressCellFocus={true}
            suppressRowClickSelection={true}
            suppressColumnVirtualisation={false}
            suppressRowVirtualisation={false}
            suppressMenuFilterPanel={true}
            domLayout="normal"
            noRowsOverlayComponent={() => (
              <div className="flex items-center justify-center h-32">
                <span className="text-sm sidebar-secondary-text">
                  No permissions found
                </span>
              </div>
            )}
          />
        )}
      </div>

      {showDrawerMount && (
        <div className="fixed inset-0 z-50 flex">
          <div
            className={`fixed inset-0 bg-black/40 backdrop-blur-sm transition-opacity duration-300 ${
              isDrawerOpen ? "opacity-100" : "opacity-0"
            }`}
            onClick={() => setIsDrawerOpen(false)}
          />
          <div
            className={`relative ml-auto h-full w-full max-w-lg flex flex-col shadow-xl sidebar-modal-bg sidebar-modal-text transition-transform duration-300 ease-in-out transform ${
              isDrawerOpen ? "translate-x-0" : "translate-x-full"
            }`}
            style={{ minWidth: 380 }}
          >
            <div className="flex items-center justify-between px-6 py-4 border-b sidebar-border">
              <h2 className="text-xl font-bold flex items-center gap-2">
                {editingId ? (
                  <Edit className="w-5 h-5" />
                ) : (
                  <Plus className="w-5 h-5" />
                )}
                {editingId ? "Update Permission" : "Create New Permission"}
              </h2>
              <button
                onClick={() => setIsDrawerOpen(false)}
                className="sidebar-secondary-text hover:text-red-500 p-1 rounded"
                title="Close"
              >
                <X className="h-6 w-6" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-6">
              <form onSubmit={onSubmit} className="space-y-5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium mb-1 sidebar-text">
                      Permission Name <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      className="w-full px-3 py-2 rounded-sm outline-none sidebar-input sidebar-border sidebar-text"
                      placeholder="Enter Permission Name"
                      value={form.name}
                      onChange={(e) =>
                        setForm((p) => ({ ...p, name: e.target.value }))
                      }
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium mb-1 sidebar-text">
                      Sequence
                    </label>
                    <input
                      type="number"
                      className="w-full px-3 py-2 rounded-sm outline-none sidebar-input sidebar-border sidebar-text"
                      value={form.sequence}
                      min={1}
                      onChange={(e) =>
                        setForm((p) => ({
                          ...p,
                          sequence: Number(e.target.value) || 1,
                        }))
                      }
                    />
                  </div>
                </div>

                <div className="mt-2 p-4 rounded border sidebar-border">
                  <p className="font-semibold mb-3">Add Sub Permissions</p>
                  <div className="flex flex-col sm:flex-row sm:items-end gap-3">
                    <div className="flex-1 min-w-0">
                      <label className="block text-sm font-medium mb-1 sidebar-text">
                        Sub permission name
                      </label>
                      <input
                        type="text"
                        className="w-full h-10 px-3 rounded-sm outline-none sidebar-input sidebar-border sidebar-text"
                        placeholder="Sub permission name"
                        value={subForm.name}
                        onChange={(e) =>
                          setSubForm((s) => ({ ...s, name: e.target.value }))
                        }
                        disabled={!form.name.trim()}
                      />
                    </div>
                    <div className="w-24">
                      <label className="block text-sm font-medium mb-1 sidebar-text">
                        &nbsp;
                      </label>
                      <input
                        type="number"
                        className="w-full h-10 px-3 rounded-sm outline-none sidebar-input sidebar-border sidebar-text"
                        value={subForm.sequence}
                        min={1}
                        onChange={(e) =>
                          setSubForm((s) => ({
                            ...s,
                            sequence: Number(e.target.value) || 1,
                          }))
                        }
                        disabled={!form.name.trim()}
                      />
                    </div>
                    <div className="sm:w-auto">
                      <label className="block text-sm font-medium mb-1 opacity-0 select-none">
                        Add
                      </label>
                      <button
                        type="button"
                        onClick={addSubPermission}
                        disabled={!form.name.trim() || !subForm.name.trim()}
                        className={`px-4 h-10 rounded-md transition-colors ${
                          !form.name.trim() || !subForm.name.trim()
                            ? "bg-gray-300 text-gray-600 cursor-not-allowed"
                            : "bg-primary text-white hover:bg-primary/90"
                        }`}
                      >
                        + Add
                      </button>
                    </div>
                  </div>
                  {subPermissions.length > 0 && (
                    <div className="mt-4 space-y-3">
                      {subPermissions.map((sp, idx) => (
                        <div
                          key={idx}
                          className="border sidebar-border rounded p-3"
                        >
                          <div className="flex items-center justify-between text-sm">
                            <div className="flex items-center gap-2">
                              <span className="font-semibold sidebar-text">
                                {sp.name}
                              </span>
                              <span className="opacity-70">({sp.key})</span>
                              <span className="ml-2 text-xs px-2 py-0.5 rounded bg-gray-200 dark:bg-gray-800">
                                Seq: {sp.sequence}
                              </span>
                            </div>
                            <div className="flex items-center gap-3">
                              {nestedForm.parentIndex !== idx ? (
                                <button
                                  type="button"
                                  className="text-primary hover:underline"
                                  onClick={() => startAddNested(idx)}
                                >
                                  + Add Nested
                                </button>
                              ) : (
                                <div className="flex items-end gap-2">
                                  <input
                                    type="text"
                                    placeholder="Nested name"
                                    className="w-44 h-9 px-2 rounded-sm outline-none sidebar-input sidebar-border sidebar-text"
                                    value={nestedForm.name}
                                    onChange={(e) =>
                                      setNestedForm((s) => ({
                                        ...s,
                                        name: e.target.value,
                                      }))
                                    }
                                  />
                                  <input
                                    type="number"
                                    className="w-16 h-9 px-2 rounded-sm outline-none sidebar-input sidebar-border sidebar-text"
                                    value={nestedForm.sequence}
                                    min={1}
                                    onChange={(e) =>
                                      setNestedForm((s) => ({
                                        ...s,
                                        sequence: Number(e.target.value) || 1,
                                      }))
                                    }
                                  />
                                  <button
                                    type="button"
                                    className="bg-primary text-white h-9 px-3 rounded"
                                    onClick={confirmAddNested}
                                  >
                                    Add
                                  </button>
                                  <button
                                    type="button"
                                    className="h-9 px-3 rounded border sidebar-border"
                                    onClick={cancelAddNested}
                                  >
                                    Cancel
                                  </button>
                                </div>
                              )}
                              <button
                                type="button"
                                onClick={() => removeSubPermission(idx)}
                                className="text-red-500 hover:underline"
                              >
                                Remove
                              </button>
                            </div>
                          </div>
                          {Array.isArray(sp.children) &&
                            sp.children.length > 0 && (
                              <div className="mt-3 pl-4 border-l sidebar-border space-y-2">
                                {sp.children.map((ch, ci) => (
                                  <div
                                    key={ci}
                                    className="flex items-center justify-between text-sm"
                                  >
                                    <div className="flex items-center gap-2">
                                      <span className="sidebar-text">
                                        {ch.name}
                                      </span>
                                      <span className="opacity-70">
                                        ({ch.key})
                                      </span>
                                      <span className="ml-2 text-xs px-2 py-0.5 rounded bg-gray-200 dark:bg-gray-800">
                                        Seq: {ch.sequence}
                                      </span>
                                    </div>
                                    <button
                                      type="button"
                                      className="text-red-500 hover:underline"
                                      onClick={() => removeNested(idx, ci)}
                                    >
                                      Remove
                                    </button>
                                  </div>
                                ))}
                              </div>
                            )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => setIsDrawerOpen(false)}
                    disabled={isSubmitting}
                    className="px-4 py-2 rounded-md border mr-2 sidebar-border sidebar-secondary-text disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="bg-primary text-white px-4 py-2 rounded-md hover:bg-primary/90 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {isSubmitting
                      ? editingId
                        ? "Updating..."
                        : "Creating..."
                      : editingId
                      ? "Update"
                      : "Create"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {isDeleteModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          {/* Overlay */}
          <div
            className="fixed inset-0 bg-black/50 backdrop-blur-sm"
            onClick={cancelDelete}
          />

          {/* Modal */}
          <div className="relative bg-white dark:bg-gray-800 rounded-lg shadow-xl max-w-md w-full mx-4 sidebar-modal-bg sidebar-modal-text">
            {/* Header */}
            <div className="flex items-center justify-between px-6 py-4 border-b sidebar-border">
              <div className="flex items-center gap-3">
                <Trash2 className="w-5 h-5 text-red-600 dark:text-red-400" />
                <h3 className="text-lg font-semibold sidebar-text">
                  Confirm Delete
                </h3>
              </div>
              <button
                onClick={cancelDelete}
                className="sidebar-secondary-text hover:text-red-500 p-1 rounded transition-colors"
                title="Close"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Body */}
            <div className="p-6">
              <p className="text-sm sidebar-secondary-text">
                Are you sure you want to delete{" "}
                <span className="font-semibold sidebar-text">
                  {permissionToDelete?.name}
                </span>
                ? This action cannot be undone.
              </p>
            </div>

            {/* Footer */}
            <div className="flex gap-3 justify-end px-6 py-4 border-t sidebar-border">
              <button
                onClick={cancelDelete}
                className="px-4 py-2 rounded-md bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-600 transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={confirmDelete}
                className="px-4 py-2 rounded-md bg-red-600 text-white hover:bg-red-700 transition-colors"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
