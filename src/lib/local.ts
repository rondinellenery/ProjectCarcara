import type { Tables, Database } from "./schema";
import type { AppRole } from "./roles";
export type Account = {
  id: string;
  email: string;
  roles: AppRole[];
  admin: boolean;
  owner: boolean;
};
export async function current(): Promise<{ user: Account | null; configured: boolean }> {
  const r = await fetch("/api/conta/eu", { cache: "no-store" });
  if (!r.ok) throw Error("Sessão indisponível");
  return r.json();
}
export type DirectoryMember = { id: string | null; key: string; nick: string; stage: string; skill: string; aliases: string[]; online: boolean; presenceKnown?: boolean; publicCard: boolean };
type Rows = { [K in keyof Database["public"]["Tables"]]: Tables<K> } & {
  carcara_directory: DirectoryMember;
  carcara_cards: { id: string; nick: string; skill: string; stage: string };
  carcara_friends: { sender: string; recipient: string; accepted: boolean };
};
type Result<T> = { data: T; error?: string; count?: number };
export async function post<T>(q: unknown): Promise<Result<T>> {
  const r = await fetch("/api/dados", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(q),
  });
  if (!r.ok) throw Error("Operação indisponível");
  return r.json();
}
class Query<T> implements PromiseLike<Result<T[]>> {
  q: {
    t: string;
    eq: Record<string, unknown>;
    filters: unknown[];
    order: unknown[];
    value?: unknown;
    action?: string;
    limit?: number;
    one?: boolean;
  };
  constructor(t: string) {
    this.q = { t, eq: {}, order: [], filters: [] };
  }
  select(..._args: unknown[]) {
    return this;
  }
  eq(k: string, v: unknown) {
    this.q.eq[k] = v;
    return this;
  }
  match(v: Record<string, unknown>) {
    Object.assign(this.q.eq, v);
    return this;
  }
  order(k: string, o?: { ascending: boolean }) {
    this.q.order.push([k, o?.ascending !== false]);
    return this;
  }
  limit(n: number) {
    this.q.limit = n;
    return this;
  }
  gte(k: string, v: string) {
    this.q.filters.push(["gte", k, v]);
    return this;
  }
  in(k: string, v: unknown[]) {
    this.q.filters.push(["in", k, v]);
    return this;
  }
  ilike(k: string, v: string) {
    this.q.filters.push(["ilike", k, v]);
    return this;
  }
  update(value: unknown) {
    Object.assign(this.q, { value, action: "update" });
    return this;
  }
  insert(value: unknown) {
    Object.assign(this.q, { value, action: "insert" });
    return this;
  }
  upsert(value: unknown) {
    Object.assign(this.q, { value, action: "upsert" });
    return this;
  }
  delete() {
    this.q.action = "delete";
    return this;
  }
  single() {
    return post<T>({ ...this.q, one: true });
  }
  maybeSingle() {
    return this.single();
  }
  then<A = Result<T[]>, B = never>(
    ok?: ((r: Result<T[]>) => A | PromiseLike<A>) | null,
    err?: ((e: unknown) => B | PromiseLike<B>) | null,
  ) {
    return post<T[]>(this.q).then(ok, err);
  }
}
export const store = {
  from: <K extends keyof Rows>(t: K) => new Query<Rows[K]>(t),
  rpc: (rpc: string, value: unknown) => post<boolean>({ rpc, value }),
  storage: {
    from: (_bucket: string) => ({
      async createSignedUrl(name: string, _ttl: number) {
        return { data: { signedUrl: "/api/dados/imagem?nome=" + encodeURIComponent(name) } };
      },
      async upload(name: string, file: File, _opts: unknown) {
        const r = await fetch("/api/dados/imagem?nome=" + encodeURIComponent(name), {
          method: "POST",
          body: file,
        });
        return { error: !r.ok };
      },
    }),
  },
};

