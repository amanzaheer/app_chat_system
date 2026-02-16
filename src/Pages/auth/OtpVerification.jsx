import { useState, useMemo } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import OtpInput from "../../Components/ui/OtpInput";
import { useAuth } from "../../services";
import { validatePassword } from "../../services";
import { useTheme } from "../../store/useTheme";
import { Eye, EyeOff } from "lucide-react";
const OtpVerification = () => {
  const { darkMode } = useTheme();
  const location = useLocation();
  const navigate = useNavigate();
  const { verifyOtp, resetPassword, resendOtp, loading } = useAuth();
  const email = location.state?.email || "example@mail.com";
  const flowType = location.state?.type || "password-reset";
  const [otp, setOtp] = useState("");
  const [isOtpVerified, setIsOtpVerified] = useState(false);
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const passwordValidation = useMemo(
    () => validatePassword(newPassword),
    [newPassword]
  );
  const passwordIsValid = passwordValidation?.isValid || false;
  const passwordFirstError = useMemo(() => {
    const errs = Object.values(passwordValidation?.errors || {}).filter(
      Boolean
    );
    return errs[0] || null;
  }, [passwordValidation]);
  const passwordsMatch =
    newPassword && confirmPassword && newPassword === confirmPassword;

  const handleOtpSubmit = async (e) => {
    e.preventDefault();
    if (otp.length !== 6) {
      return;
    }
    const type = flowType === "password-reset" ? "forgot_password" : "verify";
    const result = await verifyOtp(email, otp, type);
    if (result?.statusCode === 200) {
      if (type === "verify" && result.token) {
        navigate("/", { replace: true });
      } else if (type === "verify" && !result.token) {
        navigate("/login", {
          replace: true,
          state: {
            message:
              "Account verified successfully! Please login with your credentials.",
          },
        });
      } else if (type === "forgot_password") {
        setIsOtpVerified(true);
      }
    }
  };

  const handlePasswordReset = async (e) => {
    e.preventDefault();

    if (!passwordIsValid || newPassword !== confirmPassword) return;

    await resetPassword(email, newPassword, confirmPassword);
  };

  const handleResendOtp = async () => {
    await resendOtp(email);
  };

  return (
    <div className="p-6 max-md:m-6 border shadow-xl rounded-lg sidebar-auth-bg sidebar-auth-border sidebar-auth-text">
      <div className="flex flex-col items-center justify-center">
        <div className="w-full py-6 text-center">
          <h1 className="text-3xl font-bold text-primary">
            {isOtpVerified ? "Reset Password" : "Verify OTP"}
          </h1>
          <p className="font-light sidebar-secondary-text">
            {isOtpVerified
              ? "Enter your new password"
              : flowType === "signup" || flowType === "login"
              ? "Please verify your email address with the OTP sent to your email"
              : "Enter the 6-digit code sent to your email"}
          </p>
          {(flowType === "signup" || flowType === "login") && (
            <p className="text-sm text-gray-600 mt-2">
              You must verify your email before you can login to your account.
            </p>
          )}
        </div>

        <div className="w-full mb-6">
          <label className="sidebar-auth-text">Email</label>
          <input
            type="email"
            value={email}
            readOnly
            className="w-full border-b-2 p-2 outline-none sidebar-auth-bg sidebar-auth-border sidebar-auth-text opacity-60 cursor-not-allowed"
          />
        </div>

        {!isOtpVerified ? (
          <form onSubmit={handleOtpSubmit} className="mt-6 w-full">
            <div className="flex flex-col mb-6">
              <label className="sidebar-auth-text mb-3">Enter OTP</label>
              <OtpInput
                value={otp}
                onChange={setOtp}
                length={6}
                disabled={loading}
              />
            </div>

            <button
              type="submit"
              disabled={loading || otp.length !== 6}
              className="w-full py-3 font-medium bg-primary text-white rounded hover:bg-primary/90 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {loading ? "Verifying..." : "Verify OTP"}
            </button>

            <div className="mt-4 text-center">
              <button
                type="button"
                onClick={handleResendOtp}
                disabled={loading}
                className="text-sm text-primary hover:underline disabled:opacity-50"
              >
                Didn't receive OTP? Resend
              </button>
            </div>
          </form>
        ) : flowType === "password-reset" ? (
          <form onSubmit={handlePasswordReset} className="mt-6 w-full">
            <div className="flex flex-col mb-6">
              <label className="sidebar-auth-text">New Password</label>
              <div className="relative">
                <input
                  type={showNewPassword ? "text" : "password"}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  required
                  placeholder="Enter new password"
                  className="w-full border-b-2 p-2 pr-10 outline-none sidebar-auth-bg sidebar-auth-border sidebar-auth-text sidebar-auth-placeholder"
                />
                <button
                  type="button"
                  onClick={() => setShowNewPassword(!showNewPassword)}
                  className="absolute right-2 top-1/2 transform -translate-y-1/2 text-gray-500 hover:text-gray-700"
                >
                  {showNewPassword ? <EyeOff size={20} /> : <Eye size={20} />}
                </button>
              </div>
              {newPassword ? (
                passwordIsValid ? (
                  <p className="text-sm text-green-600 mt-2">
                    Password looks good!
                  </p>
                ) : (
                  <p className="text-sm text-red-600 mt-2">
                    {passwordFirstError ||
                      "Password does not meet requirements"}
                  </p>
                )
              ) : null}
            </div>

            <div className="flex flex-col mb-6">
              <label className="sidebar-auth-text">Confirm Password</label>
              <div className="relative">
                <input
                  type={showConfirmPassword ? "text" : "password"}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  required
                  placeholder="Confirm new password"
                  className="w-full border-b-2 p-2 pr-10 outline-none sidebar-auth-bg sidebar-auth-border sidebar-auth-text sidebar-auth-placeholder"
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                  className="absolute right-2 top-1/2 transform -translate-y-1/2 text-gray-500 hover:text-gray-700"
                >
                  {showConfirmPassword ? (
                    <EyeOff size={20} />
                  ) : (
                    <Eye size={20} />
                  )}
                </button>
              </div>
              {/* Match validation */}
              {confirmPassword ? (
                passwordsMatch ? (
                  <p className="text-sm text-green-600 mt-2">
                    Confirmed, passwords match
                  </p>
                ) : (
                  <p className="text-sm text-red-600 mt-2">
                    Passwords must match
                  </p>
                )
              ) : null}
            </div>

            <button
              type="submit"
              disabled={
                loading ||
                !newPassword ||
                !confirmPassword ||
                !passwordIsValid ||
                !passwordsMatch
              }
              className="w-full py-3 font-medium bg-primary text-white rounded hover:bg-primary/90 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {loading ? "Resetting..." : "Reset Password"}
            </button>
          </form>
        ) : (
          <div className="mt-6 w-full text-center">
            <p className="text-green-600 mb-4">
              Account verified successfully! Redirecting to login...
            </p>
          </div>
        )}

        {flowType !== "signup" && flowType !== "login" && (
          <p className="mt-4 text-sm sidebar-secondary-text">
            Remember your password?{" "}
            <Link to="/login" className="text-primary underline">
              Login
            </Link>
          </p>
        )}
      </div>
    </div>
  );
};

export default OtpVerification;
