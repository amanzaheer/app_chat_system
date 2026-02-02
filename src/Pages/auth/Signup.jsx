import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../../store/useAuth";
import { useTheme } from "../../store/useTheme";
import { Eye, EyeOff } from "lucide-react";
import { Link } from "react-router-dom";
import { Formik, Form, Field } from "formik";
import * as Yup from "yup";
import { EMAIL_REGEX } from "../../utils/emailRegex";

const Signup = () => {
  const { darkMode } = useTheme();
  const { signup, loading, isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  // Validation schema
  const SignupSchema = Yup.object().shape({
    firstName: Yup.string()
      .min(2, "First name must be at least 2 characters")
      .max(50, "First name must be less than 50 characters")
      .matches(
        /^[a-zA-Z\s]+$/,
        "First name can only contain letters and spaces"
      )
      .required("First name is required"),
    lastName: Yup.string()
      .min(2, "Last name must be at least 2 characters")
      .max(50, "Last name must be less than 50 characters")
      .matches(/^[a-zA-Z\s]+$/, "Last name can only contain letters and spaces")
      .required("Last name is required"),
    email: Yup.string()
      .matches(EMAIL_REGEX, "Please enter a valid email address")
      .required("Email is required"),
    password: Yup.string()
      .min(8, "Password must be at least 8 characters")
      .max(20, "Password must be at most 20 characters")
      .matches(
        /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/,
        "Password must contain at least one uppercase letter, one lowercase letter, and one number"
      )
      .required("Password is required"),
    confirmPassword: Yup.string()
      .oneOf([Yup.ref("password"), null], "Passwords must match")
      .required("Please confirm your password"),
  });

  useEffect(() => {
    // Check if user is already logged in
    if (isAuthenticated) {
      navigate("/", { replace: true });
      return;
    }
  }, [navigate, isAuthenticated]);

  const handleSubmit = async (values, { setSubmitting }) => {
    await signup(values);
    setSubmitting(false);
  };

  return (
    <div className="p-8 max-md:m-6 border shadow-xl rounded-lg sidebar-auth-bg sidebar-auth-border sidebar-auth-text w-full max-w-4xl mx-auto">
      <div className="flex flex-col items-center justify-center">
        <div className="w-full py-6 text-center">
          <h1 className="text-3xl font-bold">
            <span className="text-primary">Reply</span> way
          </h1>
          <p className="font-light sidebar-secondary-text">
            Signup to continue
          </p>
        </div>

        <Formik
          initialValues={{
            firstName: "",
            lastName: "",
            email: "",
            password: "",
            confirmPassword: "",
          }}
          validationSchema={SignupSchema}
          onSubmit={handleSubmit}
        >
          {({
            values,
            errors,
            touched,
            handleChange,
            handleBlur,
            isSubmitting,
          }) => (
            <Form className="mt-6 w-full">
              {/* First Name and Last Name Row */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
                {/* First Name Field */}
                <div className="flex flex-col">
                  <label className="sidebar-auth-text">First Name</label>
                  <Field
                    name="firstName"
                    type="text"
                    placeholder="Enter your first name"
                    onChange={handleChange}
                    onBlur={handleBlur}
                    value={values.firstName}
                    className={`border-b-2 p-2 outline-none sidebar-auth-bg sidebar-auth-border sidebar-auth-text sidebar-auth-placeholder w-full transition-colors ${
                      touched.firstName && errors.firstName
                        ? "border-red-500 focus:border-red-500"
                        : touched.firstName && !errors.firstName
                        ? "border-green-500 focus:border-green-500"
                        : "border-gray-300 focus:border-primary"
                    }`}
                  />
                  {touched.firstName && errors.firstName && (
                    <div className="text-red-500 text-sm mt-1 flex items-start">
                      <span className="w-2 h-2 bg-red-500 rounded-full mr-2 flex-shrink-0 mt-1"></span>
                      <span>{errors.firstName}</span>
                    </div>
                  )}
                  {touched.firstName && !errors.firstName && (
                    <div className="text-green-500 text-sm mt-1 flex items-start">
                      <span className="w-2 h-2 bg-green-500 rounded-full mr-2 flex-shrink-0 mt-1"></span>
                      <span>First name looks good!</span>
                    </div>
                  )}
                </div>

                {/* Last Name Field */}
                <div className="flex flex-col">
                  <label className="sidebar-auth-text">Last Name</label>
                  <Field
                    name="lastName"
                    type="text"
                    placeholder="Enter your last name"
                    onChange={handleChange}
                    onBlur={handleBlur}
                    value={values.lastName}
                    className={`border-b-2 p-2 outline-none sidebar-auth-bg sidebar-auth-border sidebar-auth-text sidebar-auth-placeholder w-full transition-colors ${
                      touched.lastName && errors.lastName
                        ? "border-red-500 focus:border-red-500"
                        : touched.lastName && !errors.lastName
                        ? "border-green-500 focus:border-green-500"
                        : "border-gray-300 focus:border-primary"
                    }`}
                  />
                  {touched.lastName && errors.lastName && (
                    <div className="text-red-500 text-sm mt-1 flex items-start">
                      <span className="w-2 h-2 bg-red-500 rounded-full mr-2 flex-shrink-0 mt-1"></span>
                      <span>{errors.lastName}</span>
                    </div>
                  )}
                  {touched.lastName && !errors.lastName && (
                    <div className="text-green-500 text-sm mt-1 flex items-start">
                      <span className="w-2 h-2 bg-green-500 rounded-full mr-2 flex-shrink-0 mt-1"></span>
                      <span>Last name looks good!</span>
                    </div>
                  )}
                </div>
              </div>

              {/* Email Field */}
              <div className="flex flex-col mb-6">
                <label className="sidebar-auth-text">Email</label>
                <Field
                  name="email"
                  type="email"
                  placeholder="example@mail.com"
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
                  <div className="text-red-500 text-sm mt-1 flex items-start">
                    <span className="w-2 h-2 bg-red-500 rounded-full mr-2 flex-shrink-0 mt-1"></span>
                    <span>{errors.email}</span>
                  </div>
                )}
                {touched.email && !errors.email && (
                  <div className="text-green-500 text-sm mt-1 flex items-start">
                    <span className="w-2 h-2 bg-green-500 rounded-full mr-2 flex-shrink-0 mt-1"></span>
                    <span>Email looks good!</span>
                  </div>
                )}
              </div>

              {/* Password and Confirm Password Row */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
                {/* Password Field */}
                <div className="flex flex-col">
                  <label className="sidebar-auth-text">Password</label>
                  <div className="relative">
                    <Field
                      name="password"
                      type={showPassword ? "text" : "password"}
                      placeholder="Enter your password"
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
                    <div className="text-red-500 text-sm mt-1 flex items-start">
                      <span className="w-2 h-2 bg-red-500 rounded-full mr-2 flex-shrink-0 mt-1"></span>
                      <span>{errors.password}</span>
                    </div>
                  )}
                  {touched.password && !errors.password && (
                    <div className="text-green-500 text-sm mt-1 flex items-start">
                      <span className="w-2 h-2 bg-green-500 rounded-full mr-2 flex-shrink-0 mt-1"></span>
                      <span>Password looks good!</span>
                    </div>
                  )}
                </div>

                {/* Confirm Password Field */}
                <div className="flex flex-col">
                  <label className="sidebar-auth-text">Confirm Password</label>
                  <div className="relative">
                    <Field
                      name="confirmPassword"
                      type={showConfirmPassword ? "text" : "password"}
                      placeholder="Confirm your password"
                      onChange={handleChange}
                      onBlur={handleBlur}
                      value={values.confirmPassword}
                      className={`border-b-2 p-2 pr-10 outline-none sidebar-auth-bg sidebar-auth-border sidebar-auth-text sidebar-auth-placeholder w-full transition-colors ${
                        touched.confirmPassword && errors.confirmPassword
                          ? "border-red-500 focus:border-red-500"
                          : touched.confirmPassword && !errors.confirmPassword
                          ? "border-green-500 focus:border-green-500"
                          : "border-gray-300 focus:border-primary"
                      }`}
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setShowConfirmPassword(!showConfirmPassword)
                      }
                      className="absolute right-2 top-1/2 transform -translate-y-1/2 text-gray-500 hover:text-gray-700 dark:hover:text-gray-300 transition-colors"
                    >
                      {showConfirmPassword ? (
                        <EyeOff size={20} />
                      ) : (
                        <Eye size={20} />
                      )}
                    </button>
                  </div>
                  {touched.confirmPassword && errors.confirmPassword && (
                    <div className="text-red-500 text-sm mt-1 flex items-start">
                      <span className="w-2 h-2 bg-red-500 rounded-full mr-2 flex-shrink-0 mt-1"></span>
                      <span>{errors.confirmPassword}</span>
                    </div>
                  )}
                  {touched.confirmPassword && !errors.confirmPassword && (
                    <div className="text-green-500 text-sm mt-1 flex items-start">
                      <span className="w-2 h-2 bg-green-500 rounded-full mr-2 flex-shrink-0 mt-1"></span>
                      <span>Confirmed, passwords match</span>
                    </div>
                  )}
                </div>
              </div>

              <button
                type="submit"
                disabled={loading || isSubmitting}
                className="w-full py-3 font-medium bg-primary text-white rounded-lg hover:bg-primary/90 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {loading ? "Creating account..." : "Sign Up"}
              </button>
            </Form>
          )}
        </Formik>

        <p className="mt-6 text-sm sidebar-secondary-text text-center">
          Already have an account?{" "}
          <Link
            to="/login"
            className="text-primary underline hover:text-primary/80 transition-colors"
          >
            Login
          </Link>
        </p>
      </div>
    </div>
  );
};

export default Signup;
