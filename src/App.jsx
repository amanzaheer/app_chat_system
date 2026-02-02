import React, { useEffect } from "react";
import { Route, Routes, useNavigate } from "react-router-dom";
import { ToastContainer } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";
import Layout from "./Pages/admin/Layout";
import Dashboard from "./Pages/admin/Dashboard";
import ChatWindow from "./Pages/admin/ChatWindow";
import Login from "./Pages/auth/Login";
import ForgotPassword from "./Pages/auth/ForgotPassword";
import OtpVerification from "./Pages/auth/OtpVerification";
import Signup from "./Pages/auth/Signup";
import RolesTable from "./Pages/admin/RolesTable";
import DepartmentsTable from "./Pages/admin/DepartmentsTable";
import UsersPage from "./Pages/admin/UsersPage";
import Projects from "./Pages/admin/Projects";
import Setting from "./Pages/admin/Setting";
import Profile from "./Pages/admin/Profile";
import Tasks from "./Pages/admin/Tasks";
import TaskAssignments from "./Pages/admin/TaskAssignments";
import UserTasks from "./Pages/admin/UserTasks";
import Meeting from "./Pages/admin/Meeting";
import AuthLayout from "./Components/admin/AuthLayout";
import Activity from "./Pages/admin/Activity";
import Calls from "./Pages/admin/Calls";
import TeamMembers from "./Pages/admin/TeamMembers";
import Permissions from "./Pages/admin/Permissions";
import Merchants from "./Pages/admin/Merchants";
import Integrations from "./Pages/admin/Integrations";
import ProtectedRoute from "./Components/auth/ProtectedRoute";
import { ChatProvider } from "./contexts/ChatContext";
import { CallProvider } from "./contexts/CallContext";
import SocketInitializer from "./Components/SocketInitializer";
import GlobalMinimizedCall from "./Components/GlobalMinimizedCall";
import { ThemeProvider } from "./Components/ui/theme-provider";
import { VerificationDialogProvider } from "./contexts/VerificationDialogContext";
import VerificationDialogWrapper from "./Components/VerificationDialogWrapper";
import TokenAuthHandler from "./Components/auth/TokenAuthHandler";
import globalSocketManager from "./services/globalSocketManager";
import { useAppDispatch } from "./store/hooks";
import { setAuthFromToken } from "./store/slices/authSlice";
import { authService } from "./services";
import { userService } from "./services/userService";
import { extractAndStorePermissions } from "./utils/permissionUtils";
import Announcements from "./Pages/admin/Announcements";

const AppContent = () => {
  const navigate = useNavigate();
  const dispatch = useAppDispatch();

  // One-time cleanup: remove clearly invalid stored user to avoid socket init issues
  useEffect(() => {
    try {
      const raw = localStorage.getItem("user");
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (!parsed || (!parsed._id && !parsed.id)) {
        localStorage.removeItem("user");
      }
    } catch {
      localStorage.removeItem("user");
    }
  }, []);

  // Listen for messages from parent window (Logical CRM) when in iframe
  useEffect(() => {
    // Only listen if application is running in an iframe
    if (window.self === window.top) {
      return; // Not in iframe, no need to listen
    }

    const handleParentMessage = async (event) => {
      try {
        const messageType = event.data?.type;
        const action = event.data?.action;
        const payloadAction = event.data?.payload?.action;
        const token = event.data?.token || event.data?.payload?.token;

        // Handle logout messages
        const isLogoutMessage =
          messageType === "LOGOUT" ||
          (messageType === "PARENT_TO_CHILD" && action === "logout") ||
          (messageType === "PARENT_TO_CHILD" && payloadAction === "logout");

        if (isLogoutMessage) {
          // Cleanup socket connection if available
          try {
            if (
              globalSocketManager &&
              typeof globalSocketManager.cleanup === "function"
            ) {
              globalSocketManager.cleanup();
            }
          } catch (socketError) {
            // Error during socket cleanup
          }

          // Clear both localStorage and sessionStorage ONLY on explicit logout
          localStorage.clear();
          sessionStorage.clear();

          // Redirect to login page
          navigate("/login", { replace: true });
          return;
        }

        // Handle token/authentication messages from parent window
        const isTokenMessage =
          token &&
          (messageType === "PARENT_TO_CHILD" ||
            messageType === "TOKEN" ||
            messageType === "AUTH_TOKEN");

        if (isTokenMessage) {
          // Authenticate with token
          try {
            // Step 1: Authenticate with token (decode JWT to get userId)
            const result = authService.authenticateWithToken(token);
            if (!result.success) {
              console.warn("Invalid token received from parent window");
              return;
            }

            // Step 2: Get userId from decoded token
            const userId = result.user?._id || result.user?.id;
            if (!userId) {
              console.warn("User ID not found in token");
              return;
            }

            // Step 3: Fetch complete user dashboard data (same API as Dashboard.jsx)
            const dashboardResponse = await userService.getUserDashboardData(
              userId
            );

            // Step 4: If API response is successful (200), clear storage and set new data
            if (dashboardResponse.success && dashboardResponse.data) {
              const { user: userData, userInfo } = dashboardResponse.data;

              // Preserve theme settings before clearing
              const preservedTheme = localStorage.getItem("theme");
              const preservedThemeStorage =
                localStorage.getItem("theme-storage");
              const preservedViteUiTheme =
                localStorage.getItem("vite-ui-theme");

              // Clear localStorage and sessionStorage FIRST (as per reference code)
              localStorage.clear();
              sessionStorage.clear();

              // Restore theme settings
              if (preservedTheme !== null) {
                localStorage.setItem("theme", preservedTheme);
              }
              if (preservedThemeStorage !== null) {
                localStorage.setItem("theme-storage", preservedThemeStorage);
              }
              if (preservedViteUiTheme !== null) {
                localStorage.setItem("vite-ui-theme", preservedViteUiTheme);
              }

              // Extract role from roleId.type (as shown in API response)
              const roleId = userData?.roleId || userInfo?.roleId || {};
              const role =
                roleId?.type || roleId?.name || userData?.role || null;

              // Build complete user object with all data from API
              const completeUser = {
                _id: userData?._id || userData?.id || userId,
                id: userData?._id || userData?.id || userId,
                email: userData?.email || userInfo?.email || null,
                firstName: userInfo?.firstName || userData?.firstName || "",
                lastName: userInfo?.lastName || userData?.lastName || "",
                role: role,
                roleId: roleId,
                userInfo: userInfo || userData?.userInfo || {},
                // Include any other fields from userData that might be needed
                ...(userData || {}),
              };

              // Extract and store permissions (same as Dashboard.jsx)
              extractAndStorePermissions(dashboardResponse);

              // Explicitly set data in localStorage (as per reference code pattern)
              localStorage.setItem("user", JSON.stringify(completeUser));
              localStorage.setItem("token", token);
              // menu_permissions is already set by extractAndStorePermissions

              // Also update Redux state
              dispatch(setAuthFromToken({ user: completeUser, token }));

              // Initialize any global sockets after auth
              try {
                await globalSocketManager.initializeSocketConnection();
              } catch (socketError) {
                console.warn(
                  "Failed to initialize socket connection:",
                  socketError
                );
              }

              // Navigate to dashboard if not already there
              if (window.location.pathname === "/login") {
                navigate("/", { replace: true });
              }
            } else {
              // If API response is not successful, clear storage and redirect to login
              localStorage.clear();
              sessionStorage.clear();
              console.warn(
                "Failed to fetch user dashboard data from API:",
                dashboardResponse
              );
              navigate("/login", { replace: true });
            }
          } catch (error) {
            // On error, clear storage and redirect to login
            localStorage.clear();
            sessionStorage.clear();
            console.error("Token authentication error:", error);
            navigate("/login", { replace: true });
          }
          return;
        }

        // If message doesn't match any known type, ignore it
      } catch (error) {
        // Silently fail if message handling fails
        console.warn("Failed to handle parent message:", error);
      }
    };

    window.addEventListener("message", handleParentMessage);

    return () => {
      window.removeEventListener("message", handleParentMessage);
    };
  }, [navigate, dispatch]);

  return (
    <>
      <ToastContainer
        position="top-right"
        autoClose={5000}
        hideProgressBar={false}
        newestOnTop={false}
        closeOnClick
        rtl={false}
        pauseOnFocusLoss
        draggable
        pauseOnHover
        theme="light"
        toastStyle={{
          backgroundColor: "hsl(var(--card))",
          color: "hsl(var(--card-foreground))",
          border: "1px solid hsl(var(--border))",
          borderRadius: "8px",
          boxShadow: "0 4px 6px -1px rgba(0, 0, 0, 0.1)",
        }}
        progressStyle={{
          background: "linear-gradient(to right, #6366f1, #8b5cf6)",
        }}
      />

      <VerificationDialogWrapper />
      <TokenAuthHandler />

      <Routes>
        {/* Protected Dashboard Routes */}
        <Route
          path="/"
          element={
            <ProtectedRoute checkPermission={false}>
              <SocketInitializer>
                <ChatProvider>
                  <CallProvider>
                    <GlobalMinimizedCall />
                    <Layout />
                  </CallProvider>
                </ChatProvider>
              </SocketInitializer>
            </ProtectedRoute>
          }
        >
          <Route index element={<Dashboard />} />
          <Route path="chatwindow" element={<ChatWindow />} />
          <Route path="chatwindow/:username" element={<ChatWindow />} />
          <Route path="roles" element={<RolesTable />} />
          <Route path="departments" element={<DepartmentsTable />} />
          <Route path="users" element={<UsersPage />} />
          <Route path="team-members" element={<TeamMembers />} />
          <Route path="permissions" element={<Permissions />} />
          <Route path="merchants" element={<Merchants />} />
          <Route path="projects" element={<Projects />} />
          <Route path="integrations" element={<Integrations />} />
          <Route path="profile" element={<Profile />} />
          <Route path="setting" element={<Setting />} />
          <Route path="activity" element={<Activity />} />
          <Route path="announcements" element={<Announcements />} />
          <Route path="tasks" element={<Tasks />} />
          <Route path="task-assignments" element={<TaskAssignments />} />
          <Route path="user-tasks" element={<UserTasks />} />
          <Route path="meeting" element={<Meeting />} />
          <Route path="calls" element={<Calls />} />
        </Route>

        {/* Public Auth Pages */}
        <Route
          path="/login"
          element={
            <AuthLayout>
              <Login />
            </AuthLayout>
          }
        />
        <Route
          path="/signup"
          element={
            <AuthLayout>
              <Signup />
            </AuthLayout>
          }
        />
        <Route
          path="/forgot-password"
          element={
            <AuthLayout>
              <ForgotPassword />
            </AuthLayout>
          }
        />
        <Route
          path="/otp-verification"
          element={
            <AuthLayout>
              <OtpVerification />
            </AuthLayout>
          }
        />

        {/* Catch all route - redirect to login */}
        <Route path="*" element={<Login />} />
      </Routes>
    </>
  );
};

const App = () => {
  return (
    <ThemeProvider defaultTheme="light" storageKey="vite-ui-theme">
      <VerificationDialogProvider>
        <AppContent />
      </VerificationDialogProvider>
    </ThemeProvider>
  );
};

export default App;
