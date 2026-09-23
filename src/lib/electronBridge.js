const api = typeof window !== 'undefined' ? window.pomodoroAPI : undefined;

export function resizeWindow(width, height) {
  api?.resizeWindow?.(width, height);
}

export function notify(title, body) {
  if (api?.notify) {
    api.notify(title, body);
    return;
  }
  if (typeof Notification === 'undefined') return;
  if (Notification.permission === 'granted') {
    new Notification(title, { body });
  } else if (Notification.permission !== 'denied') {
    Notification.requestPermission().then((permission) => {
      if (permission === 'granted') new Notification(title, { body });
    });
  }
}

export function quitApp() {
  api?.quit?.();
}

// Manual window-drag trio — see electron/main.cjs for why this replaced
// -webkit-app-region: drag.
export function dragStart() {
  api?.dragStart?.();
}

export function dragMove() {
  api?.dragMove?.();
}

export function dragEnd() {
  api?.dragEnd?.();
}

// Custom study-audio file support (e.g. a lofi track picked from disk).
export function getPathForFile(file) {
  return api?.getPathForFile?.(file) ?? null;
}

export function readAudioFile(path) {
  if (!api?.readAudioFile) return Promise.reject(new Error('readAudioFile unavailable outside Electron'));
  return api.readAudioFile(path);
}
