'use client';
import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { api } from '@/lib/api';

export default function AuthForm({ mode }: { mode: 'login' | 'register' }) {
  const router = useRouter();
  const [f, setF] = useState({ name: '', email: '', password: '' });
  const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  const reg = mode === 'register';
  async function submit(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setErr('');
    try { await api(`/api/auth/${mode}`, { method: 'POST', json: f }); router.push('/dashboard'); }
    catch (x: any) { setErr(x.message); } finally { setBusy(false); }
  }
  return (
    <main className="narrow">
      <Link href="/" className="brand"><span>ResearchGPT</span></Link>
      <h2 style={{ marginTop: '1.5rem' }}>{reg ? 'Create your account' : 'Sign in'}</h2>
      <form onSubmit={submit} className="card">
        {reg && (<><label htmlFor="n">Name</label><input id="n" type="text" required value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></>)}
        <label htmlFor="e">Email</label><input id="e" type="email" required value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} />
        <label htmlFor="p">Password{reg && ' (8+ characters)'}</label><input id="p" type="password" required minLength={reg ? 8 : 1} value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} />
        {err && <p className="err" role="alert">{err}</p>}
        <button disabled={busy} style={{ marginTop: '1rem', width: '100%' }}>{reg ? 'Create account' : 'Sign in'}</button>
      </form>
      <p className="muted">{reg ? <>Have an account? <Link href="/login">Sign in</Link></> : <>New here? <Link href="/register">Create an account</Link></>}</p>
    </main>
  );
}
