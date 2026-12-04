import type { CollectionName, Collections } from "@/types/domain";
import { AppError } from "@/lib/errors";
import { COLLECTIONS, type Repo, type Repositories } from "./types";

export type DataSnapshot = { [K in CollectionName]: Collections[K][] };

/** Storage backend for the memory repositories (plain object, localStorage, ...). */
export interface SnapshotStore {
  read(): DataSnapshot;
  write(data: DataSnapshot): void;
}

export function emptySnapshot(): DataSnapshot {
  return Object.fromEntries(COLLECTIONS.map((c) => [c, []])) as unknown as DataSnapshot;
}

const clone = <T>(v: T): T => (typeof structuredClone === "function" ? structuredClone(v) : JSON.parse(JSON.stringify(v)));

function matches<T>(item: T, where?: Partial<T>) {
  if (!where) return true;
  return Object.entries(where).every(([k, v]) => v === undefined || (item as Record<string, unknown>)[k] === v);
}

export function createMemoryRepositories(store: SnapshotStore): Repositories {
  const make = <K extends CollectionName>(name: K): Repo<Collections[K]> => {
    // Older saved DEMO snapshots may predate newer collections: treat a missing one as empty.
    const rows = (d: DataSnapshot) => ((d[name] ?? []) as unknown as Collections[K][]);
    const setRows = (d: DataSnapshot, v: Collections[K][]) => { (d as unknown as Record<string, unknown>)[name] = v; };
    return {
    async list(where) {
      return clone(rows(store.read()).filter((i) => matches(i, where)));
    },
    async get(id) {
      const found = rows(store.read()).find((i) => i.id === id);
      return found ? clone(found) : null;
    },
    async insert(item) {
      const data = store.read();
      if (rows(data).some((i) => i.id === item.id)) throw new AppError("CONFLICT", `${name} ${item.id} exists`);
      setRows(data, [...rows(data), clone(item)]);
      store.write(data);
      return clone(item);
    },
    async update(id, patch, where) {
      const data = store.read();
      const list = rows(data);
      const idx = list.findIndex((i) => i.id === id && matches(i, where));
      if (idx < 0) throw new AppError("NOT_FOUND", `${name} ${id} not found`);
      const next = { ...list[idx], ...clone(patch), id, updatedAt: new Date().toISOString() } as Collections[K];
      const arr = [...list];
      arr[idx] = next;
      setRows(data, arr);
      store.write(data);
      return clone(next);
    },
    async remove(id) {
      const data = store.read();
      setRows(data, rows(data).filter((i) => i.id !== id));
      store.write(data);
    },
  };
  };
  return Object.fromEntries(COLLECTIONS.map((c) => [c, make(c)])) as unknown as Repositories;
}

/** In-memory store for tests and SSR-safe fallbacks. */
export function objectStore(initial: DataSnapshot): SnapshotStore {
  let data = clone(initial);
  return { read: () => data, write: (d) => { data = d; } };
}
