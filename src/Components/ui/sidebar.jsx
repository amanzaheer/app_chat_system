import React, {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
} from "react";
import { Menu } from "lucide-react";

const SidebarContext = createContext(null);

export const useSidebar = () => {
  const ctx = useContext(SidebarContext);
  if (!ctx)
    throw new Error("useSidebar must be used within a SidebarProvider.");
  return ctx;
};

export const SidebarProvider = ({
  children,
  defaultOpen = false,
  open: openProp,
  onOpenChange,
}) => {
  const [internalOpen, setInternalOpen] = useState(defaultOpen);
  const open = openProp ?? internalOpen;
  const setOpen = useCallback(
    (value) => {
      const next = typeof value === "function" ? value(open) : value;
      if (onOpenChange) onOpenChange(next);
      else setInternalOpen(next);
    },
    [onOpenChange, open]
  );

  // Support global toggle event so other components can toggle the sidebar
  React.useEffect(() => {
    const handler = () => setOpen((v) => !v);
    window.addEventListener("toggle-mini-sidebar", handler);
    return () => window.removeEventListener("toggle-mini-sidebar", handler);
  }, [setOpen]);

  const value = useMemo(() => ({ open, setOpen }), [open, setOpen]);
  return (
    <SidebarContext.Provider value={value}>{children}</SidebarContext.Provider>
  );
};

export const Sidebar = ({ children, className = "", collapsible = "icon" }) => {
  const { open, setOpen } = useSidebar();
  const widthClass = collapsible === "icon" ? (open ? "w-64" : "w-16") : "w-64";
  const zIndexClass = open ? "z-50" : "z-30";

  return (
    <>
      {/* Backdrop overlay when sidebar is open - only covers area outside sidebar */}
      {open && (
        <div
          className="fixed inset-0 bg-black bg-opacity-50 z-40"
          style={{ left: "256px" }} // Start backdrop after sidebar width
          onClick={() => {
            // Close sidebar when clicking on backdrop
            window.dispatchEvent(new Event("toggle-mini-sidebar"));
          }}
        />
      )}

      <aside
        className={`fixed left-0 top-0 h-screen border-r sidebar-bg sidebar-border flex flex-col ${widthClass} transition-[width] duration-300 ${zIndexClass} ${className}`}
        data-collapsible={collapsible}
        data-open={open}
      >
        {children}
      </aside>
    </>
  );
};

export const SidebarHeader = ({ children, className = "" }) => (
  <div className={`p-3 flex-shrink-0 ${className}`}>{children}</div>
);

export const SidebarFooter = ({ children, className = "" }) => (
  <div className={`p-3 mt-auto flex-shrink-0 ${className}`}>{children}</div>
);

export const SidebarContent = ({ children, className = "" }) => (
  <div className={`flex-1 overflow-y-auto scrollbar-hide ${className}`}>
    {children}
  </div>
);

export const SidebarGroup = ({ children, className = "" }) => (
  <div className={`px-2 py-2 ${className}`}>{children}</div>
);

export const SidebarGroupLabel = ({ children, className = "" }) => {
  const { open } = useSidebar();
  return (
    <div
      className={`text-xs sidebar-secondary-text px-2 pb-1 ${
        !open ? "hidden" : "block"
      } ${className}`}
    >
      {children}
    </div>
  );
};

export const SidebarGroupContent = ({ children, className = "" }) => (
  <div className={`flex flex-col gap-1 ${className}`}>{children}</div>
);

export const SidebarMenu = ({ children, className = "" }) => (
  <nav className={`flex flex-col gap-1 ${className}`}>{children}</nav>
);

export const SidebarMenuItem = ({ children, className = "" }) => (
  <div className={`w-full ${className}`}>{children}</div>
);

export const SidebarMenuButton = ({
  children,
  className = "",
  asChild = false,
  active = false,
  onClick,
  title,
}) => {
  const { open } = useSidebar();

  if (asChild) {
    return (
      <div
        className={`flex items-center h-10 rounded-md sidebar-text w-full px-2 transition-colors sidebar-hover ${
          active ? "sidebar-link-active" : ""
        } ${className}`}
        onClick={onClick}
        title={!open && title ? title : undefined}
      >
        {children}
      </div>
    );
  }

  return (
    <button
      className={`w-full text-left flex items-center h-10 rounded-md sidebar-text px-2 transition-colors sidebar-hover ${
        active ? "sidebar-link-active" : ""
      } ${className}`}
      onClick={onClick}
      title={!open && title ? title : undefined}
    >
      {children}
    </button>
  );
};

export const SidebarTrigger = ({ className = "" }) => {
  const { open, setOpen } = useSidebar();
  return (
    <button
      type="button"
      className={`h-9 px-3 rounded-md border sidebar-border sidebar-text text-sm inline-flex items-center gap-2 ${className}`}
      onClick={() => setOpen(!open)}
    >
      <Menu className="h-4 w-4" />
      <span className="sr-only">Toggle sidebar</span>
    </button>
  );
};

export const SidebarRail = () => null;
