import { useState } from "react";
import { Search, Award, CheckCircle2, AlertCircle } from "lucide-react";
import api from "../../api/axios";

export default function QuestVerifyTab() {
  const [rewardCode, setRewardCode] = useState("");
  const [verifyData, setVerifyData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [claiming, setClaiming] = useState(false);
  const [feedback, setFeedback] = useState({ type: "", text: "" });

  const handleVerify = async (e) => {
    e.preventDefault();
    if (!rewardCode.trim()) return;
    setLoading(true);
    setVerifyData(null);
    setFeedback({ type: "", text: "" });
    try {
      const res = await api.post("/quests/verify-code", {
        rewardCode: rewardCode.trim().toUpperCase(),
      });
      setVerifyData(res.data.data);
    } catch (err) {
      setFeedback({
        type: "error",
        text:
          err.response?.data?.message ||
          "Kode hadiah tidak valid atau sudah pernah diklaim.",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleClaim = async () => {
    const codeToClaim =
      verifyData?.quest?.rewardCode || rewardCode.trim().toUpperCase();
    if (!codeToClaim) return;

    setClaiming(true);
    setFeedback({ type: "", text: "" });
    try {
      const res = await api.post("/quests/claim-code", {
        rewardCode: codeToClaim,
      });
      setFeedback({ type: "success", text: res.data.message });
      setVerifyData(null);
      setRewardCode("");
    } catch (err) {
      setFeedback({
        type: "error",
        text: err.response?.data?.message || "Gagal memproses klaim hadiah.",
      });
    } finally {
      setClaiming(false);
    }
  };

  return (
    <div className="max-w-xl space-y-5">
      <div className="p-6 rounded-xl bg-[#111114] border border-zinc-800 space-y-4">
        <div className="space-y-1">
          <h2 className="text-base font-bold text-white">
            Verifikasi & Klaim Kode Hadiah Quest
          </h2>
          <p className="text-xs text-zinc-400">
            Masukkan kode unik yang ditunjukkan member dari menu Quest & Hadiah.
            Setiap kode hanya berlaku 1x pakai.
          </p>
        </div>

        <form onSubmit={handleVerify} className="flex gap-2">
          <input
            type="text"
            required
            value={rewardCode}
            onChange={(e) => setRewardCode(e.target.value.toUpperCase())}
            placeholder="Contoh: QP-FIRST-QP-0003"
            className="flex-1 h-10 px-3.5 rounded-lg bg-zinc-900 border border-zinc-800 text-sm font-mono text-white placeholder:text-zinc-600 focus:outline-none focus:border-amber-500"
          />
          <button
            type="submit"
            disabled={loading}
            className="h-10 px-4 rounded-lg bg-amber-500 hover:bg-amber-400 text-zinc-950 font-semibold text-xs flex items-center gap-1.5 cursor-pointer"
          >
            <Search className="w-3.5 h-3.5" />
            {loading ? "Mengecek..." : "Cek Kode"}
          </button>
        </form>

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

        {verifyData && (
          <div className="p-4 rounded-xl bg-zinc-900 border border-amber-500/40 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-1">
                <span className="text-[11px] font-mono text-emerald-400 font-semibold">
                  KODE VALID • SIAP DIKLAIM
                </span>
                <h3 className="text-base font-bold text-white">
                  {verifyData.quest?.judul}
                </h3>
                <p className="text-xs text-zinc-400">
                  Member:{" "}
                  <span className="text-zinc-200 font-semibold">
                    {verifyData.member?.name}
                  </span>{" "}
                  <span className="font-mono text-amber-400">
                    ({verifyData.member?.memberCode})
                  </span>
                </p>
              </div>
              <Award className="w-6 h-6 text-amber-400 shrink-0" />
            </div>

            <div className="p-3 rounded-lg bg-[#111114] border border-zinc-800 text-xs">
              <span className="text-zinc-500 block">
                Hadiah untuk Diberikan ke Member:
              </span>
              <span className="text-sm font-bold text-amber-400 mt-0.5 block">
                {verifyData.quest?.reward}
              </span>
            </div>

            <button
              type="button"
              disabled={claiming}
              onClick={handleClaim}
              className="w-full h-10 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-semibold text-xs cursor-pointer"
            >
              {claiming
                ? "Memproses Klaim..."
                : "Tandai Sudah Diklaim (Hanguskan Kode)"}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
