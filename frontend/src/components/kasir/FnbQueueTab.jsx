import { useState, useEffect } from "react";
import {
  ChefHat,
  CheckCircle2,
  CreditCard,
  AlertCircle,
  XCircle,
  X,
  Award,
} from "lucide-react";
import api from "../../api/axios";

export default function FnbQueueTab({ hasActiveShift }) {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState({ type: "", text: "" });

  // Modal Pelunasan Order F&B Mandiri + Kupon Quest Member
  const [payOrder, setPayOrder] = useState(null);
  const [payMethod, setPayMethod] = useState("CASH");
  const [memberCoupons, setMemberCoupons] = useState([]);
  const [selectedCoupons, setSelectedCoupons] = useState([]);
  const [loadingCoupons, setLoadingCoupons] = useState(false);
  const [submittingPay, setSubmittingPay] = useState(false);

  const fetchQueue = async () => {
    try {
      const res = await api.get("/fnb/orders/queue");
      setOrders(res.data.data || []);
    } catch (err) {
      console.error("Gagal memuat antrean F&B:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchQueue();
  }, []);

  const handleUpdateStatus = async (orderId, status) => {
    if (!hasActiveShift) {
      setFeedback({
        type: "error",
        text: "Buka shift kasir terlebih dahulu sebelum memproses pesanan F&B.",
      });
      return;
    }
    if (
      status === "CANCELLED" &&
      !window.confirm("Batalkan pesanan ini dan kembalikan stok produk?")
    ) {
      return;
    }
    try {
      const res = await api.patch(`/fnb/orders/${orderId}/status`, { status });
      setFeedback({
        type: "success",
        text: res.data.message || `Status pesanan diubah ke ${status}.`,
      });
      await fetchQueue();
    } catch (err) {
      setFeedback({
        type: "error",
        text:
          err.response?.data?.message || "Gagal memperbarui status pesanan.",
      });
    }
  };

  const openFnbPaymentModal = async (order) => {
    if (!hasActiveShift) {
      setFeedback({
        type: "error",
        text: "Buka shift kasir terlebih dahulu sebelum menerima pembayaran.",
      });
      return;
    }
    setPayOrder(order);
    setPayMethod("CASH");
    setMemberCoupons([]);
    setSelectedCoupons([]);

    if (order.customerId) {
      setLoadingCoupons(true);
      try {
        const res = await api.get(
          `/quests/member/${order.customerId}/available`
        );
        // Hanya tampilkan kupon FREE_SNACK dan DISCOUNT untuk order F&B
        const applicable = (res.data.data || []).filter((c) =>
          ["FREE_SNACK", "DISCOUNT"].includes(c.rewardType)
        );
        setMemberCoupons(applicable);
      } catch (err) {
        console.error("Gagal memuat kupon member:", err);
      } finally {
        setLoadingCoupons(false);
      }
    }
  };

  const toggleFnbCoupon = (rewardCode) => {
    setSelectedCoupons((prev) =>
      prev.includes(rewardCode)
        ? prev.filter((c) => c !== rewardCode)
        : [...prev, rewardCode]
    );
  };

  const computeFnbDiscount = () => {
    if (!payOrder) return 0;
    let rem = payOrder.total || 0;
    let discount = 0;
    for (const c of memberCoupons.filter((item) =>
      selectedCoupons.includes(item.rewardCode)
    )) {
      const cut = Math.min(rem, c.rewardValue);
      rem -= cut;
      discount += cut;
    }
    return discount;
  };

  const handleConfirmFnbPayment = async (e) => {
    e.preventDefault();
    if (!payOrder) return;
    setSubmittingPay(true);
    const totalAkhir = Math.max(0, payOrder.total - computeFnbDiscount());
    try {
      const res = await api.post("/payments", {
        payableType: "FOOD_ORDER",
        payableId: payOrder.id,
        metode: payMethod,
        uangDiterima: payMethod === "CASH" ? totalAkhir : undefined,
        selectedRewardCodes: selectedCoupons,
      });
      setFeedback({ type: "success", text: res.data.message });
      setPayOrder(null);
      await fetchQueue();
    } catch (err) {
      setFeedback({
        type: "error",
        text: err.response?.data?.message || "Gagal memproses pembayaran F&B.",
      });
    } finally {
      setSubmittingPay(false);
    }
  };

  if (loading) {
    return (
      <div className="py-16 text-center text-sm text-zinc-500">
        Memuat antrean F&B...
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

      {orders.length === 0 ? (
        <div className="p-10 rounded-xl bg-[#111114] border border-zinc-800 text-center text-xs text-zinc-500">
          Tidak ada pesanan F&B yang sedang diproses.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {orders.map((order) => {
            const isStandaloneUnpaid =
              !order.sessionId && order.paymentStatus === "PENDING";

            return (
              <div
                key={order.id}
                className={`p-5 rounded-xl bg-[#111114] border flex flex-col justify-between gap-4 ${
                  isStandaloneUnpaid ? "border-amber-500/40" : "border-zinc-800"
                }`}
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="text-xs font-mono text-zinc-500">
                        Order #{order.id}
                      </span>
                      <h3 className="text-sm font-bold text-white mt-0.5">
                        {order.session?.unit?.kode
                          ? `Unit ${order.session.unit.kode} (Open Bill)`
                          : order.customer
                          ? `${order.customer.name} (${order.customer.memberCode})`
                          : "Walk-In F&B"}
                      </h3>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-mono font-semibold shrink-0 ${
                        order.sessionId
                          ? "bg-sky-500/10 text-sky-400"
                          : order.paymentStatus === "PAID"
                          ? "bg-emerald-500/10 text-emerald-400"
                          : "bg-amber-500/10 text-amber-400"
                      }`}
                    >
                      {order.sessionId
                        ? `SESI • ${order.status}`
                        : isStandaloneUnpaid
                        ? "WAJIB BAYAR DULU"
                        : `LUNAS • ${order.status}`}
                    </span>
                  </div>

                  <div className="space-y-1 pt-2 border-t border-zinc-800 text-xs">
                    {(order.items || []).map((it) => (
                      <div
                        key={it.id}
                        className="flex justify-between text-zinc-300"
                      >
                        <span>
                          {it.product?.nama}{" "}
                          <span className="font-mono text-zinc-500">
                            x{it.qty}
                          </span>
                        </span>
                        <span className="font-mono">
                          Rp {Number(it.subtotal).toLocaleString("id-ID")}
                        </span>
                      </div>
                    ))}
                  </div>

                  <div className="flex justify-between pt-2 border-t border-zinc-800 text-xs font-semibold">
                    <span className="text-zinc-400">Total</span>
                    <span className="font-mono text-white">
                      Rp {Number(order.total).toLocaleString("id-ID")}
                    </span>
                  </div>
                </div>

                <div className="space-y-2">
                  {isStandaloneUnpaid ? (
                    <>
                      <p className="text-[11px] text-amber-300/90 bg-amber-500/10 border border-amber-500/20 rounded-lg px-2.5 py-1.5">
                        Terima pembayaran di meja kasir sebelum dapur membuat
                        pesanan (otomatis cek kupon quest member).
                      </p>
                      <button
                        type="button"
                        disabled={!hasActiveShift}
                        onClick={() => openFnbPaymentModal(order)}
                        className="w-full h-9 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:opacity-40 text-zinc-950 font-semibold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <CreditCard className="w-3.5 h-3.5" />
                        Proses Pembayaran & Cek Kupon
                      </button>
                      <button
                        type="button"
                        disabled={!hasActiveShift}
                        onClick={() =>
                          handleUpdateStatus(order.id, "CANCELLED")
                        }
                        className="w-full h-8 rounded-lg bg-zinc-900 hover:bg-red-500/15 disabled:opacity-40 border border-zinc-800 text-zinc-400 hover:text-red-300 text-xs flex items-center justify-center gap-1 cursor-pointer"
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        Tolak / Batalkan Pesanan
                      </button>
                    </>
                  ) : (
                    <div className="flex items-center gap-2">
                      {order.status !== "PREPARING" && (
                        <button
                          type="button"
                          disabled={!hasActiveShift}
                          onClick={() =>
                            handleUpdateStatus(order.id, "PREPARING")
                          }
                          className="flex-1 h-8 rounded-lg bg-zinc-900 hover:bg-zinc-800 disabled:opacity-40 border border-zinc-800 text-xs text-zinc-300 flex items-center justify-center gap-1 cursor-pointer"
                        >
                          <ChefHat className="w-3.5 h-3.5" />
                          Siapkan
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={!hasActiveShift}
                        onClick={() =>
                          handleUpdateStatus(order.id, "COMPLETED")
                        }
                        className="flex-1 h-8 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 disabled:opacity-40 border border-emerald-500/30 text-emerald-300 font-semibold text-xs flex items-center justify-center gap-1 cursor-pointer"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Selesai / Diantar
                      </button>
                      <button
                        type="button"
                        disabled={!hasActiveShift}
                        onClick={() =>
                          handleUpdateStatus(order.id, "CANCELLED")
                        }
                        title="Batalkan Pesanan"
                        className="h-8 px-2.5 rounded-lg bg-zinc-900 hover:bg-red-500/15 disabled:opacity-40 border border-zinc-800 text-zinc-400 hover:text-red-300 flex items-center justify-center cursor-pointer"
                      >
                        <XCircle className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Modal Pelunasan F&B Mandiri + Kupon Quest Member */}
      {payOrder &&
        (() => {
          const potongan = computeFnbDiscount();
          const totalAkhir = Math.max(0, payOrder.total - potongan);
          return (
            <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
              <div className="w-full max-w-md rounded-xl bg-[#111114] border border-zinc-800 p-6 space-y-4">
                <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
                  <div>
                    <h3 className="text-base font-bold text-white">
                      Pelunasan Order F&B #{payOrder.id}
                    </h3>
                    <p className="text-xs text-zinc-400">
                      {payOrder.customer
                        ? `${payOrder.customer.name} (${payOrder.customer.memberCode})`
                        : "Pelanggan Walk-In"}
                    </p>
                  </div>
                  <button
                    onClick={() => setPayOrder(null)}
                    className="text-zinc-500 hover:text-white"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <form onSubmit={handleConfirmFnbPayment} className="space-y-4">
                  <div className="p-3.5 rounded-lg bg-zinc-900 border border-zinc-800 space-y-1.5 text-xs">
                    <div className="flex justify-between text-zinc-400">
                      <span>Subtotal Pesanan</span>
                      <span className="font-mono">
                        Rp {Number(payOrder.total).toLocaleString("id-ID")}
                      </span>
                    </div>
                    {potongan > 0 && (
                      <div className="flex justify-between text-emerald-400 font-semibold">
                        <span>Potongan Kupon Quest</span>
                        <span className="font-mono">
                          - Rp {potongan.toLocaleString("id-ID")}
                        </span>
                      </div>
                    )}
                    <div className="flex justify-between items-center pt-2 border-t border-zinc-800">
                      <span className="font-semibold text-zinc-200">
                        Total Bayar
                      </span>
                      <span className="text-lg font-bold font-mono text-amber-400">
                        Rp {totalAkhir.toLocaleString("id-ID")}
                      </span>
                    </div>
                  </div>

                  {payOrder.customerId && (
                    <div className="space-y-2">
                      <span className="text-xs font-semibold text-amber-400 flex items-center gap-1.5">
                        <Award className="w-3.5 h-3.5" />
                        Kupon Gratis Snack / Diskon Member
                      </span>
                      {loadingCoupons ? (
                        <p className="text-[11px] text-zinc-500">
                          Mengecek kupon member...
                        </p>
                      ) : memberCoupons.length === 0 ? (
                        <p className="text-[11px] text-zinc-500 bg-zinc-900/60 border border-zinc-800 rounded-lg px-3 py-2">
                          Tidak ada kupon Gratis Snack / Diskon yang aktif.
                        </p>
                      ) : (
                        <div className="space-y-1.5">
                          {memberCoupons.map((c) => {
                            const isChecked = selectedCoupons.includes(
                              c.rewardCode
                            );
                            return (
                              <button
                                key={c.rewardCode}
                                type="button"
                                onClick={() => toggleFnbCoupon(c.rewardCode)}
                                className={`w-full p-2.5 rounded-lg border text-left flex items-center justify-between gap-2 cursor-pointer ${
                                  isChecked
                                    ? "bg-emerald-500/15 border-emerald-500 text-white"
                                    : "bg-zinc-900 border-zinc-800 text-zinc-300"
                                }`}
                              >
                                <div>
                                  <span className="text-xs font-semibold block">
                                    {c.reward}
                                  </span>
                                  <span className="text-[10px] font-mono text-zinc-400">
                                    {c.judul} • {c.rewardCode}
                                  </span>
                                </div>
                                <span
                                  className={`px-2 py-0.5 rounded text-[10px] font-semibold ${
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

                  <div className="flex justify-end gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => setPayOrder(null)}
                      className="px-4 py-2 rounded-lg bg-zinc-900 border border-zinc-800 text-xs text-zinc-300 cursor-pointer"
                    >
                      Batal
                    </button>
                    <button
                      type="submit"
                      disabled={submittingPay}
                      className="px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-zinc-950 font-semibold text-xs cursor-pointer"
                    >
                      {submittingPay ? "Memproses..." : "Konfirmasi Lunas"}
                    </button>
                  </div>
                </form>
              </div>
            </div>
          );
        })()}
    </div>
  );
}
