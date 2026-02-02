export const subPermissionMap = {
  // Users Page
  // Permission keys match the API response from Dashboard API
  users: {
    viewAll: "view_all_users", // Required to view the Users table
    addButton: "add_user",
    editIcon: "edit_user",
    deleteIcon: "delete_user",
    viewProfileIcon: "view_user_profile",
    changePasswordIcon: "change_password", // From API: "change_password"
    assignRoleIcon: "assign_role", // From API: "assign_role"
    downloadButton: "download_csv_users", // Table-specific download CSV permission
  },

  // Projects Page
  projects: {
    viewAll: "view_all_projects", // Required to view the Projects table
    addButton: "add_project",
    editIcon: "edit_project",
    deleteIcon: "delete_project",
    assignIcon: "assign_project",
    downloadButton: "download_csv_projects", // Table-specific download CSV permission
  },

  // Roles Page
  roles: {
    viewAll: "view_all_roles", // Required to view the Roles table
    addButton: "add_role",
    editIcon: "edit_role",
    deleteIcon: "delete_role",
    managePermissionsIcon: "manage_permissions",
    downloadButton: "download_csv_roles", // Table-specific download CSV permission
  },

  // Departments Page
  departments: {
    viewAll: "view_all_departments", // Required to view the Departments table
    addButton: "add_department",
    editIcon: "edit_department",
    deleteIcon: "delete_department",
    downloadButton: "download_csv_departments", // Table-specific download CSV permission
  },

  // Tasks Page
  tasks: {
    addButton: "add_task",
    editIcon: "edit_task",
    deleteIcon: "delete_task",
    assignIcon: "assign_task",
    downloadButton: "download_csv_tasks", // Table-specific download CSV permission
  },

  // Merchants Page
  merchants: {
    viewAll: "view_all_merchants", // Required to view the Merchants table
    addButton: "add_merchant",
    editIcon: "edit_merchant",
    deleteIcon: "delete_merchant",
    assignIcon: "assign_merchant",
    deployIcon: "deploy_merchant", // Deploy merchant action
    deactivateIcon: "deactivate_merchant", // Deactivate merchant action
    resetPasswordIcon: "rest_password", // Reset password action (API uses "rest_password")
    activateIntegrationIcon: "activate_integration", // Activate integration action
    downloadButton: "download_csv_merchants", // Table-specific download CSV permission
  },

  // Permissions Page
  permissions: {
    viewAll: "view_all_permissions", // Required to view the Permissions table
    addButton: "add_permission",
    editIcon: "edit_permission",
    deleteIcon: "delete_permission",
    downloadButton: "download_csv_permissions", // Table-specific download CSV permission
  },
};
