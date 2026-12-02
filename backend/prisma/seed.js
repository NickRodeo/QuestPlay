const { PrismaClient } = require("@prisma/client");
const bcrypt = require("bcryptjs");

const prisma = new PrismaClient();

async function main() {
  const hashedPassword = await bcrypt.hash("password123", 10);

  // 1. Akun Default (Admin, Pegawai, Pelanggan)
  await prisma.user.upsert({
    where: { email: "admin@questplay.id" },
    update: {},
    create: {
      name: "Admin QuestPlay",
      email: "admin@questplay.id",
      phone: "081100000001",
      password: hashedPassword,
      role: "ADMIN",
    },
  });

  await prisma.user.upsert({
    where: { email: "kasir@questplay.id" },
    update: {},
    create: {
      name: "Kasir Shift 1",
      email: "kasir@questplay.id",
      phone: "081100000002",
      password: hashedPassword,
      role: "PEGAWAI",
    },
  });

  await prisma.user.upsert({
    where: { email: "member@questplay.id" },
    update: {},
    create: {
      memberCode: "QP-0001",
      name: "Budi Gamer Sejatih",
      email: "member@questplay.id",
      phone: "081100000003",
      password: hashedPassword,
      role: "PELANGGAN",
    },
  });

  // 2. Kategori & Unit Awal
  const ps5 = await prisma.unitCategory.upsert({
    where: { nama: "PlayStation 5" },
    update: {},
    create: { nama: "PlayStation 5", tarifPerJam: 15000 },
  });

  const xbox = await prisma.unitCategory.upsert({
    where: { nama: "Xbox Series X" },
    update: {},
    create: { nama: "Xbox Series X", tarifPerJam: 12000 },
  });

  const pc = await prisma.unitCategory.upsert({
    where: { nama: "PC Gaming" },
    update: {},
    create: { nama: "PC Gaming", tarifPerJam: 10000 },
  });

  const unitsData = [
    {
      kode: "PS5-01",
      categoryId: ps5.id,
      description: "TV 4K 55 inch, 2 DualSense, pojok ruangan",
      locationTags: ["pojok", "dekat AC", "tenang"],
    },
    {
      kode: "PS5-02",
      categoryId: ps5.id,
      description: "TV 4K 50 inch, dekat area kasir",
      locationTags: ["dekat tangga", "ramai"],
    },
    {
      kode: "XBOX-01",
      categoryId: xbox.id,
      description: "Xbox Game Pass lengkap, dekat stop kontak",
      locationTags: ["dekat tembok", "dekat stop kontak"],
    },
    {
      kode: "PC-01",
      categoryId: pc.id,
      description: "RTX 4060, Monitor 180Hz, headset gaming",
      locationTags: ["dekat AC", "tenang"],
    },
  ];

  for (const u of unitsData) {
    await prisma.unit.upsert({
      where: { kode: u.kode },
      update: {},
      create: { ...u, status: "AVAILABLE" },
    });
  }

  // 3. Produk Jajanan Awal
  const products = [
    {
      nama: "Indomie Goreng Telur",
      kategori: "Makanan",
      harga: 12000,
      stok: 25,
    },
    { nama: "Es Teh Manis Jumbo", kategori: "Minuman", harga: 5000, stok: 40 },
    {
      nama: "Kopi Susu Gula Aren",
      kategori: "Minuman",
      harga: 10000,
      stok: 20,
    },
    { nama: "Kentang Goreng", kategori: "Snack", harga: 12000, stok: 15 },
  ];

  for (const p of products) {
    const exists = await prisma.product.findFirst({ where: { nama: p.nama } });
    if (!exists) await prisma.product.create({ data: p });
  }

  console.log("Seeding selesai! Password semua akun: password123");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
