import { useMemo } from "react";
import { useLocation } from "react-router-dom";
import usePermissions from "../../lib/userPermission";
import { routePermissions } from "../../config/menuConfig";
import Unauthorized from "./Unauthorized";

/**
 * RouteGuard - Checks permissions for routes and shows Unauthorized if needed
 * This component is used inside Layout to ensure sidebar is always visible
 * @param {React.ReactNode} children - The route component to render if authorized
 * @param {string} permission - Optional explicit permission to check (overrides routePermissions mapping)
 */
const RouteGuard = ({ children, permission }) => {
  const location = useLocation();
  const { hasPermission } = usePermissions();

  // Get permission for current route if not provided - memoize to prevent recalculation
  const routePermission = useMemo(() => {
    return permission || routePermissions[location.pathname] || "";
  }, [permission, location.pathname]);

  // Check permission if required - memoize the check result
  const hasRoutePermission = useMemo(() => {
    if (!routePermission) return true; // No permission required
    return hasPermission(routePermission);
  }, [routePermission, hasPermission]);

  // If no permission, show Unauthorized (sidebar will still be visible as it's in Layout)
  if (!hasRoutePermission) {
    return <Unauthorized />;
  }

  return children;
};

export default RouteGuard;

