// import React, { useState, useRef } from "react";
// import {
//   Phone,
//   PhoneOff,
//   Maximize2,
//   MessageSquare,
//   Mic,
//   MicOff,
//   Video,
//   VideoOff,
// } from "lucide-react";
// import Draggable from "react-draggable";

// function pad(n) {
//   return n < 10 ? `0${n}` : n;
// }

// export default function MinimizedCall({
//   callType,
//   caller,
//   callee,
//   duration,
//   isMicOn,
//   isVideoOn,
//   onRestore,
//   onEnd,
//   onToggleMic,
//   onToggleVideo,
//   onToggleChat,
//   showChat,
//   chatHeadId,
//   darkMode,
// }) {
//   const [isDragging, setIsDragging] = useState(false);
//   const nodeRef = useRef(null);

//   const handleStart = () => {
//     setIsDragging(true);
//   };

//   const handleStop = () => {
//     setIsDragging(false);
//   };

//   return (
//     <Draggable
//       nodeRef={nodeRef}
//       handle=".drag-handle"
//       bounds="parent"
//       onStart={handleStart}
//       onStop={handleStop}
//     >
//       <div
//         ref={nodeRef}
//         className={`fixed top-4 right-4 z-[9999] bg-white dark:bg-[#23272f] shadow-xl border border-gray-200 dark:border-gray-700 transition-all duration-200 ${
//           isDragging ? "shadow-2xl" : "hover:shadow-2xl"
//         }`}
//         style={{ minWidth: "280px", maxWidth: "320px" }}
//       >
//         {/* Header - Draggable */}
//         <div className="drag-handle cursor-move bg-gray-100 dark:bg-[#1e222a] px-4 py-3 border-b border-gray-200 dark:border-gray-700">
//           <div className="flex items-center justify-between">
//             <div className="flex items-center gap-3">
//               <div className="flex items-center gap-2">
//                 {callType === "video" ? (
//                   <Video className="h-4 w-4 text-blue-500" />
//                 ) : (
//                   <Phone className="h-4 w-4 text-blue-500" />
//                 )}
//                 <span className="text-sm font-semibold text-gray-800 dark:text-gray-100">
//                   {callType === "video" ? "Video Call" : "Voice Call"}
//                 </span>
//               </div>
//               <div className="text-xs text-gray-600 dark:text-gray-300 bg-gray-200 dark:bg-[#2a2f37] px-2 py-1">
//                 {pad(Math.floor(duration / 60))}:{pad(duration % 60)}
//               </div>
//             </div>
//             <div className="flex items-center gap-1">
//               <button
//                 onClick={onToggleChat}
//                 className={`p-1.5 hover:bg-gray-200 dark:hover:bg-[#2a2f37] transition-colors ${
//                   showChat
//                     ? "bg-blue-100 dark:bg-blue-900/30 text-blue-600"
//                     : "text-gray-700 dark:text-gray-300"
//                 }`}
//                 title="Toggle chat"
//               >
//                 <MessageSquare className="h-4 w-4" />
//               </button>
//               <button
//                 onClick={onRestore}
//                 className="p-1.5 hover:bg-gray-200 dark:hover:bg-[#2a2f37] text-gray-700 dark:text-gray-300 transition-colors"
//                 title="Restore to full screen"
//               >
//                 <Maximize2 className="h-4 w-4" />
//               </button>
//             </div>
//           </div>
//         </div>

//         {/* Call Info */}
//         <div className="px-4 py-3">
//           <div className="flex items-center gap-3">
//             <div className="w-10 h-10 rounded-full bg-gradient-to-br from-blue-500 to-blue-600 flex items-center justify-center text-white font-semibold text-sm">
//               {callee?.initials || "?"}
//             </div>
//             <div className="flex-1 min-w-0">
//               <div className="text-sm font-semibold text-gray-800 dark:text-gray-100 truncate">
//                 {callee?.fullName || "Unknown User"}
//               </div>
//               <div className="text-xs text-gray-600 dark:text-gray-300">
//                 {caller?.fullName || "You"} •{" "}
//                 {callType === "video" ? "Video call" : "Voice call"}
//               </div>
//             </div>
//           </div>
//         </div>

//         {/* Controls */}
//         <div className="px-4 py-3 border-t border-gray-200 dark:border-gray-700">
//           <div className="flex items-center justify-between">
//             <div className="flex items-center gap-2">
//               <button
//                 onClick={onToggleMic}
//                 className={`p-2 transition-colors ${
//                   isMicOn
//                     ? "bg-gray-100 dark:bg-[#2a2f37] text-gray-800 dark:text-gray-200"
//                     : "bg-red-100 dark:bg-red-900/30 text-red-600 dark:text-red-400"
//                 }`}
//                 title={isMicOn ? "Mute microphone" : "Unmute microphone"}
//               >
//                 {isMicOn ? (
//                   <Mic className="h-4 w-4" />
//                 ) : (
//                   <MicOff className="h-4 w-4" />
//                 )}
//               </button>
//               {callType === "video" && (
//                 <button
//                   onClick={onToggleVideo}
//                   className={`p-2 transition-colors ${
//                     isVideoOn
//                       ? "bg-gray-100 dark:bg-[#2a2f37] text-gray-800 dark:text-gray-200"
//                       : "bg-red-100 dark:bg-red-900/30 text-red-600 dark:text-red-400"
//                   }`}
//                   title={isVideoOn ? "Turn off camera" : "Turn on camera"}
//                 >
//                   {isVideoOn ? (
//                     <Video className="h-4 w-4" />
//                   ) : (
//                     <VideoOff className="h-4 w-4" />
//                   )}
//                 </button>
//               )}
//             </div>
//             <button
//               onClick={onEnd}
//               className="p-2 bg-red-600 hover:bg-red-700 text-white transition-colors"
//               title="End call"
//             >
//               <PhoneOff className="h-4 w-4" />
//             </button>
//           </div>
//         </div>

//         {/* Chat Panel (if enabled) */}
//         {showChat && (
//           <div className="border-t border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-[#1e222a]">
//             <div className="p-3">
//               <div className="text-xs text-gray-600 dark:text-gray-300 mb-2">
//                 Chat
//               </div>
//               <div className="text-xs text-gray-700 dark:text-gray-200">
//                 Chat with {callee?.fullName || "Unknown User"}
//               </div>
//               <div className="text-xs text-gray-600 dark:text-gray-300 mt-1">
//                 Click restore to open full chat
//               </div>
//             </div>
//           </div>
//         )}
//       </div>
//     </Draggable>
//   );
// }




import React, { useState, useRef } from "react";
import {
  Phone,
  PhoneOff,
  Maximize2,
  MessageSquare,
  Mic,
  MicOff,
  Video,
  VideoOff,
} from "lucide-react";
import Draggable from "react-draggable";

function pad(n) {
  return n < 10 ? `0${n}` : n;
}

export default function MinimizedCall({
  callType,
  caller,
  callee,
  duration,
  isMicOn,
  isVideoOn,
  onRestore,
  onEnd,
  onToggleMic,
  onToggleVideo,
  onToggleChat,
  showChat,
  darkMode,
}) {
  const [isDragging, setIsDragging] = useState(false);
  const nodeRef = useRef(null);

  return (
    <Draggable
      nodeRef={nodeRef}
      handle=".drag-handle"
      bounds="parent"
      onStart={() => setIsDragging(true)}
      onStop={() => setIsDragging(false)}
    >
      <div
        ref={nodeRef}
        className={`fixed top-4 right-4 z-[9999] bg-white dark:bg-[#23272f] shadow-xl border border-gray-200 dark:border-gray-700 transition-all duration-200 ${
          isDragging ? "shadow-2xl" : "hover:shadow-2xl"
        }`}
        style={{ minWidth: "280px", maxWidth: "320px" }}
      >
        {/* Header */}
        <div className="drag-handle cursor-move bg-gray-100 dark:bg-[#1e222a] px-4 py-3 border-b border-gray-200 dark:border-gray-700">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-2">
                {callType === "video" ? (
                  <Video className="h-4 w-4 text-blue-500" />
                ) : (
                  <Phone className="h-4 w-4 text-blue-500" />
                )}
                <span className="text-sm font-semibold text-gray-800 dark:text-gray-100">
                  {callType === "video" ? "Video Call" : "Voice Call"}
                </span>
              </div>
              <div className="text-xs text-gray-600 dark:text-gray-300 bg-gray-200 dark:bg-[#2a2f37] px-2 py-1">
                {pad(Math.floor(duration / 60))}:{pad(duration % 60)}
              </div>
            </div>

            <div className="flex items-center gap-1">
              <button
                onClick={onToggleChat}
                className={`p-1.5 hover:bg-gray-200 dark:hover:bg-[#2a2f37] transition-colors ${
                  showChat
                    ? "bg-blue-100 dark:bg-blue-900/30 text-blue-600"
                    : "text-gray-700 dark:text-gray-300"
                }`}
                title="Toggle chat"
              >
                <MessageSquare className="h-4 w-4" />
              </button>
              <button
                onClick={onRestore}
                className="p-1.5 hover:bg-gray-200 dark:hover:bg-[#2a2f37] text-gray-700 dark:text-gray-300 transition-colors"
                title="Restore to full screen"
              >
                <Maximize2 className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Call Info */}
        <div className="px-4 py-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-gradient-to-br from-blue-500 to-blue-600 flex items-center justify-center text-white font-semibold text-sm">
              {callee?.initials || "?"}
            </div>
            <div className="flex-1 min-w-0">
              <div className="text-sm font-semibold text-gray-800 dark:text-gray-100 truncate">
                {callee?.fullName || "Unknown User"}
              </div>
              <div className="text-xs text-gray-600 dark:text-gray-300">
                {caller?.fullName || "You"} •{" "}
                {callType === "video" ? "Video call" : "Voice call"}
              </div>
            </div>
          </div>
        </div>

        {/* Controls */}
        <div className="px-4 py-3 border-t border-gray-200 dark:border-gray-700">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <button
                onClick={onToggleMic}
                className={`p-2 transition-colors ${
                  isMicOn
                    ? "bg-gray-100 dark:bg-[#2a2f37] text-gray-800 dark:text-gray-200"
                    : "bg-red-100 dark:bg-red-900/30 text-red-600 dark:text-red-400"
                }`}
                title={isMicOn ? "Mute microphone" : "Unmute microphone"}
              >
                {isMicOn ? <Mic className="h-4 w-4" /> : <MicOff className="h-4 w-4" />}
              </button>
              {callType === "video" && (
                <button
                  onClick={onToggleVideo}
                  className={`p-2 transition-colors ${
                    isVideoOn
                      ? "bg-gray-100 dark:bg-[#2a2f37] text-gray-800 dark:text-gray-200"
                      : "bg-red-100 dark:bg-red-900/30 text-red-600 dark:text-red-400"
                  }`}
                  title={isVideoOn ? "Turn off camera" : "Turn on camera"}
                >
                  {isVideoOn ? <Video className="h-4 w-4" /> : <VideoOff className="h-4 w-4" />}
                </button>
              )}
            </div>
            <button
              onClick={onEnd}
              className="p-2 bg-red-600 hover:bg-red-700 text-white transition-colors"
              title="End call"
            >
              <PhoneOff className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>
    </Draggable>
  );
}
