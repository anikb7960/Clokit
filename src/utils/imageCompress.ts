const ALLOWED_SCHEME_RE = /^(https?:\/\/|\/assets\/|data:image\/(jpeg|webp|png);base64,)/i;

export function isValidImageSrc(value: string): boolean {
  const trimmed = value.trim();
  return trimmed.length > 0 && ALLOWED_SCHEME_RE.test(trimmed);
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Could not read image file.'));
      }
    };
    reader.onerror = () => reject(new Error('Could not read image file.'));
    reader.readAsDataURL(file);
  });
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Invalid image file.'));
    img.src = src;
  });
}

function renderScaled(
  img: HTMLImageElement,
  maxEdge: number,
  mime: 'image/webp' | 'image/jpeg',
  quality: number,
): string {
  const ratio = Math.min(1, maxEdge / Math.max(img.width, img.height, 1));
  const width = Math.max(1, Math.round(img.width * ratio));
  const height = Math.max(1, Math.round(img.height * ratio));
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas unavailable.');
  if (mime === 'image/jpeg') {
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, width, height);
  }
  ctx.drawImage(img, 0, 0, width, height);
  return canvas.toDataURL(mime, quality);
}

/**
 * Compress an uploaded image file into a compact data URL guaranteed to stay below maxChars.
 */
export async function compressImageFile(file: File, maxEdge = 900, maxChars = 220000): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error(`"${file.name}" is not an image file.`);
  }
  const source = await readFileAsDataUrl(file);
  const img = await loadImage(source);

  const steps: Array<{edge: number; quality: number; mime: 'image/webp' | 'image/jpeg'}> = [
    {edge: maxEdge, quality: 0.78, mime: 'image/jpeg'},
    {edge: Math.round(maxEdge * 0.85), quality: 0.68, mime: 'image/jpeg'},
    {edge: Math.round(maxEdge * 0.7), quality: 0.58, mime: 'image/jpeg'},
    {edge: Math.min(560, maxEdge), quality: 0.5, mime: 'image/jpeg'},
  ];

  for (const step of steps) {
    const out = renderScaled(img, step.edge, step.mime, step.quality);
    if (out.length <= maxChars) return out;
  }

  const finalOut = renderScaled(img, 420, 'image/jpeg', 0.42);
  if (finalOut.length > maxChars) {
    throw new Error(`"${file.name}" is too large even after compression. Try a smaller photo.`);
  }
  return finalOut;
}

/**
 * Shrink an already-loaded image data URL so it fits cleanly inside the product cover field.
 */
export async function shrinkCoverImageIfNeeded(url: string, maxChars = 165000): Promise<string> {
  const trimmed = url.trim();
  if (!trimmed.startsWith('data:image/') || trimmed.length <= maxChars) {
    return trimmed;
  }
  const img = await loadImage(trimmed);
  const steps = [
    {edge: 720, quality: 0.74},
    {edge: 600, quality: 0.62},
    {edge: 480, quality: 0.52},
    {edge: 380, quality: 0.45},
  ];
  for (const step of steps) {
    const out = renderScaled(img, step.edge, 'image/jpeg', step.quality);
    if (out.length <= maxChars) return out;
  }
  return renderScaled(img, 320, 'image/jpeg', 0.4);
}
