import React, { useState, useMemo, useEffect, useRef } from "react";
import { Search, Plus, X, Edit, Trash2, Loader2, Download } from "lucide-react";
import usePermissions from "../../lib/userPermission";
import { subPermissionMap } from "../../config/subPermissionMap";
import { AgGridReact } from "ag-grid-react";
import { AllCommunityModule, ModuleRegistry } from "ag-grid-community";
import "ag-grid-community/styles/ag-grid.css";
import "ag-grid-community/styles/ag-theme-alpine.css";
// API calls commented out - using static data temporarily
// import { projectService } from "../../services/projectService";
// import { teamMemberService } from "../../services/teamMemberService";
// import { departmentService } from "../../services/departmentService";
import { staticProjectsData, staticReferenceData } from "../../assets/data";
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

export default function ProjectsTable() {
  const { hasPermission } = usePermissions();
  // State - Initialize with static data
  const [projects, setProjects] = useState([...staticProjectsData]);
  const [teamMembers, setTeamMembers] = useState([
    ...staticReferenceData.teamMembers,
  ]);
  const [departments, setDepartments] = useState([
    ...staticReferenceData.departments,
  ]);
  const [search, setSearch] = useState("");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [loading, setLoading] = useState(false); // No loading needed for static data
  const [loadingTeamMembers, setLoadingTeamMembers] = useState(false);
  const [loadingDepartments, setLoadingDepartments] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [form, setForm] = useState({
    projectName: "",
    clientName: "",
    startDate: "",
    endDate: "",
    totalCost: "",
    billingType: "Fixed",
    projectManager: "",
    department: "",
    description: "",
  });

  // AG Grid ref for export functionality
  const gridRef = useRef(null);

  // API calls commented out - using static data temporarily
  // Load static data on component mount (no API calls)
  // useEffect(() => {
  //   const loadData = async () => {
  //     try {
  //       setLoading(true);
  //       // Load team members and departments first, then projects
  //       await Promise.all([fetchTeamMembers(), fetchDepartments()]);
  //       await fetchProjects();
  //     } catch (error) {
  //       console.error("Error loading data:", error);
  //       setError("Failed to load data. Please refresh the page.");
  //     } finally {
  //       setLoading(false);
  //     }
  //   };
  //   loadData();
  // }, []);

  // Fetch all projects - COMMENTED OUT (using static data)
  // const fetchProjects = async () => {
  //   try {
  //     setError("");
  //     const response = await projectService.getAll();
  //     console.log("Projects response:", response);
  //     if (response.success) {
  //       console.log("Projects data:", response.data);
  //       setProjects(response.data || []);
  //     } else {
  //       setError(response.message || "Failed to fetch projects");
  //     }
  //   } catch (error) {
  //     console.error("Error fetching projects:", error);
  //     setError("Failed to fetch projects. Please try again.");
  //   }
  // };

  // Fetch all team members - COMMENTED OUT (using static data)
  // const fetchTeamMembers = async () => {
  //   try {
  //     setLoadingTeamMembers(true);
  //     const response = await teamMemberService.getAll();
  //     console.log("Team members response:", response);
  //     ... rest of the function
  //   } catch (error) {
  //     console.error("Error fetching team members:", error);
  //     setTeamMembers([]);
  //   } finally {
  //     setLoadingTeamMembers(false);
  //   }
  // };

  // Fetch all departments - COMMENTED OUT (using static data)
  // const fetchDepartments = async () => {
  //   try {
  //     setLoadingDepartments(true);
  //     const response = await departmentService.getAll();
  //     ... rest of the function
  //   } catch (error) {
  //     console.error("Error fetching departments:", error);
  //     setDepartments([]);
  //   } finally {
  //     setLoadingDepartments(false);
  //   }
  // };

  // Get team member name by ID with fallback
  const getTeamMemberNameById = (teamMemberId) => {
    if (!teamMemberId) return "Not Assigned";

    // Handle populated team member object from API
    if (typeof teamMemberId === "object" && teamMemberId._id) {
      const userInfo = teamMemberId.userId?.userInfo || {};
      if (userInfo.firstName || userInfo.lastName) {
        return `${userInfo.firstName || ""} ${userInfo.lastName || ""}`.trim();
      }
      if (teamMemberId.userId?.firstName || teamMemberId.userId?.lastName) {
        return `${teamMemberId.userId.firstName || ""} ${
          teamMemberId.userId.lastName || ""
        }`.trim();
      }
      if (teamMemberId.userId?.email) return teamMemberId.userId.email;
    }

    // teamMemberId is a string; look up in team members array
    if (Array.isArray(teamMembers)) {
      const teamMember = teamMembers.find(
        (tm) => tm._id === teamMemberId || tm.id === teamMemberId
      );
      if (teamMember) {
        if (teamMember.firstName || teamMember.lastName) {
          return `${teamMember.firstName || ""} ${
            teamMember.lastName || ""
          }`.trim();
        }
        if (teamMember.email) return teamMember.email;
      }
    }

    return "Not Assigned";
  };

  // Get department name by ID with fallback
  const getDepartmentNameById = (departmentId) => {
    if (!departmentId) return "Not Assigned";

    // Handle populated department object from API
    if (typeof departmentId === "object" && departmentId._id) {
      // If it's a populated department object, get name from it
      if (departmentId.departmentName) {
        return departmentId.departmentName;
      } else if (departmentId.name) {
        return departmentId.name;
      }
    }

    // Look up department in the departments array to get the name
    if (Array.isArray(departments) && departmentId) {
      const department = departments.find(
        (d) => d._id === departmentId || d.id === departmentId
      );
      if (department) {
        return department.name || department.departmentName || "Not Assigned";
      }
    }

    return "Not Assigned";
  };

  // Export functionality
  const handleExport = () => {
    const columns = colDefs.filter((col) => col.field && col.headerName);
    exportGridToCSV(gridRef, columns, "projects");
  };

  // Handle search with AG Grid quick filter
  const handleSearch = (value) => {
    setSearch(value);
    if (gridRef.current && gridRef.current.api) {
      gridRef.current.api.setQuickFilter(value);
    }
  };

  // Handlers
  const openAdd = () => {
    setEditingId(null);
    setForm({
      projectName: "",
      clientName: "",
      startDate: "",
      endDate: "",
      totalCost: "",
      billingType: "Fixed",
      projectManager: "",
      department: "",
      description: "",
    });
    setError("");
    setIsModalOpen(true);
  };

  const openEdit = (project) => {
    setEditingId(project._id);
    setForm({
      projectName: project.projectName || "",
      clientName: project.clientName || "",
      startDate: project.startDate ? project.startDate.split("T")[0] : "",
      endDate: project.endDate ? project.endDate.split("T")[0] : "",
      totalCost: project.totalCost || "",
      billingType: project.billingType || "Fixed",
      projectManager: project.projectManager || "",
      department: project.department || "",
      description: project.description || "",
    });
    setError("");
    setIsModalOpen(true);
  };

  const handleDelete = async (id) => {
    if (window.confirm("Are you sure you want to delete this project?")) {
      try {
        // API call commented out - using local state management
        // setLoading(true);
        // const response = await projectService.delete(id);
        // if (response.success) {
        //   setProjects((prev) => prev.filter((p) => p._id !== id));
        // } else {
        //   setError(response.message || "Failed to delete project");
        // }

        // Local state management for static data
        setProjects((prev) => prev.filter((p) => p._id !== id));
      } catch (error) {
        setError("Failed to delete project. Please try again.");
      }
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const {
      projectName,
      clientName,
      startDate,
      endDate,
      totalCost,
      billingType,
      projectManager,
      department,
      description,
    } = form;

    if (!projectName.trim() || !description.trim()) {
      setError("Project name and description are required");
      return;
    }

    try {
      setSubmitting(true);
      setError("");

      const projectData = {
        _id: editingId || `proj_${Date.now()}`, // Generate ID for new projects
        projectName: projectName.trim(),
        clientName: clientName.trim(),
        startDate,
        endDate,
        totalCost: totalCost ? Number(totalCost) : 0,
        billingType,
        projectManager: projectManager || null,
        department: department || null,
        description: description.trim(),
      };

      // API calls commented out - using local state management
      // let response;
      // if (editingId) {
      //   response = await projectService.update(editingId, projectData);
      // } else {
      //   response = await projectService.create(projectData);
      // }
      // if (response.success) {
      //   await fetchProjects();
      //   setIsModalOpen(false);
      // } else {
      //   setError(response.message || `Failed to ${editingId ? "update" : "create"} project`);
      // }

      // Local state management for static data
      if (editingId) {
        // Update existing project
        setProjects((prev) =>
          prev.map((p) => (p._id === editingId ? projectData : p))
        );
      } else {
        // Add new project
        setProjects((prev) => [...prev, projectData]);
      }
      setIsModalOpen(false);
    } catch (error) {
      setError(
        `Failed to ${
          editingId ? "update" : "create"
        } project. Please try again.`
      );
    } finally {
      setSubmitting(false);
    }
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
        headerName: "Project Name",
        field: "projectName",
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
        headerName: "Project Manager",
        field: "projectManager",
        width: 180,
        minWidth: 150,
        cellRenderer: (params) => {
          return params.value
            ? getTeamMemberNameById(params.value)
            : "Not Assigned";
        },
      },
      {
        headerName: "Client Name",
        field: "clientName",
        width: 180,
        minWidth: 150,
      },
      {
        headerName: "Total Cost",
        field: "totalCost",
        width: 140,
        minWidth: 120,
        cellRenderer: (params) => {
          return params.value ? `$${params.value.toLocaleString()}` : "";
        },
      },
      {
        headerName: "Billing Type",
        field: "billingType",
        width: 140,
        minWidth: 120,
      },
      {
        headerName: "Department",
        field: "department",
        width: 180,
        minWidth: 150,
        cellRenderer: (params) => {
          return params.value ? getDepartmentNameById(params.value) : "";
        },
      },
      {
        headerName: "Start Date",
        field: "startDate",
        width: 140,
        minWidth: 120,
        cellRenderer: (params) => {
          return params.value
            ? new Date(params.value).toLocaleDateString()
            : "";
        },
      },
      {
        headerName: "End Date",
        field: "endDate",
        width: 140,
        minWidth: 120,
        cellRenderer: (params) => {
          return params.value
            ? new Date(params.value).toLocaleDateString()
            : "";
        },
      },
      {
        headerName: "Actions",
        field: "actions",
        width: 140,
        minWidth: 120,
        sortable: false,
        filter: false,
        cellRenderer: (params) => {
          const project = params.data;
          return (
            <div className="space-x-3">
              {hasPermission(subPermissionMap.projects.editIcon) && (
                <button
                  onClick={() => openEdit(project)}
                  className="text-blue-600 cursor-pointer p-1 rounded transition hover:bg-blue-100 dark:hover:bg-blue-900/30"
                  title="Edit"
                  disabled={loading}
                >
                  <Edit className="w-5 h-5" />
                </button>
              )}
              {hasPermission(subPermissionMap.projects.deleteIcon) && (
                <button
                  onClick={() => handleDelete(project._id)}
                  className="text-red-600 cursor-pointer p-1 rounded transition hover:bg-red-100 dark:hover:bg-red-900/30"
                  title="Delete"
                  disabled={loading}
                >
                  <Trash2 className="w-5 h-5" />
                </button>
              )}
            </div>
          );
        },
      },
    ],
    [loading, teamMembers, departments]
  );

  // Row Data: The data to be displayed with serial numbers.
  const rowData = useMemo(() => {
    return projects.map((project, index) => ({
      ...project,
      srNumber: index + 1, // Add serial number to each row
    }));
  }, [projects]);

  return (
    <div className="p-4 h-screen px-10 sidebar-bg sidebar-text">
      {/* Top Bar */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between my-6">
        <h2 className="text-xl font-semibold">Projects</h2>
        <div className="flex flex-col sm:flex-row items-center gap-4 mt-4 md:mt-0">
          <div className="flex items-center border rounded-md px-2 py-2 sidebar-border sidebar-input w-full sm:w-auto">
            <Search className="h-5 w-5 sidebar-secondary-text mr-2" />
            <input
              type="text"
              placeholder="Search projects..."
              className="outline-none bg-transparent text-sm sidebar-text w-full"
              value={search}
              onChange={(e) => handleSearch(e.target.value)}
            />
          </div>
          {hasPermission(subPermissionMap.projects.downloadButton) && (
            <button
              onClick={handleExport}
              className="bg-green-600 text-white px-4 py-2 rounded-md flex items-center hover:bg-green-700 w-full sm:w-auto"
              title="Export to CSV"
            >
              <Download className="h-5 w-5" />
            </button>
          )}
          {hasPermission(subPermissionMap.projects.addButton) && (
            <button
              onClick={openAdd}
              className="flex items-center bg-primary text-white px-4 py-2 rounded-md hover:bg-primary/90 disabled:opacity-50 w-full sm:w-auto"
              disabled={loading}
            >
              <Plus className="h-5 w-5 mr-1" /> Add Project
            </button>
          )}
        </div>
      </div>

      {/* Error Message */}
      {error && (
        <div className="mb-4 p-3 bg-red-100 border border-red-400 text-red-700 rounded-md">
          {error}
        </div>
      )}

      {/* AG Grid Table with Loading State */}
      <div className="ag-theme-alpine w-full rounded-lg shadow sidebar-table-bg h-[600px] overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center h-full">
            <div className="text-center">
              <Loader2 className="w-8 h-8 animate-spin text-primary mx-auto mb-2" />
              <span className="text-sm sidebar-secondary-text">
                Loading projects...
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
                  No projects found
                </span>
              </div>
            )}
          />
        )}
      </div>

      {/* Add/Edit Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="w-full max-w-4xl p-6 rounded-lg shadow-lg relative sidebar-modal-bg sidebar-modal-text max-h-[90vh] overflow-y-auto">
            <button
              onClick={() => setIsModalOpen(false)}
              className="absolute top-3 right-3 sidebar-secondary-text hover:text-red-500"
              disabled={submitting}
            >
              <X className="h-5 w-5" />
            </button>
            <h3 className="text-xl font-semibold mb-6">
              {editingId ? "Edit Project" : "Add New Project"}
            </h3>

            {/* Error Message in Modal */}
            {error && (
              <div className="mb-4 p-3 bg-red-100 border border-red-400 text-red-700 rounded-md">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-6">
              {/* First Row - Project Name and Client Name */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block mb-2 text-sm font-medium sidebar-text">
                    Project Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.projectName}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        projectName: e.target.value,
                      }))
                    }
                    placeholder="Enter project name"
                    className="w-full px-3 py-2 rounded-md outline-none sidebar-input sidebar-border sidebar-text sidebar-auth-placeholder focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    disabled={submitting}
                  />
                </div>

                <div>
                  <label className="block mb-2 text-sm font-medium sidebar-text">
                    Client Name
                  </label>
                  <input
                    type="text"
                    value={form.clientName}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        clientName: e.target.value,
                      }))
                    }
                    placeholder="Enter client name"
                    className="w-full px-3 py-2 rounded-md outline-none sidebar-input sidebar-border sidebar-text sidebar-auth-placeholder focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    disabled={submitting}
                  />
                </div>
              </div>

              {/* Second Row - Project Manager and Department */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block mb-2 text-sm font-medium sidebar-text">
                    Project Manager
                  </label>
                  <select
                    value={form.projectManager}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        projectManager: e.target.value,
                      }))
                    }
                    className="w-full px-3 py-2 rounded-md outline-none sidebar-input sidebar-border sidebar-text focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    disabled={submitting}
                  >
                    <option value="">
                      {loadingTeamMembers
                        ? "Loading team members..."
                        : "Select Project Manager"}
                    </option>
                    {Array.isArray(teamMembers) &&
                      teamMembers.map((member) => {
                        const displayName =
                          member.firstName && member.lastName
                            ? `${member.firstName} ${member.lastName}`
                            : member.firstName ||
                              member.lastName ||
                              member.email;
                        return (
                          <option key={member._id} value={member._id}>
                            {displayName}
                          </option>
                        );
                      })}
                  </select>
                </div>

                <div>
                  <label className="block mb-2 text-sm font-medium sidebar-text">
                    Department
                  </label>
                  <select
                    value={form.department}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        department: e.target.value,
                      }))
                    }
                    className="w-full px-3 py-2 rounded-md outline-none sidebar-input sidebar-border sidebar-text focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    disabled={submitting}
                  >
                    <option value="">
                      {loadingDepartments
                        ? "Loading departments..."
                        : "Select Department"}
                    </option>
                    {Array.isArray(departments) &&
                      departments.map((dept) => (
                        <option key={dept._id} value={dept._id}>
                          {dept.name}
                        </option>
                      ))}
                  </select>
                </div>
              </div>

              {/* Third Row - Total Cost and Billing Type */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block mb-2 text-sm font-medium sidebar-text">
                    Total Cost
                  </label>
                  <input
                    type="number"
                    value={form.totalCost}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        totalCost: e.target.value,
                      }))
                    }
                    placeholder="Enter total cost"
                    className="w-full px-3 py-2 rounded-md outline-none sidebar-input sidebar-border sidebar-text sidebar-auth-placeholder focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    disabled={submitting}
                  />
                </div>

                <div>
                  <label className="block mb-2 text-sm font-medium sidebar-text">
                    Billing Type
                  </label>
                  <select
                    value={form.billingType}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        billingType: e.target.value,
                      }))
                    }
                    className="w-full px-3 py-2 rounded-md outline-none sidebar-input sidebar-border sidebar-text focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    disabled={submitting}
                  >
                    <option value="Fixed">Fixed</option>
                    <option value="Hourly">Hourly</option>
                    <option value="Monthly">Monthly</option>
                  </select>
                </div>
              </div>

              {/* Fourth Row - Start Date and End Date */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block mb-2 text-sm font-medium sidebar-text">
                    Start Date
                  </label>
                  <input
                    type="date"
                    value={form.startDate}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        startDate: e.target.value,
                      }))
                    }
                    className="w-full px-3 py-2 rounded-md outline-none sidebar-input sidebar-border sidebar-text focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    disabled={submitting}
                  />
                </div>

                <div>
                  <label className="block mb-2 text-sm font-medium sidebar-text">
                    End Date
                  </label>
                  <input
                    type="date"
                    value={form.endDate}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        endDate: e.target.value,
                      }))
                    }
                    className="w-full px-3 py-2 rounded-md outline-none sidebar-input sidebar-border sidebar-text focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    disabled={submitting}
                  />
                </div>
              </div>

              {/* Fifth Row - Description (Full Width) */}
              <div>
                <label className="block mb-2 text-sm font-medium sidebar-text">
                  Description *
                </label>
                <textarea
                  rows={4}
                  required
                  value={form.description}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      description: e.target.value,
                    }))
                  }
                  placeholder="Enter project description"
                  className="w-full px-3 py-2 rounded-md outline-none sidebar-input sidebar-border sidebar-text focus:ring-2 focus:ring-blue-500 focus:border-transparent resize-none"
                  disabled={submitting}
                />
              </div>

              {/* Action Buttons */}
              <div className="flex justify-end space-x-3 pt-4 border-t border-gray-200 dark:border-gray-700">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-6 py-2 rounded-md border sidebar-border sidebar-secondary-text hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors disabled:opacity-50"
                  disabled={submitting}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="bg-primary text-white px-6 py-2 rounded-md hover:bg-primary/90 transition-colors font-medium disabled:opacity-50 flex items-center"
                  disabled={submitting}
                >
                  {submitting && (
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  )}
                  {editingId ? "Update Project" : "Add Project"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
