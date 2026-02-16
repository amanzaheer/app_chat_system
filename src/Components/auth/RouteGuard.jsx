import { useMemo } from "react";
import { useLocation } from "react-router-dom";
import usePermissions from "../../lib/userPermission";
import { routePermissions } from "../../config/menuConfig";
import Unauthorized from "./Unauthorized";

const RouteGuard = ({ children, permission }) => {
  const location = useLocation();
  const { hasPermission } = usePermissions();

  
  const routePermission = useMemo(() => {
    return permission || routePermissions[location.pathname] || "";
  }, [permission, location.pathname]);

  const hasRoutePermission = useMemo(() => {
    if (!routePermission ) return true; 
    return hasPermission(routePermission);
  }, [routePermission, hasPermission]);

  
  if (!hasRoutePermission) {
    return <Unauthorized />;
  }

  return children;
};

export default RouteGuard;

