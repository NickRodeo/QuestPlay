import { useState, useEffect } from "react";
import api from "../../api/axios";

export default function FinanceAuditTab() {
  const [payments, setPayments] = useState([]);
  const [totalPemasukan, setTotalPemasukan] = useState(0);
  const [shifts, setShifts] = useState([]);
  const [filterMetode, setFilterMetode] = useState("");
  const [loading, setLoading] = useState(true);

  const fetchAuditData = async () => {
    try {
      const query = filterMetode ? `?metode=${filterMetode}` : "";
      const [payRes, shiftRes] = await Promise.all([
        api.get(`/payments${query}`),
        api.get("/shifts"),
      ]);
      setPayments(payRes.data.data || []);
      setTotalPemasukan(payRes.data.totalPemasukan || 0);
      setShifts(shiftRes.data.data || []);
    } catch (err) {
      console.error("Gagal memuat laporan admin:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAuditData();
  }, [filterMetode]);

  if (loading) {
    return (
      <div className="py-16 text-center text-sm text-zinc-500">
        Memuat laporan keuangan & shift...
      </div>
    );
  }

  const totalCash = payments
    .filter((p) => p.status === "PAID" && p.metode === "CASH")
    .reduce((s, p) => s + p.jumlah, 0);
  const totalGateway = payments
    .filter((p) => p.status === "PAID" && p.metode !== "CASH")
    .reduce((s, p) => s + p.jumlah, 0);

  return (
    <div className="space-y-8">
      {/* Metrik Ringkasan Keuangan */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="p-5 rounded-xl bg-[#111114] border border-zinc-800">
          <span className="text-[11px] font-mono uppercase text-zinc-500 block">
            Total Pemasukan Tercatat
          </span>
          <span className="text-2xl font-bold font-mono text-amber-400 mt-1 block">
            Rp {Number(totalPemasukan).toLocaleString("id-ID")}
          </span>
        </div>
        <div className="p-5 rounded-xl bg-[#111114] border border-zinc-800">
          <span className="text-[11px] font-mono uppercase text-zinc-500 block">
            Pemasukan Tunai (Cash)
          </span>
          <span className="text-2xl font-bold font-mono text-white mt-1 block">
            Rp {Number(totalCash).toLocaleString("id-ID")}
          </span>
        </div>
        <div className="p-5 rounded-xl bg-[#111114] border border-zinc-800">
          <span className="text-[11px] font-mono uppercase text-zinc-500 block">
            Pemasukan Non-Tunai (QRIS)
          </span>
          <span className="text-2xl font-bold font-mono text-sky-400 mt-1 block">
            Rp {Number(totalGateway).toLocaleString("id-ID")}
          </span>
        </div>
      </div>

      {/* Tabel Audit Shift Kasir */}
      <section className="space-y-3">
        <h2 className="text-sm font-bold text-white">
          Audit Pergantian Shift Kasir
        </h2>
        <div className="overflow-x-auto rounded-xl border border-zinc-800 bg-[#111114]">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-zinc-800 text-zinc-400 font-mono uppercase text-[11px]">
              <tr>
                <th className="py-3 px-4">Petugas</th>
                <th className="py-3 px-4">Waktu Buka</th>
                <th className="py-3 px-4">Kas Awal</th>
                <th className="py-3 px-4">Kas Akhir</th>
                <th className="py-3 px-4">Selisih</th>
                <th className="py-3 px-4">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-800/80">
              {shifts.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-zinc-500">
                    Belum ada catatan shift.
                  </td>
                </tr>
              ) : (
                shifts.map((s) => (
                  <tr key={s.id} className="hover:bg-zinc-900/50">
                    <td className="py-3 px-4 font-semibold text-zinc-200">
                      {s.staff?.name}
                    </td>
                    <td className="py-3 px-4 font-mono text-zinc-400">
                      {new Date(s.openedAt).toLocaleString("id-ID", {
                        day: "2-digit",
                        month: "short",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </td>
                    <td className="py-3 px-4 font-mono text-zinc-300">
                      Rp {Number(s.kasAwal).toLocaleString("id-ID")}
                    </td>
                    <td className="py-3 px-4 font-mono text-zinc-300">
                      {s.closedAt
                        ? `Rp ${Number(s.kasAkhir).toLocaleString("id-ID")}`
                        : "-"}
                    </td>
                    <td className="py-3 px-4 font-mono font-semibold">
                      {s.closedAt ? (
                        <span
                          className={
                            s.selisih === 0
                              ? "text-emerald-400"
                              : s.selisih > 0
                              ? "text-sky-400"
                              : "text-red-400"
                          }
                        >
                          {s.selisih > 0 ? "+" : ""}
                          Rp {Number(s.selisih).toLocaleString("id-ID")}
                        </span>
                      ) : (
                        "-"
                      )}
                    </td>
                    <td className="py-3 px-4 font-mono">
                      {s.closedAt ? (
                        <span className="text-zinc-500">DITUTUP</span>
                      ) : (
                        <span className="text-amber-400">AKTIF</span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Tabel Riwayat Transaksi Pembayaran */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-white">
            Riwayat Pembayaran Terbaru
          </h2>
          <div className="flex items-center gap-1.5">
            {[
              { key: "", label: "Semua" },
              { key: "CASH", label: "Tunai (Cash)" },
              { key: "GATEWAY", label: "QRIS / Gateway" },
            ].map((f) => (
              <button
                key={f.key}
                type="button"
                onClick={() => setFilterMetode(f.key)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer ${
                  filterMetode === f.key
                    ? "bg-amber-500 text-zinc-950 font-semibold"
                    : "bg-zinc-900 border border-zinc-800 text-zinc-400"
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto rounded-xl border border-zinc-800 bg-[#111114]">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-zinc-800 text-zinc-400 font-mono uppercase text-[11px]">
              <tr>
                <th className="py-3 px-4">ID</th>
                <th className="py-3 px-4">Waktu</th>
                <th className="py-3 px-4">Jenis Tagihan</th>
                <th className="py-3 px-4">Metode</th>
                <th className="py-3 px-4">Nominal</th>
                <th className="py-3 px-4">Referensi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-800/80">
              {payments.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-zinc-500">
                    Belum ada transaksi pembayaran.
                  </td>
                </tr>
              ) : (
                payments.map((p) => (
                  <tr key={p.id} className="hover:bg-zinc-900/50">
                    <td className="py-3 px-4 font-mono text-zinc-500">
                      #{p.id}
                    </td>
                    <td className="py-3 px-4 font-mono text-zinc-400">
                      {new Date(p.createdAt).toLocaleString("id-ID", {
                        day: "2-digit",
                        month: "short",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </td>
                    <td className="py-3 px-4 font-mono text-zinc-200">
                      {p.payableType} #{p.payableId}
                    </td>
                    <td className="py-3 px-4 font-mono">
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-semibold ${
                          p.metode === "CASH"
                            ? "bg-emerald-500/10 text-emerald-400"
                            : "bg-sky-500/10 text-sky-400"
                        }`}
                      >
                        {p.metode}
                      </span>
                    </td>
                    <td className="py-3 px-4 font-mono font-semibold text-white">
                      Rp {Number(p.jumlah).toLocaleString("id-ID")}
                    </td>
                    <td className="py-3 px-4 font-mono text-zinc-500">
                      {p.gatewayRef || "-"}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
