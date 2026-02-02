import React, { useState, useMemo, useEffect, useRef } from "react";
import {
  Search,
  Plus,
  X,
  Edit,
  Trash2,
  Key,
  Loader2,
  Download,
  UserCog,
  Eye,
  EyeOff,
} from "lucide-react";
import { AgGridReact } from "ag-grid-react";
import { AllCommunityModule, ModuleRegistry } from "ag-grid-community";
import "ag-grid-community/styles/ag-grid.css";
import "ag-grid-community/styles/ag-theme-alpine.css";
import { formFields, tableHeaders } from "../../assets/data";
import { userService, rolesService } from "../../services";
import {
  exportToCSV,
  exportGridToCSV,
  getPaginationConfig,
  getSearchConfig,
  getDefaultColDef,
  getTableClasses,
} from "../../utils/tableUtils";
import { toast } from "react-toastify";
import { EMAIL_REGEX } from "../../utils/emailRegex";
import usePermissions from "../../lib/userPermission";
import { subPermissionMap } from "../../config/subPermissionMap";

// Register all Community features
ModuleRegistry.registerModules([AllCommunityModule]);

export default function UsersTable() {
  const { hasPermission } = usePermissions();
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 25,
    total: 0,
    totalPages: 0,
  });
  const searchTimeoutRef = useRef(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isPasswordModalOpen, setIsPasswordModalOpen] = useState(false);
  const [isAssignRoleModalOpen, setIsAssignRoleModalOpen] = useState(false);
  // Delete confirmation modal state
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [userToDelete, setUserToDelete] = useState(null);
  // For smooth unmounting of the sliders
  const [showUserSlider, setShowUserSlider] = useState(false);
  const [showPasswordSlider, setShowPasswordSlider] = useState(false);
  const [showAssignRoleSlider, setShowAssignRoleSlider] = useState(false);
  // Password visibility state
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  // Validation state
  const [touched, setTouched] = useState({});
  const [errors, setErrors] = useState({});
  const [editingUserId, setEditingUserId] = useState(null);
  const [passwordChangeUserId, setPasswordChangeUserId] = useState(null);
  const [assignRoleUserId, setAssignRoleUserId] = useState(null);
  const [assignRoleUserName, setAssignRoleUserName] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isAssigningRole, setIsAssigningRole] = useState(false);
  const [isResettingPassword, setIsResettingPassword] = useState(false);
  const [formData, setFormData] = useState({
    firstName: "",
    lastName: "",
    email: "",
    password: "",
    confirmPassword: "",
    role: "",
    phoneNumber: "",
    profileImage: "https://example.com/profile.jpg",
  });
  const [passwordData, setPasswordData] = useState({
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  });
  const [assignRoleData, setAssignRoleData] = useState({
    role: "",
  });
  const [roles, setRoles] = useState([]);
  const [loadingRoles, setLoadingRoles] = useState(false);

  // AG Grid ref for export functionality
  const gridRef = useRef(null);

  // Export functionality
  const handleExport = () => {
    const columns = colDefs.filter((col) => col.field && col.headerName);
    exportGridToCSV(gridRef, columns, "users");
  };

  // Load users on component mount
  useEffect(() => {
    loadUsers();
  }, []);

  // Load users when pagination or search changes
  useEffect(() => {
    loadUsers();
  }, [pagination.page, pagination.limit]);

  // Cleanup search timeout on unmount
  useEffect(() => {
    return () => {
      if (searchTimeoutRef.current) {
        clearTimeout(searchTimeoutRef.current);
      }
    };
  }, []);

  // Handle AG Grid pagination change
  const handlePaginationChanged = (event) => {
    // Only handle user-initiated pagination changes, not programmatic ones
    if (event.newPage !== undefined && gridRef.current && gridRef.current.api) {
      const currentPage = gridRef.current.api.paginationGetCurrentPage() + 1; // AG Grid uses 0-based indexing
      const pageSize = gridRef.current.api.paginationGetPageSize();

      // Only reload if page or page size actually changed
      if (currentPage !== pagination.page || pageSize !== pagination.limit) {
        loadUsers({ page: currentPage, limit: pageSize, search });
      }
    }
  };

  // Handle mounting/unmounting for smooth user slider animation
  useEffect(() => {
    if (isModalOpen) {
      setShowUserSlider(true);
    } else if (showUserSlider) {
      // Wait for animation before unmounting
      const timeout = setTimeout(() => setShowUserSlider(false), 300);
      return () => clearTimeout(timeout);
    }
  }, [isModalOpen, showUserSlider]);

  // Handle mounting/unmounting for smooth password slider animation
  useEffect(() => {
    if (isPasswordModalOpen) {
      setShowPasswordSlider(true);
    } else if (showPasswordSlider) {
      // Wait for animation before unmounting
      const timeout = setTimeout(() => setShowPasswordSlider(false), 300);
      return () => clearTimeout(timeout);
    }
  }, [isPasswordModalOpen, showPasswordSlider]);

  // Handle mounting/unmounting for smooth assign role slider animation
  useEffect(() => {
    if (isAssignRoleModalOpen) {
      setShowAssignRoleSlider(true);
    } else if (showAssignRoleSlider) {
      // Wait for animation before unmounting
      const timeout = setTimeout(() => setShowAssignRoleSlider(false), 300);
      return () => clearTimeout(timeout);
    }
  }, [isAssignRoleModalOpen, showAssignRoleSlider]);

  const loadUsers = async (params = {}) => {
    try {
      setLoading(true);
      const {
        page = pagination.page,
        limit = pagination.limit,
        search: searchQuery = search,
      } = params;

      const response = await userService.getAllUsers({
        page,
        limit,
        search: searchQuery,
      });

      // Handle new paginated API response structure
      if (response && response.success && response.data) {
        const {
          data: usersArray,
          currentPage,
          limit: currentLimit,
          totalUsers,
          totalPages,
        } = response.data;

        const usersData = Array.isArray(usersArray) ? usersArray : [];

        // Transform the data to flatten the nested userInfo structure
        const transformedUsers = usersData.map((user) => ({
          _id: user._id,
          id: user._id,
          email: user.email,
          password: user.password,
          otp: user.otp,
          isVerified: user.isVerified,
          status: user.status,
          socketId: user.socketId,
          softDelete: user.softDelete,
          lastSeen: user.lastSeen,
          createdAt: user.createdAt,
          updatedAt: user.updatedAt,
          // Extract data from userInfo if it exists
          firstName: user.userInfo?.firstName || "",
          lastName: user.userInfo?.lastName || "",
          phoneNumber: user.userInfo?.phoneNumber || "",
          profileImage:
            user.userInfo?.profileImage || "https://example.com/profile.jpg",
          // Extract roleId object (contains _id, name, type, etc.)
          role: user.roleId || user.userInfo?.role || user.role || "",
        }));

        setUsers(transformedUsers);
        setPagination({
          page: currentPage || page,
          limit: currentLimit || limit,
          total: totalUsers || 0,
          totalPages: totalPages || 0,
        });

        // Update AG Grid pagination after data loads
        if (gridRef.current && gridRef.current.api) {
          setTimeout(() => {
            if (gridRef.current && gridRef.current.api) {
              // Set current page (AG Grid uses 0-based, our API uses 1-based)
              const agGridPage = (currentPage || page) - 1;
              const currentAgGridPage =
                gridRef.current.api.paginationGetCurrentPage();

              // Only update if different to avoid infinite loops
              if (currentAgGridPage !== agGridPage) {
                gridRef.current.api.paginationGoToPage(agGridPage);
              }

              // Set page size if it changed
              const currentPageSize =
                gridRef.current.api.paginationGetPageSize();
              if (currentPageSize !== (currentLimit || limit)) {
                gridRef.current.api.paginationSetPageSize(
                  currentLimit || limit
                );
              }
            }
          }, 0);
        }
      } else {
        // Fallback for old API response structure
        const usersArray =
          response && response.success && Array.isArray(response.message)
            ? response.message
            : Array.isArray(response)
            ? response
            : response && Array.isArray(response.data)
            ? response.data
            : [];

        // Transform the data to flatten the nested userInfo structure
        const transformedUsers = usersArray.map((user) => ({
          _id: user._id,
          id: user._id,
          email: user.email,
          password: user.password,
          otp: user.otp,
          isVerified: user.isVerified,
          status: user.status,
          socketId: user.socketId,
          softDelete: user.softDelete,
          lastSeen: user.lastSeen,
          createdAt: user.createdAt,
          updatedAt: user.updatedAt,
          // Extract data from userInfo if it exists
          firstName: user.userInfo?.firstName || "",
          lastName: user.userInfo?.lastName || "",
          phoneNumber: user.userInfo?.phoneNumber || "",
          profileImage:
            user.userInfo?.profileImage || "https://example.com/profile.jpg",
          // Extract roleId object (contains _id, name, type, etc.)
          role: user.roleId || user.userInfo?.role || user.role || "",
        }));

        setUsers(transformedUsers);
        setPagination((prev) => ({ ...prev, total: 0, totalPages: 0 }));
      }
    } catch (error) {
      console.error("Failed to load users:", error);
      setUsers([]);
      setPagination((prev) => ({ ...prev, total: 0, totalPages: 0 }));
    } finally {
      setLoading(false);
    }
  };

  // Load roles from API - fetches all pages if needed
  const loadRoles = async () => {
    try {
      setLoadingRoles(true);
      let allRoles = [];
      let currentPage = 1;
      let hasMorePages = true;
      const limit = 100; // Reasonable page size

      // Fetch all pages of roles
      while (hasMorePages) {
        const response = await rolesService.getAllRoles({
          page: currentPage,
          limit: limit,
          search: "",
        });

        if (response && response.success && response.data) {
          const rolesArray = response.data.roles || [];
          allRoles = [...allRoles, ...rolesArray];

          const totalPages = response.data.totalPages || 1;
          hasMorePages = currentPage < totalPages;
          currentPage++;
        } else {
          hasMorePages = false;
        }
      }

      setRoles(allRoles);
    } catch (error) {
      console.error("Failed to load roles:", error);
      setRoles([]);
      toast.error("Failed to load roles. Please try again.");
    } finally {
      setLoadingRoles(false);
    }
  };

  // Validation functions
  const validateField = (name, value) => {
    let error = "";
    switch (name) {
      case "firstName":
        if (!value.trim()) {
          error = "First name is required";
        } else if (value.trim().length < 2) {
          error = "First name must be at least 2 characters";
        } else if (value.trim().length > 50) {
          error = "First name must be less than 50 characters";
        } else if (!/^[a-zA-Z\s]+$/.test(value.trim())) {
          error = "First name can only contain letters and spaces";
        }
        break;
      case "lastName":
        if (!value.trim()) {
          error = "Last name is required";
        } else if (value.trim().length < 2) {
          error = "Last name must be at least 2 characters";
        } else if (value.trim().length > 50) {
          error = "Last name must be less than 50 characters";
        } else if (!/^[a-zA-Z\s]+$/.test(value.trim())) {
          error = "Last name can only contain letters and spaces";
        }
        break;
      case "email":
        if (!value.trim()) {
          error = "Email is required";
        } else if (!EMAIL_REGEX.test(value.trim())) {
          error = "Please enter a valid email address";
        }
        break;
      case "password":
        if (!value) {
          error = "Password is required";
        } else if (value.length < 8) {
          error = "Password must be at least 8 characters";
        } else if (value.length > 20) {
          error = "Password must be at most 20 characters";
        } else if (!/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/.test(value)) {
          error =
            "Password must contain at least one uppercase letter, one lowercase letter, and one number";
        }
        break;
      case "confirmPassword":
        if (!value) {
          error = "Please confirm your password";
        } else if (value !== formData.password) {
          error = "Passwords must match";
        }
        break;
      default:
        break;
    }
    return error;
  };

  const handleBlur = (fieldName) => {
    setTouched((prev) => ({ ...prev, [fieldName]: true }));
    const error = validateField(fieldName, formData[fieldName]);
    setErrors((prev) => ({ ...prev, [fieldName]: error }));
  };

  const handleFieldChange = (fieldName, value) => {
    setFormData((prev) => ({ ...prev, [fieldName]: value }));
    // Validate on change if field has been touched
    if (touched[fieldName]) {
      const error = validateField(fieldName, value);
      setErrors((prev) => ({ ...prev, [fieldName]: error }));
    }
  };

  const openAddModal = () => {
    setEditingUserId(null);
    setFormData({
      firstName: "",
      lastName: "",
      email: "",
      password: "",
      confirmPassword: "",
      role: "",
      phoneNumber: "",
      profileImage: "https://example.com/profile.jpg", // Default dummy image
    });
    setShowPassword(false);
    setShowConfirmPassword(false);
    setTouched({});
    setErrors({});
    setIsModalOpen(true);
  };

  const openEditModal = (user) => {
    setEditingUserId(user._id || user.id);
    setFormData({
      firstName: user.firstName || "",
      lastName: user.lastName || "",
      email: user.email || "",
      password: "",
      confirmPassword: "",
      role: "",
      phoneNumber: "",
      profileImage: user.profileImage || "https://example.com/profile.jpg",
    });
    setTouched({});
    setErrors({});
    setIsModalOpen(true);
  };

  const openPasswordModal = (user) => {
    setPasswordChangeUserId(user._id || user.id);
    setPasswordData({
      currentPassword: "",
      newPassword: "",
      confirmPassword: "",
    });
    setIsPasswordModalOpen(true);
  };

  const openAssignRoleModal = (user) => {
    const userId = user._id || user.id;
    const userName =
      `${user.firstName || ""} ${user.lastName || ""}`.trim() ||
      user.email ||
      "Unknown User";
    setAssignRoleUserId(userId);
    setAssignRoleUserName(userName);
    // Get current role - handle both object and string/ID formats
    const currentRole = user.role?._id || user.role || "";
    setAssignRoleData({
      role: currentRole,
    });
    setIsAssignRoleModalOpen(true);
    // Load roles when modal opens
    loadRoles();
  };

  const handleDelete = (userOrId) => {
    // Handle both user object and ID
    const user =
      typeof userOrId === "object"
        ? userOrId
        : users.find((u) => (u._id || u.id) === userOrId);

    if (!user) {
      // If user not found, use ID as fallback
      const id =
        typeof userOrId === "string"
          ? userOrId
          : userOrId?._id || userOrId?.id || "Unknown";
      setUserToDelete({ id, name: `User (${id})` });
      setIsDeleteModalOpen(true);
      return;
    }

    // Extract user identifier - prioritize full name, then email, then ID
    const fullName = `${user.firstName || ""} ${user.lastName || ""}`.trim();
    const email = user.email || "";
    const userId = user._id || user.id || "";

    // Build meaningful name - never use "this user"
    let userName = "";
    if (fullName) {
      userName = fullName;
    } else if (email) {
      userName = email;
    } else if (userId) {
      userName = `User (${userId.slice(-8)})`; // Show last 8 chars of ID
    } else {
      userName = "Unknown User";
    }

    setUserToDelete({ id: userId, name: userName });
    setIsDeleteModalOpen(true);
  };

  const confirmDelete = async () => {
    if (!userToDelete) return;

    try {
      const deleteResponse = await userService.deleteUser(userToDelete.id);

      // Delete API returns: { "message": "User deleted successfully." }
      const message = deleteResponse?.message;
      const messageStr =
        typeof message === "string" ? message.toLowerCase() : "";
      const isSuccess =
        deleteResponse &&
        (messageStr.includes("success") ||
          messageStr.includes("deleted") ||
          deleteResponse.success === true);

      if (isSuccess) {
        // Show API success message if available, otherwise use default
        const successMessage =
          typeof deleteResponse?.message === "string" && deleteResponse.message
            ? deleteResponse.message
            : "User deleted successfully!";
        toast.success(successMessage);
        setIsDeleteModalOpen(false);
        setUserToDelete(null);
        // Reload users list to reflect the deletion
        await loadUsers();
      } else {
        // Extract exact error message from response
        const errorMessage =
          deleteResponse?.message ||
          deleteResponse?.error ||
          deleteResponse?.data?.message ||
          deleteResponse?.data?.error ||
          "Failed to delete user. Please try again.";
        toast.error(errorMessage);
      }
    } catch (error) {
      console.error("Failed to delete user:", error);
      // Extract exact error message from API response
      const errorMessage =
        error.response?.data?.message ||
        error.response?.data?.error ||
        error.response?.message ||
        error.message ||
        "Failed to delete user. Please try again.";
      toast.error(errorMessage);
    }
  };

  const cancelDelete = () => {
    setIsDeleteModalOpen(false);
    setUserToDelete(null);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const {
      firstName,
      lastName,
      email,
      password,
      confirmPassword,
      role,
      phoneNumber,
      profileImage,
    } = formData;

    // Validate all fields
    const newErrors = {};
    const fieldsToValidate = editingUserId
      ? ["firstName", "lastName", "email"]
      : ["firstName", "lastName", "email", "password", "confirmPassword"];

    fieldsToValidate.forEach((field) => {
      const error = validateField(field, formData[field]);
      if (error) {
        newErrors[field] = error;
      }
    });

    setErrors(newErrors);
    setTouched(
      fieldsToValidate.reduce((acc, field) => {
        acc[field] = true;
        return acc;
      }, {})
    );

    if (Object.keys(newErrors).length > 0) {
      toast.error("Please fix the validation errors before submitting");
      return;
    }

    if (!firstName || !lastName || !email) return;
    if (!editingUserId && !password) {
      toast.error("Password is required");
      return;
    }
    // Validate password confirmation for new users
    if (!editingUserId && password !== confirmPassword) {
      toast.error("Password and confirm password do not match");
      return;
    }

    setIsSubmitting(true);
    try {
      if (editingUserId) {
        // Update existing user - only send editable fields (firstName, lastName)
        const updateResponse = await userService.updateUser(editingUserId, {
          firstName: firstName.trim(),
          lastName: lastName.trim(),
          profileImage: profileImage.trim(),
        });

        // Update API returns: { "message": "User updated successfully", "user": {...} } or similar
        const message = updateResponse?.message;
        const messageStr =
          typeof message === "string" ? message.toLowerCase() : "";
        const isUpdateSuccess =
          updateResponse &&
          (messageStr.includes("success") ||
            messageStr.includes("updated") ||
            updateResponse.user ||
            updateResponse.data ||
            updateResponse._id ||
            updateResponse.id ||
            updateResponse.success === true);

        if (isUpdateSuccess) {
          // Show API success message if available, otherwise use default
          const successMessage =
            typeof updateResponse?.message === "string" &&
            updateResponse.message
              ? updateResponse.message
              : "User updated successfully!";
          toast.success(successMessage);
          // Reload users list to show updated data
          await loadUsers();
          setIsModalOpen(false);
          setEditingUserId(null);
          setFormData({
            firstName: "",
            lastName: "",
            email: "",
            password: "",
            confirmPassword: "",
            role: "",
            phoneNumber: "",
            profileImage: "https://example.com/profile.jpg",
          });
          setTouched({});
          setErrors({});
        } else {
          console.error("Update failed - Response:", updateResponse);
          // Extract exact error message from response
          const errorMessage =
            updateResponse?.message ||
            updateResponse?.error ||
            updateResponse?.data?.message ||
            updateResponse?.data?.error ||
            "Failed to update user. Please try again.";
          toast.error(errorMessage);
        }
      } else {
        // Add new user (without role and phoneNumber)
        const addResponse = await userService.addUser({
          firstName: firstName.trim(),
          lastName: lastName.trim(),
          email: email.trim(),
          password: password.trim(),
          profileImage: profileImage.trim(),
        });

        if (addResponse && addResponse.success) {
          toast.success(addResponse.message || "User created successfully!");
          setIsModalOpen(false);
          setEditingUserId(null);
          setFormData({
            firstName: "",
            lastName: "",
            email: "",
            password: "",
            confirmPassword: "",
            role: "",
            phoneNumber: "",
            profileImage: "https://example.com/profile.jpg",
          });
          setTouched({});
          setErrors({});
          loadUsers(); // Reload the users list
        } else {
          const errorMessage =
            addResponse?.message ||
            addResponse?.error ||
            addResponse?.data?.message ||
            addResponse?.data?.error ||
            "Failed to add user. Please try again.";
          toast.error(errorMessage);
        }
      }
    } catch (error) {
      const errorMessage =
        error.response?.data?.message ||
        error.response?.data?.error ||
        error.response?.message ||
        error.message ||
        "Failed to save user. Please try again.";
      toast.error(errorMessage);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handlePasswordSubmit = async (e) => {
    e.preventDefault();
    const { newPassword, confirmPassword } = passwordData;

    // Validation
    if (!newPassword || !confirmPassword) {
      toast.error("Please fill in all password fields");
      return;
    }

    if (newPassword !== confirmPassword) {
      toast.error("New password and confirm password do not match");
      return;
    }

    if (newPassword.length < 6) {
      toast.error("New password must be at least 6 characters long");
      return;
    }

    if (!passwordChangeUserId) {
      toast.error("User ID is missing. Please try again.");
      return;
    }

    setIsResettingPassword(true);
    try {
      const resetResponse = await userService.resetPassword(
        passwordChangeUserId,
        {
          newPassword: newPassword.trim(),
          confirmPassword: confirmPassword.trim(),
        }
      );

      // Check for success
      const message = resetResponse?.message;
      const messageStr =
        typeof message === "string" ? message.toLowerCase() : "";
      const isSuccess =
        resetResponse &&
        (messageStr.includes("success") ||
          messageStr.includes("reset") ||
          messageStr.includes("updated") ||
          resetResponse.success === true ||
          resetResponse.data ||
          resetResponse._id ||
          resetResponse.id);

      if (isSuccess) {
        // Show API success message if available, otherwise use default
        const successMessage =
          typeof resetResponse?.message === "string" && resetResponse.message
            ? resetResponse.message
            : "Password reset successfully!";
        toast.success(successMessage);
        // Reload users list to reflect the change
        await loadUsers();
        // Close modal and reset form
        setIsPasswordModalOpen(false);
        setPasswordChangeUserId(null);
        setPasswordData({
          currentPassword: "",
          newPassword: "",
          confirmPassword: "",
        });
      } else {
        // Extract exact error message from response
        const errorMessage =
          resetResponse?.message ||
          resetResponse?.error ||
          resetResponse?.data?.message ||
          resetResponse?.data?.error ||
          "Failed to reset password. Please try again.";
        toast.error(errorMessage);
      }
    } catch (error) {
      console.error("Failed to reset password:", error);
      // Extract exact error message from API response
      const errorMessage =
        error.response?.data?.message ||
        error.response?.data?.error ||
        error.response?.message ||
        error.message ||
        "Failed to reset password. Please try again.";
      toast.error(errorMessage);
    } finally {
      setIsResettingPassword(false);
    }
  };

  const closeModal = () => {
    setIsModalOpen(false);
    setEditingUserId(null);
    setFormData({
      firstName: "",
      lastName: "",
      email: "",
      password: "",
      confirmPassword: "",
      role: "",
      phoneNumber: "",
      profileImage: "https://example.com/profile.jpg",
    });
    setShowPassword(false);
    setShowConfirmPassword(false);
    setTouched({});
    setErrors({});
    setIsSubmitting(false);
  };

  const closePasswordModal = () => {
    setIsPasswordModalOpen(false);
    setPasswordChangeUserId(null);
    setPasswordData({
      currentPassword: "",
      newPassword: "",
      confirmPassword: "",
    });
  };

  const closeAssignRoleModal = () => {
    setIsAssignRoleModalOpen(false);
    setAssignRoleUserId(null);
    setAssignRoleUserName("");
    setAssignRoleData({
      role: "",
    });
    setIsAssigningRole(false);
  };

  const handleAssignRoleSubmit = async (e) => {
    e.preventDefault();
    if (!assignRoleData.role) {
      toast.error("Please select a role");
      return;
    }

    if (!assignRoleUserId) {
      toast.error("User ID is missing. Please try again.");
      return;
    }

    setIsAssigningRole(true);
    try {
      const response = await userService.assignRole(
        assignRoleUserId,
        assignRoleData.role.trim()
      );

      // Check for success
      const isSuccess =
        response &&
        (response.success === true ||
          response.statusCode === 200 ||
          response.message?.toLowerCase().includes("success") ||
          response.message?.toLowerCase().includes("assigned") ||
          response.data);

      if (isSuccess) {
        // Show API response message
        const successMessage =
          response?.message || "Role assigned successfully!";
        toast.success(successMessage);
        await loadUsers(); // Reload the users list
        closeAssignRoleModal();
      } else {
        const errorMessage =
          response?.message ||
          response?.error ||
          response?.data?.message ||
          response?.data?.error ||
          "Failed to assign role. Please try again.";
        toast.error(errorMessage);
      }
    } catch (error) {
      console.error("Failed to assign role:", error);
      const errorMessage =
        error.response?.data?.message ||
        error.response?.data?.error ||
        error.response?.message ||
        error.message ||
        "Failed to assign role. Please try again.";
      toast.error(errorMessage);
    } finally {
      setIsAssigningRole(false);
    }
  };

  // Column Definitions: Defines the columns to be displayed.
  const colDefs = useMemo(
    () => [
      {
        headerName: "SR#",
        width: 80,
        minWidth: 80,
        valueGetter: (params) => params.node.rowIndex + 1,
        sortable: false,
        filter: false,
      },
      {
        headerName: "First Name",
        field: "firstName",
        width: 150,
        minWidth: 120,
        cellRenderer: (params) => {
          const value = params.value;
          return value ? (
            value
          ) : (
            <span className="text-gray-400 italic text-sm">
              Not updated yet
            </span>
          );
        },
      },
      {
        headerName: "Last Name",
        field: "lastName",
        width: 150,
        minWidth: 120,
        cellRenderer: (params) => {
          const value = params.value;
          return value ? (
            value
          ) : (
            <span className="text-gray-400 italic text-sm">
              Not updated yet
            </span>
          );
        },
      },
      {
        headerName: "Email",
        field: "email",
        width: 220,
        minWidth: 180,
        cellRenderer: (params) => {
          const value = params.value;
          return value ? (
            value
          ) : (
            <span className="text-gray-400 italic text-sm">
              Not updated yet
            </span>
          );
        },
      },
      {
        headerName: "Role",
        field: "role",
        width: 150,
        minWidth: 120,
        cellRenderer: (params) => {
          const value = params.value;
          // Handle case where role is an object (roleId from API)
          if (value && typeof value === "object") {
            return value.type || value.name || value.roleName || "Unknown Role";
          }
          // Handle case where role is a string/ID
          if (value) {
            return value;
          }
          return (
            <span className="text-gray-400 italic text-sm">
              Not updated yet
            </span>
          );
        },
      },
      {
        headerName: "Actions",
        field: "actions",
        width: 220,
        minWidth: 200,
        sortable: false,
        filter: false,
        cellRenderer: (params) => {
          const user = params.data;
          return (
            <div className="space-x-3">
              {hasPermission(subPermissionMap.users.editIcon) && (
                <button
                  onClick={() => openEditModal(user)}
                  className="text-blue-600 cursor-pointer"
                  title="Edit"
                >
                  <Edit className="h-5 w-5" />
                </button>
              )}
              {hasPermission(subPermissionMap.users.deleteIcon) && (
                <button
                  onClick={() => handleDelete(user)}
                  className="text-red-600 cursor-pointer"
                  title="Delete"
                >
                  <Trash2 className="h-5 w-5" />
                </button>
              )}
              {hasPermission(subPermissionMap.users.changePasswordIcon) && (
                <button
                  onClick={() => openPasswordModal(user)}
                  className="text-green-600 cursor-pointer p-1 rounded transition"
                  title="Change Password"
                >
                  <Key className="w-5 h-5" />
                </button>
              )}
              {hasPermission(subPermissionMap.users.assignRoleIcon) && (
                <button
                  onClick={() => openAssignRoleModal(user)}
                  className="text-purple-600 dark:text-purple-400 hover:text-purple-700 dark:hover:text-purple-300 cursor-pointer p-1 rounded transition"
                  title="Assign Role"
                >
                  <UserCog className="w-5 h-5" />
                </button>
              )}
            </div>
          );
        },
      },
    ],
    []
  );

  // Row Data: The data to be displayed.
  const rowData = useMemo(() => {
    return users;
  }, [users]);

  return (
    <div className="p-4 h-screen px-4 md:px-10 sidebar-bg sidebar-text">
      {/* Top Bar */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between my-6">
        <h2 className="font-semibold text-xl">Users</h2>
        <div className="flex flex-col sm:flex-row items-center gap-4 mt-4 md:mt-0">
          <div className="flex items-center border rounded-md px-2 py-2 sidebar-border sidebar-input w-full sm:w-auto">
            <Search className="h-5 w-5 sidebar-secondary-text mr-2" />
            <input
              type="text"
              placeholder="Search users..."
              className="outline-none bg-transparent text-sm sidebar-text w-full"
              value={search}
              onChange={(e) => {
                const value = e.target.value;
                setSearch(value);
                // Debounce search API call
                const timeoutId = setTimeout(() => {
                  loadUsers({
                    page: 1,
                    limit: pagination.limit,
                    search: value,
                  });
                }, 500);
                // Store timeout ID for cleanup if needed
                if (searchTimeoutRef.current) {
                  clearTimeout(searchTimeoutRef.current);
                }
                searchTimeoutRef.current = timeoutId;
              }}
            />
          </div>
          {hasPermission(subPermissionMap.users.downloadButton) && (
            <button
              onClick={handleExport}
              className="bg-green-600 text-white px-4 py-2 rounded-md flex items-center hover:bg-green-700 w-full sm:w-auto"
              title="Export to CSV"
            >
              <Download className="h-5 w-5" />
            </button>
          )}
          {hasPermission(subPermissionMap.users.addButton) && (
            <button
              onClick={openAddModal}
              className="bg-primary text-white px-4 py-2 rounded-md flex items-center hover:bg-primary/90 w-full sm:w-auto"
            >
              <Plus className="h-5 w-5 mr-1" /> Add User
            </button>
          )}
        </div>
      </div>
      {/* AG Grid Table with Loading State */}
      <div className="ag-theme-alpine w-full rounded-lg shadow sidebar-table-bg h-[600px] overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center h-full">
            <div className="text-center">
              <Loader2 className="w-8 h-8 animate-spin text-primary mx-auto mb-2" />
              <span className="text-sm sidebar-secondary-text">
                Loading users...
              </span>
            </div>
          </div>
        ) : (
          <AgGridReact
            ref={gridRef}
            rowData={rowData}
            columnDefs={colDefs}
            defaultColDef={{ ...getDefaultColDef(), filter: false }}
            pagination={true}
            paginationPageSize={pagination.limit}
            paginationPageSizeSelector={[10, 25, 50, 100]}
            suppressPaginationPanel={false}
            suppressPaginationRange={false}
            onPaginationChanged={handlePaginationChanged}
            onPageSizeChanged={handlePaginationChanged}
            suppressMenuFilterPanel={true}
            {...getSearchConfig()}
            rowHeight={60}
            headerHeight={50}
            suppressRowHoverHighlight={false}
            suppressCellFocus={true}
            suppressRowClickSelection={true}
            suppressColumnVirtualisation={false}
            suppressRowVirtualisation={false}
            domLayout="normal"
            noRowsOverlayComponent={() => (
              <div className="flex items-center justify-center h-32">
                <span className="text-sm sidebar-secondary-text">
                  No users found
                </span>
              </div>
            )}
          />
        )}
      </div>
      {/* User Modal - Right Side Slider */}
      {showUserSlider && (
        <div className="fixed inset-0 z-50 flex">
          {/* Overlay */}
          <div
            className={`fixed inset-0 bg-black/40 backdrop-blur-sm transition-opacity duration-300 ${
              isModalOpen ? "opacity-100" : "opacity-0"
            }`}
            onClick={closeModal}
          />
          {/* Right-side Drawer */}
          <div
            className={`relative ml-auto h-full w-full max-w-lg flex flex-col shadow-xl sidebar-modal-bg sidebar-modal-text transition-transform duration-300 ease-in-out transform ${
              isModalOpen ? "translate-x-0" : "translate-x-full"
            }`}
            style={{ minWidth: 400 }}
          >
            {/* Header */}
            <div className="flex items-center justify-between px-6 py-4 border-b sidebar-border">
              <h2 className="text-xl font-bold flex items-center gap-2">
                {editingUserId ? (
                  <Edit className="w-5 h-5" />
                ) : (
                  <Plus className="w-5 h-5" />
                )}
                {editingUserId ? "Edit User" : "Add New User"}
              </h2>
              <button
                onClick={closeModal}
                className="sidebar-secondary-text hover:text-red-500 p-1 rounded"
                title="Close"
              >
                <X className="h-6 w-6" />
              </button>
            </div>

            {/* Form */}
            <div className="flex-1 overflow-y-auto p-6">
              <form onSubmit={handleSubmit} className="space-y-6">
                {/* First Name and Last Name Row */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {/* First Name Field */}
                  <div className="flex flex-col">
                    <label className="sidebar-text mb-1">First Name</label>
                    <input
                      type="text"
                      value={formData.firstName}
                      onChange={(e) =>
                        handleFieldChange("firstName", e.target.value)
                      }
                      onBlur={() => handleBlur("firstName")}
                      placeholder="Enter first name"
                      className={`border-b-2 p-2 outline-none sidebar-auth-bg sidebar-auth-border sidebar-text sidebar-auth-placeholder w-full transition-colors ${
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
                    {touched.firstName &&
                      !errors.firstName &&
                      formData.firstName && (
                        <div className="text-green-500 text-sm mt-1 flex items-start">
                          <span className="w-2 h-2 bg-green-500 rounded-full mr-2 flex-shrink-0 mt-1"></span>
                          <span>First name looks good!</span>
                        </div>
                      )}
                  </div>

                  {/* Last Name Field */}
                  <div className="flex flex-col">
                    <label className="sidebar-text mb-1">Last Name</label>
                    <input
                      type="text"
                      value={formData.lastName}
                      onChange={(e) =>
                        handleFieldChange("lastName", e.target.value)
                      }
                      onBlur={() => handleBlur("lastName")}
                      placeholder="Enter last name"
                      className={`border-b-2 p-2 outline-none sidebar-auth-bg sidebar-auth-border sidebar-text sidebar-auth-placeholder w-full transition-colors ${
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
                    {touched.lastName &&
                      !errors.lastName &&
                      formData.lastName && (
                        <div className="text-green-500 text-sm mt-1 flex items-start">
                          <span className="w-2 h-2 bg-green-500 rounded-full mr-2 flex-shrink-0 mt-1"></span>
                          <span>Last name looks good!</span>
                        </div>
                      )}
                  </div>
                </div>

                {/* Email Field */}
                <div className="flex flex-col">
                  <label className="sidebar-text mb-1">Email</label>
                  <input
                    type="email"
                    value={formData.email}
                    onChange={(e) => handleFieldChange("email", e.target.value)}
                    onBlur={() => handleBlur("email")}
                    placeholder="example@mail.com"
                    disabled={editingUserId}
                    className={`border-b-2 p-2 outline-none sidebar-auth-bg sidebar-auth-border sidebar-text sidebar-auth-placeholder w-full transition-colors ${
                      editingUserId
                        ? "opacity-50 cursor-not-allowed border-gray-300"
                        : touched.email && errors.email
                        ? "border-red-500 focus:border-red-500"
                        : touched.email && !errors.email
                        ? "border-green-500 focus:border-green-500"
                        : "border-gray-300 focus:border-primary"
                    }`}
                  />
                  {editingUserId && (
                    <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                      Email cannot be edited
                    </p>
                  )}
                  {!editingUserId && touched.email && errors.email && (
                    <div className="text-red-500 text-sm mt-1 flex items-start">
                      <span className="w-2 h-2 bg-red-500 rounded-full mr-2 flex-shrink-0 mt-1"></span>
                      <span>{errors.email}</span>
                    </div>
                  )}
                  {!editingUserId &&
                    touched.email &&
                    !errors.email &&
                    formData.email && (
                      <div className="text-green-500 text-sm mt-1 flex items-start">
                        <span className="w-2 h-2 bg-green-500 rounded-full mr-2 flex-shrink-0 mt-1"></span>
                        <span>Email looks good!</span>
                      </div>
                    )}
                </div>

                {/* Password and Confirm Password Row - Only for Add User */}
                {!editingUserId && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {/* Password Field */}
                    <div className="flex flex-col">
                      <label className="sidebar-text mb-1">Password</label>
                      <div className="relative">
                        <input
                          type={showPassword ? "text" : "password"}
                          value={formData.password}
                          onChange={(e) =>
                            handleFieldChange("password", e.target.value)
                          }
                          onBlur={() => handleBlur("password")}
                          placeholder="Enter password"
                          className={`border-b-2 p-2 pr-10 outline-none sidebar-auth-bg sidebar-auth-border sidebar-text sidebar-auth-placeholder w-full transition-colors ${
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
                          {showPassword ? (
                            <EyeOff size={20} />
                          ) : (
                            <Eye size={20} />
                          )}
                        </button>
                      </div>
                      {touched.password && errors.password && (
                        <div className="text-red-500 text-sm mt-1 flex items-start">
                          <span className="w-2 h-2 bg-red-500 rounded-full mr-2 flex-shrink-0 mt-1"></span>
                          <span>{errors.password}</span>
                        </div>
                      )}
                      {touched.password &&
                        !errors.password &&
                        formData.password && (
                          <div className="text-green-500 text-sm mt-1 flex items-start">
                            <span className="w-2 h-2 bg-green-500 rounded-full mr-2 flex-shrink-0 mt-1"></span>
                            <span>Password looks good!</span>
                          </div>
                        )}
                    </div>

                    {/* Confirm Password Field */}
                    <div className="flex flex-col">
                      <label className="sidebar-text mb-1">
                        Confirm Password
                      </label>
                      <div className="relative">
                        <input
                          type={showConfirmPassword ? "text" : "password"}
                          value={formData.confirmPassword}
                          onChange={(e) =>
                            handleFieldChange("confirmPassword", e.target.value)
                          }
                          onBlur={() => handleBlur("confirmPassword")}
                          placeholder="Confirm password"
                          className={`border-b-2 p-2 pr-10 outline-none sidebar-auth-bg sidebar-auth-border sidebar-text sidebar-auth-placeholder w-full transition-colors ${
                            touched.confirmPassword && errors.confirmPassword
                              ? "border-red-500 focus:border-red-500"
                              : touched.confirmPassword &&
                                !errors.confirmPassword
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
                      {touched.confirmPassword &&
                        !errors.confirmPassword &&
                        formData.confirmPassword && (
                          <div className="text-green-500 text-sm mt-1 flex items-start">
                            <span className="w-2 h-2 bg-green-500 rounded-full mr-2 flex-shrink-0 mt-1"></span>
                            <span>Confirmed, passwords match</span>
                          </div>
                        )}
                    </div>
                  </div>
                )}

                {/* Action Buttons */}
                <div className="flex justify-end pt-4">
                  <button
                    type="button"
                    onClick={closeModal}
                    disabled={isSubmitting}
                    className="px-4 py-2 rounded-md border mr-2 sidebar-border sidebar-secondary-text disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="bg-primary text-white px-4 py-2 rounded-md hover:bg-primary/90 disabled:opacity-50 disabled:cursor-not-allowed flex items-center"
                  >
                    {isSubmitting ? (
                      <>
                        <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                        {editingUserId ? "Updating..." : "Adding..."}
                      </>
                    ) : editingUserId ? (
                      "Update"
                    ) : (
                      "Add User"
                    )}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
      {/* Assign Role Slider */}
      {showAssignRoleSlider && (
        <div className="fixed inset-0 z-50 flex">
          {/* Overlay */}
          <div
            className={`fixed inset-0 bg-black/40 backdrop-blur-sm transition-opacity duration-300 ${
              isAssignRoleModalOpen ? "opacity-100" : "opacity-0"
            }`}
            onClick={closeAssignRoleModal}
          />
          {/* Right-side Drawer */}
          <div
            className={`relative ml-auto h-full w-full max-w-md flex flex-col shadow-xl sidebar-modal-bg sidebar-modal-text transition-transform duration-300 ease-in-out transform ${
              isAssignRoleModalOpen ? "translate-x-0" : "translate-x-full"
            }`}
            style={{ minWidth: 380 }}
          >
            {/* Header */}
            <div className="flex items-center justify-between px-6 py-4 border-b sidebar-border">
              <h2 className="text-xl font-bold flex items-center gap-2">
                <UserCog className="w-5 h-5 text-primary" />
                Assign Role
              </h2>
              <button
                onClick={closeAssignRoleModal}
                className="sidebar-secondary-text hover:text-red-500 p-1 rounded"
                title="Close"
              >
                <X className="h-6 w-6" />
              </button>
            </div>

            {/* User Info */}
            <div className="px-6 py-2 border-b sidebar-border">
              <p className="text-sm sidebar-secondary-text italic">
                User:{" "}
                <span className="font-medium sidebar-text">
                  {assignRoleUserName}
                </span>
              </p>
            </div>

            {/* Form */}
            <div className="flex-1 overflow-y-auto p-6">
              <form onSubmit={handleAssignRoleSubmit} className="space-y-4">
                <div>
                  <label className="block text-sm font-medium mb-1 sidebar-text">
                    Role
                  </label>
                  {loadingRoles ? (
                    <div className="relative">
                      <div className="w-full px-3 py-2 rounded-sm sidebar-input sidebar-border min-h-[42px] flex items-center">
                        <div className="flex items-center gap-2 w-full">
                          <Loader2 className="h-4 w-4 animate-spin text-primary" />
                          <span className="text-sm sidebar-secondary-text">
                            Loading roles...
                          </span>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <select
                      value={assignRoleData.role}
                      onChange={(e) =>
                        setAssignRoleData((prev) => ({
                          ...prev,
                          role: e.target.value,
                        }))
                      }
                      className="w-full px-3 py-2 rounded-sm outline-none sidebar-input sidebar-border sidebar-text"
                      required
                      disabled={loadingRoles}
                    >
                      <option value="">Select Role</option>
                      {roles.map((role) => (
                        <option
                          key={role._id || role.id}
                          value={role._id || role.id}
                        >
                          {role.name || role.roleName}
                        </option>
                      ))}
                    </select>
                  )}
                </div>
                <div className="flex justify-end pt-4">
                  <button
                    type="button"
                    onClick={closeAssignRoleModal}
                    disabled={isAssigningRole}
                    className="px-4 py-2 rounded-md border mr-2 sidebar-border sidebar-secondary-text disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isAssigningRole}
                    className="bg-primary text-white px-4 py-2 rounded-md hover:bg-primary/90 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {isAssigningRole ? "Updating..." : "Update Role"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* Change Password Slider */}
      {showPasswordSlider && (
        <div className="fixed inset-0 z-50 flex">
          {/* Overlay */}
          <div
            className={`fixed inset-0 bg-black/40 backdrop-blur-sm transition-opacity duration-300 ${
              isPasswordModalOpen ? "opacity-100" : "opacity-0"
            }`}
            onClick={closePasswordModal}
          />
          {/* Right-side Drawer */}
          <div
            className={`relative ml-auto h-full w-full max-w-md flex flex-col shadow-xl sidebar-modal-bg sidebar-modal-text transition-transform duration-300 ease-in-out transform ${
              isPasswordModalOpen ? "translate-x-0" : "translate-x-full"
            }`}
            style={{ minWidth: 380 }}
          >
            {/* Header */}
            <div className="flex items-center justify-between px-6 py-4 border-b sidebar-border">
              <h2 className="text-xl font-bold flex items-center gap-2">
                <Key className="w-5 h-5 text-primary" />
                Reset Password
              </h2>
              <button
                onClick={closePasswordModal}
                className="sidebar-secondary-text hover:text-red-500 p-1 rounded"
                title="Close"
              >
                <X className="h-6 w-6" />
              </button>
            </div>

            {/* Form */}
            <div className="flex-1 overflow-y-auto p-6">
              <form onSubmit={handlePasswordSubmit} className="space-y-4">
                <div>
                  <label className="block text-sm font-medium mb-1 sidebar-text">
                    New Password
                  </label>
                  <input
                    type="password"
                    value={passwordData.newPassword}
                    onChange={(e) =>
                      setPasswordData((prev) => ({
                        ...prev,
                        newPassword: e.target.value,
                      }))
                    }
                    placeholder="Enter new password"
                    className="w-full px-3 py-2 rounded-sm outline-none sidebar-input sidebar-border sidebar-text sidebar-auth-placeholder"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1 sidebar-text">
                    Confirm New Password
                  </label>
                  <input
                    type="password"
                    value={passwordData.confirmPassword}
                    onChange={(e) =>
                      setPasswordData((prev) => ({
                        ...prev,
                        confirmPassword: e.target.value,
                      }))
                    }
                    placeholder="Confirm new password"
                    className="w-full px-3 py-2 rounded-sm outline-none sidebar-input sidebar-border sidebar-text sidebar-auth-placeholder"
                  />
                </div>
                <div className="flex justify-end pt-4">
                  <button
                    type="button"
                    onClick={closePasswordModal}
                    disabled={isResettingPassword}
                    className="px-4 py-2 rounded-md border mr-2 sidebar-border sidebar-secondary-text disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isResettingPassword}
                    className="bg-primary text-white px-4 py-2 rounded-md hover:bg-primary/90 disabled:opacity-50 disabled:cursor-not-allowed flex items-center"
                  >
                    {isResettingPassword ? (
                      <>
                        <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                        Resetting...
                      </>
                    ) : (
                      "Reset Password"
                    )}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {isDeleteModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          {/* Overlay */}
          <div
            className="fixed inset-0 bg-black/50 backdrop-blur-sm"
            onClick={cancelDelete}
          />

          {/* Modal */}
          <div className="relative bg-white dark:bg-gray-800 rounded-lg shadow-xl max-w-md w-full mx-4 sidebar-modal-bg sidebar-modal-text">
            {/* Header */}
            <div className="flex items-center justify-between px-6 py-4 border-b sidebar-border">
              <div className="flex items-center gap-3">
                <Trash2 className="w-5 h-5 text-red-600 dark:text-red-400" />
                <h3 className="text-lg font-semibold sidebar-text">
                  Confirm Delete
                </h3>
              </div>
              <button
                onClick={cancelDelete}
                className="sidebar-secondary-text hover:text-red-500 p-1 rounded transition-colors"
                title="Close"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Body */}
            <div className="p-6">
              <p className="text-sm sidebar-secondary-text">
                Are you sure you want to delete{" "}
                <span className="font-semibold sidebar-text">
                  {userToDelete?.name}
                </span>
                ? This action cannot be undone.
              </p>
            </div>

            {/* Footer */}
            <div className="flex gap-3 justify-end px-6 py-4 border-t sidebar-border">
              <button
                onClick={cancelDelete}
                className="px-4 py-2 rounded-md bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-600 transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={confirmDelete}
                className="px-4 py-2 rounded-md bg-red-600 text-white hover:bg-red-700 transition-colors"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
