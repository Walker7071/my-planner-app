/** What was read from a typed line, besides its name. */
export default function Understood({ parts }) {
  return <span className="understood">{parts.map((p) => <span key={p} className="tag">{p}</span>)}</span>;
}
