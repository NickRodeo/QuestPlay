import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  Gamepad2,
  Eye,
  EyeOff,
  ArrowRight,
  ShieldCheck,
  Trophy,
  Clock,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";

export default function LoginPage() {
  const navigate = useNavigate();
  const { login } = useAuth();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      await login(email, password);
      navigate("/dashboard", { replace: true });
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Gagal masuk. Periksa koneksi atau kredensial Anda."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const fillDemo = (demoEmail) => {
    setEmail(demoEmail);
    setPassword("password123");
    setError("");
  };

  return (
    <div className="min-h-screen bg-[#09090B] text-zinc-100 grid lg:grid-cols-12">
      {/* Panel Kiri: Identitas & Konteks Sistem */}
      <div className="hidden lg:flex lg:col-span-6 xl:col-span-7 flex-col justify-between p-12 border-r border-zinc-800/80 bg-[#0C0C0F] relative overflow-hidden">
        {/* Garis grid tipis arsitektural */}
        <div
          className="absolute inset-0 opacity-[0.04]"
          style={{
            backgroundImage:
              "linear-gradient(to right, #ffffff 1px, transparent 1px), linear-gradient(to bottom, #ffffff 1px, transparent 1px)",
            backgroundSize: "48px 48px",
          }}
        />

        <div className="relative z-10 flex items-center gap-3">
          <div className="h-10 w-10 rounded-lg bg-amber-500 text-zinc-950 flex items-center justify-center font-bold">
            <Gamepad2 className="w-5 h-5 stroke-[2.25]" />
          </div>
          <div>
            <span className="text-lg font-bold tracking-tight text-white">
              QuestPlay
            </span>
            <span className="block text-xs text-zinc-500 font-mono">
              LOUNGE & BILLING OS
            </span>
          </div>
        </div>

        <div className="relative z-10 max-w-lg space-y-8">
          <div className="space-y-4">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-zinc-900 border border-zinc-800 text-xs font-medium text-zinc-300">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
              Sistem Billing Real-Time & Gamifikasi Member
            </div>
            <h1 className="text-3xl xl:text-4xl font-bold tracking-tight text-white leading-[1.15]">
              Kendali penuh meja rental, kasir shift, dan misi pelanggan dalam
              satu layar.
            </h1>
            <p className="text-zinc-400 text-sm leading-relaxed">
              Pantau durasi bermain secara akurat, kelola pesanan F&B ke meja,
              dan verifikasi kode hadiah quest member tanpa pencatatan manual.
            </p>
          </div>

          {/* Kartu Ringkasan Modul Nyata */}
          <div className="grid grid-cols-3 gap-3 pt-2">
            <div className="p-4 rounded-xl bg-zinc-900/70 border border-zinc-800/90 space-y-2">
              <Clock className="w-4 h-4 text-emerald-400" />
              <div className="text-xs font-semibold text-zinc-200">
                Live Billing
              </div>
              <p className="text-[11px] text-zinc-500 leading-normal">
                Timer pause/resume & hitung tarif otomatis per detik.
              </p>
            </div>
            <div className="p-4 rounded-xl bg-zinc-900/70 border border-zinc-800/90 space-y-2">
              <Trophy className="w-4 h-4 text-amber-400" />
              <div className="text-xs font-semibold text-zinc-200">
                Seasonal Quest
              </div>
              <p className="text-[11px] text-zinc-500 leading-normal">
                7 misi aktif dengan kode hadiah unik 1x pakai.
              </p>
            </div>
            <div className="p-4 rounded-xl bg-zinc-900/70 border border-zinc-800/90 space-y-2">
              <ShieldCheck className="w-4 h-4 text-sky-400" />
              <div className="text-xs font-semibold text-zinc-200">
                Audit Shift
              </div>
              <p className="text-[11px] text-zinc-500 leading-normal">
                Rekonsiliasi kas tunai & QRIS setiap pergantian kasir.
              </p>
            </div>
          </div>
        </div>

        <div className="relative z-10 flex items-center justify-between text-xs text-zinc-500 border-t border-zinc-800/80 pt-6">
          <span>QuestPlay Rental Management</span>
          <span className="font-mono">v1.0 • Build 2026</span>
        </div>
      </div>

      {/* Panel Kanan: Form Login */}
      <div className="lg:col-span-6 xl:col-span-5 flex flex-col justify-center px-6 py-12 sm:px-12 xl:px-16">
        <div className="w-full max-w-md mx-auto space-y-8">
          {/* Logo Mobile */}
          <div className="flex lg:hidden items-center gap-2.5">
            <div className="h-9 w-9 rounded-lg bg-amber-500 text-zinc-950 flex items-center justify-center">
              <Gamepad2 className="w-5 h-5 stroke-[2.25]" />
            </div>
            <span className="text-lg font-bold tracking-tight text-white">
              QuestPlay
            </span>
          </div>

          <div className="space-y-2">
            <h2 className="text-2xl font-bold tracking-tight text-white">
              Masuk ke Akun
            </h2>
            <p className="text-sm text-zinc-400">
              Gunakan akun Member, Kasir, atau Admin untuk melanjutkan.
            </p>
          </div>

          {error && (
            <div className="p-3.5 rounded-lg bg-red-500/10 border border-red-500/30 text-red-300 text-xs leading-relaxed">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-5">
            <div className="space-y-1.5">
              <label
                htmlFor="email"
                className="block text-xs font-medium text-zinc-300"
              >
                Alamat Email
              </label>
              <input
                id="email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="nama@questplay.id"
                className="w-full h-11 px-3.5 rounded-lg bg-zinc-900 border border-zinc-800 text-sm text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:border-amber-500 focus:ring-1 focus:ring-amber-500 transition-colors"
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
                  type={showPassword ? "text" : "password"}
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full h-11 pl-3.5 pr-11 rounded-lg bg-zinc-900 border border-zinc-800 text-sm text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:border-amber-500 focus:ring-1 focus:ring-amber-500 transition-colors"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-zinc-300 transition-colors"
                  aria-label="Tampilkan kata sandi"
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
              className="w-full h-11 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:opacity-60 text-zinc-950 font-semibold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              {submitting ? (
                <>
                  <span className="h-4 w-4 rounded-full border-2 border-zinc-950 border-t-transparent animate-spin" />
                  Memverifikasi...
                </>
              ) : (
                <>
                  Masuk Sekarang
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </form>

          {/* Quick Fill Demo Accounts */}
          <div className="pt-2 border-t border-zinc-800/80 space-y-2.5">
            <p className="text-[11px] font-medium uppercase tracking-wider text-zinc-500">
              Akses Cepat Pengujian (Demo)
            </p>
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => fillDemo("admin@questplay.id")}
                className="py-2 px-2.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-xs font-medium text-zinc-300 transition-colors cursor-pointer"
              >
                Admin
              </button>
              <button
                type="button"
                onClick={() => fillDemo("kasir@questplay.id")}
                className="py-2 px-2.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-xs font-medium text-zinc-300 transition-colors cursor-pointer"
              >
                Kasir
              </button>
              <button
                type="button"
                onClick={() => fillDemo("member@questplay.id")}
                className="py-2 px-2.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-xs font-medium text-zinc-300 transition-colors cursor-pointer"
              >
                Member
              </button>
            </div>
          </div>

          <p className="text-center text-sm text-zinc-400">
            Belum punya akun member?{" "}
            <Link
              to="/register"
              className="text-amber-400 hover:text-amber-300 font-medium"
            >
              Daftar Member Baru
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
