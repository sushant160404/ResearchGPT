import pdfParse from 'pdf-parse/lib/pdf-parse.js';

export interface Extracted { pages: string[]; info: Record<string, any>; }

/** Extract text page by page, keeping line breaks, then strip repeated headers/footers. */
export async function extractPages(buffer: Buffer): Promise<Extracted> {
  const pages: string[] = [];
  const data = await pdfParse(buffer, {
    pagerender: async (page: any) => {
      const tc = await page.getTextContent();
      let out = ''; let lastY: number | null = null;
      for (const it of tc.items) {
        const y = it.transform[5];
        out += lastY === null || Math.abs(y - lastY) < 2 ? (out && lastY !== null ? ' ' : '') + it.str : '\n' + it.str;
        lastY = y;
      }
      pages.push(out);
      return out;
    },
  });
  return { pages: stripRepeatedLines(pages.map((p) => p.replace(/[ \t]+/g, ' ').trim())), info: data.info || {} };
}

function stripRepeatedLines(pages: string[]): string[] {
  if (pages.length < 4) return pages;
  const norm = (l: string) => l.trim().replace(/\d+/g, '#').toLowerCase();
  const counts = new Map<string, number>();
  const edges = (p: string) => {
    const lines = p.split('\n').map((l) => l.trim()).filter(Boolean);
    return new Set([...lines.slice(0, 2), ...lines.slice(-2)].map(norm));
  };
  for (const p of pages) for (const k of edges(p)) counts.set(k, (counts.get(k) || 0) + 1);
  const repeated = new Set([...counts].filter(([, n]) => n >= pages.length * 0.6).map(([k]) => k));
  return pages.map((p) => {
    const lines = p.split('\n');
    return lines.filter((l, i) => !((i < 2 || i >= lines.length - 2) && repeated.has(norm(l)))).join('\n').trim();
  });
}
