export function createChannelLifecycle(requestClose: () => void) {
  let unavailable = false;

  return {
    canAcknowledge: () => !unavailable,
    beginRecovery: () => {
      if (unavailable) return false;

      // State-i i këtij lifecycle-i bllokon ACK nga callback-et e channel-it të vjetër.
      unavailable = true;
      requestClose();
      return true;
    },
    markClosed: () => {
      unavailable = true;
    }
  };
}
