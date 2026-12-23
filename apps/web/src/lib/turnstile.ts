export const TEST_TOKEN = "test-turnstile-token";
const SCRIPT_URL = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
const LOAD_TIMEOUT_MS = 8000;
// A slow phone needs far longer to run the check than to fetch it
const CHECK_TIMEOUT_MS = 30_000;
// Once a person has to tick the box, give them time to do it
const INTERACTIVE_TIMEOUT_MS = 60_000;

interface Turnstile {
  render: (el: HTMLElement, options: Record<string, unknown>) => string;
  remove: (widgetId: string) => void;
}

declare global {
  interface Window {
    turnstile?: Turnstile;
  }
}

let script: Promise<void> | null = null;

function loadScript(): Promise<void> {
  if (window.turnstile) return Promise.resolve();
  script ??= new Promise((resolve, reject) => {
    const tag = document.createElement("script");
    tag.src = SCRIPT_URL;
    tag.async = true;
    tag.onload = () => resolve();
    tag.onerror = () => {
      script = null;
      tag.remove();
      reject(new Error("Turnstile blocked"));
    };
    document.head.appendChild(tag);
  });
  return script;
}

export interface TurnstileResult {
  token: string;
  /** The check's script never arrived: an ad blocker, a privacy setting or a dead network. */
  blocked: boolean;
}

/**
 * Returns the widget's token, or the test token when the widget can't be had,
 * so rooms can still be made until the server enforces the check.
 */
export function getTurnstileToken(
  container: HTMLElement | null,
  signal: AbortSignal
): Promise<TurnstileResult> {
  const sitekey = import.meta.env.PUBLIC_TURNSTILE_SITEKEY?.trim();
  if (!sitekey || !container) return Promise.resolve({ token: TEST_TOKEN, blocked: false });

  return new Promise((resolve, reject) => {
    let widgetId: string | null = null;
    let timer: ReturnType<typeof setTimeout>;
    let done = false;
    let loaded = false;

    const finish = (settle: () => void) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      if (widgetId !== null) window.turnstile?.remove(widgetId);
      settle();
    };
    const succeed = (token: string) =>
      finish(() => resolve({ token, blocked: token === TEST_TOKEN && !loaded }));
    const giveUp = () => succeed(TEST_TOKEN);
    const arm = (ms: number) => {
      clearTimeout(timer);
      timer = setTimeout(giveUp, ms);
    };

    signal.addEventListener("abort", () => finish(() => reject(signal.reason)));
    arm(LOAD_TIMEOUT_MS);

    loadScript().then(() => {
      if (done) return;
      loaded = true;
      arm(CHECK_TIMEOUT_MS);
      try {
        widgetId = window.turnstile!.render(container, {
          sitekey,
          callback: succeed,
          "error-callback": () => (giveUp(), true),
          "before-interactive-callback": () => arm(INTERACTIVE_TIMEOUT_MS),
        });
      } catch {
        giveUp();
      }
    }, giveUp);
  });
}
