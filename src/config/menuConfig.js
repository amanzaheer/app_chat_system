import {
  Home,
  MessageSquare,
  Phone,
  Video,
  Briefcase,
  ShieldUser,
  Users,
  Shield,
  Store,
  Building2,
  User,
  UserPlus,
  Plug,
  ClipboardList,
  CheckCircle,
  Timer,
  Bell,
  Megaphone,
} from "lucide-react";

// Menu configuration with permission mappings
// Each menu item can have:
// - permission: string (required permission to show item, empty string = no permission required)
// - children: array (nested menu items)
//
// IMPORTANT: Update permission strings below to match your backend permission format
// Backend returns permissions like: "manage_users", "view_users", "manage_roles", etc.
// Map these to your menu items accordingly
// Example: If backend has "view_users", use "view_users" or map it to "users" based on your logic
export const menuConfig = [
  {
    to: "/",
    label: "Home",
    Icon: Home,
    type: "single",
    permission: "", // No permission required - always visible
  },
  {
    to: "/chatwindow",
    label: "Chats",
    Icon: MessageSquare,
    type: "single",
    permission: "chats", // Requires 'chats' permission
  },
  {
    to: "/calls",
    label: "Calls",
    Icon: Phone,
    type: "single",
    permission: "calls", // Requires 'calls' permission
  },
  {
    to: "/meeting",
    label: "Meet",
    Icon: Video,
    type: "single",
    permission: "meet", // Backend uses "meet" (singular) as the permission key
  },
  {
    id: "cruds",
    label: "Super Admin",
    Icon: ShieldUser,
    type: "dropdown",
    permission: "", // Parent permission - show if any child has permission
    items: [
      {
        to: "/projects",
        label: "Projects",
        Icon: Briefcase,
        permission: "projects",
      },
      {
        to: "/roles",
        label: "Roles",
        Icon: Users,
        permission: "roles",
      },
      {
        to: "/permissions",
        label: "Permissions",
        Icon: Shield,
        permission: "permissions",
      },
      {
        to: "/merchants",
        label: "Merchants",
        Icon: Store,
        permission: "merchant", // Backend uses "merchant" (singular) as the main permission key
      },
      {
        to: "/departments",
        label: "Departments",
        Icon: Building2,
        permission: "departments",
      },
      {
        to: "/users",
        label: "Users",
        Icon: User,
        permission: "users",
      },
      {
        to: "/team-members",
        label: "Team Members",
        Icon: UserPlus,
        permission: "team_members",
      },
      {
        to: "/integrations",
        label: "Integrations",
        Icon: Plug,
        permission: "integrations",
      },
      {
        to: "/tasks",
        label: "Tasks",
        Icon: ClipboardList,
        permission: "tasks",
      },
      {
        to: "/task-assignments",
        label: "Task Assignments",
        Icon: CheckCircle,
        permission: "task_assignments",
      },
      {
        to: "/user-tasks",
        label: "User Tasks",
        Icon: Timer,
        permission: "user_tasks",
      },
    ],
  },
  {
    to: "/activity",
    label: "Activity",
    Icon: Bell,
    type: "single",
    permission: "activity", // Requires 'activity' permission
  },

   {
    to: "/announcements",
    label: "Announcement",
    Icon: Megaphone,
    type: "single",
    permission: "announcements", // Requires 'announcements' permission
  },
  // Note: Profile and Settings are handled in UserProfile dropdown component
  // They are not shown in main sidebar menu
];

// Route permission mappings for App.jsx
// Uses view_all_* permissions for table pages to check if user can view the page
export const routePermissions = {
  "/": "",
  "/chatwindow": "chats",
  "/calls": "calls",
  "/meeting": "meet", // Backend uses "meet" (singular) as the permission key
  "/projects": "view_all_projects", // Requires view_all_projects permission
  "/roles": "view_all_roles", // Requires view_all_roles permission
  "/permissions": "view_all_permissions", // Requires view_all_permissions permission
  "/merchants": "view_all_merchants", // Requires view_all_merchants permission
  "/departments": "view_all_departments", // Requires view_all_departments permission
  "/users": "view_all_users", // Requires view_all_users permission
  "/team-members": "team_members",
  "/integrations": "integrations",
  "/tasks": "tasks",
  "/task-assignments": "task_assignments",
  "/user-tasks": "user_tasks",
  "/activity": "activity",
  "/announcements": "announcements",
  "/profile": "profile", // Protected route - shown in avatar dropdown
  "/setting": "settings", // Protected route - shown in avatar dropdown
};
