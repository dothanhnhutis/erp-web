import { createFileRoute } from "@tanstack/react-router";
import * as z from "zod";
import { LoginForm } from "#/features/auth/components/login-form";
import { requireGuest } from "#/features/auth/guards";

const loginSearchSchema = z.object({
  redirect: z.string().optional().catch(undefined),
});

export const Route = createFileRoute("/")({
  validateSearch: loginSearchSchema,
  beforeLoad: async ({ context }) => {
    await requireGuest(context.queryClient);
  },
  component: Home,
});

function Home() {
  const { redirect } = Route.useSearch();

  return (
    <div className="flex min-h-svh flex-col items-center justify-center gap-6 bg-background p-6 md:p-10">
      <div className="w-full max-w-sm">
        <LoginForm redirect={redirect} />
      </div>
    </div>
  );
}
