import React, { useState, useEffect } from "react";

const usePermissions = () => {
  const [permissions, setPermissions] = useState(() => {
    // Initialize immediately from localStorage to avoid delay
    try {
      const storedPermissions = localStorage.getItem("menu_permissions");
      if (storedPermissions) {
        const parsed = JSON.parse(storedPermissions);
        return Array.isArray(parsed)
          ? parsed.map((p) => String(p).toLowerCase())
          : [];
      }
      // Also try to get from user data if available
      const userStr = localStorage.getItem("user");
      if (userStr) {
        const user = JSON.parse(userStr);
        const userPermissions = user?.roleId?.permissions || [];
        if (Array.isArray(userPermissions) && userPermissions.length > 0) {
          // Store them for future use
          localStorage.setItem(
            "menu_permissions",
            JSON.stringify(userPermissions)
          );
          return userPermissions.map((p) => String(p).toLowerCase());
        }
      }
    } catch (error) {
      console.error("Error initializing permissions:", error);
    }
    return [];
  });

  useEffect(() => {
    const fetchPermissions = () => {
      const storedPermissions = localStorage.getItem("menu_permissions");
      if (storedPermissions) {
        try {
          const parsed = JSON.parse(storedPermissions);
          const normalized = Array.isArray(parsed)
            ? parsed.map((p) => String(p).toLowerCase())
            : [];
          setPermissions(normalized);
        } catch (error) {
          console.error("Error parsing permissions:", error);
          setPermissions([]);
        }
      } else {
        // Try to get from user data as fallback
        try {
          const userStr = localStorage.getItem("user");
          if (userStr) {
            const user = JSON.parse(userStr);
            const userPermissions = user?.roleId?.permissions || [];
            if (Array.isArray(userPermissions) && userPermissions.length > 0) {
              localStorage.setItem(
                "menu_permissions",
                JSON.stringify(userPermissions)
              );
              setPermissions(
                userPermissions.map((p) => String(p).toLowerCase())
              );
              return;
            }
          }
        } catch (error) {
          // Ignore errors
        }
        setPermissions([]);
      }
    };

    // Initial fetch
    fetchPermissions();

    // Poll every 5 seconds to check for permission updates (reduced from 10 for faster updates)
    const intervalId = setInterval(fetchPermissions, 5000);

    // Also listen for storage events (when permissions are updated from other tabs/components)
    const handleStorageChange = (e) => {
      if (e.key === "menu_permissions") {
        fetchPermissions();
      }
    };
    window.addEventListener("storage", handleStorageChange);

    // Listen for custom permission update events
    const handlePermissionUpdate = () => {
      fetchPermissions();
    };
    window.addEventListener("permissions-updated", handlePermissionUpdate);

    return () => {
      clearInterval(intervalId);
      window.removeEventListener("storage", handleStorageChange);
      window.removeEventListener("permissions-updated", handlePermissionUpdate);
    };
  }, []);

  // Memoize hasPermission to prevent unnecessary re-renders
  // This function checks if a permission exists in the permissions array
  // Permissions are dynamically loaded from Dashboard API and stored in localStorage
  const hasPermission = React.useCallback(
    (permission) => {
      if (typeof permission !== "string" || !permission) {
        return false;
      }
      // Normalize both the permission key and the stored permissions for comparison
      const normalizedPermission = permission.toLowerCase().trim();
      return permissions.some(
        (p) => String(p).toLowerCase().trim() === normalizedPermission
      );
    },
    [permissions]
  );

  return { hasPermission, permissions };
};

export default usePermissions;
