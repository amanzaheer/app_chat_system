import React from "react";
import { useVerificationDialog } from "../contexts/VerificationDialogContext";
import VerificationDialog from "./ui/VerificationDialog";

const VerificationDialogWrapper = () => {
  const { isOpen, email, onVerify, onDismiss, closeDialog } =
    useVerificationDialog();

  const handleDismiss = () => {
    if (onDismiss) {
      onDismiss();
    }
    closeDialog();
  };

  const handleVerify = async () => {
    if (onVerify) {
      await onVerify();
    }
    closeDialog();
  };

  return (
    <VerificationDialog
      isOpen={isOpen}
      email={email}
      onVerify={handleVerify}
      onDismiss={handleDismiss}
    />
  );
};

export default VerificationDialogWrapper;
