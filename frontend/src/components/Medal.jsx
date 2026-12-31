import { useId } from 'react';
import {
  Anvil, Bus, CalendarCheck, CalendarRange, Cog, Crown, Dumbbell, Fish, Flag, Flame, Footprints, Gauge, Hammer, Hourglass, Infinity as Endless, Layers, ListChecks, Medal as MedalIcon,
  Mountain, PawPrint, Plane, Repeat, Rocket, Route, Scale, Sofa, Star, Thermometer, Timer, Trophy, Weight, Wind, Zap,
} from 'lucide-react';
import { partOf } from '../lib/modules';

const RANK_ICONS = { couch: Sofa, warm: Thermometer, regular: CalendarCheck, grinder: Hammer, iron: Anvil, machine: Cog, relentless: Rocket, beast: PawPrint, titan: Mountain, legend: Crown };
const BADGE_ICONS = {
  far: [Footprints, Footprints, MedalIcon, Trophy], km: [Route, Route, Flag], five: [Gauge, Zap, Wind],
  gym: [Dumbbell, Dumbbell, Weight, Sofa], tons: [Bus, Fish, Plane], pr: [Star, Star, Trophy],
  row: [Flame, Flame, Endless], ticks: [Repeat, Repeat], tasks: [ListChecks, Layers, Trophy],
  hours: [Timer, Timer, Hourglass], scale: [Scale, Scale], full: [CalendarCheck, CalendarCheck, Trophy], all: [Star], weeks: [CalendarRange, CalendarRange, Crown],
};

const at = (n, of, r, turn = -90) => { const a = ((360 / of) * n + turn) * (Math.PI / 180); return `${(50 + r * Math.cos(a)).toFixed(1)},${(50 + r * Math.sin(a)).toFixed(1)}`; };
const polygon = (sides, turn) => (r) => `M${Array.from({ length: sides }, (_, i) => at(i, sides, r, turn)).join('L')}Z`;
const blossom = (petals) => (r) => `M${at(0, petals, r * 0.92)}${Array.from({ length: petals }, (_, i) => `Q${at(i + 0.5, petals, r * 1.17)} ${at(i + 1, petals, r * 0.92)}`).join('')}Z`;
/** Every part of life has a shape of its own, so its badges are told apart without their colour too. */
const SHAPES = {
  rank: (r) => { const k = r / 40; const p = (x, y) => `${50 + x * k},${50 + y * k}`; return `M${p(0, -40)}L${p(34, -27)}V${50 + 6 * k}C${p(34, 26)} ${p(14, 37)} ${p(0, 42)}C${p(-14, 37)} ${p(-34, 26)} ${p(-34, 6)}V${50 - 27 * k}Z`; },
  gym: polygon(6), run: polygon(40), plan: polygon(4, -45), mind: blossom(8), focus: polygon(8, -67.5), body: polygon(5), all: blossom(14),
};

/** A glossy badge. `off`: not earned yet. */
function Shape({ shape, icon: Icon, tone, off, className = '' }) {
  const id = useId();
  const path = SHAPES[shape];
  return (
    <span className={`medal ${off ? 'off' : ''} ${className}`} data-tone={off ? 'gray' : tone}>
      <svg viewBox="0 0 100 100" aria-hidden="true">
        <defs>
          <linearGradient id={`${id}rim`} x1="0" y1="0" x2="0.6" y2="1"><stop className="stop-1" /><stop offset="1" className="stop-2" /></linearGradient>
          <linearGradient id={`${id}face`} x1="0.2" y1="1" x2="0.6" y2="0"><stop className="stop-1" /><stop offset="0.7" className="stop-2" /></linearGradient>
          <clipPath id={`${id}in`}><path d={path(33)} /></clipPath>
        </defs>
        <path className="medal-rim" d={path(40)} fill={`url(#${id}rim)`} stroke={`url(#${id}rim)`} />
        <path className="medal-face" d={path(33)} fill={`url(#${id}face)`} />
        <ellipse className="medal-shine" cx="38" cy="22" rx="48" ry="27" clipPath={`url(#${id}in)`} />
      </svg>
      <Icon aria-hidden="true" />
    </span>
  );
}

export const RankMedal = ({ rank, ...props }) => <Shape shape="rank" icon={RANK_ICONS[rank.id]} tone={rank.tone} {...props} />;
export const BadgeMedal = ({ badge, ...props }) => <Shape shape={badge.part} icon={BADGE_ICONS[badge.family][badge.tier - 1]} tone={partOf(badge.part).tone} off={!badge.day} {...props} />;
