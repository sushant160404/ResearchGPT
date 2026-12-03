'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { API, api, Paper, Source, Workspace } from '@/lib/api';
import Cited from '@/components/Cited';

interface ChatItem { role: 'user' | 'assistant'; content: string; sources?: Source[]; }
interface CompareResult { rows: Record<string, string>[]; caveats: string; sources: Source[]; }
const SUMMARY_FIELDS: [string, string][] = [['objective', 'Research problem and objective'], ['researchQuestion', 'Research question or hypothesis'], ['method', 'Methodology'], ['dataset', 'Dataset and setup'], ['results', 'Key results'], ['limitations', 'Limitations'], ['futureWork', 'Future work'], ['terminology', 'Terminology']];

export default function WorkspacePage() {
  const { id } = useParams<{ id: string }>();
  const [ws, setWs] = useState<Workspace | null>(null);
  const [papers, setPapers] = useState<Paper[]>([]);
  const [sel, setSel] = useState<string[]>([]);
  const [tab, setTab] = useState<'chat' | 'compare' | 'summary'>('chat');
  const [open, setOpen] = useState<Paper | null>(null);
  const [err, setErr] = useState(''); const [busy, setBusy] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);

  const loadPapers = useCallback(() => api<{ items: Paper[] }>(`/api/workspaces/${id}/papers`).then((d) => setPapers(d.items)).catch((e) => setErr(e.message)), [id]);
  useEffect(() => { api<Workspace>(`/api/workspaces/${id}`).then(setWs).catch((e) => setErr(e.message)); loadPapers(); }, [id, loadPapers]);
  useEffect(() => { // poll while any paper is still processing
    if (!papers.some((p) => p.status === 'processing')) return;
    const t = setInterval(loadPapers, 3000); return () => clearInterval(t);
  }, [papers, loadPapers]);

  async function upload(files: FileList | null) {
    if (!files?.length) return;
    const fd = new FormData(); Array.from(files).forEach((f) => fd.append('files', f));
    setBusy('upload'); setErr('');
    try { await api(`/api/workspaces/${id}/papers`, { method: 'POST', body: fd }); await loadPapers(); }
    catch (e: any) { setErr(e.message); } finally { setBusy(''); if (fileRef.current) fileRef.current.value = ''; }
  }
  async function remove(p: Paper) {
    if (!confirm(`Delete "${p.title}" and its indexed text?`)) return;
    await api(`/api/papers/${p._id}`, { method: 'DELETE' }); setSel((s) => s.filter((x) => x !== p._id)); if (open?._id === p._id) setOpen(null); loadPapers();
  }
  async function summarize(p: Paper) {
    setBusy('sum' + p._id); setErr('');
    try { const u = await api<Paper>(`/api/papers/${p._id}/summarize`, { method: 'POST' }); setOpen(u); setTab('summary'); loadPapers(); }
    catch (e: any) { setErr(e.message); } finally { setBusy(''); }
  }
  async function view(p: Paper) { setOpen(await api<Paper>(`/api/papers/${p._id}`)); setTab('summary'); }
  const toggle = (pid: string) => setSel((s) => (s.includes(pid) ? s.filter((x) => x !== pid) : [...s, pid]));

  return (
    <>
      <header className="top"><Link href="/dashboard" className="brand"><span>ResearchGPT</span></Link><span className="muted">{ws?.name}</span></header>
      <main className="wrap grid">
        <aside className="card">
          <h2>Papers</h2>
          <input ref={fileRef} type="file" accept="application/pdf" multiple hidden onChange={(e) => upload(e.target.files)} />
          <button onClick={() => fileRef.current?.click()} disabled={busy === 'upload'}>{busy === 'upload' ? 'Uploading…' : 'Upload PDFs'}</button>
          <p className="muted">{sel.length ? `${sel.length} selected — chat and compare use only these.` : 'Nothing selected — chat searches every ready paper.'}</p>
          {err && <p className="err" role="alert">{err}</p>}
          {!papers.length && <p className="muted">Upload text-based PDFs to get started. Text is extracted and indexed in the background.</p>}
          {papers.map((p) => (
            <div className="paper" key={p._id}>
              <input type="checkbox" aria-label={`Select ${p.title}`} checked={sel.includes(p._id)} disabled={p.status !== 'ready'} onChange={() => toggle(p._id)} />
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ overflowWrap: 'anywhere' }}>{p.title}</div>
                <span className={`badge ${p.status}`}>{p.status}{p.pageCount ? ` · ${p.pageCount} pp` : ''}</span>
                {p.error && <div className="err">{p.error}</div>}
                {p.status === 'ready' && (
                  <div className="row" style={{ marginTop: '.35rem', flexWrap: 'wrap' }}>
                    <button className="ghost" onClick={() => (p.summary ? view(p) : summarize(p))} disabled={busy === 'sum' + p._id}>{busy === 'sum' + p._id ? 'Summarizing…' : 'Summary'}</button>
                    <a href={`${API}/api/papers/${p._id}/file`} target="_blank" rel="noreferrer">Open PDF</a>
                  </div>
                )}
              </div>
              <button className="danger" onClick={() => remove(p)} aria-label={`Delete ${p.title}`}>Delete</button>
            </div>
          ))}
        </aside>
        <section className="card">
          <div className="tabs" role="tablist">
            {(['chat', 'compare', 'summary'] as const).map((t) => <button key={t} role="tab" aria-selected={tab === t} className={tab === t ? 'on' : ''} onClick={() => setTab(t)}>{t === 'chat' ? 'Ask' : t === 'compare' ? 'Compare' : 'Summary'}</button>)}
          </div>
          {tab === 'chat' && <Chat workspaceId={id} paperIds={sel} />}
          {tab === 'compare' && <Compare paperIds={sel} />}
          {tab === 'summary' && <SummaryView paper={open} onGenerate={summarize} busy={!!busy.startsWith('sum')} />}
        </section>
      </main>
    </>
  );
}

function Chat({ workspaceId, paperIds }: { workspaceId: string; paperIds: string[] }) {
  const [items, setItems] = useState<ChatItem[]>([]);
  const [q, setQ] = useState(''); const [conv, setConv] = useState<string>(); const [busy, setBusy] = useState(false); const [err, setErr] = useState('');
  async function ask(e: React.FormEvent) {
    e.preventDefault(); const question = q.trim(); if (!question) return;
    setItems((i) => [...i, { role: 'user', content: question }]); setQ(''); setBusy(true); setErr('');
    try {
      const d = await api<{ conversationId: string; answer: string; sources: Source[] }>('/api/chat', { method: 'POST', json: { workspaceId, question, paperIds, conversationId: conv } });
      setConv(d.conversationId); setItems((i) => [...i, { role: 'assistant', content: d.answer, sources: d.sources }]);
    } catch (x: any) { setErr(x.message); } finally { setBusy(false); }
  }
  return (
    <div>
      {!items.length && <p className="muted">Ask something like “Which papers use CNN architectures, and what datasets do they evaluate on?” Highlighted citations open the PDF at the cited page.</p>}
      {items.map((m, i) => (
        <div key={i} className={`msg ${m.role}`}>
          {m.role === 'user' ? m.content : (
            <>
              <div className="answer"><Cited text={m.content} sources={m.sources || []} /></div>
              <details className="sources"><summary>Retrieved passages ({m.sources?.length})</summary>
                {m.sources?.map((s) => <div key={s.id}><b>[S{s.id}] {s.title}, p.{s.page}</b> — {s.snippet}…</div>)}
              </details>
            </>
          )}
        </div>
      ))}
      {busy && <p className="muted">Searching papers…</p>}
      {err && <p className="err" role="alert">{err}</p>}
      <form onSubmit={ask} className="row"><textarea rows={2} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Ask about the selected papers" aria-label="Question" /><button disabled={busy}>Ask</button></form>
    </div>
  );
}

function Compare({ paperIds }: { paperIds: string[] }) {
  const [res, setRes] = useState<CompareResult | null>(null); const [busy, setBusy] = useState(false); const [err, setErr] = useState('');
  async function run() {
    setBusy(true); setErr(''); setRes(null);
    try { setRes(await api<CompareResult>('/api/papers/compare', { method: 'POST', json: { paperIds } })); } catch (e: any) { setErr(e.message); } finally { setBusy(false); }
  }
  const cols: [string, string][] = [['objective', 'Objective'], ['method', 'Method'], ['dataset', 'Dataset'], ['metrics', 'Metrics'], ['findings', 'Key findings'], ['limitations', 'Limitations']];
  return (
    <div>
      <p className="muted">Select two to eight ready papers in the library, then compare their methods and findings.</p>
      <button onClick={run} disabled={busy || paperIds.length < 2}>{busy ? 'Comparing…' : `Compare ${paperIds.length || ''} papers`}</button>
      {err && <p className="err" role="alert">{err}</p>}
      {res && (
        <>
          <div className="scroll" style={{ marginTop: '1rem' }}>
            <table><thead><tr><th>Paper</th>{cols.map(([, l]) => <th key={l}>{l}</th>)}</tr></thead>
              <tbody>{res.rows.map((r, i) => <tr key={i}><th>{r.title}</th>{cols.map(([k]) => <td key={k}><Cited text={r[k] || '—'} sources={res.sources} /></td>)}</tr>)}</tbody></table>
          </div>
          {res.caveats && <p className="muted"><b>Comparability:</b> {res.caveats}</p>}
        </>
      )}
    </div>
  );
}

function SummaryView({ paper, onGenerate, busy }: { paper: Paper | null; onGenerate: (p: Paper) => void; busy: boolean }) {
  if (!paper) return <p className="muted">Choose “Summary” on a ready paper to see a structured, page-referenced summary.</p>;
  const s = paper.summary;
  return (
    <div>
      <h2>{paper.title}</h2>
      {paper.authors?.length > 0 && <p className="muted">{paper.authors.join(', ')}{paper.year ? ` · ${paper.year}` : ''}</p>}
      {!s ? <button onClick={() => onGenerate(paper)} disabled={busy}>{busy ? 'Summarizing…' : 'Generate summary'}</button> : (
        <dl className="sum">
          {SUMMARY_FIELDS.map(([k, label]) => { const f = (s as any)[k]; return f ? (
            <div key={k}><dt>{label}</dt><dd>{f.text}{f.pages?.length > 0 && f.pages.map((pg: number) => <a key={pg} className="cite" style={{ marginLeft: 4 }} target="_blank" rel="noreferrer" href={`${API}/api/papers/${paper._id}/file#page=${pg}`}>p.{pg}</a>)}</dd></div>
          ) : null; })}
        </dl>
      )}
      {s && <button className="ghost" onClick={() => onGenerate(paper)} disabled={busy}>Regenerate</button>}
    </div>
  );
}
