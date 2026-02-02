import { useCallback } from "react";
import { useAppDispatch, useAppSelector } from "../hooks";
import {
  selectSocketConnection,
  selectIsConnected,
  selectIsAuthenticated,
  selectCurrentUser,
  selectSocketId,
  selectConnectionError,
  selectSocketLoading,
  connectSocket,
  disconnectSocket,
  updateConnectionStatus,
  setConnectionError,
  clearConnectionError,
} from "../slices/socketSlice";
import socketService from "../../services/socketService";

// Custom hook for socket management
export const useSocket = () => {
  const dispatch = useAppDispatch();

  // Selectors
  const socketConnection = useAppSelector(selectSocketConnection);
  const isConnected = useAppSelector(selectIsConnected);
  const isAuthenticated = useAppSelector(selectIsAuthenticated);
  const currentUser = useAppSelector(selectCurrentUser);
  const socketId = useAppSelector(selectSocketId);
  const connectionError = useAppSelector(selectConnectionError);
  const loading = useAppSelector(selectSocketLoading);

  // Connect socket
  const connect = useCallback(async () => {
    try {
      await dispatch(connectSocket()).unwrap();
    } catch (error) {
      // Failed to connect socket
    }
  }, [dispatch]);

  // Disconnect socket
  const disconnect = useCallback(async () => {
    try {
      await dispatch(disconnectSocket()).unwrap();
    } catch (error) {
      // Failed to disconnect socket
    }
  }, [dispatch]);

  // Update connection status
  const updateStatus = useCallback(
    (status) => {
      dispatch(updateConnectionStatus(status));
    },
    [dispatch]
  );

  // Set connection error
  const setError = useCallback(
    (error) => {
      dispatch(setConnectionError(error));
    },
    [dispatch]
  );

  // Clear connection error
  const clearError = useCallback(() => {
    dispatch(clearConnectionError());
  }, [dispatch]);

  return {
    // State
    ...socketConnection,
    isConnected,
    isAuthenticated,
    currentUser,
    socketId,
    connectionError,
    loading,

    // Actions
    connect,
    disconnect,
    updateStatus,
    setError,
    clearError,
  };
};
