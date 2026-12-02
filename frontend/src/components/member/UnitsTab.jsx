import { useState, useEffect, useCallback } from "react";
import {
  Star,
  CalendarClock,
  X,
  MessageSquare,
  CheckCircle2,
  AlertCircle,
} from "lucide-react";
import api from "../../api/axios";
import { useAuth } from "../../context/AuthContext";

const STATUS_STYLE = {
  AVAILABLE: {
    label: "Tersedia",
    dot: "bg-emerald-500",
    badge: "bg-emerald-500/10 text-emerald-400 border-emerald-500/20",
  },
  OCCUPIED: {
    label: "Dipakai",
    dot: "bg-amber-500",
    badge: "bg-amber-500/10 text-amber-400 border-amber-500/20",
  },
  PAUSED: {
    label: "Dijeda",
    dot: "bg-zinc-400",
    badge: "bg-zinc-800 text-zinc-300 border-zinc-700",
  },
  RESERVED: {
    label: "Direservasi",
    dot: "bg-sky-500",
    badge: "bg-sky-500/10 text-sky-400 border-sky-500/20",
  },
  MAINTENANCE: {
    label: "Perbaikan",
    dot: "bg-zinc-500",
    badge: "bg-zinc-800 text-zinc-400 border-zinc-700",
  },
};

function formatDuration(totalSeconds) {
  const hrs = Math.floor(totalSeconds / 3600);
  const mins = Math.floor((totalSeconds % 3600) / 60);
  const secs = totalSeconds % 60;
  return [hrs, mins, secs].map((v) => String(v).padStart(2, "0")).join(":");
}

function computeUnitLiveBilling(billing, nowMs) {
  if (!billing) return null;
  const endMs =
    billing.status === "PAUSED" && billing.pausedAt
      ? new Date(billing.pausedAt).getTime()
      : nowMs;

  const elapsedSeconds = Math.max(
    0,
    Math.floor((endMs - new Date(billing.startedAt).getTime()) / 1000)
  );
  const durasiDetik = Math.max(
    0,
    elapsedSeconds - (billing.totalPauseSeconds || 0)
  );
  const estimasiBiaya = Math.round(
    ((billing.tarifPerJam || 0) / 3600) * durasiDetik
  );

  return { durasiDetik, estimasiBiaya };
}

export default function UnitsTab({
  onReservationChanged,
  isPublicView = false,
}) {
  const { user } = useAuth();
  const isMember = user?.role === "PELANGGAN";

  const [boardUnits, setBoardUnits] = useState([]);
  const [categorySummary, setCategorySummary] = useState({});
  const [myReservations, setMyReservations] = useState([]);
  const [selectedCategory, setSelectedCategory] = useState("ALL");
  const [loading, setLoading] = useState(true);
  const [nowMs, setNowMs] = useState(() => Date.now());

  // Modal Reservasi
  const [bookingUnit, setBookingUnit] = useState(null);
  const [reservedFor, setReservedFor] = useState("");
  const [holdMinutes, setHoldMinutes] = useState(15);
  const [bookingLoading, setBookingLoading] = useState(false);
  const [feedback, setFeedback] = useState({ type: "", text: "" });

  // Modal Ulasan Unit
  const [reviewModalUnit, setReviewModalUnit] = useState(null);
  const [unitReviews, setUnitReviews] = useState([]);
  const [loadingReviews, setLoadingReviews] = useState(false);

  // Reservasi Penalti
  const [reservationEligibility, setReservationEligibility] = useState({
    allowed: true,
    reason: "",
  });

  const fetchBoardData = useCallback(async () => {
    try {
      // Gunakan endpoint publik /sessions/public yang memuat live billing tiap unit
      const boardRes = await api.get("/sessions/public");
      setBoardUnits(boardRes.data.data || []);
      setCategorySummary(boardRes.data.categorySummary || {});

      // Ambil reservasi milik sendiri HANYA jika user login sebagai PELANGGAN
      if (isMember && !isPublicView) {
        const rRes = await api.get("/reservations/my");
        setMyReservations(rRes.data.data || []);
        if (rRes.data.eligibility) {
          setReservationEligibility(rRes.data.eligibility);
        }
      }
    } catch (err) {
      console.error("Gagal memuat papan unit:", err);
    } finally {
      setLoading(false);
    }
  }, [isMember, isPublicView]);

  useEffect(() => {
    fetchBoardData();

    // Sinkronisasi real-time via SSE publik
    const baseUrl = import.meta.env.VITE_API_URL || "http://localhost:5000/api";
    const eventSource = new EventSource(`${baseUrl}/sessions/stream`);
    eventSource.onmessage = () => {
      fetchBoardData();
    };

    return () => eventSource.close();
  }, [fetchBoardData]);

  // Ticker setiap 1 detik untuk menggerakkan stopwatch & tarif semua unit yang sedang RUNNING
  useEffect(() => {
    const hasRunning = boardUnits.some((u) => u.billing?.status === "RUNNING");
    if (!hasRunning) return;

    const interval = setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => clearInterval(interval);
  }, [boardUnits]);

  const activeReservation = myReservations.find((r) => r.status === "ACTIVE");

  const openBookingModal = (unit) => {
    const now = new Date();
    now.setMinutes(now.getMinutes() - now.getTimezoneOffset());
    setReservedFor(now.toISOString().slice(0, 16));
    setHoldMinutes(15);
    setFeedback({ type: "", text: "" });
    setBookingUnit(unit);
  };

  const handleCreateReservation = async (e) => {
    e.preventDefault();
    if (!bookingUnit) return;
    setBookingLoading(true);
    setFeedback({ type: "", text: "" });
    try {
      const res = await api.post("/reservations", {
        unitId: bookingUnit.id,
        reservedFor: reservedFor
          ? new Date(reservedFor).toISOString()
          : undefined,
        holdMinutes: Number(holdMinutes),
      });
      setFeedback({ type: "success", text: res.data.message });
      setBookingUnit(null);
      await fetchBoardData();
      if (onReservationChanged) onReservationChanged();
    } catch (err) {
      setFeedback({
        type: "error",
        text: err.response?.data?.message || "Gagal membuat reservasi unit.",
      });
    } finally {
      setBookingLoading(false);
    }
  };

  const handleCancelReservation = async (reservationId) => {
    if (!window.confirm("Batalkan reservasi unit ini?")) return;
    try {
      const res = await api.patch(`/reservations/${reservationId}/cancel`);
      setFeedback({ type: "success", text: res.data.message });
      await fetchBoardData();
      if (onReservationChanged) onReservationChanged();
    } catch (err) {
      setFeedback({
        type: "error",
        text: err.response?.data?.message || "Gagal membatalkan reservasi.",
      });
    }
  };

  const openReviewsModal = async (unit) => {
    setReviewModalUnit(unit);
    setLoadingReviews(true);
    try {
      const res = await api.get(`/reviews/unit/${unit.id}`);
      setUnitReviews(res.data.data || []);
    } catch {
      setUnitReviews([]);
    } finally {
      setLoadingReviews(false);
    }
  };

  const categoryNames = Object.keys(categorySummary);
  const filteredUnits =
    selectedCategory === "ALL"
      ? boardUnits
      : boardUnits.filter((u) => u.kategori === selectedCategory);

  if (loading) {
    return (
      <div className="py-16 text-center text-sm text-zinc-500">
        Memuat papan unit bermain...
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Notifikasi Aksi */}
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

      {/* Banner Reservasi Aktif Member */}
      {isMember && !isPublicView && activeReservation && (
        <div className="p-4 sm:p-5 rounded-xl bg-[#111114] border border-amber-500/40 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="text-xs font-mono uppercase tracking-wider text-amber-400 font-semibold">
                Reservasi Aktif
              </span>
              <span className="text-xs text-zinc-500">•</span>
              <span className="text-xs font-mono text-zinc-300">
                Unit {activeReservation.unit?.kode} (
                {activeReservation.unit?.category?.nama})
              </span>
            </div>
            <p className="text-sm text-zinc-200">
              Unit ditahan hingga pukul{" "}
              <span className="font-mono font-semibold text-white">
                {new Date(activeReservation.holdUntil).toLocaleTimeString(
                  "id-ID",
                  {
                    hour: "2-digit",
                    minute: "2-digit",
                  }
                )}
              </span>
              . Silakan lapor ke meja kasir sebelum batas waktu berakhir.
            </p>
          </div>
          <button
            onClick={() => handleCancelReservation(activeReservation.id)}
            className="px-3.5 py-2 rounded-lg bg-zinc-900 hover:bg-red-500/15 border border-zinc-800 hover:border-red-500/40 text-xs font-medium text-zinc-300 hover:text-red-300 transition-colors self-start sm:self-auto cursor-pointer"
          >
            Batalkan Reservasi
          </button>
        </div>
      )}

      {/* Banner Peringatan Penalti Reservasi */}

      {isMember &&
        !isPublicView &&
        !activeReservation &&
        !reservationEligibility.allowed && (
          <div className="p-4 rounded-xl bg-red-500/10 border border-red-500/30 text-xs text-red-300 flex items-center gap-2.5">
            <AlertCircle className="w-4 h-4 shrink-0 text-red-400" />
            <span>{reservationEligibility.reason}</span>
          </div>
        )}

      {/* Filter Kategori + Ringkasan Ketersediaan */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-zinc-800/80">
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => setSelectedCategory("ALL")}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
              selectedCategory === "ALL"
                ? "bg-amber-500 text-zinc-950 font-semibold"
                : "bg-zinc-900 text-zinc-400 hover:text-zinc-200 border border-zinc-800"
            }`}
          >
            Semua Unit ({boardUnits.length})
          </button>
          {categoryNames.map((catName) => {
            const sum = categorySummary[catName];
            return (
              <button
                key={catName}
                onClick={() => setSelectedCategory(catName)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                  selectedCategory === catName
                    ? "bg-amber-500 text-zinc-950 font-semibold"
                    : "bg-zinc-900 text-zinc-400 hover:text-zinc-200 border border-zinc-800"
                }`}
              >
                {catName} • {sum.available}/{sum.total} kosong
              </button>
            );
          })}
        </div>
      </div>

      {/* Grid Unit dengan Live Billing Real-Time */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {filteredUnits.map((unit) => {
          const st = STATUS_STYLE[unit.status] || STATUS_STYLE.MAINTENANCE;
          const isAvailable = unit.status === "AVAILABLE";
          const liveCalc = computeUnitLiveBilling(unit.billing, nowMs);

          return (
            <div
              key={unit.id}
              className={`p-5 rounded-xl bg-[#111114] border flex flex-col justify-between gap-4 ${
                unit.billing ? "border-amber-500/35" : "border-zinc-800/90"
              }`}
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="text-xs font-mono text-zinc-500 block">
                      {unit.kategori}
                    </span>
                    <h3 className="text-lg font-bold text-white tracking-tight mt-0.5">
                      {unit.kode}
                    </h3>
                  </div>
                  <span
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border text-[11px] font-medium ${st.badge}`}
                  >
                    <span className={`h-1.5 w-1.5 rounded-full ${st.dot}`} />
                    {st.label}
                  </span>
                </div>

                {/* Live Billing Ticker jika unit sedang OCCUPIED / PAUSED */}
                {unit.billing && liveCalc ? (
                  <div className="p-3 rounded-lg bg-zinc-900/90 border border-zinc-800 flex items-center justify-between">
                    <div>
                      <span className="text-[10px] font-mono uppercase text-zinc-500 block">
                        {unit.billing.status === "PAUSED"
                          ? "Durasi (Dijeda)"
                          : "Durasi Berjalan"}
                      </span>
                      <span className="text-base font-bold font-mono text-white">
                        {formatDuration(liveCalc.durasiDetik)}
                      </span>
                    </div>
                    <div className="text-right">
                      <span className="text-[10px] font-mono uppercase text-zinc-500 block">
                        Billing Aktif
                      </span>
                      <span className="text-base font-bold font-mono text-amber-400">
                        Rp {liveCalc.estimasiBiaya.toLocaleString("id-ID")}
                      </span>
                    </div>
                  </div>
                ) : unit.reservation ? (
                  <div className="p-3 rounded-lg bg-sky-500/5 border border-sky-500/20 text-xs text-sky-300">
                    Ditahan reservasi hingga{" "}
                    <span className="font-mono font-semibold">
                      {new Date(unit.reservation.holdUntil).toLocaleTimeString(
                        "id-ID",
                        {
                          hour: "2-digit",
                          minute: "2-digit",
                        }
                      )}
                    </span>
                  </div>
                ) : (
                  <div className="p-3 rounded-lg bg-zinc-900/40 border border-zinc-800/60 text-xs text-zinc-400">
                    Siap digunakan sekarang
                  </div>
                )}

                <div className="flex items-center justify-between pt-2 border-t border-zinc-800/80 text-xs">
                  <span className="font-mono font-semibold text-zinc-200">
                    Rp {Number(unit.tarifPerJam || 0).toLocaleString("id-ID")}
                    <span className="text-zinc-500 font-normal">/jam</span>
                  </span>

                  <button
                    type="button"
                    onClick={() => openReviewsModal(unit)}
                    className="inline-flex items-center gap-1 text-zinc-400 hover:text-amber-400 transition-colors cursor-pointer"
                  >
                    <Star className="w-3.5 h-3.5 text-amber-400 fill-amber-400" />
                    <span className="font-mono font-medium text-zinc-200">
                      {unit.ratingAvg !== null
                        ? Number(unit.ratingAvg).toFixed(1)
                        : "Baru"}
                    </span>
                    <span className="text-zinc-500">
                      ({unit.ratingCount || 0})
                    </span>
                  </button>
                </div>

                {unit.description && (
                  <p className="text-xs text-zinc-500 line-clamp-2 leading-relaxed">
                    {unit.description}
                  </p>
                )}
              </div>

              {/* Aksi Kartu */}
              <div className="flex items-center gap-2">
                {isMember && !isPublicView ? (
                  <button
                    type="button"
                    disabled={!isAvailable || Boolean(activeReservation)}
                    onClick={() => openBookingModal(unit)}
                    className="flex-1 h-9 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:bg-zinc-900 disabled:text-zinc-600 disabled:border disabled:border-zinc-800 text-zinc-950 font-semibold text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:cursor-not-allowed"
                  >
                    <CalendarClock className="w-3.5 h-3.5" />
                    {activeReservation
                      ? "Sudah Ada Reservasi"
                      : isAvailable
                      ? "Reservasi Unit"
                      : "Tidak Tersedia"}
                  </button>
                ) : (
                  <div className="flex-1 h-9 px-3 rounded-lg bg-zinc-900 border border-zinc-800 text-[11px] text-zinc-400 flex items-center justify-center">
                    {isAvailable
                      ? "Login member untuk reservasi"
                      : "Unit sedang digunakan"}
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => openReviewsModal(unit)}
                  title="Lihat Ulasan Unit"
                  className="h-9 px-3 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-400 hover:text-zinc-200 flex items-center justify-center transition-colors cursor-pointer"
                >
                  <MessageSquare className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Modal Form Reservasi */}
      {bookingUnit && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-xl bg-[#111114] border border-zinc-800 p-6 space-y-5">
            <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
              <div>
                <h3 className="text-base font-bold text-white">
                  Reservasi Unit {bookingUnit.kode}
                </h3>
                <p className="text-xs text-zinc-400">
                  {bookingUnit.kategori} • Rp{" "}
                  {Number(bookingUnit.tarifPerJam || 0).toLocaleString("id-ID")}
                  /jam
                </p>
              </div>
              <button
                onClick={() => setBookingUnit(null)}
                className="text-zinc-500 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateReservation} className="space-y-4">
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-zinc-300">
                  Rencana Jam Kedatangan
                </label>
                <input
                  type="datetime-local"
                  required
                  value={reservedFor}
                  onChange={(e) => setReservedFor(e.target.value)}
                  className="w-full h-10 px-3 rounded-lg bg-zinc-900 border border-zinc-800 text-sm text-zinc-100 focus:outline-none focus:border-amber-500"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-zinc-300">
                  Durasi Tahan Unit (Hold)
                </label>
                <select
                  value={holdMinutes}
                  onChange={(e) => setHoldMinutes(Number(e.target.value))}
                  className="w-full h-10 px-3 rounded-lg bg-zinc-900 border border-zinc-800 text-sm text-zinc-100 focus:outline-none focus:border-amber-500"
                >
                  <option value={15}>15 Menit (Standar)</option>
                  <option value={30}>30 Menit</option>
                  <option value={45}>45 Menit</option>
                  <option value={60}>60 Menit (Maksimal)</option>
                </select>
                <p className="text-[11px] text-zinc-500">
                  Jika melewati batas waktu hold dan belum check-in di kasir,
                  unit otomatis terbuka kembali.
                </p>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setBookingUnit(null)}
                  className="px-4 py-2 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-xs font-medium text-zinc-300 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={bookingLoading}
                  className="px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-zinc-950 font-semibold text-xs cursor-pointer"
                >
                  {bookingLoading ? "Memproses..." : "Konfirmasi Reservasi"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Ulasan Unit */}
      {reviewModalUnit && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="w-full max-w-lg rounded-xl bg-[#111114] border border-zinc-800 p-6 space-y-4 max-h-[85vh] flex flex-col">
            <div className="flex items-center justify-between border-b border-zinc-800 pb-3 shrink-0">
              <div>
                <h3 className="text-base font-bold text-white">
                  Ulasan Unit {reviewModalUnit.kode}
                </h3>
                <p className="text-xs text-zinc-400">
                  {reviewModalUnit.ratingAvg !== null
                    ? `Rata-rata ${Number(reviewModalUnit.ratingAvg).toFixed(
                        1
                      )} / 5.0`
                    : "Belum cukup ulasan untuk skor rata-rata"}{" "}
                  ({reviewModalUnit.ratingCount || 0} ulasan)
                </p>
              </div>
              <button
                onClick={() => setReviewModalUnit(null)}
                className="text-zinc-500 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="overflow-y-auto space-y-3 pr-1">
              {loadingReviews ? (
                <p className="text-xs text-zinc-500 py-8 text-center">
                  Memuat ulasan...
                </p>
              ) : unitReviews.length === 0 ? (
                <p className="text-xs text-zinc-500 py-8 text-center">
                  Belum ada ulasan untuk unit ini.
                </p>
              ) : (
                unitReviews.map((rev) => (
                  <div
                    key={rev.id}
                    className="p-3.5 rounded-lg bg-zinc-900/80 border border-zinc-800 space-y-2"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-zinc-200">
                        {rev.member?.name || "Member"}{" "}
                        <span className="font-mono text-[11px] text-zinc-500">
                          ({rev.member?.memberCode})
                        </span>
                      </span>
                      <span className="inline-flex items-center gap-1 text-xs font-mono text-amber-400">
                        <Star className="w-3.5 h-3.5 fill-amber-400" />
                        {rev.rating}/5
                      </span>
                    </div>
                    {Array.isArray(rev.tags) && rev.tags.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {rev.tags.map((t, idx) => (
                          <span
                            key={idx}
                            className="px-2 py-0.5 rounded bg-zinc-800 text-[11px] text-zinc-300"
                          >
                            {t}
                          </span>
                        ))}
                      </div>
                    )}
                    {rev.comment && (
                      <p className="text-xs text-zinc-400 leading-relaxed">
                        {rev.comment}
                      </p>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
