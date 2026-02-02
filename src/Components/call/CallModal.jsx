import React, { useEffect, useRef, useState } from "react";
import {
  LiveKitRoom,
  useParticipants,
  useLocalParticipant,
  RoomAudioRenderer,
} from "@livekit/components-react";
import {
  Mic,
  MicOff,
  Video,
  VideoOff,
  MessageCircle,
} from "lucide-react";
import "@livekit/components-styles";
import socketService from "../../services/socketService";
import { toast } from "react-toastify";
import { createPortal } from "react-dom";
import CallChatPanel from "./CallChatPanel";
 
/* ---------------- UTILS ---------------- */
const pad = (n) => (n < 10 ? `0${n}` : n);
const getAvatarUrl = (name = "User") =>
  `https://ui-avatars.com/api/?background=2653F5&color=fff&name=${encodeURIComponent(
    name
  )}`;
 
 
 
 
/* ================= CALL MODAL ================= */
export default function CallModal({
  open,
  onClose,
  chatHeadId,
  callType = "audio",
  darkMode = false,
}) {
  const [token, setToken] = useState("");
  const [url, setUrl] = useState("");
  const [callId, setCallId] = useState("");
  const [seconds, setSeconds] = useState(0);
  const [callStarted, setCallStarted] = useState(false);
  const [showChat, setShowChat] = useState(false);
  const timerRef = useRef(null);
 
  /* ---------- START CALL ---------- */
  useEffect(() => {
    if (!open) return cleanup();
 
    (async () => {
      try {
        const res = await socketService.startCall({ chatHeadId, callType });
        setToken(res.token);
        setUrl(res.liveKitUrl);
        setCallId(res.callId);
      } catch {
        toast.error("Unable to start call");
        onClose();
      }
    })();
 
    return cleanup;
  }, [open]);
 
  /* ---------- TIMER ---------- */
  useEffect(() => {
    if (!callStarted) {
      clearInterval(timerRef.current);
      return;
    }
    timerRef.current = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(timerRef.current);
  }, [callStarted]);
 
  /* ---------- LEAVE ---------- */
  const leaveCall = async () => {
    try {
      if (callId) await socketService.leaveCall(callId);
    } catch {}
    cleanup();
    onClose();
    setShowChat(false);
  };
 
  const cleanup = () => {
    clearInterval(timerRef.current);
    setSeconds(0);
    setToken("");
    setUrl("");
    setCallId("");
    setCallStarted(false);
  };
 
  if (!open) return null;
 
  return (
    <div className="fixed inset-0 z-50 bg-[#1b1b1b]">
      {/* ================= TOP BAR ================= */}
      <div className="h-14 px-6 flex items-center justify-between bg-[#252526] text-white">
        <span className="text-sm font-medium">
          {pad(Math.floor(seconds / 60))}:{pad(seconds % 60)}
        </span>
        <button
          onClick={leaveCall}
          className="text-red-500 font-semibold hover:opacity-80"
        >
          Leave
        </button>
      </div>
 
      {/* ================= CONTENT ================= */}
      <div className="flex h-[calc(100%-56px)] overflow-hidden">
        {/* VIDEO AREA */}
        <div
          className={`relative transition-all duration-300 ${
            showChat ? "w-[calc(100%-420px)]" : "w-full"
          }`}
        >
          {token && (
            <LiveKitRoom
              token={token}
              serverUrl={url}
              connect
              audio
              video={callType === "video"}
              className="h-full relative"
            >
              <RoomAudioRenderer />
              <ParticipantsSection
                setCallStarted={setCallStarted}
                showChat={showChat}
              />
              <Controls
                leaveCall={leaveCall}
                showChat={showChat}
                setShowChat={setShowChat}
              />
            </LiveKitRoom>
          )}
        </div>
 
        {/* CHAT PANEL */}
        {showChat && (
          <div className="w-[420px] border-l border-white/10 bg-[#1b1b1f]">
            <CallChatPanel
              open
              onClose={() => setShowChat(false)}
              chatHeadId={chatHeadId}
              darkMode={darkMode}
              topOffset={0}
            />
          </div>
        )}
      </div>
    </div>
  );
}
 
/* ================= PARTICIPANTS ================= */
function ParticipantsSection({ setCallStarted, showChat }) {
  const participants = useParticipants();
  const { localParticipant } = useLocalParticipant();
  const remoteParticipants = participants.filter((p) => !p.isLocal);
 
  useEffect(() => {
    setCallStarted(remoteParticipants.length > 0);
  }, [remoteParticipants.length, setCallStarted]);
 
  return (
    <div className="relative h-full bg-black">
      {/* {remoteParticipants.length ? (
        <div className="grid grid-cols-2 gap-2 h-full p-2">
          {remoteParticipants.map((p) => (
            <ParticipantTile key={p.sid} participant={p} />
          ))}
        </div>
      ) : (
        <div className="flex items-center justify-center h-full text-white">
          Waiting for participants...
        </div>
      )} */}
 
      {remoteParticipants.length === 1 ? (
  // 🔥 ONE-ON-ONE → FULL SCREEN REMOTE
  <div className="w-full h-full p-2">
    <ParticipantTile participant={remoteParticipants[0]} />
  </div>
) : remoteParticipants.length > 1 ? (
  // 👥 GROUP CALL → GRID
  <div className="grid grid-cols-2 gap-2 h-full p-2">
    {remoteParticipants.map((p) => (
      <ParticipantTile key={p.sid} participant={p} />
    ))}
  </div>
) : (
  <div className="flex items-center justify-center h-full text-white">
    Waiting for participants...
  </div>
)}
 
 
      {/* ALWAYS SHOW LOCAL TILE */}
      {localParticipant?.identity && (
        <DraggableTile participant={localParticipant} showChat={showChat} />
      )}
    </div>
  );
}
 
function DraggableTile({ participant, showChat }) {
  const tileRef = useRef(null);
 
  const TILE_W = 240;
  const TILE_H = 180;
  const MARGIN = 16;
  const BOTTOM_OFFSET = 120;
 
  const vw = showChat ? window.innerWidth - 420 : window.innerWidth;
  const vh = window.innerHeight;
 
  // Initial position: bottom-right
  const initialX = vw - TILE_W - MARGIN;
  const initialY = vh - TILE_H - BOTTOM_OFFSET;
 
  const drag = useRef({
    active: false,
    x: initialX,
    y: initialY,
    offsetX: 0,
    offsetY: 0,
  });
 
  const onPointerDown = (e) => {
    drag.current.active = true;
    drag.current.offsetX = e.clientX - drag.current.x;
    drag.current.offsetY = e.clientY - drag.current.y;
    tileRef.current.setPointerCapture(e.pointerId);
    tileRef.current.style.transition = "";
  };
 
  const onPointerMove = (e) => {
    if (!drag.current.active) return;
 
    let x = e.clientX - drag.current.offsetX;
    let y = e.clientY - drag.current.offsetY;
 
    x = Math.max(MARGIN, Math.min(x, window.innerWidth - TILE_W - MARGIN));
    y = Math.max(MARGIN, Math.min(y, window.innerHeight - TILE_H - BOTTOM_OFFSET));
 
    drag.current.x = x;
    drag.current.y = y;
 
    tileRef.current.style.transform = `translate3d(${x}px, ${y}px, 0)`;
  };
 
  const onPointerUp = (e) => {
    drag.current.active = false;
    tileRef.current.releasePointerCapture(e.pointerId);
 
    const vw = showChat ? window.innerWidth - 420 : window.innerWidth;
    const left = drag.current.x;
    const right = vw - (drag.current.x + TILE_W);
    const x = left <= right ? MARGIN : vw - TILE_W - MARGIN;
    const y = drag.current.y;
 
    drag.current.x = x;
    drag.current.y = y;
 
    tileRef.current.style.transition = "transform 0.25s ease-out";
    tileRef.current.style.transform = `translate3d(${x}px, ${y}px, 0)`;
 
    setTimeout(() => {
      if (tileRef.current) tileRef.current.style.transition = "";
    }, 250);
  };
 
  const name = participant.name || participant.identity || "You";
 
  if (!participant.identity && !participant.name) return null;
 
  return createPortal(
    <div
      ref={tileRef}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      style={{
        position: "fixed",
        top: 0,
        left: 0,
        width: TILE_W,
        height: TILE_H,
        borderRadius: 14,
        overflow: "hidden",
        background: "#111",
        border: "2px solid rgba(5, 5, 5, 0.99)",
        zIndex: 999999,
        cursor: "grab",
        touchAction: "none",
        transform: `translate3d(${initialX}px, ${initialY}px, 0)`,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <ParticipantTile participant={participant} hideName />
      <div className="absolute bottom-2 left-2 bg-black/70 text-white text-xs px-2 py-1 rounded">
        {name}
      </div>
    </div>,
    document.body
  );
}
 
 
/* ================= PARTICIPANT TILE ================= */
function ParticipantTile({ participant, hideName }) {
  const videoRef = useRef(null);
  const [videoTrack, setVideoTrack] = useState(null);
    const audioRef = useRef(null);
 
  useEffect(() => {
    if (!participant || !participant.videoTracks) {
      setVideoTrack(null);
      return;
    }
 
    const publication = Array.from(
      participant.videoTracks.values?.() || []
    )[0];
 
    setVideoTrack(publication?.track || null);
  }, [participant]);
 
  useEffect(() => {
    if (!videoTrack || !videoRef.current) return;
 
    videoTrack.attach(videoRef.current);
    return () => videoTrack.detach(videoRef.current);
  }, [videoTrack]);
 
  /* ---------- ATTACH AUDIO (REMOTE ONLY) ---------- */
  useEffect(() => {
    if (participant.isLocal) return;
    if (!participant?.audioTracks || participant.audioTracks.size === 0) return;
 
    const trackPub = [...participant.audioTracks.values()][0];
    if (trackPub?.track) {
      trackPub.track.attach(audioRef.current);
      return () => trackPub.track.detach(audioRef.current);
    }
  }, [participant]);
 
  const name = participant?.name || "User";
const speaking = participant.isSpeaking;
  return (
    // <div className="relative w-full h-full bg-black rounded-xl overflow-hidden">
     <div
      className={`relative w-full h-full bg-black flex items-center justify-center rounded-xl overflow-hidden ${
        speaking ? "ring-4 ring-green-400 shadow-green-400/50 shadow-lg" : ""
      }`}
    >  
    {videoTrack ? (
        <video
          ref={videoRef}
          autoPlay
          playsInline
          className="w-full h-full object-cover"
        />
      ) : (
        <div className="flex flex-col items-center justify-center w-full h-full bg-[#2b2b2b]">
  <div className="relative">
    <img
      src={getAvatarUrl(name.split(" ")[0])}
      className="w-24 h-24 rounded-full"
      alt={name}
    />
 
  </div>
 
  {/* CENTER NAME (FIRST NAME ONLY) */}
  <span className="mt-3 text-white text-lg font-medium">
    {/* {name.split(" ")[0]} */}
  </span>
</div>
 
      )}
 
      <audio ref={audioRef} autoPlay />
 
      {/* SPEAKING INDICATOR */}
      {speaking && (
        <div className="absolute bottom-3 right-3 flex items-end gap-1 h-8">
          {Array.from({ length: 6 }).map((_, i) => (
            <span
              key={i}
              className="w-1 bg-green-400 rounded-full animate-wave"
              style={{ animationDelay: `${i * 0.12}s` }}
            />
          ))}
        </div>
      )}
 
      {!hideName && (
        <div className="absolute bottom-1 left-1 bg-black/60 text-white text-xs px-2 py-0.5 rounded">
          {name}
        </div>
      )}
    </div>
  );
}
 
/* ================= CONTROLS ================= */
function Controls({ leaveCall, showChat, setShowChat }) {
  const { localParticipant } = useLocalParticipant();
  const [micOn, setMicOn] = useState(true);
  const [camOn, setCamOn] = useState(false);
 
  const toggleMic = () => {
    localParticipant?.setMicrophoneEnabled(!micOn);
    setMicOn(!micOn);
  };
 
  const toggleCam = () => {
    localParticipant?.setCameraEnabled(!camOn);
    setCamOn(!camOn);
  };
 
  return (
    <div className="absolute bottom-5 left-1/2 -translate-x-1/2 flex gap-4 bg-black/70 px-4 py-3 rounded-xl shadow-lg">
      <button onClick={toggleCam} className="text-white hover:text-blue-400 transition">
        {camOn ? <Video /> : <VideoOff />}
      </button>
      <button onClick={toggleMic} className="text-white hover:text-blue-400 transition">
        {micOn ? <Mic /> : <MicOff />}
      </button>
      <button
        onClick={() => setShowChat(!showChat)}
        className={`text-white hover:text-blue-400 transition ${
          showChat ? "text-blue-400" : ""
        }`}
      >
        <MessageCircle />
      </button>
      <button onClick={leaveCall} className="text-red-500">
        Leave
      </button>
    </div>
  );
}
 
 