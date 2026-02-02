import React, { useState } from "react";
import {
  X,
  Image,
  Video,
  Link as LinkIcon,
  FileText,
  Download,
} from "lucide-react";

export default function MediaLinksDocsModal({ open, onClose, darkMode }) {
  const [activeTab, setActiveTab] = useState("media");

  if (!open) return null;

  // Static sample data - will be replaced with API data later
  const mediaItems = [
    {
      id: 1,
      type: "image",
      url: "#",
      thumbnail: "#",
      name: "photo1.jpg",
      date: "2024-01-15",
    },
    {
      id: 2,
      type: "image",
      url: "#",
      thumbnail: "#",
      name: "photo2.png",
      date: "2024-01-14",
    },
    {
      id: 3,
      type: "video",
      url: "#",
      thumbnail: "#",
      name: "video1.mp4",
      date: "2024-01-13",
    },
    {
      id: 4,
      type: "image",
      url: "#",
      thumbnail: "#",
      name: "photo3.jpg",
      date: "2024-01-12",
    },
    {
      id: 5,
      type: "video",
      url: "#",
      thumbnail: "#",
      name: "video2.mp4",
      date: "2024-01-11",
    },
    {
      id: 6,
      type: "image",
      url: "#",
      thumbnail: "#",
      name: "photo4.jpg",
      date: "2024-01-10",
    },
  ];

  const links = [
    {
      id: 1,
      url: "https://example.com/article1",
      title: "Example Article",
      description: "A great article about...",
      date: "2024-01-15",
    },
    {
      id: 2,
      url: "https://example.com/resource",
      title: "Resource Page",
      description: "Helpful resource for...",
      date: "2024-01-14",
    },
    {
      id: 3,
      url: "https://example.com/tutorial",
      title: "Tutorial Link",
      description: "Step-by-step guide...",
      date: "2024-01-13",
    },
    {
      id: 4,
      url: "https://example.com/docs",
      title: "Documentation",
      description: "Official documentation...",
      date: "2024-01-12",
    },
  ];

  const documents = [
    {
      id: 1,
      name: "document1.pdf",
      size: "2.5 MB",
      date: "2024-01-15",
      type: "pdf",
    },
    {
      id: 2,
      name: "spreadsheet.xlsx",
      size: "1.8 MB",
      date: "2024-01-14",
      type: "excel",
    },
    {
      id: 3,
      name: "presentation.pptx",
      size: "5.2 MB",
      date: "2024-01-13",
      type: "powerpoint",
    },
    {
      id: 4,
      name: "document2.docx",
      size: "890 KB",
      date: "2024-01-12",
      type: "word",
    },
    {
      id: 5,
      name: "archive.zip",
      size: "12.3 MB",
      date: "2024-01-11",
      type: "archive",
    },
  ];

  const formatDate = (dateString) => {
    try {
      const date = new Date(dateString);
      return date.toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
      });
    } catch {
      return dateString;
    }
  };

  const getFileIcon = (type) => {
    switch (type) {
      case "pdf":
        return "📄";
      case "excel":
        return "📊";
      case "powerpoint":
        return "📽️";
      case "word":
        return "📝";
      case "archive":
        return "📦";
      default:
        return "📄";
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-4xl mx-4 max-h-[90vh] rounded-2xl shadow-2xl border sidebar-card-bg sidebar-card-border sidebar-text flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between p-4 sm:p-6 border-b sidebar-border">
          <h2 className="text-xl sm:text-2xl font-semibold sidebar-text">
            Media, Links and Docs
          </h2>
          <button
            onClick={onClose}
            className="p-2 rounded-lg sidebar-hover sidebar-secondary-text hover:text-red-500 transition-colors"
            aria-label="Close"
          >
            <X className="w-5 h-5 sm:w-6 sm:h-6" />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex items-center gap-1 px-4 sm:px-6 border-b sidebar-border overflow-x-auto">
          <button
            onClick={() => setActiveTab("media")}
            className={`relative px-4 sm:px-6 py-4 font-medium transition-colors whitespace-nowrap ${
              activeTab === "media"
                ? "sidebar-text"
                : "sidebar-secondary-text hover:sidebar-text"
            }`}
          >
            <div className="flex items-center gap-2">
              <Image className="w-4 h-4 sm:w-5 sm:h-5" />
              <span className="text-sm sm:text-base">Media</span>
            </div>
            {activeTab === "media" && (
              <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-blue-500 rounded-t-full" />
            )}
          </button>
          <button
            onClick={() => setActiveTab("links")}
            className={`relative px-4 sm:px-6 py-4 font-medium transition-colors whitespace-nowrap ${
              activeTab === "links"
                ? "sidebar-text"
                : "sidebar-secondary-text hover:sidebar-text"
            }`}
          >
            <div className="flex items-center gap-2">
              <LinkIcon className="w-4 h-4 sm:w-5 sm:h-5" />
              <span className="text-sm sm:text-base">Links</span>
            </div>
            {activeTab === "links" && (
              <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-blue-500 rounded-t-full" />
            )}
          </button>
          <button
            onClick={() => setActiveTab("docs")}
            className={`relative px-4 sm:px-6 py-4 font-medium transition-colors whitespace-nowrap ${
              activeTab === "docs"
                ? "sidebar-text"
                : "sidebar-secondary-text hover:sidebar-text"
            }`}
          >
            <div className="flex items-center gap-2">
              <FileText className="w-4 h-4 sm:w-5 sm:h-5" />
              <span className="text-sm sm:text-base">Docs</span>
            </div>
            {activeTab === "docs" && (
              <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-blue-500 rounded-t-full" />
            )}
          </button>
        </div>

        {/* Content Area */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6">
          {activeTab === "media" && (
            <div className="space-y-4">
              {mediaItems.length > 0 ? (
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
                  {mediaItems.map((item) => (
                    <div
                      key={item.id}
                      className="group relative aspect-square rounded-lg overflow-hidden border sidebar-border sidebar-card-bg hover:shadow-lg transition-all cursor-pointer"
                    >
                      {item.type === "image" ? (
                        <div className="w-full h-full bg-gradient-to-br from-blue-400 to-purple-500 flex items-center justify-center">
                          <Image className="w-12 h-12 text-white opacity-80" />
                        </div>
                      ) : (
                        <div className="w-full h-full bg-gradient-to-br from-red-400 to-pink-500 flex items-center justify-center">
                          <Video className="w-12 h-12 text-white opacity-80" />
                        </div>
                      )}
                      <div className="absolute inset-0 bg-black/0 group-hover:bg-black/40 transition-colors flex items-center justify-center">
                        <div className="opacity-0 group-hover:opacity-100 transition-opacity">
                          {item.type === "video" && (
                            <div className="w-16 h-16 rounded-full bg-white/20 backdrop-blur-sm flex items-center justify-center">
                              <Video className="w-8 h-8 text-white" />
                            </div>
                          )}
                        </div>
                      </div>
                      <div className="absolute bottom-0 left-0 right-0 p-2 bg-gradient-to-t from-black/60 to-transparent">
                        <p className="text-xs text-white truncate">
                          {item.name}
                        </p>
                        <p className="text-xs text-white/70">
                          {formatDate(item.date)}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center py-12 text-center">
                  <div className="w-24 h-24 rounded-full bg-gray-100 dark:bg-gray-800 flex items-center justify-center mb-4">
                    <Image className="w-12 h-12 sidebar-secondary-text" />
                  </div>
                  <p className="text-lg font-medium sidebar-text mb-2">
                    No media files
                  </p>
                  <p className="text-sm sidebar-secondary-text">
                    Photos and videos shared in this chat will appear here
                  </p>
                </div>
              )}
            </div>
          )}

          {activeTab === "links" && (
            <div className="space-y-3">
              {links.length > 0 ? (
                links.map((link) => (
                  <a
                    key={link.id}
                    href={link.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="block p-4 rounded-lg border sidebar-border sidebar-card-bg hover:shadow-md transition-all group"
                  >
                    <div className="flex items-start gap-4">
                      <div className="w-12 h-12 rounded-lg bg-gradient-to-br from-blue-500 to-blue-600 flex items-center justify-center flex-shrink-0">
                        <LinkIcon className="w-6 h-6 text-white" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <h3 className="font-medium sidebar-text group-hover:text-blue-500 transition-colors truncate">
                          {link.title}
                        </h3>
                        <p className="text-sm sidebar-secondary-text mt-1 line-clamp-2">
                          {link.description}
                        </p>
                        <div className="flex items-center gap-2 mt-2">
                          <p className="text-xs sidebar-secondary-text truncate flex-1">
                            {link.url}
                          </p>
                          <span className="text-xs sidebar-secondary-text">
                            {formatDate(link.date)}
                          </span>
                        </div>
                      </div>
                    </div>
                  </a>
                ))
              ) : (
                <div className="flex flex-col items-center justify-center py-12 text-center">
                  <div className="w-24 h-24 rounded-full bg-gray-100 dark:bg-gray-800 flex items-center justify-center mb-4">
                    <LinkIcon className="w-12 h-12 sidebar-secondary-text" />
                  </div>
                  <p className="text-lg font-medium sidebar-text mb-2">
                    No links
                  </p>
                  <p className="text-sm sidebar-secondary-text">
                    Links shared in this chat will appear here
                  </p>
                </div>
              )}
            </div>
          )}

          {activeTab === "docs" && (
            <div className="space-y-3">
              {documents.length > 0 ? (
                documents.map((doc) => (
                  <div
                    key={doc.id}
                    className="flex items-center gap-4 p-4 rounded-lg border sidebar-border sidebar-card-bg hover:shadow-md transition-all cursor-pointer group"
                  >
                    <div className="w-12 h-12 rounded-lg bg-gradient-to-br from-gray-500 to-gray-600 flex items-center justify-center flex-shrink-0 text-2xl">
                      {getFileIcon(doc.type)}
                    </div>
                    <div className="flex-1 min-w-0">
                      <h3 className="font-medium sidebar-text group-hover:text-blue-500 transition-colors truncate">
                        {doc.name}
                      </h3>
                      <div className="flex items-center gap-3 mt-1">
                        <span className="text-sm sidebar-secondary-text">
                          {doc.size}
                        </span>
                        <span className="text-sm sidebar-secondary-text">
                          •
                        </span>
                        <span className="text-sm sidebar-secondary-text">
                          {formatDate(doc.date)}
                        </span>
                      </div>
                    </div>
                    <button
                      className="p-2 rounded-lg sidebar-hover opacity-0 group-hover:opacity-100 transition-opacity"
                      aria-label="Download"
                    >
                      <Download className="w-5 h-5 sidebar-secondary-text" />
                    </button>
                  </div>
                ))
              ) : (
                <div className="flex flex-col items-center justify-center py-12 text-center">
                  <div className="w-24 h-24 rounded-full bg-gray-100 dark:bg-gray-800 flex items-center justify-center mb-4">
                    <FileText className="w-12 h-12 sidebar-secondary-text" />
                  </div>
                  <p className="text-lg font-medium sidebar-text mb-2">
                    No documents
                  </p>
                  <p className="text-sm sidebar-secondary-text">
                    Documents shared in this chat will appear here
                  </p>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
