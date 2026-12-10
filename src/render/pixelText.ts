/** 3×5 bitmap glyphs for the short fighter labels (P1–P4, CPU). Each row is 3 bits, MSB on the left. */
const GLYPHS: Readonly<Record<string, readonly number[]>> = {
  P: [0b110, 0b101, 0b110, 0b100, 0b100],
  C: [0b011, 0b100, 0b100, 0b100, 0b011],
  U: [0b101, 0b101, 0b101, 0b101, 0b111],
  '1': [0b010, 0b110, 0b010, 0b010, 0b111],
  '2': [0b110, 0b001, 0b010, 0b100, 0b111],
  '3': [0b110, 0b001, 0b010, 0b001, 0b110],
  '4': [0b101, 0b101, 0b111, 0b001, 0b001],
};

const GLYPH_W = 3;
const GLYPH_H = 5;
const GAP = 1;

export function textWidth(text: string): number {
  return text.length * (GLYPH_W + GAP) - GAP;
}

function drawGlyphs(ctx: CanvasRenderingContext2D, text: string, x: number, y: number): void {
  [...text].forEach((ch, i) => {
    const rows = GLYPHS[ch];
    if (!rows) return;
    const gx = x + i * (GLYPH_W + GAP);
    rows.forEach((bits, ry) => {
      for (let rx = 0; rx < GLYPH_W; rx++) {
        if (bits & (1 << (GLYPH_W - 1 - rx))) ctx.fillRect(gx + rx, y + ry, 1, 1);
      }
    });
  });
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
