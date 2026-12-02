import { useState } from "react";
import { Link } from "react-router-dom";
import { Gamepad2, LogOut, BarChart3, Settings2, Monitor } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import FinanceAuditTab from "../components/admin/FinanceAuditTab";
import AdminCatalogTab from "../components/admin/AdminCatalogTab";

const ADMIN_TABS = [
  { id: "finance", label: "Keuangan & Audit Shift", icon: BarChart3 },
  { id: "catalog", label: "Kelola Unit & Menu F&B", icon: Settings2 },
];

export default function AdminDashboard() {
  const { user, logout } = useAuth();
  const [activeTab, setActiveTab] = useState("finance");

  return (
    <div className="min-h-screen bg-[#09090B] text-zinc-100">
      <header className="border-b border-zinc-800/80 bg-[#0C0C0F]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="h-9 w-9 rounded-lg bg-amber-500 text-zinc-950 flex items-center justify-center">
              <Gamepad2 className="w-5 h-5 stroke-[2.25]" />
            </div>
            <div>
              <span className="text-base font-bold tracking-tight text-white block leading-none">
                QuestPlay
              </span>
              <span className="text-[11px] font-mono text-zinc-500">
                ADMIN CONTROL PANEL
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <Link
              to="/kasir"
              className="h-9 px-3 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-xs font-semibold text-amber-400 flex items-center gap-1.5"
            >
              <Monitor className="w-3.5 h-3.5" />
              <span>Buka POS Kasir</span>
            </Link>

            <div className="text-right hidden sm:block">
              <span className="text-xs font-semibold text-zinc-200 block leading-tight">
                {user?.name}
              </span>
              <span className="text-[11px] font-mono text-amber-400">
                {user?.role}
              </span>
            </div>

            <button
              type="button"
              onClick={logout}
              className="h-9 px-3 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-xs font-medium text-zinc-300 flex items-center gap-1.5 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Keluar</span>
            </button>
          </div>
        </div>

        <div className="max-w-7xl mx-auto px-4 sm:px-6 flex items-center gap-1 overflow-x-auto">
          {ADMIN_TABS.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`px-4 py-3 text-xs font-semibold border-b-2 flex items-center gap-2 whitespace-nowrap transition-colors cursor-pointer ${
                  active
                    ? "border-amber-500 text-amber-400"
                    : "border-transparent text-zinc-400 hover:text-zinc-200"
                }`}
              >
                <Icon className="w-4 h-4" />
                {tab.label}
              </button>
            );
          })}
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-8">
        {activeTab === "finance" && <FinanceAuditTab />}
        {activeTab === "catalog" && <AdminCatalogTab />}
      </main>
    </div>
  );
}
