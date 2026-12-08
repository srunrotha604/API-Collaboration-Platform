import { presenceConnection } from "./presence-connection";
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
