export const extractAndStorePermissions = (response) => {
  try {
    const userData =
      response?.data?.user || response?.user || response?.data || {};
    const roleId = userData?.roleId || {};
    const permissions = roleId?.permissions || userData?.permissions || [];

    if (Array.isArray(permissions) && permissions.length > 0) {
      const normalizedPermissions = permissions.map((p) =>
        String(p).toLowerCase().trim()
      );

      localStorage.setItem(
        "menu_permissions",
        JSON.stringify(normalizedPermissions)
      );
      window.dispatchEvent(
        new CustomEvent("permissions-updated", {
          detail: { permissions: normalizedPermissions },
        })
      );

      return normalizedPermissions;
    } else {
      localStorage.setItem("menu_permissions", JSON.stringify([]));
      window.dispatchEvent(
        new CustomEvent("permissions-updated", {
          detail: { permissions: [] },
        })
      );
      return [];
    }
  } catch (error) {
    console.error("Error extracting permissions from Dashboard API:", error);
    localStorage.setItem("menu_permissions", JSON.stringify([]));
    window.dispatchEvent(
      new CustomEvent("permissions-updated", {
        detail: { permissions: [] },
      })
    );
    return [];
  }
};

export const extractPermissionsFromRoleId = (roleId) => {
  if (!roleId || typeof roleId !== "object") {
    return [];
  }

  const permissions = roleId?.permissions || [];
  return Array.isArray(permissions) ? permissions : [];
};

export const storePermissions = (permissions) => {
  try {
    if (Array.isArray(permissions)) {
      localStorage.setItem("menu_permissions", JSON.stringify(permissions));
    } else {
      localStorage.setItem("menu_permissions", JSON.stringify([]));
    }
  } catch (error) {
    console.error("Error storing permissions:", error);
  }
};
