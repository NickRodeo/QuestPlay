import { useState, useEffect } from "react";
import { UserCheck, XCircle, CheckCircle2, AlertCircle } from "lucide-react";
import api from "../../api/axios";

export default function ReservationsTab() {
  const [reservations, setReservations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState({ type: "", text: "" });

  const fetchReservations = async () => {
    try {
      const res = await api.get("/reservations?status=ACTIVE");
      setReservations(res.data.data || []);
    } catch (err) {
      console.error("Gagal memuat reservasi:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReservations();
  }, []);

  const handleCheckin = async (id) => {
    try {
      const res = await api.post(`/reservations/${id}/checkin`);
      setFeedback({ type: "success", text: res.data.message });
      await fetchReservations();
    } catch (err) {
      setFeedback({
        type: "error",
        text: err.response?.data?.message || "Gagal check-in reservasi.",
      });
    }
  };

  const handleCancel = async (id) => {
    if (!window.confirm("Batalkan reservasi member ini?")) return;
    try {
      const res = await api.patch(`/reservations/${id}/cancel`);
      setFeedback({ type: "success", text: res.data.message });
      await fetchReservations();
    } catch (err) {
      setFeedback({
        type: "error",
        text: err.response?.data?.message || "Gagal membatalkan reservasi.",
      });
    }
  };

  if (loading) {
    return (
      <div className="py-16 text-center text-sm text-zinc-500">
        Memuat daftar reservasi...
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {feedback.text && (
        <div
          className={`p-3.5 rounded-lg border text-xs flex items-center gap-2 ${
            feedback.type === "success"
              ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-300"
              : "bg-red-500/10 border-red-500/30 text-red-300"
          }`}
        >
          {feedback.type === "success" ? (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      {reservations.length === 0 ? (
        <div className="p-10 rounded-xl bg-[#111114] border border-zinc-800 text-center text-xs text-zinc-500">
          Tidak ada reservasi aktif saat ini.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {reservations.map((r) => (
            <div
              key={r.id}
              className="p-5 rounded-xl bg-[#111114] border border-zinc-800 flex flex-col justify-between gap-4"
            >
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-mono text-sky-400 font-semibold">
                    UNIT {r.unit?.kode} ({r.unit?.category?.nama})
                  </span>
                  <span className="text-xs font-mono text-zinc-400">
                    Hold s/d{" "}
                    {new Date(r.holdUntil).toLocaleTimeString("id-ID", {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </span>
                </div>
                <h3 className="text-base font-bold text-white">
                  {r.member?.name}{" "}
                  <span className="text-xs font-mono text-amber-400">
                    ({r.member?.memberCode})
                  </span>
                </h3>
                <p className="text-xs text-zinc-400">
                  Jadwal datang:{" "}
                  {new Date(r.reservedFor).toLocaleString("id-ID", {
                    day: "2-digit",
                    month: "short",
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </p>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleCheckin(r.id)}
                  className="flex-1 h-9 rounded-lg bg-amber-500 hover:bg-amber-400 text-zinc-950 font-semibold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <UserCheck className="w-3.5 h-3.5" />
                  Check-in & Mulai Timer
                </button>
                <button
                  type="button"
                  onClick={() => handleCancel(r.id)}
                  className="h-9 px-3 rounded-lg bg-zinc-900 hover:bg-red-500/15 border border-zinc-800 text-zinc-400 hover:text-red-300 flex items-center justify-center cursor-pointer"
                >
                  <XCircle className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
