/**
 * Hydra Bellows - Global Configuration
 */
window.HB = window.HB || {};

HB.CONFIG = Object.freeze({
  TITLE: "Hydra Bellows",
  VERSION: "0.1.0",
  WIDTH: 1280,
  HEIGHT: 720,
  MAX_DT: 0.05, // Clamp delta time (50ms) to keep simulation stable
  LOADING_DURATION: 2.2, // Initial loading screen duration in seconds

  STATES: Object.freeze({
    LOADING: "loading",
    TITLE: "title",
    PLAYING: "playing",
    PAUSED: "paused",
  }),

  COLORS: Object.freeze({
    bgTop: "#111827",
    bgBottom: "#090d16",
    panel: "rgba(17, 24, 39, 0.85)",
    panelBorder: "rgba(251, 146, 60, 0.35)",
    accent: "#f97316",
    accentBright: "#fdba74",
    ember: "#fb923c",
    hydraTeal: "#2dd4bf",
    hydraDeep: "#0f766e",
    textPrimary: "#f8fafc",
    textMuted: "#94a3b8",
  }),
});
