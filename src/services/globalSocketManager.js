import { store } from "../store/index";
import { connectSocket } from "../store/slices/socketSlice";
import { userService } from "./index";

class GlobalSocketManager {
  constructor() {
    this.isInitialized = false;
    this.connectionPromise = null;
  }

  // Initialize socket connection globally (called after login)
  async initializeSocketConnection() {
    if (this.isInitialized) {
      return;
    }

    if (this.connectionPromise) {
      return this.connectionPromise;
    }

    this.connectionPromise = this._establishConnection();

    try {
      await this.connectionPromise;
      this.isInitialized = true;
    } catch (error) {
      this.connectionPromise = null;
      throw error;
    }

    return this.connectionPromise;
  }

  async _establishConnection() {
    try {
      // Connect socket using Redux
      await store.dispatch(connectSocket()).unwrap();

      // Set current user as online and fetch all users' statuses
      // This will be handled by the socket middleware when the connection is established
    } catch (error) {
      throw error;
    }
  }

  // Check if socket is connected
  isConnected() {
    const state = store.getState();
    return state.socket.isConnected && state.socket.isAuthenticated;
  }

  // Get current connection status
  getConnectionStatus() {
    const state = store.getState();
    return {
      isConnected: state.socket.isConnected,
      isAuthenticated: state.socket.isAuthenticated,
      currentUser: state.socket.currentUser,
      socketId: state.socket.socketId,
    };
  }

  // Reconnect if disconnected
  async reconnect() {
    if (this.isConnected()) {
      return;
    }

    this.isInitialized = false;
    this.connectionPromise = null;

    try {
      await this.initializeSocketConnection();
    } catch (error) {
      throw error;
    }
  }

  // Cleanup (called on logout)
  cleanup() {
    this.isInitialized = false;
    this.connectionPromise = null;
  }
}

// Create singleton instance
const globalSocketManager = new GlobalSocketManager();
export default globalSocketManager;
