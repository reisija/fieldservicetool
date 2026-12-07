export type AppEvent = { event: string } & Record<string, unknown>;

type Listener = (e: AppEvent) => void;

let listeners: Listener[] = [];

// Synchronous and in-process. A failing listener never breaks the emitter or other listeners.
export function emit(e: AppEvent): void {
  for (const fn of listeners.slice()) {
    try {
      fn(e);
    } catch {
      // swallowed by design
    }
  }
}

export function onEvent(fn: Listener): () => void {
  const entry: Listener = (e) => fn(e);
  listeners.push(entry);
  return () => {
    listeners = listeners.filter((l) => l !== entry);
  };
}
