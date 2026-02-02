import React from "react";
import { X } from "lucide-react";

export default function DiscardDraftModal({ open, onClose, onDiscard }) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      <div className="absolute inset-0 bg-black/50" onClick={onClose} />
      <div className="relative z-10 w-full max-w-md sidebar-bg sidebar-border border rounded-xl shadow-2xl p-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold sidebar-text">Discard draft</h2>
          <button
            onClick={onClose}
            className="p-1 rounded-full hover:bg-sidebar-hover transition-colors"
            aria-label="Close"
          >
            <X className="h-5 w-5 sidebar-secondary-text" />
          </button>
        </div>
        <p className="text-sm sidebar-secondary-text mb-6">
          You can discard your draft or cancel to keep editing.
        </p>
        <div className="flex justify-end gap-3">
          <button
            className="px-4 py-2 rounded sidebar-border border sidebar-text hover:bg-sidebar-hover transition-colors"
            onClick={onClose}
          >
            Cancel
          </button>
          <button
            className="px-4 py-2 rounded bg-blue-600 text-white hover:bg-blue-700 transition-colors"
            onClick={() => {
              if (onDiscard) onDiscard();
              onClose();
            }}
          >
            Discard
          </button>
        </div>
      </div>
    </div>
  );
}

