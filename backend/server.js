require("dotenv").config();
const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const prisma = require("./config/db");

const app = express();
const PORT = process.env.PORT || 5000;

// Middleware Keamanan & Parser
app.use(helmet()); // Melindungi HTTP headers
app.use(cors()); // Mengizinkan akses dari Frontend React
app.use(express.json()); // Parsing body JSON

// Route Test Dasar
app.get("/api/health", (req, res) => {
  res.status(200).json({
    status: "success",
    message: "Server Rental Game API berjalan lancar.",
  });
});

// Route untuk mengetes simpan & tampilkan data nyata dari MySQL
app.get("/api/test-db", async (req, res) => {
  try {
    // 1. Jika belum ada kategori PS5, otomatis buatkan 1 kategori & 1 unit contoh
    let kategori = await prisma.unitCategory.findFirst({
      where: { name: "PlayStation 5" },
    });

    if (!kategori) {
      kategori = await prisma.unitCategory.create({
        data: {
          name: "PlayStation 5",
          hourlyRate: 15000,
          units: {
            create: {
              code: "PS5-02",
              description: "TV 55 inch 4K, sofa nyaman",
              locationTags: ["dekat AC", "pojok"],
            },
          },
        },
      });
    }

    // 2. Ambil semua data unit beserta kategorinya dari MySQL
    const daftarUnit = await prisma.unit.findMany({
      include: { category: true },
    });

    res.status(200).json({
      status: "success",
      data: daftarUnit,
    });
  } catch (error) {
    res.status(500).json({
      status: "error",
      message: "Gagal mengakses databases",
      error: error.message,
    });
  }
});

app.listen(PORT, () => {
  console.log(`Server berjalan di http://localhost:${PORT}`);
});
