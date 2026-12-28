import { useSettings } from '../lib/api';
import { countOf, groupSets, setText } from '../lib/fitness';

/** The exercises of a saved workout with their sets, and what counts more than once. */
export default function SetList({ sets }) {
  const settings = useSettings();
  return (
    <ul className="set-list">
      {groupSets(sets).map((g, i) => {
        const { times, text } = countOf(g.exercise, settings);
        return <li key={i}><span>{g.exercise}{times > 1 && g.sets.some((s) => s.weight > 0) && <small className="muted"> {text}</small>}</span><span className="muted">{g.sets.map(setText).join('  ')}</span></li>;
      })}
    </ul>
  );
}
