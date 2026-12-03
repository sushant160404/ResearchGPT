import { config } from '../config';
import { sleep } from '../utils';

async function post(url: string, headers: Record<string, string>, body: unknown, tries = 5): Promise<any> {
  for (let i = 0; i < tries; i++) {
    const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(body) });
    if (res.ok) return res.json();
    if ((res.status === 429 || res.status >= 500) && i < tries - 1) { await sleep(1000 * 2 ** i); continue; }
    throw new Error(`Embedding API ${res.status}: ${(await res.text()).slice(0, 200)}`);
  }
}

async function batch(texts: string[], kind: 'document' | 'query'): Promise<number[][]> {
  const { provider, apiKey, model, dim } = config.emb;
  if (!apiKey) throw new Error('EMBEDDING_API_KEY is not set');
  if (provider === 'openai') {
    const j = await post('https://api.openai.com/v1/embeddings', { Authorization: `Bearer ${apiKey}` }, { model, input: texts, dimensions: dim });
    return j.data.map((d: any) => d.embedding);
  }
  const j = await post(
    `https://generativelanguage.googleapis.com/v1beta/models/${model}:batchEmbedContents`,
    { 'x-goog-api-key': apiKey },
    { requests: texts.map((t) => ({ model: `models/${model}`, content: { parts: [{ text: t }] }, taskType: kind === 'query' ? 'RETRIEVAL_QUERY' : 'RETRIEVAL_DOCUMENT', outputDimensionality: dim })) });
  return j.embeddings.map((e: any) => normalize(e.values));
}

// Gemini truncated-dimension vectors aren't unit length; normalize so cosine == dot product.
const normalize = (v: number[]) => { const n = Math.sqrt(v.reduce((s, x) => s + x * x, 0)) || 1; return v.map((x) => x / n); };

export async function embedTexts(texts: string[], kind: 'document' | 'query' = 'document'): Promise<number[][]> {
  const out: number[][] = [];
  for (let i = 0; i < texts.length; i += 50) out.push(...(await batch(texts.slice(i, i + 50), kind)));
  return out;
}
export const embedQuery = async (q: string) => (await embedTexts([q], 'query'))[0];
