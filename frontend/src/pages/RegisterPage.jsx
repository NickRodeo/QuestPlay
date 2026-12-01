import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Gamepad2, Eye, EyeOff, ArrowRight, CheckCircle2 } from "lucide-react";
import { useAuth } from "../context/AuthContext";

export default function RegisterPage() {
  const navigate = useNavigate();
  const { register } = useAuth();

  const [form, setForm] = useState({
    name: "",
    email: "",
    phone: "",
    password: "",
  });
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [createdMember, setCreatedMember] = useState(null);

  const handleChange = (e) => {
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      const res = await register(form);
      setCreatedMember(res.data);
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Registrasi gagal. Coba periksa data Anda."
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#09090B] text-zinc-100 flex flex-col justify-center px-6 py-12 sm:px-12">
      <div className="w-full max-w-md mx-auto space-y-8">
        <div className="flex items-center justify-between">
          <Link to="/login" className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-lg bg-amber-500 text-zinc-950 flex items-center justify-center">
              <Gamepad2 className="w-5 h-5 stroke-[2.25]" />
            </div>
            <div>
              <span className="text-base font-bold tracking-tight text-white block leading-none">
                QuestPlay
              </span>
              <span className="text-[11px] font-mono text-zinc-500">
                MEMBER REGISTRATION
              </span>
            </div>
          </Link>
          <Link
            to="/login"
            className="text-xs font-medium text-zinc-400 hover:text-zinc-200"
          >
            Sudah punya akun?
          </Link>
        </div>

        {createdMember ? (
          <div className="p-6 rounded-xl bg-zinc-900 border border-zinc-800 space-y-6">
            <div className="flex items-start gap-3">
              <CheckCircle2 className="w-6 h-6 text-emerald-400 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <h2 className="text-lg font-bold text-white">
                  Akun Member Aktif
                </h2>
                <p className="text-xs text-zinc-400 leading-relaxed">
                  Simpan kode member di bawah ini untuk ditunjukkan ke kasir
                  saat memulai sesi rental atau memesan snack.
                </p>
              </div>
            </div>

            <div className="p-4 rounded-lg bg-zinc-950 border border-zinc-800 flex items-center justify-between">
              <div>
                <span className="text-[11px] uppercase tracking-wider text-zinc-500 block">
                  Kode Member Anda
                </span>
                <span className="text-xl font-bold font-mono text-amber-400 tracking-wide">
                  {createdMember.memberCode}
                </span>
              </div>
              <div className="text-right">
                <span className="text-xs font-medium text-zinc-200 block">
                  {createdMember.name}
                </span>
                <span className="text-[11px] text-zinc-500">
                  {createdMember.email}
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => navigate("/login")}
              className="w-full h-11 rounded-lg bg-amber-500 hover:bg-amber-400 text-zinc-950 font-semibold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              Lanjut ke Halaman Login
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        ) : (
          <div className="p-6 sm:p-8 rounded-xl bg-[#111114] border border-zinc-800 space-y-6">
            <div className="space-y-1.5">
              <h1 className="text-xl font-bold tracking-tight text-white">
                Daftar Member Baru
              </h1>
              <p className="text-xs text-zinc-400 leading-relaxed">
                Dapatkan ID Member otomatis, reservasi unit dari rumah, dan
                kumpulkan hadiah dari quest bulanan.
              </p>
            </div>

            {error && (
              <div className="p-3.5 rounded-lg bg-red-500/10 border border-red-500/30 text-red-300 text-xs">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <label
                  htmlFor="name"
                  className="block text-xs font-medium text-zinc-300"
                >
                  Nama Lengkap
                </label>
                <input
                  id="name"
                  name="name"
                  type="text"
                  required
                  value={form.name}
                  onChange={handleChange}
                  placeholder="Contoh: Reza Pratama"
                  className="w-full h-10 px-3.5 rounded-lg bg-zinc-900 border border-zinc-800 text-sm text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:border-amber-500 focus:ring-1 focus:ring-amber-500"
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="email"
                  className="block text-xs font-medium text-zinc-300"
                >
                  Alamat Email
                </label>
                <input
                  id="email"
                  name="email"
                  type="email"
                  required
                  value={form.email}
                  onChange={handleChange}
                  placeholder="reza@email.com"
                  className="w-full h-10 px-3.5 rounded-lg bg-zinc-900 border border-zinc-800 text-sm text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:border-amber-500 focus:ring-1 focus:ring-amber-500"
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="phone"
                  className="block text-xs font-medium text-zinc-300"
                >
                  Nomor WhatsApp / HP{" "}
                  <span className="text-zinc-500">(Opsional)</span>
                </label>
                <input
                  id="phone"
                  name="phone"
                  type="tel"
                  value={form.phone}
                  onChange={handleChange}
                  placeholder="081234567890"
                  className="w-full h-10 px-3.5 rounded-lg bg-zinc-900 border border-zinc-800 text-sm text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:border-amber-500 focus:ring-1 focus:ring-amber-500"
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="password"
                  className="block text-xs font-medium text-zinc-300"
                >
                  Kata Sandi
                </label>
                <div className="relative">
                  <input
                    id="password"
                    name="password"
                    type={showPassword ? "text" : "password"}
                    required
                    minLength={6}
                    value={form.password}
                    onChange={handleChange}
                    placeholder="Minimal 6 karakter"
                    className="w-full h-10 pl-3.5 pr-10 rounded-lg bg-zinc-900 border border-zinc-800 text-sm text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:border-amber-500 focus:ring-1 focus:ring-amber-500"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-zinc-300"
                  >
                    {showPassword ? (
                      <EyeOff className="w-4 h-4" />
                    ) : (
                      <Eye className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full h-11 mt-2 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:opacity-60 text-zinc-950 font-semibold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                {submitting ? "Mendaftarkan..." : "Buat Akun Member"}
              </button>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}
