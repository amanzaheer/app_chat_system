// import React from "react";
// import MinimizedCall from "./call/MinimizedCall";
// import { useCallContext } from "../contexts/CallContext";

// export default function GlobalMinimizedCall() {
//   const {
//     minimizedCall,
//     isMinimized,
//     restoreCall,
//     endMinimizedCall,
//     updateMinimizedCall,
//   } = useCallContext();

//   if (!isMinimized || !minimizedCall) {
//     return null;
//   }

//   const handleRestore = () => {
//     const callData = restoreCall();
//     // Trigger restore event for parent components to handle
//     window.dispatchEvent(new CustomEvent("restore-call", { detail: callData }));
//   };

//   // const handleEnd = () => {
//   //   endMinimizedCall();
//   //   // Trigger end call event
//   //   window.dispatchEvent(new CustomEvent("end-minimized-call"));
//   // };

// const handleEnd = () => {
//   // Dispatch ONE global leave event
//   window.dispatchEvent(
//     new CustomEvent("leave-call", {
//       detail: {
//         source: "minimized",
//         callId: minimizedCall.callId,
//       },
//     })
//   );
// };


//   const handleToggleMic = () => {
//     updateMinimizedCall({ isMicOn: !minimizedCall.isMicOn });
//   };

//   const handleToggleVideo = () => {
//     updateMinimizedCall({ isVideoOn: !minimizedCall.isVideoOn });
//   };

//   const handleToggleChat = () => {
//     updateMinimizedCall({ showChat: !minimizedCall.showChat });
//   };

//   return (
//     <MinimizedCall
//       callType={minimizedCall.callType}
//       caller={minimizedCall.caller}
//       callee={minimizedCall.callee}
//       duration={minimizedCall.duration}
//       isMicOn={minimizedCall.isMicOn}
//       isVideoOn={minimizedCall.isVideoOn}
//       onRestore={handleRestore}
//       onEnd={handleEnd}
//       onToggleMic={handleToggleMic}
//       onToggleVideo={handleToggleVideo}
//       onToggleChat={handleToggleChat}
//       showChat={minimizedCall.showChat}
//       chatHeadId={minimizedCall.chatHeadId}
//       darkMode={true} // You can get this from theme context if needed
//     />
//   );
// }





import React from "react";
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
