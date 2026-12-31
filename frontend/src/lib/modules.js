import { Activity, Bike, Dumbbell, Footprints, GraduationCap, ListTodo, Repeat, Star, Timer, TreePalm, Waves, Weight } from 'lucide-react';

/** One icon and one colour per part of life, the same in the menu, the week, the calendar, the charts and the lists. */
export const MODULES = {
  plan: { label: 'Tasks', icon: ListTodo, tone: 'blue' },
  study: { label: 'Studies', icon: GraduationCap, tone: 'purple' },
  gym: { label: 'Gym', icon: Dumbbell, tone: 'orange' },
  run: { label: 'Running', icon: Footprints, tone: 'green' },
  mind: { label: 'Habits', icon: Repeat, tone: 'pink' },
  body: { label: 'Weight', icon: Weight, tone: 'cyan' },
  off: { label: 'Time off', icon: TreePalm, tone: 'yellow' },
};
/** The parts of life that give points: the ones above, the focus timer, and badges for all of it together. */
export const partOf = (part) => ({ focus: { label: 'Focus', icon: Timer, tone: 'indigo' }, all: { label: 'All round', icon: Star, tone: 'yellow' } })[part] ?? MODULES[part];
export const ACTIVITY_ICONS = { RUN: Footprints, WALK: Footprints, BIKE: Bike, SWIM: Waves, STRENGTH: Dumbbell, OTHER: Activity };
export const activityTone = (type) => (type === 'RUN' ? 'green' : type === 'STRENGTH' ? 'orange' : 'blue');

const TONES = ['purple', 'blue', 'orange', 'green', 'pink', 'cyan', 'yellow', 'red', 'indigo', 'mint'];
/** Colours for things the user adds: each keeps its own as long as the list grows at the end. */
export const toneIn = (list, item) => TONES[[...list].sort((a, b) => a.id - b.id).findIndex((x) => x.id === item.id) % TONES.length];
