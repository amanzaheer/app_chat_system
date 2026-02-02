import { useCallback } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { useAppDispatch, useAppSelector } from "./hooks";
import {
  loginUser,
  signupUser,
  forgotPassword,
  verifyOtp,
  resetPassword,
  resendOtp,
  logoutUser,
} from "./slices/authSlice";
import globalSocketManager from "../services/globalSocketManager";
import { useVerificationDialog } from "../contexts/VerificationDialogContext";

export const useAuth = () => {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const location = useLocation();
  const { openDialog } = useVerificationDialog();

  const { isAuthenticated, user, loading, error } = useAppSelector(
    (state) => state.auth
  );

  const login = useCallback(
    async (credentials) => {
      // Pre-clear localStorage and sessionStorage before a new login flow, but preserve theme only
      try {
        const preservedTheme = localStorage.getItem("theme");
        const preservedThemeStorage = localStorage.getItem("theme-storage");
        localStorage.clear();
        sessionStorage.clear(); // Clear old session data to prevent previous user data from persisting
        if (preservedTheme !== null)
          localStorage.setItem("theme", preservedTheme);
        if (preservedThemeStorage !== null)
          localStorage.setItem("theme-storage", preservedThemeStorage);
      } catch {}

      const result = await dispatch(loginUser(credentials));

      if (loginUser.fulfilled.match(result)) {
        // Get token from result payload or localStorage
        const token = result.payload?.token || localStorage.getItem("token");

        // Send token to parent window if application is in iframe
        if (token) {
          try {
            if (window.self !== window.top) {
              // Application is running in an iframe
              window.parent.postMessage(
                {
                  type: "CHILD_TO_PARENT",
                  payload: {
                    userToken: token,
                  },
                },
                "*"
              );
            }
          } catch (error) {
            // Silently fail if postMessage fails (e.g., cross-origin restrictions)
            console.warn("Failed to send token to parent window:", error);
          }
        }

        try {
          // Initialize global socket connection after successful login
          await globalSocketManager.initializeSocketConnection();
        } catch (error) {
          // Don't fail login if socket connection fails, but log the error
        }

        // Redirect to the original requested page or dashboard
        const from = location.state?.from || "/";
        navigate(from, { replace: true });
        return { success: true };
      }

      // Check if it's an unverified account error
      if (
        loginUser.rejected.match(result) &&
        result.payload === "Account not verified"
      ) {
        // Handle unverified account - show verification dialog
        const { toast } = await import("react-toastify");
        const { authService } = await import("../services/authService");

        const email = credentials.email;

        // Create handlers for the verification dialog
        const handleVerifyClick = async () => {
          try {
            // Call the resend verification API
            await authService.resendVerificationEmail(email);

            // Show success message
            toast.success("Verification email sent successfully!");

            // Navigate to OTP verification page
            navigate("/otp-verification", {
              replace: true,
              state: {
                email: email,
                type: "login", // To distinguish from signup flow
              },
            });
          } catch (error) {
            toast.error(
              "Failed to resend verification email. Please try again."
            );
          }
        };

        const handleDismiss = () => {
          // Dialog will be closed by the context
        };

        // Open the verification dialog
        openDialog(email, handleVerifyClick, handleDismiss);
      }

      return { success: false };
    },
    [dispatch, navigate, location.state, openDialog]
  );

  const signup = useCallback(
    async (userData) => {
      const result = await dispatch(signupUser(userData));

      if (signupUser.fulfilled.match(result)) {
        // Redirect to OTP verification page with email
        navigate("/otp-verification", {
          replace: true,
          state: {
            email: userData.email,
            type: "signup", // To distinguish from password reset flow
          },
        });
        return { success: true };
      }

      return { success: false };
    },
    [dispatch, navigate]
  );

  const forgotPasswordHandler = useCallback(
    async (email) => {
      const result = await dispatch(forgotPassword(email));
      return { success: forgotPassword.fulfilled.match(result) };
    },
    [dispatch]
  );

  const verifyOtpHandler = useCallback(
    async (email, otp, type = "verify") => {
      const result = await dispatch(verifyOtp({ email, otp, type }));

      if (verifyOtp.fulfilled.match(result)) {
        // Extract token and user data from the response
        // result.payload is { success: true, data: result }
        // result.data is the API response: { message, data: { token, email, _id, role, ... }, statusCode }
        const apiResponse = result.payload?.data || {};
        const responseData = apiResponse?.data || apiResponse;

        const token =
          responseData?.token ||
          responseData?.accessToken ||
          apiResponse?.token ||
          apiResponse?.accessToken ||
          localStorage.getItem("token");

        // Only authenticate user if type is "verify" (signup/login), not "forgot_password"
        // For forgot_password, authentication happens after password reset
        if (token && type === "verify") {
          // Extract user data from response
          const { authService } = await import("../services/authService");
          const userData = authService.extractUserData(apiResponse);

          // Clear stale localStorage first (preserve theme only), then set fresh auth data
          try {
            const preservedTheme = localStorage.getItem("theme");
            const preservedThemeStorage = localStorage.getItem("theme-storage");
            localStorage.clear();
            if (preservedTheme !== null)
              localStorage.setItem("theme", preservedTheme);
            if (preservedThemeStorage !== null)
              localStorage.setItem("theme-storage", preservedThemeStorage);
          } catch {}

          // Store authentication data
          authService.storeAuthData(token, userData);

          // Send token to parent window if application is in iframe
          try {
            if (window.self !== window.top) {
              // Application is running in an iframe
              window.parent.postMessage(
                {
                  type: "CHILD_TO_PARENT",
                  payload: {
                    userToken: token,
                  },
                },
                "*"
              );
            }
          } catch (error) {
            // Silently fail if postMessage fails (e.g., cross-origin restrictions)
            console.warn("Failed to send token to parent window:", error);
          }

          // Initialize global socket connection after successful OTP verification
          try {
            await globalSocketManager.initializeSocketConnection();
          } catch (error) {
            // Don't fail OTP verification if socket connection fails
            console.warn("Failed to initialize socket connection:", error);
          }
        }

        // Extract status code from API response
        const statusCode =
          apiResponse?.statusCode || apiResponse?.status || 200;

        return {
          success: true,
          data: responseData,
          token: type === "verify" ? token : null, // Only return token for verify type
          statusCode: statusCode,
        };
      }

      // If verification failed (rejected), extract status code from error
      // result.payload contains the rejected value from rejectWithValue
      let statusCode = 400; // Default to 400 if we can't determine

      if (result.payload) {
        // Check if payload is an object with statusCode, or just a string message
        if (typeof result.payload === "object" && result.payload.statusCode) {
          statusCode = result.payload.statusCode;
        } else {
          // If payload is just a string, try to get status code from error response
          statusCode =
            result.error?.response?.status ||
            result.error?.response?.data?.statusCode ||
            400;
        }
      } else if (result.error) {
        statusCode =
          result.error?.response?.status ||
          result.error?.response?.data?.statusCode ||
          400;
      }

      return {
        success: false,
        data: null,
        statusCode: statusCode,
      };
    },
    [dispatch]
  );

  const resetPasswordHandler = useCallback(
    async (email, newPassword, confirmPassword) => {
      const result = await dispatch(
        resetPassword({ email, newPassword, confirmPassword })
      );

      if (resetPassword.fulfilled.match(result)) {
        // Extract token and user data from the response if available
        const apiResponse = result.payload?.data || {};
        const responseData = apiResponse?.data || apiResponse;

        const token =
          responseData?.token ||
          responseData?.accessToken ||
          apiResponse?.token ||
          apiResponse?.accessToken;

        // If token is available, authenticate user and redirect to dashboard
        if (token) {
          const { authService } = await import("../services/authService");
          const userData = authService.extractUserData(apiResponse);

          // Clear stale localStorage first (preserve theme only), then set fresh auth data
          try {
            const preservedTheme = localStorage.getItem("theme");
            const preservedThemeStorage = localStorage.getItem("theme-storage");
            localStorage.clear();
            if (preservedTheme !== null)
              localStorage.setItem("theme", preservedTheme);
            if (preservedThemeStorage !== null)
              localStorage.setItem("theme-storage", preservedThemeStorage);
          } catch {}

          // Store authentication data
          authService.storeAuthData(token, userData);

          // Send token to parent window if application is in iframe
          try {
            if (window.self !== window.top) {
              window.parent.postMessage(
                {
                  type: "CHILD_TO_PARENT",
                  payload: {
                    userToken: token,
                  },
                },
                "*"
              );
            }
          } catch (error) {
            console.warn("Failed to send token to parent window:", error);
          }

          // Initialize global socket connection
          try {
            await globalSocketManager.initializeSocketConnection();
          } catch (error) {
            console.warn("Failed to initialize socket connection:", error);
          }

          // Redirect to dashboard/home
          navigate("/", { replace: true });
        } else {
          // No token - redirect to login page
          navigate("/login", {
            state: {
              message:
                "Password reset successfully! Please login with your new password.",
            },
          });
        }
        return { success: true };
      }

      // If password reset failed, redirect to login
      navigate("/login", { replace: true });
      return { success: false };
    },
    [dispatch, navigate]
  );

  const resendOtpHandler = useCallback(
    async (email) => {
      const result = await dispatch(resendOtp(email));
      return { success: resendOtp.fulfilled.match(result) };
    },
    [dispatch]
  );

  const logout = useCallback(async () => {
    try {
      // Cleanup global socket connection
      globalSocketManager.cleanup();
    } catch (error) {}

    await dispatch(logoutUser());
    navigate("/login", { replace: true });
  }, [dispatch, navigate]);

  const getCurrentUser = useCallback(() => {
    return user;
  }, [user]);

  return {
    isAuthenticated,
    user,
    loading,
    error,
    login,
    signup,
    forgotPassword: forgotPasswordHandler,
    verifyOtp: verifyOtpHandler,
    resetPassword: resetPasswordHandler,
    resendOtp: resendOtpHandler,
    logout,
    getCurrentUser,
  };
};
