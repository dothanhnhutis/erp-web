import { createFileRoute } from "@tanstack/react-router";
import { requireGuest } from "#/components/feature/auth/guards";
import { LoginForm } from "#/components/login-form";

export const Route = createFileRoute("/")({
  beforeLoad: async ({ context }) => {
    await requireGuest(context.queryClient);
  },
  component: Home,
});

function Home() {
  return (
    <div className="flex min-h-svh flex-col items-center justify-center gap-6 bg-background p-6 md:p-10">
      <div className="w-full max-w-sm">
        <LoginForm />
      </div>
    </div>
  );
}
