import { WorkspaceClient } from "@/components/WorkspaceClient";

export default function DocumentPage({
  params
}: {
  params: { id: string };
}) {
  return <WorkspaceClient documentId={params.id} />;
}

