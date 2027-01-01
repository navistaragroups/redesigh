import { COPY } from "./copy";

/**
 * Renders the live 2D Navistara Notion-style opening viewport onto a Canvas2D
 * buffer so the 3D visitor device screen matches the user's exact theme and
 * viewport proportions during the "Break The Frame" zoom-out transition.
 */
export function paintLivePageCanvas(
  canvas: HTMLCanvasElement,
  dark: boolean,
  vw: number,
  vh: number
): void {
  const aspect = Math.max(0.45, Math.min(2.2, vw / Math.max(1, vh)));
  const w = 1024;
  const h = Math.round(w / aspect);
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
  }

  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  const bg = dark ? "#0c091c" : "#efeaf5";
  const fg = dark ? "#ece8fa" : "#1c1b25";
  const muted = dark ? "#a39cc4" : "#645e78";
  const violet = dark ? "#a084ff" : "#6835fc";
  const violetDeep = dark ? "#431db6" : "#6835fc";

  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Glowing curved horizon gradient matching the 2D hero
  const grad = ctx.createRadialGradient(
    w * 0.5,
    h * 0.58,
    w * 0.05,
    w * 0.5,
    h * 0.58,
    w * 0.72
  );
  grad.addColorStop(0, dark ? "rgba(104, 53, 252, 0.55)" : "rgba(104, 53, 252, 0.28)");
  grad.addColorStop(0.55, dark ? "rgba(67, 29, 182, 0.24)" : "rgba(160, 132, 255, 0.14)");
  grad.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Subtle horizon arc
  ctx.beginPath();
  ctx.arc(w * 0.5, h * 1.48, h * 0.96, Math.PI * 1.15, Math.PI * 1.85);
  ctx.strokeStyle = violet;
  ctx.lineWidth = 4;
  ctx.stroke();

  // Top bar items
  ctx.fillStyle = muted;
  ctx.font = "500 18px monospace";
  ctx.textAlign = "left";
  ctx.fillText("NAVISTARA GROUPS · TN-23", 48, 52);
  ctx.textAlign = "right";
  ctx.fillText(dark ? "NIGHT" : "DAY", w - 48, 52);

  // Center headline
  ctx.textAlign = "center";
  ctx.fillStyle = dark ? "#c9b8f0" : violetDeep;
  ctx.font = "italic 64px Georgia, serif";
  ctx.fillText("Scroll to", w * 0.5, h * 0.28);
  ctx.fillText("Break The Frame.", w * 0.5, h * 0.28 + 70);

  // Badge circle
  const cx = w * 0.34;
  const cy = h * 0.54;
  ctx.beginPath();
  ctx.arc(cx, cy, 46, 0, Math.PI * 2);
  ctx.fillStyle = dark ? "#ffffff" : "#1c1b25";
  ctx.fill();
  ctx.fillStyle = dark ? "#1c1b25" : "#ffffff";
  ctx.font = "700 20px sans-serif";
  ctx.fillText("Navistara", cx, cy + 7);

  // Tagline & summary
  ctx.fillStyle = fg;
  ctx.font = "700 34px sans-serif";
  ctx.fillText(COPY.SITE.name, w * 0.5, h * 0.68);
  ctx.fillStyle = muted;
  ctx.font = "400 20px sans-serif";
  ctx.fillText("One Vision. Infinite Possibilities.", w * 0.5, h * 0.74);

  // Bottom bar
  ctx.font = "400 15px monospace";
  ctx.textAlign = "left";
  ctx.fillText("NAVISTARA GROUPS © UDYAM-TN-23-0073293", 48, h - 36);
}
