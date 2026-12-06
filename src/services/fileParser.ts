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

    const maxPages = Math.min(pdf.numPages, 40);
    for (let i = 1; i <= maxPages; i++) {
      const page = await pdf.getPage(i);
      const textContent = await page.getTextContent();
      const pageText = textContent.items
        .map((item) => ('str' in item ? item.str : ''))
        .join(' ')
        .replace(/\s+/g, ' ')
        .trim();
      if (pageText) {
        pages.push(pageText);
      }
    }

    const fullText = pages.join('\n\n').trim();
    if (!fullText) {
      throw new Error(
        'No readable text found in this PDF (it may be a scanned image). Try pasting text directly.'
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
