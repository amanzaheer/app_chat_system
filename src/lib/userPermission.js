import React, { useState, useEffect } from "react";

const usePermissions = () => {
  const [permissions, setPermissions] = useState(() => {
    try {
      const storedPermissions = localStorage.getItem("menu_permissions");
      if (storedPermissions) {
        const parsed = JSON.parse(storedPermissions);
        return Array.isArray(parsed)
          ? parsed.map((p) => String(p).toLowerCase())
          : [];
      }
      const userStr = localStorage.getItem("user");
      if (userStr) {
        const user = JSON.parse(userStr);
        const userPermissions = user?.roleId?.permissions || [];
        if (Array.isArray(userPermissions) && userPermissions.length > 0) {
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
          
        }
        setPermissions([]);
      }
    };
    fetchPermissions();
    const intervalId = setInterval(fetchPermissions, 5000);
    const handleStorageChange = (e) => {
      if (e.key === "menu_permissions") {
        fetchPermissions();
      }
    };
    window.addEventListener("storage", handleStorageChange);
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
  const hasPermission = React.useCallback(
    (permission) => {
      if (typeof permission !== "string" || !permission) {
        return false;
      }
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
