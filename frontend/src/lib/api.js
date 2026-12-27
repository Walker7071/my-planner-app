import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from './toast';

export const ERRORS = {
  unauthorized: { label: 'Strava rejected the key. Check that it is correct.' },
  forbidden: { label: 'Strava refused access. This usually means there is no active subscription.' },
  rateLimit: { label: 'Too many requests at once. Try again in about 15 minutes.' },
  offline: { label: 'No answer. Check your internet connection.' },
  badResponse: { label: 'The service gave an unexpected answer.' },
  invalid: { label: 'Check what you entered.' },
  backupFile: { label: 'This file is not a backup of My Planner.' },
  folder: { label: 'This folder cannot be used. Enter the full path of a folder that exists.' },
  server: { label: 'Something went wrong. Try again.' },
  down: { label: 'The program is not responding. Start it again.' },
};
export const errorText = (code) => (ERRORS[code] ?? ERRORS.server).label;

/** `body` is sent as JSON, or as it is when it is a zip file. */
export async function api(path, { method = 'GET', body } = {}) {
  const file = body instanceof Blob;
  let response;
  try {
    response = await fetch(`/api/${path}`, {
      method,
      headers: body ? { 'Content-Type': file ? 'application/zip' : 'application/json' } : undefined,
      body: body && !file ? JSON.stringify(body) : body,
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
export const LISTS = ['tasks', 'habits', 'workouts', 'workout-plans', 'training-sessions', 'time-off', 'activities', 'body', 'focus', 'days', 'courses', 'exams', 'settings'];
export const listQuery = (name) => ({ queryKey: [name], queryFn: () => api(name), staleTime: 60_000 });

const NONE = [];
export const useList = (name) => useQuery(listQuery(name)).data ?? NONE;

const NO_SETTINGS = {};
export const useSettings = () => useQuery(listQuery('settings')).data ?? NO_SETTINGS;

/** Measurements of body weight, oldest first. */
export const useWeights = () => useList('body').filter((m) => m.weight).sort((a, b) => a.date.localeCompare(b.date));

const onError = (error) => toast(errorText(error.message), { error: true });

/** Creates or updates, depending on whether the item has an id; `also` names other lists that the server changes with it. */
export function useSave(name, also = []) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (item) => api(item.id ? `${name}/${item.id}` : name, { method: item.id ? 'PUT' : 'POST', body: item }),
    onSuccess: () => Promise.all([name, ...also].map((n) => client.invalidateQueries({ queryKey: [n] }))),
    onError,
  });
}

/** Puts a changed item in place before the server answers, so that what was dragged stays where it was dropped. */
export function useReplace() {
  const client = useQueryClient();
  const put = async (list, item) => {
    await client.cancelQueries({ queryKey: [list] });
    client.setQueryData([list], (old) => old.map((x) => (x.id === item.id ? item : x)));
    await api(`${list}/${item.id}`, { method: 'PUT', body: item }).catch(onError);
    client.invalidateQueries({ queryKey: [list] });
  };
  return ({ list, before, after }, message) => {
    put(list, after);
    toast(message, { action: 'Undo', onAction: () => put(list, before) });
  };
}

/**
 * Deletes at once and offers an undo, which stores the same item again. An activity from Strava was only hidden, so it comes
 * back under its own id. `list` can be given with the item instead of the name.
 */
export function useRemove(name) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ item, list = name }) => api(`${list}/${item.id}`, { method: 'DELETE' }),
    onSuccess: (_, { item, list = name, undo = true }) => {
      const refresh = () => client.invalidateQueries({ queryKey: [list] });
      refresh();
      toast('Deleted', undo && {
        action: 'Undo',
        onAction: () => (item.stravaId ? api(`${list}/${item.id}`, { method: 'PUT', body: item }) : api(list, { method: 'POST', body: item })).then(refresh, onError),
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
