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

// Helper cek kelayakan & penalti reservasi member
const checkMemberReservationEligibility = async (memberId) => {
  const now = new Date();

  // 1. Cek apakah sedang memiliki sesi bermain aktif
  const activeSession = await prisma.rentalSession.findFirst({
    where: {
      customerId: memberId,
      status: { in: ["RUNNING", "PAUSED"] },
    },
    include: { unit: true },
  });

  if (activeSession) {
    return {
      allowed: false,
      reason: `Kamu sedang bermain di unit ${activeSession.unit.kode}. Selesaikan sesi terlebih dahulu sebelum membuat reservasi baru.`,
    };
  }

  // 2. Cek apakah masih memiliki reservasi ACTIVE
  const existingActive = await prisma.reservation.findFirst({
    where: { memberId, status: "ACTIVE" },
  });

  if (existingActive) {
    return {
      allowed: false,
      reason:
        "Kamu masih memiliki reservasi aktif. Selesaikan atau batalkan terlebih dahulu.",
    };
  }

  // 3. Cek penalti No-Show (EXPIRED) dalam 30 hari terakhir
  const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
  const recentNoShows = await prisma.reservation.findMany({
    where: {
      memberId,
      status: "EXPIRED",
      updatedAt: { gte: thirtyDaysAgo },
    },
    orderBy: { updatedAt: "desc" },
  });

  // Jika sudah >= 3x No-Show dalam 30 hari -> Bekukan reservasi 7 hari dari No-Show terakhir
  if (recentNoShows.length >= 3) {
    const lastPenalty = new Date(recentNoShows[0].updatedAt);
    const freezeUntil = new Date(
      lastPenalty.getTime() + 7 * 24 * 60 * 60 * 1000
    );
    if (now < freezeUntil) {
      return {
        allowed: false,
        reason: `Akunmu terkena pembekuan reservasi online (3x tidak hadir/hangus) hingga ${freezeUntil.toLocaleString(
          "id-ID",
          {
            day: "2-digit",
            month: "short",
            hour: "2-digit",
            minute: "2-digit",
          }
        )}. Silakan datang langsung (walk-in) ke kasir.`,
      };
    }
  }

  // 4. Cek Cooldown 24 jam setelah 1x No-Show (EXPIRED)
  if (recentNoShows.length > 0) {
    const lastNoShow = new Date(recentNoShows[0].updatedAt);
    const cooldownUntil = new Date(lastNoShow.getTime() + 24 * 60 * 60 * 1000);
    if (now < cooldownUntil) {
      return {
        allowed: false,
        reason: `Penalti No-Show: Reservasi sebelumnya hangus karena tidak check-in. Kamu baru bisa reservasi lagi setelah ${cooldownUntil.toLocaleString(
          "id-ID",
          {
            day: "2-digit",
            month: "short",
            hour: "2-digit",
            minute: "2-digit",
          }
        )}.`,
      };
    }
  }

  // 5. Cek Jeda (Cooldown) 30 menit setelah pembatalan manual (CANCELLED)
  const lastCancelled = await prisma.reservation.findFirst({
    where: {
      memberId,
      status: "CANCELLED",
    },
    orderBy: { updatedAt: "desc" },
  });

  if (lastCancelled) {
    const cancelCooldownUntil = new Date(
      new Date(lastCancelled.updatedAt).getTime() + 30 * 60 * 1000
    );
    if (now < cancelCooldownUntil) {
      const sisaMenit = Math.ceil(
        (cancelCooldownUntil.getTime() - now.getTime()) / 60000
      );
      return {
        allowed: false,
        reason: `Jeda anti-spam: Tunggu ${sisaMenit} menit lagi setelah pembatalan reservasi sebelumnya.`,
      };
    }
  }

  return {
    allowed: true,
    noShowCount30d: recentNoShows.length,
  };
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

    // Validasi kelayakan, jeda, dan penalti member
    const eligibility = await checkMemberReservationEligibility(memberId);
    if (!eligibility.allowed) {
      return res.status(403).json({
        success: false,
        message: eligibility.reason,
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

    // Batasi booking maksimal 2 jam ke depan agar adil bagi pengunjung walk-in
    const maxAdvanceMs = 2 * 60 * 60 * 1000;
    if (startTime.getTime() - now.getTime() > maxAdvanceMs) {
      return res.status(400).json({
        success: false,
        message:
          "Reservasi hanya dapat dibuat maksimal 2 jam sebelum waktu kedatangan.",
      });
    }

    // Durasi tahan unit dikunci antara 15 hingga 30 menit agar tidak mengunci unit terlalu lama
    const durationHold = Math.min(Math.max(Number(holdMinutes) || 15, 15), 30);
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
      } berhasil direservasi hingga ${holdUntil.toLocaleTimeString("id-ID", {
        hour: "2-digit",
        minute: "2-digit",
      })}. Harap check-in tepat waktu untuk menghindari penalti No-Show.`,
      data: reservation,
    });
  } catch (error) {
    console.error("Create reservation error:", error);
    res.status(400).json({ success: false, message: error.message });
  }
};

// GET /api/reservations/my (Member - Riwayat, Status Penalti, & Reservasi Aktif Sendiri)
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

    const eligibility = await checkMemberReservationEligibility(req.user.id);

    res.status(200).json({
      success: true,
      eligibility,
      data: reservations,
    });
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
      message:
        req.user.role === "PELANGGAN"
          ? `Reservasi unit ${reservation.unit.kode} dibatalkan. Jeda 30 menit berlaku sebelum reservasi berikutnya.`
          : `Reservasi unit ${reservation.unit.kode} dibatalkan oleh kasir.`,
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
