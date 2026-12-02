const prisma = require("../config/db");
const { broadcastBoardUpdate } = require("../utils/sseManager");

// POST /api/reviews (Member - Beri Rating & Ulasan Setelah Sesi Selesai)
const createReview = async (req, res) => {
  try {
    const { sessionId, rating, tags, comment } = req.body;
    const memberId = req.user.id;

    const ratingNum = Number(rating);
    if (!sessionId || !ratingNum || ratingNum < 1 || ratingNum > 5) {
      return res.status(400).json({
        success: false,
        message: "sessionId wajib diisi dan rating harus bernilai 1 sampai 5.",
      });
    }

    const result = await prisma.$transaction(async (tx) => {
      const session = await tx.rentalSession.findUnique({
        where: { id: Number(sessionId) },
      });

      if (!session) throw new Error("Sesi rental tidak ditemukan.");
      if (session.customerId !== memberId) {
        throw new Error(
          "Kamu hanya bisa mengulas sesi bermain milikmu sendiri."
        );
      }
      if (session.status !== "COMPLETED") {
        throw new Error("Ulasan hanya dapat diberikan setelah sesi selesai.");
      }

      const existingReview = await tx.unitReview.findUnique({
        where: { sessionId: session.id },
      });
      if (existingReview) {
        throw new Error("Sesi ini sudah pernah kamu ulas.");
      }

      const review = await tx.unitReview.create({
        data: {
          sessionId: session.id,
          unitId: session.unitId,
          memberId,
          rating: ratingNum,
          tags: Array.isArray(tags) ? tags : [],
          comment: comment || null,
        },
      });

      // Hitung ulang rata-rata rating unit
      const agg = await tx.unitReview.aggregate({
        where: { unitId: session.unitId },
        _avg: { rating: true },
        _count: { rating: true },
      });

      const updatedUnit = await tx.unit.update({
        where: { id: session.unitId },
        data: {
          ratingAvg: Number((agg._avg.rating || 0).toFixed(2)),
          ratingCount: agg._count.rating,
        },
      });

      return { review, updatedUnit };
    });

    broadcastBoardUpdate("UNIT_REVIEWED", { unitId: result.updatedUnit.id });

    res.status(201).json({
      success: true,
      message: "Terima kasih! Ulasan unit berhasil disimpan.",
      data: result.review,
      unitRating: {
        ratingAvg: result.updatedUnit.ratingAvg,
        ratingCount: result.updatedUnit.ratingCount,
      },
    });
  } catch (error) {
    console.error("Create review error:", error);
    res.status(400).json({ success: false, message: error.message });
  }
};

// GET /api/reviews/unit/:unitId (Publik - Lihat Ulasan Unit)
const getUnitReviews = async (req, res) => {
  try {
    const { unitId } = req.params;

    const reviews = await prisma.unitReview.findMany({
      where: { unitId: Number(unitId) },
      include: {
        member: { select: { id: true, name: true, memberCode: true } },
      },
      orderBy: { createdAt: "desc" },
    });

    res.status(200).json({ success: true, data: reviews });
  } catch (error) {
    res
      .status(500)
      .json({ success: false, message: "Gagal memuat ulasan unit." });
  }
};

// GET /api/reviews/my-sessions (Member - Riwayat Bermain & Status Ulasan)
const getMySessionHistory = async (req, res) => {
  try {
    const sessions = await prisma.rentalSession.findMany({
      where: { customerId: req.user.id },
      include: {
        unit: { include: { category: true } },
        foodOrders: { include: { items: { include: { product: true } } } },
        unitReview: true,
      },
      orderBy: { startedAt: "desc" },
    });

    const totalDetikBermain = sessions.reduce(
      (sum, s) => sum + s.durasiDetik,
      0
    );

    res.status(200).json({
      success: true,
      stats: {
        totalSesi: sessions.length,
        totalJamBermain: Number((totalDetikBermain / 3600).toFixed(1)),
      },
      data: sessions,
    });
  } catch (error) {
    res
      .status(500)
      .json({ success: false, message: "Gagal memuat riwayat sesi member." });
  }
};

module.exports = {
  createReview,
  getUnitReviews,
  getMySessionHistory,
};
