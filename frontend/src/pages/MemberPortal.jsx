import { useState } from "react";
import {
  Gamepad2,
  LogOut,
  Copy,
  Check,
  Monitor,
  Trophy,
  Coffee,
  History,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import ActiveSessionBanner from "../components/member/ActiveSessionBanner";
import UnitsTab from "../components/member/UnitsTab";
import QuestsTab from "../components/member/QuestsTab";
import FnbTab from "../components/member/FnbTab";
import HistoryTab from "../components/member/HistoryTab";

const TABS = [
  { id: "units", label: "Unit & Reservasi", icon: Monitor },
  { id: "quests", label: "Quest & Hadiah", icon: Trophy },
  { id: "fnb", label: "Pesan F&B", icon: Coffee },
  { id: "history", label: "Riwayat & Ulasan", icon: History },
];

export default function MemberPortal() {
  const { user, logout } = useAuth();
  const [activeTab, setActiveTab] = useState("units");
  const [copiedId, setCopiedId] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);

  const memberCode = user?.memberCode || `M${user?.id}`;

  const handleCopyMemberCode = () => {
    navigator.clipboard.writeText(memberCode);
    setCopiedId(true);
    setTimeout(() => setCopiedId(false), 2000);
  };

  return (
    <div className="min-h-screen bg-[#09090B] text-zinc-100">
      {/* Top Navbar */}
      <header className="border-b border-zinc-800/80 bg-[#0C0C0F]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="h-9 w-9 rounded-lg bg-amber-500 text-zinc-950 flex items-center justify-center">
              <Gamepad2 className="w-5 h-5 stroke-[2.25]" />
            </div>
            <div>
              <span className="text-base font-bold tracking-tight text-white block leading-none">
                QuestPlay
              </span>
              <span className="text-[11px] font-mono text-zinc-500">
                MEMBER PORTAL
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={handleCopyMemberCode}
              title="Salin Kode Member untuk Kasir"
              className="px-3 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 flex items-center gap-2 transition-colors cursor-pointer"
            >
              <span className="text-[11px] text-zinc-500 hidden sm:inline">
                ID Member:
              </span>
              <span className="text-xs font-mono font-bold text-amber-400">
                {memberCode}
              </span>
              {copiedId ? (
                <Check className="w-3.5 h-3.5 text-emerald-400" />
              ) : (
                <Copy className="w-3.5 h-3.5 text-zinc-500" />
              )}
            </button>

            <div className="hidden md:block text-right">
              <span className="text-xs font-semibold text-zinc-200 block leading-tight">
                {user?.name}
              </span>
              <span className="text-[11px] text-zinc-500">{user?.email}</span>
            </div>

            <button
              type="button"
              onClick={logout}
              title="Keluar"
              className="h-9 px-3 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-xs font-medium text-zinc-300 flex items-center gap-1.5 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Keluar</span>
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="max-w-6xl mx-auto px-4 sm:px-6 flex items-center gap-1 overflow-x-auto">
          {TABS.map((tab) => {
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

      {/* Main Content */}
      <main className="max-w-6xl mx-auto px-4 sm:px-6 py-6 sm:py-8">
        <ActiveSessionBanner
          onSessionStopped={() => setRefreshKey((k) => k + 1)}
        />

        {activeTab === "units" && <UnitsTab key={`units-${refreshKey}`} />}
        {activeTab === "quests" && <QuestsTab key={`quests-${refreshKey}`} />}
        {activeTab === "fnb" && <FnbTab />}
        {activeTab === "history" && (
          <HistoryTab key={`history-${refreshKey}`} />
        )}
      </main>
    </div>
  );
}
