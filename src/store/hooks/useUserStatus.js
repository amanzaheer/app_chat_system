import { useCallback } from "react";
import { useAppDispatch, useAppSelector } from "../hooks";
import {
  selectUserStatuses,
  selectUserStatus,
  selectCurrentUserStatus,
  selectStatusLoading,
  selectStatusError,
  updateUserStatus,
  fetchAllUsersStatus,
  setUserStatus,
  setCurrentUserStatus,
  clearAllStatuses,
} from "../slices/userStatusSlice";
import { connectSocket } from "../middleware/socketMiddleware";
import socketService from "../../services/socketService";

export const useUserStatus = () => {
  const dispatch = useAppDispatch();

  const userStatuses = useAppSelector(selectUserStatuses);
  const currentUserStatus = useAppSelector(selectCurrentUserStatus);
  const loading = useAppSelector(selectStatusLoading);
  const error = useAppSelector(selectStatusError);

  const getUserStatus = useCallback(
    (userId) => {
      return (
        userStatuses[userId] || {
          status: "offline",
          lastSeen: null,
          timestamp: null,
        }
      );
    },
    [userStatuses]
  );

  const updateStatus = useCallback(
    async (status) => {
      try {
        await dispatch(updateUserStatus({ status, socketService })).unwrap();
      } catch (error) {
      }
    },
    [dispatch]
  );

  const fetchAllStatuses = useCallback(
    async (allUsers) => {
      try {
        await dispatch(
          fetchAllUsersStatus({ socketService, allUsers })
        ).unwrap();
      } catch (error) {
      }
    },
    [dispatch]
  );
  const setStatus = useCallback(
    (userId, status, lastSeen = null, timestamp = null) => {
      dispatch(
        setUserStatus({
          userId,
          status,
          lastSeen,
          timestamp: timestamp || new Date().toISOString(),
        })
      );
    },
    [dispatch]
  );
  const setCurrentStatus = useCallback(
    (status) => {
      dispatch(setCurrentUserStatus(status));
    },
    [dispatch]
  );
  const clearStatuses = useCallback(() => {
    dispatch(clearAllStatuses());
  }, [dispatch]);
  const connectSocketService = useCallback(() => {
    dispatch(connectSocket(socketService));
  }, [dispatch]);
  return {
    userStatuses,
    currentUserStatus,
    loading,
    error,
    getUserStatus,
    updateStatus,
    fetchAllStatuses,
    setStatus,
    setCurrentStatus,
    clearStatuses,
    connectSocketService,
  };
};
