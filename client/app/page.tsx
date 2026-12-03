import Link from 'next/link';

export default function Home() {
  return (
    <main className="narrow" style={{ maxWidth: 640 }}>
      <h1>Read ten papers like you read one.</h1>
      <p>Upload PDFs, ask questions across them, and get answers where every claim links to the exact page it came from. Summaries, side-by-side method comparisons, and checkable evidence — never an unsourced paragraph.</p>
      <div className="row" style={{ marginTop: '1.5rem' }}>
        <Link href="/register"><button>Create an account</button></Link>
        <Link href="/login"><button className="ghost">Sign in</button></Link>
      </div>
    </main>
  );
}
