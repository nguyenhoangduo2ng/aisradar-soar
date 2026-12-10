import { notFound } from "next/navigation";

import { ApiShapeInspector } from "@/components/dev/api-shape-inspector";

export default function ApiShapePage() {
  if (process.env.NODE_ENV === "production") {
    notFound();
  }

  return <ApiShapeInspector />;
}
