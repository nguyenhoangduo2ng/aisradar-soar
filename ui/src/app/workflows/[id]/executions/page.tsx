import { AppShell } from "@/components/app-shell";
import { AuthGate } from "@/components/auth-gate";
import { ExecutionsPage } from "@/components/executions-page";

export default async function WorkflowExecutionsRoute({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return (
    <AuthGate>
      <AppShell>
        <ExecutionsPage workflowId={id} />
      </AppShell>
    </AuthGate>
  );
}
