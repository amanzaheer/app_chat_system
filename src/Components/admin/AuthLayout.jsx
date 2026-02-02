import React from "react";
import { useTheme } from "../../store/useTheme";
import AuthHeader from "./AuthHeader";
import authBgImage from "../../assets/authBg2.png";

const AuthLayout = ({ children }) => {
  const { darkMode } = useTheme();

  return (
    <>
      <AuthHeader />
      <div
        className="relative flex items-center justify-center h-screen bg-cover bg-center bg-no-repeat"
        style={{
          backgroundImage: `url(${authBgImage})`,
        }}
      >
        <div
          className={`absolute inset-0 ${
            darkMode ? "bg-black opacity-80" : "bg-white opacity-85"
          }`}
        ></div>

        {/* ✅ Fix starts here */}
        <div className="relative z-10 w-full sm:max-w-xl px-4 mx-auto">
          {children}
        </div>
      </div>
    </>
  );
};

export default AuthLayout;
