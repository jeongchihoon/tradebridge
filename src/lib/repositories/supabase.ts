import type { SupabaseClient } from "@supabase/supabase-js";
import type { CollectionName, Collections } from "@/types/domain";
import { AppError } from "@/lib/errors";
import { COLLECTIONS, type Repo, type Repositories } from "./types";

/**
 * LIVE repositories backed by Supabase PostgREST.
 * Domain objects use camelCase; tables use snake_case columns.
 * Nested objects (contact, priceRange, ...) are stored as jsonb; string arrays as text[].
 * VERIFICATION: requires a real Supabase project (not verified without keys).
 */
const toSnake = (s: string) => s.replace(/[A-Z]/g, (m) => `_${m.toLowerCase()}`);
const toCamel = (s: string) => s.replace(/_([a-z0-9])/g, (_, c: string) => c.toUpperCase());

export function rowToDomain<T>(row: Record<string, unknown>): T {
  return Object.fromEntries(Object.entries(row).map(([k, v]) => [toCamel(k), v])) as T;
}
export function domainToRow(obj: Record<string, unknown>): Record<string, unknown> {
  return Object.fromEntries(Object.entries(obj).filter(([, v]) => v !== undefined).map(([k, v]) => [toSnake(k), v]));
}

function fail(name: string, error: { message: string; code?: string }): never {
  // Do not include row data in errors (may contain personal info).
  if (error.code === "PGRST116") throw new AppError("NOT_FOUND", `${name} not found`);
  if (error.code === "23505") throw new AppError("CONFLICT", `${name} already exists`);
  if (error.code === "42501") throw new AppError("FORBIDDEN", `Access to ${name} denied by policy`);
  throw new AppError("UPSTREAM", `Database error on ${name}: ${error.message}`);
}

export function createSupabaseRepositories(client: SupabaseClient): Repositories {
  const make = <K extends CollectionName>(name: K): Repo<Collections[K]> => ({
    async list(where) {
      let q = client.from(name).select("*");
      if (where) for (const [k, v] of Object.entries(where)) if (v !== undefined) q = q.eq(toSnake(k), v as string);
      const { data, error } = await q.limit(2000);
      if (error) fail(name, error);
      return (data ?? []).map((r) => rowToDomain<Collections[K]>(r));
    },
    async get(id) {
      const { data, error } = await client.from(name).select("*").eq("id", id).maybeSingle();
      if (error) fail(name, error);
      return data ? rowToDomain<Collections[K]>(data) : null;
    },
    async insert(item) {
      const { data, error } = await client.from(name).insert(domainToRow(item as unknown as Record<string, unknown>)).select("*").single();
      if (error) fail(name, error);
      return rowToDomain<Collections[K]>(data);
    },
    async update(id, patch, where) {
      const row = domainToRow({ ...(patch as Record<string, unknown>), updatedAt: new Date().toISOString() });
      delete row.id;
      let q = client.from(name).update(row).eq("id", id);
      if (where) for (const [k, v] of Object.entries(where)) {
        if (v === null) q = q.is(toSnake(k), null);
        else if (v !== undefined) q = q.eq(toSnake(k), v as string);
      }
      const { data, error } = await q.select("*").maybeSingle();
      if (error) fail(name, error);
      if (!data) throw new AppError("NOT_FOUND", `${name} ${id} not found`);
      return rowToDomain<Collections[K]>(data);
    },
    async remove(id) {
      const { error } = await client.from(name).delete().eq("id", id);
      if (error) fail(name, error);
    },
  });
  return Object.fromEntries(COLLECTIONS.map((c) => [c, make(c)])) as unknown as Repositories;
}
