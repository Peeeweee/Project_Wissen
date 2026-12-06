import JSZip from 'jszip';
import mammoth from 'mammoth';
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
        pages.push(`[Page ${i}]\n${pageText}`);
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

  if (name.endsWith('.docx')) {
    const arrayBuffer = await file.arrayBuffer();
    const res = await mammoth.extractRawText({ arrayBuffer });
    const text = (res.value || '').replace(/\r/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
    if (!text) {
      throw new Error('Could not extract readable text from this Word (.docx) file.');
    }
    return { text, fileType: 'txt' };
  }

  if (name.endsWith('.pptx')) {
    const arrayBuffer = await file.arrayBuffer();
    const zip = await JSZip.loadAsync(arrayBuffer);
    const slideFiles = Object.keys(zip.files)
      .filter((k) => /^ppt\/slides\/slide\d+\.xml$/i.test(k))
      .sort((a, b) => {
        const na = Number(a.match(/slide(\d+)\.xml/i)?.[1] || 0);
        const nb = Number(b.match(/slide(\d+)\.xml/i)?.[1] || 0);
        return na - nb;
      });

    const slides: string[] = [];
    for (let idx = 0; idx < Math.min(slideFiles.length, 100); idx++) {
      const xml = await zip.files[slideFiles[idx]].async('string');
      const matches = Array.from(xml.matchAll(/<a:t[^>]*>([\s\S]*?)<\/a:t>/g)).map(
        (m) =>
          m[1]
            .replace(/&amp;/g, '&')
            .replace(/&lt;/g, '<')
            .replace(/&gt;/g, '>')
            .replace(/&quot;/g, '"')
            .replace(/&#39;/g, "'")
            .trim()
      );
      const slideText = matches.filter(Boolean).join(' ').replace(/\s+/g, ' ').trim();
      if (slideText) {
        slides.push(`[Slide ${idx + 1}]\n${slideText}`);
      }
    }

    const fullText = slides.join('\n\n').trim();
    if (!fullText) {
      throw new Error('No readable text found in this PowerPoint (.pptx) deck.');
    }
    return { text: fullText, fileType: 'txt' };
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
