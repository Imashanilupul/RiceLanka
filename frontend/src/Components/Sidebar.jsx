import { NavLink } from "react-router-dom";
import {
  LayoutDashboard,
  MapPinned,
  Sprout,
  Droplets,
  ChartNoAxesCombined,
  Network,
  Search,
  Wheat,
  Leaf,
} from "lucide-react";

const navigation = [
  {
    title: "OVERVIEW",
    items: [
      { name: "Dashboard", path: "/", icon: LayoutDashboard },
      { name: "Analytics", path: "/analytics", icon: ChartNoAxesCombined },
    ],
  },
  {
    title: "AGRICULTURE",
    items: [
      { name: "Districts", path: "/districts", icon: MapPinned },
      { name: "Rice Varieties", path: "/varieties", icon: Sprout },
      { name: "Irrigation", path: "/irrigation", icon: Droplets },
    ],
  },
  {
    title: "KNOWLEDGE SYSTEM",
    items: [
      { name: "Knowledge Graph", path: "/knowledge-graph", icon: Network },
      { name: "Semantic Search", path: "/semantic-search", icon: Search },
    ],
  },
];

export default function Sidebar() {
  return (
    <aside className="flex h-screen w-64 shrink-0 flex-col bg-[#173D2B] text-white">
      {/* Logo */}
      <div className="flex h-20 items-center gap-3 border-b border-white/10 px-6">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#A5C94D] text-[#173D2B]">
          <Wheat size={23} />
        </div>

        <div>
          <h1 className="text-xl font-bold tracking-tight">RiceLanka</h1>
          <p className="text-xs text-green-200">Agricultural Intelligence</p>
        </div>
      </div>

      {/* Navigation */}
      <nav className="flex-1 space-y-8 overflow-y-auto px-4 py-7">
        {navigation.map((group) => (
          <div key={group.title}>
            <p className="mb-3 px-3 text-[10px] font-semibold tracking-[0.18em] text-green-300/60">
              {group.title}
            </p>

            <div className="space-y-1">
              {group.items.map((item) => {
                const Icon = item.icon;

                return (
                  <NavLink
                    key={item.name}
                    to={item.path}
                    end={item.path === "/"}
                    className={({ isActive }) =>
                      `flex items-center gap-3 rounded-xl px-3 py-3 text-sm transition-all ${
                        isActive
                          ? "bg-[#A5C94D] font-semibold text-[#173D2B] shadow-lg shadow-black/10"
                          : "text-green-100/75 hover:bg-white/10 hover:text-white"
                      }`
                    }
                  >
                    <Icon size={18} />
                    {item.name}
                  </NavLink>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      {/* Footer */}
      <div className="border-t border-white/10 p-5">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-full bg-white/10">
            <Leaf size={18} className="text-[#A5C94D]" />
          </div>

          <div>
            <p className="text-sm font-medium">RiceLanka KG</p>
            <p className="text-xs text-green-200/60">Semantic Agriculture</p>
          </div>
        </div>
      </div>
    </aside>
  );
}