import { AppShell } from "@/components/app-shell";
import { AuthGate } from "@/components/auth-gate";
import { WorkflowOverviewPage } from "@/components/workflow-overview-page";

export default async function WorkflowOverviewRoute({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return (
    <AuthGate>
      <AppShell>
        <WorkflowOverviewPage workflowId={id} />
      </AppShell>
    </AuthGate>
  );
}
