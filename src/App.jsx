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
import TaskReport from "./Pages/admin/TaskReport";
import TaskAssignments from "./Pages/admin/TaskAssignments";
import UserTasks from "./Pages/admin/UserTasks";
import TaskStatus from "./Pages/admin/TaskStatus";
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
  useEffect(() => {
    if (window.self === window.top) {
      return; 
    }
    const handleParentMessage = async (event) => {
      try {
        const messageType = event.data?.type;
        const action = event.data?.action;
        const payloadAction = event.data?.payload?.action;
        const token = event.data?.token || event.data?.payload?.token;
        const isLogoutMessage =
          messageType === "LOGOUT" ||
          (messageType === "PARENT_TO_CHILD" && action === "logout") ||
          (messageType === "PARENT_TO_CHILD" && payloadAction === "logout");

        if (isLogoutMessage) {
          try {
            if (
              globalSocketManager &&
              typeof globalSocketManager.cleanup === "function"
            ) {
              globalSocketManager.cleanup();
            }
          } catch (socketError) {
          
          }
          localStorage.clear();
          sessionStorage.clear();
          navigate("/login", { replace: true });
          return;
        }
        const isTokenMessage =
          token &&
          (messageType === "PARENT_TO_CHILD" ||
            messageType === "TOKEN" ||
            messageType === "AUTH_TOKEN");

        if (isTokenMessage) {
          try {
            const result = authService.authenticateWithToken(token);
            if (!result.success) {
              console.warn("Invalid token received from parent window");
              return;
            }
            const userId = result.user?._id || result.user?.id;
            if (!userId) {
              console.warn("User ID not found in token");
              return;
            }
            const dashboardResponse = await userService.getUserDashboardData(
              userId
            );
            if (dashboardResponse.success && dashboardResponse.data) {
              const { user: userData, userInfo } = dashboardResponse.data;
              const preservedTheme = localStorage.getItem("theme");
              const preservedThemeStorage =
                localStorage.getItem("theme-storage");
              const preservedViteUiTheme =
                localStorage.getItem("vite-ui-theme");
              localStorage.clear();
              sessionStorage.clear();
              if (preservedTheme !== null) {
                localStorage.setItem("theme", preservedTheme);
              }
              if (preservedThemeStorage !== null) {
                localStorage.setItem("theme-storage", preservedThemeStorage);
              }
              if (preservedViteUiTheme !== null) {
                localStorage.setItem("vite-ui-theme", preservedViteUiTheme);
              }
              const roleId = userData?.roleId || userInfo?.roleId || {};
              const role =
                roleId?.type || roleId?.name || userData?.role || null;
              const completeUser = {
                _id: userData?._id || userData?.id || userId,
                id: userData?._id || userData?.id || userId,
                email: userData?.email || userInfo?.email || null,
                firstName: userInfo?.firstName || userData?.firstName || "",
                lastName: userInfo?.lastName || userData?.lastName || "",
                role: role,
                roleId: roleId,
                userInfo: userInfo || userData?.userInfo || {},
              
                ...(userData || {}),
              };
              extractAndStorePermissions(dashboardResponse);
              localStorage.setItem("user", JSON.stringify(completeUser));
              localStorage.setItem("token", token);
              dispatch(setAuthFromToken({ user: completeUser, token }));
              try {
                await globalSocketManager.initializeSocketConnection();
              } catch (socketError) {
                console.warn(
                  "Failed to initialize socket connection:",
                  socketError
                );
              }
              if (window.location.pathname === "/login") {
                navigate("/", { replace: true });
              }
            } else {
              
              localStorage.clear();
              sessionStorage.clear();
              console.warn(
                "Failed to fetch user dashboard data from API:",
                dashboardResponse
              );
              navigate("/login", { replace: true });
            }
          } catch (error) {
            localStorage.clear();
            sessionStorage.clear();
            console.error("Token authentication error:", error);
            navigate("/login", { replace: true });
          }
          return;
        }

    
      } catch (error) {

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
          <Route path="task-report" element={<TaskReport />} />
          <Route path="task-status" element={<TaskStatus />} />
          <Route path="task-assignments" element={<TaskAssignments />} />
          <Route path="user-tasks" element={<UserTasks />} />
          <Route path="meeting" element={<Meeting />} />
          <Route path="calls" element={<Calls />} />
        </Route>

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
