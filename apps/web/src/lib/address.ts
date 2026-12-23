const ROOM_PATH = /^\/r\/([23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{6})(?![A-Z0-9])/i;

export function roomCodeFromPath(pathname: string): string | null {
  return pathname.match(ROOM_PATH)?.[1].toUpperCase() ?? null;
}

// replaceState, so Back still leaves the app instead of walking through room states
function show(path: string): void {
  if (window.location.pathname + window.location.search !== path) {
    window.history.replaceState(window.history.state, "", path);
  }
}

export const showRoomAddress = (code: string) => show(`/r/${code}`);
export const showPlayAddress = () => show("/play");
