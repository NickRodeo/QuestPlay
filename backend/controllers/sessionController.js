const prisma = require("../config/db");
const { broadcastBoardUpdate } = require("../utils/sseManager");

// Helper hitung durasi & biaya berjalan/final di server
const calculateLiveBilling = (session, now = new Date()) => {
  const endRef = session.endedAt
    ? new Date(session.endedAt)
    : session.status === "PAUSED" && session.pausedAt
    ? new Date(session.pausedAt)
    : now;

  const elapsedSeconds = Math.max(
    0,
    Math.floor(
      (endRef.getTime() - new Date(session.startedAt).getTime()) / 1000
    )
  );
  const durasiDetik = Math.max(0, elapsedSeconds - session.totalPauseSeconds);
  const estimasiBiaya = Math.round(
    (session.tarifSnapshot / 3600) * durasiDetik
  );

  return { durasiDetik, estimasiBiaya };
};

// ==========================================
// 1. PAPAN PERANGKAT PUBLIK (Tanpa Login)
// ==========================================

// GET /api/sessions/public
const getPublicBoard = async (req, res) => {
  try {
    const serverNow = new Date();

    // Otomatis hanguskan reservasi yang melewati holdUntil
    const expiredReservations = await prisma.reservation.findMany({
      where: {
        status: "ACTIVE",
        holdUntil: { lt: serverNow },
      },
    });

    if (expiredReservations.length > 0) {
      await prisma.$transaction(async (tx) => {
        for (const r of expiredReservations) {
          await tx.reservation.update({
            where: { id: r.id },
            data: { status: "EXPIRED" },
          });
          await tx.unit.updateMany({
            where: { id: r.unitId, status: "RESERVED" },
            data: { status: "AVAILABLE" },
          });
        }
      });
    }

    const units = await prisma.unit.findMany({
      include: {
        category: true,
        rentalSessions: {
          where: { status: { in: ["RUNNING", "PAUSED"] } },
          take: 1,
        },
        reservations: {
          where: { status: "ACTIVE", holdUntil: { gte: serverNow } },
          orderBy: { reservedFor: "asc" },
          take: 1,
        },
      },
      orderBy: { kode: "asc" },
    });

    // Susun kartu papan publik (privasi terjaga: tanpa nama pelanggan/jajanan)
    const board = units.map((u) => {
      const activeSession = u.rentalSessions[0] || null;
      const activeReservation = u.reservations[0] || null;

      let billing = null;
      if (activeSession) {
        const calc = calculateLiveBilling(activeSession, serverNow);
        billing = {
          sessionId: activeSession.id,
          status: activeSession.status,
          startedAt: activeSession.startedAt,
          pausedAt: activeSession.pausedAt,
          totalPauseSeconds: activeSession.totalPauseSeconds,
          tarifPerJam: activeSession.tarifSnapshot,
          durasiDetik: calc.durasiDetik,
          estimasiBiaya: calc.estimasiBiaya,
        };
      }

      return {
        id: u.id,
        kode: u.kode,
        kategori: u.category.nama,
        tarifPerJam: u.category.tarifPerJam,
        status: u.status,
        description: u.description,
        locationTags: u.locationTags,
        ratingAvg: u.ratingCount >= 3 ? u.ratingAvg : null,
        ratingCount: u.ratingCount,
        billing,
        reservation: activeReservation
          ? {
              reservedFor: activeReservation.reservedFor,
              holdUntil: activeReservation.holdUntil,
            }
          : null,
      };
    });

    // Ringkasan per kategori ("PS5: 1 kosong · Xbox: penuh")
    const categorySummary = {};
    units.forEach((u) => {
      const catName = u.category.nama;
      if (!categorySummary[catName]) {
        categorySummary[catName] = { total: 0, available: 0 };
      }
      categorySummary[catName].total += 1;
      if (u.status === "AVAILABLE") categorySummary[catName].available += 1;
    });

    res.status(200).json({
      success: true,
      serverNow,
      categorySummary,
      data: board,
    });
  } catch (error) {
    console.error("Public board error:", error);
    res.status(500).json({
      success: false,
      message: "Gagal memuat papan perangkat publik.",
    });
  }
};

// ==========================================
// 2. KONTROL SESI KASIR (Admin & Pegawai)
// ==========================================

// POST /api/sessions/start
const startSession = async (req, res) => {
  try {
    const { unitId, namaPelanggan, memberCode, reservationId } = req.body;
    const operatorId = req.user.id;

    if (!unitId) {
      return res
        .status(400)
        .json({ success: false, message: "unitId wajib diisi." });
    }

    const result = await prisma.$transaction(async (tx) => {
      const unit = await tx.unit.findUnique({
        where: { id: Number(unitId) },
        include: { category: true },
      });

      if (!unit) throw new Error("Unit tidak ditemukan.");
      if (
        unit.status === "OCCUPIED" ||
        unit.status === "PAUSED" ||
        unit.status === "MAINTENANCE"
      ) {
        throw new Error(
          `Unit ${unit.kode} sedang berstatus ${unit.status} dan tidak bisa dimulai.`
        );
      }
      if (
        unit.status === "RESERVED" &&
        !reservationId &&
        req.user.role !== "ADMIN"
      ) {
        throw new Error(
          `Unit ${unit.kode} sedang ditahan reservasi. Gunakan reservasi atau override Admin.`
        );
      }

      let customerId = null;
      if (memberCode) {
        const member = await tx.user.findUnique({ where: { memberCode } });
        if (!member) throw new Error("Kode member tidak ditemukan.");
        customerId = member.id;
      }

      const session = await tx.rentalSession.create({
        data: {
          unitId: unit.id,
          operatorId,
          customerId,
          namaPelanggan: namaPelanggan || null,
          tarifSnapshot: unit.category.tarifPerJam,
          status: "RUNNING",
        },
        include: { unit: { include: { category: true } } },
      });

      await tx.unit.update({
        where: { id: unit.id },
        data: { status: "OCCUPIED" },
      });

      if (reservationId) {
        await tx.reservation.update({
          where: { id: Number(reservationId) },
          data: { status: "COMPLETED", sessionId: session.id },
        });
      }

      return session;
    });

    broadcastBoardUpdate("SESSION_STARTED", { unitId: result.unitId });

    res.status(201).json({
      success: true,
      message: `Sesi dimulai pada unit ${result.unit.kode}.`,
      data: result,
    });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

// POST /api/sessions/:id/pause
const pauseSession = async (req, res) => {
  try {
    const { id } = req.params;
    const now = new Date();

    const session = await prisma.rentalSession.findUnique({
      where: { id: Number(id) },
    });
    if (!session || session.status !== "RUNNING") {
      return res
        .status(400)
        .json({
          success: false,
          message: "Sesi tidak dalam kondisi berjalan.",
        });
    }

    const updated = await prisma.$transaction(async (tx) => {
      const s = await tx.rentalSession.update({
        where: { id: session.id },
        data: { status: "PAUSED", pausedAt: now },
      });
      await tx.unit.update({
        where: { id: session.unitId },
        data: { status: "PAUSED" },
      });
      return s;
    });

    broadcastBoardUpdate("SESSION_PAUSED", { unitId: session.unitId });

    res.status(200).json({
      success: true,
      message: "Sesi dijeda.",
      data: updated,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: "Gagal menjeda sesi." });
  }
};

// POST /api/sessions/:id/resume
const resumeSession = async (req, res) => {
  try {
    const { id } = req.params;
    const now = new Date();

    const session = await prisma.rentalSession.findUnique({
      where: { id: Number(id) },
    });
    if (!session || session.status !== "PAUSED" || !session.pausedAt) {
      return res
        .status(400)
        .json({ success: false, message: "Sesi tidak dalam kondisi dijeda." });
    }

    const additionalPause = Math.max(
      0,
      Math.floor((now.getTime() - new Date(session.pausedAt).getTime()) / 1000)
    );

    const updated = await prisma.$transaction(async (tx) => {
      const s = await tx.rentalSession.update({
        where: { id: session.id },
        data: {
          status: "RUNNING",
          pausedAt: null,
          totalPauseSeconds: session.totalPauseSeconds + additionalPause,
        },
      });
      await tx.unit.update({
        where: { id: session.unitId },
        data: { status: "OCCUPIED" },
      });
      return s;
    });

    broadcastBoardUpdate("SESSION_RESUMED", { unitId: session.unitId });

    res.status(200).json({
      success: true,
      message: "Sesi dilanjutkan kembali.",
      data: updated,
    });
  } catch (error) {
    res
      .status(500)
      .json({ success: false, message: "Gagal melanjutkan sesi." });
  }
};

// POST /api/sessions/:id/move (Pindah Unit)
const moveSessionUnit = async (req, res) => {
  try {
    const { id } = req.params;
    const { targetUnitId } = req.body;

    const session = await prisma.rentalSession.findUnique({
      where: { id: Number(id) },
    });
    if (!session || !["RUNNING", "PAUSED"].includes(session.status)) {
      return res
        .status(400)
        .json({ success: false, message: "Sesi aktif tidak ditemukan." });
    }

    const updated = await prisma.$transaction(async (tx) => {
      const targetUnit = await tx.unit.findUnique({
        where: { id: Number(targetUnitId) },
      });
      if (!targetUnit || targetUnit.status !== "AVAILABLE") {
        throw new Error("Unit tujuan tidak tersedia.");
      }

      await tx.unit.update({
        where: { id: session.unitId },
        data: { status: "AVAILABLE" },
      });

      await tx.unit.update({
        where: { id: targetUnit.id },
        data: { status: session.status === "PAUSED" ? "PAUSED" : "OCCUPIED" },
      });

      return tx.rentalSession.update({
        where: { id: session.id },
        data: { unitId: targetUnit.id },
        include: { unit: true },
      });
    });

    broadcastBoardUpdate("SESSION_MOVED", {
      fromUnitId: session.unitId,
      toUnitId: updated.unitId,
    });

    res.status(200).json({
      success: true,
      message: `Sesi dipindahkan ke unit ${updated.unit.kode}.`,
      data: updated,
    });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

// POST /api/sessions/:id/stop (Stop & Bekukan Tagihan Final)
const stopSession = async (req, res) => {
  try {
    const { id } = req.params;
    const now = new Date();

    const session = await prisma.rentalSession.findUnique({
      where: { id: Number(id) },
      include: {
        unit: true,
        foodOrders: { where: { paymentStatus: "PENDING" } },
      },
    });

    if (!session || !["RUNNING", "PAUSED"].includes(session.status)) {
      return res
        .status(400)
        .json({
          success: false,
          message: "Sesi sudah selesai atau tidak valid.",
        });
    }

    let finalPauseSeconds = session.totalPauseSeconds;
    if (session.status === "PAUSED" && session.pausedAt) {
      finalPauseSeconds += Math.max(
        0,
        Math.floor(
          (now.getTime() - new Date(session.pausedAt).getTime()) / 1000
        )
      );
    }

    const elapsedSeconds = Math.max(
      0,
      Math.floor((now.getTime() - new Date(session.startedAt).getTime()) / 1000)
    );
    const durasiDetik = Math.max(0, elapsedSeconds - finalPauseSeconds);
    const subtotalBilling = Math.round(
      (session.tarifSnapshot / 3600) * durasiDetik
    );
    const totalJajananBelumBayar = session.foodOrders.reduce(
      (acc, o) => acc + o.total,
      0
    );
    const grandTotal = subtotalBilling + totalJajananBelumBayar;

    const stopped = await prisma.$transaction(async (tx) => {
      const s = await tx.rentalSession.update({
        where: { id: session.id },
        data: {
          status: "COMPLETED",
          endedAt: now,
          pausedAt: null,
          totalPauseSeconds: finalPauseSeconds,
          durasiDetik,
          subtotal: subtotalBilling,
          total: grandTotal,
        },
        include: { unit: true, foodOrders: true },
      });

      await tx.unit.update({
        where: { id: session.unitId },
        data: { status: "AVAILABLE" },
      });

      return s;
    });

    broadcastBoardUpdate("SESSION_STOPPED", { unitId: session.unitId });

    res.status(200).json({
      success: true,
      message: `Sesi ${stopped.unit.kode} dihentikan. Tagihan final siap dibayar.`,
      rincian: {
        durasiDetik,
        tarifPerJam: session.tarifSnapshot,
        subtotalBilling,
        totalJajanan: totalJajananBelumBayar,
        grandTotal,
      },
      data: stopped,
    });
  } catch (error) {
    console.error("Stop session error:", error);
    res
      .status(500)
      .json({ success: false, message: "Gagal menghentikan sesi." });
  }
};

// GET /api/sessions/active (Kasir - Lihat Semua Sesi Aktif + Nama Pelanggan)
const getActiveSessions = async (req, res) => {
  try {
    const serverNow = new Date();
    const sessions = await prisma.rentalSession.findMany({
      where: {
        OR: [
          { status: { in: ["RUNNING", "PAUSED"] } },
          { status: "COMPLETED", paymentStatus: "PENDING" },
        ],
      },
      include: {
        unit: { include: { category: true } },
        customer: {
          select: { id: true, memberCode: true, name: true, phone: true },
        },
        foodOrders: { include: { items: { include: { product: true } } } },
      },
      orderBy: { startedAt: "desc" },
    });

    const enriched = sessions.map((s) => ({
      ...s,
      live: calculateLiveBilling(s, serverNow),
    }));

    res.status(200).json({
      success: true,
      serverNow,
      data: enriched,
    });
  } catch (error) {
    res
      .status(500)
      .json({ success: false, message: "Gagal memuat sesi aktif." });
  }
};

module.exports = {
  getPublicBoard,
  startSession,
  pauseSession,
  resumeSession,
  moveSessionUnit,
  stopSession,
  getActiveSessions,
};
