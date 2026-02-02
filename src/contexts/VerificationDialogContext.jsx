import React, { createContext, useContext, useState } from "react";

const VerificationDialogContext = createContext();

export const useVerificationDialog = () => {
  const context = useContext(VerificationDialogContext);
  if (!context) {
    throw new Error(
      "useVerificationDialog must be used within a VerificationDialogProvider"
    );
  }
  return context;
};

export const VerificationDialogProvider = ({ children }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [onVerify, setOnVerify] = useState(null);
  const [onDismiss, setOnDismiss] = useState(null);

  const openDialog = (email, verifyHandler, dismissHandler) => {
    setEmail(email);
    setOnVerify(() => verifyHandler);
    setOnDismiss(() => dismissHandler);
    setIsOpen(true);
  };

  const closeDialog = () => {
    setIsOpen(false);
    setEmail("");
    setOnVerify(null);
    setOnDismiss(null);
  };

  const value = {
    isOpen,
    email,
    onVerify,
    onDismiss,
    openDialog,
    closeDialog,
  };

  return (
    <VerificationDialogContext.Provider value={value}>
      {children}
    </VerificationDialogContext.Provider>
  );
};
