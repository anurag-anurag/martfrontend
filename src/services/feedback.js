import { create } from "zustand";
import { playFeedbackSound } from "./feedback-sounds.js";
import {
  feedbackDefaults,
  feedbackOf,
  isQuiet,
} from "../../Shared/feedback.mjs";

const storageKey = "smartmart-customer-feedback";
const read = () => {
  try {
    return JSON.parse(localStorage.getItem(storageKey) || "{}");
  } catch {
    return {};
  }
};
export const useCustomerFeedback = create((set) => ({
  personal: read(),
  save: (personal) => {
    try {
      localStorage.setItem(storageKey, JSON.stringify(personal));
    } catch {
      /* Storage may be disabled. */
    }
    set({ personal });
  },
}));
const settings = { customer: feedbackDefaults, staff: feedbackDefaults };
export const configureFeedback = (scope, defaults, personal) => {
  settings[scope] = feedbackOf(defaults, personal);
};
const scope = () =>
  window.location.pathname.startsWith("/admin") ? "staff" : "customer";
const localVibration = {
  success: [35, 40, 35],
  information: 25,
  warning: [55, 40, 55],
  error: [70, 45, 70],
  critical: [80, 50, 80, 50, 80],
  "product-added": 30,
  "favourite-added": 25,
  "qr-created": [35, 35, 55],
  "qr-scan": 45,
  "shopping-request": [45, 45, 55],
  payment: [45, 50, 70],
  "low-stock": [55, 40, 55],
  "out-of-stock": [75, 55, 75],
  billing: [45, 50, 75],
};
let context,
  last = 0;
const isSpeaking = () =>
  window.speechSynthesis?.speaking || window.speechSynthesis?.paused;
export function unlockFeedback() {
  const Audio = window.AudioContext || window.webkitAudioContext;
  if (!Audio) return;
  try {
    context ||= new Audio();
    if (context.state === "suspended") void context.resume().catch(() => {});
  } catch {
    /* The browser may block audio. */
  }
}
export function installFeedbackUnlock() {
  const unlock = () => {
    if (settings[scope()].sound && context?.state !== "running")
      unlockFeedback();
  };
  const close = () => {
    const audio = context;
    context = null;
    void audio?.close().catch(() => {});
  };
  for (const event of ["click", "keydown"])
    window.addEventListener(event, unlock, { passive: true });
  window.addEventListener("pagehide", close);
  return () => {
    for (const event of ["click", "keydown"])
      window.removeEventListener(event, unlock);
    window.removeEventListener("pagehide", close);
    close();
  };
}
function play(profile, volume) {
  if (context?.state !== "running" || isSpeaking() || !volume) return;
  playFeedbackSound(context, profile, volume);
}
export function emitFeedback(
  profile,
  { priority, desktop = false, dedupe } = {},
) {
  const prefs = settings[scope()];
  const urgent = profile === "critical" || priority === "critical";
  if (
    prefs.enabled===false || prefs.profiles[profile] === false ||
    (isQuiet(prefs) && !(urgent && prefs.critical))
  )
    return;
  const now = Date.now();
  if (now - last > 480) {
    last = now;
    if (prefs.sound) play(profile, prefs.volume);
    if (prefs.vibration)
      navigator.vibrate?.(
        localVibration[profile] || localVibration.information,
      );
  }
  if (
    desktop &&
    prefs.desktopAllowed &&
    prefs.desktop &&
    typeof Notification !== "undefined" &&
    Notification.permission === "granted" &&
    document.hidden
  ) {
    try {
      new Notification(document.documentElement.dataset.defaultStoreName || "Surya General Store", {
        body: "An update is available in the staff notification center.",
        tag: dedupe || profile,
      });
    } catch {
      /* The in-app alert remains available. */
    }
  }
}
export async function testFeedback(profile, volume) {
  unlockFeedback();
  try {
    if (context?.state === "suspended") await context.resume();
    play(profile, volume);
  } catch {
    /* Browser permission applies. */
  }
}
export const testVibration = () => !!navigator.vibrate?.([40, 40, 60]);
