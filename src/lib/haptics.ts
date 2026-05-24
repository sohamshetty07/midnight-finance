/**
 * Haptic feedback helper utility for triggering device vibrations (British English).
 * Designed for responsive physical feedback during user actions.
 */

export function triggerHaptic(type: 'tap' | 'success' | 'error') {
  if (typeof window === 'undefined' || !navigator.vibrate) {
    return;
  }

  try {
    switch (type) {
      case 'tap':
        // A single short vibration for keypad presses
        navigator.vibrate(10);
        break;
      case 'success':
        // A double vibration indicating successful transaction logging
        navigator.vibrate([15, 30, 15]);
        break;
      case 'error':
        // A longer vibration sequence for failure feedback
        navigator.vibrate([50, 50, 50]);
        break;
      default:
        break;
    }
  } catch (error) {
    console.warn('Haptic feedback failed to trigger:', error);
  }
}
