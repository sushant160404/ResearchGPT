'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { api, Workspace } from '@/lib/api';

export default function Dashboard() {
  const router = useRouter();
  const [list, setList] = useState<Workspace[] | null>(null);
  const [name, setName] = useState(''); const [err, setErr] = useState('');
  const load = () => api<Workspace[]>('/api/workspaces').then(setList).catch((e) => setErr(e.message));
  useEffect(() => { load(); }, []);
  async function create(e: React.FormEvent) {
    e.preventDefault();
    try { const w = await api<Workspace>('/api/workspaces', { method: 'POST', json: { name } }); router.push(`/workspaces/${w._id}`); }
    catch (x: any) { setErr(x.message); }
  }
  async function logout() { await api('/api/auth/logout', { method: 'POST' }); router.push('/login'); }
  return (
    <>
      <header className="top"><Link href="/" className="brand"><span>ResearchGPT</span></Link><button className="ghost" onClick={logout}>Sign out</button></header>
      <main className="wrap">
        <h1>Your research workspaces</h1>
        <form onSubmit={create} className="row" style={{ margin: '1rem 0 1.5rem' }}>
          <input type="text" required placeholder="e.g. Plant disease detection using deep learning" value={name} onChange={(e) => setName(e.target.value)} aria-label="Workspace name" />
          <button style={{ whiteSpace: 'nowrap' }}>Create workspace</button>
        </form>
        {err && <p className="err" role="alert">{err}</p>}
        {list && !list.length && <p className="muted">No workspaces yet. Name your first research topic above, then upload papers into it.</p>}
        <div style={{ display: 'grid', gap: '.75rem' }}>
          {list?.map((w) => <Link key={w._id} href={`/workspaces/${w._id}`} className="card" style={{ textDecoration: 'none', color: 'inherit' }}><h3>{w.name}</h3></Link>)}
        </div>
      </main>
    </>
  );
}
