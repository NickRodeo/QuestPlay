const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const prisma = require("../config/db");

// POST /api/auth/register (Khusus pendaftaran member / PELANGGAN)
const register = async (req, res) => {
  try {
    const { name, email, phone, password } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({
        success: false,
        message: "Nama, email, dan password wajib diisi.",
      });
    }

    const existingUser = await prisma.user.findFirst({
      where: {
        OR: [{ email }, ...(phone ? [{ phone }] : [])],
      },
    });

    if (existingUser) {
      return res.status(409).json({
        success: false,
        message: "Email atau nomor HP sudah terdaftar.",
      });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    const userCount = await prisma.user.count();
    const memberCode = `QP-${String(userCount + 1).padStart(4, "0")}`;

    const newUser = await prisma.user.create({
      data: {
        memberCode,
        name,
        email,
        phone: phone || null,
        password: hashedPassword,
        role: "PELANGGAN",
        status: "ACTIVE",
      },
      select: {
        id: true,
        memberCode: true,
        name: true,
        email: true,
        phone: true,
        role: true,
        createdAt: true,
      },
    });

    res.status(201).json({
      success: true,
      message: "Registrasi member berhasil!",
      data: newUser,
    });
  } catch (error) {
    console.error("Register error:", error);
    res.status(500).json({
      success: false,
      message: "Terjadi kesalahan server saat registrasi.",
    });
  }
};

// POST /api/auth/login (Untuk ADMIN, PEGAWAI, dan PELANGGAN)
const login = async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: "Email dan password wajib diisi.",
      });
    }

    const user = await prisma.user.findUnique({
      where: { email },
    });

    if (!user) {
      return res.status(401).json({
        success: false,
        message: "Email atau password salah.",
      });
    }

    if (user.status !== "ACTIVE") {
      return res.status(403).json({
        success: false,
        message: "Akun Anda sedang dinonaktifkan.",
      });
    }

    const isPasswordValid = await bcrypt.compare(password, user.password);
    if (!isPasswordValid) {
      return res.status(401).json({
        success: false,
        message: "Email atau password salah.",
      });
    }

    const token = jwt.sign(
      { id: user.id, email: user.email, role: user.role },
      process.env.JWT_SECRET,
      { expiresIn: "1d" }
    );

    const { password: _, ...userWithoutPassword } = user;

    res.status(200).json({
      success: true,
      message: "Login berhasil!",
      token,
      data: userWithoutPassword,
    });
  } catch (error) {
    console.error("Login error:", error);
    res.status(500).json({
      success: false,
      message: "Terjadi kesalahan server saat login.",
    });
  }
};

// GET /api/auth/me
const getProfile = async (req, res) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.user.id },
      select: {
        id: true,
        memberCode: true,
        name: true,
        email: true,
        phone: true,
        role: true,
        status: true,
        createdAt: true,
      },
    });

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "Pengguna tidak ditemukan.",
      });
    }

    res.status(200).json({
      success: true,
      data: user,
    });
  } catch (error) {
    console.error("Get profile error:", error);
    res.status(500).json({
      success: false,
      message: "Gagal memuat profil pengguna.",
    });
  }
};

// GET /api/auth/members (Kasir & Admin - Daftar Member Aktif untuk POS)
const getMembers = async (req, res) => {
  try {
    const q = (req.query.q || "").trim();
    const members = await prisma.user.findMany({
      where: {
        role: "PELANGGAN",
        status: "ACTIVE",
        ...(q
          ? {
              OR: [
                { name: { contains: q } },
                { memberCode: { contains: q } },
                { email: { contains: q } },
              ],
            }
          : {}),
      },
      select: {
        id: true,
        memberCode: true,
        name: true,
        email: true,
        phone: true,
      },
      orderBy: { name: "asc" },
      take: 50,
    });

    res.status(200).json({ success: true, data: members });
  } catch (error) {
    console.error("Get members error:", error);
    res.status(500).json({
      success: false,
      message: "Gagal memuat daftar member.",
    });
  }
};

module.exports = { register, login, getProfile, getMembers };
