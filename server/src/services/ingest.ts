import { config } from '../config';
import { Chunk, Paper } from '../models';
import { chunkPages } from './chunk';
import { embedTexts } from './embeddings';
import { extractPages } from './pdf';

/** Runs in the background after upload. Swap for a BullMQ worker when you need retries/scale. */
export async function ingestPaper(paperId: string, buffer: Buffer) {
  try {
    const paper = await Paper.findById(paperId);
    if (!paper) return;
    const { pages, info } = await extractPages(buffer);
    const chars = pages.join('').length;
    if (!pages.length || chars / pages.length < 80)
      throw new Error('Almost no extractable text — this looks like a scanned PDF. OCR is not enabled yet.');
    const chunks = chunkPages(pages);
    if (!chunks.length) throw new Error('No usable text found in this PDF.');
    const vectors = await embedTexts(chunks.map((c) => c.text), 'document');
    await Chunk.deleteMany({ paperId });
    await Chunk.insertMany(chunks.map((c, i) => ({
      ...c, paperId, workspaceId: paper.workspaceId, ownerId: paper.ownerId,
      embedding: vectors[i], embeddingModel: `${config.emb.provider}:${config.emb.model}:${config.emb.dim}`,
    })));
    const t = typeof info.Title === 'string' ? info.Title.trim() : '';
    paper.pageCount = pages.length;
    if (t.length > 3) paper.title = t;
    paper.status = 'ready';
    await paper.save();
  } catch (e: any) {
    await Paper.findByIdAndUpdate(paperId, { status: 'failed', error: String(e.message || e).slice(0, 300) });
  }
}
