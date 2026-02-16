import { useEffect, useMemo } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { useAuth } from "../../services";
import { authService } from "../../services";
import usePermissions from "../../lib/userPermission";
import { routePermissions } from "../../config/menuConfig";
import Unauthorized from "./Unauthorized";

const ProtectedRoute = ({ children, permission, checkPermission = true }) => {

  const navigate = useNavigate();
  const location = useLocation();
  const { isAuthenticated } = useAuth();
  const { hasPermission } = usePermissions();

  const routePermission = useMemo(() => {
    if (!checkPermission) return ""; 
    return permission || routePermissions[location.pathname] || "";
  }, [permission, location.pathname, checkPermission]);


  const hasRoutePermission = useMemo(() => {
    if (!checkPermission || !routePermission) return true; 
    return hasPermission(routePermission);
  }, [routePermission, hasPermission, checkPermission]);

  useEffect(() => {
    if (!isAuthenticated) {
      const tokenInUrl = authService.extractTokenFromUrl();
      if (tokenInUrl) {
        return; 
      }

      navigate("/login", {
        replace: true,
        state: { from: location.pathname },
      });
    }
  }, [navigate, isAuthenticated, location.pathname]); 

  
  if (!isAuthenticated) {
    return null;
  }

  
  if (checkPermission && !hasRoutePermission) {
    return <Unauthorized />;
  }

  return children;
};

export default ProtectedRoute;
