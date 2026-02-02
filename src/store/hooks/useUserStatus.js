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

// Custom hook for user status management
export const useUserStatus = () => {
  const dispatch = useAppDispatch();

  // Selectors
  const userStatuses = useAppSelector(selectUserStatuses);
  const currentUserStatus = useAppSelector(selectCurrentUserStatus);
  const loading = useAppSelector(selectStatusLoading);
  const error = useAppSelector(selectStatusError);

  // Get status for a specific user (memoized)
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

  // Update current user's status
  const updateStatus = useCallback(
    async (status) => {
      try {
        await dispatch(updateUserStatus({ status, socketService })).unwrap();
      } catch (error) {
        // Failed to update user status
      }
    },
    [dispatch]
  );

  // Fetch all users' statuses
  const fetchAllStatuses = useCallback(
    async (allUsers) => {
      try {
        await dispatch(
          fetchAllUsersStatus({ socketService, allUsers })
        ).unwrap();
      } catch (error) {
        // Failed to fetch all user statuses
      }
    },
    [dispatch]
  );

  // Set user status (for real-time updates)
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

  // Set current user status
  const setCurrentStatus = useCallback(
    (status) => {
      dispatch(setCurrentUserStatus(status));
    },
    [dispatch]
  );

  // Clear all statuses
  const clearStatuses = useCallback(() => {
    dispatch(clearAllStatuses());
  }, [dispatch]);

  // Connect socket and initialize status management
  const connectSocketService = useCallback(() => {
    dispatch(connectSocket(socketService));
  }, [dispatch]);

  return {
    // State
    userStatuses,
    currentUserStatus,
    loading,
    error,

    // Actions
    getUserStatus,
    updateStatus,
    fetchAllStatuses,
    setStatus,
    setCurrentStatus,
    clearStatuses,
    connectSocketService,
  };
};
