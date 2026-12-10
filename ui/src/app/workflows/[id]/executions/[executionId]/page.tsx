import { AppShell } from "@/components/app-shell";
import { AuthGate } from "@/components/auth-gate";
import { ExecutionsPage } from "@/components/executions-page";

export default async function WorkflowExecutionRoute({
  params,
}: {
  params: Promise<{ id: string; executionId: string }>;
}) {
  const { id, executionId } = await params;
  return (
    <AuthGate>
      <AppShell>
        <ExecutionsPage workflowId={id} executionId={executionId} />
      </AppShell>
    </AuthGate>
  );
}
