import { createWorker } from 'tesseract.js';
import { pdf } from 'pdf-to-img';

/**
 * Performs OCR on an image buffer (PNG, JPEG, WEBP, BMP).
 */
export async function ocrImageBuffer(buffer: Buffer): Promise<string> {
  const worker = await createWorker('eng');
  try {
    const { data } = await worker.recognize(buffer);
    return data.text ? data.text.trim() : '';
  } finally {
    await worker.terminate();
  }
}

/**
 * Performs OCR on a scanned or image-based PDF buffer by converting pages to images.
 * Limits extraction to at most 5 pages to balance speed, thoroughness, and memory efficiency.
 */
export async function ocrPdfBuffer(buffer: Buffer, maxPages = 5): Promise<string> {
  const document = await pdf(buffer, { scale: 2 });
  const worker = await createWorker('eng');
  let extracted = '';
  let pageCount = 0;

  try {
    for await (const pageImage of document) {
      pageCount++;
      if (pageCount > maxPages) break;
      const { data } = await worker.recognize(pageImage);
      if (data?.text) {
        extracted += `${data.text.trim()}\n\n`;
      }
    }
    return extracted.trim();
  } finally {
    await worker.terminate();
  }
}
