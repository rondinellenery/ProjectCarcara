import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { store } from "@/lib/local";
import { GRANTABLE_ROLES, ROLE_LABEL, type AppRole } from "@/lib/roles";
import { ListState } from "./shared";

export function UsersTab({ isOwner }: { isOwner: boolean }) {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const term = search.trim().replace(/[%_,()]/g, "");

  const users = useQuery({
    queryKey: ["admin", "users", term],
    queryFn: async () => {
      let q = store.from("profiles").select("id, nickname, character_name, created_at").order("created_at", { ascending: false }).limit(50);
      if (term) q = q.ilike("nickname", `%${term}%`);
      const { data: profiles, error: err } = await q;
      if (err) throw err;
      const ids = profiles.map((p) => p.id);
      const { data: roles, error: rolesErr } = ids.length
        ? await store.from("user_roles").select("user_id, role").in("user_id", ids)
        : { data: [], error: null };
      if (rolesErr) throw rolesErr;
      return profiles.map((p) => ({ ...p, roles: (roles ?? []).filter((r) => r.user_id === p.id).map((r) => r.role) }));
    },
  });

  const change = useMutation({
    mutationFn: async ({ userId, role, grant }: { userId: string; role: AppRole; grant: boolean }) => {
      const { error: err } = grant
        ? await store.from("user_roles").insert({ user_id: userId, role })
        : await store.from("user_roles").delete().eq("user_id", userId).eq("role", role);
      if (err) throw err;
    },
    onSuccess: async () => {
      toast.success("Nível de acesso atualizado.");
      await Promise.all([queryClient.invalidateQueries({ queryKey: ["admin"] }), queryClient.invalidateQueries({ queryKey: ["roles"] })]);
    },
    onError: () => toast.error("Não foi possível alterar o nível de acesso."),
  });

  return (
    <div className="space-y-4">
      <div className="max-w-sm space-y-1">
        <Label htmlFor="user-search">Buscar por apelido</Label>
        <Input id="user-search" value={search} onChange={(e) => setSearch(e.target.value)} />
      </div>
      {!isOwner && <p className="text-sm text-muted-foreground">Somente o Proprietário pode conceder ou remover níveis de acesso.</p>}
      <ListState loading={users.isLoading} error={users.isError} empty={users.data?.length === 0 && "Nenhum sobrevivente encontrado."} retry={() => void users.refetch()}>
        <ul className="panel divide-y divide-border">
          {users.data?.map((u) => (
            <li key={u.id} className="grid gap-3 p-4 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center">
              <div className="min-w-0">
                <p className="truncate font-display text-lg uppercase">{u.nickname}</p>
                <p className="field-label">
                  {u.roles.filter((r) => r !== "player" || u.roles.length === 1).map((r) => ROLE_LABEL[r]).join(" · ") || "Jogador"} · desde{" "}
                  {new Date(u.created_at).toLocaleDateString("pt-BR")}
                </p>
              </div>
              {isOwner && !u.roles.includes("owner") && (
                <div className="flex flex-wrap gap-2">
                  {GRANTABLE_ROLES.map((role) => {
                    const has = u.roles.includes(role);
                    return (
                      <Button key={role} size="sm" variant={has ? "secondary" : "outline"} aria-pressed={has} disabled={change.isPending} onClick={() => change.mutate({ userId: u.id, role, grant: !has })}>
                        {has ? `Remover ${ROLE_LABEL[role]}` : `Tornar ${ROLE_LABEL[role]}`}
                      </Button>
                    );
                  })}
                </div>
              )}
            </li>
          ))}
        </ul>
      </ListState>
      <p className="text-sm text-muted-foreground">Mostrando os 50 cadastros mais recentes. Use a busca para encontrar outros.</p>
    </div>
  );
}
