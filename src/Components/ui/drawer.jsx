import React from "react";
import { X } from "lucide-react";
import { cn } from "../../lib/utils";

const Drawer = ({ open, onOpenChange, children }) => {
  // Pass open and onOpenChange to children via React.cloneElement
  return (
    <>
      {React.Children.map(children, (child) => {
        if (React.isValidElement(child)) {
          return React.cloneElement(child, { open, onOpenChange });
        }
        return child;
      })}
    </>
  );
};

const DrawerTrigger = React.forwardRef(
  ({ asChild, children, ...props }, ref) => {
    if (asChild) {
      return React.cloneElement(children, {
        ref,
        ...props,
      });
    }
    return React.cloneElement(children, {
      ref,
      ...props,
    });
  }
);

DrawerTrigger.displayName = "DrawerTrigger";

const DrawerOverlay = React.forwardRef(
  ({ className, onClick, open, ...props }, ref) => (
    <div
      ref={ref}
      className={cn(
        "fixed inset-0 z-40 bg-black/10 transition-opacity duration-300",
        open ? "opacity-100" : "opacity-0 pointer-events-none",
        className
      )}
      onClick={onClick}
      {...props}
    />
  )
);

DrawerOverlay.displayName = "DrawerOverlay";

const DrawerContent = React.forwardRef(
  (
    { className, children, onClose, side = "right", open = false, noOverlay = false, ...props },
    ref
  ) => {
    const [isMounted, setIsMounted] = React.useState(open);

    React.useEffect(() => {
      if (open) {
        setIsMounted(true);
        // Small delay to ensure initial state is set before animation
        requestAnimationFrame(() => {
          // Animation will trigger via CSS
        });
      } else {
        // Wait for animation to complete before unmounting
        const timer = setTimeout(() => {
          setIsMounted(false);
        }, 300); // Match transition duration
        return () => clearTimeout(timer);
      }
    }, [open]);

    const sideClasses = {
      right: `right-0 top-0 h-full transition-transform duration-300 ease-out ${
        open ? "translate-x-0" : "translate-x-full"
      }`,
      left: `left-0 top-0 h-full transition-transform duration-300 ease-out ${
        open ? "-translate-x-0" : "-translate-x-full"
      }`,
      top: `top-0 left-0 w-full transition-transform duration-300 ease-out ${
        open ? "-translate-y-0" : "-translate-y-full"
      }`,
      bottom: `bottom-0 left-0 w-full transition-transform duration-300 ease-out ${
        open ? "translate-y-0" : "translate-y-full"
      }`,
    };

    if (!isMounted) return null;

    return (
      <>
        {!noOverlay && <DrawerOverlay onClick={onClose} open={open} />}
        <div
          ref={ref}
          className={cn(
            "fixed z-50 flex flex-col sidebar-bg",
            sideClasses[side],
            className
          )}
          style={{
            boxShadow: "-4px 0 20px rgba(0, 0, 0, 0.15)",
          }}
          {...props}
        >
          {children}
        </div>
      </>
    );
  }
);

DrawerContent.displayName = "DrawerContent";

const DrawerHeader = ({ className, children, ...props }) => (
  <div
    className={cn(
      "flex flex-col space-y-2 px-6 py-4 border-b sidebar-border",
      className
    )}
    {...props}
  >
    {children}
  </div>
);

DrawerHeader.displayName = "DrawerHeader";

const DrawerTitle = ({ className, children, ...props }) => (
  <h2
    className={cn(
      "text-lg font-semibold sidebar-text leading-none tracking-tight",
      className
    )}
    {...props}
  >
    {children}
  </h2>
);

DrawerTitle.displayName = "DrawerTitle";

const DrawerDescription = ({ className, children, ...props }) => (
  <p className={cn("text-sm sidebar-secondary-text", className)} {...props}>
    {children}
  </p>
);

DrawerDescription.displayName = "DrawerDescription";

const DrawerClose = React.forwardRef(
  ({ className, onClick, ...props }, ref) => (
    <button
      ref={ref}
      className={cn(
        "absolute right-4 top-4 rounded-sm opacity-70 hover:opacity-100 transition-opacity sidebar-secondary-text hover:text-red-500 p-1",
        className
      )}
      onClick={onClick}
      {...props}
    >
      <X className="h-5 w-5" />
      <span className="sr-only">Close</span>
    </button>
  )
);

DrawerClose.displayName = "DrawerClose";

const DrawerFooter = ({ className, children, ...props }) => (
  <div
    className={cn(
      "flex flex-col-reverse sm:flex-row sm:justify-end sm:space-x-2 px-6 py-4 border-t sidebar-border",
      className
    )}
    {...props}
  >
    {children}
  </div>
);

DrawerFooter.displayName = "DrawerFooter";

export {
  Drawer,
  DrawerTrigger,
  DrawerOverlay,
  DrawerContent,
  DrawerHeader,
  DrawerTitle,
  DrawerDescription,
  DrawerClose,
  DrawerFooter,
};
