import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../../services";
import { useTheme } from "../../store/useTheme";
import { Eye, EyeOff } from "lucide-react";
import { Formik, Form, Field } from "formik";
import * as Yup from "yup";
import { EMAIL_REGEX } from "../../utils/emailRegex";

const Login = () => {
  const { darkMode } = useTheme();
  const location = useLocation();
  const navigate = useNavigate();
  const { login, loading, isAuthenticated } = useAuth();
  const [showPassword, setShowPassword] = useState(false);

  // Validation schema
  const LoginSchema = Yup.object().shape({
    email: Yup.string()
      .matches(EMAIL_REGEX, "Please enter a valid email address")
      .required("Email is required"),
    password: Yup.string()
      .min(6, "Password must be at least 6 characters")
      .required("Password is required"),
  });

  useEffect(() => {
    // Check if user is already logged in
    if (isAuthenticated) {
      navigate("/", { replace: true });
      return;
    }

    // Check for success message from OTP verification
    if (location.state?.message) {
      // You can add a toast notification here if needed
    }
  }, [navigate, isAuthenticated, location.state]);

  const handleSubmit = async (values, { setSubmitting }) => {
    const result = await login(values);
    setSubmitting(false);
    // The login function will handle navigation automatically
    // No need to do anything here as the useAuth hook manages the flow
  };

  return (
    <div className="p-6 max-md:m-6 border shadow-xl rounded-lg sidebar-auth-bg sidebar-auth-border sidebar-auth-text">
      <div className="flex flex-col items-center justify-center">
        <div className="w-full py-6 text-center">
          <h1 className="text-3xl font-bold">
            <span className="text-primary">Reply</span> way
          </h1>
          <p className="font-light sidebar-secondary-text">
            Enter your credentials to Login
          </p>
        </div>

        <Formik
          initialValues={{ email: "", password: "" }}
          validationSchema={LoginSchema}
          onSubmit={handleSubmit}
        >
          {({
            values,
            errors,
            touched,
            handleChange,
            handleBlur,
            isSubmitting,
            setFieldValue,
          }) => (
            <Form className="mt-6 w-full sm:max-w-md">
              <div className="flex flex-col mb-6">
                <label className="sidebar-auth-text">Email</label>
                <Field
                  name="email"
                  type="email"
                  placeholder="admin@example.com"
                  onChange={handleChange}
                  onBlur={handleBlur}
                  value={values.email}
                  className={`border-b-2 p-2 outline-none sidebar-auth-bg sidebar-auth-border sidebar-auth-text sidebar-auth-placeholder w-full transition-colors ${
                    touched.email && errors.email
                      ? "border-red-500 focus:border-red-500"
                      : touched.email && !errors.email
                      ? "border-green-500 focus:border-green-500"
                      : "border-gray-300 focus:border-primary"
                  }`}
                />
                {touched.email && errors.email && (
                  <div className="text-red-500 text-sm mt-1 flex items-center">
                    <span className="w-2 h-2 bg-red-500 rounded-full mr-2"></span>
                    {errors.email}
                  </div>
                )}
                {touched.email && !errors.email && (
                  <div className="text-green-500 text-sm mt-1 flex items-center">
                    <span className="w-2 h-2 bg-green-500 rounded-full mr-2"></span>
                    Email looks good!
                  </div>
                )}
              </div>

              <div className="flex flex-col mb-6">
                <label className="sidebar-auth-text">Password</label>
                <div className="relative">
                  <Field
                    name="password"
                    type={showPassword ? "text" : "password"}
                    placeholder="********"
                    onChange={handleChange}
                    onBlur={handleBlur}
                    value={values.password}
                    className={`border-b-2 p-2 pr-10 outline-none sidebar-auth-bg sidebar-auth-border sidebar-auth-text sidebar-auth-placeholder w-full transition-colors ${
                      touched.password && errors.password
                        ? "border-red-500 focus:border-red-500"
                        : touched.password && !errors.password
                        ? "border-green-500 focus:border-green-500"
                        : "border-gray-300 focus:border-primary"
                    }`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-2 top-1/2 transform -translate-y-1/2 text-gray-500 hover:text-gray-700 dark:hover:text-gray-300 transition-colors"
                  >
                    {showPassword ? <EyeOff size={20} /> : <Eye size={20} />}
                  </button>
                </div>
                {touched.password && errors.password && (
                  <div className="text-red-500 text-sm mt-1 flex items-center">
                    <span className="w-2 h-2 bg-red-500 rounded-full mr-2"></span>
                    {errors.password}
                  </div>
                )}
                {touched.password && !errors.password && (
                  <div className="text-green-500 text-sm mt-1 flex items-center">
                    <span className="w-2 h-2 bg-green-500 rounded-full mr-2"></span>
                    Password looks good!
                  </div>
                )}
              </div>

              <div className="flex items-center justify-between text-sm mb-4">
                <span></span>
                <Link
                  to="/forgot-password"
                  className="hover:underline text-indigo-600 dark:text-indigo-300"
                >
                  Forgot Password?
                </Link>
              </div>

              <button
                type="submit"
                disabled={loading || isSubmitting}
                className="w-full py-3 font-medium bg-primary text-white rounded cursor-pointer hover:bg-primary/90 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {loading ? "Logging in..." : "Login"}
              </button>

              <p className="text-center text-sm mt-6 sidebar-secondary-text">
                Don't have an account?{" "}
                <Link
                  to="/signup"
                  className="font-medium hover:underline text-indigo-600 dark:text-indigo-400"
                >
                  Sign up
                </Link>
              </p>
            </Form>
          )}
        </Formik>
      </div>
    </div>
  );
};

export default Login;
