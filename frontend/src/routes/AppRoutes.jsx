import { Routes, Route } from "react-router-dom";
import Dashboard from "@/pages/Dashboard";
import Analytics from "@/pages/Analytics";
import Districts from "@/pages/Districts";
import Varieties from "@/pages/Varieties";
import Irrigation from "@/pages/Irrigation";
import KnowledgeGraph from "@/pages/KnowledgeGraph";
import SemanticSearch from "@/pages/SemanticSearch";

export default function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<Dashboard />} />
      <Route path="/analytics" element={<Analytics />} />
      <Route path="/districts" element={<Districts />} />
      <Route path="/varieties" element={<Varieties />} />
      <Route path="/irrigation" element={<Irrigation />} />
      <Route path="/knowledge-graph" element={<KnowledgeGraph />} />
      <Route path="/semantic-search" element={<SemanticSearch />} />
    </Routes>
  );
}