import BinaryBitmap from '@zxing/library/es2015/core/BinaryBitmap.js';
import DecodeHintType from '@zxing/library/es2015/core/DecodeHintType.js';
import RGBLuminanceSource from '@zxing/library/es2015/core/RGBLuminanceSource.js';
import BitArray from '@zxing/library/es2015/core/common/BitArray.js';
import HybridBinarizer from '@zxing/library/es2015/core/common/HybridBinarizer.js';
import Code128Reader from '@zxing/library/es2015/core/oned/Code128Reader.js';
import QRCodeReader from '@zxing/library/es2015/core/qrcode/QRCodeReader.js';

const fullFrame = [0, 0, 1, 1];
const referencePattern = /^[A-Z0-9]{8,32}$/i;
const decoderMisses = new Set(['NotFoundException', 'ChecksumException', 'FormatException', 'ReaderException']);
const nativeFormats = ['code_128', 'qr_code'];
const scanRows = [.50, .40, .60, .30, .70, .18, .82, .08, .92];
const primaryThreshold = [.50];
const thresholds = [.50, .42, .60];

function passCode(text) {
  const value = text.trim();
  return referencePattern.test(value) ? value.toUpperCase() : null;
}

function readOrNull(decode) {
  try { return passCode(decode().getText()); }
  catch (error) {
    if (decoderMisses.has(error?.getKind?.() || error?.name)) return null;
    throw error;
  }
}

function readLinear(context, width, height, reader, levels) {
  const pixels = context.getImageData(0, 0, width, height).data;
  const bits = new BitArray(width);
  const luma = new Uint8Array(width);
  for (const position of scanRows) {
    const row = Math.round((height - 1) * position);
    let darkest = 255, brightest = 0;
    for (let column = 0; column < width; column++) {
      const index = (row * width + column) * 4;
      const gray = (pixels[index] + 2 * pixels[index + 1] + pixels[index + 2]) >> 2;
      luma[column] = gray;
      darkest = Math.min(darkest, gray);
      brightest = Math.max(brightest, gray);
    }
    if (brightest - darkest < 48) continue;
    for (const fraction of levels) {
      const threshold = darkest + (brightest - darkest) * fraction;
      bits.clear();
      for (let column = 0; column < width; column++) {
        if (luma[column] < threshold) bits.set(column);
      }
      const code = readOrNull(() => reader.decodeRow(row, bits));
      if (code) return code;
      bits.reverse();
      const reversed = readOrNull(() => reader.decodeRow(row, bits));
      if (reversed) return reversed;
    }
  }
  return null;
}

function visibleScanArea(video, width, height) {
  const { clientWidth, clientHeight } = video;
  if (!clientWidth || !clientHeight) return [.02, .22, .96, .56];
  const scale = Math.max(clientWidth / width, clientHeight / height);
  const across = clientWidth / (scale * width);
  const down = clientHeight / (scale * height);
  // Match the area the operator sees through the viewfinder's object-fit crop.
  return [(1 - across * .96) / 2, (1 - down * .56) / 2, across * .96, down * .56];
}

export function createPassDecoder() {
  const canvas = document.createElement('canvas');
  const context = canvas.getContext('2d', { alpha: false, willReadFrequently: true });
  if (!context) throw new Error('Barcode decoding requires Canvas 2D.');
  const qr = new QRCodeReader();
  const qrHints = new Map([[DecodeHintType.TRY_HARDER, true]]);
  const linear = new Code128Reader();
  let native, nativeBusy = false;
  const Detector = globalThis.BarcodeDetector;
  if (typeof Detector?.getSupportedFormats === 'function') {
    void Promise.resolve().then(() => Detector.getSupportedFormats()).then(supported => {
      const formats = nativeFormats.filter(format => supported.includes(format));
      if (formats.length) native = new Detector({ formats });
    }).catch(() => {});
  }

  async function nativeFrame(video) {
    if (!native || nativeBusy) return null;
    nativeBusy = true;
    try {
      const matches = await native.detect(video);
      return matches.map(match => passCode(match.rawValue)).find(Boolean) || null;
    } catch {
      return null;
    } finally {
      nativeBusy = false;
    }
  }

  function draw(source, width, height, [left, top, across, down], angle = 0, linearOnly = true) {
    const cropWidth = width * across;
    const cropHeight = height * down;
    const scale = Math.min(1280 / Math.max(cropWidth, cropHeight), Math.max(1, 900 / cropWidth), 2);
    const outputWidth = Math.max(1, Math.round(cropWidth * scale));
    // CODE 128 needs horizontal detail. Sample a short image to cut pixel readback cost.
    const outputHeight = Math.max(1, Math.round(linearOnly ? Math.min(72, cropHeight * scale) : cropHeight * scale));
    if (canvas.width !== outputWidth) canvas.width = outputWidth;
    if (canvas.height !== outputHeight) canvas.height = outputHeight;
    context.fillStyle = '#fff';
    context.fillRect(0, 0, outputWidth, outputHeight);
    context.save();
    try {
      context.translate(outputWidth / 2, outputHeight / 2);
      context.scale(outputWidth / cropWidth, outputHeight / cropHeight);
      context.rotate(angle * Math.PI / 180);
      context.drawImage(source, width * left, height * top, cropWidth, cropHeight,
        -cropWidth / 2, -cropHeight / 2, cropWidth, cropHeight);
    } finally {
      context.restore();
    }
  }

  function barcode(source, width, height, area, angle, levels) {
    draw(source, width, height, area, angle);
    return readLinear(context, canvas.width, canvas.height, linear, levels);
  }

  function legacyQr(source, width, height) {
    draw(source, width, height, fullFrame, 0, false);
    const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data;
    const luma = new Uint8ClampedArray(canvas.width * canvas.height);
    for (let index = 0, pixel = 0; index < luma.length; index++, pixel += 4) {
      luma[index] = (pixels[pixel] + 2 * pixels[pixel + 1] + pixels[pixel + 2]) >> 2;
    }
    const sourceImage = new RGBLuminanceSource(luma, canvas.width, canvas.height);
    return readOrNull(() => qr.decode(new BinaryBitmap(new HybridBinarizer(sourceImage)), qrHints));
  }

  function frame(video, attempt) {
    const width = video.videoWidth, height = video.videoHeight;
    if (!width || !height) return null;
    const scanArea = visibleScanArea(video, width, height);
    const code = barcode(video, width, height, scanArea, 0, primaryThreshold);
    if (code) return code;
    switch (attempt % 4) {
      case 1: return barcode(video, width, height, fullFrame, 0, thresholds) || legacyQr(video, width, height);
      case 2: return barcode(video, width, height, scanArea, -12, thresholds);
      case 3: return barcode(video, width, height, scanArea, 12, thresholds);
      default: return null;
    }
  }

  async function image(file) {
    const url = URL.createObjectURL(file);
    try {
      const picture = new Image();
      await new Promise((resolve, reject) => {
        picture.onload = resolve;
        picture.onerror = () => reject(new Error('Could not open this image.'));
        picture.src = url;
      });
      const { naturalWidth: width, naturalHeight: height } = picture;
      return barcode(picture, width, height, fullFrame, 0, thresholds)
        || legacyQr(picture, width, height)
        || barcode(picture, width, height, fullFrame, -12, thresholds)
        || barcode(picture, width, height, fullFrame, 12, thresholds);
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  return { frame, nativeFrame, image };
}
