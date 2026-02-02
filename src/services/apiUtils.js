// API Utility Functions

// Handle API errors
export const handleApiError = (error) => {
  if (error.response) {
    // Server responded with error status
    const { status, data } = error.response;

    switch (status) {
      case 400:
        return {
          type: "validation_error",
          message: data.message || "Invalid request data",
          errors: data.errors || [],
        };
      case 401:
        return {
          type: "unauthorized",
          message: "You are not authorized to perform this action",
        };
      case 403:
        return {
          type: "forbidden",
          message: "Access denied",
        };
      case 404:
        return {
          type: "not_found",
          message: "Resource not found",
        };
      case 422:
        return {
          type: "validation_error",
          message: data.message || "Validation failed",
          errors: data.errors || [],
        };
      case 500:
        return {
          type: "server_error",
          message: "Internal server error",
        };
      default:
        return {
          type: "unknown_error",
          message: data.message || "An unexpected error occurred",
        };
    }
  } else if (error.request) {
    // Network error
    return {
      type: "network_error",
      message: "Network error. Please check your connection.",
    };
  } else {
    // Other error
    return {
      type: "unknown_error",
      message: error.message || "An unexpected error occurred",
    };
  }
};

// Format API response
export const formatApiResponse = (response) => {
  return {
    success: true,
    data: response.data,
    message: response.data.message || "Success",
    status: response.status,
  };
};

// Create query string from object
export const createQueryString = (params) => {
  if (!params || Object.keys(params).length === 0) return "";

  const queryParams = new URLSearchParams();

  Object.entries(params).forEach(([key, value]) => {
    if (value !== null && value !== undefined && value !== "") {
      queryParams.append(key, value);
    }
  });

  return queryParams.toString();
};

// Validate email format
export const validateEmail = (email) => {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email);
};

// Validate password strength
export const validatePassword = (password) => {
  const minLength = 8;
  const hasUpperCase = /[A-Z]/.test(password);
  const hasLowerCase = /[a-z]/.test(password);
  const hasNumbers = /\d/.test(password);
  const hasSpecialChar = /[!@#$%^&*(),.?":{}|<>]/.test(password);

  return {
    isValid:
      password.length >= minLength &&
      hasUpperCase &&
      hasLowerCase &&
      hasNumbers &&
      hasSpecialChar,
    errors: {
      length:
        password.length < minLength
          ? `Password must be at least ${minLength} characters`
          : null,
      uppercase: !hasUpperCase
        ? "Password must contain at least one uppercase letter"
        : null,
      lowercase: !hasLowerCase
        ? "Password must contain at least one lowercase letter"
        : null,
      numbers: !hasNumbers ? "Password must contain at least one number" : null,
      special: !hasSpecialChar
        ? "Password must contain at least one special character"
        : null,
    },
  };
};

// Format date for API
export const formatDateForApi = (date) => {
  if (!date) return null;

  if (date instanceof Date) {
    return date.toISOString();
  }

  return new Date(date).toISOString();
};

// Parse API date
export const parseApiDate = (dateString) => {
  if (!dateString) return null;
  return new Date(dateString);
};

// Debounce function for API calls
export const debounce = (func, wait) => {
  let timeout;
  return function executedFunction(...args) {
    const later = () => {
      clearTimeout(timeout);
      func(...args);
    };
    clearTimeout(timeout);
    timeout = setTimeout(later, wait);
  };
};

// Retry function for failed API calls
export const retryApiCall = async (apiCall, maxRetries = 3, delay = 1000) => {
  for (let i = 0; i < maxRetries; i++) {
    try {
      return await apiCall();
    } catch (error) {
      if (i === maxRetries - 1) throw error;

      // Wait before retrying
      await new Promise((resolve) => setTimeout(resolve, delay * (i + 1)));
    }
  }
};
