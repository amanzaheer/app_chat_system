

export const exportToCSV = (data, columns, filename = "data") => {
  if (!data || data.length === 0) {
    alert("No data to export");
    return;
  }

  const headers = columns
    .filter((col) => col.field && col.headerName)
    .map((col) => col.headerName);

  const rows = data.map((item) => {
    return columns
      .filter((col) => col.field && col.headerName)
      .map((col) => {
        let value = item[col.field];

        if (value && typeof value === "object") {
          if (value.name) return value.name;
          if (value.firstName && value.lastName)
            return `${value.firstName} ${value.lastName}`;
          return JSON.stringify(value);
        }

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


export const exportGridToCSV = (gridRef, columns, filename = "data") => {
  if (!gridRef.current || !gridRef.current.api) {
    alert("Grid not ready for export");
    return;
  }
  try {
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
    exportToCSV(allData, columns, filename);
  } catch (error) {
    console.error("Error exporting data:", error);
    alert("Error exporting data. Please try again.");
  }
};
export const getPaginationConfig = (pageSize = 25) => ({
  pagination: true,
  paginationPageSize: pageSize,
  paginationPageSizeSelector: [10, 25, 50, 100],
  suppressPaginationPanel: false,
  paginationAutoPageSize: false,
  suppressPaginationRange: true,
});
export const getSearchConfig = () => ({
  quickFilterText: "",
  suppressMenuHide: true,
  suppressColumnVirtualisation: false,
  suppressRowVirtualisation: false,
});

export const getDefaultColDef = () => ({
  sortable: true,
  filter: true,
  resizable: true,
  flex: 1,
  minWidth: 100,
});

export const getTableClasses = () => ({
  container:
    "ag-theme-alpine w-full rounded-lg shadow sidebar-table-bg h-[600px] overflow-hidden",
  loading: "flex items-center justify-center h-full",
  noRows: "flex items-center justify-center h-32",
});
