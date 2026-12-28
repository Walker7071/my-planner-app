export const CATEGORIES = [{ id: 'Work', label: 'Work', tone: 'indigo' }, { id: 'University', label: 'University', tone: 'purple' }, { id: 'Home', label: 'Home', tone: 'mint' }, { id: 'Other', label: 'Other', tone: 'gray' }];
export const PRIORITIES = [{ id: 'HIGH', label: 'High' }, { id: 'MEDIUM', label: 'Medium' }, { id: 'LOW', label: 'Low' }];
export const REPEATS = [{ id: 'NONE', label: 'Does not repeat' }, { id: 'DAILY', label: 'Every day' }, { id: 'WEEKLY', label: 'Every week' }, { id: 'MONTHLY', label: 'Every month' }];
export const STATUSES = [{ id: 'TODO', label: 'To do', tone: 'indigo' }, { id: 'IN_PROGRESS', label: 'In progress', tone: 'yellow' }, { id: 'DONE', label: 'Done', tone: 'green' }];
export const ACTIVITY_TYPES = [
  { id: 'RUN', label: 'Run' }, { id: 'BIKE', label: 'Ride' }, { id: 'WALK', label: 'Walk' },
  { id: 'SWIM', label: 'Swim' }, { id: 'STRENGTH', label: 'Strength' }, { id: 'OTHER', label: 'Other' },
];
export const RUN_KINDS = ['Easy run', 'Long run', 'Intervals', 'Tempo run', 'Race'];
export const TIME_OFF = [{ id: 'HOLIDAY', label: 'Holiday' }, { id: 'ILLNESS', label: 'Illness' }, { id: 'EXAMS', label: 'Exam weeks' }, { id: 'OTHER', label: 'Time off' }];
export const MOODS = [{ id: 1, label: 'Awful', tone: 'red' }, { id: 2, label: 'Poor', tone: 'orange' }, { id: 3, label: 'Okay', tone: 'yellow' }, { id: 4, label: 'Good', tone: 'green' }, { id: 5, label: 'Great', tone: 'cyan' }];

const group = (muscle, names) => names.map((label) => ({ label, muscle }));
export const EXERCISES = [
  ...group('Chest', ['Bench press', 'Dumbbell bench press', 'Incline press', 'Incline dumbbell press', 'Smith incline press', 'Chest fly', 'Push-ups']),
  ...group('Back', ['Deadlift', 'Pull-ups', 'Barbell row', 'Dumbbell row', 'Low row', 'High row', 'Elbows-out row', 'Lat pulldown', 'Dead hang']),
  ...group('Legs', ['Squat', 'Front squat', 'Romanian deadlift', 'Lunges', 'Bulgarian split squat', 'Leg press', 'Hip thrust', 'Leg curl', 'Leg extension', 'Calf raise', 'Standing calf raise', 'Seated calf raise', 'Copenhagen plank', 'Wall sit']),
  ...group('Shoulders', ['Overhead press', 'Dumbbell shoulder press', 'Lateral raise', 'Dumbbell lateral raise', 'Cable lateral raise', 'Face pull']),
  ...group('Arms', ['Barbell curl', 'Dumbbell curl', 'Incline dumbbell curl', 'Preacher curl', 'Triceps pushdown', 'Overhead triceps extension', 'Dips', 'Skull crusher']),
  ...group('Core', ['Plank', 'Side plank', 'Cable crunch', 'Hanging leg raise', 'Garhammer raise']),
];
/** Held instead of repeated, so what counts is seconds. */
export const HOLDS = new Set(['Plank', 'Side plank', 'Copenhagen plank', 'Dead hang', 'Wall sit']);
/** Done with one arm or leg at a time unless a setting says otherwise. */
export const ONE_SIDE = new Set(['Bulgarian split squat', 'Cable lateral raise']);
export const MUSCLES = [{ label: 'Chest' }, { label: 'Back' }, { label: 'Legs' }, { label: 'Shoulders' }, { label: 'Arms' }, { label: 'Core' }];
