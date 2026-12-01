import { useState, useEffect } from "react";
import { Star, X, CheckCircle2 } from "lucide-react";
import api from "../../api/axios";

const QUICK_TAGS = [
  "Stik Responsif",
  "Layar Jernih",
  "AC Dingin",
  "Ruangan Bersih",
  "Audio Mantap",
];

export default function HistoryTab({ onReviewSubmitted }) {
  const [historyData, setHistoryData] = useState(null);
  const [loading, setLoading] = useState(true);

  // Modal Form Ulasan
  const [reviewSession, setReviewSession] = useState(null);
  const [rating, setRating] = useState(5);
  const [selectedTags, setSelectedTags] = useState([]);
  const [comment, setComment] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const fetchHistory = async () => {
    try {
      const res = await api.get("/reviews/my-sessions");
      setHistoryData(res.data);
    } catch (err) {
      console.error("Gagal memuat riwayat sesi:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchHistory();
  }, []);

  const toggleTag = (tag) => {
    setSelectedTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    );
  };

  const handleSubmitReview = async (e) => {
    e.preventDefault();
    if (!reviewSession) return;
    setSubmitting(true);
    setError("");
    try {
      await api.post("/reviews", {
        sessionId: reviewSession.id,
        rating,
        tags: selectedTags,
        comment: comment.trim() || undefined,
      });
      setReviewSession(null);
      setRating(5);
      setSelectedTags([]);
      setComment("");
      await fetchHistory();
      if (onReviewSubmitted) onReviewSubmitted();
    } catch (err) {
      setError(err.response?.data?.message || "Gagal mengirim ulasan.");
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="py-16 text-center text-sm text-zinc-500">
        Memuat riwayat bermain...
      </div>
    );
  }

  const sessions = historyData?.data || [];
  const stats = historyData?.stats || { totalSesi: 0, totalJamBermain: 0 };

  return (
    <div className="space-y-6">
      {/* Statistik Singkat */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
        <div className="p-4 rounded-xl bg-[#111114] border border-zinc-800">
          <span className="text-[11px] uppercase tracking-wider text-zinc-500 block">
            Total Sesi
          </span>
          <span className="text-xl font-bold font-mono text-white mt-1 block">
            {stats.totalSesi}x
          </span>
        </div>
        <div className="p-4 rounded-xl bg-[#111114] border border-zinc-800">
          <span className="text-[11px] uppercase tracking-wider text-zinc-500 block">
            Akumulasi Main
          </span>
          <span className="text-xl font-bold font-mono text-amber-400 mt-1 block">
            {stats.totalJamBermain} Jam
          </span>
        </div>
      </div>

      {/* Daftar Riwayat Sesi */}
      {sessions.length === 0 ? (
        <div className="p-10 rounded-xl bg-[#111114] border border-zinc-800 text-center text-xs text-zinc-500">
          Belum ada riwayat sesi bermain. Mulai sesi pertamamu di kasir untuk
          membuka quest!
        </div>
      ) : (
        <div className="space-y-3">
          {sessions.map((s) => {
            const menit = Math.max(1, Math.round((s.durasiDetik || 0) / 60));
            const canReview = s.status === "COMPLETED" && !s.unitReview;

            return (
              <div
                key={s.id}
                className="p-4 sm:p-5 rounded-xl bg-[#111114] border border-zinc-800/90 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-bold text-white">
                      Unit {s.unit?.kode} ({s.unit?.category?.nama})
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-mono font-semibold ${
                        s.paymentStatus === "PAID"
                          ? "bg-emerald-500/10 text-emerald-400"
                          : "bg-amber-500/10 text-amber-400"
                      }`}
                    >
                      {s.paymentStatus === "PAID" ? "LUNAS" : s.paymentStatus}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-3 text-xs text-zinc-400">
                    <span>
                      {new Date(s.startedAt).toLocaleDateString("id-ID", {
                        day: "2-digit",
                        month: "short",
                        year: "numeric",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </span>
                    <span>•</span>
                    <span className="font-mono">Durasi: {menit} menit</span>
                    <span>•</span>
                    <span className="font-mono text-zinc-200">
                      Rp {Number(s.totalBiaya || 0).toLocaleString("id-ID")}
                    </span>
                  </div>
                </div>

                <div className="shrink-0">
                  {s.unitReview ? (
                    <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-xs text-zinc-300">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                      <span>Diulas ({s.unitReview.rating}/5)</span>
                    </div>
                  ) : canReview ? (
                    <button
                      type="button"
                      onClick={() => {
                        setReviewSession(s);
                        setRating(5);
                        setSelectedTags([]);
                        setComment("");
                        setError("");
                      }}
                      className="px-3.5 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-zinc-950 font-semibold text-xs flex items-center gap-1.5 cursor-pointer"
                    >
                      <Star className="w-3.5 h-3.5" />
                      Beri Ulasan
                    </button>
                  ) : (
                    <span className="text-xs font-mono text-zinc-500">
                      {s.status}
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Modal Beri Ulasan */}
      {reviewSession && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-xl bg-[#111114] border border-zinc-800 p-6 space-y-5">
            <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
              <div>
                <h3 className="text-base font-bold text-white">
                  Ulas Unit {reviewSession.unit?.kode}
                </h3>
                <p className="text-xs text-zinc-400">
                  Ulasanmu membantu menjaga kualitas perangkat dan menghitung
                  progres quest.
                </p>
              </div>
              <button
                onClick={() => setReviewSession(null)}
                className="text-zinc-500 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {error && (
              <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/30 text-red-300 text-xs">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmitReview} className="space-y-4">
              {/* Pilihan Bintang */}
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-zinc-300">
                  Rating Kondisi Unit
                </label>
                <div className="flex items-center gap-2">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      onClick={() => setRating(star)}
                      className="p-2 rounded-lg bg-zinc-900 border border-zinc-800 hover:border-amber-500/50 cursor-pointer"
                    >
                      <Star
                        className={`w-5 h-5 ${
                          star <= rating
                            ? "text-amber-400 fill-amber-400"
                            : "text-zinc-600"
                        }`}
                      />
                    </button>
                  ))}
                </div>
              </div>

              {/* Quick Tags */}
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-zinc-300">
                  Sorotan Cepat
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {QUICK_TAGS.map((tag) => {
                    const active = selectedTags.includes(tag);
                    return (
                      <button
                        key={tag}
                        type="button"
                        onClick={() => toggleTag(tag)}
                        className={`px-2.5 py-1 rounded-md text-xs transition-colors cursor-pointer ${
                          active
                            ? "bg-amber-500/20 border border-amber-500/50 text-amber-300"
                            : "bg-zinc-900 border border-zinc-800 text-zinc-400 hover:text-zinc-200"
                        }`}
                      >
                        {tag}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Komentar */}
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-zinc-300">
                  Komentar Tambahan (Opsional)
                </label>
                <textarea
                  rows={3}
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  placeholder="Tulis pengalaman bermainmu di unit ini..."
                  className="w-full p-3 rounded-lg bg-zinc-900 border border-zinc-800 text-xs text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:border-amber-500"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setReviewSession(null)}
                  className="px-4 py-2 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-xs font-medium text-zinc-300 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-zinc-950 font-semibold text-xs cursor-pointer"
                >
                  {submitting ? "Menyimpan..." : "Kirim Ulasan"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
