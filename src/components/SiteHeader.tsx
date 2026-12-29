import { FriendBadge } from "@/components/FriendBadge";
import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { AlertTriangle, ChevronDown, Menu, Wrench } from "lucide-react";
import { Logo } from "@/components/Logo";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { useAuth } from "@/hooks/use-auth";
import { useNow } from "@/hooks/use-now";
import { portalQuery } from "@/lib/portal.queries";
import { maintenanceNotice } from "@/lib/schedule";

const SERVER_LINKS = [
  { to: "/servidor", label: "Central de Operações" },
  { to: "/regras", label: "Regras" },
] as const;
const COMMUNITY_LINKS = [
  { to: "/noticias", label: "Notícias" },
  { to: "/roteiro", label: "Próximas fases" },
] as const;

const navLink =
  "font-mono text-xs uppercase tracking-[0.14em] text-muted-foreground transition-colors hover:text-foreground data-[status=active]:text-ops";

function Banners() {
  const { data } = useQuery(portalQuery);
  const now = useNow(15_000);
  if (!data) return null;
  const running = data.maintenances.find((m) => m.status === "em_andamento");
  const upcoming = now
    ? data.maintenances
        .filter((m) => m.status === "agendada")
        .map((m) => ({ m, step: maintenanceNotice(now, new Date(m.starts_at)) }))
        .find((x) => x.step !== null)
    : undefined;
  return (
    <>
      {data.settings.alert_active && data.settings.alert_message && (
        <div role="alert" className="bg-destructive text-destructive-foreground">
          <p className="mx-auto flex max-w-6xl items-center gap-2 px-4 py-2 text-sm font-medium">
            <AlertTriangle className="size-4 shrink-0" aria-hidden="true" />
            <span className="min-w-0">{data.settings.alert_message}</span>
          </p>
        </div>
      )}
      {running && (
        <div role="status" className="bg-alert text-alert-foreground">
          <p className="mx-auto flex max-w-6xl items-center gap-2 px-4 py-2 text-sm font-medium">
            <Wrench className="size-4 shrink-0" aria-hidden="true" />
            <span className="min-w-0">Manutenção em andamento: {running.title}</span>
          </p>
        </div>
      )}
      {!running && upcoming && (
        <div role="status" className="bg-alert text-alert-foreground">
          <p className="mx-auto flex max-w-6xl items-center gap-2 px-4 py-2 text-sm font-medium">
            <Wrench className="size-4 shrink-0" aria-hidden="true" />
            <span className="min-w-0">
              Manutenção em menos de {upcoming.step} {upcoming.step === 1 ? "minuto" : "minutos"}:{" "}
              {upcoming.m.title}
            </span>
          </p>
        </div>
      )}
    </>
  );
}

function AccountControl({ onNavigate }: { onNavigate?: () => void }) {
  const { user, loading, isAdmin, signOut } = useAuth();
  if (loading) return <span className="h-9 w-24" aria-hidden="true" />;
  if (!user) {
    return (
      <Button asChild size="sm">
        <Link to="/auth" {...(onNavigate ? { onClick: onNavigate } : {})}>
          Entrar
        </Link>
      </Button>
    );
  }
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" size="sm">
          Minha conta <FriendBadge /> <ChevronDown aria-hidden="true" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem asChild>
          <Link to="/meu-jogo" {...(onNavigate ? { onClick: onNavigate } : {})}>
            Área do sobrevivente
          </Link>
        </DropdownMenuItem>
        {isAdmin && (
          <DropdownMenuItem asChild>
            <Link to="/admin" {...(onNavigate ? { onClick: onNavigate } : {})}>
              Painel administrativo
            </Link>
          </DropdownMenuItem>
        )}
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={() => void signOut()}>Sair</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function SiteHeader() {
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);
  return (
    <div className="sticky top-0 z-40">
      <Banners />
      <header className="border-b border-border bg-background/95 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-[1440px] items-center justify-between gap-4 px-5">
          <Link to="/" aria-label="Carcará do Sertão — início">
            <Logo />
          </Link>
          <nav className="hidden items-center gap-5 lg:flex" aria-label="Principal">
            <Link to="/" className={navLink} activeOptions={{ exact: true }}>
              Início
            </Link>
            <Link to="/jogar" className={navLink}>
              Jogar agora
            </Link>
            <Link to="/jogadores" className={navLink}>
              Sobreviventes
            </Link>
            <Link
              to="/"
              hash="mods-ativos"
              className={navLink}
              activeOptions={{ exact: true, includeHash: true }}
            >
              Mods
            </Link>
            <DropdownMenu>
              <DropdownMenuTrigger
                className={`${navLink} inline-flex cursor-pointer items-center gap-1`}
              >
                Servidor <ChevronDown className="size-3" aria-hidden="true" />
              </DropdownMenuTrigger>
              <DropdownMenuContent>
                {SERVER_LINKS.map((l) => (
                  <DropdownMenuItem key={l.to} asChild>
                    <Link to={l.to}>{l.label}</Link>
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
            <DropdownMenu>
              <DropdownMenuTrigger
                className={`${navLink} inline-flex cursor-pointer items-center gap-1`}
              >
                Comunidade <ChevronDown className="size-3" aria-hidden="true" />
              </DropdownMenuTrigger>
              <DropdownMenuContent>
                {COMMUNITY_LINKS.map((l) => (
                  <DropdownMenuItem key={l.to} asChild>
                    <Link to={l.to}>{l.label}</Link>
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          </nav>
          <div className="hidden lg:block">
            <AccountControl />
          </div>
          <Sheet open={open} onOpenChange={setOpen}>
            <SheetTrigger asChild>
              <Button variant="outline" size="icon" className="lg:hidden" aria-label="Abrir menu">
                <Menu aria-hidden="true" />
              </Button>
            </SheetTrigger>
            <SheetContent side="right" className="w-72">
              <SheetTitle className="px-4 pt-4 font-display uppercase tracking-widest">
                Menu
              </SheetTitle>
              <nav className="flex flex-col gap-4 px-4 py-4" aria-label="Principal (celular)">
                {[
                  { to: "/", label: "Início" },
                  { to: "/jogar", label: "Jogar agora" },
                  { to: "/jogadores", label: "Sobreviventes" },
                  ...SERVER_LINKS,
                  ...COMMUNITY_LINKS,
                ].map((l) => (
                  <Link key={l.to} to={l.to} className={navLink} onClick={close}>
                    {l.label}
                  </Link>
                ))}
                <Link to="/" hash="mods-ativos" className={navLink} onClick={close}>
                  Mods ativos
                </Link>
                <div className="pt-2">
                  <AccountControl onNavigate={close} />
                </div>
              </nav>
            </SheetContent>
          </Sheet>
        </div>
      </header>
    </div>
  );
}
