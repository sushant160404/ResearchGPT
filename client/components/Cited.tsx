import { API, Source } from '@/lib/api';

/** Renders text containing [S#] tags as links that open the cited PDF page. */
export default function Cited({ text, sources }: { text: string; sources: Source[] }) {
  return (
    <>
      {text.split(/(\[S\d+\])/g).map((part, i) => {
        const m = part.match(/^\[S(\d+)\]$/);
        if (!m) return <span key={i}>{part}</span>;
        const s = sources.find((x) => x.id === Number(m[1]));
        if (!s) return null;
        return (
          <a key={i} className="cite" target="_blank" rel="noreferrer" title={s.snippet} href={`${API}/api/papers/${s.paperId}/file#page=${s.page}`}>
            {s.title.length > 28 ? s.title.slice(0, 26) + '…' : s.title}, p.{s.page}
          </a>
        );
      })}
    </>
  );
}
