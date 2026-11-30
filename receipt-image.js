import { yen } from "./events.js";

const font = '-apple-system, BlinkMacSystemFont, "Helvetica Neue", sans-serif';
const japaneseFont = '-apple-system, BlinkMacSystemFont, "Hiragino Kaku Gothic ProN", "Yu Gothic", sans-serif';

function roundedRect(ctx, x, y, width, height, radius) {
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + width, y, x + width, y + height, radius);
  ctx.arcTo(x + width, y + height, x, y + height, radius);
  ctx.arcTo(x, y + height, x, y, radius);
  ctx.arcTo(x, y, x + width, y, radius);
  ctx.closePath();
}

export async function downloadReceipt(event, image, { rows, total }) {
  const imageReady = await image.decode().then(() => true, () => false);
  const width = 1200;
  const headerHeight = 375;
  const rowHeight = 104;
  const cardX = 72;
  const cardY = headerHeight + 52;
  const cardWidth = width - cardX * 2;
  const cardHeight = 170 + rows.length * rowHeight + 150;
  const left = cardX + 46;
  const right = cardX + cardWidth - 46;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = cardY + cardHeight + 64;

  const ctx = canvas.getContext("2d");
  const palette = getComputedStyle(document.body);
  const color = (name) => palette.getPropertyValue(name).trim();
  const imageScale = Number(color("--header-image-scale") || 1);

  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  if (imageScale < 1 || !imageReady) {
    ctx.fillStyle = color("--hero-background");
    ctx.fillRect(0, 0, width, headerHeight);
  }
  if (imageReady) {
    const imageWidth = width * imageScale;
    const imageHeight = headerHeight * imageScale;
    ctx.drawImage(image, (width - imageWidth) / 2, (headerHeight - imageHeight) / 2, imageWidth, imageHeight);
  }

  ctx.save();
  ctx.shadowColor = color("--image-shadow");
  ctx.shadowBlur = 32;
  ctx.shadowOffsetY = 10;
  roundedRect(ctx, cardX, cardY, cardWidth, cardHeight, 34);
  ctx.fillStyle = color("--accent-soft");
  ctx.fill();
  ctx.restore();

  roundedRect(ctx, cardX, cardY, cardWidth, 130, 34);
  ctx.fillStyle = color("--accent");
  ctx.fill();
  ctx.fillRect(cardX, cardY + 65, cardWidth, 65);

  ctx.fillStyle = "rgba(255,255,255,.82)";
  ctx.font = "700 24px " + font;
  ctx.fillText(event.title.toUpperCase() + " GOODS", left, cardY + 45, right - left);

  ctx.fillStyle = "#ffffff";
  ctx.font = "800 36px " + font;
  ctx.fillText("MY SHOPPING LIST", left, cardY + 92);

  let y = cardY + 172;
  rows.forEach((row, index) => {
    const subtotal = yen(row.subtotal);
    ctx.font = "750 28px " + font;
    const priceWidth = ctx.measureText(subtotal).width;

    ctx.fillStyle = color("--ink");
    ctx.font = "700 28px " + japaneseFont;
    ctx.fillText(row.name, left, y, right - left - priceWidth - 24);

    ctx.fillStyle = color("--muted");
    ctx.font = "500 21px " + font;
    ctx.fillText(yen(row.price) + " × " + row.quantity, left, y + 34);

    ctx.textAlign = "right";
    ctx.fillStyle = color("--ink");
    ctx.font = "750 28px " + font;
    ctx.fillText(subtotal, right, y + 18);
    ctx.textAlign = "left";

    if (index < rows.length - 1) {
      ctx.setLineDash([8, 8]);
      drawLine(y + 66, color("--line"));
      ctx.setLineDash([]);
    }
    y += rowHeight;
  });

  drawLine(y - 6, color("--image-total-line"));
  ctx.fillStyle = color("--ink");
  ctx.font = "800 25px " + font;
  ctx.fillText("TOTAL", left, y + 62);

  ctx.textAlign = "right";
  ctx.fillStyle = color("--accent");
  ctx.font = "850 52px " + font;
  ctx.fillText(yen(total), right, y + 68);

  const png = await new Promise((resolve) => canvas.toBlob(resolve, "image/png"));
  if (!png) throw new Error("Could not create a PNG");

  const url = URL.createObjectURL(png);
  const link = document.createElement("a");
  link.href = url;
  link.download = event.id + "-goods.png";
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);

  function drawLine(position, stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(left, position);
    ctx.lineTo(right, position);
    ctx.stroke();
  }
}
