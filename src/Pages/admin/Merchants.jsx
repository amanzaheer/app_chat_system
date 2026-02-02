import React, {
  useState,
  useMemo,
  useRef,
  useEffect,
  useCallback,
} from "react";
import {
  Search,
  Plus,
  X,
  Edit,
  Trash2,
  Download,
  Store,
  Loader2,
  Rocket,
  Check,
  Key,
  MessageCircle,
  ChevronDown,
} from "lucide-react";
import { AgGridReact } from "ag-grid-react";
import { AllCommunityModule, ModuleRegistry } from "ag-grid-community";
import "ag-grid-community/styles/ag-grid.css";
import "ag-grid-community/styles/ag-theme-alpine.css";
import { useTheme } from "../../store/useTheme";
import {
  exportGridToCSV,
  getDefaultColDef,
  getPaginationConfig,
  getSearchConfig,
} from "../../utils/tableUtils";
import { merchantService } from "../../services";
import { toast } from "react-toastify";
import usePermissions from "../../lib/userPermission";
import { subPermissionMap } from "../../config/subPermissionMap";

// Register all Community features
ModuleRegistry.registerModules([AllCommunityModule]);

// Helper function to format date
const formatDate = (dateString) => {
  if (!dateString) return "-";
  try {
    const date = new Date(dateString);
    return date.toLocaleString("en-US", {
      weekday: "short",
      month: "short",
      day: "numeric",
      year: "numeric",
      hour: "numeric",
      minute: "2-digit",
    });
  } catch (error) {
    return dateString;
  }
};

// Helper function to map API response to expected format
const mapMerchantData = (apiMerchant) => {
  const status = apiMerchant.statusInfo?.isActive ? "active" : "inactive";

  // Determine deployment status
  let deployment = "ready";
  if (apiMerchant.deploymentInfo && Array.isArray(apiMerchant.deploymentInfo)) {
    if (apiMerchant.deploymentInfo.length > 0) {
      deployment = "deployed";
    } else {
      deployment = "pending";
    }
  } else {
    // If deploymentInfo doesn't exist, check other indicators
    if (apiMerchant.statusInfo?.isApproved) {
      deployment = "deployed";
    } else {
      deployment = "pending";
    }
  }

  // Handle domains - use domains array if available, otherwise use chatDomain or empty array
  let domains = [];
  if (Array.isArray(apiMerchant.domains) && apiMerchant.domains.length > 0) {
    domains = apiMerchant.domains;
  } else if (apiMerchant.chatDomain) {
    // If no domains array, use chatDomain as a fallback
    domains = [apiMerchant.chatDomain];
  }

  return {
    _id: apiMerchant._id,
    name: apiMerchant.name || "",
    email: apiMerchant.email || "",
    company: apiMerchant.company || "",
    domains: domains,
    status: status,
    isActive: apiMerchant.statusInfo?.isActive ?? false,
    isApproved: apiMerchant.statusInfo?.isApproved ?? false,
    verificationStatus: apiMerchant.statusInfo?.verificationStatus ?? false,
    databaseName: apiMerchant.databaseInfo?.name || "",
    createdAt: formatDate(apiMerchant.createdAt),
    // Keep original data for editing
    originalData: apiMerchant,
  };
};

export default function Merchants() {
  const { darkMode } = useTheme();
  const { hasPermission } = usePermissions();
  const gridRef = useRef(null);

  const [merchants, setMerchants] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState(""); // For client-side grid filtering
  const [searchQuery, setSearchQuery] = useState(""); // For server-side API search
  const [approvingMerchantId, setApprovingMerchantId] = useState(null); // Track which merchant is being approved
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [showDrawerMount, setShowDrawerMount] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [formData, setFormData] = useState({
    name: "",
    email: "",
    company: "",
    domains: [""],
    supportMail: "",
    databaseName: "",
    allowedIps: [],
    companyLogo: null,
    frontPageImage: null,
    favicon: null,
    ticketAbbreviation: "",
  });
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Modal states
  const [isDeployModalOpen, setIsDeployModalOpen] = useState(false);
  const [isResetPasswordModalOpen, setIsResetPasswordModalOpen] =
    useState(false);
  const [isChatModalOpen, setIsChatModalOpen] = useState(false);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [selectedMerchant, setSelectedMerchant] = useState(null);
  const [selectedDomain, setSelectedDomain] = useState("");

  // Fetch merchants function (reusable for both initial load and search)
  // Memoized with useCallback to prevent unnecessary re-renders
  const fetchMerchants = useCallback(async (searchParam = null) => {
    try {
      setLoading(true);
      const response = await merchantService.getAllMerchants(searchParam);

      // Log the API response as requested
      // console.log("Merchants API Response:", response);

      // Handle new API response structure with 'hello' key
      let merchantsArray = [];
      if (response && Array.isArray(response.hello)) {
        merchantsArray = response.hello;
      } else if (response && response.success && Array.isArray(response.data)) {
        // Fallback to old structure
        merchantsArray = response.data;
      } else if (Array.isArray(response)) {
        // If response is directly an array
        merchantsArray = response;
      }

      if (merchantsArray.length > 0) {
        const mappedMerchants = merchantsArray.map(mapMerchantData);
        setMerchants(mappedMerchants);
      } else {
        console.warn("No merchants found in API response");
        setMerchants([]);
      }
    } catch (error) {
      console.error("Error fetching merchants:", error);
      toast.error("Failed to fetch merchants");
      setMerchants([]);
    } finally {
      setLoading(false);
    }
  }, []); // Empty dependency array since it doesn't depend on any props or state

  // Fetch merchants on component mount
  useEffect(() => {
    fetchMerchants();
  }, [fetchMerchants]);

  // Debounced API search - triggers after user stops typing for 300ms
  useEffect(() => {
    const q = searchQuery.trim();

    // If search query is empty, fetch all merchants
    if (q.length === 0) {
      fetchMerchants();
      return;
    }

    // Debounce: wait 300ms after user stops typing before making API call
    const debounceTimer = setTimeout(async () => {
      await fetchMerchants(q);
    }, 300); // 300ms debounce delay

    // Cleanup: cancel the API call if user continues typing
    return () => {
      clearTimeout(debounceTimer);
    };
  }, [searchQuery, fetchMerchants]);

  // Drawer mount/unmount for animation
  useEffect(() => {
    if (isDrawerOpen) setShowDrawerMount(true);
    else if (showDrawerMount) {
      const t = setTimeout(() => setShowDrawerMount(false), 300);
      return () => clearTimeout(t);
    }
  }, [isDrawerOpen]);

  // Export
  const handleExport = () => {
    const columns = colDefs.filter((c) => c.field && c.headerName);
    exportGridToCSV(gridRef, columns, "merchants");
  };

  const openAdd = () => {
    toast.info("This functionality coming soon!");
    return; // Prevent opening drawer for now
    // setEditingId(null);
    // setFormData({
    //   name: "",
    //   email: "",
    //   company: "",
    //   domains: [""],
    //   supportMail: "",
    //   databaseName: "",
    //   allowedIps: [],
    //   companyLogo: null,
    //   frontPageImage: null,
    //   favicon: null,
    //   ticketAbbreviation: "",
    // });
    // setIsDrawerOpen(true);
  };

  const openEdit = (merchant) => {
    setEditingId(merchant._id);
    // Use originalData if available, otherwise use merchant
    const merchantData = merchant.originalData || merchant;
    setFormData({
      name: merchant.name || "",
      email: merchant.email || "",
      company: merchant.company || "",
      domains:
        Array.isArray(merchant.domains) && merchant.domains.length > 0
          ? [...merchant.domains]
          : [""],
      supportMail: merchant.supportMail || "",
      databaseName: merchant.databaseName || "",
      allowedIps: Array.isArray(merchantData.allowedIps)
        ? merchantData.allowedIps.filter((ip) => ip && ip.trim() !== "")
        : [],
      companyLogo: merchantData.media?.companyLogo || null,
      frontPageImage: merchantData.media?.frontPageImage || null,
      favicon: merchantData.media?.favicon || null,
      ticketAbbreviation: merchantData.initiateTicketName || "",
    });
    toast.info("This functionality coming soon!");
    // setIsDrawerOpen(true);
  };

  const closeDrawer = () => {
    setIsDrawerOpen(false);
    setTimeout(() => {
      setEditingId(null);
      setFormData({
        name: "",
        email: "",
        company: "",
        domains: [""],
        supportMail: "",
        databaseName: "",
        allowedIps: [],
        companyLogo: null,
        frontPageImage: null,
        favicon: null,
        ticketAbbreviation: "",
      });
    }, 300);
  };

  // Delete Modal handlers
  const openDeleteModal = (merchant) => {
    setSelectedMerchant(merchant);
    setIsDeleteModalOpen(true);
  };

  const closeDeleteModal = () => {
    setIsDeleteModalOpen(false);
    setSelectedMerchant(null);
  };

  const handleDelete = () => {
    // if (selectedMerchant) {
    //   setMerchants((prev) =>
    //     prev.filter((m) => m._id !== selectedMerchant._id)
    //   );
    // }
    toast.info("This functionality coming soon!");
    closeDeleteModal();
  };

  // Deploy Modal handlers
  const openDeployModal = (merchant) => {
    setSelectedMerchant(merchant);
    // Use domains array if available, otherwise use chatDomain from originalData
    const domains =
      merchant.domains && merchant.domains.length > 0
        ? merchant.domains
        : merchant.originalData?.chatDomain
        ? [merchant.originalData.chatDomain]
        : [];
    setSelectedDomain(domains.length > 0 ? domains[0] : "");
    setIsDeployModalOpen(true);
  };

  const closeDeployModal = () => {
    setIsDeployModalOpen(false);
    setSelectedMerchant(null);
    setSelectedDomain("");
  };

  const handleDeploy = () => {
    if (!selectedDomain) {
      alert("Please select a domain");
      return;
    }
    toast.info("This functionality coming soon!");
    closeDeployModal();
  };

  // Reset Password Modal handlers
  const openResetPasswordModal = (merchant) => {
    setSelectedMerchant(merchant);
    setIsResetPasswordModalOpen(true);
  };

  const closeResetPasswordModal = () => {
    setIsResetPasswordModalOpen(false);
    setSelectedMerchant(null);
  };

  const handleResetPassword = () => {
    toast.info("This functionality coming soon!");
    closeResetPasswordModal();
  };

  // Chat Approval Modal handlers
  const openChatModal = (merchant) => {
    setSelectedMerchant(merchant);
    setIsChatModalOpen(true);
  };

  const closeChatModal = () => {
    setIsChatModalOpen(false);
    setSelectedMerchant(null);
  };

  const handleApproveChat = () => {
    toast.info("This functionality coming soon!");
    closeChatModal();
  };

  // Approve Merchant handler
  const handleApproveMerchant = async (merchant) => {
    try {
      // Set loading state for this specific merchant
      setApprovingMerchantId(merchant._id);

      const response = await merchantService.approveMerchant(merchant._id);

      if (response && response.success && response.message) {
        // Map the updated merchant data
        const updatedMerchant = mapMerchantData(response.message);

        // Update the merchant in the list
        setMerchants((prev) =>
          prev.map((m) => (m._id === merchant._id ? updatedMerchant : m))
        );

        // Show success toast message
        toast.success(
          `Merchant "${merchant.name}" has been approved successfully!`
        );

        // console.log("Merchant approved successfully:", updatedMerchant);
      } else {
        console.error("Invalid approve response:", response);
        toast.error("Failed to approve merchant. Please try again.");
      }
    } catch (error) {
      console.error("Error approving merchant:", error);
      toast.error("Failed to approve merchant. Please try again.");
    } finally {
      // Clear loading state
      setApprovingMerchantId(null);
    }
  };

  // Reject Merchant handler (placeholder)
  const handleRejectMerchant = (merchant) => {
    // TODO: Implement reject API call if needed
    // console.log("Rejecting merchant:", merchant.name);
    alert("Reject functionality not implemented yet");
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!formData.name.trim()) {
      alert("Merchant name is required!");
      return;
    }

    setIsSubmitting(true);
    setTimeout(() => {
      const merchantData = {
        _id: editingId || `merchant_${Date.now()}`,
        name: formData.name.trim(),
        email: formData.email.trim(),
        company: formData.company.trim(),
        domains: formData.domains.filter((d) => d.trim() !== ""),
        status: "active",
        deployment: "pending",
        databaseName: formData.databaseName.trim(),
        supportMail: formData.supportMail.trim(),
        createdAt: new Date().toLocaleString("en-US", {
          weekday: "short",
          month: "short",
          day: "numeric",
          year: "numeric",
          hour: "numeric",
          minute: "2-digit",
        }),
      };

      if (editingId) {
        setMerchants((prev) =>
          prev.map((m) => (m._id === editingId ? merchantData : m))
        );
      } else {
        setMerchants((prev) => [merchantData, ...prev]);
      }

      setIsSubmitting(false);
      closeDrawer();
    }, 500);
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData({
      ...formData,
      [name]: value,
    });
  };

  const handleFileChange = (e) => {
    const { name, files } = e.target;
    if (files && files[0]) {
      setFormData({
        ...formData,
        [name]: files[0],
      });
    }
  };

  const handleDomainChange = (index, value) => {
    const newDomains = [...formData.domains];
    newDomains[index] = value;
    setFormData({
      ...formData,
      domains: newDomains,
    });
  };

  const addDomainField = () => {
    setFormData({
      ...formData,
      domains: [...formData.domains, ""],
    });
  };

  const removeDomainField = (index) => {
    const newDomains = [...formData.domains];
    newDomains.splice(index, 1);
    setFormData({
      ...formData,
      domains: newDomains.length > 0 ? newDomains : [""],
    });
  };

  const handleIpChange = (index, value) => {
    const newIps = [...formData.allowedIps];
    newIps[index] = value;
    setFormData({
      ...formData,
      allowedIps: newIps,
    });
  };

  const addIpField = () => {
    setFormData({
      ...formData,
      allowedIps: [...formData.allowedIps, ""],
    });
  };

  const removeIpField = (index) => {
    const newIps = [...formData.allowedIps];
    newIps.splice(index, 1);
    setFormData({
      ...formData,
      allowedIps: newIps,
    });
  };

  const formatStatus = (status) => {
    return status === "active" ? (
      <span className="px-2 py-1 bg-green-100 text-green-800 rounded-full text-xs font-medium dark:bg-green-900/30 dark:text-green-400">
        Active
      </span>
    ) : (
      <span className="px-2 py-1 bg-red-100 text-red-800 rounded-full text-xs font-medium dark:bg-red-900/30 dark:text-red-400">
        Inactive
      </span>
    );
  };

  const formatBoolean = (value) => {
    return value ? (
      <span className="px-2 py-1 bg-green-100 text-green-800 rounded-full text-xs font-medium dark:bg-green-900/30 dark:text-green-400">
        Yes
      </span>
    ) : (
      <span className="px-2 py-1 bg-red-100 text-red-800 rounded-full text-xs font-medium dark:bg-red-900/30 dark:text-red-400">
        No
      </span>
    );
  };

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
        headerName: "Actions",
        field: "actions",
        width: 280,
        minWidth: 240,
        sortable: false,
        filter: false,
        cellRenderer: (params) => {
          const merchant = params.data;
          const isApproved =
            merchant.originalData?.statusInfo?.isApproved ??
            merchant.isApproved ??
            false;

          // If not approved, show Reject and Approve buttons
          if (!isApproved) {
            const isApproving = approvingMerchantId === merchant._id;
            return (
              <div className="flex items-center gap-2">
                <button
                  onClick={() => handleRejectMerchant(merchant)}
                  disabled={isApproving}
                  className="px-3 py-1 text-red-600 bg-gray-100 dark:bg-gray-700 rounded-md hover:bg-gray-200 dark:hover:bg-gray-600 transition border-b-2 border-red-600 disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap"
                  title="Reject Merchant"
                >
                  Reject
                </button>
                <button
                  onClick={() => handleApproveMerchant(merchant)}
                  disabled={isApproving}
                  className="px-3 py-1 bg-blue-600 text-white rounded-md hover:bg-blue-700 transition disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 whitespace-nowrap"
                  title="Approve Merchant"
                >
                  {isApproving && (
                    <Loader2 className="w-4 h-4 animate-spin text-white" />
                  )}
                  <span>Approve</span>
                </button>
              </div>
            );
          }

          // If approved, show regular action icons
          return (
            <div className="space-x-2">
              {hasPermission(subPermissionMap.merchants.editIcon) && (
                <button
                  onClick={() => openEdit(merchant)}
                  className="text-blue-600 cursor-pointer p-1 rounded transition hover:bg-blue-50 dark:hover:bg-blue-900/30"
                  title="Edit Merchant"
                >
                  <Edit className="w-[18px] h-[18px]" />
                </button>
              )}
              {hasPermission(subPermissionMap.merchants.deployIcon) && (
                <button
                  onClick={() => openDeployModal(merchant)}
                  className="text-blue-600 cursor-pointer p-1 rounded transition hover:bg-blue-50 dark:hover:bg-blue-900/30"
                  title="Deploy Merchant"
                >
                  <Rocket className="w-[18px] h-[18px]" />
                </button>
              )}
              {hasPermission(subPermissionMap.merchants.deactivateIcon) && (
                <button
                  onClick={() => {
                    toast.info("This functionality coming soon!");
                  }}
                  className="text-green-600 cursor-pointer p-1 rounded transition hover:bg-green-50 dark:hover:bg-green-900/30"
                  title="Deactivate Merchant"
                >
                  <Check className="w-[18px] h-[18px]" />
                </button>
              )}
              {hasPermission(subPermissionMap.merchants.deleteIcon) && (
                <button
                  onClick={() => openDeleteModal(merchant)}
                  className="text-red-600 cursor-pointer p-1 rounded transition hover:bg-red-50 dark:hover:bg-red-900/30"
                  title="Delete Merchant"
                >
                  <Trash2 className="w-[18px] h-[18px]" />
                </button>
              )}
              {hasPermission(subPermissionMap.merchants.resetPasswordIcon) && (
                <button
                  onClick={() => openResetPasswordModal(merchant)}
                  className="text-yellow-600 cursor-pointer p-1 rounded transition hover:bg-yellow-50 dark:hover:bg-yellow-900/30"
                  title="Reset Password"
                >
                  <Key className="w-[18px] h-[18px]" />
                </button>
              )}
              {hasPermission(
                subPermissionMap.merchants.activateIntegrationIcon
              ) && (
                <button
                  onClick={() => openChatModal(merchant)}
                  className="text-orange-600 cursor-pointer p-1 rounded transition hover:bg-orange-50 dark:hover:bg-orange-900/30"
                  title="Activate Integration"
                >
                  <MessageCircle className="w-[18px] h-[18px]" />
                </button>
              )}
            </div>
          );
        },
      },
      {
        headerName: "Name",
        field: "name",
        minWidth: 180,
        width: 200,
      },
      {
        headerName: "Company",
        field: "company",
        minWidth: 150,
        width: 180,
      },
      {
        headerName: "Email",
        field: "email",
        minWidth: 200,
        width: 250,
      },
      {
        headerName: "Domains",
        field: "domains",
        minWidth: 200,
        width: 250,
        cellRenderer: (params) => {
          const domains = Array.isArray(params.value)
            ? params.value
            : params.value
            ? [params.value]
            : [];
          return domains.length > 0 ? domains.join(", ") : "-";
        },
      },
      {
        headerName: "Status",
        field: "status",
        minWidth: 120,
        width: 130,
        cellRenderer: (params) => formatStatus(params.value),
      },
      {
        headerName: "isActive",
        field: "isActive",
        minWidth: 120,
        width: 130,
        cellRenderer: (params) => formatBoolean(params.value),
      },
      {
        headerName: "isApproved",
        field: "isApproved",
        minWidth: 130,
        width: 150,
        cellRenderer: (params) => formatBoolean(params.value),
      },
      {
        headerName: "VerificationStatus",
        field: "VerificationStatus",
        minWidth: 150,
        width: 180,
        cellRenderer: (params) => formatBoolean(params.value),
      },
      {
        headerName: "Database Name",
        field: "databaseName",
        minWidth: 150,
        width: 180,
      },
      {
        headerName: "Created At",
        field: "createdAt",
        minWidth: 180,
        width: 200,
      },
    ],
    []
  );

  const rowData = useMemo(() => merchants, [merchants]);

  return (
    <div className="p-4 h-screen px-10 sidebar-bg sidebar-text">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between my-6">
        <h2 className="font-semibold text-xl flex items-center gap-2">
          <Store className="w-6 h-6" /> Merchants
        </h2>
        <div className="flex flex-col sm:flex-row items-center gap-4 mt-4 md:mt-0">
          <div className="flex items-center border rounded-md px-2 py-2 sidebar-border sidebar-input w-full sm:w-auto">
            <Search className="h-5 w-5 sidebar-secondary-text mr-2" />
            <input
              type="text"
              placeholder="Search merchants..."
              className="outline-none bg-transparent text-sm sidebar-text w-full"
              value={searchQuery}
              onChange={(e) => {
                const value = e.target.value;
                // Update search query for server-side API search (triggers debounced API call)
                setSearchQuery(value);
                // Also update client-side grid filter for immediate UI feedback
                setSearch(value);
                if (gridRef.current && gridRef.current.api) {
                  gridRef.current.api.setQuickFilter(value);
                }
              }}
            />
          </div>
          {hasPermission(subPermissionMap.merchants.downloadButton) && (
            <button
              onClick={handleExport}
              className="bg-green-600 text-white px-4 py-2 rounded-md flex items-center hover:bg-green-700 w-full sm:w-auto"
              title="Export to CSV"
            >
              <Download className="h-5 w-5" />
            </button>
          )}
          {hasPermission(subPermissionMap.merchants.addButton) && (
            <button
              onClick={openAdd}
              className="bg-primary text-white px-4 py-2 rounded-md flex items-center hover:bg-primary/90 w-full sm:w-auto"
            >
              <Plus className="h-5 w-5 mr-1" /> Add Merchant
            </button>
          )}
        </div>
      </div>

      <div className="ag-theme-alpine w-full rounded-lg shadow sidebar-table-bg h-[600px] overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center h-full">
            <div className="text-center">
              <Loader2 className="w-8 h-8 animate-spin text-primary mx-auto mb-2" />
              <span className="text-sm sidebar-secondary-text">
                Loading merchants...
              </span>
            </div>
          </div>
        ) : (
          <AgGridReact
            ref={gridRef}
            rowData={rowData}
            columnDefs={colDefs}
            defaultColDef={{ ...getDefaultColDef(), filter: false }}
            {...getPaginationConfig(25)}
            {...getSearchConfig()}
            suppressMenuFilterPanel={true}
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
                  No merchants found
                </span>
              </div>
            )}
          />
        )}
      </div>

      {/* Right-side Drawer */}
      {showDrawerMount && (
        <div className="fixed inset-0 z-50 flex">
          <div
            className={`fixed inset-0 bg-black/40 backdrop-blur-sm transition-opacity duration-300 ${
              isDrawerOpen ? "opacity-100" : "opacity-0"
            }`}
            onClick={closeDrawer}
          />
          <div
            className={`relative ml-auto h-full w-full max-w-md flex flex-col shadow-xl sidebar-modal-bg sidebar-modal-text transition-transform duration-300 ease-in-out transform ${
              isDrawerOpen ? "translate-x-0" : "translate-x-full"
            }`}
            style={{ minWidth: 380 }}
          >
            <div className="flex items-center justify-between px-6 py-4 border-b sidebar-border">
              <h2 className="text-xl font-bold flex items-center gap-2">
                <Plus className="w-5 h-5" />
                {editingId ? "Update Merchant" : "Create New Merchant"}
              </h2>
              <button
                onClick={closeDrawer}
                className="sidebar-secondary-text hover:text-red-500 p-1 rounded"
                title="Close"
              >
                <X className="h-6 w-6" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-6">
              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label className="block text-sm font-medium mb-1 sidebar-text">
                    Merchant Name <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    name="name"
                    value={formData.name}
                    onChange={handleInputChange}
                    className="w-full px-3 py-2 rounded-sm outline-none sidebar-input sidebar-border sidebar-text"
                    placeholder="Enter merchant name"
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1 sidebar-text">
                    Email <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="email"
                    name="email"
                    value={formData.email}
                    onChange={handleInputChange}
                    className="w-full px-3 py-2 rounded-sm outline-none sidebar-input sidebar-border sidebar-text"
                    placeholder="Enter email"
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1 sidebar-text">
                    Company <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    name="company"
                    value={formData.company}
                    onChange={handleInputChange}
                    className="w-full px-3 py-2 rounded-sm outline-none sidebar-input sidebar-border sidebar-text"
                    placeholder="Enter company name"
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1 sidebar-text">
                    Abbreviation
                  </label>
                  <input
                    type="text"
                    name="ticketAbbreviation"
                    value={formData.ticketAbbreviation}
                    onChange={(e) => {
                      const value = e.target.value
                        .replace(/[^a-zA-Z]/g, "")
                        .toUpperCase();
                      if (value.length <= 6) {
                        handleInputChange({
                          target: { name: "ticketAbbreviation", value },
                        });
                      }
                    }}
                    className="w-full px-3 py-2 rounded-sm outline-none sidebar-input sidebar-border sidebar-text uppercase"
                    placeholder="e.g., ACME"
                    maxLength={6}
                  />
                </div>
                <div>
                  <div className="flex justify-between items-center mb-2">
                    <h4 className="font-medium sidebar-text">Domains</h4>
                    <button
                      type="button"
                      onClick={addDomainField}
                      className="text-primary hover:text-primary/80 text-sm"
                    >
                      + Add Domain
                    </button>
                  </div>
                  {formData.domains.map((domain, index) => (
                    <div key={index} className="flex items-center mb-2">
                      <input
                        type="text"
                        value={domain}
                        onChange={(e) =>
                          handleDomainChange(index, e.target.value)
                        }
                        className="w-full px-3 py-2 rounded-sm outline-none sidebar-input sidebar-border sidebar-text"
                        placeholder={`Enter domain ${index + 1}`}
                      />
                      {formData.domains.length > 1 && (
                        <button
                          type="button"
                          onClick={() => removeDomainField(index)}
                          className="ml-2 text-red-500 hover:text-red-700"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1 sidebar-text">
                    Support Email <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="email"
                    name="supportMail"
                    value={formData.supportMail}
                    onChange={handleInputChange}
                    className="w-full px-3 py-2 rounded-sm outline-none sidebar-input sidebar-border sidebar-text"
                    placeholder="Enter support email"
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1 sidebar-text">
                    Database Name
                  </label>
                  <input
                    type="text"
                    name="databaseName"
                    value={formData.databaseName}
                    onChange={handleInputChange}
                    className="w-full px-3 py-2 rounded-sm outline-none sidebar-input sidebar-border sidebar-text"
                    placeholder="Enter database name"
                  />
                </div>
                <div>
                  <h4 className="font-medium mb-3 sidebar-text">
                    Brand Assets
                  </h4>
                  <div className="space-y-3">
                    <div>
                      <label className="block text-sm font-medium mb-1 sidebar-text">
                        Company Logo
                      </label>
                      <input
                        type="file"
                        name="companyLogo"
                        onChange={handleFileChange}
                        accept="image/*"
                        className="w-full px-3 py-2 rounded-sm outline-none sidebar-input sidebar-border sidebar-text file:mr-4 file:py-2 file:px-4 file:rounded file:border-0 file:text-sm file:font-semibold file:bg-primary file:text-white hover:file:bg-primary/90"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium mb-1 sidebar-text">
                        Front Page Image
                      </label>
                      <input
                        type="file"
                        name="frontPageImage"
                        onChange={handleFileChange}
                        accept="image/*"
                        className="w-full px-3 py-2 rounded-sm outline-none sidebar-input sidebar-border sidebar-text file:mr-4 file:py-2 file:px-4 file:rounded file:border-0 file:text-sm file:font-semibold file:bg-primary file:text-white hover:file:bg-primary/90"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium mb-1 sidebar-text">
                        Favicon
                      </label>
                      <input
                        type="file"
                        name="favicon"
                        onChange={handleFileChange}
                        accept="image/*"
                        className="w-full px-3 py-2 rounded-sm outline-none sidebar-input sidebar-border sidebar-text file:mr-4 file:py-2 file:px-4 file:rounded file:border-0 file:text-sm file:font-semibold file:bg-primary file:text-white hover:file:bg-primary/90"
                      />
                    </div>
                  </div>
                </div>
                <div>
                  <div className="flex justify-between items-center mb-2">
                    <h4 className="font-medium sidebar-text">Allowed IPs</h4>
                    <button
                      type="button"
                      onClick={addIpField}
                      className="text-primary hover:text-primary/80 text-sm"
                    >
                      + Add IP
                    </button>
                  </div>
                  {formData.allowedIps.length === 0 && (
                    <p className="text-gray-500 text-sm mb-2 sidebar-secondary-text">
                      No IP addresses added. Add IPs to restrict access.
                    </p>
                  )}
                  {formData.allowedIps.map((ip, index) => (
                    <div key={index} className="flex items-center mb-2">
                      <input
                        type="text"
                        value={ip}
                        onChange={(e) => handleIpChange(index, e.target.value)}
                        className="w-full px-3 py-2 rounded-sm outline-none sidebar-input sidebar-border sidebar-text"
                        placeholder="Enter IP address"
                      />
                      <button
                        type="button"
                        onClick={() => removeIpField(index)}
                        className="ml-2 text-red-500 hover:text-red-700"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
                <div className="flex justify-end pt-4 border-t sidebar-border">
                  <button
                    type="button"
                    onClick={closeDrawer}
                    disabled={isSubmitting}
                    className="px-4 py-2 rounded-md border mr-2 sidebar-border sidebar-secondary-text disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="bg-primary text-white px-4 py-2 rounded-md hover:bg-primary/90 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {isSubmitting
                      ? editingId
                        ? "Updating..."
                        : "Creating..."
                      : editingId
                      ? "Update"
                      : "Create"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* Deploy Merchant Modal */}
      {isDeployModalOpen && selectedMerchant && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          <div
            className="fixed inset-0 bg-black/40 backdrop-blur-sm"
            onClick={closeDeployModal}
          />
          <div className="relative bg-white dark:bg-gray-800 rounded-lg shadow-xl w-full max-w-md mx-4">
            <div className="flex items-center justify-between px-6 py-4 border-b border-gray-200 dark:border-gray-700">
              <div className="flex items-center gap-2">
                <Rocket className="w-5 h-5 text-blue-600" />
                <h2 className="text-xl font-bold text-gray-900 dark:text-white">
                  Deploy Merchant
                </h2>
              </div>
              <button
                onClick={closeDeployModal}
                className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300"
              >
                <X className="w-6 h-6" />
              </button>
            </div>
            <div className="px-6 py-4">
              <p className="text-sm text-gray-600 dark:text-gray-300 mb-4">
                Select a domain to deploy merchant {selectedMerchant.name}:
              </p>
              <div className="mb-4">
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                  Available Domains
                </label>
                <div className="relative">
                  <select
                    value={selectedDomain}
                    onChange={(e) => setSelectedDomain(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500 appearance-none pr-10"
                  >
                    {(() => {
                      // Get domains from merchant, with fallback to chatDomain
                      const domains =
                        selectedMerchant.domains &&
                        selectedMerchant.domains.length > 0
                          ? selectedMerchant.domains
                          : selectedMerchant.originalData?.chatDomain
                          ? [selectedMerchant.originalData.chatDomain]
                          : [];

                      return domains.length > 0 ? (
                        domains.map((domain, index) => (
                          <option key={index} value={domain}>
                            {domain}
                          </option>
                        ))
                      ) : (
                        <option value="">No domains available</option>
                      );
                    })()}
                  </select>
                  <ChevronDown className="absolute right-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-gray-400 pointer-events-none" />
                </div>
              </div>
            </div>
            <div className="flex justify-end gap-3 px-6 py-4 border-t border-gray-200 dark:border-gray-700">
              <button
                onClick={closeDeployModal}
                className="px-4 py-2 text-gray-700 dark:text-gray-300 bg-gray-100 dark:bg-gray-700 rounded-md hover:bg-gray-200 dark:hover:bg-gray-600 transition"
              >
                Cancel
              </button>
              <button
                onClick={handleDeploy}
                className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 transition"
              >
                Deploy
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Reset Password Modal */}
      {isResetPasswordModalOpen && selectedMerchant && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          <div
            className="fixed inset-0 bg-black/40 backdrop-blur-sm"
            onClick={closeResetPasswordModal}
          />
          <div className="relative bg-white dark:bg-gray-800 rounded-lg shadow-xl w-full max-w-md mx-4">
            <div className="px-6 py-4 border-b border-gray-200 dark:border-gray-700">
              <h2 className="text-xl font-bold text-gray-900 dark:text-white">
                Confirm Reset Password
              </h2>
            </div>
            <div className="px-6 py-4">
              <p className="text-sm text-gray-600 dark:text-gray-300">
                Are you sure you want to reset the password for this merchant?
              </p>
            </div>
            <div className="flex justify-end gap-3 px-6 py-4 border-t border-gray-200 dark:border-gray-700">
              <button
                onClick={closeResetPasswordModal}
                className="px-4 py-2 text-gray-700 dark:text-gray-300 bg-gray-100 dark:bg-gray-700 rounded-md hover:bg-gray-200 dark:hover:bg-gray-600 transition"
              >
                Cancel
              </button>
              <button
                onClick={handleResetPassword}
                className="px-4 py-2 bg-red-600 text-white rounded-md hover:bg-red-700 transition"
              >
                Confirm
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Chat Approval Modal */}
      {isChatModalOpen && selectedMerchant && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          <div
            className="fixed inset-0 bg-black/40 backdrop-blur-sm"
            onClick={closeChatModal}
          />
          <div className="relative bg-white dark:bg-gray-800 rounded-lg shadow-xl w-full max-w-md mx-4">
            <div className="flex items-center justify-between px-6 py-4 border-b border-gray-200 dark:border-gray-700">
              <div className="flex items-center gap-2">
                <MessageCircle className="w-5 h-5 text-blue-500" />
                <h2 className="text-xl font-bold text-gray-900 dark:text-white">
                  Integration Activation
                </h2>
              </div>
              <button
                onClick={closeChatModal}
                className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300"
              >
                <X className="w-6 h-6" />
              </button>
            </div>
            <div className="px-6 py-4">
              <p className="text-sm text-gray-600 dark:text-gray-300">
                Are you sure you want to activate integration for{" "}
                {selectedMerchant.name}?
              </p>
            </div>
            <div className="flex justify-end gap-3 px-6 py-4 border-t border-gray-200 dark:border-gray-700">
              <button
                onClick={closeChatModal}
                className="px-4 py-2 text-gray-700 dark:text-gray-300 bg-gray-100 dark:bg-gray-700 rounded-md hover:bg-gray-200 dark:hover:bg-gray-600 transition"
              >
                Cancel
              </button>
              <button
                onClick={handleApproveChat}
                className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 transition"
              >
                Activate
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Merchant Modal */}
      {isDeleteModalOpen && selectedMerchant && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          <div
            className="fixed inset-0 bg-black/40 backdrop-blur-sm"
            onClick={closeDeleteModal}
          />
          <div className="relative bg-white dark:bg-gray-800 rounded-lg shadow-xl w-full max-w-md mx-4">
            <div className="flex items-center justify-between px-6 py-4 border-b border-gray-200 dark:border-gray-700">
              <div className="flex items-center gap-2">
                <Trash2 className="w-5 h-5 text-red-600" />
                <h2 className="text-xl font-bold text-gray-900 dark:text-white">
                  Delete Merchant
                </h2>
              </div>
              <button
                onClick={closeDeleteModal}
                className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300"
              >
                <X className="w-6 h-6" />
              </button>
            </div>
            <div className="px-6 py-4">
              <p className="text-sm text-gray-600 dark:text-gray-300">
                Are you sure you want to delete merchant{" "}
                <span className="font-semibold">{selectedMerchant.name}</span>?
                This action cannot be undone.
              </p>
            </div>
            <div className="flex justify-end gap-3 px-6 py-4 border-t border-gray-200 dark:border-gray-700">
              <button
                onClick={closeDeleteModal}
                className="px-4 py-2 text-gray-700 dark:text-gray-300 bg-gray-100 dark:bg-gray-700 rounded-md hover:bg-gray-200 dark:hover:bg-gray-600 transition"
              >
                Cancel
              </button>
              <button
                onClick={handleDelete}
                className="px-4 py-2 bg-red-600 text-white rounded-md hover:bg-red-700 transition"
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
