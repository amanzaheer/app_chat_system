import { configureStore } from "@reduxjs/toolkit";
import authReducer from "./slices/authSlice";
import themeReducer from "./slices/themeSlice";
import userStatusReducer from "./slices/userStatusSlice";
import socketReducer from "./slices/socketSlice";
import chatReducer from "./slices/chatSlice";
import { socketMiddleware } from "./middleware/socketMiddleware";

export const store = configureStore({
  reducer: {
    auth: authReducer,
    theme: themeReducer,
    userStatus: userStatusReducer,
    socket: socketReducer,
    chat: chatReducer,
  },
  middleware: (getDefaultMiddleware) =>
    getDefaultMiddleware({
      serializableCheck: {
        ignoredActions: [
          "persist/PERSIST",
          "socket/connect",
          "chat/setActiveChat",
          "chat/addMessage",
          "chat/updateMessage",
        ],
        ignoredPaths: ["chat.messages", "userStatus.userStatuses"],
      },
    }).concat(socketMiddleware),
});
