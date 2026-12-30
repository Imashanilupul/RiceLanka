import { Routes, Route } from "react-router-dom";
import Dashboard from "@/pages/Dashboard";
import Analytics from "@/pages/Analytics";
import Districts from "@/pages/Districts";
import Varieties from "@/pages/Varieties";
import Irrigation from "@/pages/Irrigation";
import SemanticSearch from "@/pages/SemanticSearch";

function Placeholder({ title }) {
  return (
    <div className="rounded-2xl border bg-white p-10">
      <h1 className="text-2xl font-bold text-slate-800">{title}</h1>
      <p className="mt-2 text-sm text-muted-foreground">
        This section is coming soon.
      </p>
    </div>
  );
}

export default function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<Dashboard />} />
      <Route path="/analytics" element={<Analytics />} />
      <Route path="/districts" element={<Districts />} />
      <Route path="/varieties" element={<Varieties />} />
      <Route path="/irrigation" element={<Irrigation />} />
      <Route
        path="/knowledge-graph"
        element={<Placeholder title="Knowledge Graph" />}
      />
      <Route path="/semantic-search" element={<SemanticSearch />} />
    </Routes>
  );
}