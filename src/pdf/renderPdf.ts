import type { Size } from './layout';

export type RenderedPage = Size & { src: string; pixelWidth: number; pixelHeight: number };

export class PdfTooLargeError extends Error {}

// PDF units are 1/72 inch, CSS pixels are 1/96 inch.
const CSS_UNITS = 96 / 72;
// Render above display size so text stays sharp when zoomed in.
const RENDER_SCALE = 2;
const MAX_PIXEL_SIDE = 4096;
// Pages are embedded in the .tldr file, which is written as a single string.
const MAX_TOTAL_CHARS = 200 * 1024 * 1024;

export async function renderPdf(
  file: File,
  onProgress: (page: number, total: number) => void,
): Promise<RenderedPage[]> {
  const [pdfjs, { default: workerUrl }] = await Promise.all([
    import('pdfjs-dist/legacy/build/pdf.mjs'),
    import('pdfjs-dist/legacy/build/pdf.worker.min.mjs?url'),
  ]);
  pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;

  // Served locally (see vite.config.ts) so every PDF works offline.
  const assets = new URL('/pdfjs/', window.location.href).href;
  const task = pdfjs.getDocument({
    data: new Uint8Array(await file.arrayBuffer()),
    cMapUrl: `${assets}cmaps/`,
    standardFontDataUrl: `${assets}standard_fonts/`,
    wasmUrl: `${assets}wasm/`,
    iccUrl: `${assets}iccs/`,
  });

  try {
    const pdf = await task.promise;
    const pages: RenderedPage[] = [];
    let totalChars = 0;

    for (let i = 1; i <= pdf.numPages; i++) {
      onProgress(i, pdf.numPages);
      const page = await pdf.getPage(i);
      const { width: w, height: h } = page.getViewport({ scale: CSS_UNITS });
      const scale = Math.min(RENDER_SCALE, MAX_PIXEL_SIDE / Math.max(w, h));

      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(w * scale));
      canvas.height = Math.max(1, Math.round(h * scale));
      await page.render({
        canvas,
        viewport: page.getViewport({ scale: CSS_UNITS * scale }),
      }).promise;

      const src = canvas.toDataURL('image/jpeg', 0.92);
      totalChars += src.length;
      if (totalChars > MAX_TOTAL_CHARS) throw new PdfTooLargeError();
      pages.push({ src, w, h, pixelWidth: canvas.width, pixelHeight: canvas.height });

      // Release the bitmap now instead of waiting for garbage collection.
      canvas.width = canvas.height = 0;
      page.cleanup();
    }

    return pages;
  } finally {
    await task.destroy();
  }
}
