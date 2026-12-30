import { Link } from "@tanstack/react-router";
import { Logo } from "@/components/Logo";

const link = "text-sm text-muted-foreground hover:text-foreground";

export function SiteFooter() {
  return (
    <footer className="mt-24 border-t border-border bg-card/60">
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-10 sm:grid-cols-3">
        <div>
          <Logo />
          <p className="mt-3 max-w-xs text-sm text-muted-foreground">
            Portal da comunidade brasileira de Project Zomboid. Projeto de fãs, sem vínculo com a The Indie Stone.
          </p>
        </div>
        <nav className="flex flex-col gap-2" aria-label="Portal">
          <p className="field-label">Portal</p>
          <Link to="/jogar" className={link}>Como entrar</Link>
          <Link to="/servidor" className={link}>Central de Operações</Link>
          <Link to="/jogadores" className={link}>Jogadores e amigos</Link>
          <Link to="/noticias" className={link}>Notícias</Link>
          <Link to="/noticias" hash="eventos" className={link}>Eventos</Link>
          <Link to="/regras" className={link}>Regras</Link>
        </nav>
        <nav className="flex flex-col gap-2" aria-label="Documentos">
          <p className="field-label">Documentos</p>
          <Link to="/privacidade" className={link}>Política de privacidade</Link>
          <Link to="/termos" className={link}>Termos de uso</Link>

        </nav>
      </div>
    </footer>
  );
}

