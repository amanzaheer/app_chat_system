import { useEffect } from "react";
import { useAuth } from "../store/useAuth";
import globalSocketManager from "../services/globalSocketManager";
const SocketInitializer = ({ children }) => {
  const { isAuthenticated } = useAuth();
  useEffect(() => {
    const initializeSocketIfAuthenticated = async () => {
      if (isAuthenticated) {
        try {
          if (!globalSocketManager.isConnected()) {
            await globalSocketManager.initializeSocketConnection();
          }
        } catch (error) {
          setTimeout(async () => {
            try {
              await globalSocketManager.reconnect();
            } catch (reconnectError) {
            }
          }, 3000);
        }
      }
    };
    initializeSocketIfAuthenticated();
  }, [isAuthenticated]);
  return children;
};

export default SocketInitializer;
