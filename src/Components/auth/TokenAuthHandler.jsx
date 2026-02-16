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
    const token = authService.extractTokenFromUrl();
    if (!token || isProcessing) return;
    const authenticateWithToken = async () => {
      setIsProcessing(true);
      try {
        
        const result = authService.authenticateWithToken(token);
        if (!result.success) {
          
          cleanUrl();
          setIsProcessing(false); 
          navigate("/login", { replace: true });
          return;
        }

      
        const userId = result.user?._id || result.user?.id;
        if (!userId) {
          console.error("User ID not found in token");
          cleanUrl();
          setIsProcessing(false); 
          navigate("/login", { replace: true });
          return;
        }

        
        const userDataResult = await authService.fetchUserDataFromAPI(userId);
        if (userDataResult.success && userDataResult.user) {
          
          dispatch(setAuthFromToken({ user: userDataResult.user, token }));

    
      
          const checkTokenStored = () => {
            const storedToken = localStorage.getItem("token");
            if (storedToken === token) {
              setIsProcessing(false); 
            } else {
            
              setTimeout(checkTokenStored, 50);
            }
          };
          
          setTimeout(checkTokenStored, 0);

      
          try {
            globalSocketManager.initializeSocketConnection();
          } catch (_) {
            
          }

          
          cleanUrl();

        
          navigate("/", { replace: true });
        } else {

          console.error("Failed to fetch user data:", userDataResult.error);
          cleanUrl();
          setIsProcessing(false); 
          navigate("/login", { replace: true });
        }
      } catch (error) {
        console.error("Token authentication error:", error);
        cleanUrl();
        setIsProcessing(false); 
        navigate("/login", { replace: true });
      }
    };

    authenticateWithToken();
  }, [location.search, location.hash, isAuthenticated, isProcessing]);

  const cleanUrl = () => {
    try {
      const url = new URL(window.location.href);
    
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
  
    }
  };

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

  return null; 
};
export default TokenAuthHandler;
