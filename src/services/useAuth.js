import { useState, useCallback } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { toast } from "react-toastify";
import {
  authService,
  handleApiError,
  validateEmail,
  validatePassword,
} from "./index";

export const useAuth = () => {
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();

  // Login handler
  const login = useCallback(
    async (credentials) => {
      const { email, password } = credentials;

      // Validation
      if (!email || !password) {
        toast.error("Please fill in all fields");
        return { success: false };
      }

      if (!validateEmail(email)) {
        toast.error("Please enter a valid email address");
        return { success: false };
      }

      setLoading(true);

      try {
        const result = await authService.login({ email, password });

        const token = authService.extractToken(result);
        const userData = authService.extractUserData(result);

        if (token) {
          // Clear stale localStorage and sessionStorage first (preserve theme only), then set fresh auth data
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

          toast.success("Signed in successfully. Let's get started");

          // Redirect to the original requested page or dashboard
          const from = location.state?.from || "/";
          navigate(from, { replace: true });
          return { success: true };
        } else {
          toast.error("Login failed. Please check your credentials.");
          return { success: false };
        }
      } catch (error) {
        const errorInfo = handleApiError(error);

        // Handle unverified user case
        if (
          error.response?.status === 401 &&
          error.response?.data?.error?.requiresVerification
        ) {
          const email = error.response.data.error.email;
          toast.warning(
            "Account not verified. A new verification email has been sent."
          );

          // Redirect to OTP verification page with email and login flow type
          navigate("/otp-verification", {
            replace: true,
            state: {
              email: email,
              type: "login", // To distinguish from signup flow
            },
          });
          return { success: false };
        }

        if (error.response?.status === 401 || error.response?.status === 400) {
          toast.error(
            "Login failed,please make sure your email and password are correct"
          );
        } else if (error.response?.status === 422) {
          toast.error(
            error.response.data?.message || "Please check your input."
          );
        } else if (error.response?.status >= 500) {
          toast.error("Server error. Please try again later.");
        } else if (errorInfo.type === "network_error") {
          toast.error("Network error. Please check your connection.");
        } else {
          toast.error(errorInfo.message || "Login failed. Please try again.");
        }

        return { success: false };
      } finally {
        setLoading(false);
      }
    },
    [navigate, location.state]
  );

  // Signup handler
  const signup = useCallback(
    async (userData) => {
      const { firstName, lastName, email, password, confirmPassword } =
        userData;

      // Validation
      if (!firstName || !lastName || !email || !password || !confirmPassword) {
        toast.error("Please fill in all fields");
        return { success: false };
      }

      if (!validateEmail(email)) {
        toast.error("Please enter a valid email address");
        return { success: false };
      }

      const passwordValidation = validatePassword(password);
      if (!passwordValidation.isValid) {
        const errorMessages = Object.values(passwordValidation.errors).filter(
          Boolean
        );
        toast.error(errorMessages[0] || "Password does not meet requirements");
        return { success: false };
      }

      if (password !== confirmPassword) {
        toast.error("Passwords do not match");
        return { success: false };
      }

      setLoading(true);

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
          toast.success("Account created successfully! Please login.");
          navigate("/login", {
            replace: true,
          });
          return { success: true };
        } else {
          toast.error("Signup failed. Please try again.");
          return { success: false };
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

        return { success: false };
      } finally {
        setLoading(false);
      }
    },
    [navigate]
  );

  // Forgot password handler
  const forgotPassword = useCallback(async (email) => {
    if (!email) {
      toast.error("Please enter your email address");
      return { success: false };
    }

    if (!validateEmail(email)) {
      toast.error("Please enter a valid email address");
      return { success: false };
    }

    setLoading(true);

    try {
      const result = await authService.forgotPassword(email);
      toast.success("OTP sent successfully to your email!");
      return { success: true };
    } catch (error) {
      // Provide a friendly message for unknown emails or unauthorized
      const status = error?.response?.status;
      if (status === 404 || status === 401) {
        toast.error(
          "No account found with that email. Please verify or create a new one"
        );
        return { success: false };
      }

      const errorInfo = handleApiError(error);
      toast.error(errorInfo.message || "Failed to send OTP. Please try again.");
      return { success: false };
    } finally {
      setLoading(false);
    }
  }, []);

  // Verify OTP handler
  const verifyOtp = useCallback(async (email, otp) => {
    if (!email || !otp) {
      toast.error("Please enter your email and OTP");
      return { success: false };
    }

    if (otp.length !== 6) {
      toast.error("Please enter a valid 6-digit OTP");
      return { success: false };
    }

    setLoading(true);

    try {
      const result = await authService.verifyOtp(email, otp);

      // Be defensive about backend shapes; only treat as success when it clearly is
      const message = String(result?.message || "").toLowerCase();
      const isExplicitSuccess =
        result?.success === true ||
        result?.status === 200 ||
        result?.code === 200 ||
        result?.status === "success" ||
        message.includes("verified") ||
        message.includes("success");

      if (!isExplicitSuccess) {
        // Stay on the page and show a professional error (override backend text)
        toast.error(
          "Invalid OTP. Please enter the 6-digit code sent to your email and try again."
        );
        return { success: false };
      }

      toast.success("OTP verified successfully!");
      return { success: true, data: result };
    } catch (error) {
      const errorInfo = handleApiError(error);
      // Always show our friendly message for OTP errors
      toast.error(
        "Invalid OTP. Please enter the 6-digit code sent to your email and try again."
      );
      return { success: false };
    } finally {
      setLoading(false);
    }
  }, []);

  // Reset password handler
  const resetPassword = useCallback(
    async (email, newPassword, confirmPassword) => {
      if (!email || !newPassword || !confirmPassword) {
        toast.error("Missing required information");
        return { success: false };
      }

      if (newPassword !== confirmPassword) {
        toast.error("New password and confirm password do not match");
        return { success: false };
      }

      const passwordValidation = validatePassword(newPassword);
      if (!passwordValidation.isValid) {
        const errorMessages = Object.values(passwordValidation.errors).filter(
          Boolean
        );
        toast.error(errorMessages[0] || "Password does not meet requirements");
        return { success: false };
      }

      setLoading(true);

      try {
        const result = await authService.resetPassword(
          email,
          newPassword,
          confirmPassword
        );
        toast.success("Password reset successfully!");
        navigate("/login", {
          replace: true,
          state: {
            message:
              "Password reset successfully! Please login with your new password.",
          },
        });
        return { success: true };
      } catch (error) {
        const errorInfo = handleApiError(error);
        toast.error(errorInfo.message || "Failed to reset password.");
        return { success: false };
      } finally {
        setLoading(false);
      }
    },
    [navigate]
  );

  // Change password handler
  const changePassword = useCallback(
    async (email, currentPassword, newPassword, confirmPassword) => {
      if (!email || !currentPassword || !newPassword || !confirmPassword) {
        toast.error("Please fill in all fields");
        return { success: false };
      }

      if (newPassword !== confirmPassword) {
        toast.error("New password and confirm password do not match");
        return { success: false };
      }

      const passwordValidation = validatePassword(newPassword);
      if (!passwordValidation.isValid) {
        const errorMessages = Object.values(passwordValidation.errors).filter(
          Boolean
        );
        toast.error(errorMessages[0] || "Password does not meet requirements");
        return { success: false };
      }

      setLoading(true);

      try {
        const result = await authService.changePassword(
          email,
          currentPassword,
          newPassword,
          confirmPassword
        );
        toast.success("Password changed successfully!");
        return { success: true };
      } catch (error) {
        const errorInfo = handleApiError(error);
        toast.error(errorInfo.message || "Failed to change password.");
        return { success: false };
      } finally {
        setLoading(false);
      }
    },
    []
  );

  // Resend OTP handler
  const resendOtp = useCallback(async (email) => {
    if (!email) {
      toast.error("Please enter your email address");
      return { success: false };
    }

    setLoading(true);

    try {
      const result = await authService.resendOtp(email);
      toast.success("OTP resent successfully!");
      return { success: true };
    } catch (error) {
      const errorInfo = handleApiError(error);
      toast.error(errorInfo.message || "Failed to resend OTP.");
      return { success: false };
    } finally {
      setLoading(false);
    }
  }, []);

  // Logout handler
  const logout = useCallback(async () => {
    try {
      // Get current user email for logout API
      const currentUser = authService.getCurrentUser();
      const email = currentUser?.email;

      if (email) {
        await authService.logout(email);
      } else {
        // If no email found, just clear local storage
        authService.clearAuthData();
      }

      toast.success("You’ve signed out. See you again soon!");
      navigate("/login", { replace: true });
    } catch (error) {
      // Even if API fails, clear local storage and redirect
      authService.clearAuthData();
      navigate("/login", { replace: true });
    }
  }, [navigate]);

  // Check authentication status
  const isAuthenticated = useCallback(() => {
    return authService.isAuthenticated();
  }, []);

  // Get current user
  const getCurrentUser = useCallback(() => {
    return authService.getCurrentUser();
  }, []);

  return {
    loading,
    login,
    signup,
    forgotPassword,
    verifyOtp,
    resetPassword,
    changePassword,
    resendOtp,
    logout,
    isAuthenticated,
    getCurrentUser,
  };
};
