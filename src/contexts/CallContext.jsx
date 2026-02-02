import React, { createContext, useContext, useState, useCallback } from "react";

const CallContext = createContext();

export const useCallContext = () => {
  const context = useContext(CallContext);
  if (!context) {
    throw new Error("useCallContext must be used within a CallProvider");
  }
  return context;
};

export const CallProvider = ({ children }) => {
  const [minimizedCall, setMinimizedCall] = useState(null);
  const [isMinimized, setIsMinimized] = useState(false);

  const minimizeCall = useCallback((callData) => {
    setMinimizedCall(callData);
    setIsMinimized(true);
  }, []);

  const restoreCall = useCallback(() => {
    setIsMinimized(false);
    return minimizedCall;
  }, [minimizedCall]);

  const endMinimizedCall = useCallback(() => {
    setMinimizedCall(null);
    setIsMinimized(false);
  }, []);

  const updateMinimizedCall = useCallback((updates) => {
    setMinimizedCall((prev) => (prev ? { ...prev, ...updates } : null));
  }, []);

  const value = {
    minimizedCall,
    isMinimized,
    minimizeCall,
    restoreCall,
    endMinimizedCall,
    updateMinimizedCall,
  };

  return <CallContext.Provider value={value}>{children}</CallContext.Provider>;
};
