interface CacheEntry {
  canvas: HTMLCanvasElement | OffscreenCanvas;
  lastUsed: number;
  size: number;
}

const cache = new Map<string, CacheEntry>();
const MAX_CACHE_SIZE = 50 * 1024 * 1024;
const MAX_CACHE_ENTRIES = 20;

export function getOffscreenCanvas(
  width: number,
  height: number
): HTMLCanvasElement | OffscreenCanvas {
  const key = `${width}x${height}`;
  const cached = cache.get(key);

  if (cached) {
    cached.lastUsed = Date.now();
    const ctx = cached.canvas.getContext('2d');
    if (ctx) {
      ctx.clearRect(0, 0, width, height);
    }
    return cached.canvas;
  }

  let canvas: HTMLCanvasElement | OffscreenCanvas;

  if (typeof OffscreenCanvas !== 'undefined') {
    canvas = new OffscreenCanvas(width, height);
  } else {
    canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
  }

  const entry: CacheEntry = {
    canvas,
    lastUsed: Date.now(),
    size: width * height * 4,
  };

  cache.set(key, entry);
  cleanupCache();

  return canvas;
}

export function getCachedCanvas(key: string): HTMLCanvasElement | OffscreenCanvas | null {
  const cached = cache.get(key);
  if (cached) {
    cached.lastUsed = Date.now();
    return cached.canvas;
  }
  return null;
}

export function setCachedCanvas(
  key: string,
  canvas: HTMLCanvasElement | OffscreenCanvas,
  width: number,
  height: number
): void {
  const entry: CacheEntry = {
    canvas,
    lastUsed: Date.now(),
    size: width * height * 4,
  };
  cache.set(key, entry);
  cleanupCache();
}

function cleanupCache(): void {
  let totalSize = 0;
  for (const entry of cache.values()) {
    totalSize += entry.size;
  }

  if (totalSize > MAX_CACHE_SIZE || cache.size > MAX_CACHE_ENTRIES) {
    const entries = Array.from(cache.entries()).sort(
      (a, b) => a[1].lastUsed - b[1].lastUsed
    );

    while (totalSize > MAX_CACHE_SIZE * 0.75 && entries.length > 0) {
      const [key, entry] = entries.shift()!;
      totalSize -= entry.size;
      cache.delete(key);
    }
  }
}

export function clearCanvasCache(): void {
  cache.clear();
}

export function drawToCanvas(
  targetCanvas: HTMLCanvasElement,
  sourceCanvas: HTMLCanvasElement | OffscreenCanvas,
  dx: number = 0,
  dy: number = 0
): void {
  const ctx = targetCanvas.getContext('2d');
  if (!ctx) return;
  ctx.drawImage(sourceCanvas as CanvasImageSource, dx, dy);
}

export function createImageData(
  width: number,
  height: number
): ImageData {
  const canvas = getOffscreenCanvas(width, height);
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Cannot get 2D context');
  return ctx.createImageData(width, height);
}

export function withTemporaryCanvas(
  width: number,
  height: number,
  callback: (ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D) => void
): HTMLCanvasElement | OffscreenCanvas {
  const canvas = getOffscreenCanvas(width, height);
  const ctx = canvas.getContext('2d');
  if (ctx) {
    callback(ctx);
  }
  return canvas;
}
