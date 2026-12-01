import { useState, useEffect } from "react";
import { Copy, Check, Clock, Award } from "lucide-react";
import api from "../../api/axios";

export default function QuestsTab() {
  const [questData, setQuestData] = useState(null);
  const [filterType, setFilterType] = useState("ALL");
  const [copiedCode, setCopiedCode] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchQuests = async () => {
      try {
        const res = await api.get("/quests/my");
        setQuestData(res.data);
      } catch (err) {
        console.error("Gagal memuat quests:", err);
      } finally {
        setLoading(false);
      }
    };
    fetchQuests();
  }, []);

  const handleCopy = (code) => {
    navigator.clipboard.writeText(code);
    setCopiedCode(code);
    setTimeout(() => setCopiedCode(""), 2000);
  };

  if (loading) {
    return (
      <div className="py-16 text-center text-sm text-zinc-500">
        Memuat progres quest...
      </div>
    );
  }

  if (!questData) {
    return (
      <div className="py-16 text-center text-sm text-red-400">
        Gagal memuat data quest.
      </div>
    );
  }

  const { season, summary, data: quests } = questData;
  const filteredQuests =
    filterType === "ALL" ? quests : quests.filter((q) => q.tipe === filterType);

  return (
    <div className="space-y-6">
      {/* Header Ringkasan Season */}
      <div className="p-5 rounded-xl bg-[#111114] border border-zinc-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs font-mono text-amber-400">
            <span>SEASON {season?.periode}</span>
            <span className="text-zinc-600">•</span>
            <span className="inline-flex items-center gap-1 text-zinc-400">
              <Clock className="w-3.5 h-3.5" />
              Reset quest bulanan dalam {season?.resetDalamHari} hari
            </span>
          </div>
          <h2 className="text-lg font-bold text-white">
            Papan Misi & Hadiah Member
          </h2>
          <p className="text-xs text-zinc-400">
            Selesaikan misi dari transaksi bermain, reservasi, jajan F&B, dan
            ulasan untuk membuka kode hadiah.
          </p>
        </div>

        <div className="flex items-center gap-4 border-t sm:border-t-0 pt-3 sm:pt-0 border-zinc-800 shrink-0">
          <div>
            <span className="text-[11px] uppercase tracking-wider text-zinc-500 block">
              Selesai
            </span>
            <span className="text-xl font-bold font-mono text-white">
              {summary?.questSelesai}
            </span>
          </div>
          <div className="h-8 w-px bg-zinc-800" />
          <div>
            <span className="text-[11px] uppercase tracking-wider text-zinc-500 block">
              Diklaim
            </span>
            <span className="text-xl font-bold font-mono text-emerald-400">
              {summary?.questDiklaim}
            </span>
          </div>
        </div>
      </div>

      {/* Filter Tipe Quest */}
      <div className="flex items-center gap-2">
        {[
          { key: "ALL", label: `Semua (${quests.length})` },
          { key: "BULANAN", label: "Misi Bulanan" },
          { key: "PERMANEN", label: "Milestone Permanen" },
        ].map((tab) => (
          <button
            key={tab.key}
            onClick={() => setFilterType(tab.key)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
              filterType === tab.key
                ? "bg-amber-500 text-zinc-950 font-semibold"
                : "bg-zinc-900 text-zinc-400 hover:text-zinc-200 border border-zinc-800"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Daftar Quest */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {filteredQuests.map((quest) => {
          const pct = Math.min(
            Math.round((quest.progress / quest.target) * 100),
            100
          );

          return (
            <div
              key={quest.id}
              className={`p-5 rounded-xl bg-[#111114] border flex flex-col justify-between gap-4 ${
                quest.isClaimed
                  ? "border-zinc-800/70 opacity-80"
                  : quest.isCompleted
                  ? "border-amber-500/40"
                  : "border-zinc-800/90"
              }`}
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-mono font-semibold ${
                          quest.tipe === "PERMANEN"
                            ? "bg-sky-500/10 text-sky-400 border border-sky-500/20"
                            : "bg-zinc-800 text-zinc-300"
                        }`}
                      >
                        {quest.tipe}
                      </span>
                      {quest.isClaimed ? (
                        <span className="text-[11px] font-medium text-zinc-500">
                          Sudah Diklaim
                        </span>
                      ) : quest.isCompleted ? (
                        <span className="text-[11px] font-semibold text-emerald-400">
                          Siap Diklaim
                        </span>
                      ) : null}
                    </div>
                    <h3 className="text-base font-bold text-white">
                      {quest.judul}
                    </h3>
                  </div>

                  <span className="text-xs font-mono font-semibold text-zinc-300 shrink-0">
                    {quest.satuan === "rupiah"
                      ? `Rp ${quest.progress.toLocaleString(
                          "id-ID"
                        )} / ${quest.target.toLocaleString("id-ID")}`
                      : `${quest.progress} / ${quest.target} ${quest.satuan}`}
                  </span>
                </div>

                <p className="text-xs text-zinc-400 leading-relaxed">
                  {quest.deskripsi}
                </p>

                {/* Progress Bar */}
                <div className="w-full h-1.5 rounded-full bg-zinc-900 overflow-hidden">
                  <div
                    className={`h-full transition-all duration-300 ${
                      quest.isClaimed
                        ? "bg-zinc-600"
                        : quest.isCompleted
                        ? "bg-emerald-500"
                        : "bg-amber-500"
                    }`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>

              {/* Footer Hadiah & Kode */}
              <div className="pt-3 border-t border-zinc-800/80 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <div className="flex items-center gap-2 text-xs text-zinc-300">
                  <Award className="w-4 h-4 text-amber-400 shrink-0" />
                  <span className="font-medium">{quest.reward}</span>
                </div>

                {quest.isCompleted && quest.rewardCode ? (
                  quest.isClaimed ? (
                    <span className="px-2.5 py-1 rounded bg-zinc-900 border border-zinc-800 text-[11px] font-mono text-zinc-500 line-through self-start sm:self-auto">
                      {quest.rewardCode}
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleCopy(quest.rewardCode)}
                      className="px-2.5 py-1.5 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/30 text-amber-300 text-xs font-mono font-semibold flex items-center gap-1.5 self-start sm:self-auto transition-colors cursor-pointer"
                    >
                      <span>{quest.rewardCode}</span>
                      {copiedCode === quest.rewardCode ? (
                        <Check className="w-3.5 h-3.5 text-emerald-400" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                    </button>
                  )
                ) : (
                  <span className="text-[11px] font-mono text-zinc-600">
                    Terkunci
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
