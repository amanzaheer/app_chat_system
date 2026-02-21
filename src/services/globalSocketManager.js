import { store } from "../store/index";
import { connectSocket } from "../store/slices/socketSlice";
import { userService } from "./index";

class GlobalSocketManager {
  constructor() {
    this.isInitialized = false;
    this.connectionPromise = null;
  }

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
      await store.dispatch(connectSocket()).unwrap();

    } catch (error) {
      throw error;
    }
  }

  isConnected() {
    const state = store.getState();
    return state.socket.isConnected && state.socket.isAuthenticated;
  }

  getConnectionStatus() {
    const state = store.getState();
    return {
      isConnected: state.socket.isConnected,
      isAuthenticated: state.socket.isAuthenticated,
      currentUser: state.socket.currentUser,
      socketId: state.socket.socketId,
    };
  }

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

  cleanup() {
    this.isInitialized = false;
    this.connectionPromise = null;
  }
}

const globalSocketManager = new GlobalSocketManager();
export default globalSocketManager;
