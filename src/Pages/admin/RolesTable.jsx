import React, { useState, useMemo, useEffect, useRef } from "react";
import {
  Search,
  Plus,
  X,
  Edit,
  Trash2,
  Loader2,
  Download,
  Shield,
  ChevronDown,
  ChevronUp,
  Save,
} from "lucide-react";
import { AgGridReact } from "ag-grid-react";
import { AllCommunityModule, ModuleRegistry } from "ag-grid-community";
import "ag-grid-community/styles/ag-grid.css";
import "ag-grid-community/styles/ag-theme-alpine.css";
import { toast } from "react-toastify";
import { useTheme } from "../../store/useTheme";
import { rolesService, permissionsService } from "../../services";
import usePermissions from "../../lib/userPermission";
import { subPermissionMap } from "../../config/subPermissionMap";
import {
  exportToCSV,
  exportGridToCSV,
  getPaginationConfig,
  getSearchConfig,
  getDefaultColDef,
  getTableClasses,
} from "../../utils/tableUtils";

// Register all Community features
ModuleRegistry.registerModules([AllCommunityModule]);

// Role types supported by backend (scalable - add new types here)
const ROLE_TYPES = [
  { value: "admin", label: "Admin" },
  { value: "user", label: "User" },
  { value: "merchant", label: "Merchant" },
];

export default function RolesTable() {
  const { darkMode } = useTheme();
  const { hasPermission } = usePermissions();

  // Roles data and pagination state
  const [roles, setRoles] = useState([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState("");

  // Pagination state
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 10,
    total: 0,
    totalPages: 0,
  });

  // Search debounce timer
  const searchTimeoutRef = useRef(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isPermModalOpen, setIsPermModalOpen] = useState(false);
  // Delete confirmation modal state
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [roleToDelete, setRoleToDelete] = useState(null);
  // For smooth unmounting of the slider
  const [showPermSlider, setShowPermSlider] = useState(false);
  const [formData, setFormData] = useState({
    name: "",
    type: "user",
    level: 30,
    description: "",
  });
  const [editingRoleId, setEditingRoleId] = useState(null);
  const [permRoleId, setPermRoleId] = useState(null);
  const [selPerms, setSelPerms] = useState([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSavingPermissions, setIsSavingPermissions] = useState(false);
  // For smooth unmounting of the Add/Edit slider
  const [showRoleSlider, setShowRoleSlider] = useState(false);

  // Permissions modal states
  const [permissionsSearch, setPermissionsSearch] = useState("");
  const [expandedCategories, setExpandedCategories] = useState({});
  const [showOnlySelected, setShowOnlySelected] = useState(false);
  const [permissions, setPermissions] = useState([]);
  const [loadingPermissions, setLoadingPermissions] = useState(false);

  // New state for inline modal positioning
  const [modalPosition, setModalPosition] = useState({ top: 0, left: 0 });

  // AG Grid ref for export functionality
  const gridRef = useRef(null);

  // Export functionality
  const handleExport = () => {
    const columns = colDefs.filter((col) => col.field && col.headerName);
    exportGridToCSV(gridRef, columns, "roles");
  };

  // Handle search with API call (debounced)
  const handleSearch = (value) => {
    setSearch(value);

    // Clear existing timeout
    if (searchTimeoutRef.current) {
      clearTimeout(searchTimeoutRef.current);
    }

    // Debounce search API call
    searchTimeoutRef.current = setTimeout(() => {
      loadRoles({ page: 1, limit: pagination.limit, search: value });
    }, 500); // 500ms debounce
  };

  const extractLastDigits = (roleId) => {
    if (!roleId) return "";
    return roleId.replace(/\D/g, "").slice(-2); // Remove non-digits, keep last 2
  };

  // Load roles from API
  const loadRoles = async (params = {}) => {
    try {
      setLoading(true);
      const {
        page = pagination.page,
        limit = pagination.limit,
        search: searchQuery = search,
      } = params;

      const response = await rolesService.getAllRoles({
        page,
        limit,
        search: searchQuery,
      });

      if (response && response.success && response.data) {
        const {
          roles: rolesArray,
          total,
          page: currentPage,
          limit: currentLimit,
          totalPages,
        } = response.data;

        const rolesData = Array.isArray(rolesArray) ? rolesArray : [];
        const currentLimitValue = currentLimit || limit;
        const totalValue = total || 0;

        setRoles(rolesData);
        setPagination({
          page: currentPage || page,
          limit: currentLimitValue,
          total: totalValue,
          totalPages: totalPages || 0,
        });

        // Update AG Grid pagination after data loads
        if (gridRef.current && gridRef.current.api) {
          setTimeout(() => {
            if (gridRef.current && gridRef.current.api) {
              // Set current page (AG Grid uses 0-based, our API uses 1-based)
              const agGridPage = (currentPage || page) - 1;
              const currentAgGridPage =
                gridRef.current.api.paginationGetCurrentPage();

              // Only update if different to avoid infinite loops
              if (currentAgGridPage !== agGridPage) {
                gridRef.current.api.paginationGoToPage(agGridPage);
              }

              // Set page size if it changed
              const currentPageSize =
                gridRef.current.api.paginationGetPageSize();
              if (currentPageSize !== currentLimitValue) {
                gridRef.current.api.paginationSetPageSize(currentLimitValue);
              }
            }
          }, 0);
        }
      } else {
        console.warn("Unexpected API response format:", response);
        setRoles([]);
        setPagination((prev) => ({ ...prev, total: 0, totalPages: 0 }));
      }
    } catch (error) {
      console.error("Failed to load roles:", error);
      setRoles([]);
      setPagination((prev) => ({ ...prev, total: 0, totalPages: 0 }));
    } finally {
      setLoading(false);
    }
  };

  // Load roles on component mount and when pagination changes
  useEffect(() => {
    loadRoles();
  }, [search, pagination.page, pagination.limit]);

  // Handle AG Grid pagination change
  const handlePaginationChanged = (event) => {
    // Only handle user-initiated pagination changes, not programmatic ones
    if (event.newPage !== undefined && gridRef.current && gridRef.current.api) {
      const currentPage = gridRef.current.api.paginationGetCurrentPage() + 1; // AG Grid uses 0-based indexing
      const pageSize = gridRef.current.api.paginationGetPageSize();

      // Only reload if page or page size actually changed
      if (currentPage !== pagination.page || pageSize !== pagination.limit) {
        loadRoles({ page: currentPage, limit: pageSize, search });
      }
    }
  };

  const openAddModal = (event) => {
    const button = event.currentTarget;
    const rect = button.getBoundingClientRect();
    const modalWidth = 400; // Increased width for description field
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
    setEditingRoleId(null);
    setFormData({
      name: "",
      type: "user",
      level: 30,
      description: "",
    });
    setIsModalOpen(true);
  };

  const openEditModal = (role, event) => {
    const button = event.currentTarget;
    const rect = button.getBoundingClientRect();
    const modalWidth = 400; // Increased width for description field
    const padding = 20; // Add some padding from window edges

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
    setEditingRoleId(role._id || role.id);
    setFormData({
      name: role.name || "",
      type: role.type || "user",
      level: role.level || 30,
      description: role.description || "",
    });
    setIsModalOpen(true);
  };

  // Load permissions from API - fetches all pages if needed
  const loadPermissions = async () => {
    try {
      setLoadingPermissions(true);
      let allPermissions = [];
      let currentPage = 1;
      let hasMorePages = true;
      const limit = 100; // Reasonable page size

      // Fetch all pages of permissions
      while (hasMorePages) {
        const response = await permissionsService.getAllPermissions({
          page: currentPage,
          limit: limit,
          search: "",
        });

        if (response && response.success && response.data) {
          const permissionsArray = response.data.permissions || [];
          allPermissions = [...allPermissions, ...permissionsArray];

          const totalPages = response.data.totalPages || 1;
          hasMorePages = currentPage < totalPages;
          currentPage++;
        } else {
          hasMorePages = false;
        }
      }

      if (allPermissions.length > 0) {
        // Map API response to UI format
        const mappedPermissions = allPermissions.map((perm) => ({
          id: perm.permissionKey, // Use permissionKey as id for matching with role.permissions
          name: perm.permissionName,
          subPermissions: (perm.subPermissions || []).map((subPerm) => ({
            id: subPerm.permissionKey,
            name: subPerm.permissionName,
          })),
        }));

        setPermissions(mappedPermissions);
      } else {
        console.warn("No permissions found in API response");
        setPermissions([]);
        toast.error("No permissions found. Please try again.");
      }
    } catch (error) {
      console.error("Failed to load permissions:", error);
      setPermissions([]);
      const errorMessage =
        error.response?.data?.message ||
        error.response?.data?.error ||
        error.response?.message ||
        error.message ||
        "Failed to load permissions. Please try again.";
      toast.error(errorMessage);
    } finally {
      setLoadingPermissions(false);
    }
  };

  const openPermModal = (role) => {
    setPermRoleId(role._id || role.id);
    setSelPerms(role.permissions || []);
    setPermissionsSearch("");
    setShowOnlySelected(false);

    // Open modal immediately
    setIsPermModalOpen(true);

    // Load permissions from API in the background
    loadPermissions();
  };

  const handleDelete = (id) => {
    const role = roles.find((r) => (r._id || r.id) === id);
    setRoleToDelete({ id, name: role?.name || "this role" });
    setIsDeleteModalOpen(true);
  };

  const confirmDelete = async () => {
    if (!roleToDelete) return;

    try {
      const deleteResponse = await rolesService.deleteRole(roleToDelete.id);

      // Delete API returns: { "message": "Role deleted successfully." }
      const isSuccess =
        deleteResponse &&
        (deleteResponse.message?.toLowerCase().includes("success") ||
          deleteResponse.message?.toLowerCase().includes("deleted"));

      if (isSuccess) {
        // Show API success message if available, otherwise use default
        const successMessage =
          deleteResponse?.message || "Role deleted successfully!";
        toast.success(successMessage);
        setIsDeleteModalOpen(false);
        setRoleToDelete(null);
        // Reload roles list to reflect the deletion
        await loadRoles();
      } else {
        // Extract exact error message from response
        const errorMessage =
          deleteResponse?.message ||
          deleteResponse?.error ||
          deleteResponse?.data?.message ||
          deleteResponse?.data?.error ||
          "Failed to delete role. Please try again.";
        toast.error(errorMessage);
      }
    } catch (error) {
      console.error("Failed to delete role:", error);
      // Extract exact error message from API response
      const errorMessage =
        error.response?.data?.message ||
        error.response?.data?.error ||
        error.response?.message ||
        error.message ||
        "Failed to delete role. Please try again.";
      toast.error(errorMessage);
    }
  };

  const cancelDelete = () => {
    setIsDeleteModalOpen(false);
    setRoleToDelete(null);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const { name, type, level, description } = formData;
    if (!name.trim()) {
      toast.error("Role name is required!");
      return;
    }

    // Validate role type against backend allowed types
    const validTypes = ROLE_TYPES.map((rt) => rt.value);
    if (!validTypes.includes(type)) {
      toast.error(
        `Invalid role type. Must be one of: ${validTypes.join(", ")}`
      );
      return;
    }

    setIsSubmitting(true);
    try {
      if (editingRoleId) {
        // Update existing role
        const updateResponse = await rolesService.updateRole(editingRoleId, {
          name: name.trim(),
          type: type,
          level: level,
          description: description.trim() || undefined,
        });

        // Update API returns: { "message": "Role updated successfully", "role": {...} }
        const isUpdateSuccess =
          updateResponse &&
          (updateResponse.message?.toLowerCase().includes("success") ||
            updateResponse.message?.toLowerCase().includes("updated") ||
            updateResponse.role ||
            updateResponse._id ||
            updateResponse.id);

        if (isUpdateSuccess) {
          // Show API success message if available, otherwise use default
          const successMessage =
            updateResponse?.message || "Role updated successfully!";
          toast.success(successMessage);
          // Reload roles list to show updated data
          await loadRoles();
          setIsModalOpen(false);
          setEditingRoleId(null);
          setFormData({
            name: "",
            type: "user",
            level: 30,
            description: "",
          });
        } else {
          console.error("Update failed - Response:", updateResponse);
          // Extract exact error message from response
          const errorMessage =
            updateResponse?.message ||
            updateResponse?.error ||
            updateResponse?.data?.message ||
            updateResponse?.data?.error ||
            "Failed to update role. Please try again.";
          toast.error(errorMessage);
        }
      } else {
        // Create new role
        const addResponse = await rolesService.addRole({
          name: name.trim(),
          type: type,
          level: level,
          description: description.trim() || undefined,
        });

        // Check for success - default to success if response exists and no explicit error
        // Check for explicit error indicators
        const message = addResponse?.message || "";
        const hasError =
          addResponse?.error === true ||
          (typeof message === "string" &&
            (message.toLowerCase().includes("error") ||
              message.toLowerCase().includes("failed") ||
              message.toLowerCase().includes("fail")));

        // Check for success indicators
        const hasSuccessMessage =
          typeof message === "string" &&
          (message.toLowerCase().includes("success") ||
            message.toLowerCase().includes("created"));

        // Success if: explicit success flag, has data/role id, success message, or no error
        const isSuccess =
          addResponse &&
          (addResponse.success === true ||
            addResponse.data ||
            addResponse._id ||
            addResponse.id ||
            hasSuccessMessage ||
            (!hasError && addResponse.success !== false));

        if (isSuccess) {
          // Show API success message if available, otherwise use default
          const successMessage =
            addResponse?.message || "Role created successfully!";
          toast.success(successMessage);
          // Reload roles list to show new role (with loader)
          await loadRoles();
          setIsModalOpen(false);
          setEditingRoleId(null);
          setFormData({
            name: "",
            type: "user",
            level: 30,
            description: "",
          });
        } else {
          console.error("Add failed - Response:", addResponse);
          // Extract exact error message from response
          const errorMessage =
            addResponse?.message ||
            addResponse?.error ||
            addResponse?.data?.message ||
            addResponse?.data?.error ||
            "Failed to create role. Please try again.";
          toast.error(errorMessage);
        }
      }
    } catch (error) {
      console.error("Failed to save role:", error);
      // Extract exact error message from API response
      const errorMessage =
        error.response?.data?.message ||
        error.response?.data?.error ||
        error.response?.message ||
        error.message ||
        "Failed to save role. Please try again.";
      toast.error(errorMessage);
    } finally {
      setIsSubmitting(false);
    }
  };

  const closeModal = () => {
    setIsModalOpen(false);
    setEditingRoleId(null);
    setFormData({
      name: "",
      type: "user",
      level: 30,
      description: "",
    });
    setIsSubmitting(false);
  };

  // Permissions modal functions
  const togglePermission = (permissionId) => {
    setSelPerms((prev) => {
      const isSelected = prev.includes(permissionId);

      // Check if this is a parent category
      const category = permissions.find((cat) => cat.id === permissionId);

      if (category) {
        // This is a parent category - toggle all sub-permissions
        if (category.subPermissions.length === 0) {
          // Permission with no sub-permissions - just toggle itself
          return isSelected
            ? prev.filter((p) => p !== permissionId)
            : [...prev, permissionId];
        }

        // Permission with sub-permissions
        if (isSelected) {
          // Deselecting parent: remove parent and all its sub-permissions
          return prev.filter(
            (p) =>
              p !== permissionId &&
              !category.subPermissions.some((sub) => sub.id === p)
          );
        } else {
          // Selecting parent: add parent and all its sub-permissions
          const subPermIds = category.subPermissions.map((sub) => sub.id);
          return [...prev, permissionId, ...subPermIds];
        }
      } else {
        // This is a sub-permission - toggle just this permission
        const newPerms = isSelected
          ? prev.filter((p) => p !== permissionId)
          : [...prev, permissionId];

        // Check if we need to update parent category state
        // Find which category this sub-permission belongs to
        const parentCategory = permissions.find((cat) =>
          cat.subPermissions.some((sub) => sub.id === permissionId)
        );

        if (parentCategory) {
          const allSubsSelected = parentCategory.subPermissions.every((sub) =>
            newPerms.includes(sub.id)
          );
          const someSubsSelected = parentCategory.subPermissions.some((sub) =>
            newPerms.includes(sub.id)
          );

          // If all sub-permissions are selected, ensure parent is selected
          if (allSubsSelected && !newPerms.includes(parentCategory.id)) {
            return [...newPerms, parentCategory.id];
          }
          // If no sub-permissions are selected, ensure parent is deselected
          if (!someSubsSelected && newPerms.includes(parentCategory.id)) {
            return newPerms.filter((p) => p !== parentCategory.id);
          }
        }

        return newPerms;
      }
    });
  };

  const toggleCategory = (index) => {
    setExpandedCategories((prev) => ({
      ...prev,
      [index]: !prev[index],
    }));
  };

  const selectAll = () => {
    const allPermissionIds = [];
    permissions.forEach((category) => {
      allPermissionIds.push(category.id);
      category.subPermissions.forEach((subPerm) => {
        allPermissionIds.push(subPerm.id);
      });
    });
    setSelPerms(allPermissionIds);
  };

  const deselectAll = () => {
    setSelPerms([]);
  };

  const expandAll = () => {
    const expandState = {};
    permissions.forEach((_, index) => {
      expandState[index] = true;
    });
    setExpandedCategories(expandState);
  };

  const collapseAll = () => {
    const expandState = {};
    permissions.forEach((_, index) => {
      expandState[index] = false;
    });
    setExpandedCategories(expandState);
  };

  const handlePermSave = async () => {
    if (!permRoleId) {
      toast.error("No role selected for permission update.");
      return;
    }

    setIsSavingPermissions(true);
    try {
      const updateResponse = await rolesService.updatePermissions(
        permRoleId,
        selPerms
      );

      // Check for success - API returns: { "message": "...", "role": {...} } or similar
      const isSuccess =
        updateResponse &&
        (updateResponse.message?.toLowerCase().includes("success") ||
          updateResponse.message?.toLowerCase().includes("updated") ||
          updateResponse.role ||
          updateResponse.data);

      if (isSuccess) {
        // Show API success message if available, otherwise use default
        const successMessage =
          updateResponse?.message || "Permissions updated successfully!";
        toast.success(successMessage);
        // Reload roles list to show updated permissions
        await loadRoles();
        setIsPermModalOpen(false);
        setPermRoleId(null);
        setSelPerms([]);
      } else {
        console.error("Update permissions failed - Response:", updateResponse);
        // Extract exact error message from response
        const errorMessage =
          updateResponse?.message ||
          updateResponse?.error ||
          updateResponse?.data?.message ||
          updateResponse?.data?.error ||
          "Failed to update permissions. Please try again.";
        toast.error(errorMessage);
      }
    } catch (error) {
      console.error("Failed to update permissions:", error);
      // Extract exact error message from API response
      const errorMessage =
        error.response?.data?.message ||
        error.response?.data?.error ||
        error.response?.message ||
        error.message ||
        "Failed to update permissions. Please try again.";
      toast.error(errorMessage);
    } finally {
      setIsSavingPermissions(false);
    }
  };

  // Filter permissions based on search and selection filter
  const filteredPermissions = useMemo(() => {
    const filtered = permissions.filter((category) => {
      const searchMatch =
        category.name.toLowerCase().includes(permissionsSearch.toLowerCase()) ||
        category.subPermissions.some((subPerm) =>
          subPerm.name.toLowerCase().includes(permissionsSearch.toLowerCase())
        );

      if (showOnlySelected) {
        const isCategorySelected = selPerms.includes(category.id);
        const hasSelectedSubs = category.subPermissions.some((subPerm) =>
          selPerms.includes(subPerm.id)
        );
        return searchMatch && (isCategorySelected || hasSelectedSubs);
      }

      return searchMatch;
    });

    // Sort: permissions with sub-permissions first, then those without
    return filtered.sort((a, b) => {
      const aHasSubs = a.subPermissions.length > 0;
      const bHasSubs = b.subPermissions.length > 0;

      if (aHasSubs && !bHasSubs) return -1; // a comes first
      if (!aHasSubs && bHasSubs) return 1; // b comes first
      return 0; // maintain original order for items in same group
    });
  }, [permissions, permissionsSearch, showOnlySelected, selPerms]);

  // Handle mounting/unmounting for smooth slider animation
  useEffect(() => {
    if (isPermModalOpen) {
      setShowPermSlider(true);
    } else if (showPermSlider) {
      // Wait for animation before unmounting
      const timeout = setTimeout(() => setShowPermSlider(false), 300);
      return () => clearTimeout(timeout);
    }
  }, [isPermModalOpen]);

  // Initialize expanded state when permissions load
  useEffect(() => {
    if (permissions.length > 0 && isPermModalOpen) {
      const initialExpandState = {};
      permissions.forEach((_, index) => {
        initialExpandState[index] = true;
      });
      setExpandedCategories(initialExpandState);
    }
  }, [permissions, isPermModalOpen]);

  // Handle mounting/unmounting for Add/Edit right slider animation
  useEffect(() => {
    if (isModalOpen) {
      setShowRoleSlider(true);
    } else if (showRoleSlider) {
      const timeout = setTimeout(() => setShowRoleSlider(false), 300);
      return () => clearTimeout(timeout);
    }
  }, [isModalOpen]);

  // Cleanup search timeout on unmount
  useEffect(() => {
    return () => {
      if (searchTimeoutRef.current) {
        clearTimeout(searchTimeoutRef.current);
      }
    };
  }, []);

  // Update AG Grid pagination to show all server-side pagination info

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
          // Use the srNumber field from rowData (most reliable - frontend only)
          // This is set when mapping roles array: roles.map((role, index) => ({ ...role, srNumber: index + 1 }))
          if (params.value && !isNaN(Number(params.value))) {
            return params.value;
          }

          // Fallback: calculate from node index
          if (params.node && typeof params.node.rowIndex === "number") {
            return params.node.rowIndex + 1;
          }

          // Final fallback
          return 1;
        },
      },
      {
        headerName: "Role Name",
        field: "name",
        width: 180,
        minWidth: 150,
      },
      {
        headerName: "Type",
        field: "type",
        width: 120,
        minWidth: 100,
      },
      {
        headerName: "Level",
        field: "level",
        width: 100,
        minWidth: 80,
      },
      {
        headerName: "Actions",
        field: "actions",
        width: 200,
        minWidth: 180,
        sortable: false,
        filter: false,
        cellRenderer: (params) => {
          const role = params.data;
          const isDeletable = role.isDeletable !== false; // Default to true if not specified, but check explicitly for false
          return (
            <div className="space-x-3">
              {hasPermission(subPermissionMap.roles.editIcon) && (
                <button
                  onClick={(e) => {
                    if (isDeletable) {
                      openEditModal(role, e);
                    }
                  }}
                  disabled={!isDeletable}
                  className={`p-1 rounded transition ${
                    isDeletable
                      ? "text-blue-600 cursor-pointer hover:text-blue-700"
                      : "text-gray-500 dark:text-gray-600 cursor-not-allowed opacity-50"
                  }`}
                  title={isDeletable ? "Edit" : "Edit disabled for this role"}
                >
                  <Edit className="w-5 h-5" />
                </button>
              )}
              {hasPermission(subPermissionMap.roles.deleteIcon) && (
                <button
                  onClick={() => {
                    if (isDeletable) {
                      handleDelete(role._id || role.id);
                    }
                  }}
                  disabled={!isDeletable}
                  className={`p-1 rounded transition ${
                    isDeletable
                      ? "text-red-600 cursor-pointer hover:text-red-700"
                      : "text-gray-500 dark:text-gray-600 cursor-not-allowed opacity-50"
                  }`}
                  title={
                    isDeletable ? "Delete" : "Delete disabled for this role"
                  }
                >
                  <Trash2 className="w-5 h-5" />
                </button>
              )}
              {/* {hasPermission(subPermissionMap.roles.managePermissionsIcon) && (
                
              )} */}
              <button
                onClick={() => openPermModal(role)}
                className="text-indigo-600 dark:text-indigo-400 hover:text-indigo-700 dark:hover:text-indigo-300 cursor-pointer p-1 rounded transition"
                title="Manage Permissions"
              >
                <Shield className="w-5 h-5" />
              </button>
            </div>
          );
        },
      },
    ],
    [pagination]
  );

  // Row Data: The data to be displayed with serial numbers
  const rowData = useMemo(() => {
    return roles.map((role, index) => ({
      ...role,
      srNumber: index + 1, // Add serial number to each row (frontend only)
    }));
  }, [roles]);

  return (
    <div className="p-4 h-screen px-10 sidebar-bg sidebar-text">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between my-6">
        <h2 className="font-semibold text-xl">Roles</h2>
        <div className="flex flex-col sm:flex-row items-center gap-4 mt-4 md:mt-0">
          <div className="flex items-center border rounded-md px-2 py-2 sidebar-border sidebar-input w-full sm:w-auto">
            <Search className="h-5 w-5 sidebar-secondary-text mr-2" />
            <input
              type="text"
              placeholder="Search roles..."
              className="outline-none bg-transparent text-sm sidebar-text w-full"
              value={search}
              onChange={(e) => handleSearch(e.target.value)}
            />
          </div>
          {hasPermission(subPermissionMap.roles.downloadButton) && (
            <button
              onClick={handleExport}
              className="bg-green-600 text-white px-4 py-2 rounded-md flex items-center hover:bg-green-700 w-full sm:w-auto"
              title="Export to CSV"
            >
              <Download className="h-5 w-5" />
            </button>
          )}
          {hasPermission(subPermissionMap.roles.addButton) && (
            <button
              onClick={openAddModal}
              className="bg-primary text-white px-4 py-2 rounded-md flex items-center hover:bg-primary/90 w-full sm:w-auto"
            >
              <Plus className="h-5 w-5 mr-1" /> Add Role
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
                Loading roles...
              </span>
            </div>
          </div>
        ) : (
          <AgGridReact
            ref={gridRef}
            rowData={rowData}
            columnDefs={colDefs}
            defaultColDef={{ ...getDefaultColDef(), filter: false }}
            pagination={true}
            paginationPageSize={pagination.limit}
            paginationPageSizeSelector={[10, 25, 50, 100]}
            suppressPaginationPanel={false}
            suppressPaginationRange={false}
            onPaginationChanged={handlePaginationChanged}
            onPageSizeChanged={handlePaginationChanged}
            suppressMenuFilterPanel={true}
            {...getSearchConfig()}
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
                  No roles found
                </span>
              </div>
            )}
          />
        )}
      </div>

      {showRoleSlider && (
        <div className="fixed inset-0 z-50 flex">
          {/* Overlay */}
          <div
            className={`fixed inset-0 bg-black/40 backdrop-blur-sm transition-opacity duration-300 ${
              isModalOpen ? "opacity-100" : "opacity-0"
            }`}
            onClick={closeModal}
          />
          {/* Right-side Drawer for Add/Edit Role */}
          <div
            className={`inline-modal relative ml-auto h-full w-full max-w-md flex flex-col shadow-xl sidebar-modal-bg sidebar-modal-text transition-transform duration-300 ease-in-out transform ${
              isModalOpen ? "translate-x-0" : "translate-x-full"
            }`}
            style={{ minWidth: 340 }}
          >
            {/* Header */}
            <div className="flex items-center justify-between px-6 py-4 border-b sidebar-border">
              <h2 className="text-xl font-bold flex items-center gap-2">
                {editingRoleId ? (
                  <Edit className="w-5 h-5" />
                ) : (
                  <Plus className="w-5 h-5" />
                )}
                {editingRoleId ? "Edit Role" : "Create New Role"}
              </h2>
              <button
                onClick={closeModal}
                className="sidebar-secondary-text hover:text-red-500 p-1 rounded"
                title="Close"
              >
                <X className="h-6 w-6" />
              </button>
            </div>

            {/* Form */}
            <div className="flex-1 overflow-y-auto p-6">
              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label className="block text-sm font-medium mb-1 sidebar-text">
                    Role Name <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    placeholder="Enter role name"
                    className="w-full px-3 py-2 rounded-sm outline-none sidebar-input sidebar-border sidebar-text"
                    value={formData.name}
                    onChange={(e) =>
                      setFormData((prev) => ({ ...prev, name: e.target.value }))
                    }
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1 sidebar-text">
                    Type
                  </label>
                  <select
                    className="w-full px-3 py-2 rounded-sm outline-none sidebar-input sidebar-border sidebar-text"
                    value={formData.type}
                    onChange={(e) =>
                      setFormData((prev) => ({ ...prev, type: e.target.value }))
                    }
                  >
                    {ROLE_TYPES.map((roleType) => (
                      <option key={roleType.value} value={roleType.value}>
                        {roleType.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1 sidebar-text">
                    Level
                  </label>
                  <input
                    type="number"
                    min="1"
                    max="100"
                    placeholder="Enter level (1-100)"
                    className="w-full px-3 py-2 rounded-sm outline-none sidebar-input sidebar-border sidebar-text"
                    value={formData.level}
                    onChange={(e) =>
                      setFormData((prev) => ({
                        ...prev,
                        level: parseInt(e.target.value) || 30,
                      }))
                    }
                  />
                </div>

                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={closeModal}
                    disabled={isSubmitting}
                    className="px-4 py-2 rounded-md border mr-2 sidebar-border sidebar-secondary-text disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="bg-primary text-white px-4 py-2 rounded-md hover:bg-primary/90 disabled:opacity-50 disabled:cursor-not-allowed flex items-center"
                  >
                    {isSubmitting ? (
                      <>
                        <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                        {editingRoleId ? "Updating..." : "Creating..."}
                      </>
                    ) : editingRoleId ? (
                      "Update"
                    ) : (
                      "Create Role"
                    )}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {showPermSlider && (
        <div className="fixed inset-0 z-50 flex">
          {/* Overlay */}
          <div
            className={`fixed inset-0 bg-black/40 backdrop-blur-sm transition-opacity duration-300 ${
              isPermModalOpen ? "opacity-100" : "opacity-0"
            }`}
            onClick={() => setIsPermModalOpen(false)}
          />
          {/* Slider Drawer */}
          <div
            className={`relative ml-auto h-full w-full max-w-lg flex flex-col shadow-xl sidebar-modal-bg sidebar-modal-text
              transition-transform duration-300 ease-in-out transform ${
                isPermModalOpen ? "translate-x-0" : "translate-x-full"
              }`}
            style={{ minWidth: 400 }}
          >
            {/* Header */}
            <div className="flex items-center justify-between px-6 py-4 border-b sidebar-border">
              <h2 className="text-xl font-bold flex items-center gap-2">
                <Shield className="w-5 h-5 text-primary" />
                Manage Role Permissions
              </h2>
              <button
                onClick={() => setIsPermModalOpen(false)}
                className="sidebar-secondary-text hover:text-red-500 p-1 rounded"
                title="Close"
              >
                <X className="h-6 w-6" />
              </button>
            </div>

            {/* Role Info */}
            <div className="px-6 py-2 border-b sidebar-border">
              <p className="text-sm sidebar-secondary-text">
                Role:{" "}
                <span className="font-medium text-primary">
                  {roles.find((r) => (r._id || r.id) === permRoleId)?.name ||
                    "Unknown Role"}
                </span>
              </p>
            </div>

            {/* Search and Controls */}
            <div className="p-4 border-b sidebar-border bg-gray-50 dark:bg-gray-800">
              <div className="relative mb-4">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                  <Search className="h-4 w-4 text-gray-400" />
                </div>
                <input
                  type="text"
                  placeholder="Search permissions..."
                  className="block w-full pl-10 pr-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 focus:ring-primary focus:border-primary text-sm"
                  value={permissionsSearch}
                  onChange={(e) => setPermissionsSearch(e.target.value)}
                />
              </div>

              <div className="flex flex-col space-y-3 sm:flex-row sm:space-y-0 sm:justify-between sm:items-center">
                <div className="flex items-center space-x-3">
                  <label className="flex items-center">
                    <input
                      type="checkbox"
                      className="rounded border-gray-300 text-primary focus:ring-primary h-4 w-4"
                      checked={
                        permissions.length > 0 &&
                        selPerms.length ===
                          permissions.reduce(
                            (acc, cat) => acc + cat.subPermissions.length + 1,
                            0
                          )
                      }
                      onChange={() =>
                        permissions.length > 0 &&
                        selPerms.length ===
                          permissions.reduce(
                            (acc, cat) => acc + cat.subPermissions.length + 1,
                            0
                          )
                          ? deselectAll()
                          : selectAll()
                      }
                    />
                    <span className="ml-2 text-sm sidebar-text">
                      Select All
                    </span>
                  </label>

                  <label className="flex items-center">
                    <input
                      type="checkbox"
                      className="rounded border-gray-300 text-primary focus:ring-primary h-4 w-4"
                      checked={showOnlySelected}
                      onChange={() => setShowOnlySelected(!showOnlySelected)}
                    />
                    <span className="ml-2 text-sm sidebar-text">
                      Show Selected
                    </span>
                  </label>
                </div>

                <div className="flex items-center space-x-2">
                  <button
                    onClick={expandAll}
                    disabled={
                      permissions.length === 0 ||
                      !permissions.some((p) => p.subPermissions.length > 0)
                    }
                    className="text-xs px-2 py-1 rounded bg-gray-200 dark:bg-gray-700 text-gray-700 dark:text-gray-300 hover:bg-gray-300 dark:hover:bg-gray-600 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    Expand All
                  </button>
                  <button
                    onClick={collapseAll}
                    disabled={
                      permissions.length === 0 ||
                      !permissions.some((p) => p.subPermissions.length > 0)
                    }
                    className="text-xs px-2 py-1 rounded bg-gray-200 dark:bg-gray-700 text-gray-700 dark:text-gray-300 hover:bg-gray-300 dark:hover:bg-gray-600 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    Collapse All
                  </button>
                </div>
              </div>
            </div>

            {/* Permissions List */}
            <div className="flex-1 overflow-y-auto">
              {loadingPermissions ? (
                <div className="divide-y divide-gray-200 dark:divide-gray-700">
                  {/* Skeleton Loader - mimics permission structure */}
                  {[...Array(6)].map((_, index) => {
                    const hasSubs = index % 3 !== 0; // Some items have sub-permissions
                    return (
                      <div
                        key={index}
                        className="bg-white dark:bg-gray-900 animate-pulse"
                      >
                        {/* Main Category Skeleton */}
                        <div className="flex items-center px-4 py-3">
                          <div className="flex items-center flex-1">
                            <div className="h-5 w-5 rounded border border-gray-300 dark:border-gray-600 bg-gray-200 dark:bg-gray-700 mr-2"></div>
                            <div className="h-5 bg-gray-200 dark:bg-gray-700 rounded w-32"></div>
                          </div>
                          {hasSubs && (
                            <div className="h-5 w-5 rounded bg-gray-200 dark:bg-gray-700"></div>
                          )}
                        </div>

                        {/* Sub-permissions Skeleton - show for some items */}
                        {hasSubs && (
                          <div className="pl-12 pr-4 pb-3 bg-gray-50 dark:bg-gray-800 border-t border-gray-100 dark:border-gray-700 space-y-2.5">
                            {[...Array(3)].map((_, subIndex) => (
                              <div key={subIndex} className="flex items-center">
                                <div className="h-4 w-4 rounded border border-gray-300 dark:border-gray-600 bg-gray-200 dark:bg-gray-700 mr-2"></div>
                                <div className="h-4 bg-gray-200 dark:bg-gray-700 rounded w-40"></div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              ) : filteredPermissions.length === 0 ? (
                <div className="flex items-center justify-center h-full">
                  <span className="text-sm sidebar-secondary-text">
                    No permissions found
                  </span>
                </div>
              ) : (
                <div className="divide-y divide-gray-200 dark:divide-gray-700">
                  {filteredPermissions.map((category, index) => {
                    const isCategorySelected = selPerms.includes(category.id);
                    const hasSubPermissions =
                      category.subPermissions.length > 0;
                    const selectedSubCount = category.subPermissions.filter(
                      (sub) => selPerms.includes(sub.id)
                    ).length;
                    const allSubsSelected =
                      selectedSubCount === category.subPermissions.length;
                    const someSubsSelected =
                      selectedSubCount > 0 && !allSubsSelected;

                    return (
                      <div
                        key={category.id}
                        className={`bg-white dark:bg-gray-900 ${
                          isCategorySelected
                            ? "bg-primary/5 dark:bg-primary/10"
                            : ""
                        }`}
                      >
                        {/* Main Category */}
                        <div className="flex items-center px-4 py-3">
                          <div className="flex items-center flex-1">
                            <label className="flex items-center">
                              <input
                                type="checkbox"
                                className="rounded border-gray-300 text-primary focus:ring-primary h-5 w-5"
                                checked={isCategorySelected}
                                onChange={() => togglePermission(category.id)}
                              />
                              <span
                                className={`ml-2 font-medium ${
                                  isCategorySelected
                                    ? "text-primary dark:text-primary-300"
                                    : "text-gray-800 dark:text-white"
                                }`}
                              >
                                {category.name}
                              </span>
                            </label>
                          </div>

                          {hasSubPermissions && (
                            <div className="flex items-center">
                              {someSubsSelected && (
                                <span className="mr-3 text-xs px-2 py-0.5 rounded-full bg-blue-100 dark:bg-blue-900 text-blue-800 dark:text-blue-200">
                                  {selectedSubCount}/
                                  {category.subPermissions.length}
                                </span>
                              )}
                              <button
                                onClick={() => toggleCategory(index)}
                                className={`p-1.5 rounded text-gray-400 hover:text-gray-500 hover:bg-gray-100 dark:hover:text-gray-300 dark:hover:bg-gray-800 transition-colors ${
                                  expandedCategories[index]
                                    ? "bg-gray-100 dark:bg-gray-800"
                                    : ""
                                }`}
                              >
                                {expandedCategories[index] ? (
                                  <ChevronUp className="h-5 w-5" />
                                ) : (
                                  <ChevronDown className="h-5 w-5" />
                                )}
                              </button>
                            </div>
                          )}
                        </div>

                        {/* Sub-permissions - only show if category has sub-permissions */}
                        {hasSubPermissions && expandedCategories[index] && (
                          <div className="pl-12 pr-4 pb-3 bg-gray-50 dark:bg-gray-800 border-t border-gray-100 dark:border-gray-700">
                            {category.subPermissions.map((subPermission) => {
                              const isSubSelected = selPerms.includes(
                                subPermission.id
                              );
                              return (
                                <div key={subPermission.id} className="py-2.5">
                                  <label className="flex items-center">
                                    <input
                                      type="checkbox"
                                      className="rounded border-gray-300 text-primary focus:ring-primary h-4 w-4"
                                      checked={isSubSelected}
                                      onChange={() =>
                                        togglePermission(subPermission.id)
                                      }
                                    />
                                    <span
                                      className={`ml-2 text-sm ${
                                        isSubSelected
                                          ? "text-primary-700 dark:text-primary-300 font-medium"
                                          : "text-gray-700 dark:text-gray-300"
                                      }`}
                                    >
                                      {subPermission.name}
                                    </span>
                                  </label>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Footer */}
            <div className="border-t sidebar-border p-4 bg-gray-50 dark:bg-gray-800">
              <div className="flex justify-between items-center">
                <div className="text-sm sidebar-secondary-text">
                  {selPerms.length} permissions selected
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={() => setIsPermModalOpen(false)}
                    disabled={isSavingPermissions}
                    className="px-4 py-2 rounded-md border sidebar-border sidebar-secondary-text hover:bg-gray-100 dark:hover:bg-gray-700 flex items-center disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    <X className="h-4 w-4 mr-2" />
                    Cancel
                  </button>
                  <button
                    onClick={handlePermSave}
                    disabled={isSavingPermissions}
                    className="bg-primary text-white px-4 py-2 rounded-md hover:bg-primary/90 flex items-center disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {isSavingPermissions ? (
                      <>
                        <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                        Saving...
                      </>
                    ) : (
                      <>
                        <Save className="h-4 w-4 mr-2" />
                        Save Changes
                      </>
                    )}
                  </button>
                </div>
              </div>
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
                  {roleToDelete?.name}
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
