import { create } from "zustand";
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
const tones = {
  success: [550, 740],
  information: [530],
  warning: [440, 390],
  error: [330, 275],
  critical: [365, 290, 365],
  "product-added": [720],
  "favourite-added": [800],
  "qr-created": [610, 825],
  "qr-scan": [850, 1010],
  "shopping-request": [660, 520, 660],
  payment: [520, 695, 825],
  "low-stock": [460, 410],
  "out-of-stock": [345, 275],
  billing: [495, 620, 810],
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
  for (const event of ["pointerdown", "keydown"])
    window.addEventListener(event, unlock, { passive: true });
  window.addEventListener("pagehide", close);
  return () => {
    for (const event of ["pointerdown", "keydown"])
      window.removeEventListener(event, unlock);
    window.removeEventListener("pagehide", close);
    close();
  };
}
function play(profile, volume) {
  if (context?.state !== "running" || isSpeaking() || !volume) return;
  const now = context.currentTime;
  for (const [index, frequency] of (
    tones[profile] || tones.information
  ).entries()) {
    const at = now + index * 0.105,
      osc = context.createOscillator(),
      gain = context.createGain();
    osc.type = "sine";
    osc.frequency.value = frequency;
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.exponentialRampToValueAtTime(
      Math.max(0.001, (0.12 * volume) / 100),
      at + 0.015,
    );
    gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.105);
    osc.connect(gain).connect(context.destination);
    osc.onended = () => {
      osc.disconnect();
      gain.disconnect();
    };
    osc.start(at);
    osc.stop(at + 0.11);
  }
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
      new Notification("SmartMart 360", {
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
