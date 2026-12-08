import { Planner } from "@/components/workspace/planner";
import "@/styles/workspace-planner.css";
import "@/styles/workspace-recovery.css";

export const metadata = { title: "Study planner — StudyTrack Manager" };

export default async function PlannerPage({ searchParams }: { searchParams: Promise<{ task?: string | string[]; routine?: string }> }) {
  const { task, routine } = await searchParams;
  const id = typeof task === "string" ? task : undefined;
  return <Planner key={routine === "edit" ? "edit-routine" : id} openTask={id} editRoutine={routine === "edit"} />;
}
