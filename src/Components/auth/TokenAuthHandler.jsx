import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useAppDispatch, useAppSelector } from "../../store/hooks";
import { authService } from "../../services";
import { setAuthFromToken } from "../../store/slices/authSlice";
import globalSocketManager from "../../services/globalSocketManager";
import { Loader2 } from "lucide-react";

const TokenAuthHandler = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const dispatch = useAppDispatch();
  const { isAuthenticated } = useAppSelector((state) => state.auth);
  const [isProcessing, setIsProcessing] = useState(false);

  useEffect(() => {
    // Only process if a token is present in URL
    const token = authService.extractTokenFromUrl();
    if (!token || isProcessing) return;

    // If already authenticated, just clean URL and continue
    // if (isAuthenticated) {
    //   cleanUrl();
    //   return;
    // }

    const authenticateWithToken = async () => {
      setIsProcessing(true);

      try {
        // Step 1: Authenticate with token (decode JWT to get userId)
        const result = authService.authenticateWithToken(token);
        if (!result.success) {
          // Token is invalid - redirect to login
          cleanUrl();
          setIsProcessing(false); // Stop loader on error
          navigate("/login", { replace: true });
          return;
        }

        // Step 2: Get userId from decoded token or user data
        const userId = result.user?._id || result.user?.id;
        if (!userId) {
          console.error("User ID not found in token");
          cleanUrl();
          setIsProcessing(false); // Stop loader on error
          navigate("/login", { replace: true });
          return;
        }

        // Step 3: Fetch complete user data from user API (including roleId.type)
        const userDataResult = await authService.fetchUserDataFromAPI(userId);

        if (userDataResult.success && userDataResult.user) {
          // Step 4: Store complete user data with role in Redux and localStorage
          dispatch(setAuthFromToken({ user: userDataResult.user, token }));

          // Wait for token to be stored in localStorage before stopping loader
          // setAuthFromToken calls storeAuthData synchronously, so check immediately
          const checkTokenStored = () => {
            const storedToken = localStorage.getItem("token");
            if (storedToken === token) {
              setIsProcessing(false); // Stop loader when token is stored
            } else {
              // Retry after a short delay if token not yet stored (shouldn't happen, but safety check)
              setTimeout(checkTokenStored, 50);
            }
          };
          // Use setTimeout to ensure React has processed the dispatch
          setTimeout(checkTokenStored, 0);

          // Initialize any global sockets after auth
          try {
            globalSocketManager.initializeSocketConnection();
          } catch (_) {
            // Socket initialization failure shouldn't block token auth
          }

          // Clean token from URL
          cleanUrl();

          // Navigate to home page (Dashboard)
          navigate("/", { replace: true });
        } else {
          // Failed to fetch user data - redirect to login
          console.error("Failed to fetch user data:", userDataResult.error);
          cleanUrl();
          setIsProcessing(false); // Stop loader on error
          navigate("/login", { replace: true });
        }
      } catch (error) {
        console.error("Token authentication error:", error);
        cleanUrl();
        setIsProcessing(false); // Stop loader on error
        navigate("/login", { replace: true });
      }
    };

    authenticateWithToken();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.search, location.hash, isAuthenticated, isProcessing]);

  const cleanUrl = () => {
    try {
      const url = new URL(window.location.href);
      // Remove token from both search and hash variants
      url.searchParams.delete("token");

      if (url.hash.includes("?")) {
        const [hashPath, hashQuery] = url.hash.split("?");
        const params = new URLSearchParams(hashQuery || "");
        params.delete("token");
        const newHash = params.toString()
          ? `${hashPath}?${params.toString()}`
          : hashPath;
        url.hash = newHash;
      }

      window.history.replaceState({}, "", url.toString());
    } catch (_) {
      // URL manipulation failed, continue silently
    }
  };

  // Show loader overlay when processing token authentication
  if (isProcessing) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-white dark:bg-gray-900">
        <div className="text-center">
          <Loader2 className="w-12 h-12 animate-spin text-primary mx-auto mb-4" />
          <p className="text-lg font-semibold sidebar-text">
            Authenticating...
          </p>
          <p className="text-sm sidebar-secondary-text mt-2">
            Please wait while we verify your token
          </p>
        </div>
      </div>
    );
  }

  return null; // No UI changes when not processing
};

export default TokenAuthHandler;
