import * as pdfjsLib from 'pdfjs-dist';

// Configure PDF.js worker using Vite's URL import
pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
  'pdfjs-dist/build/pdf.worker.min.mjs',
  import.meta.url
).toString();

export async function extractTextFromFile(file: File): Promise<{
  text: string;
  fileType: 'pdf' | 'txt' | 'md';
}> {
  const name = file.name.toLowerCase();

  if (name.endsWith('.pdf') || file.type === 'application/pdf') {
    const arrayBuffer = await file.arrayBuffer();
    const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
    const pages: string[] = [];

    const maxPages = Math.min(pdf.numPages, 60);
    for (let i = 1; i <= maxPages; i++) {
      const page = await pdf.getPage(i);
      const textContent = await page.getTextContent();

      // Reconstruct lines using PDF Y-coordinates so numbered questions & answer keys stay cleanly structured
      const lines: string[] = [];
      let currentLine = '';
      let lastY: number | null = null;

      for (const rawItem of textContent.items) {
        if (!('str' in rawItem)) continue;
        const str = rawItem.str;
        const y: number | null =
          Array.isArray(rawItem.transform) && typeof rawItem.transform[5] === 'number'
            ? rawItem.transform[5]
            : lastY;

        if (lastY !== null && y !== null && Math.abs(y - lastY) > 4) {
          if (currentLine.trim()) lines.push(currentLine.trim());
          currentLine = str;
        } else {
          currentLine += (currentLine && str && !currentLine.endsWith(' ') && !str.startsWith(' ') ? ' ' : '') + str;
        }

        if (rawItem.hasEOL) {
          if (currentLine.trim()) lines.push(currentLine.trim());
          currentLine = '';
          lastY = null;
        } else {
          lastY = y;
        }
      }
      if (currentLine.trim()) lines.push(currentLine.trim());

      const pageText = lines
        .map((l) => l.replace(/\s+/g, ' ').trim())
        .filter(Boolean)
        .join('\n');

      if (pageText) {
        pages.push(pageText);
      }
    }

    const fullText = pages.join('\n\n').trim();
    if (!fullText) {
      throw new Error(
        'No selectable text found in this PDF (it may be a scanned image). Try snapping/uploading a photo of the page for Gemini Vision OCR, or paste the text directly.'
      );
    }
    return { text: fullText, fileType: 'pdf' };
  }

  const text = (await file.text()).trim();
  if (!text) {
    throw new Error('This file appears to be empty.');
  }

  return {
    text,
    fileType: name.endsWith('.md') ? 'md' : 'txt',
  };
}
