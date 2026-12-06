// Profile resolution (doc 05): preset JSON + intent overrides, then policy clamp.
import { join } from 'node:path';
import type { Profile } from '../types.ts';
import { clampProfile } from '../policies/policy.ts';
import { readJson } from '../store/store.ts';

export type DeepPartial<T> = { [K in keyof T]?: T[K] extends unknown[] ? T[K] : T[K] extends object ? DeepPartial<T[K]> : T[K] };

const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);

/** Objects merge recursively; arrays and scalars replace. */
export function deepMerge<T>(base: T, over: unknown): T {
  if (!isObj(base) || !isObj(over)) return (over === undefined ? base : over) as T;
  const out: Record<string, unknown> = { ...base };
  for (const [k, v] of Object.entries(over)) out[k] = isObj(v) && isObj(out[k]) ? deepMerge(out[k], v) : v;
  return out as T;
}

export function loadPreset(root: string, id: string): Profile {
  if (!/^[\w-]+$/.test(id)) throw new Error(`invalid profile id '${id}'`);
  return readJson<Profile>(join(root, 'profiles', `${id}.json`));
}

export function resolveProfile(root: string, id: string, overrides: DeepPartial<Profile> = {}): Profile {
  const merged = deepMerge(loadPreset(root, id), overrides);
  return clampProfile({ ...merged, id: overrides.id ?? id });
}
