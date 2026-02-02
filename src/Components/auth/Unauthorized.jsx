import { useNavigate } from "react-router-dom";
import { ShieldX, Home } from "lucide-react";

const Unauthorized = () => {
  const navigate = useNavigate();

  const handleGoToDashboard = () => {
    navigate("/", { replace: true });
  };

  return (
    <div className="flex items-center justify-center h-full w-full sidebar-bg">
      <div className="text-center px-4 py-8 max-w-md">
        {/* Icon */}
        <div className="flex justify-center mb-6">
          <div className="p-4 rounded-full bg-red-100 dark:bg-red-900/20">
            <ShieldX className="w-16 h-16 text-red-600 dark:text-red-400" />
          </div>
        </div>

        {/* Title */}
        <h1 className="text-3xl font-bold mb-3 sidebar-text">
          Unauthorized
        </h1>

        {/* Message */}
        <p className="text-lg sidebar-secondary-text mb-8">
          You don't have permission to access this page.
        </p>

        {/* Go to Dashboard Button */}
        <button
          onClick={handleGoToDashboard}
          className="inline-flex items-center gap-2 px-6 py-3 bg-primary text-white rounded-lg hover:bg-primary/90 transition-colors duration-200 font-medium shadow-lg hover:shadow-xl"
        >
          <Home className="w-5 h-5" />
          Go to Dashboard
        </button>
      </div>
    </div>
  );
};

export default Unauthorized;

