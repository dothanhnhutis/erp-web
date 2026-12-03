import { createFileRoute } from "@tanstack/react-router";
import { requireGuest } from "#/components/feature/auth/guards";
import { ForgotPasswordForm } from "#/components/forgot-password-form";

export const Route = createFileRoute("/forgot-password")({
  beforeLoad: async ({ context }) => {
    await requireGuest(context.queryClient);
  },
  component: RouteComponent,
});

function RouteComponent() {
  return (
    <div className="flex min-h-svh flex-col items-center justify-center gap-6 bg-background p-6 md:p-10">
      <div className="w-full max-w-sm">
        <ForgotPasswordForm />
      </div>
    </div>
  );
}
