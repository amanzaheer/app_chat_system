import { useState, useCallback } from "react";

/**
 * Custom hook to manage user profile card state and positioning
 * Returns state and handlers for showing/hiding the profile card
 */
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
    const cardWidth = 320; // w-80 = 320px
    const cardHeight = 300; // Approximate height
    const padding = 10;

    // Calculate position - prefer below, but can go above if needed
    let top = rect.bottom + padding;
    let left = rect.left;

    // Adjust if card would go off screen horizontally
    if (left + cardWidth > window.innerWidth) {
      left = window.innerWidth - cardWidth - padding;
    }
    if (left < padding) {
      left = padding;
    }

    // Adjust if card would go off screen vertically
    if (top + cardHeight > window.innerHeight) {
      // Try above the trigger element - use smaller gap (2px) when opening upward
      const upwardGap = -40; // Reduced gap when card opens upward
      top = rect.top - cardHeight - upwardGap;
      if (top < padding) {
        // If still off screen, position at top with padding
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
