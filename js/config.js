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
    bgTop: "#081c24",
    bgMid: "#0d2b36",
    bgBottom: "#06131a",
    panel: "rgba(10, 26, 34, 0.90)",
    panelBorder: "rgba(205, 127, 50, 0.55)",
    bronzeLight: "#e3a857",
    bronze: "#b87333",
    bronzeDark: "#5c3a1a",
    accent: "#f97316",
    accentBright: "#fdba74",
    ember: "#fb923c",
    hydraTeal: "#2dd4bf",
    hydraDeep: "#0f766e",
    waterDeep: "#0a3342",
    waterMid: "#115e6d",
    waterGlow: "rgba(45, 212, 191, 0.25)",
    textPrimary: "#f8f4ed",
    textMuted: "#9cc2c8",
  }),

  LEVELS: Object.freeze([
    { id: 1, name: "Tideforge Lock", difficulty: "Normal", desc: "Flooded sluice gates & steady steam pressure." },
    { id: 2, name: "Copper Conduit", difficulty: "Challenging", desc: "High-pressure pipes and surging teal currents." },
    { id: 3, name: "Bellows Sanctum", difficulty: "Hard", desc: "Twin bronze turbines guarding the Hydra core." },
    { id: 4, name: "Abyssal Foundry", difficulty: "Expert", desc: "Relentless molten vents beneath the deep dam." },
  ]),
});
