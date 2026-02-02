import { useEffect } from "react";

export default function useMockSSE({ selectedUser, onMessage }) {
  useEffect(() => {
    if (!selectedUser) return;

    const interval = setInterval(() => {
      const fakeMessage = {
        id: Date.now(),
        sender: selectedUser,
        text: "This is a simulated message from " + selectedUser,
        time: new Date().toLocaleTimeString([], {
          hour: "2-digit",
          minute: "2-digit",
        }),
        type: "text",
      };

      onMessage(fakeMessage);
    }, 7000); // every 7 seconds

    return () => clearInterval(interval);
  }, [selectedUser, onMessage]);
}
