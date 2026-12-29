import { useQuery } from "@tanstack/react-query";

import { useAuth } from "@/hooks/use-auth";
type Point = { name: string; x?: number; y?: number; z?: number };
export function PrivateMap() {
  const { user, isAdmin } = useAuth();
  const query = useQuery({
    queryKey: ["private-map", user?.id],
    enabled: !!user && isAdmin && import.meta.env.DEV,
    retry: false,
    gcTime: 0,
    refetchInterval: 30000,
    queryFn: async () => {

      const res = await fetch("/api/carcara-map", {
        
        cache: "no-store",
      });
      if (!res.ok) throw Error();
      return (await res.json()) as Point[];
    },
  });
  if (!isAdmin) return null;
  const points = query.isError ? undefined : query.data;
  return (
    <section className="panel mt-8 space-y-4 p-5">
      <h2 className="text-2xl">Mapa privado · última posição salva</h2>
      <p className="text-sm text-muted-foreground">
        Grade de coordenadas do mundo. O jogador pode ter se deslocado desde o último salvamento.
      </p>
      {!points ? (
        <p>Aguardando console local, autorização e dados do mundo.</p>
      ) : !points.length ? (
        <p>Sem jogadores conectados.</p>
      ) : (
        <>
          <svg
            viewBox="0 0 800 680"
            className="w-full max-w-2xl bg-background"
            aria-label="Grade XY do mundo"
          >
            <defs>
              <pattern id="grid" width="40" height="40" patternUnits="userSpaceOnUse">
                <path d="M40 0 H0 V40" stroke="#475649" fill="none" />
              </pattern>
            </defs>
            <rect width="800" height="680" fill="url(#grid)" />
            {points.map(
              (p, i) =>
                p.x != null &&
                p.y != null && (
                  <g key={p.name} transform={`translate(${p.x / 25} ${p.y / 25})`}>
                    <circle r="7" fill="#edab54" />
                    <text y="-12" fill="white">
                      {i + 1} · {p.name}
                    </text>
                  </g>
                ),
            )}
          </svg>
          {points.map((p, i) => (
            <p key={p.name}>
              {i + 1}. {p.name} ·{" "}
              {p.x == null ? "Sem posição confirmada" : `X ${p.x} / Y ${p.y} / Z ${p.z}`}
            </p>
          ))}
        </>
      )}
    </section>
  );
}
