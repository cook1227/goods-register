import { yen } from "./events.js";

const font = '"Hiragino Sans", "Yu Gothic", Meiryo, sans-serif';

function wrapText(context, text, width) {
  const lines = [];
  let line = "";
  for (const character of text) {
    if (line && context.measureText(line + character).width > width) {
      lines.push(line);
      line = "";
    }
    line += character;
  }
  return [...lines, line];
}

export async function downloadReceipt(event, image, { rows, total, bonusQuantity }) {
  const imageReady = await image.decode().then(() => true, () => false);
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");
  const width = 960;
  const margin = 48;
  const left = margin + 30;
  const right = width - left;
  const palette = getComputedStyle(document.body);
  const ink = palette.getPropertyValue("--ink");
  const accent = palette.getPropertyValue("--accent");
  const muted = palette.getPropertyValue("--muted");
  const line = palette.getPropertyValue("--line");
  const soft = palette.getPropertyValue("--soft");
  const dark = palette.getPropertyValue("--dark");
  const headerHeight = imageReady ? Math.round(width * image.naturalHeight / image.naturalWidth) : 0;

  ctx.font = `700 28px ${font}`;
  const names = rows.map((row) => {
    const priceWidth = ctx.measureText(yen(row.subtotal)).width;
    return wrapText(ctx, row.name, right - left - priceWidth - 24);
  });
  const rowsHeight = names.reduce((height, name) => height + name.length * 35 + 50, 0);
  const bonusHeight = bonusQuantity > 0 ? 60 : 0;
  canvas.width = width;
  canvas.height = headerHeight + rowsHeight + bonusHeight + 306;

  ctx.fillStyle = palette.getPropertyValue("--paper");
  ctx.fillRect(0, 0, width, canvas.height);
  if (imageReady) {
    ctx.fillStyle = palette.getPropertyValue("--header");
    ctx.fillRect(0, 0, width, headerHeight);
    ctx.drawImage(image, 0, 0, width, headerHeight);
  }

  let y = headerHeight + 34;
  ctx.fillStyle = "#fff";
  ctx.fillRect(margin, y, width - margin * 2, canvas.height - y - margin);
  ctx.fillStyle = dark;
  ctx.fillRect(margin, y, width - margin * 2, 124);
  ctx.fillStyle = "#fffaf1";
  ctx.font = `700 35px ${font}`;
  ctx.fillText("購入リスト", left, y + 52);
  ctx.font = `500 22px ${font}`;
  ctx.fillText(`${event.title}　${event.dateLabel}`, left, y + 91, right - left);
  y += 124;

  rows.forEach((row, index) => {
    ctx.fillStyle = ink;
    ctx.font = `700 28px ${font}`;
    names[index].forEach((name, rowIndex) => ctx.fillText(name, left, y + 34 + rowIndex * 35));
    ctx.textAlign = "right";
    ctx.fillText(yen(row.subtotal), right, y + 34);
    ctx.textAlign = "left";
    ctx.fillStyle = muted;
    ctx.font = `500 22px ${font}`;
    ctx.fillText(`${yen(row.price)} × ${row.quantity}`, left, y + names[index].length * 35 + 27);
    y += names[index].length * 35 + 50;
    ctx.fillStyle = line;
    ctx.fillRect(left, y, right - left, 1);
  });

  ctx.fillStyle = ink;
  ctx.font = `700 30px ${font}`;
  ctx.fillText("合計", left, y + 58);
  ctx.textAlign = "right";
  ctx.fillStyle = accent;
  ctx.font = `800 43px ${font}`;
  ctx.fillText(yen(total), right, y + 58);

  if (bonusQuantity > 0) {
    ctx.fillStyle = soft;
    ctx.fillRect(left, y + 81, right - left, 50);
    ctx.fillStyle = accent;
    ctx.font = `700 23px ${font}`;
    ctx.fillText(`${bonusQuantity}個`, right - 12, y + 113);
    ctx.textAlign = "left";
    ctx.fillText(event.bonus.name, left + 12, y + 113, right - left - 90);
  }

  const png = await new Promise((resolve) => canvas.toBlob(resolve, "image/png"));
  if (!png) throw new Error("Could not create a PNG");
  const url = URL.createObjectURL(png);
  const link = document.createElement("a");
  link.href = url;
  link.download = `${event.id}-goods.png`;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
