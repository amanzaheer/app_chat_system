import api from "./api";

class FileService {
  // Upload single file to S3-backed backend
  async uploadFile(file, onProgress = null) {
    try {
      // Validate file size (10MB limit)
      const maxSize = 10 * 1024 * 1024; // 10MB
      if (file.size > maxSize) {
        throw new Error("File size exceeds 10MB limit");
      }

      // Validate file type
      // Note: Supported file types are based on backend API acceptance
      // These MIME types match what the backend /s3/upload endpoint accepts
      const allowedTypes = [
        "image/jpeg",
        "image/jpg",
        "image/png",
        "image/gif",
        "image/webp",
        "application/pdf",
        "text/plain",
        "application/msword",
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        "application/vnd.ms-excel",
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "application/vnd.ms-powerpoint",
        "application/vnd.openxmlformats-officedocument.presentationml.presentation",
        "application/zip",
        "application/x-zip-compressed", // Additional ZIP MIME type variation
        "application/x-zip", // Additional ZIP MIME type variation
        "application/x-rar-compressed",
        "application/x-rar", // Additional RAR MIME type variation
        "video/mp4",
        "video/avi",
        "video/mov", // MOV files (non-standard but commonly used)
        "video/quicktime", // MOV files (standard MIME type)
        "video/x-msvideo", // AVI alternative
        "video/mpeg", // MPEG video
        "video/x-m4v", // M4V files
        "video/webm", // WebM video
        "audio/mp3",
        "audio/wav",
        "audio/mpeg",
      ];

      // Check MIME type first
      if (!allowedTypes.includes(file.type)) {
        // Fallback: Check file extension for ZIP/RAR/Video files (browsers sometimes report wrong MIME types)
        const fileName = file.name.toLowerCase();
        const zipExtensions = [".zip"];
        const rarExtensions = [".rar"];
        const videoExtensions = [".mp4", ".avi", ".mov", ".m4v", ".webm"];

        const isZipByExtension = zipExtensions.some((ext) =>
          fileName.endsWith(ext)
        );
        const isRarByExtension = rarExtensions.some((ext) =>
          fileName.endsWith(ext)
        );
        const isVideoByExtension = videoExtensions.some((ext) =>
          fileName.endsWith(ext)
        );

        if (!isZipByExtension && !isRarByExtension && !isVideoByExtension) {
          throw new Error("File type not supported");
        }
        // If it's a ZIP/RAR/Video by extension, allow it even if MIME type doesn't match
      }

      // Create FormData for file upload
      const formData = new FormData();
      formData.append("file", file);

      // Make the upload request with progress tracking (S3 single upload)
      const response = await api.post("/s3/upload", formData, {
        headers: {
          "Content-Type": "multipart/form-data",
        },
        onUploadProgress: (progressEvent) => {
          if (onProgress && progressEvent.total) {
            const progress = Math.round(
              (progressEvent.loaded * 100) / progressEvent.total
            );
            onProgress(progress);
          }
        },
        timeout: 60000, // 60 seconds timeout for file uploads
      });

      // Normalize shape to return the uploaded file object directly
      // Expected response: { success, message, data: { message, file: { id,name,url,size,type,createdAt } } }
      const filePayload =
        response?.data?.data?.file || response?.data?.file || response?.data;

      return filePayload;
    } catch (error) {
      // Handle specific error cases
      // Check for response status in multiple possible locations
      // Axios errors have error.response.status, but we check all possibilities
      const status =
        error?.response?.status ||
        error?.status ||
        error?.statusCode ||
        (error?.response?.statusText?.includes("413") ? 413 : null);

      const data = error?.response?.data || error?.data;
      const responseText = error?.response?.statusText || "";

      // Check if it's a 413 error (Content Too Large)
      if (
        status === 413 ||
        responseText.includes("413") ||
        responseText.includes("Too Large") ||
        responseText.includes("Content Too Large")
      ) {
        // Server rejected due to file size - check if server message provides more info
        const serverMessage = data?.message || data?.error || "";
        if (
          serverMessage.toLowerCase().includes("size") ||
          serverMessage.toLowerCase().includes("large")
        ) {
          throw new Error(serverMessage);
        }
        throw new Error(
          "File too large. The server rejected the file. Please try a smaller file."
        );
      }

      if (status) {
        switch (status) {
          case 415:
            throw new Error("File type not supported.");
          case 400:
            throw new Error(data?.message || "Invalid file format.");
          default:
            throw new Error(
              data?.message || data?.error || "Upload failed. Please try again."
            );
        }
      } else if (error.code === "ECONNABORTED") {
        throw new Error("Upload timeout. Please try again.");
      } else if (error.message && !error.message.includes("Network Error")) {
        // If error already has a message and it's not the generic network error, use it
        throw error;
      } else {
        // For network errors, provide more context
        const hasRequest = error?.request !== undefined;
        if (hasRequest && !error?.response) {
          throw new Error(
            "Network error. Please check your connection and try again."
          );
        }
        throw new Error(
          error?.message || "Network error. Please check your connection."
        );
      }
    }
  }

  // Upload multiple files to S3-backed backend
  async uploadMultiple(files, onProgress = null) {
    try {
      const formData = new FormData();
      for (const f of files) {
        formData.append("files", f);
      }

      const response = await api.post("/s3/upload-multiple", formData, {
        headers: {
          "Content-Type": "multipart/form-data",
        },
        // Note: browsers do not provide per-file progress for multi-part batches reliably
        onUploadProgress: (progressEvent) => {
          if (onProgress && progressEvent.total) {
            const progress = Math.round(
              (progressEvent.loaded * 100) / progressEvent.total
            );
            onProgress(progress);
          }
        },
        timeout: 120000,
      });

      // Expected response: { success, data: { message, files: [ { id,name,url,size,type,createdAt }, ... ] } }
      const filesPayload =
        response?.data?.data?.files || response?.data?.files || [];
      return filesPayload;
    } catch (error) {
      // Check for response status in multiple possible locations
      const status =
        error?.response?.status || error?.status || error?.statusCode;
      const data = error?.response?.data || error?.data;

      if (status) {
        switch (status) {
          case 413:
            throw new Error("Files too large. Maximum size is 10MB per file.");
          case 415:
            throw new Error("One or more file types are not supported.");
          default:
            throw new Error(data?.message || "Multi-upload failed. Try again.");
        }
      } else if (error.message) {
        // If error already has a message, use it
        throw error;
      } else {
        throw new Error("Network error during multi-upload.");
      }
    }
  }

  // Delete a file by id on S3-backed backend
  async deleteFile(fileId) {
    if (!fileId) throw new Error("fileId is required to delete file");
    try {
      const response = await api.delete(`/s3/${fileId}`);
      return response?.data || { success: true };
    } catch (error) {
      throw error;
    }
  }

  // Get file URL from backend response
  getFileUrl(fileData) {
    if (!fileData) {
      return null;
    }

    // Handle different response formats - prioritize S3 URLs
    if (fileData.fileUrl) {
      return fileData.fileUrl;
    }

    if (fileData.url) {
      return fileData.url;
    }

    if (fileData.storagePath) {
      // Handle Windows absolute path from your backend
      // Convert: "C:\Users\hp\Downloads\replyway_backend3\uploads\document\file-17584745432"
      // To: "http://localhost:8000/uploads/document/file-17584745432"

      let relativePath = fileData.storagePath;

      // If it's a Windows absolute path, extract the relative part
      if (relativePath.includes("\\uploads\\")) {
        // Extract everything after \uploads\
        const uploadsIndex = relativePath.indexOf("\\uploads\\");
        relativePath = relativePath.substring(uploadsIndex + 1); // +1 to include the \
        // Convert backslashes to forward slashes
        relativePath = relativePath.replace(/\\/g, "/");
      } else if (relativePath.includes("/uploads/")) {
        // If it's already using forward slashes, extract after /uploads/
        const uploadsIndex = relativePath.indexOf("/uploads/");
        relativePath = relativePath.substring(uploadsIndex);
      }

      // Ensure it starts with /
      if (!relativePath.startsWith("/")) {
        relativePath = "/" + relativePath;
      }

      // Construct full URL
      const apiBaseURL =
        import.meta.env.VITE_API_BASE_URL || "https://dev_api.replyway.com/api/v1";
      const baseURL = apiBaseURL.replace("/api/v1", "");
      const finalUrl = `${baseURL}${relativePath}`;
      return finalUrl;
    }

    if (fileData.path) {
      // If backend returns relative path, construct full URL
      const apiBaseURL =
        import.meta.env.VITE_API_BASE_URL || "https://dev_api.replyway.com/api/v1";
      const baseURL = apiBaseURL.replace("/api/v1", ""); // Remove /api/v1 for file URLs
      const cleanPath = fileData.path.startsWith("/")
        ? fileData.path.substring(1)
        : fileData.path;
      return `${baseURL}/${cleanPath}`;
    }

    // Fallback: if message field contains a URL (for S3 responses)
    if (
      fileData.message &&
      typeof fileData.message === "string" &&
      fileData.message.startsWith("http")
    ) {
      return fileData.message;
    }

    return null;
  }

  // Get file type category for UI display
  getFileTypeCategory(fileType) {
    if (fileType.startsWith("image/")) {
      return "image";
    } else if (fileType.startsWith("video/")) {
      return "video";
    } else if (fileType.startsWith("audio/")) {
      return "audio";
    } else if (fileType === "application/pdf") {
      return "pdf";
    } else if (fileType.includes("word") || fileType.includes("document")) {
      return "document";
    } else if (fileType.includes("excel") || fileType.includes("spreadsheet")) {
      return "spreadsheet";
    } else if (
      fileType.includes("powerpoint") ||
      fileType.includes("presentation")
    ) {
      return "presentation";
    } else if (fileType.includes("zip") || fileType.includes("rar")) {
      return "archive";
    } else {
      return "file";
    }
  }

  // Get file icon based on type
  getFileIcon(fileType) {
    const category = this.getFileTypeCategory(fileType);

    const icons = {
      image: "🖼️",
      video: "🎥",
      audio: "🎵",
      pdf: "📄",
      document: "📝",
      spreadsheet: "📊",
      presentation: "📽️",
      archive: "📦",
      file: "📎",
    };

    return icons[category] || icons.file;
  }

  // Format file size for display
  formatFileSize(bytes) {
    if (bytes === 0) return "0 Bytes";

    const k = 1024;
    const sizes = ["Bytes", "KB", "MB", "GB"];
    const i = Math.floor(Math.log(bytes) / Math.log(k));

    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + " " + sizes[i];
  }

  // Get user-friendly list of supported file types
  getSupportedFileTypesMessage() {
    // Shorter, more concise message
    return "Supported: Images, PDF, Office docs, Archives, Videos, Audio";
  }

  // Validate file before upload
  validateFile(file) {
    const errors = [];

    // Check file size (10MB limit)
    const maxSize = 10 * 1024 * 1024;
    if (file.size > maxSize) {
      errors.push(
        `File size (${this.formatFileSize(file.size)}) exceeds 10MB limit`
      );
    }

    // Check file type
    // Note: Supported file types are based on backend API acceptance
    // These MIME types match what the backend /s3/upload endpoint accepts
    const allowedTypes = [
      "image/jpeg",
      "image/jpg",
      "image/png",
      "image/gif",
      "image/webp",
      "application/pdf",
      "text/plain",
      "application/msword",
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      "application/vnd.ms-excel",
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "application/vnd.ms-powerpoint",
      "application/vnd.openxmlformats-officedocument.presentationml.presentation",
      "application/zip",
      "application/x-zip-compressed", // Additional ZIP MIME type variation
      "application/x-zip", // Additional ZIP MIME type variation
      "application/x-rar-compressed",
      "application/x-rar", // Additional RAR MIME type variation
      "video/mp4",
      "video/avi",
      "video/mov", // MOV files (non-standard but commonly used)
      "video/quicktime", // MOV files (standard MIME type)
      "video/x-msvideo", // AVI alternative
      "video/mpeg", // MPEG video
      "video/x-m4v", // M4V files
      "video/webm", // WebM video
      "audio/mp3",
      "audio/wav",
      "audio/mpeg",
    ];

    // Check MIME type first
    if (!allowedTypes.includes(file.type)) {
      // Fallback: Check file extension for ZIP/RAR/Video files (browsers sometimes report wrong MIME types)
      const fileName = file.name.toLowerCase();
      const zipExtensions = [".zip"];
      const rarExtensions = [".rar"];
      const videoExtensions = [".mp4", ".avi", ".mov", ".m4v", ".webm"];

      const isZipByExtension = zipExtensions.some((ext) =>
        fileName.endsWith(ext)
      );
      const isRarByExtension = rarExtensions.some((ext) =>
        fileName.endsWith(ext)
      );
      const isVideoByExtension = videoExtensions.some((ext) =>
        fileName.endsWith(ext)
      );

      if (!isZipByExtension && !isRarByExtension && !isVideoByExtension) {
        // Show meaningful message with supported file types
        errors.push(this.getSupportedFileTypesMessage());
      }
      // If it's a ZIP/RAR/Video by extension, allow it even if MIME type doesn't match
    }

    return {
      isValid: errors.length === 0,
      errors,
    };
  }

  // Create file message data for chat
  createFileMessageData(fileData, file, messageType = 2) {
    // Support both wrapped {success,message,data} and raw objects
    const body = fileData && fileData.data ? fileData.data : fileData;

    const fileUrl = this.getFileUrl(body);
    // Use backend file type if available, otherwise use original file type
    const finalFileType = body.type || file.type;
    const category = this.getFileTypeCategory(finalFileType);

    const result = {
      messageType, // 2 for file messages
      fileUrl,
      fileName: body.name || file.name, // Use backend name if available
      fileSize: body.size || file.size, // Use backend size if available
      fileType: finalFileType, // Use backend type if available
      fileCategory: category,
      fileIcon: this.getFileIcon(finalFileType),
      // For images, we might want to include thumbnail or preview
      ...(category === "image" && {
        imageUrl: fileUrl,
        thumbnailUrl: fileUrl, // Backend might provide thumbnail
      }),
      // Additional metadata from backend
      fileId: body._id || body.id, // Support legacy and S3 id
      storagePath: body.storagePath, // Legacy local storage path (may be undefined on S3)
      uploadedAt: body.createdAt || new Date().toISOString(),
      originalName: file.name,
    };

    return result;
  }
}

const fileService = new FileService();
export default fileService;
