import { useAuth } from "../context/AuthContext";
import { LogOut, Gamepad2 } from "lucide-react";

export default function DashboardRedirect() {
  const { user, logout } = useAuth();

  return (
    <div className="min-h-screen bg-[#09090B] text-zinc-100 p-6 sm:p-10">
      <div className="max-w-4xl mx-auto p-6 rounded-xl bg-[#111114] border border-zinc-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="h-10 w-10 rounded-lg bg-amber-500/15 border border-amber-500/30 text-amber-400 flex items-center justify-center">
            <Gamepad2 className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-base font-bold text-white">{user?.name}</h1>
              <span className="px-2 py-0.5 rounded text-[11px] font-mono font-semibold bg-zinc-800 text-amber-400">
                {user?.role}
              </span>
              {user?.memberCode && (
                <span className="px-2 py-0.5 rounded text-[11px] font-mono bg-zinc-900 border border-zinc-800 text-zinc-300">
                  {user.memberCode}
                </span>
              )}
            </div>
            <p className="text-xs text-zinc-400 mt-0.5">
              {user?.email} — Autentikasi UI berhasil terhubung ke backend.
            </p>
          </div>
        </div>

        <button
          onClick={logout}
          className="px-4 py-2 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-xs font-medium text-zinc-300 flex items-center gap-2 self-start sm:self-auto cursor-pointer"
        >
          <LogOut className="w-3.5 h-3.5" />
          Keluar
        </button>
      </div>
    </div>
  );
}
