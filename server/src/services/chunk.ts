export interface PageChunk { pageNumber: number; chunkIndex: number; text: string; }

/** ~450 words (~600 tokens) per chunk with ~70 words (~90 tokens) overlap. Chunks never cross pages, so citations stay exact. */
export function chunkPages(pages: string[], size = 450, overlap = 70): PageChunk[] {
  const out: PageChunk[] = [];
  pages.forEach((text, i) => {
    const words = text.split(/\s+/).filter(Boolean);
    if (words.length < 15) return;
    for (let start = 0; start < words.length; start += size - overlap) {
      out.push({ pageNumber: i + 1, chunkIndex: out.length, text: words.slice(start, start + size).join(' ') });
      if (start + size >= words.length) break;
    }
  });
  return out;
}
