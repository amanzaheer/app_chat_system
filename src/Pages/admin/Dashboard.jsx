import React, { useState, useMemo, useEffect } from "react";
import { fields } from "../../assets/data";
import { useUserStatus } from "../../store/hooks/useUserStatus";
import { useSocket } from "../../store/hooks/useSocket";
import globalSocketManager from "../../services/globalSocketManager";
import { userService } from "../../services/userService";
import { merchantService } from "../../services";
import socketService from "../../services/socketService";
import messageService from "../../services/messageService";
import { Skeleton } from "../../Components/ui/skeleton";
import { useAuth } from "../../store/useAuth";
import { extractAndStorePermissions } from "../../utils/permissionUtils";
import SuperAdminDashboardCards from "../../Components/admin/SuperAdminDashboardCards";

const Dashboard = () => {
  const token = localStorage.getItem("token");

  const [userData, setUserData] = useState({
    user: "Loading...",
    firstName: "Loading...",
    status: "Available",
    loginTime: "Loading...",
    duration: "Loading...",
    workingProject: "Loading...",
    currentTask: "Loading...",
  });

  const [loading, setLoading] = useState(true);

  const [statsLoading, setStatsLoading] = useState(false);
  const [onlineUserCount, setOnlineUserCount] = useState(0);
  const [offlineUserCount, setOfflineUserCount] = useState(0);
  const [totalMerchants, setTotalMerchants] = useState(0);
  const [totalUsers, setTotalUsers] = useState(0);

  const { isConnected, isAuthenticated, currentUser } = useSocket();
  const { userStatuses, currentUserStatus } = useUserStatus();
  const { user: authUser } = useAuth();

  const formatDuration = (startTime, endTime) => {
    if (!startTime || !endTime) return "0h 0m";

    const start = new Date(startTime);
    const end = new Date(endTime);
    const diffMs = end - start;

    const hours = Math.floor(diffMs / (1000 * 60 * 60));
    const minutes = Math.floor((diffMs % (1000 * 60 * 60)) / (1000 * 60));

    return `${hours}h ${minutes}m`;
  };

  const formatLoginTime = (lastLogin) => {
    if (!lastLogin) return "N/A";

    const date = new Date(lastLogin);
    return date.toLocaleTimeString("en-US", {
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
    });
  };

  const activeUserId = useMemo(() => {
    try {
      const fromAuth = authUser?._id || authUser?.id;
      if (fromAuth) return fromAuth;
      const storedUser = localStorage.getItem("user");
      if (storedUser) {
        const parsed = JSON.parse(storedUser);
        if (parsed?._id || parsed?.id) return parsed._id || parsed.id;
      }
      return currentUser?._id || currentUser?.id || null;
    } catch {
      return currentUser?._id || currentUser?.id || null;
    }
  }, [authUser?._id, authUser?.id, currentUser?._id, currentUser?.id]);

  const userRole = useMemo(() => {
    try {
      const directRole = authUser?.role;
      if (typeof directRole === 'string') return directRole;
      
      const roleName = authUser?.role?.name;
      if (roleName) return roleName;
      
      const storedUser = localStorage.getItem("user");
      if (storedUser) {
        const parsed = JSON.parse(storedUser);
        return parsed?.role || parsed?.role?.name || null;
      }
      return null;
    } catch {
      return null;
    }
  }, [authUser?.role]);

  const loadChatHeadListing = async () => {
    try {
      const response = await messageService.getChatHeadListing();

      if (response.success && response.data) {
        const { unreadChatHeadCount } = response.data;

        if (typeof unreadChatHeadCount === "number") {
          localStorage.setItem(
            "unreadChatHeadCount",
            String(unreadChatHeadCount)
          );
          window.dispatchEvent(
            new CustomEvent("unread-chat-head-count-updated", {
              detail: { count: unreadChatHeadCount },
            })
          );
        }
      }
    } catch (error) {
    }
  };

  const fetchUserData = async (userIdParam) => {
    try {
      setLoading(true);

      let userId = userIdParam || activeUserId;

      if (!userId) {
        setUserData({
          user: "User",
          firstName: "User",
          status: "Available",
          loginTime: "N/A",
          duration: "0h 0m",
          workingProject: "No Project",
          currentTask: "No Task",
        });
        setLoading(false);
        return;
      }

      const response = await userService.getUserDashboardData(userId);

      if (response.success && response.data) {
        const { user, userInfo, projects, taskAssignments } = response.data;

        extractAndStorePermissions(response);
        const capitalizeFirstLetter = (str) => {
          if (!str) return str;
          return str.charAt(0).toUpperCase() + str.slice(1).toLowerCase();
        };

        const fullName = userInfo
          ? `${capitalizeFirstLetter(
              userInfo.firstName
            )} ${capitalizeFirstLetter(userInfo.lastName)}`
          : "User";
        const firstName = userInfo?.firstName
          ? capitalizeFirstLetter(userInfo.firstName)
          : "User";
        const loginTime = formatLoginTime(user?.lastLogin);
        const duration = formatDuration(
          user?.lastLogin,
          new Date().toISOString()
        );
        const projectName =
          projects && projects.length > 0 ? projects[0].name : "No Project";
        const taskName =
          taskAssignments && taskAssignments.length > 0
            ? taskAssignments[0].taskName
            : "No Task";

        setUserData({
          user: fullName,
          firstName: firstName,
          status: user?.status || "Available",
          loginTime: loginTime,
          duration: duration,
          workingProject: projectName,
          currentTask: taskName,
        });

        loadChatHeadListing();

      } else {
        setUserData({
          user: "User",
          firstName: "User",
          status: "Available",
          loginTime: "N/A",
          duration: "0h 0m",
          workingProject: "No Project",
          currentTask: "No Task",
        });
      }
    } catch (error) {
      setUserData({
        user: "User",
        firstName: "User",
        status: "Available",
        loginTime: "N/A",
        duration: "0h 0m",
        workingProject: "No Project",
        currentTask: "No Task",
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const checkConnectionStatus = () => {
      const connectionStatus = globalSocketManager.getConnectionStatus();

      if (!connectionStatus.isConnected) {
        globalSocketManager.reconnect().catch((error) => {});
      }
    };

    checkConnectionStatus();
  }, []);

  useEffect(() => {
    if (!activeUserId) return;
    setUserData((prev) => ({
      ...prev,
      user: "Loading...",
      firstName: "Loading...",
    }));
    fetchUserData(activeUserId);
  }, [activeUserId]);

  useEffect(() => {
    if (userRole !== "super_admin") return;
    if (!activeUserId) return;

    if (isConnected && isAuthenticated) {
      fetchSuperAdminStats(activeUserId);
    }
  }, [userRole, activeUserId, isConnected, isAuthenticated]);

  const displayFields = useMemo(
    () => fields.filter((f) => f.key !== "date" && f.key !== "status"),
    []
  );

  const formattedDate = useMemo(
    () =>
      new Date().toLocaleDateString("en-GB", {
        weekday: "long",
        month: "short",
        day: "numeric",
        year: "numeric",
      }),
    []
  );

  const fetchSuperAdminStats = async (userId) => {
    if (!userId) return;

    setStatsLoading(true);

    try {
      try {
        const usersPayload = await socketService.getUsersWithStatus({
          userId,
        });

        setOnlineUserCount(usersPayload.onlineCount || 0);
        setOfflineUserCount(usersPayload.offlineCount || 0);
      } catch (error) {
        console.error("Failed to fetch users_with_status for dashboard:", error);
        setOnlineUserCount(0);
        setOfflineUserCount(0);
      }

      try {
        const response = await merchantService.getMerchantUserCount(userId);

        if (response && response.success && response.data) {
          const { totalMerchants: merchantsCount, totalUsers: usersCount } =
            response.data;

          setTotalMerchants(
            typeof merchantsCount === "number" ? merchantsCount : 0
          );
          setTotalUsers(typeof usersCount === "number" ? usersCount : 0);
        } else {
          setTotalMerchants(0);
          setTotalUsers(0);
        }
      } catch (error) {
        console.error(
          "Failed to fetch merchant/user counts for dashboard stats:",
          error
        );
        setTotalMerchants(0);
        setTotalUsers(0);
      }
    } finally {
      setStatsLoading(false);
    }
  };

  if (userRole === "super_admin") {
    return (
      <div className="min-h-screen p-6 sidebar-bg">
        <div className="mb-8">
          <h1 className="text-3xl font-bold sidebar-text mb-2">
            Dashboard Overview
          </h1>
          <p className="sidebar-secondary-text">
            Welcome back, {loading ? (
              <Skeleton className="h-4 w-24 inline-block" />
            ) : (
              userData.firstName || userData.user
            )}
          </p>
        </div>

        <SuperAdminDashboardCards
          isLoadingUser={loading}
          isLoadingStats={statsLoading}
          onlineUserCount={onlineUserCount}
          offlineUserCount={offlineUserCount}
          totalMerchants={totalMerchants}
          totalUsers={totalUsers}
        />
      </div>
    );
  }

  return (
    <div className="min-h-screen p-6 sidebar-bg">
      <div className="mb-8">
        <h1 className="text-3xl font-bold sidebar-text mb-2">
          Welcome,{" "}
          {loading ? (
            <Skeleton className="h-8 w-40 inline-block" />
          ) : (
            <span className="text-blue-500">{userData.firstName || userData.user}</span>
          )}
        </h1>
        <p className="sidebar-secondary-text">
          {formattedDate}
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
        {loading
          ? Array.from({ length: displayFields.length }).map((_, index) => (
              <div
                key={`skeleton-${index}`}
                className="sidebar-card rounded-2xl p-6 border sidebar-border"
              >
                <div className="flex items-start justify-between mb-4">
                  <Skeleton className="h-10 w-10 rounded-full" />
                </div>
                <Skeleton className="h-8 w-32 mb-2" />
                <Skeleton className="h-4 w-24" />
              </div>
            ))
          : displayFields.map(({ label, key, Icon }) => (
              <div
                key={key}
                className="sidebar-card rounded-2xl p-6 border sidebar-border hover:shadow-lg transition-all duration-200"
              >
                <div className="mb-4">
                  <div className="bg-blue-500/10 p-3 rounded-full inline-block">
                    {Icon && <Icon className="h-6 w-6 text-blue-500" />}
                  </div>
                </div>

                <h3 className="sidebar-secondary-text text-sm font-medium mb-2">
                  {label}
                </h3>

                <p className="sidebar-text text-2xl font-bold mb-1">
                  {userData[key] || "-"}
                </p>

              </div>
            ))}
      </div>
    </div>
  );
};

export default Dashboard;
