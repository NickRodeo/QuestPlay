import { useState, useEffect, useCallback } from "react";
import {
  Play,
  Pause,
  Square,
  ArrowLeftRight,
  CreditCard,
  Wrench,
  X,
  CheckCircle2,
  AlertCircle,
  Search,
  User,
} from "lucide-react";
import api from "../../api/axios";

function formatDuration(totalSeconds) {
  const hrs = Math.floor(totalSeconds / 3600);
  const mins = Math.floor((totalSeconds % 3600) / 60);
  const secs = totalSeconds % 60;
  return [hrs, mins, secs].map((v) => String(v).padStart(2, "0")).join(":");
}

function computeLive(session, nowMs) {
  const endMs = session.endedAt
    ? new Date(session.endedAt).getTime()
    : session.status === "PAUSED" && session.pausedAt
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
  const biayaFnb = (session.foodOrders || [])
    .filter((o) => o.paymentStatus === "PENDING")
    .reduce((sum, o) => sum + (o.total || 0), 0);

  return {
    durasiDetik,
    biayaRental,
    biayaFnb,
    grandTotal: biayaRental + biayaFnb,
  };
}

export default function BillingBoardTab({ hasActiveShift }) {
  const [units, setUnits] = useState([]);
  const [activeSessions, setActiveSessions] = useState([]);
  const [members, setMembers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [feedback, setFeedback] = useState({ type: "", text: "" });

  // Modal Start Sesi (Mode: MEMBER vs WALKIN)
  const [startUnit, setStartUnit] = useState(null);
  const [customerMode, setCustomerMode] = useState("MEMBER");
  const [memberSearch, setMemberSearch] = useState("");
  const [selectedMember, setSelectedMember] = useState(null);
  const [namaPelanggan, setNamaPelanggan] = useState("");
  const [submitting, setSubmitting] = useState(false);

  // Modal Pindah Unit
  const [moveSession, setMoveSession] = useState(null);
  const [targetUnitId, setTargetUnitId] = useState("");

  // Modal Pembayaran Sesi + Kupon Quest Member
  const [paySession, setPaySession] = useState(null);
  const [payMethod, setPayMethod] = useState("CASH");
  const [uangDiterima, setUangDiterima] = useState("");
  const [payReceipt, setPayReceipt] = useState(null);
  const [memberCoupons, setMemberCoupons] = useState([]);
  const [selectedCoupons, setSelectedCoupons] = useState([]);
  const [loadingCoupons, setLoadingCoupons] = useState(false);

  const fetchBoard = useCallback(async () => {
    try {
      const [uRes, sRes] = await Promise.all([
        api.get("/units"),
        api.get("/sessions/active"),
      ]);
      setUnits(uRes.data.data || []);
      setActiveSessions(sRes.data.data || []);
    } catch (err) {
      console.error("Gagal memuat papan kasir:", err);
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchMembers = useCallback(async () => {
    try {
      const res = await api.get("/auth/members");
      setMembers(res.data.data || []);
    } catch (err) {
      console.error("Gagal memuat daftar member:", err);
    }
  }, []);

  useEffect(() => {
    fetchBoard();
    fetchMembers();
    const baseUrl = import.meta.env.VITE_API_URL || "http://localhost:5000/api";
    const es = new EventSource(`${baseUrl}/sessions/stream`);
    es.onmessage = () => fetchBoard();
    return () => es.close();
  }, [fetchBoard, fetchMembers]);

  useEffect(() => {
    const hasRunning = activeSessions.some((s) => s.status === "RUNNING");
    if (!hasRunning) return;
    const t = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(t);
  }, [activeSessions]);

  const openStartModal = (unit) => {
    if (!hasActiveShift) {
      setFeedback({
        type: "error",
        text: "Buka shift kasir di bar atas terlebih dahulu sebelum memulai sesi.",
      });
      return;
    }
    setStartUnit(unit);
    setCustomerMode("MEMBER");
    setMemberSearch("");
    setSelectedMember(null);
    setNamaPelanggan("");
  };

  const handleStartSession = async (e) => {
    e.preventDefault();
    if (!startUnit) return;
    if (customerMode === "MEMBER" && !selectedMember) {
      setFeedback({
        type: "error",
        text: "Pilih salah satu member dari daftar, atau ganti ke mode Tamu Walk-In.",
      });
      return;
    }

    setSubmitting(true);
    setFeedback({ type: "", text: "" });
    try {
      const res = await api.post("/sessions/start", {
        unitId: startUnit.id,
        memberCode:
          customerMode === "MEMBER" ? selectedMember.memberCode : undefined,
        namaPelanggan:
          customerMode === "WALKIN"
            ? namaPelanggan.trim() || "Tamu Walk-In"
            : undefined,
      });
      setFeedback({ type: "success", text: res.data.message });
      setStartUnit(null);
      await fetchBoard();
    } catch (err) {
      setFeedback({
        type: "error",
        text: err.response?.data?.message || "Gagal memulai sesi.",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleSessionAction = async (sessionId, action) => {
    if (!hasActiveShift) {
      setFeedback({
        type: "error",
        text: "Buka shift kasir terlebih dahulu sebelum mengubah status sesi.",
      });
      return;
    }
    if (
      action === "stop" &&
      !window.confirm("Hentikan sesi bermain ini sekarang?")
    )
      return;
    try {
      const res = await api.post(`/sessions/${sessionId}/${action}`);
      setFeedback({ type: "success", text: res.data.message });
      await fetchBoard();
    } catch (err) {
      setFeedback({
        type: "error",
        text: err.response?.data?.message || `Gagal ${action} sesi.`,
      });
    }
  };

  const handleMoveUnit = async (e) => {
    e.preventDefault();
    if (!moveSession || !targetUnitId) return;
    setSubmitting(true);
    try {
      const res = await api.post(`/sessions/${moveSession.id}/move`, {
        targetUnitId: Number(targetUnitId),
      });
      setFeedback({ type: "success", text: res.data.message });
      setMoveSession(null);
      setTargetUnitId("");
      await fetchBoard();
    } catch (err) {
      setFeedback({
        type: "error",
        text: err.response?.data?.message || "Gagal memindahkan unit.",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleMaintenance = async (unit) => {
    const nextStatus =
      unit.status === "MAINTENANCE" ? "AVAILABLE" : "MAINTENANCE";
    try {
      const res = await api.patch(`/units/${unit.id}/status`, {
        status: nextStatus,
      });
      setFeedback({
        type: "success",
        text: res.data.message || `Status ${unit.kode} diubah.`,
      });
      await fetchBoard();
    } catch (err) {
      setFeedback({
        type: "error",
        text: err.response?.data?.message || "Gagal mengubah status unit.",
      });
    }
  };

  const computeSessionPaymentSummary = (session, selectedCodes) => {
    const rentalSubtotal = session.subtotal || 0;
    const fnbSubtotal = (session.foodOrders || [])
      .filter((o) => o.paymentStatus === "PENDING")
      .reduce((sum, o) => sum + (o.total || 0), 0);
    const tagihanAwal = rentalSubtotal + fnbSubtotal;
    const tarifPerJam = session.tarifSnapshot || 0;

    let remRental = rentalSubtotal;
    let remFnb = fnbSubtotal;
    let potongan = 0;

    const activeCoupons = memberCoupons.filter((c) =>
      selectedCodes.includes(c.rewardCode)
    );

    for (const c of activeCoupons) {
      let cut = 0;
      if (c.rewardType === "PLAY_TIME" && remRental > 0) {
        cut = Math.min(
          remRental,
          Math.round((tarifPerJam / 60) * c.rewardValue)
        );
        remRental -= cut;
      } else if (c.rewardType === "FREE_SNACK" && remFnb > 0) {
        cut = Math.min(remFnb, c.rewardValue);
        remFnb -= cut;
      } else if (c.rewardType === "DISCOUNT") {
        const remTotal = remRental + remFnb;
        cut = Math.min(remTotal, c.rewardValue);
        if (remRental >= cut) {
          remRental -= cut;
        } else {
          const left = cut - remRental;
          remRental = 0;
          remFnb = Math.max(0, remFnb - left);
        }
      }
      potongan += cut;
    }

    const tagihanAkhir = Math.max(0, tagihanAwal - potongan);
    return { rentalSubtotal, fnbSubtotal, tagihanAwal, potongan, tagihanAkhir };
  };

  const openPaymentModal = async (session) => {
    if (!hasActiveShift) {
      setFeedback({
        type: "error",
        text: "Buka shift kasir terlebih dahulu sebelum menerima pembayaran.",
      });
      return;
    }
    const tagihan = session.total > 0 ? session.total : session.subtotal;
    setPaySession({ ...session, tagihanFinal: tagihan });
    setPayMethod("CASH");
    setUangDiterima(String(tagihan));
    setPayReceipt(null);
    setMemberCoupons([]);
    setSelectedCoupons([]);

    if (session.customerId) {
      setLoadingCoupons(true);
      try {
        const res = await api.get(
          `/quests/member/${session.customerId}/available`
        );
        setMemberCoupons(res.data.data || []);
      } catch (err) {
        console.error("Gagal memuat kupon member:", err);
      } finally {
        setLoadingCoupons(false);
      }
    }
  };

  const toggleCouponSelection = (rewardCode) => {
    if (!paySession) return;
    const nextSelected = selectedCoupons.includes(rewardCode)
      ? selectedCoupons.filter((c) => c !== rewardCode)
      : [...selectedCoupons, rewardCode];

    setSelectedCoupons(nextSelected);
    const { tagihanAkhir } = computeSessionPaymentSummary(
      paySession,
      nextSelected
    );
    setUangDiterima(String(tagihanAkhir));
  };

  const handleProcessPayment = async (e) => {
    e.preventDefault();
    if (!paySession) return;
    setSubmitting(true);
    try {
      const res = await api.post("/payments", {
        payableType: "SESSION",
        payableId: paySession.id,
        metode: payMethod,
        uangDiterima: payMethod === "CASH" ? Number(uangDiterima) : undefined,
        selectedRewardCodes: selectedCoupons,
      });
      setPayReceipt(res.data.ringkasan);
      await fetchBoard();
    } catch (err) {
      setFeedback({
        type: "error",
        text: err.response?.data?.message || "Gagal memproses pembayaran.",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const runningOrPaused = activeSessions.filter((s) =>
    ["RUNNING", "PAUSED"].includes(s.status)
  );
  const unpaidCompleted = activeSessions.filter(
    (s) => s.status === "COMPLETED" && s.paymentStatus === "PENDING"
  );
  const availableUnits = units.filter((u) => u.status === "AVAILABLE");

  const filteredMembers = members.filter((m) => {
    if (!memberSearch.trim()) return true;
    const q = memberSearch.toLowerCase();
    return (
      m.name.toLowerCase().includes(q) ||
      (m.memberCode && m.memberCode.toLowerCase().includes(q)) ||
      (m.email && m.email.toLowerCase().includes(q))
    );
  });

  if (loading) {
    return (
      <div className="py-16 text-center text-sm text-zinc-500">
        Memuat workstation kasir...
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {feedback.text && (
        <div
          className={`p-3.5 rounded-lg border text-xs flex items-center justify-between gap-3 ${
            feedback.type === "success"
              ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-300"
              : "bg-red-500/10 border-red-500/30 text-red-300"
          }`}
        >
          <div className="flex items-center gap-2">
            {feedback.type === "success" ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0" />
            )}
            <span>{feedback.text}</span>
          </div>
          <button
            onClick={() => setFeedback({ type: "", text: "" })}
            className="text-zinc-400 hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Bagian 1: Tagihan Sesi Selesai yang Belum Dibayar */}
      {unpaidCompleted.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-xs font-mono uppercase tracking-wider text-amber-400 font-semibold">
            Menunggu Pembayaran ({unpaidCompleted.length})
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {unpaidCompleted.map((s) => {
              const totalTagihan = s.total > 0 ? s.total : s.subtotal;
              return (
                <div
                  key={s.id}
                  className="p-4 rounded-xl bg-[#111114] border border-amber-500/40 flex flex-col justify-between gap-3"
                >
                  <div className="flex items-start justify-between">
                    <div>
                      <span className="text-xs font-mono text-zinc-400">
                        Unit {s.unit?.kode} •{" "}
                        {Math.max(1, Math.round(s.durasiDetik / 60))} mnt
                      </span>
                      <h3 className="text-sm font-bold text-white mt-0.5">
                        {s.customer?.name || s.namaPelanggan || "Tamu Walk-In"}
                      </h3>
                    </div>
                    <span className="text-base font-bold font-mono text-amber-400">
                      Rp {Number(totalTagihan).toLocaleString("id-ID")}
                    </span>
                  </div>
                  <button
                    type="button"
                    disabled={!hasActiveShift}
                    onClick={() => openPaymentModal(s)}
                    className="w-full h-9 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:bg-zinc-900 disabled:text-zinc-600 text-zinc-950 font-semibold text-xs flex items-center justify-center gap-1.5 cursor-pointer disabled:cursor-not-allowed"
                  >
                    <CreditCard className="w-3.5 h-3.5" />
                    Proses Pelunasan
                  </button>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Bagian 2: Papan Seluruh Unit Konsol & PC */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-mono uppercase tracking-wider text-zinc-400 font-semibold">
            Papan Kendali Unit ({units.length})
          </h2>
          <span className="text-xs text-zinc-500">
            Aktif: {runningOrPaused.length} • Kosong: {availableUnits.length}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {units.map((unit) => {
            const activeSession = runningOrPaused.find(
              (s) => s.unitId === unit.id
            );
            const live = activeSession
              ? computeLive(activeSession, nowMs)
              : null;

            return (
              <div
                key={unit.id}
                className={`p-5 rounded-xl bg-[#111114] border flex flex-col justify-between gap-4 ${
                  activeSession ? "border-amber-500/40" : "border-zinc-800/90"
                }`}
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between">
                    <div>
                      <span className="text-xs font-mono text-zinc-500 block">
                        {unit.category?.nama} • Rp{" "}
                        {Number(unit.category?.tarifPerJam || 0).toLocaleString(
                          "id-ID"
                        )}
                        /jam
                      </span>
                      <h3 className="text-lg font-bold text-white mt-0.5">
                        {unit.kode}
                      </h3>
                    </div>

                    <span
                      className={`px-2.5 py-1 rounded text-[11px] font-mono font-semibold ${
                        unit.status === "AVAILABLE"
                          ? "bg-emerald-500/10 text-emerald-400"
                          : unit.status === "OCCUPIED"
                          ? "bg-amber-500/10 text-amber-400"
                          : unit.status === "PAUSED"
                          ? "bg-zinc-800 text-zinc-300"
                          : unit.status === "RESERVED"
                          ? "bg-sky-500/10 text-sky-400"
                          : "bg-red-500/10 text-red-400"
                      }`}
                    >
                      {unit.status}
                    </span>
                  </div>

                  {activeSession && live ? (
                    <div className="p-3.5 rounded-lg bg-zinc-900 border border-zinc-800 space-y-2.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-zinc-200">
                          {activeSession.customer?.name ||
                            activeSession.namaPelanggan ||
                            "Tamu Walk-In"}
                        </span>
                        {activeSession.customer?.memberCode && (
                          <span className="font-mono text-[11px] text-amber-400">
                            {activeSession.customer.memberCode}
                          </span>
                        )}
                      </div>

                      <div className="flex items-center justify-between pt-2 border-t border-zinc-800">
                        <div>
                          <span className="text-[10px] font-mono text-zinc-500 block">
                            DURASI
                          </span>
                          <span className="text-base font-bold font-mono text-white">
                            {formatDuration(live.durasiDetik)}
                          </span>
                        </div>
                        <div className="text-right">
                          <span className="text-[10px] font-mono text-zinc-500 block">
                            TAGIHAN {live.biayaFnb > 0 ? "(+F&B)" : ""}
                          </span>
                          <span className="text-base font-bold font-mono text-amber-400">
                            Rp {live.grandTotal.toLocaleString("id-ID")}
                          </span>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="p-3.5 rounded-lg bg-zinc-900/40 border border-zinc-800/60 text-xs text-zinc-500">
                      {unit.status === "RESERVED"
                        ? "Unit ditahan reservasi member (cek tab Reservasi)"
                        : unit.status === "MAINTENANCE"
                        ? "Unit sedang dalam perbaikan"
                        : "Siap digunakan untuk member atau walk-in"}
                    </div>
                  )}
                </div>

                {activeSession ? (
                  <div className="grid grid-cols-3 gap-2">
                    {activeSession.status === "RUNNING" ? (
                      <button
                        type="button"
                        disabled={!hasActiveShift}
                        onClick={() =>
                          handleSessionAction(activeSession.id, "pause")
                        }
                        className="h-9 rounded-lg bg-zinc-900 hover:bg-zinc-800 disabled:opacity-40 border border-zinc-800 text-xs font-medium text-zinc-200 flex items-center justify-center gap-1 cursor-pointer"
                      >
                        <Pause className="w-3.5 h-3.5" />
                        Jeda
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={!hasActiveShift}
                        onClick={() =>
                          handleSessionAction(activeSession.id, "resume")
                        }
                        className="h-9 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 disabled:opacity-40 border border-emerald-500/30 text-xs font-semibold text-emerald-300 flex items-center justify-center gap-1 cursor-pointer"
                      >
                        <Play className="w-3.5 h-3.5" />
                        Lanjut
                      </button>
                    )}

                    <button
                      type="button"
                      disabled={!hasActiveShift}
                      onClick={() => {
                        setMoveSession(activeSession);
                        setTargetUnitId(availableUnits[0]?.id || "");
                      }}
                      className="h-9 rounded-lg bg-zinc-900 hover:bg-zinc-800 disabled:opacity-40 border border-zinc-800 text-xs font-medium text-zinc-300 flex items-center justify-center gap-1 cursor-pointer"
                    >
                      <ArrowLeftRight className="w-3.5 h-3.5" />
                      Pindah
                    </button>

                    <button
                      type="button"
                      disabled={!hasActiveShift}
                      onClick={() =>
                        handleSessionAction(activeSession.id, "stop")
                      }
                      className="h-9 rounded-lg bg-red-500 hover:bg-red-400 disabled:opacity-40 text-white font-semibold text-xs flex items-center justify-center gap-1 cursor-pointer"
                    >
                      <Square className="w-3.5 h-3.5" />
                      Stop
                    </button>
                  </div>
                ) : (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={unit.status !== "AVAILABLE" || !hasActiveShift}
                      onClick={() => openStartModal(unit)}
                      className="flex-1 h-9 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:bg-zinc-900 disabled:text-zinc-600 text-zinc-950 font-semibold text-xs flex items-center justify-center gap-1.5 cursor-pointer disabled:cursor-not-allowed"
                    >
                      <Play className="w-3.5 h-3.5" />
                      Mulai Sesi
                    </button>
                    {["AVAILABLE", "MAINTENANCE"].includes(unit.status) && (
                      <button
                        type="button"
                        onClick={() => handleToggleMaintenance(unit)}
                        title="Toggle Status Maintenance"
                        className="h-9 px-3 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-400 hover:text-zinc-200 cursor-pointer"
                      >
                        <Wrench className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Modal Start Sesi — Pilih Member atau Walk-In */}
      {startUnit && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-xl bg-[#111114] border border-zinc-800 p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
              <div>
                <h3 className="text-base font-bold text-white">
                  Mulai Sesi — {startUnit.kode}
                </h3>
                <p className="text-xs text-zinc-400">
                  Pilih member terdaftar (dapat progres quest) atau tamu
                  walk-in.
                </p>
              </div>
              <button
                onClick={() => setStartUnit(null)}
                className="text-zinc-500 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Switch Mode Pelanggan */}
            <div className="grid grid-cols-2 gap-2 p-1 rounded-lg bg-zinc-900 border border-zinc-800">
              <button
                type="button"
                onClick={() => setCustomerMode("MEMBER")}
                className={`h-8 rounded-md text-xs font-semibold cursor-pointer ${
                  customerMode === "MEMBER"
                    ? "bg-amber-500 text-zinc-950"
                    : "text-zinc-400 hover:text-zinc-200"
                }`}
              >
                Member Terdaftar
              </button>
              <button
                type="button"
                onClick={() => setCustomerMode("WALKIN")}
                className={`h-8 rounded-md text-xs font-semibold cursor-pointer ${
                  customerMode === "WALKIN"
                    ? "bg-amber-500 text-zinc-950"
                    : "text-zinc-400 hover:text-zinc-200"
                }`}
              >
                Tamu Walk-In
              </button>
            </div>

            <form onSubmit={handleStartSession} className="space-y-4">
              {customerMode === "MEMBER" ? (
                <div className="space-y-2.5">
                  <div className="relative">
                    <Search className="w-4 h-4 text-zinc-500 absolute left-3 top-3" />
                    <input
                      type="text"
                      value={memberSearch}
                      onChange={(e) => setMemberSearch(e.target.value)}
                      placeholder="Cari nama member, email, atau kode..."
                      className="w-full h-10 pl-9 pr-3 rounded-lg bg-zinc-900 border border-zinc-800 text-xs text-white focus:outline-none focus:border-amber-500"
                    />
                  </div>

                  <div className="max-h-48 overflow-y-auto space-y-1.5 pr-1">
                    {filteredMembers.length === 0 ? (
                      <p className="text-xs text-zinc-500 py-4 text-center">
                        Member tidak ditemukan.
                      </p>
                    ) : (
                      filteredMembers.map((m) => {
                        const isSelected = selectedMember?.id === m.id;
                        return (
                          <button
                            key={m.id}
                            type="button"
                            onClick={() => setSelectedMember(m)}
                            className={`w-full p-2.5 rounded-lg border text-left flex items-center justify-between transition-colors cursor-pointer ${
                              isSelected
                                ? "bg-amber-500/15 border-amber-500 text-white"
                                : "bg-zinc-900/70 border-zinc-800 text-zinc-300 hover:border-zinc-700"
                            }`}
                          >
                            <div className="flex items-center gap-2.5">
                              <User className="w-4 h-4 text-zinc-400 shrink-0" />
                              <div>
                                <span className="text-xs font-semibold block">
                                  {m.name}
                                </span>
                                <span className="text-[11px] text-zinc-500">
                                  {m.email}
                                </span>
                              </div>
                            </div>
                            <span className="text-[11px] font-mono text-amber-400 font-semibold">
                              {m.memberCode}
                            </span>
                          </button>
                        );
                      })
                    )}
                  </div>
                </div>
              ) : (
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-zinc-300">
                    Nama Pelanggan Walk-In (Opsional)
                  </label>
                  <input
                    type="text"
                    value={namaPelanggan}
                    onChange={(e) => setNamaPelanggan(e.target.value)}
                    placeholder="Contoh: Andi / Meja 2"
                    className="w-full h-10 px-3 rounded-lg bg-zinc-900 border border-zinc-800 text-sm text-white focus:outline-none focus:border-amber-500"
                  />
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setStartUnit(null)}
                  className="px-4 py-2 rounded-lg bg-zinc-900 border border-zinc-800 text-xs text-zinc-300 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={
                    submitting || (customerMode === "MEMBER" && !selectedMember)
                  }
                  className="px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:bg-zinc-800 disabled:text-zinc-500 text-zinc-950 font-semibold text-xs cursor-pointer"
                >
                  {submitting ? "Memulai..." : "Mulai Timer Sekarang"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Pindah Unit */}
      {moveSession && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-xl bg-[#111114] border border-zinc-800 p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
              <h3 className="text-base font-bold text-white">
                Pindahkan Sesi dari {moveSession.unit?.kode}
              </h3>
              <button
                onClick={() => setMoveSession(null)}
                className="text-zinc-500 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleMoveUnit} className="space-y-4">
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-zinc-300">
                  Unit Tujuan Tersedia
                </label>
                <select
                  required
                  value={targetUnitId}
                  onChange={(e) => setTargetUnitId(e.target.value)}
                  className="w-full h-10 px-3 rounded-lg bg-zinc-900 border border-zinc-800 text-sm text-white focus:outline-none focus:border-amber-500"
                >
                  {availableUnits.length === 0 && (
                    <option value="">Tidak ada unit kosong</option>
                  )}
                  {availableUnits.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.kode} ({u.category?.nama})
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setMoveSession(null)}
                  className="px-4 py-2 rounded-lg bg-zinc-900 border border-zinc-800 text-xs text-zinc-300 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={submitting || availableUnits.length === 0}
                  className="px-4 py-2 rounded-lg bg-amber-500 text-zinc-950 font-semibold text-xs cursor-pointer"
                >
                  Pindahkan Sesi
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Proses Pembayaran Sesi */}
      {/* Modal Proses Pembayaran Sesi */}
      {paySession &&
        (() => {
          const summary = computeSessionPaymentSummary(
            paySession,
            selectedCoupons
          );
          return (
            <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
              <div className="w-full max-w-md rounded-xl bg-[#111114] border border-zinc-800 p-6 space-y-4 max-h-[90vh] overflow-y-auto">
                <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
                  <div>
                    <h3 className="text-base font-bold text-white">
                      Pembayaran Sesi — Unit {paySession.unit?.kode}
                    </h3>
                    <p className="text-xs text-zinc-400">
                      {paySession.customer?.name
                        ? `${paySession.customer.name} (${paySession.customer.memberCode})`
                        : paySession.namaPelanggan || "Tamu Walk-In"}
                    </p>
                  </div>
                  <button
                    onClick={() => setPaySession(null)}
                    className="text-zinc-500 hover:text-white"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {payReceipt ? (
                  <div className="space-y-4">
                    <div className="p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                      <span>Pembayaran lunas dan tercatat ke kas shift!</span>
                    </div>
                    <div className="p-4 rounded-lg bg-zinc-900 border border-zinc-800 space-y-2 text-xs">
                      <div className="flex justify-between">
                        <span className="text-zinc-400">Tagihan Awal</span>
                        <span className="font-mono text-zinc-300">
                          Rp {payReceipt.tagihanAwal.toLocaleString("id-ID")}
                        </span>
                      </div>
                      {payReceipt.potonganKupon > 0 && (
                        <div className="flex justify-between text-emerald-400">
                          <span>
                            Potongan Kupon (
                            {payReceipt.kuponDipakai?.length || 0})
                          </span>
                          <span className="font-mono">
                            - Rp{" "}
                            {payReceipt.potonganKupon.toLocaleString("id-ID")}
                          </span>
                        </div>
                      )}
                      <div className="flex justify-between font-semibold">
                        <span className="text-zinc-300">Total Dibayar</span>
                        <span className="font-mono text-white">
                          Rp {payReceipt.totalTagihan.toLocaleString("id-ID")}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-zinc-400">Uang Diterima</span>
                        <span className="font-mono text-white">
                          Rp {payReceipt.uangDiterima.toLocaleString("id-ID")}
                        </span>
                      </div>
                      <div className="flex justify-between pt-2 border-t border-zinc-800">
                        <span className="font-semibold text-zinc-300">
                          Kembalian
                        </span>
                        <span className="font-mono font-bold text-emerald-400">
                          Rp {payReceipt.kembalian.toLocaleString("id-ID")}
                        </span>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setPaySession(null)}
                      className="w-full h-9 rounded-lg bg-amber-500 text-zinc-950 font-semibold text-xs cursor-pointer"
                    >
                      Tutup
                    </button>
                  </div>
                ) : (
                  <form onSubmit={handleProcessPayment} className="space-y-4">
                    {/* Rincian Tagihan */}
                    <div className="p-3.5 rounded-lg bg-zinc-900 border border-zinc-800 space-y-1.5 text-xs">
                      <div className="flex justify-between text-zinc-400">
                        <span>Sewa Unit</span>
                        <span className="font-mono">
                          Rp {summary.rentalSubtotal.toLocaleString("id-ID")}
                        </span>
                      </div>
                      <div className="flex justify-between text-zinc-400">
                        <span>Pesanan F&B</span>
                        <span className="font-mono">
                          Rp {summary.fnbSubtotal.toLocaleString("id-ID")}
                        </span>
                      </div>
                      {summary.potongan > 0 && (
                        <div className="flex justify-between text-emerald-400 font-semibold">
                          <span>Potongan Kupon Quest</span>
                          <span className="font-mono">
                            - Rp {summary.potongan.toLocaleString("id-ID")}
                          </span>
                        </div>
                      )}
                      <div className="flex items-center justify-between pt-2 border-t border-zinc-800">
                        <span className="font-semibold text-zinc-200">
                          Total Akhir
                        </span>
                        <span className="text-lg font-bold font-mono text-amber-400">
                          Rp {summary.tagihanAkhir.toLocaleString("id-ID")}
                        </span>
                      </div>
                    </div>

                    {/* Daftar Kupon Quest Member yang Belum Diklaim */}
                    {paySession.customerId && (
                      <div className="space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-semibold text-amber-400">
                            Kupon Hadiah Quest Tersedia
                          </span>
                          {loadingCoupons && (
                            <span className="text-[11px] text-zinc-500">
                              Mengecek...
                            </span>
                          )}
                        </div>

                        {!loadingCoupons && memberCoupons.length === 0 ? (
                          <p className="text-[11px] text-zinc-500 bg-zinc-900/60 border border-zinc-800 rounded-lg px-3 py-2">
                            Member ini belum memiliki kupon quest siap klaim.
                          </p>
                        ) : (
                          <div className="space-y-1.5">
                            {memberCoupons.map((c) => {
                              const isChecked = selectedCoupons.includes(
                                c.rewardCode
                              );
                              const isSnackDisabled =
                                c.rewardType === "FREE_SNACK" &&
                                summary.fnbSubtotal <= 0;

                              return (
                                <button
                                  key={c.rewardCode}
                                  type="button"
                                  disabled={isSnackDisabled}
                                  onClick={() =>
                                    toggleCouponSelection(c.rewardCode)
                                  }
                                  className={`w-full p-2.5 rounded-lg border text-left flex items-center justify-between gap-2 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                                    isChecked
                                      ? "bg-emerald-500/15 border-emerald-500 text-white"
                                      : "bg-zinc-900 border-zinc-800 text-zinc-300 hover:border-zinc-700"
                                  }`}
                                >
                                  <div>
                                    <span className="text-xs font-semibold block">
                                      {c.reward}
                                    </span>
                                    <span className="text-[10px] font-mono text-zinc-400">
                                      {c.judul} • {c.rewardCode}
                                      {isSnackDisabled
                                        ? " (Tidak ada item F&B)"
                                        : ""}
                                    </span>
                                  </div>
                                  <span
                                    className={`px-2 py-0.5 rounded text-[10px] font-semibold shrink-0 ${
                                      isChecked
                                        ? "bg-emerald-500 text-zinc-950"
                                        : "bg-zinc-800 text-zinc-400"
                                    }`}
                                  >
                                    {isChecked ? "Dipakai" : "Gunakan"}
                                  </span>
                                </button>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    )}

                    <div className="grid grid-cols-2 gap-2">
                      {[
                        { id: "CASH", label: "Tunai (Cash)" },
                        { id: "GATEWAY", label: "QRIS / Transfer" },
                      ].map((m) => (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => setPayMethod(m.id)}
                          className={`h-10 rounded-lg border text-xs font-semibold cursor-pointer ${
                            payMethod === m.id
                              ? "bg-amber-500/15 border-amber-500 text-amber-300"
                              : "bg-zinc-900 border-zinc-800 text-zinc-400"
                          }`}
                        >
                          {m.label}
                        </button>
                      ))}
                    </div>

                    {payMethod === "CASH" && (
                      <div className="space-y-1.5">
                        <label className="block text-xs font-medium text-zinc-300">
                          Uang Tunai Diterima (Rp)
                        </label>
                        <input
                          type="number"
                          min={summary.tagihanAkhir}
                          required
                          value={uangDiterima}
                          onChange={(e) => setUangDiterima(e.target.value)}
                          className="w-full h-10 px-3 rounded-lg bg-zinc-900 border border-zinc-800 text-sm font-mono text-white focus:outline-none focus:border-amber-500"
                        />
                        <p className="text-xs font-mono text-emerald-400">
                          Kembalian: Rp{" "}
                          {Math.max(
                            0,
                            Number(uangDiterima || 0) - summary.tagihanAkhir
                          ).toLocaleString("id-ID")}
                        </p>
                      </div>
                    )}

                    <div className="flex justify-end gap-2 pt-2">
                      <button
                        type="button"
                        onClick={() => setPaySession(null)}
                        className="px-4 py-2 rounded-lg bg-zinc-900 border border-zinc-800 text-xs text-zinc-300 cursor-pointer"
                      >
                        Batal
                      </button>
                      <button
                        type="submit"
                        disabled={submitting}
                        className="px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-zinc-950 font-semibold text-xs cursor-pointer"
                      >
                        {submitting ? "Memproses..." : "Konfirmasi Lunas"}
                      </button>
                    </div>
                  </form>
                )}
              </div>
            </div>
          );
        })()}
    </div>
  );
}
