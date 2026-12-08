import { Planner } from "@/components/workspace/planner";
import "@/styles/workspace-planner.css";
import "@/styles/workspace-recovery.css";

export const metadata = { title: "Study planner — StudyTrack Manager" };

export default async function PlannerPage({ searchParams }: { searchParams: Promise<{ task?: string | string[]; routine?: string; recovery?: string }> }) {
  const { task, routine, recovery } = await searchParams;
  const id = typeof task === "string" ? task : undefined;
  const reopenRecovery = recovery === "review";
  return <Planner key={JSON.stringify([id, routine === "edit", reopenRecovery])} openTask={id}
    editRoutine={routine === "edit"} reopenRecovery={reopenRecovery} />;
}
