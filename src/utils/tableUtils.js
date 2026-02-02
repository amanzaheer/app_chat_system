// Table utility functions for pagination, search, and export

/**
 * Export data to CSV format
 * @param {Array} data - Array of objects to export
 * @param {Array} columns - Array of column definitions
 * @param {string} filename - Name of the CSV file
 */
export const exportToCSV = (data, columns, filename = "data") => {
  if (!data || data.length === 0) {
    alert("No data to export");
    return;
  }

  // Get column headers
  const headers = columns
    .filter((col) => col.field && col.headerName)
    .map((col) => col.headerName);

  // Get data rows
  const rows = data.map((item) => {
    return columns
      .filter((col) => col.field && col.headerName)
      .map((col) => {
        let value = item[col.field];

        // Handle nested objects
        if (value && typeof value === "object") {
          if (value.name) return value.name;
          if (value.firstName && value.lastName)
            return `${value.firstName} ${value.lastName}`;
          return JSON.stringify(value);
        }

        // Handle dates
        if (value && typeof value === "string" && value.includes("T")) {
          try {
            return new Date(value).toLocaleDateString();
          } catch (e) {
            return value;
          }
        }

        return value || "";
      });
  });

  // Create CSV content
  const csvContent = [
    headers.join(","),
    ...rows.map((row) =>
      row
        .map((cell) =>
          typeof cell === "string" && cell.includes(",")
            ? `"${cell.replace(/"/g, '""')}"`
            : cell
        )
        .join(",")
    ),
  ].join("\n");

  // Create and download file
  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const link = document.createElement("a");
  const url = URL.createObjectURL(blob);
  link.setAttribute("href", url);
  link.setAttribute(
    "download",
    `${filename}_${new Date()
      .toISOString()
      .split("T")[0]
      .replace(/-/g, "_")}.csv`
  );
  link.style.visibility = "hidden";
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
};

/**
 * Export data from AG Grid to CSV
 * @param {Object} gridRef - AG Grid reference
 * @param {Array} columns - Array of column definitions
 * @param {string} filename - Name of the CSV file
 */
export const exportGridToCSV = (gridRef, columns, filename = "data") => {
  if (!gridRef.current || !gridRef.current.api) {
    alert("Grid not ready for export");
    return;
  }

  try {
    // Get all displayed row data
    const allData = [];
    gridRef.current.api.forEachNode((node) => {
      if (node.data) {
        allData.push(node.data);
      }
    });

    if (allData.length === 0) {
      alert("No data to export");
      return;
    }

    // Use the existing exportToCSV function
    exportToCSV(allData, columns, filename);
  } catch (error) {
    console.error("Error exporting data:", error);
    alert("Error exporting data. Please try again.");
  }
};

/**
 * Get AG Grid pagination configuration
 * @param {number} pageSize - Number of rows per page (default: 25)
 */
export const getPaginationConfig = (pageSize = 25) => ({
  pagination: true,
  paginationPageSize: pageSize,
  paginationPageSizeSelector: [10, 25, 50, 100],
  suppressPaginationPanel: false,
  paginationAutoPageSize: false,
  suppressPaginationRange: true, // Hide the middle "1 to 10 of 17" text
});

/**
 * Get AG Grid search/filter configuration
 */
export const getSearchConfig = () => ({
  quickFilterText: "",
  suppressMenuHide: true,
  suppressColumnVirtualisation: false,
  suppressRowVirtualisation: false,
});

/**
 * Get default column configuration for tables
 */
export const getDefaultColDef = () => ({
  sortable: true,
  filter: true,
  resizable: true,
  flex: 1,
  minWidth: 100,
});

/**
 * Get common table styling classes
 */
export const getTableClasses = () => ({
  container:
    "ag-theme-alpine w-full rounded-lg shadow sidebar-table-bg h-[600px] overflow-hidden",
  loading: "flex items-center justify-center h-full",
  noRows: "flex items-center justify-center h-32",
});
