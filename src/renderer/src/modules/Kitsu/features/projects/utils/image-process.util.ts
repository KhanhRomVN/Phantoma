export type ConvertOptions = { format: 'keep' | 'jpg' | 'png' | 'webp'; maxWidth: number };

const MIME: Record<string, string> = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
};

export const loadImage = (url: string) =>
  new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Cannot decode image'));
    img.src = url;
  });

export async function convertImage(url: string, ext: string, { format, maxWidth }: ConvertOptions) {
  const img = await loadImage(url);
  const ratio = maxWidth && img.naturalWidth > maxWidth ? maxWidth / img.naturalWidth : 1;
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(img.naturalWidth * ratio);
  canvas.height = Math.round(img.naturalHeight * ratio);
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas is not available');
  const type = MIME[format === 'keep' ? ext : format] ?? 'image/png';
  if (type === 'image/jpeg') {
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Cannot encode image'))), type, 0.92),
  );
  return { blob, ext: type === 'image/jpeg' ? 'jpg' : type.slice(6) };
}
