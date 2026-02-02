import { useEffect, useMemo } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { useAuth } from "../../services";
import { authService } from "../../services";
import usePermissions from "../../lib/userPermission";
import { routePermissions } from "../../config/menuConfig";
import Unauthorized from "./Unauthorized";

/**
 * ProtectedRoute - Handles authentication and optional permission checks
 * @param {React.ReactNode} children - The component to render if authorized
 * @param {string} permission - Optional explicit permission to check (if provided, checks this permission; if not, uses routePermissions mapping)
 * @param {boolean} checkPermission - If false, only checks authentication (used when wrapping Layout to ensure sidebar is always visible)
 */
const ProtectedRoute = ({ children, permission, checkPermission = true }) => {
  // ALL HOOKS MUST BE CALLED BEFORE ANY CONDITIONAL RETURNS
  // This ensures hooks are always called in the same order
  const navigate = useNavigate();
  const location = useLocation();
  const { isAuthenticated } = useAuth();
  const { hasPermission } = usePermissions();

  // Get permission for current route if not provided - memoize to prevent recalculation
  const routePermission = useMemo(() => {
    if (!checkPermission) return ""; // Skip permission check if checkPermission is false
    return permission || routePermissions[location.pathname] || "";
  }, [permission, location.pathname, checkPermission]);

  // Check permission if required - memoize the check result
  // Calculate this BEFORE the early return to maintain hook order
  const hasRoutePermission = useMemo(() => {
    if (!checkPermission || !routePermission) return true; // No permission required
    return hasPermission(routePermission);
  }, [routePermission, hasPermission, checkPermission]);

  // Check authentication - only run when isAuthenticated changes, not on every location change
  useEffect(() => {
    if (!isAuthenticated) {
      // If a token exists in the URL, let TokenAuthHandler process it
      const tokenInUrl = authService.extractTokenFromUrl();
      if (tokenInUrl) {
        return; // do not redirect yet - wait for TokenAuthHandler
      }

      navigate("/login", {
        replace: true,
        state: { from: location.pathname },
      });
    }
  }, [navigate, isAuthenticated, location.pathname]); // Added location.pathname back for proper navigation

  // NOW we can do conditional returns - all hooks have been called
  if (!isAuthenticated) {
    return null;
  }

  // Only check permission if checkPermission is true (for individual routes, not Layout wrapper)
  if (checkPermission && !hasRoutePermission) {
    return <Unauthorized />;
  }

  return children;
};

export default ProtectedRoute;
