
import React, { useEffect, useRef, useState } from "react";
import {
  MessageSquare,
  Users,
  Layout,
  MoreHorizontal,
  Video,
  Mic,
  MonitorUp,
  X,
  VideoOff,
  MicOff,
} from "lucide-react";
import Draggable from "react-draggable";
import {
  LiveKitRoom,
  VideoConference,
  useRoomContext,
  VideoTrack,
} from "@livekit/components-react";
import "@livekit/components-styles";
import { toast } from "react-toastify";
import CallChatPanel from "./CallChatPanel";
import { useTheme } from "../../store/useTheme";
import { useCallContext } from "../../contexts/CallContext";
import userService from "../../services/userService";
import socketService from "../../services/socketService";

// ---------------- UTILITY ----------------
function pad(n) {
  return n < 10 ? `0${n}` : n;
}

// ---------------- INNER VIDEO COMPONENT ----------------
function InnerVideoComponents({
  isMicOn,
  isVideoOn,
  isSharingScreen,
  roomConnected,
  raisedHands,
  toggleRaiseHand,
  isRecording,
  toggleRecording,
  setShowChat,
  handleMinimize,
  toggleMic,
  toggleVideo,
  toggleScreenShare,
  handleAddParticipant,
  handleLeaveCall,
}) {
  const { localParticipant, room } = useRoomContext();
  const pipRef = useRef(null);
  const [newJoins, setNewJoins] = useState({});
  const [participants, setParticipants] = useState([]);

  // ---------------- LOCAL MEDIA CONTROL ----------------
  useEffect(() => {
    if (!roomConnected || !localParticipant) return;
    localParticipant.setMicrophoneEnabled(isMicOn);
  }, [roomConnected, isMicOn, localParticipant]);

  useEffect(() => {
    if (!roomConnected || !localParticipant) return;
    localParticipant.setCameraEnabled(isVideoOn);
  }, [roomConnected, isVideoOn, localParticipant]);

  useEffect(() => {
    if (!roomConnected || !localParticipant) return;
    localParticipant.setScreenShareEnabled(isSharingScreen);
  }, [roomConnected, isSharingScreen, localParticipant]);

  // ---------------- HIGHLIGHT NEW PARTICIPANTS ----------------
  useEffect(() => {
    if (!room) return;

    const handleParticipantConnected = (participant) => {
      setNewJoins((prev) => ({ ...prev, [participant.sid]: true }));
      setParticipants(Array.from(room.participants.values()));
      setTimeout(() => setNewJoins((prev) => {
        const copy = { ...prev };
        delete copy[participant.sid];
        return copy;
      }), 3000);
    };

    const handleParticipantLeft = (participant) => {
      toast.info(`${participant.identity || "Someone"} left the call`);
      setParticipants((prev) => prev.filter((p) => p.sid !== participant.sid));
    };

    room.on("participantConnected", handleParticipantConnected);
    room.on("participantDisconnected", handleParticipantLeft);

    // initial participants
    setParticipants(Array.from(room.participants.values()));

    return () => {
      room.off("participantConnected", handleParticipantConnected);
      room.off("participantDisconnected", handleParticipantLeft);
    };
  }, [room]);

  return (
    <>
      <VideoConference
        layout="grid"
        renderParticipant={(participant, isLocal) => 
          
          {
            console.log("Participant object:", participant);
  console.log("participant.identity:", participant.identity);
  console.log("isLocal:", isLocal);
  console.log("participant.name:", participant.name);
  console.log("participant.sid:", participant.sid);

            return(
          <div
            key={participant.sid}
            className={`relative rounded overflow-hidden border ${
              participant.isSpeaking ? "border-green-500 shadow-lg" : "border-gray-800"
            } ${newJoins[participant.sid] ? "border-yellow-400 animate-pulse" : ""}`}
          >
            {participant.videoTrackRef ? (
              <video
                ref={participant.videoTrackRef}
                className="w-full h-full object-cover"
                autoPlay
                muted={isLocal}
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center text-white text-sm">
                No Video
              </div>
            )}

           
            <div className="absolute bottom-0 w-full bg-black/50 text-white text-xs text-center p-1">
              {participant.identity || (isLocal ? "You" : "Guest")}
              {isLocal ? " (Host)" : ""}
              {raisedHands[participant.sid] && " ✋"}
            </div>

            <div className="absolute top-0 left-0 text-white text-xs p-1">
              {participant.networkQuality >= 3
                ? "📶📶📶"
                : participant.networkQuality === 2
                ? "📶📶"
                : "📶"}
            </div>
          </div>
        )}}
      />

      {localParticipant && (
        <Draggable nodeRef={pipRef}>
          <div
            ref={pipRef}
            className="absolute bottom-4 right-4 w-36 h-24 border rounded overflow-hidden bg-black z-50"
          >
            {
              console.log("localParticipant",localParticipant)
            }
            {localParticipant?.videoTracks?.length > 0 ? (
              <VideoTrack track={localParticipant.videoTracks[0].track} />
            ) : (
              <div className="w-full h-full flex items-center justify-center text-white text-sm">
                No Video
              </div>
            )}
          </div>
        </Draggable>
      )}

      {/* ---------------- CONTROLS ---------------- */}
      <div className="absolute bottom-4 left-1/2 transform -translate-x-1/2 flex gap-3 bg-black/50 p-2 rounded items-center">
        <button onClick={toggleMic} className="text-white">{isMicOn ? <Mic /> : <MicOff />}</button>
        <button onClick={toggleVideo} className="text-white">{isVideoOn ? <Video /> : <VideoOff />}</button>
        <button onClick={toggleScreenShare} className="text-white"><MonitorUp /></button>
        <button onClick={() => setShowChat((v) => !v)} className="text-white"><MessageSquare /></button>
        <button onClick={handleAddParticipant} className="text-white"><Users />+</button>

        <div className="relative group">
          <button className="text-white"><MoreHorizontal /></button>
          <div className="absolute bottom-full mb-2 right-0 w-40 bg-gray-800 text-white rounded shadow-lg hidden group-hover:block z-50">
            <button
              className="w-full text-left p-2 hover:bg-gray-700"
              onClick={() => toggleRaiseHand(localParticipant?.sid)}
            >
              {raisedHands[localParticipant?.sid] ? "Lower Hand ✋" : "Raise Hand ✋"}
            </button>
            <button
              className="w-full text-left p-2 hover:bg-gray-700"
              onClick={toggleRecording}
            >
              {isRecording ? "Stop Recording 🔴" : "Start Recording 🔴"}
            </button>
            <button
              className="w-full text-left p-2 hover:bg-gray-700"
              onClick={() => toast.info("Device settings")}
            >
              Device Settings ⚙️
            </button>
          </div>
        </div>

        <button onClick={handleMinimize} className="text-white"><X /></button>
        <button
          onClick={handleLeaveCall}
          className="text-red-500 font-bold px-2 py-1 border rounded hover:bg-red-700"
        >
          Leave Call
        </button>
      </div>
    </>
  );
}

// ---------------- MAIN COMPONENT ----------------
export default function VideoCallModal({
  open,
  onClose,
  caller,
  callee,
  chatHeadId,
  onMinimize,
}) {
  const [seconds, setSeconds] = useState(0);
  const [isSharingScreen, setIsSharingScreen] = useState(false);
  const [isVideoOn, setIsVideoOn] = useState(true);
  const [isMicOn, setIsMicOn] = useState(true);
  const [liveKitToken, setLiveKitToken] = useState("");
  const [liveKitUrl, setLiveKitUrl] = useState("");
  const [callId, setCallId] = useState("");
  const [connected, setConnected] = useState(false);
  const [showChat, setShowChatState] = useState(() => {
    // Initialize from localStorage
    try {
      const saved = localStorage.getItem("callChatPanelOpen");
      return saved ? JSON.parse(saved) : false;
    } catch {
      return false;
    }
  });
  const [raisedHands, setRaisedHands] = useState({});
  const [isRecording, setIsRecording] = useState(false);
  const [roomConnected, setRoomConnected] = useState(false);
  const [isVisuallyHidden, setIsVisuallyHidden] = useState(false);
  const [showAddParticipant, setShowAddParticipant] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState([]);
  const [selectedUsers, setSelectedUsers] = useState([]);
  const searchTimeoutRef = useRef(null);
  const intervalRef = useRef(null);
  const roomRef = useRef(null);
  const isForceLeavingRef = useRef(false);

  // Wrapper to persist showChat state
  const setShowChat = (value) => {
    const newValue = typeof value === "function" ? value(showChat) : value;
    setShowChatState(newValue);
    localStorage.setItem("callChatPanelOpen", JSON.stringify(newValue));
  };

  const { darkMode } = useTheme();
  const { minimizeCall, updateMinimizedCall } = useCallContext();
  const { endMinimizedCall } = useCallContext();

  // ---------------- INIT ----------------
  // useEffect(() => {
  //   if (open && chatHeadId) initializeCall();
  //   if (!open) cleanupCall();
  //   return cleanupCall;
  // }, [open, chatHeadId]);


//   useEffect(() => {
//   if (open && chatHeadId) {
//     setIsVisuallyHidden(false); // ✅ reset from previous call
//     initializeCall();
//   }

//   if (!open) cleanupCall();

//   return cleanupCall;
// }, [open, chatHeadId]);

useEffect(() => {
  if (isForceLeavingRef.current) return;

  if (open && chatHeadId) {
    setIsVisuallyHidden(false);

    // ✅ DO NOT re-init if already connected
    if (!connected && !liveKitToken) {
      initializeCall();
    }
  }

  if (!open) cleanupCall();

  return cleanupCall;
}, [open, chatHeadId]);




  useEffect(() => {
  const handleGlobalLeave = async (e) => {
    console.log("Global leave call triggered:", e.detail);

    await handleLeaveCall(); // SAME function used by button
  };

  window.addEventListener("leave-call", handleGlobalLeave);

  return () => {
    window.removeEventListener("leave-call", handleGlobalLeave);
  };
}, [callId]);


// useEffect(() => {
//   const handleGlobalLeave = async () => {
//     isForceLeavingRef.current = true;
//     await handleLeaveCall();
//   };

//   window.addEventListener("leave-call", handleGlobalLeave);
//   return () => window.removeEventListener("leave-call", handleGlobalLeave);
// }, [callId]);



useEffect(() => {
  const handleRestoreCall = (e) => {
    isForceLeavingRef.current = false; // ✅ allow reopen
    setIsVisuallyHidden(false);

    const data = e.detail || {};
    if (data.isMicOn !== undefined) setIsMicOn(data.isMicOn);
    if (data.isVideoOn !== undefined) setIsVideoOn(data.isVideoOn);
    if (data.showChat !== undefined) {
      setShowChat(data.showChat);
    } else {
      // Restore from localStorage if not provided in event
      try {
        const saved = localStorage.getItem("callChatPanelOpen");
        if (saved) {
          setShowChat(JSON.parse(saved));
        }
      } catch (e) {
        console.error("Error restoring chat state:", e);
      }
    }
  };

  window.addEventListener("restore-call", handleRestoreCall);
  return () =>
    window.removeEventListener("restore-call", handleRestoreCall);
}, [showChat]);


// useEffect(() => {
//   const handleGlobalLeave = async (e) => {
//     console.log("Global leave triggered:", e.detail);

//     endMinimizedCall();        // ✅ reset minimized state
//     setIsVisuallyHidden(false); // ✅ reset UI visibility

//     await handleLeaveCall();   // socket + cleanup
//   };

//   window.addEventListener("leave-call", handleGlobalLeave);

//   return () => {
//     window.removeEventListener("leave-call", handleGlobalLeave);
//   };
// }, [callId]);



  // ---------------- TIMER ----------------
  useEffect(() => {
    if (open && connected) {
      intervalRef.current = setInterval(() => setSeconds((s) => s + 1), 1000);
    } else clearInterval(intervalRef.current);
    return () => clearInterval(intervalRef.current);
  }, [open, connected]);

  useEffect(() => {
    if (connected) updateMinimizedCall({ duration: seconds });
  }, [seconds, connected]);

  // ---------------- SOCKET LISTENERS ----------------
  useEffect(() => {
    if (!open) return;

    const handleCallEnded = () => {
      toast.info("Call ended");
      cleanupCall();
      onClose();
    };

    const handlePeopleAdded = () => {
      toast.success("New users added to call");
      setSelectedUsers([]);
      setShowAddParticipant(false);
      setSearchQuery("");
      setSearchResults([]);
    };

    socketService.socket.on("call_ended", handleCallEnded);
    socketService.socket.on("people_added", handlePeopleAdded);

    return () => {
      socketService.socket.off("call_ended", handleCallEnded);
      socketService.socket.off("people_added", handlePeopleAdded);
    };
  }, [open]);

  // ---------------- CALL INIT ----------------
  const initializeCall = async () => {
    try {
      const res = await socketService.startCall({ chatHeadId, callType: "video" });
      if (!res?.token || !res?.liveKitUrl) throw new Error("LiveKit token or URL missing");
      setLiveKitToken(res.token);
      setLiveKitUrl(res.liveKitUrl);
      setCallId(res.call?._id || "");
      setConnected(true);
    } catch (err) {
      toast.error(err.message || "Failed to start call");
      onClose();
    }
  };

  // ---------------- LEAVE CALL ----------------
  // const handleLeaveCall = async () => {
  //   if (!callId) return cleanupCall();

  //   try {
  //     await socketService.leaveCall(callId);
  //   } catch (err) {
  //     console.warn("Error leaving call:", err);
  //   } finally {
  //     cleanupCall();
  //     onClose();
  //   }
  // };


const handleLeaveCall = async () => {
  if (!callId) return cleanupCall();

  try {
    await socketService.leaveCall(callId);
  } catch (err) {
    console.warn("Error leaving call:", err);
  } finally {
    endMinimizedCall(); // 👈 ensures minimized UI disappears
    cleanupCall();
    onClose();
  }
};



// const handleLeaveCall = async () => {
//   isForceLeavingRef.current = true;

//   if (!callId) {
//     cleanupCall();
//     onClose();
//     return;
//   }

//   try {
//     await socketService.leaveCall(callId);
//   } catch (err) {
//     console.warn("Error leaving call:", err);
//   } finally {
//     endMinimizedCall();
//     cleanupCall();
//     onClose();
//   }
// };



  // ---------------- CLEANUP CALL ----------------
  // const cleanupCall = async () => {
  //   clearInterval(intervalRef.current);
  //   setSeconds(0);
  //   setConnected(false);
  //   setRoomConnected(false);
  //   setLiveKitToken("");
  //   setLiveKitUrl("");
  //   setCallId("");
  //   setIsSharingScreen(false);
  //   setIsMicOn(true);
  //   setIsVideoOn(true);
  //   setRaisedHands({});
  //   setIsRecording(false);

  //   if (roomRef.current) {
  //     try {
  //       await roomRef.current.disconnect();
  //     } catch (err) {
  //       console.warn("Failed to disconnect LiveKit room:", err);
  //     }
  //     roomRef.current = null;
  //   }
  // };


  const cleanupCall = async () => {
  clearInterval(intervalRef.current);

  setSeconds(0);
  setConnected(false);
  setRoomConnected(false);
  setLiveKitToken("");
  setLiveKitUrl("");
  setCallId("");

  setIsSharingScreen(false);
  setIsMicOn(true);
  setIsVideoOn(true);
  setRaisedHands({});
  setIsRecording(false);

  setIsVisuallyHidden(false); // ✅ VERY IMPORTANT
  // setIsVisuallyHidden(true);


  endMinimizedCall(); // ✅ always clear minimized call

  if (roomRef.current) {
    try {
      await roomRef.current.disconnect();
    } catch (err) {
      console.warn("Failed to disconnect LiveKit room:", err);
    }
    roomRef.current = null;
  }
};



  // ---------------- UI HANDLERS ----------------
  const toggleMic = () => setIsMicOn((prev) => !prev);
  const toggleVideo = () => setIsVideoOn((prev) => !prev);
  const toggleScreenShare = () => setIsSharingScreen((prev) => !prev);
  const toggleRaiseHand = (participantId) =>
    setRaisedHands((prev) => ({ ...prev, [participantId]: !prev[participantId] }));
  const toggleRecording = () => setIsRecording((r) => !r);

  const handleMinimize = () => {
    minimizeCall({
      callType: "video",
      caller,
      callee,
      duration: seconds,
      isMicOn,
      isVideoOn,
      showChat,
      chatHeadId,
      callId,
      liveKitToken,
      liveKitUrl,
      connected,
    });
    setIsVisuallyHidden(true);
  };

  // ---------------- ADD PARTICIPANT ----------------
  const handleAddParticipant = () => {
    setShowAddParticipant(true);
    setSearchQuery("");
    setSearchResults([]);
    setSelectedUsers([]);
  };

  // ---------------- SEARCH USERS ----------------
  const searchUsers = (query) => {
    setSearchQuery(query);

    if (searchTimeoutRef.current) clearTimeout(searchTimeoutRef.current);
    if (!query) return setSearchResults([]);

    searchTimeoutRef.current = setTimeout(async () => {
      try {
        const res = await userService.searchUsers(query);
        const usersArray = res?.data?.data || [];
        setSearchResults(usersArray);
      } catch (err) {
        console.error("Search error:", err);
        setSearchResults([]);
        toast.error("Failed to search users");
      }
    }, 300);
  };

  // ---------------- ADD SELECTED USERS ----------------
  const addSelectedUsers = async () => {
    if (!selectedUsers.length) {
      toast.error("Please select at least one user");
      return;
    }

    try {
      const userIds = selectedUsers.map((u) => u._id);
      await socketService.addPeople({ callId, userIds });
      toast.success("Users added to call");

      setSelectedUsers([]);
      setShowAddParticipant(false);
      setSearchQuery("");
      setSearchResults([]);
    } catch (err) {
      toast.error(err.message || "Failed to add users");
    }
  };

  if (!open) return null;

  return (
    <div
      className={`fixed inset-0 z-50 ${isVisuallyHidden ? "opacity-0 pointer-events-none" : "bg-black/70"}`}
    >
      <div className="w-full h-full bg-black relative">
        {!liveKitToken || !liveKitUrl ? (
          <div className="w-full h-full flex items-center justify-center text-white text-lg">
            Connecting…
          </div>
        ) : (
          <LiveKitRoom
            token={liveKitToken}
            serverUrl={liveKitUrl}
            connect
            audio
            video
            ref={roomRef}
            onConnected={() => setRoomConnected(true)}
            onDisconnected={() => { setRoomConnected(false); setConnected(false); }}
            className="w-full h-full"
          >
            <div className="absolute top-4 left-4 text-white text-sm font-mono">
              {pad(Math.floor(seconds / 60))}:{pad(seconds % 60)}
            </div>

            {isRecording && (
              <div className="absolute top-4 right-4 text-red-500 font-bold text-sm">
                🔴 Recording
              </div>
            )}

            <InnerVideoComponents
              isMicOn={isMicOn}
              isVideoOn={isVideoOn}
              isSharingScreen={isSharingScreen}
              roomConnected={roomConnected}
              raisedHands={raisedHands}
              toggleRaiseHand={toggleRaiseHand}
              isRecording={isRecording}
              toggleRecording={toggleRecording}
              setShowChat={setShowChat}
              handleMinimize={handleMinimize}
              toggleMic={toggleMic}
              toggleVideo={toggleVideo}
              toggleScreenShare={toggleScreenShare}
              handleAddParticipant={handleAddParticipant}
              handleLeaveCall={handleLeaveCall} // <- new prop
            />
          </LiveKitRoom>
        )}

        <CallChatPanel
          open={showChat}
          onClose={() => setShowChat(false)}
          chatHeadId={chatHeadId}
          darkMode={darkMode}
          topOffset={76}
        />

        {showAddParticipant && (
          <div className="absolute bottom-20 right-4 w-80 bg-gray-900 text-white p-4 rounded shadow-lg z-50">
            <div className="flex items-center justify-between mb-2">
              <h3 className="font-semibold text-sm">Add Participants</h3>
              <button onClick={() => setShowAddParticipant(false)}>✖</button>
            </div>
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => searchUsers(e.target.value)}
              placeholder="Search users by name or email"
              className="w-full p-2 rounded text-black"
            />
            <div className="max-h-40 overflow-y-auto mt-2">
              {searchResults.length === 0 ? (
                <div className="p-2 text-sm text-gray-400">No users found</div>
              ) : (
                searchResults.map((user) => {
                  const isSelected = selectedUsers.some((u) => u._id === user._id);
                  return (
                    <div
                      key={user._id}
                      className={`p-2 rounded cursor-pointer hover:bg-gray-700 flex justify-between items-center ${isSelected ? "bg-gray-700" : ""}`}
                      onClick={() => {
                        if (isSelected) {
                          setSelectedUsers(selectedUsers.filter((u) => u._id !== user._id));
                        } else {
                          setSelectedUsers([...selectedUsers, user]);
                        }
                      }}
                    >
                      <span>{user.userInfo?.firstName} {user.userInfo?.lastName}</span>
                      {isSelected && <span>✔</span>}
                    </div>
                  );
                })
              )}
            </div>
            <button
              onClick={addSelectedUsers}
              className="w-full mt-2 p-2 bg-blue-600 rounded hover:bg-blue-500"
            >
              Add Selected ({selectedUsers.length})
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
