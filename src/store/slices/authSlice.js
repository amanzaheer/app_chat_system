import { createSlice, createAsyncThunk } from "@reduxjs/toolkit";
import { toast } from "react-toastify";
import {
  authService,
  handleApiError,
  validateEmail,
  validatePassword,
} from "../../services/index";

// Async thunks
export const loginUser = createAsyncThunk(
  "auth/login",
  async (credentials, { rejectWithValue }) => {
    const { email, password } = credentials;

    // Validation
    if (!email || !password) {
      toast.error("Please fill in all fields");
      return rejectWithValue("Please fill in all fields");
    }

    if (!validateEmail(email)) {
      toast.error("Please enter a valid email address");
      return rejectWithValue("Please enter a valid email address");
    }

    try {
      const result = await authService.login({ email, password });
      const token = authService.extractToken(result);
      const userData = authService.extractUserData(result);

      if (token) {
        authService.storeAuthData(token, userData);
        toast.success("Signed in successfully. Let’s get started");
        return { user: userData, token };
      } else {
        toast.error(
          "Login failed,please make sure your email and password are correct"
        );
        return rejectWithValue("Login failed. Please check your credentials.");
      }
    } catch (error) {
      // Check for unverified account FIRST - before calling handleApiError
      const responseMessage = error.response?.data?.message;

      if (
        error.response?.status === 401 &&
        responseMessage &&
        responseMessage.includes("Account not verified")
      ) {
        // Don't show toast here - let useAuth.js handle it
        return rejectWithValue("Account not verified");
      }

      const errorInfo = handleApiError(error);

      if (error.response?.status === 401 || error.response?.status === 400) {
        toast.error(
          "Login failed,please make sure your email and password are correct"
        );
      } else if (error.response?.status === 422) {
        toast.error(error.response.data?.message || "Please check your input.");
      } else if (error.response?.status >= 500) {
        toast.error("Server error. Please try again later.");
      } else if (errorInfo.type === "network_error") {
        toast.error("Network error. Please check your connection.");
      } else {
        toast.error(errorInfo.message || "Login failed. Please try again.");
      }

      return rejectWithValue(errorInfo.message || "Login failed");
    }
  }
);

export const signupUser = createAsyncThunk(
  "auth/signup",
  async (userData, { rejectWithValue }) => {
    const { firstName, lastName, email, password, confirmPassword } = userData;

    // Validation
    if (!firstName || !lastName || !email || !password || !confirmPassword) {
      toast.error("Please fill in all fields");
      return rejectWithValue("Please fill in all fields");
    }

    if (!validateEmail(email)) {
      toast.error("Please enter a valid email address");
      return rejectWithValue("Please enter a valid email address");
    }

    const passwordValidation = validatePassword(password);
    if (!passwordValidation.isValid) {
      const errorMessages = Object.values(passwordValidation.errors).filter(
        Boolean
      );
      toast.error(errorMessages[0] || "Password does not meet requirements");
      return rejectWithValue(
        errorMessages[0] || "Password does not meet requirements"
      );
    }

    if (password !== confirmPassword) {
      toast.error("Passwords do not match");
      return rejectWithValue("Passwords do not match");
    }

    try {
      const signupData = {
        firstName,
        lastName,
        email,
        password,
        confirmPassword,
      };

      const result = await authService.signup(signupData);

      if (result && (result.success || result.message || result.user)) {
        toast.success("Verification Email has sent your registered email");
        return { success: true };
      } else {
        toast.error("Signup failed. Please try again.");
        return rejectWithValue("Signup failed. Please try again.");
      }
    } catch (error) {
      const errorInfo = handleApiError(error);

      if (errorInfo.type === "validation_error") {
        toast.error(errorInfo.message || "Please check your input.");
      } else if (
        error.response?.status === 409 ||
        errorInfo.message?.includes("already exists")
      ) {
        toast.error(
          "An account with this email already exists. Please login instead."
        );
      } else if (errorInfo.type === "network_error") {
        toast.error("Network error. Please check your connection.");
      } else {
        toast.error(errorInfo.message || "Signup failed. Please try again.");
      }

      return rejectWithValue(errorInfo.message || "Signup failed");
    }
  }
);

export const forgotPassword = createAsyncThunk(
  "auth/forgotPassword",
  async (email, { rejectWithValue }) => {
    if (!email) {
      toast.error("Please enter your email address");
      return rejectWithValue("Please enter your email address");
    }

    if (!validateEmail(email)) {
      toast.error("Please enter a valid email address");
      return rejectWithValue("Please enter a valid email address");
    }

    try {
      const result = await authService.forgotPassword(email);
      toast.success("OTP sent successfully to your email!");
      return { success: true };
    } catch (error) {
      const status = error?.response?.status;
      if (status === 404 || status === 401) {
        const msg =
          "No account found with that email. Please verify or create a new one";
        toast.error(msg);
        return rejectWithValue(msg);
      }

      const errorInfo = handleApiError(error);
      toast.error(errorInfo.message || "Failed to send OTP. Please try again.");
      return rejectWithValue(errorInfo.message || "Failed to send OTP");
    }
  }
);

export const verifyOtp = createAsyncThunk(
  "auth/verifyOtp",
  async ({ email, otp, type = "verify" }, { rejectWithValue }) => {
    if (!email || !otp) {
      toast.error("Please enter your email and OTP");
      return rejectWithValue("Please enter your email and OTP");
    }

    if (otp.length !== 6) {
      toast.error("Please enter a valid 6-digit OTP");
      return rejectWithValue("Please enter a valid 6-digit OTP");
    }

    try {
      const result = await authService.verifyOtp(email, otp, type);

      const message = String(result?.message || "").toLowerCase();
      const statusCode = result?.statusCode || result?.status || 200;
      const isExplicitSuccess =
        result?.success === true ||
        statusCode === 200 ||
        result?.code === 200 ||
        result?.status === "success" ||
        message.includes("verified") ||
        message.includes("success");

      if (!isExplicitSuccess) {
        const friendlyMessage =
          "Invalid OTP. Please enter the 6-digit code sent to your email and try again.";
        toast.error(friendlyMessage);
        return rejectWithValue({
          message: friendlyMessage,
          statusCode: statusCode,
        });
      }

      toast.success("OTP verified successfully!");
      return { success: true, data: result, type: type };
    } catch (error) {
      const errorInfo = handleApiError(error);
      const statusCode =
        error?.response?.status || error?.response?.data?.statusCode || 400;
      const friendlyMessage =
        "Invalid OTP. Please enter the 6-digit code sent to your email and try again.";
      toast.error(friendlyMessage);
      return rejectWithValue({
        message: friendlyMessage,
        statusCode: statusCode,
      });
    }
  }
);

export const resetPassword = createAsyncThunk(
  "auth/resetPassword",
  async ({ email, newPassword, confirmPassword }, { rejectWithValue }) => {
    if (!email || !newPassword || !confirmPassword) {
      toast.error("Missing required information");
      return rejectWithValue("Missing required information");
    }

    if (newPassword !== confirmPassword) {
      toast.error("New password and confirm password do not match");
      return rejectWithValue("New password and confirm password do not match");
    }

    const passwordValidation = validatePassword(newPassword);
    if (!passwordValidation.isValid) {
      const errorMessages = Object.values(passwordValidation.errors).filter(
        Boolean
      );
      toast.error(errorMessages[0] || "Password does not meet requirements");
      return rejectWithValue(
        errorMessages[0] || "Password does not meet requirements"
      );
    }

    try {
      const result = await authService.resetPassword(
        email,
        newPassword,
        confirmPassword
      );
      toast.success("Password reset successfully!");
      return { success: true, data: result };
    } catch (error) {
      const errorInfo = handleApiError(error);
      toast.error(errorInfo.message || "Failed to reset password.");
      return rejectWithValue(errorInfo.message || "Failed to reset password");
    }
  }
);

export const resendOtp = createAsyncThunk(
  "auth/resendOtp",
  async (email, { rejectWithValue }) => {
    if (!email) {
      toast.error("Please enter your email address");
      return rejectWithValue("Please enter your email address");
    }

    try {
      const result = await authService.resendOtp(email);
      toast.success("OTP resent successfully!");
      return { success: true };
    } catch (error) {
      const errorInfo = handleApiError(error);
      toast.error(errorInfo.message || "Failed to resend OTP.");
      return rejectWithValue(errorInfo.message || "Failed to resend OTP");
    }
  }
);

export const logoutUser = createAsyncThunk(
  "auth/logout",
  async (_, { rejectWithValue }) => {
    try {
      const currentUser = authService.getCurrentUser();
      const email = currentUser?.email;

      if (email) {
        await authService.logout(email);
      } else {
        authService.clearAuthData();
      }

      toast.success("You’ve signed out. See you again soon!");
      return { success: true };
    } catch (error) {
      authService.clearAuthData();
      return rejectWithValue("Logout failed");
    }
  }
);

const getInitialAuthState = () => {
  const token = localStorage.getItem("token");
  const userData = localStorage.getItem("user");

  if (token && userData) {
    try {
      return {
        isAuthenticated: true,
        user: JSON.parse(userData),
        loading: false,
      };
    } catch (error) {
      localStorage.removeItem("token");
      localStorage.removeItem("user");
    }
  }

  return {
    isAuthenticated: false,
    user: null,
    loading: false,
  };
};

const authSlice = createSlice({
  name: "auth",
  initialState: getInitialAuthState(),
  reducers: {
    clearAuthError: (state) => {
      state.error = null;
    },
    setAuthFromToken: (state, action) => {
      // payload: { user, token }
      const { user, token } = action.payload || {};
      if (token) {
        try {
          authService.storeAuthData(token, user || {});
          state.isAuthenticated = true;
          state.user = user || null;
          state.error = null;
        } catch (e) {
          // no-op; fallback to initial state semantics
        }
      }
    },
  },
  extraReducers: (builder) => {
    builder
      // Login
      .addCase(loginUser.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(loginUser.fulfilled, (state, action) => {
        state.loading = false;
        state.isAuthenticated = true;
        state.user = action.payload.user;
        state.error = null;
      })
      .addCase(loginUser.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      })
      // Signup
      .addCase(signupUser.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(signupUser.fulfilled, (state) => {
        state.loading = false;
        state.error = null;
      })
      .addCase(signupUser.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      })
      // Forgot Password
      .addCase(forgotPassword.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(forgotPassword.fulfilled, (state) => {
        state.loading = false;
        state.error = null;
      })
      .addCase(forgotPassword.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      })
      // Verify OTP
      .addCase(verifyOtp.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(verifyOtp.fulfilled, (state, action) => {
        state.loading = false;
        state.error = null;
        // Only authenticate user if type is "verify" (signup/login), not "forgot_password"
        const type = action.payload?.type || "verify";
        if (type === "verify") {
          // If token is available in the response, mark user as authenticated
          const apiResponse = action.payload?.data || {};
          const responseData = apiResponse?.data || apiResponse;
          const token =
            responseData?.token ||
            responseData?.accessToken ||
            apiResponse?.token ||
            apiResponse?.accessToken;

          if (token) {
            // Extract user data from response
            const userData = authService.extractUserData(apiResponse);
            state.isAuthenticated = true;
            state.user = userData;
          }
        }
      })
      .addCase(verifyOtp.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      })
      // Reset Password
      .addCase(resetPassword.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(resetPassword.fulfilled, (state, action) => {
        state.loading = false;
        state.error = null;
        // If token is available in the response, mark user as authenticated
        const apiResponse = action.payload?.data || {};
        const responseData = apiResponse?.data || apiResponse;
        const token =
          responseData?.token ||
          responseData?.accessToken ||
          apiResponse?.token ||
          apiResponse?.accessToken;

        if (token) {
          // Extract user data from response
          const userData = authService.extractUserData(apiResponse);
          state.isAuthenticated = true;
          state.user = userData;
        }
      })
      .addCase(resetPassword.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      })
      // Resend OTP
      .addCase(resendOtp.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(resendOtp.fulfilled, (state) => {
        state.loading = false;
        state.error = null;
      })
      .addCase(resendOtp.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      })
      // Logout
      .addCase(logoutUser.pending, (state) => {
        state.loading = true;
      })
      .addCase(logoutUser.fulfilled, (state) => {
        state.loading = false;
        state.isAuthenticated = false;
        state.user = null;
        state.error = null;
      })
      .addCase(logoutUser.rejected, (state) => {
        state.loading = false;
        state.isAuthenticated = false;
        state.user = null;
      });
  },
});

export const { clearAuthError, setAuthFromToken } = authSlice.actions;
export default authSlice.reducer;
