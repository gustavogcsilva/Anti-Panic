export interface CompressedImageResult {
  base64: string;
  mimeType: 'image/jpeg' | 'image/png' | 'image/webp';
  previewUrl: string;
  sizeKb: number;
}

const MAX_DIMENSION = 1024;
const JPEG_QUALITY = 0.8;

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ''));
    reader.onerror = () => reject(new Error('Não foi possível ler a imagem selecionada.'));
    reader.readAsDataURL(file);
  });
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Não foi possível decodificar a foto selecionada.'));
    img.src = src;
  });
}

/**
 * Redimensiona e comprime uma foto no cliente (Canvas JPEG até 1024px, qualidade 0.8)
 * para garantir upload rápido em 4G/5G sem estourar payload nem memória do servidor.
 */
export async function compressImageFile(file: File): Promise<CompressedImageResult> {
  const allowedMimes = new Set(['image/jpeg', 'image/png', 'image/webp']);
  const originalDataUrl = await readFileAsDataUrl(file);

  try {
    const probeCanvas = document.createElement('canvas');
    const probeCtx = probeCanvas.getContext('2d');
    if (probeCtx) {
      const img = await loadImageElement(originalDataUrl);
      const scale = Math.min(1, MAX_DIMENSION / Math.max(img.width || 1, img.height || 1));
      const targetW = Math.max(1, Math.round((img.width || MAX_DIMENSION) * scale));
      const targetH = Math.max(1, Math.round((img.height || MAX_DIMENSION) * scale));

      probeCanvas.width = targetW;
      probeCanvas.height = targetH;
      probeCtx.drawImage(img, 0, 0, targetW, targetH);
      const compressedDataUrl = probeCanvas.toDataURL('image/jpeg', JPEG_QUALITY);
      const base64 = compressedDataUrl.replace(/^data:image\/[a-zA-Z0-9.+-]+;base64,/, '');
      const sizeKb = Math.max(1, Math.round((base64.length * 3) / 4 / 1024));
      return {
        base64,
        mimeType: 'image/jpeg',
        previewUrl: compressedDataUrl,
        sizeKb,
      };
    }
  } catch {
    // Fallback gracioso em ambientes sem canvas 2D (ex.: jsdom em testes)
  }

  const fallbackMime: 'image/jpeg' | 'image/png' | 'image/webp' = allowedMimes.has(file.type)
    ? (file.type as 'image/jpeg' | 'image/png' | 'image/webp')
    : 'image/jpeg';
  const base64 = originalDataUrl.replace(/^data:image\/[a-zA-Z0-9.+-]+;base64,/, '');
  const sizeKb = Math.max(1, Math.round((base64.length * 3) / 4 / 1024));

  return {
    base64,
    mimeType: fallbackMime,
    previewUrl: originalDataUrl,
    sizeKb,
  };
}
