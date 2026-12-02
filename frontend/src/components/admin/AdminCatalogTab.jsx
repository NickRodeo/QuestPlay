import { useState, useEffect } from "react";
import { Plus, Minus, CheckCircle2, AlertCircle, Save } from "lucide-react";
import api from "../../api/axios";

export default function AdminCatalogTab() {
  const [categories, setCategories] = useState([]);
  const [products, setProducts] = useState([]);
  const [stockDrafts, setStockDrafts] = useState({});
  const [feedback, setFeedback] = useState({ type: "", text: "" });

  const [catName, setCatName] = useState("");
  const [tarifPerJam, setTarifPerJam] = useState("");

  const [unitKode, setUnitKode] = useState("");
  const [unitCatId, setUnitCatId] = useState("");
  const [unitDesc, setUnitDesc] = useState("");

  const [prodNama, setProdNama] = useState("");
  const [prodKategori, setProdKategori] = useState("MAKANAN");
  const [prodHarga, setProdHarga] = useState("");
  const [prodStok, setProdStok] = useState("20");

  const fetchCatalog = async () => {
    try {
      const [cRes, pRes] = await Promise.all([
        api.get("/units/categories"),
        api.get("/fnb/products"),
      ]);
      const cats = cRes.data.data || [];
      const prods = pRes.data.data || [];
      setCategories(cats);
      if (cats.length > 0 && !unitCatId) setUnitCatId(String(cats[0].id));
      setProducts(prods);

      const drafts = {};
      prods.forEach((p) => {
        drafts[p.id] = p.stok;
      });
      setStockDrafts(drafts);
    } catch (err) {
      console.error("Gagal memuat katalog admin:", err);
    }
  };

  useEffect(() => {
    fetchCatalog();
  }, []);

  const handleAddCategory = async (e) => {
    e.preventDefault();
    try {
      await api.post("/units/categories", {
        nama: catName,
        tarifPerJam: Number(tarifPerJam),
      });
      setCatName("");
      setTarifPerJam("");
      setFeedback({
        type: "success",
        text: "Kategori unit baru berhasil ditambahkan.",
      });
      await fetchCatalog();
    } catch (err) {
      setFeedback({
        type: "error",
        text: err.response?.data?.message || "Gagal menambah kategori.",
      });
    }
  };

  const handleAddUnit = async (e) => {
    e.preventDefault();
    try {
      await api.post("/units", {
        kode: unitKode.toUpperCase(),
        categoryId: Number(unitCatId),
        description: unitDesc || undefined,
      });
      setUnitKode("");
      setUnitDesc("");
      setFeedback({
        type: "success",
        text: "Unit konsol/PC baru berhasil ditambahkan.",
      });
    } catch (err) {
      setFeedback({
        type: "error",
        text: err.response?.data?.message || "Gagal menambah unit.",
      });
    }
  };

  const handleAddProduct = async (e) => {
    e.preventDefault();
    try {
      await api.post("/fnb/products", {
        nama: prodNama,
        kategori: prodKategori,
        harga: Number(prodHarga),
        stok: Number(prodStok),
      });
      setProdNama("");
      setProdHarga("");
      setFeedback({
        type: "success",
        text: "Menu F&B baru berhasil ditambahkan.",
      });
      await fetchCatalog();
    } catch (err) {
      setFeedback({
        type: "error",
        text: err.response?.data?.message || "Gagal menambah menu F&B.",
      });
    }
  };

  const handleSaveStock = async (prod, newStokValue) => {
    const validStok = Math.max(0, Number(newStokValue));
    try {
      await api.put(`/fnb/products/${prod.id}`, { stok: validStok });
      setFeedback({
        type: "success",
        text: `Stok ${prod.nama} diperbarui menjadi ${validStok}.`,
      });
      await fetchCatalog();
    } catch {
      setFeedback({ type: "error", text: "Gagal memperbarui stok." });
    }
  };

  return (
    <div className="space-y-6">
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

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <form
          onSubmit={handleAddCategory}
          className="p-5 rounded-xl bg-[#111114] border border-zinc-800 space-y-3.5"
        >
          <h3 className="text-sm font-bold text-white border-b border-zinc-800 pb-2.5">
            Tambah Kategori Tarif
          </h3>
          <input
            type="text"
            required
            value={catName}
            onChange={(e) => setCatName(e.target.value)}
            placeholder="Nama Kategori (mis. PS5 VIP)"
            className="w-full h-9 px-3 rounded-lg bg-zinc-900 border border-zinc-800 text-xs text-white"
          />
          <input
            type="number"
            required
            min={1000}
            value={tarifPerJam}
            onChange={(e) => setTarifPerJam(e.target.value)}
            placeholder="Tarif per Jam (Rp)"
            className="w-full h-9 px-3 rounded-lg bg-zinc-900 border border-zinc-800 text-xs font-mono text-white"
          />
          <button
            type="submit"
            className="w-full h-9 rounded-lg bg-amber-500 hover:bg-amber-400 text-zinc-950 font-semibold text-xs flex items-center justify-center gap-1 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Simpan Kategori
          </button>
        </form>

        <form
          onSubmit={handleAddUnit}
          className="p-5 rounded-xl bg-[#111114] border border-zinc-800 space-y-3.5"
        >
          <h3 className="text-sm font-bold text-white border-b border-zinc-800 pb-2.5">
            Tambah Unit Perangkat
          </h3>
          <input
            type="text"
            required
            value={unitKode}
            onChange={(e) => setUnitKode(e.target.value)}
            placeholder="Kode Unit (mis. PS5-04)"
            className="w-full h-9 px-3 rounded-lg bg-zinc-900 border border-zinc-800 text-xs font-mono text-white"
          />
          <select
            value={unitCatId}
            onChange={(e) => setUnitCatId(e.target.value)}
            className="w-full h-9 px-3 rounded-lg bg-zinc-900 border border-zinc-800 text-xs text-white"
          >
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.nama} (Rp {Number(c.tarifPerJam).toLocaleString("id-ID")}
                /jam)
              </option>
            ))}
          </select>
          <input
            type="text"
            value={unitDesc}
            onChange={(e) => setUnitDesc(e.target.value)}
            placeholder="Spesifikasi singkat (opsional)"
            className="w-full h-9 px-3 rounded-lg bg-zinc-900 border border-zinc-800 text-xs text-white"
          />
          <button
            type="submit"
            className="w-full h-9 rounded-lg bg-amber-500 hover:bg-amber-400 text-zinc-950 font-semibold text-xs flex items-center justify-center gap-1 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Tambah Unit
          </button>
        </form>

        <form
          onSubmit={handleAddProduct}
          className="p-5 rounded-xl bg-[#111114] border border-zinc-800 space-y-3.5"
        >
          <h3 className="text-sm font-bold text-white border-b border-zinc-800 pb-2.5">
            Tambah Menu F&B
          </h3>
          <input
            type="text"
            required
            value={prodNama}
            onChange={(e) => setProdNama(e.target.value)}
            placeholder="Nama Menu (mis. Indomie Goreng Telur)"
            className="w-full h-9 px-3 rounded-lg bg-zinc-900 border border-zinc-800 text-xs text-white"
          />
          <div className="grid grid-cols-2 gap-2">
            <select
              value={prodKategori}
              onChange={(e) => setProdKategori(e.target.value)}
              className="h-9 px-3 rounded-lg bg-zinc-900 border border-zinc-800 text-xs text-white"
            >
              <option value="MAKANAN">MAKANAN</option>
              <option value="MINUMAN">MINUMAN</option>
              <option value="SNACK">SNACK</option>
            </select>
            <input
              type="number"
              required
              min={500}
              value={prodHarga}
              onChange={(e) => setProdHarga(e.target.value)}
              placeholder="Harga (Rp)"
              className="h-9 px-3 rounded-lg bg-zinc-900 border border-zinc-800 text-xs font-mono text-white"
            />
          </div>
          <input
            type="number"
            required
            min={0}
            value={prodStok}
            onChange={(e) => setProdStok(e.target.value)}
            placeholder="Stok Awal"
            className="w-full h-9 px-3 rounded-lg bg-zinc-900 border border-zinc-800 text-xs font-mono text-white"
          />
          <button
            type="submit"
            className="w-full h-9 rounded-lg bg-amber-500 hover:bg-amber-400 text-zinc-950 font-semibold text-xs flex items-center justify-center gap-1 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Simpan Menu
          </button>
        </form>
      </div>

      {/* Manajemen Stok Menu F&B Fleksibel */}
      <div className="p-5 rounded-xl bg-[#111114] border border-zinc-800 space-y-3">
        <h3 className="text-sm font-bold text-white">
          Manajemen Stok Menu F&B
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {products.map((p) => {
            const draftVal =
              stockDrafts[p.id] !== undefined ? stockDrafts[p.id] : p.stok;
            const isChanged = Number(draftVal) !== Number(p.stok);

            return (
              <div
                key={p.id}
                className="p-3.5 rounded-lg bg-zinc-900 border border-zinc-800 flex items-center justify-between gap-2 text-xs"
              >
                <div className="min-w-0">
                  <span className="font-semibold text-zinc-200 block truncate">
                    {p.nama}
                  </span>
                  <span className="font-mono text-zinc-400">
                    Rp {Number(p.harga).toLocaleString("id-ID")}
                  </span>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    disabled={p.stok <= 0}
                    onClick={() => handleSaveStock(p, p.stok - 1)}
                    title="Kurangi 1"
                    className="h-7 w-7 rounded bg-zinc-800 hover:bg-zinc-700 disabled:opacity-40 text-zinc-200 flex items-center justify-center cursor-pointer"
                  >
                    <Minus className="w-3 h-3" />
                  </button>

                  <input
                    type="number"
                    min={0}
                    value={draftVal}
                    onChange={(e) =>
                      setStockDrafts((prev) => ({
                        ...prev,
                        [p.id]: e.target.value,
                      }))
                    }
                    className="w-14 h-7 px-1.5 rounded bg-zinc-950 border border-zinc-700 text-center font-mono text-white focus:outline-none focus:border-amber-500"
                  />

                  <button
                    type="button"
                    onClick={() => handleSaveStock(p, p.stok + 1)}
                    title="Tambah 1"
                    className="h-7 w-7 rounded bg-zinc-800 hover:bg-zinc-700 text-amber-400 flex items-center justify-center cursor-pointer"
                  >
                    <Plus className="w-3 h-3" />
                  </button>

                  {isChanged && (
                    <button
                      type="button"
                      onClick={() => handleSaveStock(p, draftVal)}
                      title="Simpan jumlah stok"
                      className="h-7 px-2 rounded bg-amber-500 hover:bg-amber-400 text-zinc-950 font-semibold flex items-center justify-center cursor-pointer"
                    >
                      <Save className="w-3 h-3" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
