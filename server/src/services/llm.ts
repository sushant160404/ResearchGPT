import { config } from '../config';
import { sleep } from '../utils';

type Msg = { role: 'system' | 'user' | 'assistant'; content: string };

export async function chat(messages: Msg[], opts: { json?: boolean; temperature?: number } = {}): Promise<string> {
  if (!config.llm.apiKey) throw new Error('LLM_API_KEY is not set');
  for (let i = 0; i < 4; i++) {
    const res = await fetch(`${config.llm.baseUrl}/chat/completions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${config.llm.apiKey}` },
      body: JSON.stringify({
        model: config.llm.model, messages, temperature: opts.temperature ?? 0.1,
        ...(opts.json ? { response_format: { type: 'json_object' } } : {}),
      }),
    });
    if (res.ok) return (await res.json()).choices[0].message.content as string;
    if ((res.status === 429 || res.status >= 500) && i < 3) { await sleep(1500 * 2 ** i); continue; }
    throw new Error(`LLM API ${res.status}: ${(await res.text()).slice(0, 200)}`);
  }
  throw new Error('LLM request failed');
}

export async function chatJSON<T = any>(messages: Msg[]): Promise<T> {
  const raw = await chat(messages, { json: true });
  return JSON.parse(raw.replace(/^```(?:json)?\s*|\s*```$/g, ''));
}
