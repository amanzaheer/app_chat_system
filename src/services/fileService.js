import api from "./api";

class FileService {
  async uploadFile(file, onProgress = null) {
    try {
      const maxSize = 10 * 1024 * 1024; // 10MB
      if (file.size > maxSize) {
        throw new Error("File size exceeds 10MB limit");
      }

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
        "application/x-zip-compressed", 
        "application/x-zip", 
        "application/x-rar-compressed",
        "application/x-rar", 
        "video/mp4",
        "video/avi",
        "video/mov", 
        "video/quicktime", 
        "video/x-msvideo",
        "video/mpeg", 
        "video/x-m4v", 
        "video/webm", 
        "audio/mp3",
        "audio/wav",
        "audio/mpeg",
      ];

      if (!allowedTypes.includes(file.type)) {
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
      }
      const formData = new FormData();
      formData.append("file", file);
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
        timeout: 60000,
      });

      const filePayload =
        response?.data?.data?.file || response?.data?.file || response?.data;

      return filePayload;
    } catch (error) {
      const status =
        error?.response?.status ||
        error?.status ||
        error?.statusCode ||
        (error?.response?.statusText?.includes("413") ? 413 : null);

      const data = error?.response?.data || error?.data;
      const responseText = error?.response?.statusText || "";

      if (
        status === 413 ||
        responseText.includes("413") ||
        responseText.includes("Too Large") ||
        responseText.includes("Content Too Large")
      ) {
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
        throw error;
      } else {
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

      const filesPayload =
        response?.data?.data?.files || response?.data?.files || [];
      return filesPayload;
    } catch (error) {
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
        throw error;
      } else {
        throw new Error("Network error during multi-upload.");
      }
    }
  }

  async deleteFile(fileId) {
    if (!fileId) throw new Error("fileId is required to delete file");
    try {
      const response = await api.delete(`/s3/${fileId}`);
      return response?.data || { success: true };
    } catch (error) {
      throw error;
    }
  }

  getFileUrl(fileData) {
    if (!fileData) {
      return null;
    }

    if (fileData.fileUrl) {
      return fileData.fileUrl;
    }

    if (fileData.url) {
      return fileData.url;
    }
    if (fileData.storagePath) {
      let relativePath = fileData.storagePath;

      if (relativePath.includes("\\uploads\\")) {
        const uploadsIndex = relativePath.indexOf("\\uploads\\");
        relativePath = relativePath.substring(uploadsIndex + 1); // +1 to include the \
        relativePath = relativePath.replace(/\\/g, "/");
      } else if (relativePath.includes("/uploads/")) {
        const uploadsIndex = relativePath.indexOf("/uploads/");
        relativePath = relativePath.substring(uploadsIndex);
      }

      if (!relativePath.startsWith("/")) {
        relativePath = "/" + relativePath;
      }

      const apiBaseURL =
        import.meta.env.VITE_API_BASE_URL || "https://dev_api.replyway.com/api/v1";
      const baseURL = apiBaseURL.replace("/api/v1", "");
      const finalUrl = `${baseURL}${relativePath}`;
      return finalUrl;
    }

    if (fileData.path) {
      const apiBaseURL =
        import.meta.env.VITE_API_BASE_URL || "https://dev_api.replyway.com/api/v1";
      const baseURL = apiBaseURL.replace("/api/v1", ""); // Remove /api/v1 for file URLs
      const cleanPath = fileData.path.startsWith("/")
        ? fileData.path.substring(1)
        : fileData.path;
      return `${baseURL}/${cleanPath}`;
    }

    if (
      fileData.message &&
      typeof fileData.message === "string" &&
      fileData.message.startsWith("http")
    ) {
      return fileData.message;
    }

    return null;
  }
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

  formatFileSize(bytes) {
    if (bytes === 0) return "0 Bytes";

    const k = 1024;
    const sizes = ["Bytes", "KB", "MB", "GB"];
    const i = Math.floor(Math.log(bytes) / Math.log(k));

    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + " " + sizes[i];
  }

  getSupportedFileTypesMessage() {
    return "Supported: Images, PDF, Office docs, Archives, Videos, Audio";
  }

  validateFile(file) {
    const errors = [];

    const maxSize = 10 * 1024 * 1024;
    if (file.size > maxSize) {
      errors.push(
        `File size (${this.formatFileSize(file.size)}) exceeds 10MB limit`
      );
    }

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
      "application/x-zip-compressed", 
      "application/x-zip", 
      "application/x-rar-compressed",
      "application/x-rar", 
      "video/mp4",
      "video/avi",
      "video/mov", 
      "video/quicktime", 
      "video/x-msvideo", 
      "video/mpeg", 
      "video/x-m4v", 
      "video/webm", 
      "audio/mp3",
      "audio/wav",
      "audio/mpeg",
    ];

    if (!allowedTypes.includes(file.type)) {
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
