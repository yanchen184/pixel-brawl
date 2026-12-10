/** 3×5 bitmap glyphs for fighter labels and hit callouts. Each row is 3 bits, MSB on the left. */
const GLYPHS: Readonly<Record<string, readonly number[]>> = {
  A: [0b010, 0b101, 0b111, 0b101, 0b101],
  B: [0b110, 0b101, 0b110, 0b101, 0b110],
  C: [0b011, 0b100, 0b100, 0b100, 0b011],
  D: [0b110, 0b101, 0b101, 0b101, 0b110],
  E: [0b111, 0b100, 0b110, 0b100, 0b111],
  G: [0b011, 0b100, 0b101, 0b101, 0b011],
  H: [0b101, 0b101, 0b111, 0b101, 0b101],
  I: [0b111, 0b010, 0b010, 0b010, 0b111],
  K: [0b101, 0b101, 0b110, 0b101, 0b101],
  L: [0b100, 0b100, 0b100, 0b100, 0b111],
  M: [0b101, 0b111, 0b111, 0b101, 0b101],
  O: [0b010, 0b101, 0b101, 0b101, 0b010],
  P: [0b110, 0b101, 0b110, 0b100, 0b100],
  R: [0b110, 0b101, 0b110, 0b101, 0b101],
  S: [0b011, 0b100, 0b010, 0b001, 0b110],
  T: [0b111, 0b010, 0b010, 0b010, 0b010],
  U: [0b101, 0b101, 0b101, 0b101, 0b111],
  '0': [0b111, 0b101, 0b101, 0b101, 0b111],
  '1': [0b010, 0b110, 0b010, 0b010, 0b111],
  '2': [0b110, 0b001, 0b010, 0b100, 0b111],
  '3': [0b110, 0b001, 0b010, 0b001, 0b110],
  '4': [0b101, 0b101, 0b111, 0b001, 0b001],
  '5': [0b111, 0b100, 0b110, 0b001, 0b110],
  '6': [0b011, 0b100, 0b111, 0b101, 0b111],
  '7': [0b111, 0b001, 0b010, 0b010, 0b010],
  '8': [0b111, 0b101, 0b111, 0b101, 0b111],
  '9': [0b111, 0b101, 0b111, 0b001, 0b110],
  '!': [0b010, 0b010, 0b010, 0b000, 0b010],
  ' ': [0, 0, 0, 0, 0],
};

const GLYPH_W = 3;
const GLYPH_H = 5;
const GAP = 1;

export function textWidth(text: string): number {
  return text.length * (GLYPH_W + GAP) - GAP;
}

function drawGlyphs(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, px = 1): void {
  [...text].forEach((ch, i) => {
    const rows = GLYPHS[ch];
    if (!rows) return;
    const gx = x + i * (GLYPH_W + GAP) * px;
    rows.forEach((bits, ry) => {
      for (let rx = 0; rx < GLYPH_W; rx++) {
        if (bits & (1 << (GLYPH_W - 1 - rx))) ctx.fillRect(gx + rx * px, y + ry * px, px, px);
      }
    });
  });
}

/** Draws `px`-sized text centred on x with its bottom edge at y, ringed by a dark outline so it reads on any background. */
export function drawCallout(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, color: string, px: number): void {
  const left = Math.round(x - (textWidth(text) * px) / 2);
  const top = Math.round(y - GLYPH_H * px);
  ctx.fillStyle = '#1a1220';
  for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1], [1, 1], [-1, 1], [1, -1], [-1, -1]]) {
    drawGlyphs(ctx, text, left + dx, top + dy, px);
  }
  ctx.fillStyle = color;
  drawGlyphs(ctx, text, left, top, px);
}

/** Draws text centred on x with its bottom edge at y, with a 1px dark drop shadow. */
export function drawPixelText(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, color: string): void {
  const left = Math.round(x - textWidth(text) / 2);
  const top = Math.round(y - GLYPH_H);
  ctx.fillStyle = '#1a1220';
  drawGlyphs(ctx, text, left + 1, top + 1);
  ctx.fillStyle = color;
  drawGlyphs(ctx, text, left, top);
}
