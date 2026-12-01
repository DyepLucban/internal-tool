import { DashboardPage } from "./pages/DashboardPage";
import { ProjectDetailPage } from "./pages/ProjectDetailPage";
import { useHashRoute } from "./hooks/useHashRoute";

export function App() {
  const { path } = useHashRoute();
  const rawId = path.startsWith("/projects/") ? path.slice("/projects/".length) : "";
  // Projects are keyed by an integer primary key; the route carries that id.
  const parsed = rawId ? Number(decodeURIComponent(rawId.replace(/\/$/, ""))) : NaN;
  const projectId = Number.isInteger(parsed) && parsed > 0 ? parsed : null;

  return (
    <div className="app-shell">
      {projectId ? <ProjectDetailPage projectId={projectId} /> : <DashboardPage />}
    </div>
  );
}
