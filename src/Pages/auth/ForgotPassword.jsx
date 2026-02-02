import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../../services";
import { EMAIL_REGEX } from "../../utils/emailRegex";
import { useTheme } from "../../store/useTheme";

const ForgotPassword = () => {
  const { darkMode } = useTheme();
  const navigate = useNavigate();
  const { forgotPassword, loading } = useAuth();
  const [email, setEmail] = useState("");
  const [emailTouched, setEmailTouched] = useState(false);
  const [emailError, setEmailError] = useState("");

  const validateEmail = (value) => {
    if (!value) return "Email is required";
    if (!EMAIL_REGEX.test(value)) return "Please enter a valid email address";
    return "";
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const err = validateEmail(email);
    setEmailTouched(true);
    setEmailError(err);
    if (err) return;
    const result = await forgotPassword(email);

    if (result.success) {
      // Navigate to OTP verification page with email
      navigate("/otp-verification", { replace: true, state: { email } });
    }
  };

  return (
    <div className="p-6 max-md:m-6 border shadow-xl rounded-lg sidebar-auth-bg sidebar-auth-border sidebar-auth-text">
      <div className="flex flex-col items-center justify-center">
        <div className="w-full py-6 text-center">
          <h1 className="text-3xl font-bold text-primary">Reset Password</h1>
          <p className="font-light sidebar-secondary-text">
            Enter your email to receive OTP
          </p>
        </div>
        <form onSubmit={handleSubmit} className="mt-6 w-full">
          <div className="flex flex-col mb-6">
            <label className="sidebar-auth-text">Email</label>
            <input
              value={email}
              onChange={(e) => {
                const v = e.target.value;
                setEmail(v);
                if (emailTouched) setEmailError(validateEmail(v));
              }}
              onBlur={() => {
                setEmailTouched(true);
                setEmailError(validateEmail(email));
              }}
              placeholder="example@mail.com"
              className="border-b-2 p-2 outline-none sidebar-auth-bg sidebar-auth-border sidebar-auth-text sidebar-auth-placeholder"
            />
            {emailTouched && emailError && (
              <div className="text-red-500 text-sm mt-1 flex items-center">
                <span className="w-2 h-2 bg-red-500 rounded-full mr-2"></span>
                {emailError}
              </div>
            )}
            {emailTouched && !emailError && email && (
              <div className="text-green-500 text-sm mt-1 flex items-center">
                <span className="w-2 h-2 bg-green-500 rounded-full mr-2"></span>
                Email looks good!
              </div>
            )}
          </div>
          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 font-medium bg-primary text-white rounded hover:bg-primary/90 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {loading ? "Sending..." : "Send OTP"}
          </button>
        </form>
        <p className="mt-4 text-sm sidebar-secondary-text">
          Remember your password?{" "}
          <Link to="/login" className="text-primary underline">
            Login
          </Link>
        </p>
      </div>
    </div>
  );
};

export default ForgotPassword;
