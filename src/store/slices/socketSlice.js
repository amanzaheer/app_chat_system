import {
  createSlice,
  createAsyncThunk,
  createSelector,
} from "@reduxjs/toolkit";
import socketService from "../../services/socketService";

// Initial state
const initialState = {
  isConnected: false,
  isAuthenticated: false,
  currentUser: null,
  socketId: null,
  connectionError: null,
  loading: false,
};

// Async thunk to connect socket
export const connectSocket = createAsyncThunk(
  "socket/connect",
  async (_, { rejectWithValue }) => {
    try {
      const result = await socketService.connect();
      return {
        isConnected: socketService.isConnected,
        isAuthenticated: socketService.isAuthenticated,
        currentUser: socketService.currentUser,
        socketId: socketService.socket?.id,
      };
    } catch (error) {
      return rejectWithValue(error.message);
    }
  }
);

// Async thunk to disconnect socket
export const disconnectSocket = createAsyncThunk(
  "socket/disconnect",
  async (_, { rejectWithValue }) => {
    try {
      socketService.disconnect();
      return {
        isConnected: false,
        isAuthenticated: false,
        currentUser: null,
        socketId: null,
      };
    } catch (error) {
      return rejectWithValue(error.message);
    }
  }
);

const socketSlice = createSlice({
  name: "socket",
  initialState,
  reducers: {
    // Update socket connection status
    updateConnectionStatus: (state, action) => {
      const { isConnected, isAuthenticated, currentUser, socketId } =
        action.payload;
      state.isConnected = isConnected;
      state.isAuthenticated = isAuthenticated;
      state.currentUser = currentUser;
      state.socketId = socketId;
    },

    // Set connection error
    setConnectionError: (state, action) => {
      state.connectionError = action.payload;
    },

    // Clear connection error
    clearConnectionError: (state) => {
      state.connectionError = null;
    },

    // Set loading state
    setLoading: (state, action) => {
      state.loading = action.payload;
    },
  },
  extraReducers: (builder) => {
    builder
      // Connect socket
      .addCase(connectSocket.pending, (state) => {
        state.loading = true;
        state.connectionError = null;
      })
      .addCase(connectSocket.fulfilled, (state, action) => {
        state.loading = false;
        state.isConnected = action.payload.isConnected;
        state.isAuthenticated = action.payload.isAuthenticated;
        state.currentUser = action.payload.currentUser;
        state.socketId = action.payload.socketId;
        state.connectionError = null;
      })
      .addCase(connectSocket.rejected, (state, action) => {
        state.loading = false;
        state.connectionError = action.payload;
        state.isConnected = false;
        state.isAuthenticated = false;
        state.currentUser = null;
        state.socketId = null;
      })

      // Disconnect socket
      .addCase(disconnectSocket.pending, (state) => {
        state.loading = true;
      })
      .addCase(disconnectSocket.fulfilled, (state, action) => {
        state.loading = false;
        state.isConnected = action.payload.isConnected;
        state.isAuthenticated = action.payload.isAuthenticated;
        state.currentUser = action.payload.currentUser;
        state.socketId = action.payload.socketId;
      })
      .addCase(disconnectSocket.rejected, (state, action) => {
        state.loading = false;
        state.connectionError = action.payload;
      });
  },
});

export const {
  updateConnectionStatus,
  setConnectionError,
  clearConnectionError,
  setLoading,
} = socketSlice.actions;

// Memoized selectors
const selectSocketState = (state) => state.socket;

export const selectSocketConnection = createSelector(
  [selectSocketState],
  (socketState) => ({
    isConnected: socketState.isConnected,
    isAuthenticated: socketState.isAuthenticated,
    currentUser: socketState.currentUser,
    socketId: socketState.socketId,
  })
);

export const selectIsConnected = createSelector(
  [selectSocketState],
  (socketState) => socketState.isConnected
);

export const selectIsAuthenticated = createSelector(
  [selectSocketState],
  (socketState) => socketState.isAuthenticated
);

export const selectCurrentUser = createSelector(
  [selectSocketState],
  (socketState) => socketState.currentUser
);

export const selectSocketId = createSelector(
  [selectSocketState],
  (socketState) => socketState.socketId
);

export const selectConnectionError = createSelector(
  [selectSocketState],
  (socketState) => socketState.connectionError
);

export const selectSocketLoading = createSelector(
  [selectSocketState],
  (socketState) => socketState.loading
);

export default socketSlice.reducer;
