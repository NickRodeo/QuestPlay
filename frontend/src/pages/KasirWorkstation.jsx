import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import {
  Gamepad2,
  LogOut,
  Monitor,
  CalendarCheck,
  Coffee,
  TicketCheck,
  LayoutDashboard,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import api from "../api/axios";
import ShiftHeaderBar from "../components/kasir/ShiftHeaderBar";
import BillingBoardTab from "../components/kasir/BillingBoardTab";
import ReservationsTab from "../components/kasir/ReservationsTab";
import FnbQueueTab from "../components/kasir/FnbQueueTab";
import QuestVerifyTab from "../components/kasir/QuestVerifyTab";

const KASIR_TABS = [
  { id: "billing", label: "Live Billing & Unit", icon: Monitor },
  { id: "reservations", label: "Reservasi", icon: CalendarCheck },
  { id: "fnb", label: "Antrean F&B", icon: Coffee },
  { id: "quest", label: "Klaim Kode Quest", icon: TicketCheck },
];

export default function KasirWorkstation() {
  const { user, logout } = useAuth();
  const isAdmin = user?.role === "ADMIN";
  const [activeTab, setActiveTab] = useState("billing");
  const [currentShift, setCurrentShift] = useState(null);
  const [loadingShift, setLoadingShift] = useState(true);

  useEffect(() => {
    const fetchShift = async () => {
      try {
        const res = await api.get("/shifts/current");
        setCurrentShift(res.data.data || null);
      } catch (err) {
        console.error("Gagal memuat shift aktif:", err);
      } finally {
        setLoadingShift(false);
      }
    };
    fetchShift();
  }, []);

  const hasActiveShift = Boolean(currentShift);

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
                POS KASIR WORKSTATION
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {isAdmin && (
              <Link
                to="/admin"
                className="h-9 px-3 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/30 text-xs font-semibold text-amber-300 flex items-center gap-1.5"
              >
                <LayoutDashboard className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Panel Admin</span>
              </Link>
            )}

            <div className="text-right">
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
          {KASIR_TABS.map((tab) => {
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

      {!loadingShift && (
        <ShiftHeaderBar
          currentShift={currentShift}
          onShiftChange={setCurrentShift}
        />
      )}

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-8">
        {activeTab === "billing" && (
          <BillingBoardTab hasActiveShift={hasActiveShift} />
        )}
        {activeTab === "reservations" && <ReservationsTab />}
        {activeTab === "fnb" && <FnbQueueTab hasActiveShift={hasActiveShift} />}
        {activeTab === "quest" && <QuestVerifyTab />}
      </main>
    </div>
  );
}
