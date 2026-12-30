import { Accounts } from "@/components/admin/Accounts";
import {ServerPanel} from "@/components/ServerPanel";
import {useQuery} from "@tanstack/react-query";
import {portalQuery} from "@/lib/portal.queries";
import { createFileRoute, redirect } from "@tanstack/react-router";
import { ContentTab } from "@/components/admin/ContentTab";
import { MaintenanceTab } from "@/components/admin/MaintenanceTab";
import { NewsTab } from "@/components/admin/NewsTab";
import { AuditTab, DashboardTab } from "@/components/admin/OverviewTabs";
import { SettingsTab } from "@/components/admin/SettingsTab";
import { UsersTab } from "@/components/admin/UsersTab";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { store } from "@/lib/local";

export const Route = createFileRoute("/_authenticated/admin")({
  // Page gate only: every table behind this panel enforces the same check in the database.
  beforeLoad: async ({ context }) => {
    const [admin, owner] = await Promise.all([
      store.rpc("is_admin", { _user_id: context.userId }),
      store.rpc("has_role", { _user_id: context.userId, _role: "owner" }),
    ]);
    if (admin.error || !admin.data) throw redirect({ to: "/conta" });
    return { isOwner: owner.data === true };
  },
  head: () => ({
    meta: [
      { title: "Painel administrativo — Carcará do Sertão" },
      { name: "description", content: "Área restrita da administração do Carcará do Sertão." },
      { name: "robots", content: "noindex" },
      { property: "og:title", content: "Painel administrativo — Carcará do Sertão" },
      { property: "og:description", content: "Área restrita da administração do Carcará do Sertão." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Admin,
});

const TABS = [
  ["painel", "Painel"],
  ["config", "Configurações"],
  ["regras", "Regras"],
  ["tutoriais", "Tutoriais"],
  ["noticias", "Notícias"], ["eventos", "Eventos"],
  ["manutencoes", "Manutenções"],
  ["usuarios", "Usuários"],
  ["auditoria", "Auditoria"],
] as const;

function Admin() {
  const portal=useQuery(portalQuery);
  const { userId, isOwner } = Route.useRouteContext();
  return (
    <div className="mx-auto max-w-6xl px-4 py-12">
      <p className="field-label text-destructive">Acesso restrito · {isOwner ? "Proprietário" : "Administrador"}</p>
      <h1 className="mt-2 text-4xl font-bold">Painel administrativo</h1>
      <Tabs defaultValue="painel" className="mt-8">
        <TabsList className="h-auto flex-wrap justify-start">
          {TABS.map(([value, label]) => (
            <TabsTrigger key={value} value={value} className="font-mono text-xs uppercase tracking-widest">
              {label}
            </TabsTrigger>
          ))}
        </TabsList>
        <TabsContent value="painel" className="mt-6"><DashboardTab />{portal.data&&<div className="mt-6"><ServerPanel portal={portal.data}/></div>}</TabsContent>
        <TabsContent value="config" className="mt-6"><SettingsTab /></TabsContent>
        <TabsContent value="regras" className="mt-6"><ContentTab kind="regra" /></TabsContent>
        <TabsContent value="tutoriais" className="mt-6"><ContentTab kind="tutorial" /></TabsContent>
        <TabsContent value="noticias" className="mt-6"><NewsTab userId={userId} /></TabsContent>
        <TabsContent value="eventos" className="mt-6"><NewsTab userId={userId} events /></TabsContent>
        <TabsContent value="manutencoes" className="mt-6"><MaintenanceTab /></TabsContent>
        <TabsContent value="usuarios" className="mt-6">{isOwner ? <Accounts /> : <UsersTab isOwner={false} />}</TabsContent>
        <TabsContent value="auditoria" className="mt-6"><AuditTab /></TabsContent>
      </Tabs>
    </div>
  );
}

