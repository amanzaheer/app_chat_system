import {
  createSlice,
  createAsyncThunk,
  createSelector,
} from "@reduxjs/toolkit";

// Initial state
const initialState = {
  userStatuses: {}, // { userId: { status: 'online'|'offline', lastSeen: date, timestamp: date } }
  loading: false,
  error: null,
  currentUserStatus: null,
};

// Async thunk to update user's own status
export const updateUserStatus = createAsyncThunk(
  "userStatus/updateUserStatus",
  async ({ status, socketService }, { rejectWithValue }) => {
    try {
      const result = await socketService.updateOnlineStatus(status);
      return { userId: socketService.currentUser._id, status, result };
    } catch (error) {
      return rejectWithValue(error.message);
    }
  }
);

// Async thunk to fetch all users' statuses
export const fetchAllUsersStatus = createAsyncThunk(
  "userStatus/fetchAllUsersStatus",
  async ({ socketService, allUsers }, { rejectWithValue }) => {
    try {
      // First try to fetch from server
      try {
        const serverStatuses = await socketService.fetchAllUsersStatus();
        const statuses = {};
        serverStatuses.forEach((userStatus) => {
          statuses[userStatus.userId] = {
            status: userStatus.status,
            lastSeen: userStatus.lastSeen,
            timestamp: userStatus.timestamp,
          };
        });
        return statuses;
      } catch (serverError) {
        // Fallback to local statuses
        const statuses = {};
        allUsers.forEach((user) => {
          const status = socketService.getUserStatus(user.id);
          statuses[user.id] = status;
        });
        return statuses;
      }
    } catch (error) {
      return rejectWithValue(error.message);
    }
  }
);

const userStatusSlice = createSlice({
  name: "userStatus",
  initialState,
  reducers: {
    // Set user status (for real-time updates from socket)
    setUserStatus: (state, action) => {
      const { userId, status, lastSeen, timestamp } = action.payload;
      state.userStatuses[userId] = {
        status,
        lastSeen,
        timestamp,
      };
    },

    // Set multiple user statuses at once
    setMultipleUserStatuses: (state, action) => {
      state.userStatuses = { ...state.userStatuses, ...action.payload };
    },

    // Set current user status
    setCurrentUserStatus: (state, action) => {
      state.currentUserStatus = action.payload;
    },

    // Clear all statuses (on logout)
    clearAllStatuses: (state) => {
      state.userStatuses = {};
      state.currentUserStatus = null;
    },

    // Set loading state
    setLoading: (state, action) => {
      state.loading = action.payload;
    },

    // Set error state
    setError: (state, action) => {
      state.error = action.payload;
    },
  },
  extraReducers: (builder) => {
    builder
      // Update user status
      .addCase(updateUserStatus.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(updateUserStatus.fulfilled, (state, action) => {
        state.loading = false;
        const { userId, status } = action.payload;
        state.userStatuses[userId] = {
          status,
          lastSeen: null,
          timestamp: new Date().toISOString(),
        };
        state.currentUserStatus = status;
      })
      .addCase(updateUserStatus.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      })

      // Fetch all users status
      .addCase(fetchAllUsersStatus.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchAllUsersStatus.fulfilled, (state, action) => {
        state.loading = false;
        state.userStatuses = { ...state.userStatuses, ...action.payload };
      })
      .addCase(fetchAllUsersStatus.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      });
  },
});

export const {
  setUserStatus,
  setMultipleUserStatuses,
  setCurrentUserStatus,
  clearAllStatuses,
  setLoading,
  setError,
} = userStatusSlice.actions;

// Memoized selectors to prevent unnecessary re-renders

// Base selectors
const selectUserStatusState = (state) => state.userStatus;

// Memoized selectors
export const selectUserStatuses = createSelector(
  [selectUserStatusState],
  (userStatusState) => userStatusState.userStatuses
);

export const selectUserStatus = createSelector(
  [selectUserStatuses, (state, userId) => userId],
  (userStatuses, userId) => {
    const status = userStatuses[userId];
    if (status) {
      return status;
    }
    // Return a consistent default object to prevent new references
    return {
      status: "offline",
      lastSeen: null,
      timestamp: null,
    };
  }
);

export const selectCurrentUserStatus = createSelector(
  [selectUserStatusState],
  (userStatusState) => userStatusState.currentUserStatus
);

export const selectStatusLoading = createSelector(
  [selectUserStatusState],
  (userStatusState) => userStatusState.loading
);

export const selectStatusError = createSelector(
  [selectUserStatusState],
  (userStatusState) => userStatusState.error
);

export default userStatusSlice.reducer;
