import { useEffect } from "react";
import { useAuth } from "../store/useAuth";
import globalSocketManager from "../services/globalSocketManager";

const SocketInitializer = ({ children }) => {
  const { isAuthenticated } = useAuth();

  useEffect(() => {
    const initializeSocketIfAuthenticated = async () => {
      // Check if user is authenticated (from localStorage or Redux state)
      if (isAuthenticated) {
        try {
          // Check if socket is already connected
          if (!globalSocketManager.isConnected()) {
            await globalSocketManager.initializeSocketConnection();
          }
        } catch (error) {
          // Try to reconnect after a delay
          setTimeout(async () => {
            try {
              await globalSocketManager.reconnect();
            } catch (reconnectError) {
              // Reconnection failed
            }
          }, 3000);
        }
      }
    };

    initializeSocketIfAuthenticated();
  }, [isAuthenticated]);

  // This component doesn't render anything, it just handles socket initialization
  return children;
};

export default SocketInitializer;
