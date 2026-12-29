import Sidebar from "@/components/Sidebar";
import Navbar from "@/components/Navbar";
import AppRoutes from "@/routes/AppRoutes";

export default function App() {
  return (
    <div className="flex h-screen overflow-hidden bg-[#F5F8F4]">
      <Sidebar />

      <main className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <Navbar />

        <div className="flex-1 overflow-y-auto p-5 md:p-8">
          <AppRoutes />
        </div>
      </main>
    </div>
  );
}