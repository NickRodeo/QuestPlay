import { useState } from "react";
import { Wallet, Lock, Unlock, X, CheckCircle2 } from "lucide-react";
import api from "../../api/axios";

export default function ShiftHeaderBar({ currentShift, onShiftChange }) {
  const [openModal, setOpenModal] = useState(false);
  const [kasAwal, setKasAwal] = useState("200000");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const [closeModal, setCloseModal] = useState(false);
  const [kasAkhir, setKasAkhir] = useState("");
  const [closeRekap, setCloseRekap] = useState(null);

  const handleOpenShift = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setError("");
    try {
      const res = await api.post("/shifts/open", { kasAwal: Number(kasAwal) });
      onShiftChange(res.data.data);
      setOpenModal(false);
    } catch (err) {
      setError(err.response?.data?.message || "Gagal membuka shift.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleCloseShift = async (e) => {
    e.preventDefault();
    if (!currentShift) return;
    setSubmitting(true);
    setError("");
    try {
      const res = await api.post(`/shifts/${currentShift.id}/close`, {
        kasAkhir: Number(kasAkhir),
      });
      setCloseRekap(res.data.rekap);
      onShiftChange(null);
    } catch (err) {
      setError(err.response?.data?.message || "Gagal menutup shift.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <div className="bg-[#111114] border-b border-zinc-800/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs">
          {currentShift ? (
            <div className="flex flex-wrap items-center gap-3">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-emerald-500/10 border border-emerald-500/25 text-emerald-400 font-mono font-semibold text-[11px]">
                <Unlock className="w-3.5 h-3.5" />
                SHIFT AKTIF
              </span>
              <span className="text-zinc-400">
                Buka pukul{" "}
                <span className="font-mono text-zinc-200">
                  {new Date(currentShift.openedAt).toLocaleTimeString("id-ID", {
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </span>
              </span>
              <span className="text-zinc-600">•</span>
              <span className="text-zinc-400">
                Kas Awal Laci:{" "}
                <span className="font-mono font-semibold text-white">
                  Rp {Number(currentShift.kasAwal).toLocaleString("id-ID")}
                </span>
              </span>
            </div>
          ) : (
            <div className="flex items-center gap-2 text-amber-400 font-medium">
              <Wallet className="w-4 h-4 shrink-0" />
              <span>
                Shift kasir belum dibuka — operasional transaksi terkunci sampai
                kamu membuka shift.
              </span>
            </div>
          )}

          <div>
            {currentShift ? (
              <button
                type="button"
                onClick={() => {
                  setKasAkhir("");
                  setCloseRekap(null);
                  setError("");
                  setCloseModal(true);
                }}
                className="px-3 py-1.5 rounded-lg bg-zinc-900 hover:bg-red-500/15 border border-zinc-700 hover:border-red-500/40 text-zinc-200 hover:text-red-300 font-medium flex items-center gap-1.5 cursor-pointer"
              >
                <Lock className="w-3.5 h-3.5" />
                Tutup Shift
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setError("");
                  setOpenModal(true);
                }}
                className="px-3.5 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-zinc-950 font-semibold flex items-center gap-1.5 cursor-pointer"
              >
                <Unlock className="w-3.5 h-3.5" />
                Buka Shift Kasir
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Modal Buka Shift */}
      {openModal && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-xl bg-[#111114] border border-zinc-800 p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
              <h3 className="text-base font-bold text-white">
                Buka Shift Kasir
              </h3>
              <button
                onClick={() => setOpenModal(false)}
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
            <form onSubmit={handleOpenShift} className="space-y-4">
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-zinc-300">
                  Modal Kas Awal di Laci (Rp)
                </label>
                <input
                  type="number"
                  min={0}
                  step={1000}
                  required
                  value={kasAwal}
                  onChange={(e) => setKasAwal(e.target.value)}
                  className="w-full h-10 px-3 rounded-lg bg-zinc-900 border border-zinc-800 text-sm font-mono text-white focus:outline-none focus:border-amber-500"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setOpenModal(false)}
                  className="px-4 py-2 rounded-lg bg-zinc-900 border border-zinc-800 text-xs text-zinc-300 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-zinc-950 font-semibold text-xs cursor-pointer"
                >
                  {submitting ? "Menyimpan..." : "Mulai Shift"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Tutup Shift & Rekonsiliasi */}
      {closeModal && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-xl bg-[#111114] border border-zinc-800 p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
              <h3 className="text-base font-bold text-white">
                Tutup & Rekonsiliasi Shift
              </h3>
              <button
                onClick={() => setCloseModal(false)}
                className="text-zinc-500 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {closeRekap ? (
              <div className="space-y-4">
                <div className="p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>Shift berhasil ditutup dan direkonsiliasi.</span>
                </div>
                <div className="p-4 rounded-lg bg-zinc-900 border border-zinc-800 space-y-2 text-xs">
                  <div className="flex justify-between">
                    <span className="text-zinc-400">Kas Awal Laci</span>
                    <span className="font-mono text-zinc-200">
                      Rp {closeRekap.kasAwal.toLocaleString("id-ID")}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-zinc-400">
                      Pemasukan Tunai (Cash)
                    </span>
                    <span className="font-mono text-zinc-200">
                      Rp {closeRekap.totalTunaiSistem.toLocaleString("id-ID")}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-zinc-400">
                      Pemasukan Non-Tunai (QRIS/Gateway)
                    </span>
                    <span className="font-mono text-sky-400">
                      Rp{" "}
                      {closeRekap.totalNonTunaiSistem.toLocaleString("id-ID")}
                    </span>
                  </div>
                  <div className="flex justify-between pt-2 border-t border-zinc-800">
                    <span className="text-zinc-300 font-medium">
                      Ekspektasi Kas Laci
                    </span>
                    <span className="font-mono font-semibold text-white">
                      Rp {closeRekap.ekspektasiKasLaci.toLocaleString("id-ID")}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-zinc-300 font-medium">
                      Kas Fisik Dihitung
                    </span>
                    <span className="font-mono font-semibold text-white">
                      Rp {closeRekap.kasAkhir.toLocaleString("id-ID")}
                    </span>
                  </div>
                  <div className="flex justify-between pt-2 border-t border-zinc-800">
                    <span className="text-zinc-300 font-semibold">
                      Selisih Kas
                    </span>
                    <span
                      className={`font-mono font-bold ${
                        closeRekap.selisih === 0
                          ? "text-emerald-400"
                          : closeRekap.selisih > 0
                          ? "text-sky-400"
                          : "text-red-400"
                      }`}
                    >
                      {closeRekap.selisih > 0 ? "+" : ""}
                      Rp {closeRekap.selisih.toLocaleString("id-ID")}
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setCloseModal(false)}
                  className="w-full h-9 rounded-lg bg-amber-500 text-zinc-950 font-semibold text-xs cursor-pointer"
                >
                  Selesai
                </button>
              </div>
            ) : (
              <form onSubmit={handleCloseShift} className="space-y-4">
                {error && (
                  <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/30 text-red-300 text-xs">
                    {error}
                  </div>
                )}
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-zinc-300">
                    Total Uang Tunai Fisik di Laci Sekarang (Rp)
                  </label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={kasAkhir}
                    onChange={(e) => setKasAkhir(e.target.value)}
                    placeholder="Hitung seluruh uang tunai di laci..."
                    className="w-full h-10 px-3 rounded-lg bg-zinc-900 border border-zinc-800 text-sm font-mono text-white focus:outline-none focus:border-amber-500"
                  />
                </div>
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setCloseModal(false)}
                    className="px-4 py-2 rounded-lg bg-zinc-900 border border-zinc-800 text-xs text-zinc-300 cursor-pointer"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="px-4 py-2 rounded-lg bg-red-500 hover:bg-red-400 text-white font-semibold text-xs cursor-pointer"
                  >
                    {submitting
                      ? "Menghitung..."
                      : "Tutup Shift & Hitung Selisih"}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </>
  );
}
