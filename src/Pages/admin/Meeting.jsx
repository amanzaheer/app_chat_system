// File: src/features/meet/Meet.jsx
import React, { useState } from "react";
import { Link2, Calendar, Hash, ExternalLink } from "lucide-react";
import { toast } from "react-toastify";

export default function Meet() {
  const [activeButton, setActiveButton] = useState("create-link");

  const baseBtn =
    "px-6 py-4 rounded-lg font-medium flex items-center gap-3 transition-all duration-200";
  const primaryBtn = "bg-indigo-600 text-white hover:bg-indigo-700 shadow-lg";
  const outlineBtn = "border sidebar-border sidebar-text sidebar-hover";
  const activeBtn = "bg-indigo-600 text-white hover:bg-indigo-700 shadow-lg";

  const handleButtonClick = (buttonName) => {
    setActiveButton(buttonName);
    toast.info("This functionality coming soon!");
  };

  const handleLinkClick = (e, message) => {
    e.preventDefault();
    toast.info(message);
  };

  return (
    <div className="sidebar-bg sidebar-text min-h-screen flex justify-center">
      <div className="max-w-4xl w-full p-8">
        {/* Header */}
        <h1 className="text-3xl font-bold mb-8 sidebar-text">Meet</h1>

        {/* Action Buttons */}
        <div className="flex flex-col sm:flex-row gap-4 mb-12">
          <button
            onClick={() => handleButtonClick("create-link")}
            className={`${baseBtn} ${
              activeButton === "create-link" ? activeBtn : outlineBtn
            } flex-1 justify-center`}
          >
            <Link2 className="h-5 w-5" />
            <span>Create a meeting link</span>
          </button>

          <button
            onClick={() => handleButtonClick("schedule")}
            className={`${baseBtn} ${
              activeButton === "schedule" ? activeBtn : outlineBtn
            } flex-1 justify-center`}
          >
            <Calendar className="h-5 w-5" />
            <span>Schedule a meeting</span>
          </button>

          <button
            onClick={() => handleButtonClick("join-id")}
            className={`${baseBtn} ${
              activeButton === "join-id" ? activeBtn : outlineBtn
            } flex-1 justify-center`}
          >
            <Hash className="h-5 w-5" />
            <span>Join with a meeting ID</span>
          </button>
        </div>

        {/* Meeting Links Section */}
        <div className="mb-8">
          <h2 className="text-xl font-semibold sidebar-text mb-4">
            Meeting links
          </h2>
          <div className="rounded-xl p-6 shadow-lg sidebar-card-bg sidebar-card-border border">
            <div className="flex items-start gap-4">
              {/* Colorful icon similar to the image */}
              <div className="flex-shrink-0">
                <div className="w-12 h-12 rounded-lg bg-gradient-to-br from-purple-500 via-orange-400 to-yellow-400 flex items-center justify-center">
                  <Link2 className="h-6 w-6 text-white" />
                </div>
              </div>
              <div className="flex-1">
                <p className="sidebar-card-text text-base mb-3">
                  Quickly create, save, and share links with anyone.
                </p>
                <a
                  href="#"
                  onClick={(e) =>
                    handleLinkClick(e, "This functionality coming soon!")
                  }
                  className="text-indigo-400 hover:text-indigo-300 text-sm font-medium inline-flex items-center gap-1 transition-colors"
                >
                  Learn more about meeting links
                  <ExternalLink className="h-3 w-3" />
                </a>
              </div>
            </div>
          </div>
        </div>

        {/* Scheduled Meetings Section */}
        <div>
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-xl font-semibold sidebar-text">
              Scheduled meetings
            </h2>
            <a
              href="#"
              onClick={(e) =>
                handleLinkClick(e, "This functionality coming soon!")
              }
              className="sidebar-text hover:sidebar-secondary-text text-sm font-medium inline-flex items-center gap-2 transition-colors"
            >
              <Calendar className="h-4 w-4" />
              View in calendar
            </a>
          </div>
          {/* Placeholder for scheduled meetings list */}
          <div className="rounded-xl p-6 shadow-lg sidebar-card-bg sidebar-card-border border">
            <p className="sidebar-card-secondary-text text-sm">
              No scheduled meetings
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
