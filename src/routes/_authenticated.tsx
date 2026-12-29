import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";
import { current } from "@/lib/local";
export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async () => {
    const { user } = await current();
    if (!user) throw redirect({ to: "/auth" });
    return { userId: user.id };
  },
  component: () => <Outlet />,
});
