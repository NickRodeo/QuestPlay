const prisma = require("../config/db");

// GET /api/shifts/current (Kasir & Admin)
const getCurrentShift = async (req, res) => {
  try {
    const activeShift = await prisma.shift.findFirst({
      where: {
        staffId: req.user.id,
        closedAt: null,
      },
      include: {
        staff: { select: { id: true, name: true, role: true } },
      },
    });

    res.status(200).json({
      success: true,
      data: activeShift,
    });
  } catch (error) {
    console.error("Get current shift error:", error);
    res
      .status(500)
      .json({ success: false, message: "Gagal memuat data shift aktif." });
  }
};

// POST /api/shifts/open (Kasir & Admin)
const openShift = async (req, res) => {
  try {
    const kasAwal = req.body.kasAwal ?? req.body.modalAwal;
    const staffId = req.user.id;

    if (kasAwal === undefined || Number(kasAwal) < 0) {
      return res.status(400).json({
        success: false,
        message: "Kas awal laci wajib diisi dan tidak boleh negatif.",
      });
    }

    const existingOpen = await prisma.shift.findFirst({
      where: {
        staffId,
        closedAt: null,
      },
    });

    if (existingOpen) {
      return res.status(400).json({
        success: false,
        message:
          "Kamu masih memiliki shift yang aktif. Tutup shift lama terlebih dahulu.",
      });
    }

    const shift = await prisma.shift.create({
      data: {
        staffId,
        kasAwal: Number(kasAwal),
      },
      include: {
        staff: { select: { id: true, name: true } },
      },
    });

    res.status(201).json({
      success: true,
      message: "Shift kasir berhasil dibuka.",
      data: shift,
    });
  } catch (error) {
    console.error("Open shift error:", error);
    res
      .status(500)
      .json({ success: false, message: "Gagal membuka shift kasir." });
  }
};

// POST /api/shifts/:id/close (Kasir & Admin)
const closeShift = async (req, res) => {
  try {
    const { id } = req.params;
    const kasAkhir = req.body.kasAkhir ?? req.body.kasFisikAkhir;

    if (kasAkhir === undefined || Number(kasAkhir) < 0) {
      return res.status(400).json({
        success: false,
        message: "Jumlah kas akhir laci wajib diisi.",
      });
    }

    const shift = await prisma.shift.findUnique({ where: { id: Number(id) } });
    if (!shift || shift.closedAt !== null) {
      return res.status(400).json({
        success: false,
        message: "Shift tidak ditemukan atau sudah ditutup.",
      });
    }

    if (shift.staffId !== req.user.id && req.user.role !== "ADMIN") {
      return res.status(403).json({
        success: false,
        message: "Kamu tidak berhak menutup shift milik pegawai lain.",
      });
    }

    const closedAt = new Date();

    // Hitung total pembayaran yang masuk selama rentang waktu shift ini
    const payments = await prisma.payment.findMany({
      where: {
        status: "PAID",
        createdAt: {
          gte: shift.openedAt,
          lte: closedAt,
        },
      },
    });

    const totalTunaiSistem = payments
      .filter((p) => p.metode === "CASH")
      .reduce((sum, p) => sum + p.jumlah, 0);

    const totalNonTunaiSistem = payments
      .filter((p) => p.metode !== "CASH")
      .reduce((sum, p) => sum + p.jumlah, 0);

    const ekspektasiKasLaci = shift.kasAwal + totalTunaiSistem;
    const selisih = Number(kasAkhir) - ekspektasiKasLaci;

    const closedShift = await prisma.shift.update({
      where: { id: shift.id },
      data: {
        closedAt,
        kasAkhir: Number(kasAkhir),
        selisih,
      },
    });

    res.status(200).json({
      success: true,
      message: "Shift kasir berhasil ditutup.",
      rekap: {
        kasAwal: shift.kasAwal,
        totalTunaiSistem,
        totalNonTunaiSistem,
        ekspektasiKasLaci,
        kasAkhir: Number(kasAkhir),
        selisih,
      },
      data: closedShift,
    });
  } catch (error) {
    console.error("Close shift error:", error);
    res
      .status(500)
      .json({ success: false, message: "Gagal menutup shift kasir." });
  }
};

// GET /api/shifts (Admin - Riwayat Semua Shift)
const getAllShifts = async (req, res) => {
  try {
    const shifts = await prisma.shift.findMany({
      include: {
        staff: { select: { id: true, name: true, role: true } },
      },
      orderBy: { openedAt: "desc" },
      take: 30,
    });

    res.status(200).json({ success: true, data: shifts });
  } catch (error) {
    res
      .status(500)
      .json({ success: false, message: "Gagal memuat riwayat shift." });
  }
};

module.exports = {
  getCurrentShift,
  openShift,
  closeShift,
  getAllShifts,
};
