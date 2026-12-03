import { createFileRoute } from "@tanstack/react-router";
import { requireGuest } from "#/components/feature/auth/guards";
import { RecoverAccountForm } from "#/components/recover-account-form";

export const Route = createFileRoute("/recover")({
  beforeLoad: async ({ context }) => {
    await requireGuest(context.queryClient);
  },
  component: RouteComponent,
});

function RouteComponent() {
  return (
    <div className="flex min-h-svh flex-col items-center justify-center gap-6 bg-background p-6 md:p-10">
      <div className="w-full max-w-sm">
        <RecoverAccountForm />
      </div>
    </div>
  );
}
