import { Bell, ChevronDown, Search } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function Navbar() {
  return (
    <header className="flex h-20 items-center justify-between border-b bg-white px-8">
      <div>
        <h2 className="text-lg font-semibold text-slate-800">
          Agricultural Dashboard
        </h2>
        <p className="text-xs text-muted-foreground">
          Sri Lankan Paddy Cultivation Intelligence
        </p>
      </div>

      <div className="flex items-center gap-3">
        <Button variant="outline" size="icon" className="rounded-xl">
          <Search size={18} />
        </Button>

        <Button variant="outline" size="icon" className="rounded-xl">
          <Bell size={18} />
        </Button>

        <div className="ml-2 flex items-center gap-2">
          <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#E8F0E6] text-sm font-bold text-[#245C3C]">
            RL
          </div>

          <div className="hidden sm:block">
            <p className="text-sm font-semibold">RiceLanka</p>
            <p className="text-xs text-muted-foreground">Administrator</p>
          </div>

          <ChevronDown size={16} className="text-muted-foreground" />
        </div>
      </div>
    </header>
  );
}