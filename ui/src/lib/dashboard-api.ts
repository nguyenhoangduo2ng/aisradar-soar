export const dashboardEndpoints = {
  executions: "/api/v1/stats/workflow_executions",
  successfulExecutions: "/api/v1/stats/workflow_executions_success",
  workflows: "/api/v1/workflows",
  apps: "/api/v1/apps",
} as const;
