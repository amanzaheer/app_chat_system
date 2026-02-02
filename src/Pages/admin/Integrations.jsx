import React, { useState, useEffect } from "react";
import { Copy, AlertTriangle, Loader2 } from "lucide-react";
import { toast } from "react-toastify";
import { merchantService } from "../../services/merchantService";
import authService from "../../services/authService";

const Integrations = () => {
  const [domain, setDomain] = useState("");
  const [token, setToken] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Fetch token and domain from API
  useEffect(() => {
    const fetchTokenAndDomain = async () => {
      try {
        setLoading(true);
        setError(null);

        // Get current user ID
        const currentUser = authService.getCurrentUser();
        const userId = currentUser?._id || currentUser?.id;

        if (!userId) {
          throw new Error("User ID not found. Please login again.");
        }

        // Call API to get token and domain
        const response = await merchantService.getTokenAndDomain(userId);

        // Extract domain and token from response
        // Response structure from merchantService (which returns response.data):
        // { success: true, message: "...", data: { chatDomain: "...", token: "..." }, statusCode: 200 }
        const responseData = response?.data || response;
        const fetchedDomain =
          responseData?.chatDomain ||
          responseData?.ChatDomain ||
          responseData?.domain ||
          responseData?.Domain ||
          "";
        const fetchedToken = responseData?.token || responseData?.Token || "";

        if (fetchedDomain && fetchedToken) {
          setDomain(fetchedDomain);
          setToken(fetchedToken);
        } else {
          console.error("Response structure:", response);
          console.error("Response data:", responseData);
          throw new Error("Token or domain not found in response");
        }
      } catch (err) {
        console.error("Error fetching token and domain:", err);
        setError(err.message || "Failed to fetch token and domain");
        toast.error(err.message || "Failed to load token and domain");
      } finally {
        setLoading(false);
      }
    };

    fetchTokenAndDomain();
  }, []);

  const handleCopyToken = async () => {
    try {
      await navigator.clipboard.writeText(token);
      toast.success("Token copied to clipboard!");
    } catch (err) {
      // Fallback for older browsers
      const textArea = document.createElement("textarea");
      textArea.value = token;
      textArea.style.position = "fixed";
      textArea.style.opacity = "0";
      document.body.appendChild(textArea);
      textArea.select();
      try {
        document.execCommand("copy");
        toast.success("Token copied to clipboard!");
      } catch (fallbackErr) {
        toast.error("Failed to copy token");
      }
      document.body.removeChild(textArea);
    }
  };

  return (
    <div className="min-h-screen sidebar-bg sidebar-text py-10 px-4 flex justify-center">
      <div className="w-full max-w-2xl">
        {/* Title */}
        <h1 className="text-3xl font-bold sidebar-text mb-2">Your Token</h1>
        <p className="text-sm sidebar-secondary-text mb-8">
          Copy your authentication token below
        </p>

        {/* Loading State */}
        {loading && (
          <div className="sidebar-card-bg sidebar-card-border border rounded-2xl shadow-lg p-8 flex items-center justify-center">
            <div className="flex flex-col items-center gap-3">
              <Loader2 className="w-6 h-6 animate-spin text-blue-600" />
              <p className="text-sm sidebar-secondary-text">
                Loading token and domain...
              </p>
            </div>
          </div>
        )}

        {/* Error State */}
        {error && !loading && (
          <div className="sidebar-card-bg sidebar-card-border border rounded-2xl shadow-lg p-8">
            <div className="flex items-start gap-3 p-4 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg">
              <AlertTriangle className="w-5 h-5 text-red-600 dark:text-red-500 flex-shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-medium sidebar-text text-red-600 dark:text-red-400">
                  Error loading data
                </p>
                <p className="text-sm sidebar-text mt-1">{error}</p>
              </div>
            </div>
          </div>
        )}

        {/* Form Card */}
        {!loading && !error && (
          <div className="sidebar-card-bg sidebar-card-border border rounded-2xl shadow-lg p-8 space-y-6">
            {/* Domain Field */}
            <div className="space-y-2">
              <label className="text-sm font-medium sidebar-text">Domain</label>
              <input
                type="text"
                value={domain}
                readOnly
                className="w-full px-4 py-2.5 rounded-lg border sidebar-border sidebar-bg sidebar-text focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
            </div>

            {/* Token Field */}
            <div className="space-y-2">
              <label className="text-sm font-medium sidebar-text">Token</label>
              <textarea
                value={token}
                readOnly
                rows={3}
                className="w-full px-4 py-2.5 rounded-lg border sidebar-border sidebar-bg sidebar-text focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent resize-none font-mono text-sm"
              />
            </div>

            {/* Copy Button */}
            <button
              onClick={handleCopyToken}
              className="w-full flex items-center justify-center gap-2 px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-lg transition-colors duration-200"
            >
              <Copy className="w-4 h-4" />
              Copy Token
            </button>

            {/* Security Warning */}
            <div className="flex items-start gap-3 p-4 bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-800 rounded-lg">
              <AlertTriangle className="w-5 h-5 text-yellow-600 dark:text-yellow-500 flex-shrink-0 mt-0.5" />
              <p className="text-sm sidebar-text">
                <span className="font-medium">Keep it secure:</span> Never share
                your token with anyone. Treat it like a password.
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default Integrations;
