import React, { useMemo, useEffect } from "react";
import { Outlet, useLocation } from "react-router-dom";
import { SidebarProvider } from "../../Components/ui/sidebar";
import AppSidebar from "../../Components/admin/Sidebar";
import BigSidebar from "../../Components/admin/BigSidebar";
import RouteGuard from "../../Components/auth/RouteGuard";
import permissionRefreshServices from "../../services/permissionRefreshServices";

const Layout = () => {
  const location = useLocation();

  useEffect(() => {
    permissionRefreshServices.start(10);

    return () => {
      permissionRefreshServices.stop();
    };
  }, []);

  const isChatsSection = useMemo(
    () => location.pathname.includes("chatwindow"),
    [location.pathname]
  );

  const isChatSelected = useMemo(
    () => /\/chatwindow\/.+/.test(location.pathname),
    [location.pathname]
  );

  const contentAreaClasses = useMemo(() => {
    return isChatsSection
      ? `flex-1 p-0 overflow-y-auto ${
          isChatSelected ? "block" : "hidden"
        } md:block`
      : "flex-1 p-0 overflow-y-auto";
  }, [isChatsSection, isChatSelected]);

  return (
    <SidebarProvider>
      <div className="flex h-screen">
        <AppSidebar />

        <div className="flex flex-1 ml-16">
          {isChatsSection && (
            <div className="hidden md:block">
              <BigSidebar />
            </div>
          )}

          {isChatsSection && !isChatSelected && (
            <div className="block md:hidden flex-1">
              <BigSidebar />
            </div>
          )}

          <div key={location.pathname} className={contentAreaClasses}>
            <RouteGuard>
              <Outlet />
            </RouteGuard>
          </div>
        </div>
      </div>
    </SidebarProvider>
  );
};

export default Layout;
