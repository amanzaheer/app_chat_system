// File: src/components/AuthHeader.jsx
import React, { useState, useEffect } from "react";
import { useTheme } from "../../store/useTheme";
import { Sun, Moon } from "lucide-react";
import { Link } from "react-router-dom";

const AuthHeader = () => {
  const { darkMode, toggleTheme } = useTheme();
  const [time, setTime] = useState(new Date());

  useEffect(() => {
    const timer = setInterval(() => setTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  return (
    <header
      className={`fixed top-0 left-0 w-full z-20 bg-transparent ${
        darkMode ? "text-white" : "text-gray-900"
      }`}
    >
      <div className="max-w-6xl mx-auto w-full flex justify-between items-center p-4">
        <Link to="/" className="text-xl font-bold">
          ReplyWay
        </Link>
        <div className="flex items-center space-x-4">
          <span className="font-mono">
            {time.toLocaleTimeString([], {
              hour: "2-digit",
              minute: "2-digit",
            })}
          </span>
          <button
            onClick={toggleTheme}
            className="p-2 rounded-full bg-gray-200 dark:bg-gray-700 hover:bg-gray-300 dark:hover:bg-gray-600"
          >
            {darkMode ? <Sun size={20} /> : <Moon size={20} />}
          </button>
        </div>
      </div>
    </header>
  );
};

export default AuthHeader;
