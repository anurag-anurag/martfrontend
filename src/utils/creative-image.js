import { loadCreativeImage } from './creative-canvas.js';

function makeCanvas(width, height) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

// Only remove pixels that match the sampled corner and are connected to an outside edge.
// This protects similarly coloured details inside the product silhouette.
function clearBackground(canvas, tolerance) {
  const { width, height } = canvas;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  const pixels = ctx.getImageData(0, 0, width, height);
  const data = pixels.data;
  const sample = data.slice(0, 4);
  const seen = new Uint8Array(width * height);
  const queue = new Uint32Array(width * height);
  let head = 0, tail = 0;
  const add = index => {
    if (seen[index]) return;
    seen[index] = 1;
    const offset = index * 4;
    const distance = Math.max(Math.abs(data[offset] - sample[0]), Math.abs(data[offset + 1] - sample[1]), Math.abs(data[offset + 2] - sample[2]));
    if (data[offset + 3] < 24 || (sample[3] > 200 && distance <= tolerance)) queue[tail++] = index;
  };
  for (let x = 0; x < width; x++) { add(x); add(width * (height - 1) + x); }
  for (let y = 1; y < height - 1; y++) { add(y * width); add(y * width + width - 1); }
  while (head < tail) {
    const index = queue[head++];
    data[index * 4 + 3] = 0;
    const x = index % width;
    if (x > 0) add(index - 1);
    if (x < width - 1) add(index + 1);
    if (index >= width) add(index - width);
    if (index < width * (height - 1)) add(index + width);
  }
  ctx.putImageData(pixels, 0, 0);
}

export async function enhanceImage(src, options) {
  const photo = await loadCreativeImage(src);
  const size = Math.min(1600, Math.max(320, Number(options.size)));
  const targetRatio = options.crop === 'square' ? 1 : options.crop === 'portrait' ? .8 : photo.naturalWidth / photo.naturalHeight;
  const width = Math.round(targetRatio < 1 ? size * targetRatio : size);
  const height = Math.round(targetRatio > 1 ? size / targetRatio : size);
  const layer = makeCanvas(width, height);
  const ctx = layer.getContext('2d', { willReadFrequently: options.remove });
  const fill = options.crop !== 'original' && !options.center;
  const scale = (fill ? Math.max : Math.min)(width / photo.naturalWidth, height / photo.naturalHeight) * (options.center ? .84 : 1);
  const w = Math.round(photo.naturalWidth * scale), h = Math.round(photo.naturalHeight * scale);
  ctx.drawImage(photo, Math.round((width - w) / 2), Math.round((height - h) / 2), w, h);
  if (options.remove) clearBackground(layer, Number(options.tolerance));
  const output = makeCanvas(width, height);
  const out = output.getContext('2d');
  if (!options.transparent) {
    out.fillStyle = options.background;
    out.fillRect(0, 0, width, height);
  }
  if (options.shadow) {
    out.shadowColor = '#211d2c55';
    out.shadowBlur = size * .018;
    out.shadowOffsetY = size * .018;
  }
  out.filter = 'brightness(' + options.brightness + '%) contrast(' + options.contrast + '%)';
  out.drawImage(layer, 0, 0);
  return output;
}
