import React, { useState, useMemo, useEffect, useRef } from "react";
import { Search, Plus, X, Edit, Trash2, Loader2, Download } from "lucide-react";
import { AgGridReact } from "ag-grid-react";
import { AllCommunityModule, ModuleRegistry } from "ag-grid-community";
import "ag-grid-community/styles/ag-grid.css";
import "ag-grid-community/styles/ag-theme-alpine.css";
import { useTheme } from "../../store/useTheme";
import { toast } from "react-toastify";
// API calls commented out - using static data temporarily
// import {
//   teamMemberService,
//   userService,
//   rolesService,
//   projectService,
// } from "../../services";
import { staticTeamMembersData, staticReferenceData } from "../../assets/data";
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

export default function TeamMembers() {
  const { darkMode } = useTheme();
  // Initialize with static data
  const [teamMembers, setTeamMembers] = useState([...staticTeamMembersData]);
  const [loading, setLoading] = useState(false); // No loading needed for static data
  const [search, setSearch] = useState("");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingTeamMemberId, setEditingTeamMemberId] = useState(null);
  const [formData, setFormData] = useState({
    userId: "",
    projectId: "",
    roleId: "",
    ratePerHour: "",
    status: "active",
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [users, setUsers] = useState([]);
  const [projects, setProjects] = useState([]);
  const [roles, setRoles] = useState([]);

  // New state for inline modal positioning
  const [modalPosition, setModalPosition] = useState({ top: 0, left: 0 });

  // AG Grid ref for export functionality
  const gridRef = useRef(null);

  // Export functionality
  const handleExport = () => {
    const columns = colDefs.filter((col) => col.field && col.headerName);
    exportGridToCSV(gridRef, columns, "team_members");
  };

  // Handle search with AG Grid quick filter
  const handleSearch = (value) => {
    setSearch(value);
    if (gridRef.current && gridRef.current.api) {
      gridRef.current.api.setQuickFilter(value);
    }
  };

  const extractLastDigits = (id) => {
    if (!id) return "";
    return id.replace(/\D/g, "").slice(-4);
  };

  // API calls commented out - using static data temporarily
  // Load reference data on component mount
  useEffect(() => {
    // Initialize reference data from static data
    setUsers(staticReferenceData.users);
    setProjects(staticReferenceData.projects);
    setRoles(staticReferenceData.roles);
  }, []);

  // API fetch functions commented out - using static data
  // const fetchTeamMembers = async () => {
  //   try {
  //     const response = await teamMemberService.getAll();
  //     if (response.success) {
  //       setTeamMembers(response.data || []);
  //     } else {
  //       toast.error(response.message || "Failed to fetch team members");
  //     }
  //   } catch (error) {
  //     console.error("Error fetching team members:", error);
  //     toast.error("Failed to fetch team members");
  //   }
  // };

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

    setEditingTeamMemberId(null);
    setFormData({
      userId: "",
      projectId: "",
      roleId: "",
      ratePerHour: "",
      status: "active",
    });
    setIsModalOpen(true);
  };

  const openEditModal = (teamMember, event) => {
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

    setEditingTeamMemberId(teamMember._id || teamMember.id);
    setFormData({
      userId: teamMember.userId || "",
      projectId: teamMember.projectId || "",
      roleId: teamMember.roleId || "",
      ratePerHour: teamMember.ratePerHour || "",
      status: teamMember.status || "active",
    });
    setIsModalOpen(true);
  };

  const closeModal = () => {
    setIsModalOpen(false);
    setEditingTeamMemberId(null);
    setFormData({
      userId: "",
      projectId: "",
      roleId: "",
      ratePerHour: "",
      status: "active",
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsSubmitting(true);

    try {
      const payload = {
        _id: editingTeamMemberId || `tm_${Date.now()}`,
        userId: formData.userId,
        projectId: formData.projectId,
        roleId: formData.roleId,
        ratePerHour: parseFloat(formData.ratePerHour),
        status: formData.status,
      };

      // API calls commented out - using local state management
      // let response;
      // if (editingTeamMemberId) {
      //   response = await teamMemberService.update(editingTeamMemberId, payload);
      // } else {
      //   response = await teamMemberService.create(payload);
      // }
      // if (response.success) {
      //   toast.success(
      //     editingTeamMemberId
      //       ? "Team member updated successfully"
      //       : "Team member added successfully"
      //   );
      //   closeModal();
      //   fetchTeamMembers();
      // } else {
      //   toast.error(response.message || "Operation failed");
      // }

      // Local state management for static data
      if (editingTeamMemberId) {
        // Update existing team member
        setTeamMembers((prev) =>
          prev.map((tm) =>
            (tm._id || tm.id) === editingTeamMemberId ? payload : tm
          )
        );
      } else {
        // Add new team member
        setTeamMembers((prev) => [...prev, payload]);
      }
      toast.success(
        editingTeamMemberId
          ? "Team member updated successfully"
          : "Team member added successfully"
      );
      closeModal();
    } catch (error) {
      toast.error("Failed to save team member");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm("Are you sure you want to delete this team member?")) {
      return;
    }

    try {
      // API call commented out - using local state management
      // const response = await teamMemberService.delete(id);
      // if (response.success) {
      //   toast.success("Team member deleted successfully");
      //   fetchTeamMembers();
      // } else {
      //   toast.error(response.message || "Failed to delete team member");
      // }

      // Local state management for static data
      setTeamMembers((prev) => prev.filter((tm) => (tm._id || tm.id) !== id));
      toast.success("Team member deleted successfully");
    } catch (error) {
      toast.error("Failed to delete team member");
    }
  };

  const getUserDisplay = (userIdValue) => {
    if (!userIdValue) return "Not Assigned";

    // When API populates userId with user object
    if (typeof userIdValue === "object") {
      const populatedUser = userIdValue;
      const populatedInfo = populatedUser.userInfo || {};
      const hasName = populatedInfo.firstName || populatedInfo.lastName;
      if (hasName) {
        return `${populatedInfo.firstName || ""} ${
          populatedInfo.lastName || ""
        }`.trim();
      }
      if (populatedUser.email) return populatedUser.email;
    }

    // Fallback: userId is an ID string, look up from loaded users list
    if (Array.isArray(users)) {
      const user = users.find(
        (u) => u._id === userIdValue || u.id === userIdValue
      );
      if (user) {
        const hasName = user.firstName || user.lastName;
        if (hasName) {
          return `${user.firstName || ""} ${user.lastName || ""}`.trim();
        }
        if (user.email) return user.email;
      }
    }

    return "Not Assigned";
  };

  const getProjectName = (projectId) => {
    if (!projectId) return "Not Assigned";

    // Handle populated project object from API
    if (projectId.projectName) {
      return projectId.projectName;
    }

    // Fallback to ID lookup if needed
    if (Array.isArray(projects)) {
      const project = projects.find(
        (p) => p._id === projectId || p.id === projectId
      );
      return project ? project.projectName : "Not Assigned";
    }

    return "Not Assigned";
  };

  const getRoleName = (roleId) => {
    if (!roleId) return "Not Assigned";

    // Handle populated role object from API
    if (roleId.name) {
      return roleId.name;
    }

    // Fallback to ID lookup if needed
    if (Array.isArray(roles)) {
      const role = roles.find((r) => r._id === roleId || r.id === roleId);
      return role ? role.name : "Not Assigned";
    }

    return "Not Assigned";
  };

  // Column Definitions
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
        field: "userId", // API returns populated user in userId
        width: 180,
        minWidth: 150,
        cellRenderer: (params) => {
          try {
            return getUserDisplay(params.value);
          } catch (error) {
            return "Not Assigned";
          }
        },
      },
      {
        headerName: "Project",
        field: "projectId",
        width: 180,
        minWidth: 150,
        cellRenderer: (params) => {
          try {
            return getProjectName(params.value);
          } catch (error) {
            return "Not Assigned";
          }
        },
      },
      {
        headerName: "Role",
        field: "roleId",
        width: 150,
        minWidth: 120,
        cellRenderer: (params) => {
          try {
            return getRoleName(params.value);
          } catch (error) {
            return "Not Assigned";
          }
        },
      },
      {
        headerName: "Rate Per Hour",
        field: "ratePerHour",
        width: 140,
        minWidth: 120,
        cellRenderer: (params) => `$${params.value || 0}`,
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
          const teamMember = params.data;
          return (
            <div className="space-x-3">
              <button
                onClick={(e) => openEditModal(teamMember, e)}
                className="text-blue-600 cursor-pointer p-1 rounded transition"
                title="Edit"
              >
                <Edit className="w-5 h-5" />
              </button>
              <button
                onClick={() => handleDelete(teamMember._id || teamMember.id)}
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
    [users, projects, roles]
  );

  // Row Data with serial numbers
  const rowData = useMemo(() => {
    return teamMembers.map((member, index) => ({
      ...member,
      srNumber: index + 1, // Add serial number to each row
    }));
  }, [teamMembers]);

  // Form control classes
  const formControl =
    "w-full px-3 py-2 rounded-md outline-none focus:ring-2 focus:ring-indigo-500 sidebar-input sidebar-auth-text sidebar-auth-placeholder sidebar-auth-bg sidebar-auth-border border";

  return (
    <div className="p-4 h-screen px-10 sidebar-bg sidebar-text">
      {/* Top Bar */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between my-6">
        <h2 className="text-xl font-semibold">Team Members</h2>
        <div className="flex flex-col sm:flex-row items-center gap-4 mt-4 md:mt-0">
          <div className="flex items-center border rounded-md px-2 py-2 sidebar-border sidebar-input w-full sm:w-auto">
            <Search className="h-5 w-5 sidebar-secondary-text mr-2" />
            <input
              type="text"
              placeholder="Search team members..."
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
            onClick={openAddModal}
            className="flex items-center bg-primary text-white px-4 py-2 rounded-md hover:bg-primary/90 w-full sm:w-auto"
          >
            <Plus className="h-5 w-5 mr-1" /> Add Team Member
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
                Loading team members...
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
                  No team members found
                </span>
              </div>
            )}
          />
        )}
      </div>

      {/* Add/Edit Modal */}
      {isModalOpen && (
        <div
          className="fixed inset-0 bg-black bg-opacity-50 z-50"
          onClick={closeModal}
        >
          <div
            className="absolute sidebar-modal-bg sidebar-card-border border rounded-lg shadow-lg p-6 w-96 max-h-96 overflow-y-auto"
            style={{
              top: modalPosition.top,
              left: modalPosition.left,
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold sidebar-text">
                {editingTeamMemberId ? "Edit Team Member" : "Add Team Member"}
              </h3>
              <button
                onClick={closeModal}
                className="text-gray-500 hover:text-gray-700 sidebar-hover p-1 rounded"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-medium sidebar-text mb-2">
                  User
                </label>
                <select
                  value={formData.userId}
                  onChange={(e) =>
                    setFormData({ ...formData, userId: e.target.value })
                  }
                  className={formControl}
                  required
                >
                  <option value="">Select User</option>
                  {Array.isArray(users) &&
                    users.map((user) => {
                      const displayName =
                        user.firstName && user.lastName
                          ? `${user.firstName} ${user.lastName}`
                          : user.firstName || user.lastName || user.email;
                      return (
                        <option
                          key={user._id || user.id}
                          value={user._id || user.id}
                        >
                          {displayName}
                        </option>
                      );
                    })}
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium sidebar-text mb-2">
                  Project
                </label>
                <select
                  value={formData.projectId}
                  onChange={(e) =>
                    setFormData({ ...formData, projectId: e.target.value })
                  }
                  className={formControl}
                  required
                >
                  <option value="">Select Project</option>
                  {Array.isArray(projects) &&
                    projects.map((project) => (
                      <option
                        key={project._id || project.id}
                        value={project._id || project.id}
                      >
                        {project.projectName ||
                          project.name ||
                          "Unknown Project"}
                      </option>
                    ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium sidebar-text mb-2">
                  Role
                </label>
                <select
                  value={formData.roleId}
                  onChange={(e) =>
                    setFormData({ ...formData, roleId: e.target.value })
                  }
                  className={formControl}
                  required
                >
                  <option value="">Select Role</option>
                  {Array.isArray(roles) &&
                    roles.map((role) => (
                      <option
                        key={role._id || role.id}
                        value={role._id || role.id}
                      >
                        {role.name || role.roleName || "Unknown Role"}
                      </option>
                    ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium sidebar-text mb-2">
                  Rate Per Hour ($)
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={formData.ratePerHour}
                  onChange={(e) =>
                    setFormData({ ...formData, ratePerHour: e.target.value })
                  }
                  className={formControl}
                  placeholder="0.00"
                  required
                />
              </div>

              <div>
                <label className="block text-sm font-medium sidebar-text mb-2">
                  Status
                </label>
                <select
                  value={formData.status}
                  onChange={(e) =>
                    setFormData({ ...formData, status: e.target.value })
                  }
                  className={formControl}
                  required
                >
                  <option value="active">Active</option>
                  <option value="inactive">Inactive</option>
                </select>
              </div>

              <div className="flex gap-3 pt-4">
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="flex-1 bg-primary text-white py-2 px-4 rounded-md hover:bg-primary/90 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {isSubmitting
                    ? "Saving..."
                    : editingTeamMemberId
                    ? "Update"
                    : "Add"}
                </button>
                <button
                  type="button"
                  onClick={closeModal}
                  className="flex-1 bg-gray-300 text-gray-700 py-2 px-4 rounded-md hover:bg-gray-400"
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
