import { useState, useEffect } from "react";
import {
  Plus,
  Minus,
  ShoppingBag,
  CheckCircle2,
  AlertCircle,
} from "lucide-react";
import api from "../../api/axios";

export default function FnbTab() {
  const [products, setProducts] = useState([]);
  const [cart, setCart] = useState({});
  const [catatan, setCatatan] = useState("");
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState({ type: "", text: "" });

  const fetchProducts = async () => {
    try {
      const res = await api.get("/fnb/products");
      setProducts(res.data.data || []);
    } catch (err) {
      console.error("Gagal memuat produk F&B:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchProducts();
  }, []);

  const updateQty = (product, delta) => {
    setCart((prev) => {
      const current = prev[product.id] || 0;
      const next = Math.max(0, Math.min(current + delta, product.stok));
      const copy = { ...prev };
      if (next === 0) delete copy[product.id];
      else copy[product.id] = next;
      return copy;
    });
  };

  const cartItems = Object.entries(cart)
    .map(([id, qty]) => {
      const prod = products.find((p) => String(p.id) === String(id));
      return prod ? { ...prod, qty, subtotal: prod.harga * qty } : null;
    })
    .filter(Boolean);

  const totalHarga = cartItems.reduce((sum, item) => sum + item.subtotal, 0);

  const handleCheckout = async (e) => {
    e.preventDefault();
    if (cartItems.length === 0) return;
    setSubmitting(true);
    setFeedback({ type: "", text: "" });
    try {
      const res = await api.post("/fnb/orders", {
        items: cartItems.map((item) => ({ productId: item.id, qty: item.qty })),
        catatan: catatan.trim() || undefined,
      });
      setCart({});
      setCatatan("");
      setFeedback({
        type: "success",
        text: `${
          res.data.message || "Pesanan F&B berhasil dibuat!"
        } Silakan bayar & ambil di kasir.`,
      });
      await fetchProducts();
    } catch (err) {
      setFeedback({
        type: "error",
        text: err.response?.data?.message || "Gagal membuat pesanan F&B.",
      });
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="py-16 text-center text-sm text-zinc-500">
        Memuat menu makanan & minuman...
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Katalog Menu */}
      <div className="lg:col-span-8 space-y-4">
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

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          {products.map((prod) => {
            const qty = cart[prod.id] || 0;
            const outOfStock = prod.stok <= 0 || !prod.isActive;

            return (
              <div
                key={prod.id}
                className="p-4 rounded-xl bg-[#111114] border border-zinc-800/90 flex items-center justify-between gap-4"
              >
                <div className="space-y-1">
                  <span className="text-[11px] font-mono uppercase text-zinc-500">
                    {prod.kategori}
                  </span>
                  <h3 className="text-sm font-bold text-white">{prod.nama}</h3>
                  <div className="flex items-center gap-2 text-xs">
                    <span className="font-mono font-semibold text-amber-400">
                      Rp {Number(prod.harga).toLocaleString("id-ID")}
                    </span>
                    <span className="text-zinc-600">•</span>
                    <span className="text-zinc-500">Stok: {prod.stok}</span>
                  </div>
                </div>

                {outOfStock ? (
                  <span className="px-2.5 py-1 rounded bg-zinc-900 text-[11px] text-zinc-500">
                    Habis
                  </span>
                ) : (
                  <div className="flex items-center gap-2">
                    {qty > 0 && (
                      <>
                        <button
                          type="button"
                          onClick={() => updateQty(prod, -1)}
                          className="h-8 w-8 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 flex items-center justify-center text-zinc-300 cursor-pointer"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <span className="w-5 text-center text-xs font-mono font-semibold text-white">
                          {qty}
                        </span>
                      </>
                    )}
                    <button
                      type="button"
                      disabled={qty >= prod.stok}
                      onClick={() => updateQty(prod, 1)}
                      className="h-8 w-8 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:opacity-40 text-zinc-950 flex items-center justify-center cursor-pointer"
                    >
                      <Plus className="w-4 h-4 stroke-[2.5]" />
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Ringkasan Keranjang */}
      <form
        onSubmit={handleCheckout}
        className="lg:col-span-4 p-5 rounded-xl bg-[#111114] border border-zinc-800 space-y-4 sticky top-6"
      >
        <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
          <div className="flex items-center gap-2">
            <ShoppingBag className="w-4 h-4 text-amber-400" />
            <h3 className="text-sm font-bold text-white">Pesanan Saya</h3>
          </div>
          <span className="text-xs font-mono text-zinc-400">
            {cartItems.length} item
          </span>
        </div>

        {cartItems.length === 0 ? (
          <p className="text-xs text-zinc-500 py-6 text-center">
            Pilih snack atau minuman di samping untuk mulai memesan.
          </p>
        ) : (
          <div className="space-y-2.5 max-h-60 overflow-y-auto pr-1">
            {cartItems.map((item) => (
              <div
                key={item.id}
                className="flex items-center justify-between text-xs"
              >
                <div>
                  <span className="text-zinc-200 font-medium">{item.nama}</span>
                  <span className="text-zinc-500 ml-1.5 font-mono">
                    x{item.qty}
                  </span>
                </div>
                <span className="font-mono text-zinc-300">
                  Rp {item.subtotal.toLocaleString("id-ID")}
                </span>
              </div>
            ))}
          </div>
        )}

        <div className="space-y-1.5 pt-2 border-t border-zinc-800">
          <label className="block text-[11px] font-medium text-zinc-400">
            Catatan / Nomor Meja Unit (Opsional)
          </label>
          <input
            type="text"
            value={catatan}
            onChange={(e) => setCatatan(e.target.value)}
            placeholder="Contoh: Antar ke PS5-01, es sedikit"
            className="w-full h-9 px-3 rounded-lg bg-zinc-900 border border-zinc-800 text-xs text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:border-amber-500"
          />
        </div>

        <div className="flex items-center justify-between pt-2 border-t border-zinc-800">
          <span className="text-xs text-zinc-400">Total Pembayaran</span>
          <span className="text-base font-bold font-mono text-white">
            Rp {totalHarga.toLocaleString("id-ID")}
          </span>
        </div>

        <button
          type="submit"
          disabled={cartItems.length === 0 || submitting}
          className="w-full h-10 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:bg-zinc-900 disabled:text-zinc-600 text-zinc-950 font-semibold text-xs transition-colors cursor-pointer disabled:cursor-not-allowed"
        >
          {submitting ? "Mengirim Pesanan..." : "Kirim Pesanan ke Kasir"}
        </button>
      </form>
    </div>
  );
}
