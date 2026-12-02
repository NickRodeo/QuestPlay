const prisma = require("../config/db");

// ==========================================
// KATEGORI UNIT
// ==========================================

// GET /api/units/categories (Publik)
const getAllCategories = async (req, res) => {
  try {
    const categories = await prisma.unitCategory.findMany({
      include: {
        _count: {
          select: { units: true },
        },
      },
      orderBy: { tarifPerJam: "asc" },
    });

    res.status(200).json({
      success: true,
      data: categories,
    });
  } catch (error) {
    console.error("Get categories error:", error);
    res.status(500).json({
      success: false,
      message: "Gagal memuat kategori unit.",
    });
  }
};

// POST /api/units/categories (Admin Only)
const createCategory = async (req, res) => {
  try {
    const { nama, tarifPerJam } = req.body;

    if (!nama || tarifPerJam === undefined) {
      return res.status(400).json({
        success: false,
        message: "Nama kategori dan tarif per jam wajib diisi.",
      });
    }

    const existing = await prisma.unitCategory.findUnique({ where: { nama } });
    if (existing) {
      return res.status(409).json({
        success: false,
        message: "Nama kategori sudah ada.",
      });
    }

    const category = await prisma.unitCategory.create({
      data: {
        nama,
        tarifPerJam: Number(tarifPerJam),
      },
    });

    res.status(201).json({
      success: true,
      message: "Kategori unit berhasil ditambahkan.",
      data: category,
    });
  } catch (error) {
    console.error("Create category error:", error);
    res.status(500).json({
      success: false,
      message: "Gagal menambahkan kategori unit.",
    });
  }
};

// PUT /api/units/categories/:id (Admin Only)
const updateCategory = async (req, res) => {
  try {
    const { id } = req.params;
    const { nama, tarifPerJam } = req.body;

    const updated = await prisma.unitCategory.update({
      where: { id: Number(id) },
      data: {
        ...(nama && { nama }),
        ...(tarifPerJam !== undefined && { tarifPerJam: Number(tarifPerJam) }),
      },
    });

    res.status(200).json({
      success: true,
      message: "Kategori unit berhasil diperbarui.",
      data: updated,
    });
  } catch (error) {
    console.error("Update category error:", error);
    res.status(500).json({
      success: false,
      message: "Gagal memperbarui kategori unit.",
    });
  }
};

// ==========================================
// UNIT PERANGKAT
// ==========================================

// GET /api/units (Publik)
const getAllUnits = async (req, res) => {
  try {
    const { status, categoryId } = req.query;

    const whereClause = {};
    if (status) whereClause.status = status;
    if (categoryId) whereClause.categoryId = Number(categoryId);

    const units = await prisma.unit.findMany({
      where: whereClause,
      include: {
        category: true,
      },
      orderBy: { kode: "asc" },
    });

    const summary = {
      total: units.length,
      available: units.filter((u) => u.status === "AVAILABLE").length,
      reserved: units.filter((u) => u.status === "RESERVED").length,
      occupied: units.filter((u) => u.status === "OCCUPIED").length,
      paused: units.filter((u) => u.status === "PAUSED").length,
      maintenance: units.filter((u) => u.status === "MAINTENANCE").length,
    };

    res.status(200).json({
      success: true,
      summary,
      data: units,
    });
  } catch (error) {
    console.error("Get units error:", error);
    res.status(500).json({
      success: false,
      message: "Gagal memuat daftar unit.",
    });
  }
};

// GET /api/units/:id (Publik - Detail Unit & Ulasan)
const getUnitById = async (req, res) => {
  try {
    const { id } = req.params;

    const unit = await prisma.unit.findUnique({
      where: { id: Number(id) },
      include: {
        category: true,
        unitReviews: {
          include: {
            member: {
              select: { id: true, name: true },
            },
          },
          orderBy: { createdAt: "desc" },
          take: 10,
        },
      },
    });

    if (!unit) {
      return res.status(404).json({
        success: false,
        message: "Unit tidak ditemukan.",
      });
    }

    res.status(200).json({
      success: true,
      data: unit,
    });
  } catch (error) {
    console.error("Get unit detail error:", error);
    res.status(500).json({
      success: false,
      message: "Gagal memuat detail unit.",
    });
  }
};

// POST /api/units (Admin Only)
const createUnit = async (req, res) => {
  try {
    const { kode, categoryId, description, locationTags } = req.body;

    if (!kode || !categoryId) {
      return res.status(400).json({
        success: false,
        message: "Kode unit dan kategori wajib diisi.",
      });
    }

    const existing = await prisma.unit.findUnique({ where: { kode } });
    if (existing) {
      return res.status(409).json({
        success: false,
        message: "Kode unit sudah digunakan.",
      });
    }

    const unit = await prisma.unit.create({
      data: {
        kode,
        categoryId: Number(categoryId),
        description: description || null,
        locationTags: locationTags || [],
        status: "AVAILABLE",
      },
      include: { category: true },
    });

    res.status(201).json({
      success: true,
      message: `Unit ${unit.kode} berhasil ditambahkan.`,
      data: unit,
    });
  } catch (error) {
    console.error("Create unit error:", error);
    res.status(500).json({
      success: false,
      message: "Gagal menambahkan unit.",
    });
  }
};

// PUT /api/units/:id (Admin Only)
const updateUnit = async (req, res) => {
  try {
    const { id } = req.params;
    const { kode, categoryId, description, locationTags } = req.body;

    const updated = await prisma.unit.update({
      where: { id: Number(id) },
      data: {
        ...(kode && { kode }),
        ...(categoryId && { categoryId: Number(categoryId) }),
        ...(description !== undefined && { description }),
        ...(locationTags !== undefined && { locationTags }),
      },
      include: { category: true },
    });

    res.status(200).json({
      success: true,
      message: `Data unit ${updated.kode} berhasil diperbarui.`,
      data: updated,
    });
  } catch (error) {
    console.error("Update unit error:", error);
    res.status(500).json({
      success: false,
      message: "Gagal memperbarui data unit.",
    });
  }
};

// PATCH /api/units/:id/status (Admin & Pegawai - Set Maintenance / Available)
const updateUnitStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    const allowedManualStatuses = ["AVAILABLE", "MAINTENANCE"];
    if (!status || !allowedManualStatuses.includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Status manual hanya boleh AVAILABLE atau MAINTENANCE.",
      });
    }

    const currentUnit = await prisma.unit.findUnique({
      where: { id: Number(id) },
    });
    if (!currentUnit) {
      return res
        .status(404)
        .json({ success: false, message: "Unit tidak ditemukan." });
    }

    if (currentUnit.status === "OCCUPIED" || currentUnit.status === "PAUSED") {
      return res.status(400).json({
        success: false,
        message:
          "Tidak bisa mengubah status secara manual saat unit sedang dipakai bermain.",
      });
    }

    const updated = await prisma.unit.update({
      where: { id: Number(id) },
      data: { status },
      include: { category: true },
    });

    res.status(200).json({
      success: true,
      message: `Status ${updated.kode} diubah menjadi ${status}.`,
      data: updated,
    });
  } catch (error) {
    console.error("Update unit status error:", error);
    res.status(500).json({
      success: false,
      message: "Gagal mengubah status unit.",
    });
  }
};

module.exports = {
  getAllCategories,
  createCategory,
  updateCategory,
  getAllUnits,
  getUnitById,
  createUnit,
  updateUnit,
  updateUnitStatus,
};
