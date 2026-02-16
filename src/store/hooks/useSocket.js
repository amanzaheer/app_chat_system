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

export const useSocket = () => {
  const dispatch = useAppDispatch();

  const socketConnection = useAppSelector(selectSocketConnection);
  const isConnected = useAppSelector(selectIsConnected);
  const isAuthenticated = useAppSelector(selectIsAuthenticated);
  const currentUser = useAppSelector(selectCurrentUser);
  const socketId = useAppSelector(selectSocketId);
  const connectionError = useAppSelector(selectConnectionError);
  const loading = useAppSelector(selectSocketLoading);

  const connect = useCallback(async () => {
    try {
      await dispatch(connectSocket()).unwrap();
    } catch (error) {
    }
  }, [dispatch]);

  const disconnect = useCallback(async () => {
    try {
      await dispatch(disconnectSocket()).unwrap();
    } catch (error) {
    }
  }, [dispatch]);

  const updateStatus = useCallback(
    (status) => {
      dispatch(updateConnectionStatus(status));
    },
    [dispatch]
  );

  const setError = useCallback(
    (error) => {
      dispatch(setConnectionError(error));
    },
    [dispatch]
  );

  const clearError = useCallback(() => {
    dispatch(clearConnectionError());
  }, [dispatch]);

  return {
    ...socketConnection,
    isConnected,
    isAuthenticated,
    currentUser,
    socketId,
    connectionError,
    loading,

    connect,
    disconnect,
    updateStatus,
    setError,
    clearError,
  };
};
