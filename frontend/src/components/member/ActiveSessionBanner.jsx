import { useState, useEffect, useCallback } from "react";
import { Radio, PauseCircle } from "lucide-react";
import api from "../../api/axios";

function formatDuration(totalSeconds) {
  const hrs = Math.floor(totalSeconds / 3600);
  const mins = Math.floor((totalSeconds % 3600) / 60);
  const secs = totalSeconds % 60;
  return [hrs, mins, secs].map((v) => String(v).padStart(2, "0")).join(":");
}

function computeBilling(session, nowMs) {
  const endMs =
    session.status === "PAUSED" && session.pausedAt
      ? new Date(session.pausedAt).getTime()
      : nowMs;

  const elapsedSeconds = Math.max(
    0,
    Math.floor((endMs - new Date(session.startedAt).getTime()) / 1000)
  );
  const durasiDetik = Math.max(
    0,
    elapsedSeconds - (session.totalPauseSeconds || 0)
  );
  const biayaRental = Math.round(
    ((session.tarifSnapshot || 0) / 3600) * durasiDetik
  );

  const biayaFnbPending = (session.foodOrders || [])
    .filter((o) => o.paymentStatus === "PENDING")
    .reduce((sum, o) => sum + (o.total || 0), 0);

  return {
    durasiDetik,
    biayaRental,
    biayaFnbPending,
    totalSementara: biayaRental + biayaFnbPending,
  };
}

export default function ActiveSessionBanner({ onSessionStopped }) {
  const [activeSession, setActiveSession] = useState(null);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const fetchActiveSession = useCallback(async () => {
    try {
      const res = await api.get("/reviews/my-sessions");
      const sessions = res.data.data || [];
      const current =
        sessions.find((s) => ["RUNNING", "PAUSED"].includes(s.status)) || null;

      setActiveSession((prev) => {
        // Jika sebelumnya sedang main dan sekarang sudah COMPLETED (dihentikan kasir)
        if (prev && !current && onSessionStopped) {
          onSessionStopped();
        }
        return current;
      });
    } catch (err) {
      console.error("Gagal memuat sesi aktif member:", err);
    }
  }, [onSessionStopped]);

  // Ambil data awal & dengarkan stream SSE dari backend
  useEffect(() => {
    fetchActiveSession();

    const baseUrl = import.meta.env.VITE_API_URL || "http://localhost:5000/api";
    const eventSource = new EventSource(`${baseUrl}/sessions/stream`);

    eventSource.onmessage = () => {
      fetchActiveSession();
    };

    return () => {
      eventSource.close();
    };
  }, [fetchActiveSession]);

  // Ticker per detik selama ada sesi RUNNING
  useEffect(() => {
    if (!activeSession || activeSession.status !== "RUNNING") return;
    const timer = setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => clearInterval(timer);
  }, [activeSession]);

  if (!activeSession) return null;

  const isPaused = activeSession.status === "PAUSED";
  const calc = computeBilling(activeSession, nowMs);

  return (
    <div
      className={`mb-6 p-4 sm:p-5 rounded-xl bg-[#111114] border flex flex-col md:flex-row md:items-center justify-between gap-4 ${
        isPaused ? "border-zinc-700" : "border-amber-500/40"
      }`}
    >
      <div className="space-y-1.5">
        <div className="flex flex-wrap items-center gap-2">
          {isPaused ? (
            <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded bg-zinc-800 text-zinc-300 text-[11px] font-mono font-semibold">
              <PauseCircle className="w-3.5 h-3.5 text-zinc-400" />
              SESI DIJEDA
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded bg-emerald-500/10 border border-emerald-500/25 text-emerald-400 text-[11px] font-mono font-semibold">
              <Radio className="w-3.5 h-3.5 animate-pulse" />
              SEDANG BERMAIN
            </span>
          )}

          <span className="text-sm font-bold text-white">
            Unit {activeSession.unit?.kode} (
            {activeSession.unit?.category?.nama})
          </span>
        </div>

        <p className="text-xs text-zinc-400">
          Mulai pukul{" "}
          <span className="font-mono text-zinc-200">
            {new Date(activeSession.startedAt).toLocaleTimeString("id-ID", {
              hour: "2-digit",
              minute: "2-digit",
            })}
          </span>{" "}
          • Tarif{" "}
          <span className="font-mono text-zinc-200">
            Rp{" "}
            {Number(activeSession.tarifSnapshot || 0).toLocaleString("id-ID")}
            /jam
          </span>
          {calc.biayaFnbPending > 0 && (
            <>
              {" "}
              • Termasuk F&B{" "}
              <span className="font-mono text-amber-400">
                Rp {calc.biayaFnbPending.toLocaleString("id-ID")}
              </span>
            </>
          )}
        </p>
      </div>

      {/* Counter Stopwatch & Estimasi Biaya */}
      <div className="flex items-center gap-5 pt-3 md:pt-0 border-t md:border-t-0 border-zinc-800 shrink-0">
        <div>
          <span className="text-[10px] font-mono uppercase tracking-wider text-zinc-500 block">
            Durasi Aktif
          </span>
          <span className="text-xl sm:text-2xl font-bold font-mono text-white tracking-tight">
            {formatDuration(calc.durasiDetik)}
          </span>
        </div>

        <div className="h-9 w-px bg-zinc-800" />

        <div>
          <span className="text-[10px] font-mono uppercase tracking-wider text-zinc-500 block">
            Estimasi Tagihan
          </span>
          <span className="text-xl sm:text-2xl font-bold font-mono text-amber-400 tracking-tight">
            Rp {calc.totalSementara.toLocaleString("id-ID")}
          </span>
        </div>
      </div>
    </div>
  );
}
