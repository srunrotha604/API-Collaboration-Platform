import { presenceConnection } from "./presence-connection";

/**
 * Returns a debounced typing signaller for a single request.
 * Call `notify()` on each keystroke; it fires StartTyping once and
 * auto-fires StopTyping after `idleMs` of silence.
 * Call `flush()` to immediately signal StopTyping (e.g., on blur/unmount).
 */
export function createTypingSignaller(
  workspaceId: string,
  requestId: string,
  idleMs = 2000,
) {
  let timer: ReturnType<typeof setTimeout> | null = null;
  let active = false;

  function sendStop() {
    active = false;
    presenceConnection.stopTyping(workspaceId, requestId).catch(() => {});
  }

  return {
    notify() {
      if (!active) {
        active = true;
        presenceConnection.startTyping(workspaceId, requestId).catch(() => {});
      }
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => {
        timer = null;
        sendStop();
      }, idleMs);
    },

    flush() {
      if (timer) {
        clearTimeout(timer);
        timer = null;
      }
      if (active) sendStop();
    },
  };
}

/**
 * Returns a debounced editing signaller for a single request.
 * Same semantics as createTypingSignaller but uses StartEditing / StopEditing.
 */
export function createEditingSignaller(
  workspaceId: string,
  requestId: string,
  idleMs = 3000,
) {
  let timer: ReturnType<typeof setTimeout> | null = null;
  let active = false;

  function sendStop() {
    active = false;
    presenceConnection.stopEditing(workspaceId, requestId).catch(() => {});
  }

  return {
    notify() {
      if (!active) {
        active = true;
        presenceConnection.startEditing(workspaceId, requestId).catch(() => {});
      }
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => {
        timer = null;
        sendStop();
      }, idleMs);
    },

    flush() {
      if (timer) {
        clearTimeout(timer);
        timer = null;
      }
      if (active) sendStop();
    },
  };
}
