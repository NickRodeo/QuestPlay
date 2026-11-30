const prisma = require("../config/db");
const { broadcastBoardUpdate } = require("../utils/sseManager");

// Helper bersihkan reservasi kadaluarsa otomatis
const expireOverdueReservations = async () => {
  const now = new Date();
  const expiredList = await prisma.reservation.findMany({
    where: {
      status: "ACTIVE",
      holdUntil: { lt: now },
    },
  });

  if (expiredList.length > 0) {
    await prisma.$transaction(async (tx) => {
      for (const r of expiredList) {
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
    broadcastBoardUpdate("RESERVATIONS_EXPIRED");
  }
};

// POST /api/reservations (Member / Pelanggan)
const createReservation = async (req, res) => {
  try {
    await expireOverdueReservations();

    const { unitId, reservedFor, holdMinutes } = req.body;
    const memberId = req.user.id;

    if (!unitId) {
      return res.status(400).json({
        success: false,
        message: "unitId wajib diisi.",
      });
    }

    // Batasi 1 reservasi aktif per member agar tidak menimbun unit
    const existingActive = await prisma.reservation.findFirst({
      where: {
        memberId,
        status: "ACTIVE",
      },
    });

    if (existingActive) {
      return res.status(400).json({
        success: false,
        message:
          "Kamu masih memiliki reservasi aktif. Selesaikan atau batalkan terlebih dahulu.",
      });
    }

    const now = new Date();
    const startTime = reservedFor ? new Date(reservedFor) : now;
    if (isNaN(startTime.getTime())) {
      return res.status(400).json({
        success: false,
        message: "Format waktu reservedFor tidak valid.",
      });
    }

    // Default tahan unit selama 15 menit dari waktu kedatangan (maks 60 menit)
    const durationHold = Math.min(Math.max(Number(holdMinutes) || 15, 5), 60);
    const holdUntil = new Date(
      Math.max(startTime.getTime(), now.getTime()) + durationHold * 60 * 1000
    );

    const reservation = await prisma.$transaction(async (tx) => {
      const unit = await tx.unit.findUnique({
        where: { id: Number(unitId) },
        include: { category: true },
      });

      if (!unit) throw new Error("Unit tidak ditemukan.");
      if (unit.status !== "AVAILABLE") {
        throw new Error(
          `Unit ${unit.kode} sedang berstatus ${unit.status} dan tidak bisa direservasi.`
        );
      }

      const created = await tx.reservation.create({
        data: {
          unitId: unit.id,
          memberId,
          reservedFor: startTime,
          holdUntil,
          status: "ACTIVE",
        },
        include: {
          unit: { include: { category: true } },
          member: { select: { id: true, name: true, memberCode: true } },
        },
      });

      await tx.unit.update({
        where: { id: unit.id },
        data: { status: "RESERVED" },
      });

      return created;
    });

    broadcastBoardUpdate("RESERVATION_CREATED", { unitId: reservation.unitId });

    res.status(201).json({
      success: true,
      message: `Unit ${
        reservation.unit.kode
      } berhasil direservasi hingga ${holdUntil.toLocaleTimeString("id-ID")}.`,
      data: reservation,
    });
  } catch (error) {
    console.error("Create reservation error:", error);
    res.status(400).json({ success: false, message: error.message });
  }
};

// GET /api/reservations/my (Member - Riwayat & Reservasi Aktif Sendiri)
const getMyReservations = async (req, res) => {
  try {
    await expireOverdueReservations();

    const reservations = await prisma.reservation.findMany({
      where: { memberId: req.user.id },
      include: {
        unit: { include: { category: true } },
      },
      orderBy: { createdAt: "desc" },
    });

    res.status(200).json({ success: true, data: reservations });
  } catch (error) {
    res
      .status(500)
      .json({ success: false, message: "Gagal memuat riwayat reservasi." });
  }
};

// GET /api/reservations (Admin & Pegawai - Semua Reservasi Aktif/Terbaru)
const getAllReservations = async (req, res) => {
  try {
    await expireOverdueReservations();

    const { status } = req.query;
    const whereClause = {};
    if (status) whereClause.status = status;

    const reservations = await prisma.reservation.findMany({
      where: whereClause,
      include: {
        unit: { include: { category: true } },
        member: {
          select: { id: true, name: true, memberCode: true, phone: true },
        },
      },
      orderBy: { reservedFor: "asc" },
    });

    res.status(200).json({ success: true, data: reservations });
  } catch (error) {
    res
      .status(500)
      .json({ success: false, message: "Gagal memuat daftar reservasi." });
  }
};

// PATCH /api/reservations/:id/cancel (Member Pemilik / Admin / Pegawai)
const cancelReservation = async (req, res) => {
  try {
    const { id } = req.params;

    const reservation = await prisma.reservation.findUnique({
      where: { id: Number(id) },
      include: { unit: true },
    });

    if (!reservation) {
      return res
        .status(404)
        .json({ success: false, message: "Reservasi tidak ditemukan." });
    }

    if (req.user.role === "PELANGGAN" && reservation.memberId !== req.user.id) {
      return res.status(403).json({
        success: false,
        message: "Kamu tidak berhak membatalkan reservasi milik member lain.",
      });
    }

    if (reservation.status !== "ACTIVE") {
      return res.status(400).json({
        success: false,
        message: `Reservasi tidak dapat dibatalkan karena berstatus ${reservation.status}.`,
      });
    }

    const updated = await prisma.$transaction(async (tx) => {
      const r = await tx.reservation.update({
        where: { id: reservation.id },
        data: { status: "CANCELLED" },
      });

      await tx.unit.updateMany({
        where: { id: reservation.unitId, status: "RESERVED" },
        data: { status: "AVAILABLE" },
      });

      return r;
    });

    broadcastBoardUpdate("RESERVATION_CANCELLED", {
      unitId: reservation.unitId,
    });

    res.status(200).json({
      success: true,
      message: `Reservasi unit ${reservation.unit.kode} dibatalkan.`,
      data: updated,
    });
  } catch (error) {
    res
      .status(500)
      .json({ success: false, message: "Gagal membatalkan reservasi." });
  }
};

// POST /api/reservations/:id/checkin (Admin & Pegawai - Ubah Reservasi Jadi Sesi Bermain)
const checkinReservation = async (req, res) => {
  try {
    await expireOverdueReservations();

    const { id } = req.params;
    const operatorId = req.user.id;

    const reservation = await prisma.reservation.findUnique({
      where: { id: Number(id) },
      include: {
        unit: { include: { category: true } },
        member: true,
      },
    });

    if (!reservation) {
      return res
        .status(404)
        .json({ success: false, message: "Reservasi tidak ditemukan." });
    }

    if (reservation.status !== "ACTIVE") {
      return res.status(400).json({
        success: false,
        message: `Reservasi tidak aktif (status: ${reservation.status}).`,
      });
    }

    const result = await prisma.$transaction(async (tx) => {
      const session = await tx.rentalSession.create({
        data: {
          unitId: reservation.unitId,
          operatorId,
          customerId: reservation.memberId,
          namaPelanggan: reservation.member.name,
          tarifSnapshot: reservation.unit.category.tarifPerJam,
          status: "RUNNING",
        },
        include: { unit: { include: { category: true } } },
      });

      const updatedRes = await tx.reservation.update({
        where: { id: reservation.id },
        data: {
          status: "COMPLETED",
          sessionId: session.id,
        },
      });

      await tx.unit.update({
        where: { id: reservation.unitId },
        data: { status: "OCCUPIED" },
      });

      return { reservation: updatedRes, session };
    });

    broadcastBoardUpdate("SESSION_STARTED", { unitId: reservation.unitId });

    res.status(200).json({
      success: true,
      message: `Check-in berhasil! Sesi bermain dimulai pada unit ${reservation.unit.kode}.`,
      data: result,
    });
  } catch (error) {
    console.error("Checkin reservation error:", error);
    res
      .status(500)
      .json({ success: false, message: "Gagal memproses check-in reservasi." });
  }
};

module.exports = {
  createReservation,
  getMyReservations,
  getAllReservations,
  cancelReservation,
  checkinReservation,
};
