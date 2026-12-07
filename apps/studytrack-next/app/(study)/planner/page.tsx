import { Planner } from "@/components/workspace/planner";
import "@/styles/workspace-planner.css";

export const metadata = { title: "Study planner — StudyTrack Manager" };

export default async function PlannerPage({ searchParams }: { searchParams: Promise<{ task?: string | string[] }> }) {
  const { task } = await searchParams;
  const id = typeof task === "string" ? task : undefined;
  return <Planner key={id} openTask={id} />;
}
