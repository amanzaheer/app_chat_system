import MinimizedCall from "./call/MinimizedCall";
import { useCallContext } from "../contexts/CallContext";
export default function GlobalMinimizedCall() {
  const {
    minimizedCall,
    isMinimized,
    restoreCall,
    updateMinimizedCall,
  } = useCallContext();
  if (!isMinimized || !minimizedCall) return null;
  const handleRestore = () => {
    const callData = restoreCall();
    window.dispatchEvent(
      new CustomEvent("restore-call", { detail: callData })
    );
  };
  const handleEnd = () => {
    window.dispatchEvent(
      new CustomEvent("leave-call", {
        detail: { callId: minimizedCall.callId },
      })
    );
  };
  return (
    <MinimizedCall
      {...minimizedCall}
      onRestore={handleRestore}
      onEnd={handleEnd}
      onToggleMic={() =>
        updateMinimizedCall({ isMicOn: !minimizedCall.isMicOn })
      }
      onToggleVideo={() =>
        updateMinimizedCall({ isVideoOn: !minimizedCall.isVideoOn })
      }
    />
  );
}
