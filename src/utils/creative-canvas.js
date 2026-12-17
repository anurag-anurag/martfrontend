import { priceLine, retailDay } from '../../Shared/pricing.mjs';
import { price } from '../services/api.js';
import { creativeFormats, creativeTemplates } from './creative-templates.js';

export async function loadCreativeImage(src) {
  if (!src) return null;
  const image = new Image();
  image.src = src;
  await image.decode();
  return image;
}

function rounded(ctx, x, y, width, height, radius, fill) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + width, y, x + width, y + height, radius);
  ctx.arcTo(x + width, y + height, x, y + height, radius);
  ctx.arcTo(x, y + height, x, y, radius);
  ctx.arcTo(x, y, x + width, y, radius);
  ctx.closePath();
  ctx.fill();
}

function contain(ctx, image, x, y, w, h) {
  if (!image) return;
  const ratio = Math.min(w / image.naturalWidth, h / image.naturalHeight);
  const width = image.naturalWidth * ratio, height = image.naturalHeight * ratio;
  ctx.drawImage(image, x + (w - width) / 2, y + (h - height) / 2, width, height);
}

function fitText(ctx, text, x, y, width, size, maxLines, color, family, weight = 600) {
  const words = String(text || '').trim().split(/\s+/).filter(Boolean);
  if (!words.length) return y;
  let lines;
  for (;;) {
    ctx.font = weight + ' ' + size + 'px ' + family;
    lines = [''];
    for (const word of words) {
      const current = lines.at(-1);
      if (current && ctx.measureText(current + ' ' + word).width > width) lines.push(word);
      else lines[lines.length - 1] += (current ? ' ' : '') + word;
    }
    if (lines.length <= maxLines || size <= 14) break;
    size *= .92;
  }
  ctx.fillStyle = color;
  const step = size * 1.18;
  for (const line of lines.slice(0, maxLines)) {
    ctx.fillText(line, x, y, width);
    y += step;
  }
  return y;
}

function ornament(ctx, motif, width, height, x, y, radius, accent) {
  ctx.save();
  ctx.globalAlpha = .42;
  ctx.strokeStyle = accent;
  ctx.lineWidth = Math.max(2, radius / 100);
  if (motif === 'orbit' || motif === 'arch' || motif === 'star') {
    for (const scale of [.79, .92, 1.06]) {
      ctx.beginPath();
      ctx.arc(x, y, radius * scale, motif === 'arch' ? Math.PI : 0, motif === 'arch' ? Math.PI * 2 : Math.PI * 2);
      ctx.stroke();
    }
    if (motif === 'star') {
      ctx.fillStyle = accent;
      for (const [dx, dy] of [[-.82, -.41], [.78, -.62], [-.58, .8], [.82, .75]]) {
        ctx.beginPath();
        ctx.arc(x + dx * radius, y + dy * radius, radius * .035, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  } else if (motif === 'frame') {
    const margin = Math.min(width, height) * .035;
    ctx.strokeRect(margin, margin, width - margin * 2, height - margin * 2);
  } else if (motif === 'band') {
    ctx.fillStyle = accent;
    ctx.globalAlpha = .12;
    ctx.beginPath();
    ctx.moveTo(x - radius * 1.4, y + radius);
    ctx.lineTo(x + radius * 1.4, y + radius * .12);
    ctx.lineTo(x + radius * 1.4, y - radius * .72);
    ctx.lineTo(x - radius * 1.4, y + radius * .12);
    ctx.fill();
  } else if (motif === 'stair') {
    for (const step of [0, 1, 2]) {
      ctx.strokeRect(x - radius * (.9 - step * .14), y - radius * (.8 - step * .12), radius * 1.6, radius * 1.5);
    }
  } else {
    ctx.beginPath();
    ctx.moveTo(x - radius, y + radius * .82);
    ctx.lineTo(x + radius, y + radius * .82);
    ctx.stroke();
  }
  ctx.restore();
}

export function posterDetails(product, variantKey, store) {
  if (!product) return null;
  const variant = product.variants?.find(row => row.key === variantKey);
  const day = retailDay(new Date(), store.timezone || 'Asia/Kolkata');
  const quote = priceLine(product, variant?.key || '', 1000, 0, 0, day, { policy: store.unitPricing });
  const metadata = [product.brand, variant?.name, variant?.finish, product.netQuantity && product.netUnit ?
    product.netQuantity + ' ' + product.netUnit : ''].filter(Boolean).join('  /  ');
  return {
    name: product.name, metadata, photo: variant?.images?.[0] || variant?.image || product.images?.[0],
    mrp: quote.original > quote.total ? price(quote.original, store.currency) : '',
    selling: price(quote.total, store.currency),
    saving: quote.original > quote.total ? price(quote.original - quote.total, store.currency) : '',
    percent: quote.original > quote.total ? Math.floor((quote.original - quote.total) * 100 / quote.original) : 0,
  };
}

export function drawCreative(canvas, { design, store, details, photo, logo, preview = false, imageOnly = false }) {
  const [, outputWidth, outputHeight] = creativeFormats[design.format] || creativeFormats['instagram-square'];
  const scale = preview ? Math.min(1, 680 / Math.max(outputWidth, outputHeight)) : 1;
  const width = canvas.width = Math.round(outputWidth * scale), height = canvas.height = Math.round(outputHeight * scale);
  const ctx = canvas.getContext('2d');
  const { config } = design;
  const { background, foreground, accent } = config;
  const gradient = ctx.createLinearGradient(0, 0, width, height);
  gradient.addColorStop(0, background);
  gradient.addColorStop(.72, background);
  gradient.addColorStop(1, accent);
  ctx.fillStyle = config.gradient ? gradient : background;
  ctx.fillRect(0, 0, width, height);

  const wide = width / height > 1.34;
  const hasPhoto = Boolean(photo);
  const textOnly = !hasPhoto && !imageOnly;
  const small = Math.min(width, height);
  const pad = small * .082;
  const stacked = !wide || config.imagePosition === 'top';
  const leftImage = config.imagePosition === 'left';
  const bodyWidth = imageOnly || textOnly || stacked ? width - 2 * pad : width * .49;
  const textX = wide && leftImage && !stacked && hasPhoto ? width - pad - bodyWidth : pad;
  const topSize = stacked ? height * (wide ? .29 : .39) : height - pad * 2;
  const artX = imageOnly || stacked || leftImage ? pad : width * .56;
  const artY = imageOnly || !stacked ? pad : height * (wide ? .09 : .17);
  const artW = imageOnly || stacked ? width - 2 * pad : width * .38;
  const artH = imageOnly ? height - 2 * pad : topSize;
  const radius = Math.min(artW, artH) * .49;
  const centerX = hasPhoto || imageOnly ? artX + artW / 2 : width * .79;
  const centerY = hasPhoto || imageOnly ? artY + artH / 2 : height * .62;
  if (config.decoration) ornament(ctx, creativeTemplates[design.template]?.motif, width, height, centerX, centerY, radius, accent);
  if (hasPhoto) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(artX, artY, artW, artH);
    ctx.clip();
    const zoom = config.imageScale;
    contain(ctx, photo, artX + artW * (1 - zoom) / 2, artY + artH * (1 - zoom) / 2, artW * zoom, artH * zoom);
    ctx.restore();
  }
  if (imageOnly) return;
  const display = 'Georgia, serif';
  const sans = '"Source Sans 3", "Noto Sans Devanagari", "Segoe UI", sans-serif';
  const brandSize = small * .047;
  ctx.textBaseline = 'top';
  if (config.branding) {
    const badgeWidth = logo ? brandSize * 1.55 : 0;
    contain(ctx, logo, textX, pad, badgeWidth, brandSize * 1.25);
    fitText(ctx, store.name, textX + badgeWidth * 1.15, pad + small * .007, bodyWidth - badgeWidth * 1.15, brandSize, 1, foreground, sans);
  }
  const tallCopy = stacked && hasPhoto;
  const copyY = tallCopy ? artY + artH + small * .035 : pad + small * .13;
  const limit = height - pad;
  const fontScale = config.fontScale * (tallCopy && wide ? .75 : 1);
  let y = fitText(ctx, config.headline || details?.name || design.title, textX, copyY, bodyWidth,
    small * (details ? .099 : .132) * fontScale, details ? 2 : 3, foreground, display, 700);
  if (details && details.name !== config.headline) {
    y = fitText(ctx, details.name, textX, y + small * .02, bodyWidth, small * .059 * fontScale, 2, foreground, sans);
  }
  if (details?.metadata && y + small * .05 < limit) {
    y = fitText(ctx, details.metadata, textX, y + small * .009, bodyWidth, small * .04, 1, foreground, sans);
  }
  if (details) {
    const priceY = Math.min(limit - small * .14, config.pricePosition === 'bottom' ? limit - small * .14 : y + small * .018);
    y = fitText(ctx, details.selling, textX, priceY, bodyWidth, small * .077, 1, foreground, sans, 750);
    if (details.mrp) {
      const mrp = 'MRP ' + details.mrp;
      fitText(ctx, mrp, textX, y + small * .008, bodyWidth, small * .04, 1, foreground, sans);
      ctx.strokeStyle = foreground;
      ctx.lineWidth = Math.max(1, small / 450);
      ctx.beginPath();
      ctx.moveTo(textX, y + small * .031);
      ctx.lineTo(textX + Math.min(ctx.measureText(mrp).width, bodyWidth), y + small * .031);
      ctx.stroke();
      y += small * .06;
      if (config.offerBadge && details.saving && y + small * .057 < limit) {
        const offer = 'Save ' + details.saving + (details.percent ? '  /  ' + details.percent + '% off' : '');
        const badgeWidth = Math.min(bodyWidth, small * .51);
        rounded(ctx, textX, y, badgeWidth, small * .069, small * .018, '#FFF8E7');
        fitText(ctx, offer, textX + small * .024, y + small * .011, badgeWidth - small * .048, small * .039, 1, '#292524', sans, 700);
        y += small * .075;
      }
    }
  }
  if (config.message && y + small * .045 < limit) {
    fitText(ctx, config.message, textX, y + small * .01, bodyWidth, small * .04, Math.min(2, Math.floor((limit - y) / (small * .05))), foreground, sans, 500);
  }
}

export const exportCreativeCanvas = (canvas, type = 'image/png') => new Promise((resolve, reject) => {
  canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error('The image could not be exported.')), type, .9);
});
