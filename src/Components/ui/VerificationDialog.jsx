import React, { useState } from "react";
import { CheckCircle, Mail, AlertTriangle, Loader2 } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "./dialog";

const VerificationDialog = ({ isOpen, onVerify, onDismiss, email }) => {
  const [isLoading, setIsLoading] = useState(false);

  const handleVerify = async () => {
    if (isLoading) return;

    setIsLoading(true);
    try {
      await onVerify();
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={onDismiss}>
      <DialogContent className="sm:max-w-md" onClose={onDismiss}>
        <DialogHeader className="text-center">
          {/* Icon */}
          <div className="flex justify-center mb-4">
            <div className="w-16 h-16 bg-amber-100 dark:bg-amber-900/20 rounded-full flex items-center justify-center">
              <AlertTriangle className="w-8 h-8 text-amber-600 dark:text-amber-400" />
            </div>
          </div>

          <DialogTitle className="text-2xl font-bold text-gray-900 dark:text-white text-center">
            Account Not Verified
          </DialogTitle>

          <DialogDescription className="text-base text-center text-gray-600 dark:text-gray-300 leading-relaxed">
            Please verify your email address to continue. We'll send you a
            verification code to complete your account setup.
          </DialogDescription>
        </DialogHeader>

        {/* Email Display */}
        <div className="bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-600 rounded-xl p-4 my-4">
          <div className="flex items-center">
            <div className="w-10 h-10 bg-gray-100 dark:bg-gray-700 rounded-full flex items-center justify-center mr-3">
              <Mail className="w-5 h-5 text-gray-600 dark:text-gray-300" />
            </div>
            <div className="flex-1">
              <p className="text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wide mb-1">
                Email Address
              </p>
              <p className="text-sm font-semibold text-gray-900 dark:text-white break-all">
                {email}
              </p>
            </div>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-col space-y-3">
          <button
            onClick={handleVerify}
            disabled={isLoading}
            className="w-full bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 disabled:from-gray-400 disabled:to-gray-500 disabled:cursor-not-allowed text-white font-semibold py-3 px-4 rounded-lg transition-all duration-200 flex items-center justify-center space-x-2 shadow-lg hover:shadow-xl transform hover:scale-[1.02] active:scale-[0.98] disabled:transform-none disabled:shadow-none"
          >
            {isLoading ? (
              <Loader2 className="w-5 h-5 animate-spin" />
            ) : (
              <CheckCircle className="w-5 h-5" />
            )}
            <span>{isLoading ? "Sending..." : "Send Verification Email"}</span>
          </button>

          <button
            onClick={onDismiss}
            disabled={isLoading}
            className="w-full bg-gray-100 hover:bg-gray-200 dark:bg-gray-700 dark:hover:bg-gray-600 disabled:bg-gray-200 dark:disabled:bg-gray-800 disabled:cursor-not-allowed text-gray-700 dark:text-gray-300 font-semibold py-2 px-4 rounded-lg transition-all duration-200 hover:shadow-md disabled:shadow-none"
          >
            Cancel
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default VerificationDialog;
