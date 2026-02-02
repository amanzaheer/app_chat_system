import {
  User,
  Info,
  Calendar,
  Clock,
  Briefcase,
  CheckCircle,
  Home,
  MessageSquare,
  List,
  Bell,
  Settings,
  Users,
  ClipboardList,
  Video,
  Phone, // <-- Add Phone icon
  Building2, // <-- Add Building2 icon for departments
  UserPlus, // <-- Add UserPlus icon for team members
  Timer, // <-- Add Timer icon for user tasks
  Shield, // <-- Add Shield icon for permissions
  Store, // <-- Add Store icon for merchants
  Plug, // <-- Add Plug icon for integrations
} from "lucide-react";

export const userData = {
  user: "Ali",
  status: "On Break",
  date: "2025-07-08",
  loginTime: "07:00 AM",
  duration: "10h 30m",
  workingProject: "OmniCRM",
  currentTask: "Making the UI better",
};

export const fields = [
  { label: "User", key: "user", Icon: User },
  { label: "Status", key: "status", Icon: Info },
  { label: "Date", key: "date", Icon: Calendar },
  { label: "Login time", key: "loginTime", Icon: Clock },
  { label: "Duration", key: "duration", Icon: Clock },
  { label: "Project", key: "workingProject", Icon: Briefcase },
  { label: "Task", key: "currentTask", Icon: CheckCircle },
];

export const currentUser = "Usama Bhatti";

export const userStatus = {
  Ali: "Online",
  Usama: "Online",
  Hamza: "Offline",
  Aiza: "Away",
  Maan: "Online",
  Aizaz: "Online",
};

export const messagesData = [];

// ------ Mini sidebar data
export const mainNav = [
  { to: "/", label: "Home", Icon: Home, match: ({ isActive }) => isActive },
  {
    to: "/chatwindow",
    label: "Chats",
    Icon: MessageSquare,
    match: ({ isActive }) => isActive,
  },
  {
    to: "/calls",
    label: "Calls",
    Icon: Phone,
    match: ({ isActive }) => isActive,
  },
  {
    to: "/projects",
    label: "Projects",
    Icon: Briefcase, // Changed from List to Briefcase
    match: ({ isActive }) => isActive,
  },
  {
    to: "/roles",
    label: "Roles",
    Icon: Users, // Keep Users for Roles
    match: ({ isActive }) => isActive,
  },
  {
    to: "/permissions",
    label: "Permissions",
    Icon: Shield, // Using Shield for Permissions
    match: ({ isActive }) => isActive,
  },
  {
    to: "/merchants",
    label: "Merchants",
    Icon: Store, // Using Store for Merchants
    match: ({ isActive }) => isActive,
  },
  {
    to: "/departments",
    label: "Departments",
    Icon: Building2, // Using Building2 for Departments
    match: ({ isActive }) => isActive,
  },
  {
    to: "/users",
    label: "Users",
    Icon: User, // Changed to User for Users
    match: ({ isActive }) => isActive,
  },
  {
    to: "/team-members",
    label: "Team Members",
    Icon: UserPlus, // Using UserPlus for Team Members
    match: ({ isActive }) => isActive,
  },
  {
    to: "/integrations",
    label: "Integrations",
    Icon: Plug, // Using Plug for Integrations
    match: ({ isActive }) => isActive,
  },
  {
    to: "/meeting",
    label: "Meet",
    Icon: Video,
    match: ({ isActive }) => isActive,
  },
  {
    to: "/tasks",
    label: "Tasks",
    Icon: ClipboardList,
    match: ({ isActive }) => isActive,
  },
  {
    to: "/task-assignments",
    label: "Task Assignments",
    Icon: CheckCircle,
    match: ({ isActive }) => isActive,
  },
  {
    to: "/user-tasks",
    label: "User Tasks",
    Icon: Timer,
    match: ({ isActive }) => isActive,
  },
  {
    to: "/activity",
    label: "Activity",
    Icon: Bell,
    badge: 3,
    match: ({ isActive }) => isActive,
  },
  {
    to: "/setting",
    label: "Settings",
    Icon: Settings,
    match: ({ isActive }) => isActive,
  },
];

export const bottomNav = [
  {
    to: "/notifications",
    label: "Alert",
    Icon: Bell,
    badge: 3,
    match: ({ isActive }) => isActive,
  },
  {
    to: "/setting",
    label: "Settings",
    Icon: Settings,
    match: ({ isActive }) => isActive,
  },
];

// ------ Big Sidebar || Chat sidebar
export const userDataChats = [
  { id: 1, initials: "A", username: "Ali" },
  { id: 2, initials: "U", username: "Usama" },
  { id: 3, initials: "H", username: "Hamza" },
  { id: 4, initials: "A", username: "Aiza" },
  { id: 5, initials: "M", username: "Maan" },
  { id: 6, initials: "A", username: "Aizaz" },
  { id: 7, initials: "S", username: "Sarah" },
  { id: 8, initials: "J", username: "John" },
  { id: 9, initials: "E", username: "Emily" },
  { id: 10, initials: "M", username: "Michael" },
];

// mock permission list
export const allPermissions = [
  { id: 1, name: "can_view_users" },
  { id: 2, name: "can_edit_users" },
  { id: 3, name: "can_delete_users" },
];

export const initialRoles = [
  {
    id: 1,
    name: "Superadmin",
    createdAt: "Fri, Mar 15, 2024 3:44 PM",
    updatedAt: "Mon, Feb 10, 2025 12:40 PM",
    permissions: [1, 2, 3],
  },
  {
    id: 2,
    name: "Designer",
    createdAt: "Tue, Jun 25, 2024 11:53 AM",
    updatedAt: "Tue, Jun 10, 2025 6:31 PM",
    permissions: [1],
  },
];

// Department data
export const initialDepartments = [
  {
    id: 1,
    name: "Engineering",
    description: "Software development and technical operations",
    manager: "Ali Khan",
    employeeCount: 15,
    createdAt: "Fri, Mar 15, 2024 3:44 PM",
    updatedAt: "Mon, Feb 10, 2025 12:40 PM",
    status: "Active",
  },
  {
    id: 2,
    name: "Design",
    description: "UI/UX design and creative services",
    manager: "Usama Akram",
    employeeCount: 8,
    createdAt: "Tue, Jun 25, 2024 11:53 AM",
    updatedAt: "Tue, Jun 10, 2025 6:31 PM",
    status: "Active",
  },
  {
    id: 3,
    name: "Marketing",
    description: "Digital marketing and brand management",
    manager: "Hamza Ali",
    employeeCount: 12,
    createdAt: "Wed, Jul 10, 2024 9:30 AM",
    updatedAt: "Thu, Jan 15, 2025 2:20 PM",
    status: "Active",
  },
];

// -------- Users table
export const initialUsers = [
  {
    id: 1,
    username: "aizaz_khan",
    email: "aizaz@example.com",
    role: "Superadmin",
    status: "Active",
  },
  {
    id: 2,
    username: "usama_akram",
    email: "usama@example.com",
    role: "User",
    status: "Inactive",
  },
];
// Table configuration
export const tableHeaders = [
  "Actions",
  "First Name",
  "Last Name",
  "Email",
  "Phone Number",
  "Role",
];

// Modal form fields
export const formFields = [
  { key: "firstName", label: "First Name", type: "text" },
  { key: "lastName", label: "Last Name", type: "text" },
  { key: "email", label: "Email", type: "email" },
  { key: "password", label: "Password", type: "password" },
  {
    key: "role",
    label: "Role",
    type: "select",
    options: ["Superadmin", "Admin", "Manager", "User"],
  },
  { key: "phoneNumber", label: "Phone Number", type: "tel" },
];

// Sample initial users
export const initialUsers2 = [
  {
    id: 1,
    firstName: "Ali",
    lastName: "Khan",
    email: "ali@example.com",
    phoneNumber: "555-1234",
    projects: ["OmniCRM", "Replyway"],
    role: "Superadmin",
    status: "Active",
    createdAt: "2024-03-15 15:44",
    createdBy: "system",
    password: "",
    projectPriority: "Primary",
  },
  {
    id: 2,
    firstName: "Usama",
    lastName: "Akram",
    email: "usama@example.com",
    phoneNumber: "555-5678",
    projects: ["Logical CRM"],
    role: "User",
    status: "Inactive",
    createdAt: "2024-06-25 11:53",
    createdBy: "Ali Khan",
    password: "",
    projectPriority: "Secondary",
  },
];

// -------- Projects table
export const initialProjects = [
  {
    id: 1,
    name: "OmniCRM",
    description: "Customer relationship management tool",
    status: "Active",
    teamLead: "Ali Khan",
    team: ["Usama Bhatti", "Hamza Ali", "Aiza Khan"],
  },
  {
    id: 2,
    name: "Marketing Portal",
    description: "Marketing automation and analytics",
    status: "Pending",
    teamLead: "Maan Singh",
    team: ["Aizaz Khan", "Sarah Wilson"],
  },
];

// Team members data for autocomplete
export const teamMembersData = [
  "Ali Khan",
  "Usama Bhatti",
  "Hamza Ali",
  "Aiza Khan",
  "Maan Singh",
  "Aizaz Khan",
  "Sarah Wilson",
  "John Doe",
  "Emily Johnson",
  "Michael Brown",
];

// Table configuration
export const ProjectTableHeaders = [
  "SR#",
  "Name",
  "Description",
  "Team",
  "Status",
  "Actions",
];

// Form fields configuration
export const projectFormFields = [
  { key: "name", label: "Name", type: "text" },
  { key: "description", label: "Description", type: "textarea" },
  {
    key: "status",
    label: "Status",
    type: "select",
    options: ["Active", "Pending", "Completed"],
  },
];

// Mock notifications for Activity page
export const notifications = [
  {
    id: 1,
    userId: 2, // Usama Bhatti
    type: "mention",
    message: "mentioned you in a comment",
    time: "2 min ago",
    read: false,
  },
  {
    id: 2,
    userId: 1, // Ali
    type: "like",
    message: "liked your message",
    time: "10 min ago",
    read: true,
  },
  {
    id: 3,
    userId: 3, // Hamza
    type: "comment",
    message: "commented on your post",
    time: "1 hour ago",
    read: false,
  },
  {
    id: 4,
    userId: 4, // Aiza
    type: "join",
    message: "joined the team",
    time: "Yesterday",
    read: true,
  },
  {
    id: 5,
    userId: 5, // Maan
    type: "meeting",
    message: "invited you to a meeting",
    time: "2 days ago",
    read: false,
  },
];

// Add recent calls data
export const callsData = [
  {
    id: 1,
    name: "Gulana (Sufyan)",
    avatar: "https://randomuser.me/api/portraits/women/1.jpg",
    time: "12:00 AM",
    type: "missed",
  },
  {
    id: 2,
    name: "Gulana (Sufyan)",
    avatar: "https://randomuser.me/api/portraits/women/1.jpg",
    time: "Yesterday",
    type: "incoming",
  },
  {
    id: 3,
    name: "Malak Nasir",
    avatar: "https://randomuser.me/api/portraits/men/2.jpg",
    time: "Yesterday",
    type: "incoming",
  },
  {
    id: 4,
    name: "Khog Da",
    avatar: "https://randomuser.me/api/portraits/men/3.jpg",
    time: "Yesterday",
    type: "outgoing",
  },
];

// -------- Static dummy data for Projects table (5 rows)
export const staticProjectsData = [
  {
    _id: "proj_001",
    projectName: "OmniCRM System",
    description:
      "Customer relationship management platform with advanced analytics and reporting features",
    projectManager: "tm_001",
    clientName: "TechCorp Solutions",
    totalCost: 125000,
    billingType: "Fixed",
    department: "dept_001",
    startDate: "2024-01-15",
    endDate: "2024-06-30",
  },
  {
    _id: "proj_002",
    projectName: "Marketing Portal",
    description:
      "Digital marketing automation tool with campaign management and analytics dashboard",
    projectManager: "tm_002",
    clientName: "Global Marketing Inc",
    totalCost: 95000,
    billingType: "Hourly",
    department: "dept_002",
    startDate: "2024-02-01",
    endDate: "2024-08-15",
  },
  {
    _id: "proj_003",
    projectName: "E-Commerce Platform",
    description:
      "Full-stack e-commerce solution with payment gateway integration and inventory management",
    projectManager: "tm_003",
    clientName: "RetailMax Group",
    totalCost: 180000,
    billingType: "Fixed",
    department: "dept_001",
    startDate: "2024-03-10",
    endDate: "2024-09-30",
  },
  {
    _id: "proj_004",
    projectName: "Mobile Banking App",
    description:
      "Secure mobile banking application with biometric authentication and transaction history",
    projectManager: "tm_001",
    clientName: "SecureBank Ltd",
    totalCost: 210000,
    billingType: "Monthly",
    department: "dept_003",
    startDate: "2024-04-01",
    endDate: "2024-12-31",
  },
  {
    _id: "proj_005",
    projectName: "HR Management System",
    description:
      "Comprehensive HR platform with employee management, payroll, and attendance tracking",
    projectManager: "tm_004",
    clientName: "Enterprise Solutions",
    totalCost: 145000,
    billingType: "Fixed",
    department: "dept_002",
    startDate: "2024-05-15",
    endDate: "2024-11-30",
  },
];

// -------- Static dummy data for Roles table (5 rows)
export const staticRolesData = [
  {
    _id: "role_001",
    name: "Superadmin",
    description:
      "Full system access with all permissions including user management and system configuration",
    roleId: "ROL001",
  },
  {
    _id: "role_002",
    name: "Project Manager",
    description:
      "Manages projects, assigns tasks, tracks progress, and coordinates team members",
    roleId: "ROL002",
  },
  {
    _id: "role_003",
    name: "Developer",
    description:
      "Develops applications, writes code, performs code reviews, and maintains technical documentation",
    roleId: "ROL003",
  },
  {
    _id: "role_004",
    name: "Designer",
    description:
      "Creates UI/UX designs, develops design systems, and ensures design consistency across projects",
    roleId: "ROL004",
  },
  {
    _id: "role_005",
    name: "QA Engineer",
    description:
      "Tests applications, identifies bugs, writes test cases, and ensures product quality",
    roleId: "ROL005",
  },
];

// -------- Static dummy data for Departments table (5 rows)
export const staticDepartmentsData = [
  {
    _id: "dept_001",
    departmentName: "Engineering",
    description: "Software development and technical operations team",
    managerId: "user_001",
    status: "active",
  },
  {
    _id: "dept_002",
    departmentName: "Design",
    description: "UI/UX design and creative services team",
    managerId: "user_002",
    status: "active",
  },
  {
    _id: "dept_003",
    departmentName: "Marketing",
    description: "Digital marketing and brand management team",
    managerId: "user_003",
    status: "active",
  },
  {
    _id: "dept_004",
    departmentName: "Sales",
    description: "Client acquisition and business development team",
    managerId: "user_004",
    status: "active",
  },
  {
    _id: "dept_005",
    departmentName: "Support",
    description: "Customer support and technical assistance team",
    managerId: "user_005",
    status: "inactive",
  },
];

// -------- Static dummy data for Team Members table (5 rows)
export const staticTeamMembersData = [
  {
    _id: "tm_001",
    userId: "user_001",
    projectId: "proj_001",
    roleId: "role_002",
    ratePerHour: 75.0,
    status: "active",
  },
  {
    _id: "tm_002",
    userId: "user_002",
    projectId: "proj_002",
    roleId: "role_004",
    ratePerHour: 65.0,
    status: "active",
  },
  {
    _id: "tm_003",
    userId: "user_003",
    projectId: "proj_003",
    roleId: "role_003",
    ratePerHour: 70.0,
    status: "active",
  },
  {
    _id: "tm_004",
    userId: "user_004",
    projectId: "proj_004",
    roleId: "role_002",
    ratePerHour: 80.0,
    status: "active",
  },
  {
    _id: "tm_005",
    userId: "user_005",
    projectId: "proj_005",
    roleId: "role_005",
    ratePerHour: 60.0,
    status: "inactive",
  },
];

// -------- Reference data for lookups in tables (for dropdowns and display)
export const staticReferenceData = {
  teamMembers: [
    {
      _id: "tm_001",
      firstName: "Ali",
      lastName: "Khan",
      email: "ali@example.com",
    },
    {
      _id: "tm_002",
      firstName: "Usama",
      lastName: "Akram",
      email: "usama@example.com",
    },
    {
      _id: "tm_003",
      firstName: "Hamza",
      lastName: "Ali",
      email: "hamza@example.com",
    },
    {
      _id: "tm_004",
      firstName: "Maan",
      lastName: "Singh",
      email: "maan@example.com",
    },
    {
      _id: "tm_005",
      firstName: "Aiza",
      lastName: "Khan",
      email: "aiza@example.com",
    },
  ],
  departments: [
    { _id: "dept_001", name: "Engineering" },
    { _id: "dept_002", name: "Design" },
    { _id: "dept_003", name: "Marketing" },
    { _id: "dept_004", name: "Sales" },
    { _id: "dept_005", name: "Support" },
  ],
  users: [
    {
      _id: "user_001",
      firstName: "Ali",
      lastName: "Khan",
      email: "ali@example.com",
      name: "Ali Khan",
      username: "ali_khan",
    },
    {
      _id: "user_002",
      firstName: "Usama",
      lastName: "Akram",
      email: "usama@example.com",
      name: "Usama Akram",
      username: "usama_akram",
    },
    {
      _id: "user_003",
      firstName: "Hamza",
      lastName: "Ali",
      email: "hamza@example.com",
      name: "Hamza Ali",
      username: "hamza_ali",
    },
    {
      _id: "user_004",
      firstName: "Maan",
      lastName: "Singh",
      email: "maan@example.com",
      name: "Maan Singh",
      username: "maan_singh",
    },
    {
      _id: "user_005",
      firstName: "Aiza",
      lastName: "Khan",
      email: "aiza@example.com",
      name: "Aiza Khan",
      username: "aiza_khan",
    },
  ],
  projects: [
    { _id: "proj_001", projectName: "OmniCRM System" },
    { _id: "proj_002", projectName: "Marketing Portal" },
    { _id: "proj_003", projectName: "E-Commerce Platform" },
    { _id: "proj_004", projectName: "Mobile Banking App" },
    { _id: "proj_005", projectName: "HR Management System" },
  ],
  roles: [
    { _id: "role_001", name: "Superadmin" },
    { _id: "role_002", name: "Project Manager" },
    { _id: "role_003", name: "Developer" },
    { _id: "role_004", name: "Designer" },
    { _id: "role_005", name: "QA Engineer" },
  ],
};
