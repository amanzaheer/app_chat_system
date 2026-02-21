import fileService from "./fileService";

export const handleFileUpload = async (
  file,
  chatId,
  sendFileMessage,
  replyToMessage = null
) => {
  try {
    const validation = fileService.validateFile(file);
    if (!validation.isValid) {
      throw new Error(validation.errors.join(", "));
    }

    const fileCategory = fileService.getFileTypeCategory(file.type);
    let messageType = 2; 

    switch (fileCategory) {
      case "image":
        messageType = 2; 
        break;
      case "video":
        messageType = 3;
        break;
      case "audio":
        messageType = 4; 
        break;
      default:
        messageType = 2; 
    }
    await sendFileMessage(
      chatId,
      file,
      messageType,
      replyToMessage?._id || null,
      replyToMessage
    );

    return { success: true };
  } catch (error) {
    throw error;
  }
};
export const handleMultipleFileUpload = async (
  files,
  chatId,
  sendFileMessage,
  replyToMessage = null
) => {
  const results = [];

  try {
    const uploaded = await fileService.uploadMultiple(files);

    const fileByName = new Map(files.map((f) => [f.name, f]));

    for (const uploadedItem of uploaded) {
      const originalFile = fileByName.get(uploadedItem.name) || files[0];
      try {
        await sendFileMessage({
          chatId,
          file: originalFile,
          messageType: 2,
          replyToMessageId: replyToMessage?._id || null,
          replyToMessage,
          preUploadedData: uploadedItem, 
        });
        results.push({ file: uploadedItem.name, success: true });
      } catch (err) {
        results.push({
          file: uploadedItem.name,
          success: false,
          error: err.message,
        });
      }
    }
  } catch (batchError) {
    for (const file of files) {
      try {
        const result = await handleFileUpload(
          file,
          chatId,
          sendFileMessage,
          replyToMessage
        );
        results.push({ file: file.name, success: true, result });
      } catch (error) {
        results.push({ file: file.name, success: false, error: error.message });
      }
    }
  }

  return results;
};

export const getFilePreviewData = (file) => {
  return {
    name: file.name,
    size: fileService.formatFileSize(file.size),
    type: file.type,
    category: fileService.getFileTypeCategory(file.type),
    icon: fileService.getFileIcon(file.type),
    isValid: fileService.validateFile(file).isValid,
    errors: fileService.validateFile(file).errors,
  };
};

export const createFileInput = (options = {}) => {
  const input = document.createElement("input");
  input.type = "file";
  input.accept = options.accept || "*/*";
  input.multiple = options.multiple || false;
  input.style.display = "none";

  return input;
};

export const handleFileInputChange = (
  event,
  chatId,
  sendFileMessage,
  replyToMessage = null
) => {
  const files = Array.from(event.target.files);

  if (files.length === 0) return;

  if (files.length === 1) {
    return handleFileUpload(files[0], chatId, sendFileMessage, replyToMessage);
  } else {
    return handleMultipleFileUpload(
      files,
      chatId,
      sendFileMessage,
      replyToMessage
    );
  }
};

export const createDragDropHandlers = (
  chatId,
  sendFileMessage,
  replyToMessage = null
) => {
  const handleDragOver = (e) => {
    e.preventDefault();
    e.stopPropagation();
    e.dataTransfer.dropEffect = "copy";
  };

  const handleDragEnter = (e) => {
    e.preventDefault();
    e.stopPropagation();
  };

  const handleDragLeave = (e) => {
    e.preventDefault();
    e.stopPropagation();
  };

  const handleDrop = async (e) => {
    e.preventDefault();
    e.stopPropagation();

    const files = Array.from(e.dataTransfer.files);

    if (files.length === 0) return;

    try {
      if (files.length === 1) {
        await handleFileUpload(
          files[0],
          chatId,
          sendFileMessage,
          replyToMessage
        );
      } else {
        await handleMultipleFileUpload(
          files,
          chatId,
          sendFileMessage,
          replyToMessage
        );
      }
    } catch (error) {
    }
  };

  return {
    onDragOver: handleDragOver,
    onDragEnter: handleDragEnter,
    onDragLeave: handleDragLeave,
    onDrop: handleDrop,
  };
};

export const FILE_TYPE_FILTERS = {
  images: {
    accept: "image/*",
    description: "Images (JPEG, PNG, GIF, WebP)",
    maxSize: 10 * 1024 * 1024, 
  },
  documents: {
    accept: ".pdf,.doc,.docx,.txt,.xls,.xlsx,.ppt,.pptx",
    description: "Documents (PDF, Word, Excel, PowerPoint)",
    maxSize: 10 * 1024 * 1024, // 10MB
  },
  media: {
    accept: "image/*,video/*,audio/*",
    description: "Media files (Images, Videos, Audio)",
    maxSize: 50 * 1024 * 1024, // 50MB
  },
  all: {
    accept: "*/*",
    description: "All files",
    maxSize: 10 * 1024 * 1024, // 10MB
  },
};

export const isFileTypeSupported = (fileType) => {
  const validation = fileService.validateFile({ type: fileType, size: 0 });
  return validation.isValid;
};

export const getFileTypeDescription = (fileType) => {
  const category = fileService.getFileTypeCategory(fileType);
  const descriptions = {
    image: "Image file",
    video: "Video file",
    audio: "Audio file",
    pdf: "PDF document",
    document: "Document",
    spreadsheet: "Spreadsheet",
    presentation: "Presentation",
    archive: "Archive file",
    file: "File",
  };
  return descriptions[category] || "Unknown file type";
};

export default {
  handleFileUpload,
  handleMultipleFileUpload,
  getFilePreviewData,
  createFileInput,
  handleFileInputChange,
  createDragDropHandlers,
  FILE_TYPE_FILTERS,
  isFileTypeSupported,
  getFileTypeDescription,
};
