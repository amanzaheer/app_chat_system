import React, { useEffect, useMemo, useRef, useState } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import { mainNav } from "../../assets/data";
import {
  Database,
  ClipboardList,
  Home,
  MessageSquare,
  Phone,
  Video,
  Bell,
  ChevronDown,
  ChevronRight,
  Archive,
  Moon,
  Sun,
  Menu,
  UserPlus,
  Check,
} from "lucide-react";
import { useTheme } from "../ui/theme-provider";
import UserProfile from "./UserProfile";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "../ui/sidebar";
import authService from "../../services/authService";
import usePermissions from "../../lib/userPermission";
import { menuConfig } from "../../config/menuConfig";
import { rolesService } from "../../services";
import { Skeleton } from "../ui/skeleton";
import { toast } from "react-toastify";
import socketService from "../../services/socketService";

const AppSidebar = () => {
  const { theme, setTheme } = useTheme();
  const location = useLocation();
  const navigate = useNavigate();
  const { open, setOpen } = useSidebar();
  const { hasPermission, permissions: userPermissions } = usePermissions();

  // Loading state for permissions - tracks when permissions are being fetched
  const [isPermissionsLoading, setIsPermissionsLoading] = useState(() => {
    // Check if permissions are already available
    const storedPermissions = localStorage.getItem("menu_permissions");
    const userStr = localStorage.getItem("user");

    // If we have stored permissions, we're not loading
    if (storedPermissions) {
      try {
        const parsed = JSON.parse(storedPermissions);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return false;
        }
      } catch {
        // If parsing fails, we need to load
      }
    }

    // If we have user data with permissions, we're not loading
    if (userStr) {
      try {
        const user = JSON.parse(userStr);
        const permissions = user?.roleId?.permissions || [];
        if (Array.isArray(permissions) && permissions.length > 0) {
          return false;
        }
      } catch {
        // If parsing fails, we need to load
      }
    }

    // Otherwise, we're loading
    return true;
  });

  // Fetch permissions from API on mount and periodically
  // Also try to get permissions from user data if available immediately
  useEffect(() => {
    // First, try to get permissions from stored user data (immediate)
    const tryGetPermissionsFromUser = () => {
      try {
        const userStr = localStorage.getItem("user");
        if (userStr) {
          const user = JSON.parse(userStr);
          const permissions = user?.roleId?.permissions || [];
          if (Array.isArray(permissions) && permissions.length > 0) {
            localStorage.setItem(
              "menu_permissions",
              JSON.stringify(permissions)
            );
            setIsPermissionsLoading(false);
            return true;
          }
        }
      } catch (error) {
        console.error("Error getting permissions from user:", error);
      }
      return false;
    };

    // Try to get from user data first (immediate)
    if (!tryGetPermissionsFromUser()) {
      // If not available, fetch from API
      setIsPermissionsLoading(true);
      const fetchPermissions = async () => {
        try {
          const response = await rolesService.getCurrentUserPermissions();
          const permissions =
            response?.rolePermissions ||
            response?.data?.rolePermissions ||
            response?.data ||
            [];
          if (Array.isArray(permissions) && permissions.length > 0) {
            localStorage.setItem(
              "menu_permissions",
              JSON.stringify(permissions)
            );
          } else {
            // If no permissions returned, clear stored permissions
            localStorage.setItem("menu_permissions", JSON.stringify([]));
          }
        } catch (error) {
          console.error("Failed to fetch permissions:", error);
          // Don't show toast on initial load to avoid spam
          // Only clear if we can't fetch and don't have stored permissions
          if (!localStorage.getItem("menu_permissions")) {
            localStorage.setItem("menu_permissions", JSON.stringify([]));
          }
        } finally {
          setIsPermissionsLoading(false);
        }
      };
      fetchPermissions();
    }

    // Refresh every 15 minutes
    const interval = setInterval(async () => {
      try {
        const response = await rolesService.getCurrentUserPermissions();
        const permissions =
          response?.rolePermissions ||
          response?.data?.rolePermissions ||
          response?.data ||
          [];
        if (Array.isArray(permissions) && permissions.length > 0) {
          localStorage.setItem("menu_permissions", JSON.stringify(permissions));
        }
      } catch (error) {
        console.error("Failed to refresh permissions:", error);
      }
    }, 15 * 60 * 1000);

    return () => clearInterval(interval);
  }, []);

  // Fetch unread notification count on mount and when socket connects/authenticates
  useEffect(() => {
    const fetchNotificationCount = async () => {
      try {
        const userStr = localStorage.getItem("user");
        if (userStr) {
          const user = JSON.parse(userStr);
          const userId = user?._id || user?.id;

          if (
            userId &&
            socketService.isConnected &&
            socketService.isAuthenticated
          ) {
            await socketService.getUnreadNotificationCount({ userId });
          }
        }
      } catch (error) {
        console.error("Failed to fetch notification count:", error);
      }
    };

    // Fetch immediately if socket is connected and authenticated
    if (socketService.isConnected && socketService.isAuthenticated) {
      fetchNotificationCount();
    }

    // Listen for socket authentication (after login)
    const handleSocketAuthenticated = () => {
      fetchNotificationCount();
    };

    // Listen for socket connection (fallback)
    const handleSocketConnect = () => {
      // Wait a bit for authentication to complete
      setTimeout(() => {
        if (socketService.isAuthenticated) {
          fetchNotificationCount();
        }
      }, 1000);
    };

    // Listen for custom socket-authenticated event
    window.addEventListener("socket-authenticated", handleSocketAuthenticated);

    // Also listen for socket connect event as fallback
    if (socketService.socket) {
      socketService.socket.on("connect", handleSocketConnect);
    }

    return () => {
      window.removeEventListener(
        "socket-authenticated",
        handleSocketAuthenticated
      );
      if (socketService.socket) {
        socketService.socket.off("connect", handleSocketConnect);
      }
    };
  }, []);

  // Listen for permission updates from Dashboard API
  useEffect(() => {
    const handlePermissionUpdate = () => {
      // When permissions are updated (e.g., from Dashboard API), stop loading
      setIsPermissionsLoading(false);
    };

    window.addEventListener("permissions-updated", handlePermissionUpdate);

    return () => {
      window.removeEventListener("permissions-updated", handlePermissionUpdate);
    };
  }, []);

  // Filter menu items based on permissions
  // Use permissions array directly to prevent infinite re-renders
  const groupedNav = useMemo(() => {
    // Create a stable permission check function
    const checkPermission = (perm) => {
      if (!perm || typeof perm !== "string") return true;
      return userPermissions.includes(perm.toLowerCase());
    };

    const filtered = menuConfig
      .filter((item) => {
        // If no permission required, show item
        if (!item.permission) {
          // If item has children, show if any child has permission
          if (item.children || item.items) {
            const children = item.children || item.items || [];
            return children.some(
              (child) => !child.permission || checkPermission(child.permission)
            );
          }
          return true;
        }

        // If item has children, show if any child has permission
        if (item.children || item.items) {
          const children = item.children || item.items || [];
          return children.some(
            (child) => !child.permission || checkPermission(child.permission)
          );
        }

        // Direct permission check
        return checkPermission(item.permission);
      })
      .map((item) => {
        // Filter children based on permissions
        if (item.items) {
          const filteredItems = item.items.filter((child) => {
            if (!child.permission) return true;
            return checkPermission(child.permission);
          });
          // Only show parent if it has at least one child
          if (filteredItems.length === 0 && item.items.length > 0) {
            return null; // Hide parent if no children are visible
          }
          return {
            ...item,
            items: filteredItems,
          };
        }
        if (item.children) {
          const filteredChildren = item.children.filter((child) => {
            if (!child.permission) return true;
            return checkPermission(child.permission);
          });
          // Only show parent if it has at least one child
          if (filteredChildren.length === 0 && item.children.length > 0) {
            return null; // Hide parent if no children are visible
          }
          return {
            ...item,
            children: filteredChildren,
          };
        }
        return item;
      })
      .filter(Boolean); // Remove null items
    return filtered;
  }, [userPermissions]); // Only depend on permissions array, not the function

  const [openDropdowns, setOpenDropdowns] = useState({
    cruds: false,
  });

  const toggleDropdown = (id) => {
    // If sidebar is collapsed, expand it and open the dropdown
    if (!open) {
      setOpen(true);
      setOpenDropdowns((s) => ({ ...s, [id]: true }));
    } else {
      // If sidebar is already open, just toggle the dropdown normally
      setOpenDropdowns((s) => ({ ...s, [id]: !s[id] }));
    }
  };

  // Auto-open when transitioning from collapsed -> expanded, but only on initial mount
  const prevOpenRef = useRef(open);
  const hasInitialized = useRef(false);
  useEffect(() => {
    if (!hasInitialized.current && open) {
      setOpenDropdowns((s) => ({ cruds: true, ...s }));
      hasInitialized.current = true;
    }
    prevOpenRef.current = open;
  }, [open]);

  // Keep dropdown open when any item in it is active
  // Use useMemo to prevent unnecessary recalculations
  const activeDropdowns = useMemo(() => {
    const active = { cruds: false };

    // Keep Super Admin dropdown open if any of its items are active
    const superAdminItems =
      groupedNav.find((nav) => nav.id === "cruds")?.items || [];
    if (superAdminItems.some((item) => location.pathname === item.to)) {
      active.cruds = true;
    }

    return active;
  }, [location.pathname, groupedNav]);

  // Update dropdown state only when active state changes
  useEffect(() => {
    setOpenDropdowns((prev) => {
      // Only update if there's an actual change to prevent infinite loops
      if (prev.cruds !== activeDropdowns.cruds) {
        return { ...prev, ...activeDropdowns };
      }
      return prev;
    });
  }, [activeDropdowns.cruds]);

  const isDropdownActive = (items) =>
    items.some((item) =>
      item.to === "/chatwindow"
        ? location.pathname.startsWith("/chatwindow")
        : location.pathname === item.to
    );

  const openArchived = () => {
    try {
      window.dispatchEvent(
        new CustomEvent("set-sidebar-filter", {
          detail: { filter: "archived" },
        })
      );
    } catch {}
    if (!location.pathname.startsWith("/chatwindow")) navigate("/chatwindow");
  };

  const toggleTheme = () => {
    setTheme(theme === "light" ? "dark" : "light");
  };

  // Invitation link copy functionality
  const [linkCopied, setLinkCopied] = useState(false);
  const copyTimeoutRef = useRef(null);

  const handleInviteClick = async () => {
    // Show toast message instead of copying link
    toast.info("This functionality coming soon!", {
      position: "top-right",
      autoClose: 3000,
      hideProgressBar: false,
      closeOnClick: true,
      pauseOnHover: true,
      draggable: true,
    });
  };

  // Cleanup timeout on unmount
  useEffect(() => {
    return () => {
      if (copyTimeoutRef.current) {
        clearTimeout(copyTimeoutRef.current);
      }
    };
  }, []);

  const SingleLink = ({ nav }) => {
    const linkProps = nav.to === "/chatwindow" ? {} : { end: true };
    const isChat = nav.to === "/chatwindow";
    const isNotifications =
      nav.to === "/activity" || nav.to === "/notifications";

    // Get unread chat head count from localStorage and listen for updates
    const [unreadCount, setUnreadCount] = useState(() => {
      if (!isChat) return 0;
      try {
        const stored = localStorage.getItem("unreadChatHeadCount");
        return stored ? parseInt(stored, 10) || 0 : 0;
      } catch {
        return 0;
      }
    });

    // Get unread notification count and listen for updates
    const [notificationCount, setNotificationCount] = useState(() => {
      if (!isNotifications) return 0;
      try {
        const stored = localStorage.getItem("unreadNotificationCount");
        return stored ? parseInt(stored, 10) || 0 : 0;
      } catch {
        return 0;
      }
    });

    // Listen for unread count updates
    useEffect(() => {
      if (!isChat) return;

      const handleUnreadCountUpdate = (event) => {
        const count = event.detail?.count;
        if (typeof count === "number") {
          setUnreadCount(count);
        }
      };

      const handleChatListUpdated = () => {
        try {
          const stored = localStorage.getItem("unreadChatHeadCount");
          const count = stored ? parseInt(stored, 10) || 0 : 0;
          setUnreadCount(count);
        } catch {
          setUnreadCount(0);
        }
      };

      window.addEventListener(
        "unread-chat-head-count-updated",
        handleUnreadCountUpdate
      );
      window.addEventListener("chat-list-updated", handleChatListUpdated);

      return () => {
        window.removeEventListener(
          "unread-chat-head-count-updated",
          handleUnreadCountUpdate
        );
        window.removeEventListener("chat-list-updated", handleChatListUpdated);
      };
    }, [isChat]);

    // Listen for notification count updates
    useEffect(() => {
      if (!isNotifications) return;

      const handleNotificationCountUpdate = (event) => {
        const count = event.detail?.count;
        if (typeof count === "number") {
          setNotificationCount(count);
          // Store in localStorage for persistence
          localStorage.setItem("unreadNotificationCount", String(count));
        }
      };

      window.addEventListener(
        "unread-notification-count-updated",
        handleNotificationCountUpdate
      );

      return () => {
        window.removeEventListener(
          "unread-notification-count-updated",
          handleNotificationCountUpdate
        );
      };
    }, [isNotifications]);

    return (
      <SidebarMenuItem>
        <NavLink
          key={nav.to}
          to={nav.to}
          {...linkProps}
          end={nav.to !== "/chatwindow"}
          className={({ isActive }) =>
            `flex items-center h-10 rounded-md sidebar-text w-full px-2 transition-colors sidebar-hover ${
              isActive ? "sidebar-link-active" : ""
            }`
          }
        >
          <div className="relative">
            <nav.Icon className="h-5 w-5" />
            {/* Notification badge for Chat icon */}
            {isChat && unreadCount > 0 && (
              <span className="absolute -top-3 -right-2 bg-red-600 text-white text-xs font-semibold rounded-full w-[20px] h-[20px] flex items-center justify-center px-1.5 border-2 border-white dark:border-gray-900 shadow-sm">
                {unreadCount > 99 ? "99+" : unreadCount}
              </span>
            )}
            {/* Notification badge for Bell/Activity icon */}
            {isNotifications && notificationCount > 0 && (
              <span className="absolute -top-3 -right-2 bg-red-600 text-white text-xs font-semibold rounded-full w-[22px] h-[22px] flex items-center justify-center p-1.5 border-2 border-white dark:border-gray-900 shadow-sm">
                {notificationCount > 99 ? "99+" : notificationCount}
              </span>
            )}
          </div>
          {open && <span className="ml-3">{nav.label}</span>}
        </NavLink>
      </SidebarMenuItem>
    );
  };

  const Dropdown = ({ dropdown }) => {
    const isOpen = !!openDropdowns[dropdown.id];
    const items = dropdown.items || dropdown.children || [];
    const hasActive = isDropdownActive(items);

    // Don't render if no items
    if (!items || items.length === 0) {
      return null;
    }

    return (
      <SidebarMenuItem>
        <SidebarMenuButton
          active={hasActive}
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            toggleDropdown(dropdown.id);
          }}
          title={dropdown.label}
        >
          <dropdown.Icon className="h-5 w-5" />
          {open && <span className="ml-3 flex-1">{dropdown.label}</span>}
          {open &&
            (isOpen ? (
              <ChevronDown className="h-3 w-3 ml-auto" />
            ) : (
              <ChevronRight className="h-3 w-3 ml-auto" />
            ))}
        </SidebarMenuButton>
        <div
          className={`overflow-hidden transition-all duration-300 ${
            isOpen && open ? "max-h-96 opacity-100" : "max-h-0 opacity-0"
          }`}
        >
          {isOpen && open && (
            <div className="pl-2">
              {items.map((item) => {
                const linkProps =
                  item.to === "/chatwindow" ? {} : { end: true };
                return (
                  <SidebarMenuItem key={item.to}>
                    <NavLink
                      to={item.to}
                      {...linkProps}
                      end={item.to !== "/chatwindow"}
                      className={({ isActive }) =>
                        `flex items-center h-10 rounded-md sidebar-text w-full px-2 transition-colors sidebar-hover ${
                          isActive ? "sidebar-link-active" : ""
                        }`
                      }
                    >
                      {item.Icon && (
                        <item.Icon className="h-5 w-5 opacity-80" />
                      )}
                      {open && <span className="ml-3">{item.label}</span>}
                    </NavLink>
                  </SidebarMenuItem>
                );
              })}
            </div>
          )}
        </div>
      </SidebarMenuItem>
    );
  };

  return (
    <Sidebar collapsible="icon" className="sidebar-bg sidebar-border">
      <SidebarHeader>
        {/* 1) Sidebar expand/collapse trigger at the very top */}
        <SidebarMenuButton
          onClick={() => window.dispatchEvent(new Event("toggle-mini-sidebar"))}
          title="Toggle sidebar"
        >
          <Menu className="h-5 w-5" />
          {open && <span className="ml-3">Collapse</span>}
        </SidebarMenuButton>
        {/* 2) Theme toggle as second */}
        <SidebarMenuButton
          onClick={toggleTheme}
          title={
            theme === "light" ? "Switch to Dark Mode" : "Switch to Light Mode"
          }
        >
          {theme === "light" ? (
            <Moon className="h-5 w-5" />
          ) : (
            <Sun className="h-5 w-5" />
          )}
          {open && <span className="ml-3">Theme</span>}
        </SidebarMenuButton>
      </SidebarHeader>
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupContent>
            <SidebarMenu>
              {isPermissionsLoading ? (
                // Show skeleton loaders while permissions are loading
                // Match the structure of actual menu items for consistent UI
                menuConfig.map((nav, index) => (
                  <SidebarMenuItem
                    key={`skeleton-${nav.id || nav.to || index}`}
                  >
                    <div className="flex items-center h-10 rounded-md sidebar-text w-full px-2">
                      <Skeleton className="h-5 w-5 rounded bg-gray-300 dark:bg-gray-600" />
                      {open && (
                        <Skeleton className="h-4 w-24 ml-3 rounded bg-gray-300 dark:bg-gray-600" />
                      )}
                    </div>
                  </SidebarMenuItem>
                ))
              ) : groupedNav.length > 0 ? (
                groupedNav.map((nav) =>
                  nav.type === "dropdown" ? (
                    <Dropdown key={nav.id} dropdown={nav} />
                  ) : (
                    <SingleLink key={nav.to} nav={nav} />
                  )
                )
              ) : (
                // Show empty state if no menu items (no permissions)
                <SidebarMenuItem>
                  <div className="px-4 py-2 text-sm sidebar-secondary-text">
                    No menu items available
                  </div>
                </SidebarMenuItem>
              )}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
      <SidebarFooter>
        <SidebarMenu>
          {/* Archived button - commented out per requirements (already available in BigSidebar filter) */}
          {/* <SidebarMenuItem>
            <SidebarMenuButton onClick={openArchived} title="Archived">
              <Archive className="h-5 w-5" />
              {open && <span className="ml-3">Archived</span>}
            </SidebarMenuButton>
          </SidebarMenuItem> */}

          {open ? (
            // When sidebar is open: avatar and invitation button side by side
            <SidebarMenuItem>
              <div className="flex items-center gap-3 px-2 min-w-0">
                {/* Avatar on the left */}
                <div className="flex-shrink-0 flex items-center">
                  <UserProfile />
                </div>

                {/* Invitation button on the right, aligned with avatar */}
                <button
                  onClick={handleInviteClick}
                  className={`flex-1 flex items-center justify-start gap-2 h-10 rounded-md px-3 py-2 transition-all duration-200 font-medium text-sm min-w-0 overflow-hidden ${
                    linkCopied
                      ? "bg-green-500/10 dark:bg-green-500/20 border border-green-500/30 text-green-600 dark:text-green-400"
                      : "bg-muted hover:bg-accent sidebar-text border border-border hover:border-primary/50"
                  }`}
                  title={
                    linkCopied
                      ? "Link copied to clipboard"
                      : "Invite to ReplyWay"
                  }
                >
                  {linkCopied ? (
                    <>
                      <Check className="h-4 w-4 flex-shrink-0" />
                      <span className="truncate min-w-0">
                        Link copied to clipboard
                      </span>
                    </>
                  ) : (
                    <>
                      <UserPlus className="h-4 w-4 flex-shrink-0" />
                      <span className="truncate min-w-0">
                        Invite to ReplyWay
                      </span>
                    </>
                  )}
                </button>
              </div>
            </SidebarMenuItem>
          ) : (
            // When sidebar is closed: invitation icon above avatar
            <>
              <div className="flex justify-center mb-2 px-0">
                <button
                  onClick={handleInviteClick}
                  className={`flex items-center justify-center w-10 h-10 rounded-md sidebar-text transition-all duration-200 sidebar-hover ${
                    linkCopied
                      ? "bg-green-500/10 dark:bg-green-500/20 border border-green-500/30"
                      : ""
                  }`}
                  title={
                    linkCopied
                      ? "Link copied to clipboard"
                      : "Invite to ReplyWay"
                  }
                >
                  {linkCopied ? (
                    <Check className="h-5 w-5 text-green-600 dark:text-green-400" />
                  ) : (
                    <UserPlus className="h-5 w-5" />
                  )}
                </button>
              </div>
              <SidebarMenuItem>
                <UserProfile />
              </SidebarMenuItem>
            </>
          )}
        </SidebarMenu>
      </SidebarFooter>
    </Sidebar>
  );
};

export default AppSidebar;
