import confetti from "canvas-confetti";
const COLORS = ["#FF5FA2", "#FFD23F", "#3BCEAC", "#5B5BFF"];
export function burst(big = false) {
  confetti({ particleCount: big ? 160 : 70, spread: big ? 100 : 70, origin: { y: 0.6 }, colors: COLORS, disableForReducedMotion: true });
}
