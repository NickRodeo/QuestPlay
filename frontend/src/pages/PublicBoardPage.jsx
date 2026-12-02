import { Link } from "react-router-dom";
import { Gamepad2, LogIn, UserPlus } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import UnitsTab from "../components/member/UnitsTab";

export default function PublicBoardPage() {
  const { user } = useAuth();

  return (
    <div className="min-h-screen bg-[#09090B] text-zinc-100">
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
                LIVE UNIT BOARD
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            {user ? (
              <Link
                to="/dashboard"
                className="h-9 px-4 rounded-lg bg-amber-500 hover:bg-amber-400 text-zinc-950 font-semibold text-xs flex items-center gap-1.5"
              >
                Buka Dashboard ({user.role})
              </Link>
            ) : (
              <>
                <Link
                  to="/login"
                  className="h-9 px-3.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-xs font-medium text-zinc-200 flex items-center gap-1.5"
                >
                  <LogIn className="w-3.5 h-3.5" />
                  Masuk
                </Link>
                <Link
                  to="/register"
                  className="h-9 px-3.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-zinc-950 font-semibold text-xs flex items-center gap-1.5"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  Daftar Member
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
        <div className="space-y-1">
          <h1 className="text-xl font-bold text-white">
            Papan Status & Live Billing Perangkat
          </h1>
          <p className="text-xs text-zinc-400">
            Pantau ketersediaan meja, estimasi durasi sesi berjalan, serta
            ulasan unit secara real-time tanpa perlu login.
          </p>
        </div>

        <UnitsTab isPublicView />
      </main>
    </div>
  );
}
