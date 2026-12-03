export const API = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000';

export interface Paper { _id: string; title: string; originalName: string; authors: string[]; year?: number; status: 'processing' | 'ready' | 'failed'; error?: string; pageCount?: number; summary?: Summary; }
export interface SummaryField { text: string; pages: number[]; }
export interface Summary { objective: SummaryField; researchQuestion: SummaryField; method: SummaryField; dataset: SummaryField; results: SummaryField; limitations: SummaryField; futureWork: SummaryField; terminology: SummaryField; }
export interface Source { id: number; chunkId: string; paperId: string; title: string; page: number; snippet: string; }
export interface Workspace { _id: string; name: string; description?: string; }

export async function api<T>(path: string, init: RequestInit & { json?: unknown } = {}): Promise<T> {
  const { json, ...rest } = init;
  const headers: Record<string, string> = json !== undefined ? { 'Content-Type': 'application/json' } : {};
  const res = await fetch(API + path, { credentials: 'include', ...rest, headers: { ...headers, ...(rest.headers as object) }, body: json !== undefined ? JSON.stringify(json) : rest.body });
  const body = await res.json().catch(() => ({ success: false, error: 'Unexpected server response' }));
  if (!body.success) {
    if (res.status === 401 && typeof window !== 'undefined' && !path.startsWith('/api/auth/login')) window.location.href = '/login';
    throw new Error(body.error || 'Request failed');
  }
  return body.data as T;
}
