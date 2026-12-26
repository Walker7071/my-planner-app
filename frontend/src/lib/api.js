import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from './toast';

export const ERRORS = {
  unauthorized: { label: 'Strava rejected the key. Check that it is correct.' },
  forbidden: { label: 'Strava refused access. This usually means there is no active subscription.' },
  rateLimit: { label: 'Too many requests at once. Try again in about 15 minutes.' },
  offline: { label: 'No answer. Check your internet connection.' },
  badResponse: { label: 'The service gave an unexpected answer.' },
  invalid: { label: 'Check what you entered.' },
  server: { label: 'Something went wrong. Try again.' },
  down: { label: 'The program is not responding. Start it again.' },
};
export const errorText = (code) => (ERRORS[code] ?? ERRORS.server).label;

export async function api(path, { method = 'GET', body } = {}) {
  let response;
  try {
    response = await fetch(`/api/${path}`, {
      method,
      headers: body ? { 'Content-Type': 'application/json' } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new Error('down');
  }
  if (!response.ok) {
    const problem = await response.json().catch(() => ({}));
    throw new Error(problem.code ?? 'server');
  }
  const text = await response.text();
  return text ? JSON.parse(text) : null;
}

/** Everything the pages need. The data is one person's diary on a local server, so it is simply loaded whole. */
export const LISTS = ['tasks', 'habits', 'workouts', 'workout-plans', 'activities', 'body', 'focus', 'days', 'courses', 'exams', 'settings'];
export const listQuery = (name) => ({ queryKey: [name], queryFn: () => api(name), staleTime: 60_000 });

const NONE = [];
export const useList = (name) => useQuery(listQuery(name)).data ?? NONE;

const NO_SETTINGS = {};
export const useSettings = () => useQuery(listQuery('settings')).data ?? NO_SETTINGS;

/** Measurements of body weight, oldest first. */
export const useWeights = () => useList('body').filter((m) => m.weight).sort((a, b) => a.date.localeCompare(b.date));

const onError = (error) => toast(errorText(error.message), { error: true });

/** Creates or updates, depending on whether the item has an id. */
export function useSave(name) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (item) => api(item.id ? `${name}/${item.id}` : name, { method: item.id ? 'PUT' : 'POST', body: item }),
    onSuccess: () => client.invalidateQueries({ queryKey: [name] }),
    onError,
  });
}

/** Deletes at once and offers an undo, which stores the same item again. */
export function useRemove(name) {
  const client = useQueryClient();
  const refresh = () => client.invalidateQueries({ queryKey: [name] });
  return useMutation({
    mutationFn: ({ item }) => api(`${name}/${item.id}`, { method: 'DELETE' }),
    onSuccess: (_, { item, undo = true }) => {
      refresh();
      toast('Deleted', undo && {
        action: 'Undo',
        onAction: () => api(name, { method: 'POST', body: item }).then(refresh, onError),
      });
    },
    onError,
  });
}

/** Any other call; `refresh` names the lists it changes. */
export function useAction(run, refresh = []) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: run,
    onSettled: () => Promise.all(refresh.map((name) => client.invalidateQueries({ queryKey: [name] }))),
    onError,
  });
}
