import { COPY } from "./copy";

let cachedTeamImg: HTMLImageElement | null = null;

function getTeamImage(onLoad: () => void): HTMLImageElement | null {
  if (typeof Image === "undefined") return null;
  if (!cachedTeamImg) {
    cachedTeamImg = new Image();
    cachedTeamImg.src = "/images/navistara-team-art.jpg";
    cachedTeamImg.onload = onLoad;
  }
  return cachedTeamImg.complete && cachedTeamImg.naturalWidth > 0
    ? cachedTeamImg
    : null;
}

/**
 * Paints the live 2D Navistara Notion-style opening viewport + browser chrome
 * onto a Canvas2D buffer so the 3D visitor device screen matches the user's
 * exact theme, viewport proportions, and artwork during "Break The Frame".
 */
export function paintLivePageCanvas(
  canvas: HTMLCanvasElement,
  dark: boolean,
  vw: number,
  vh: number,
  onAssetReady?: () => void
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

  // Glowing curved horizon gradient
  const grad = ctx.createRadialGradient(
    w * 0.5,
    h * 0.55,
    w * 0.04,
    w * 0.5,
    h * 0.55,
    w * 0.72
  );
  grad.addColorStop(0, dark ? "rgba(104, 53, 252, 0.58)" : "rgba(104, 53, 252, 0.28)");
  grad.addColorStop(0.55, dark ? "rgba(67, 29, 182, 0.25)" : "rgba(160, 132, 255, 0.14)");
  grad.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Horizon arc
  ctx.beginPath();
  ctx.arc(w * 0.5, h * 1.46, h * 0.96, Math.PI * 1.15, Math.PI * 1.85);
  ctx.strokeStyle = violet;
  ctx.lineWidth = 4;
  ctx.stroke();

  // Browser chrome strip at top (matching FAVE's device screen shader)
  ctx.fillStyle = dark ? "#181239" : "#f7f4fb";
  ctx.fillRect(0, 0, w, 46);
  ctx.fillStyle = dark ? "rgba(255,255,255,0.12)" : "rgba(0,0,0,0.08)";
  ctx.fillRect(0, 45, w, 1);

  ctx.fillStyle = muted;
  ctx.font = "500 15px monospace";
  ctx.textAlign = "left";
  ctx.fillText("navistaragroups.com", 32, 29);
  ctx.textAlign = "right";
  ctx.fillText("COIMBATORE · TN", w - 32, 29);

  // Center headline
  ctx.textAlign = "center";
  ctx.fillStyle = dark ? "#c9b8f0" : violetDeep;
  ctx.font = "italic 60px Georgia, serif";
  ctx.fillText("Scroll to", w * 0.5, h * 0.27);
  ctx.fillText("Break The Frame.", w * 0.5, h * 0.27 + 64);

  // Badge + Tagline
  const cx = w * 0.31;
  const cy = h * 0.51;
  ctx.beginPath();
  ctx.arc(cx, cy, 42, 0, Math.PI * 2);
  ctx.fillStyle = dark ? "#ffffff" : "#1c1b25";
  ctx.fill();
  ctx.fillStyle = dark ? "#1c1b25" : "#ffffff";
  ctx.font = "700 17px sans-serif";
  ctx.fillText("Navistara", cx, cy + 6);

  ctx.textAlign = "left";
  ctx.fillStyle = fg;
  ctx.font = "700 28px sans-serif";
  ctx.fillText(COPY.SITE.name, cx + 60, cy - 4);
  ctx.fillStyle = muted;
  ctx.font = "400 17px sans-serif";
  ctx.fillText("One Vision. Infinite Possibilities.", cx + 60, cy + 24);

  // Monochrome team illustration anchored at bottom
  const img = getTeamImage(() => {
    if (onAssetReady) onAssetReady();
  });
  if (img) {
    const iw = w * 0.56;
    const ih = (img.naturalHeight / img.naturalWidth) * iw;
    ctx.save();
    ctx.globalAlpha = dark ? 0.92 : 0.85;
    if (!dark) ctx.filter = "invert(1)";
    ctx.drawImage(img, (w - iw) / 2, h - ih * 0.92, iw, ih);
    ctx.restore();
  }

  // Right scrollbar thumb
  ctx.fillStyle = dark ? "#2a263b" : "#e2dce9";
  ctx.fillRect(w - 10, 46, 10, h - 46);
  ctx.fillStyle = dark ? "#5b5670" : "#b8b0cc";
  ctx.fillRect(w - 8, 56, 6, Math.max(28, h * 0.14));
}
