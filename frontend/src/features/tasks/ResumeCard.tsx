import { ArrowUpRight, Clock3, Waves } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import type { Workspace } from "../workspaces/api";
import { resumeTaskKey, tasksApi } from "./api";
import { formatFocusTime } from "./focus-time";
import "./resume-card.css";

export function ResumeCard({ workspaces }: { workspaces: Workspace[] }) {
  const { data } = useQuery({
    queryKey: resumeTaskKey,
    queryFn: ({ signal }) => tasksApi.resume(signal),
    refetchOnMount: "always",
  });
  const task = data?.task;
  if (!task) return null;

  const workspace = workspaces.find(({ id }) => id === task.workspaceId);

  return (
    <section className="resume-card" aria-labelledby="resume-card-heading">
      <div className="resume-card-art" aria-hidden="true">
        <Waves size={20} />
      </div>
      <div className="resume-card-copy">
        <h2 id="resume-card-heading">Pick up where you left off</h2>
        <p className="resume-card-task">{task.title}</p>
        {task.nextStep && <p className="resume-card-note">{task.nextStep}</p>}
        {workspace && <p className="resume-card-workspace">{workspace.name}</p>}
      </div>
      <div className="resume-card-action">
        <span className="resume-card-time">
          <Clock3 size={14} aria-hidden="true" />
          {task.focusRemainingMs ? `${formatFocusTime(task.focusRemainingMs)} left` : "Choose a new duration"}
        </span>
        <Link className="primary resume-card-link" to={`/zen?task=${task.id}&workspace=${task.workspaceId}`}>
          Resume in Zen <ArrowUpRight size={16} aria-hidden="true" />
        </Link>
      </div>
    </section>
  );
}
