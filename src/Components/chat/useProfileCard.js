import { useState, useCallback } from "react";
export function useProfileCard() {
  const [profileCard, setProfileCard] = useState({
    visible: false,
    userId: null,
    userName: null,
    position: null,
  });
  const showProfileCard = useCallback((userId, userName, event) => {
    if (!userId) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const cardWidth = 320; 
    const cardHeight = 300;
    const padding = 10;

    let top = rect.bottom + padding;
    let left = rect.left;

    if (left + cardWidth > window.innerWidth) {
      left = window.innerWidth - cardWidth - padding;
    }
    if (left < padding) {
      left = padding;
    }

    if (top + cardHeight > window.innerHeight) {
      const upwardGap = -40; 
      top = rect.top - cardHeight - upwardGap;
      if (top < padding) {
        top = padding;
      }
    }
    if (top < padding) {
      top = padding;
    }

    setProfileCard({
      visible: true,
      userId,
      userName,
      position: { top, left },
    });
  }, []);

  const hideProfileCard = useCallback(() => {
    setProfileCard({
      visible: false,
      userId: null,
      userName: null,
      position: null,
    });
  }, []);

  return {
    profileCard,
    showProfileCard,
    hideProfileCard,
  };
}
