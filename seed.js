import { MongoClient } from "mongodb";
import { randomBytes, scryptSync } from "crypto";
import "dotenv/config";

/* ------------------------------------------------------------------
   KrishiHaat demo seeder — `npm run seed`.

   Wipes users/sessions/crops/batches/orders/payments in the configured
   database (jwks is kept so JWT verification still works) and creates a
   consistent demo world: 1 admin, 3 operators (2 verified, 1 pending),
   6 buyers, 9 crops, 13 batches and 18 orders with matching payments.

   Password for EVERY seeded account: Krishi@123
------------------------------------------------------------------ */

/* Better Auth hashes passwords with scrypt (see @better-auth/utils/password):
   N=16384, r=16, p=1, dkLen=64, NFKC-normalized password, `salt:hash` hex. */
const SCRYPT_CONFIG = { N: 16384, r: 16, p: 1, dkLen: 64 };
function hashPassword(password) {
  const salt = randomBytes(16).toString("hex");
  const normalized = password.normalize("NFKC");
  const hash = scryptSync(normalized, salt, SCRYPT_CONFIG.dkLen, {
    N: SCRYPT_CONFIG.N,
    r: SCRYPT_CONFIG.r,
    p: SCRYPT_CONFIG.p,
    maxmem: 128 * SCRYPT_CONFIG.N * SCRYPT_CONFIG.r * 2,
  }).toString("hex");
  return `${salt}:${hash}`;
}

const DB_NAME = process.env.MONGO_DB || "krishihaat_db";
const PLAIN_PASSWORD = "Krishi@123";
const client = new MongoClient(process.env.MONGO_URI);

/* Local date helpers — open batches always harvest in the future,
   dispatched/delivered batches in the past, whatever "today" is. */
function dayOffset(days) {
  const date = new Date();
  date.setHours(12, 0, 0, 0);
  date.setDate(date.getDate() + days);
  return date;
}
const isoAgo = (days) => dayOffset(days).toISOString();

/* ------------------------------ data ------------------------------ */

const ADMIN = {
  name: "KrishiHaat Admin",
  email: "admin@krishihaat.com",
  phone: "+880 1700000001",
  district: "Dhaka",
  address: "Dhanmondi, Dhaka",
  image: "https://api.dicebear.com/9.x/notionists/svg?seed=krishihaat-admin",
};

const OPERATORS = [
  {
    name: "Rafiqul Islam",
    email: "rafiqul@krishihaat.com",
    phone: "+880 1700000002",
    district: "Rajshahi",
    address: "Godagari, Rajshahi",
    farmName: "Barind Mango Growers",
    isVerified: true,
    image: "https://api.dicebear.com/9.x/notionists/svg?seed=rafiqul",
  },
  {
    name: "Nasima Khatun",
    email: "nasima@krishihaat.com",
    phone: "+880 1700000003",
    district: "Mymensingh",
    address: "Trishal, Mymensingh",
    farmName: "Padma Agro Collective",
    isVerified: true,
    image: "https://api.dicebear.com/9.x/notionists/svg?seed=nasima",
  },
  {
    name: "Jamal Uddin",
    email: "jamal@krishihaat.com",
    phone: "+880 1700000004",
    district: "Khulna",
    address: "Dacope, Khulna",
    farmName: "Sundarban Honey Farm",
    /* Pending verification — the admin "verify operator" demo starts here. */
    isVerified: false,
    image: "https://api.dicebear.com/9.x/notionists/svg?seed=jamal",
  },
];

const BUYERS = [
  {
    name: "Arif Mahmud",
    email: "buyer1@krishihaat.com",
    phone: "+880 1711000001",
    district: "Dhaka",
    address: "House 12, Road 5, Dhanmondi, Dhaka",
  },
  {
    name: "Sadia Rahman",
    email: "buyer2@krishihaat.com",
    phone: "+880 1711000002",
    district: "Chattogram",
    address: "204 O.R. Nizam Road, Chattogram",
  },
  {
    name: "Kamrul Hasan",
    email: "buyer3@krishihaat.com",
    phone: "+880 1711000003",
    district: "Sylhet",
    address: "Jallarpar, Sylhet",
  },
  {
    name: "Farhana Begum",
    email: "buyer4@krishihaat.com",
    phone: "+880 1711000004",
    district: "Khulna",
    address: "Khalishpur, Khulna",
  },
  {
    name: "Tanvir Islam",
    email: "buyer5@krishihaat.com",
    phone: "+880 1711000005",
    district: "Rangpur",
    address: "Jahaj Company More, Rangpur",
  },
  {
    name: "Mousumi Jahan",
    email: "buyer6@krishihaat.com",
    phone: "+880 1711000006",
    district: "Cumilla",
    address: "Kandirpar, Cumilla",
  },
];

const unsplash = (id) => `https://images.unsplash.com/photo-${id}?w=800&q=80`;

const CROPS = [
  {
    name: "Fazli Mango",
    category: "Fruit",
    season: "June – August",
    image: unsplash("1553279768-865429fa0078"),
    description:
      "Large, fibreless Fazli mangoes from the Barind tract — sweet, aromatic and picked tree-ripened.",
  },
  {
    name: "Litchi",
    category: "Fruit",
    season: "May – June",
    image: unsplash("1587049352846-4a222e784d38"),
    description:
      "Juicy seedless litchi grown along the old Brahmaputra banks, chilled within hours of harvest.",
  },
  {
    name: "Bitter Gourd (Korola)",
    category: "Vegetable",
    season: "October – March",
    image: unsplash("1615484477778-ca3b77940c25"),
    description:
      "Crisp, deep-green korola with the right level of bitterness for Bengali ghonto and stir-fries.",
  },
  {
    name: "Tomato",
    category: "Vegetable",
    season: "November – February",
    image: unsplash("1592924357228-91a4daadcfea"),
    description:
      "Firm, salad-grade tomatoes harvested at breaker stage so they ripen naturally on the way.",
  },
  {
    name: "BRRI-28 Paddy",
    category: "Rice & Grain",
    season: "November – April",
    image: unsplash("1536304993881-ff6e9eefa2a6"),
    description:
      "High-yielding BRRI-28 boro paddy, sun-dried and milling-ready for fragrant chinigura-style rice.",
  },
  {
    name: "Rui Fish",
    category: "Fish",
    season: "September – December",
    image: unsplash("1544943910-4c1dc44aab44"),
    description:
      "Farm-raised rui from Padma basin jhil — firm flesh, no antibiotics, dispatched on ice.",
  },
  {
    name: "Sundarban Raw Honey",
    category: "Honey & Dairy",
    season: "December – February",
    image: unsplash("1587049352851-8d4e89133924"),
    description:
      "Unheated, unfiltered mangrove honey collected by licensed mawalis — dark, floral and raw.",
  },
  {
    name: "Turmeric (Holud)",
    category: "Spice",
    season: "November – February",
    image: unsplash("1615485290382-441e4d049cb5"),
    description:
      "Deep-orange sun-dried turmeric fingers with high curcumin — ground fresh on request.",
  },
  {
    name: "Green Chili",
    category: "Spice",
    season: "Year-round",
    image: unsplash("1583119022894-919a68a3d0e3"),
    description:
      "Hot, glossy green chilies picked young for bazaar buyers, restaurants and pickle makers.",
  },
];

/* op: 0 = Rafiqul/Barind (Rajshahi), 1 = Nasima/Padma (Mymensingh).
   Jamal (op 2) is NOT verified yet, so he owns no batches — the admin
   verifies him first, then he creates his own. */
const BATCHES = [
  {
    crop: "Fazli Mango", op: 0, district: "Rajshahi",
    title: "Barind Fazli Mango — First Harvest 2027",
    description:
      "First pick of the season from 40-year-old Barind mango trees. Tree-ripened, graded and packed in ventilated crates at the orchard gate.",
    image: unsplash("1605027990121-cbae9e0642df"),
    harvestDays: 165, createdDaysAgo: 25,
    totalKg: 1200, availableKg: 1100, pricePerKg: 140, minOrderKg: 5, deliveryCharge: 80,
    status: "open",
  },
  {
    crop: "Litchi", op: 0, district: "Rajshahi",
    title: "Sun-Ripened Litchi from Bagha",
    description:
      "Seedless, bright-red litchi from Bagha orchards, cooled within hours of picking so it reaches your door with the bloom still on.",
    image: unsplash("1587049352846-4a222e784d38"),
    harvestDays: 145, createdDaysAgo: 22,
    totalKg: 600, availableKg: 550, pricePerKg: 180, minOrderKg: 5, deliveryCharge: 80,
    status: "open",
  },
  {
    crop: "Rui Fish", op: 1, district: "Mymensingh",
    title: "Padma Basin Rui Fish — Winter Stock",
    description:
      "Healthy 800g–1kg rui from our Trishal jhil, fed on natural feed. Harvested live and iced the same morning you receive them.",
    image: unsplash("1544943910-4c1dc44aab44"),
    harvestDays: 50, createdDaysAgo: 20,
    totalKg: 500, availableKg: 470, pricePerKg: 320, minOrderKg: 5, deliveryCharge: 120,
    status: "open",
  },
  {
    crop: "Turmeric (Holud)", op: 0, district: "Bogura",
    title: "Barind Turmeric (Holud) — Pure & Sun-Dried",
    description:
      "Fingers of high-curcumin turmeric sun-dried on raised trays, never smoke-cured. Clean, deep-orange colour for masala and milk.",
    image: unsplash("1615485290382-441e4d049cb5"),
    harvestDays: 68, createdDaysAgo: 18,
    totalKg: 800, availableKg: 700, pricePerKg: 90, minOrderKg: 10, deliveryCharge: 100,
    status: "open",
  },
  {
    crop: "BRRI-28 Paddy", op: 1, district: "Mymensingh",
    title: "BRRI-28 Boro Paddy — Fresh Harvest",
    description:
      "Clean, moisture-checked BRRI-28 boro paddy straight from our own lands. Mill-ready and bagged at the farm gate.",
    image: unsplash("1500382017468-9049fed747ef"),
    harvestDays: 95, createdDaysAgo: 15,
    totalKg: 2000, availableKg: 2000, pricePerKg: 62, minOrderKg: 25, deliveryCharge: 150,
    status: "open",
  },
  {
    crop: "Tomato", op: 1, district: "Mymensingh",
    title: "Trishal Tomato — Salad Grade",
    description:
      "Firm breaker-stage tomatoes for salads, jhol and pickles. Picked in the cool of the morning, packed in reusable crates.",
    image: unsplash("1592924357228-91a4daadcfea"),
    harvestDays: 27, createdDaysAgo: 34,
    totalKg: 300, availableKg: 0, pricePerKg: 45, minOrderKg: 10, deliveryCharge: 60,
    status: "open", // sold out
  },
  {
    crop: "Bitter Gourd (Korola)", op: 1, district: "Kishoreganj",
    title: "Korola (Bitter Gourd) — Winter Fresh",
    description:
      "Deep-green, ridged korola with a balanced bitter bite — ideal for chingri-korola and stuffed borhi.",
    image: unsplash("1615484477778-ca3b77940c25"),
    harvestDays: 19, createdDaysAgo: 30,
    totalKg: 400, availableKg: 0, pricePerKg: 70, minOrderKg: 10, deliveryCharge: 60,
    status: "open", // sold out
  },
  {
    crop: "Rui Fish", op: 1, district: "Mymensingh",
    title: "Rui Fish — December Dispatch",
    description:
      "Winter harvest of Padma-basin rui, sorted by size and packed in food-grade ice boxes for the December run.",
    image: unsplash("1544943910-4c1dc44aab44"),
    harvestDays: -3, createdDaysAgo: 45,
    totalKg: 600, availableKg: 450, pricePerKg: 300, minOrderKg: 5, deliveryCharge: 120,
    status: "dispatched",
  },
  {
    crop: "Green Chili", op: 0, district: "Bogura",
    title: "Green Chili — Bogura Bulk Lot",
    description:
      "Hot, glossy green chilies from our Bogura plot, hand-picked young and packed the same day for restaurants and pickle units.",
    image: unsplash("1583119022894-919a68a3d0e3"),
    harvestDays: -11, createdDaysAgo: 50,
    totalKg: 250, availableKg: 210, pricePerKg: 110, minOrderKg: 5, deliveryCharge: 70,
    status: "dispatched",
  },
  {
    crop: "BRRI-28 Paddy", op: 1, district: "Jamalpur",
    title: "BRRI-28 Paddy — December Dispatch",
    description:
      "Second boro lot from our Jamalpur sharecropped land, threshed and dried to 12% moisture before bagging.",
    image: unsplash("1536304993881-ff6e9eefa2a6"),
    harvestDays: -16, createdDaysAgo: 55,
    totalKg: 1500, availableKg: 1200, pricePerKg: 58, minOrderKg: 25, deliveryCharge: 150,
    status: "dispatched",
  },
  {
    crop: "Bitter Gourd (Korola)", op: 1, district: "Kishoreganj",
    title: "Winter Korola — Delivered Lot",
    description:
      "The first winter korola lot of the season, delivered to pre-orderers across Mymensingh and Kishoreganj.",
    image: unsplash("1615484477778-ca3b77940c25"),
    harvestDays: -33, createdDaysAgo: 62,
    totalKg: 350, availableKg: 210, pricePerKg: 65, minOrderKg: 10, deliveryCharge: 60,
    status: "delivered",
  },
  {
    crop: "Turmeric (Holud)", op: 0, district: "Rajshahi",
    title: "Sun-Dried Turmeric — Delivered Lot",
    description:
      "Autumn turmeric lot, dried on raised bamboo trays and delivered whole to buyers who mill it fresh.",
    image: unsplash("1615485290382-441e4d049cb5"),
    harvestDays: -41, createdDaysAgo: 70,
    totalKg: 700, availableKg: 550, pricePerKg: 85, minOrderKg: 10, deliveryCharge: 100,
    status: "delivered",
  },
  {
    crop: "Litchi", op: 0, district: "Rajshahi",
    title: "Litchi — Early Plot (Cancelled)",
    description:
      "Early-blooming litchi plot cancelled after a hailstorm damaged 30% of the flowers — buyers were refunded.",
    image: unsplash("1587049352846-4a222e784d38"),
    harvestDays: 130, createdDaysAgo: 40,
    totalKg: 400, availableKg: 360, pricePerKg: 175, minOrderKg: 5, deliveryCharge: 80,
    status: "cancelled",
  },
];

/* One entry per order. `b` = batch index, `u` = buyer index, qty in kg.
   status/paymentStatus mirror the batch's status where relevant. */
const ORDERS = [
  { b: 0, u: 0, qty: 40,  status: "confirmed",  payment: "paid",           val: "VALID",    card: "VISA",          tran: "KH261210103015A7K2", daysAgo: 21 },
  { b: 0, u: 2, qty: 60,  status: "confirmed",  payment: "paid",           val: "VALID",    card: "master",        tran: "KH261212141522B3M8", daysAgo: 19 },
  { b: 1, u: 1, qty: 50,  status: "confirmed",  payment: "paid",           val: "VALID",    card: "InternetBank",  tran: "KH261214091011C4N5", daysAgo: 17 },
  { b: 2, u: 3, qty: 30,  status: "confirmed",  payment: "paid",           val: "VALID",    card: "MobileBank",    tran: "KH261216173304D5P9", daysAgo: 15 },
  { b: 3, u: 0, qty: 100, status: "confirmed",  payment: "paid",           val: "VALID",    card: "VISA",          tran: "KH261218111220E6Q1", daysAgo: 13 },
  { b: 3, u: 4, qty: 50,  status: "failed",     payment: "unpaid",         val: "FAILED",   card: "",              tran: "KH261220154010F7R3", daysAgo: 11 },
  { b: 3, u: 5, qty: 30,  status: "failed",     payment: "unpaid",         val: "CANCELLED",card: "",              tran: "KH261221162544G8S6", daysAgo: 10 },
  { b: 5, u: 1, qty: 150, status: "confirmed",  payment: "paid",           val: "VALID",    card: "master",        tran: "KH261128100533H9T4", daysAgo: 33 },
  { b: 5, u: 4, qty: 150, status: "confirmed",  payment: "paid",           val: "VALID",    card: "VISA",          tran: "KH261130133412J2U7", daysAgo: 31 },
  { b: 6, u: 5, qty: 400, status: "confirmed",  payment: "paid",           val: "VALID",    card: "InternetBank",  tran: "KH261201094518K3V2", daysAgo: 30 },
  { b: 7, u: 3, qty: 100, status: "dispatched", payment: "paid",           val: "VALID",    card: "master",        tran: "KH261120101500L4W5", daysAgo: 41 },
  { b: 7, u: 5, qty: 50,  status: "dispatched", payment: "paid",           val: "VALID",    card: "VISA",          tran: "KH261122112644M5X8", daysAgo: 39 },
  { b: 8, u: 0, qty: 40,  status: "dispatched", payment: "paid",           val: "VALID",    card: "MobileBank",    tran: "KH261205140733N6Y1", daysAgo: 26 },
  { b: 9, u: 2, qty: 300, status: "dispatched", payment: "paid",           val: "VALID",    card: "master",        tran: "KH261118161822P7Z3", daysAgo: 43 },
  { b: 10, u: 1, qty: 80, status: "delivered",  payment: "paid",           val: "VALID",    card: "VISA",          tran: "KH261110093311Q8A4", daysAgo: 51 },
  { b: 10, u: 4, qty: 60, status: "delivered",  payment: "paid",           val: "VALID",    card: "InternetBank",  tran: "KH261112150455R9B7", daysAgo: 49 },
  { b: 11, u: 3, qty: 150,status: "delivered",  payment: "paid",           val: "VALID",    card: "master",        tran: "KH261105101244S2C6", daysAgo: 56 },
  { b: 12, u: 5, qty: 40, status: "cancelled",  payment: "refund_pending", val: "VALID",    card: "VISA",          tran: "KH261208134922T3D9", daysAgo: 23 },
];

/* ------------------------------ seed ------------------------------ */

async function createUserWithAccount(userDoc, plainPassword) {
  const now = new Date().toISOString();
  const full = {
    ...userDoc,
    emailVerified: false,
    createdAt: now,
    updatedAt: now,
  };
  const result = await client.db(DB_NAME).collection("user").insertOne(full);
  const userId = result.insertedId.toString();
  await client.db(DB_NAME).collection("account").insertOne({
    /* accountId stays a string (compared against the user's string id);
       userId must be an ObjectId — BetterAuth's Mongo adapter stringifies
       the sign-in lookup value to an ObjectId. */
    accountId: userId,
    providerId: "credential",
    userId: result.insertedId,
    password: hashPassword(plainPassword),
    createdAt: now,
    updatedAt: now,
  });
  return { ...full, _id: result.insertedId };
}

async function seedDatabase() {
  try {
    await client.connect();
    console.log(`Connected to MongoDB (database: ${DB_NAME})`);
    const db = client.db(DB_NAME);

    /* Wipe — jwks is deliberately kept so tokens stay verifiable. */
    console.log("Clearing existing data (keeping jwks)...");
    await Promise.all([
      db.collection("user").deleteMany({}),
      db.collection("account").deleteMany({}),
      db.collection("session").deleteMany({}),
      db.collection("verification").deleteMany({}),
      db.collection("crops").deleteMany({}),
      db.collection("batches").deleteMany({}),
      db.collection("orders").deleteMany({}),
      db.collection("payments").deleteMany({}),
    ]);

    /* dropIndexes() removes BetterAuth's unique email index too — recreate
       it so duplicate sign-ups stay impossible. */
    await db.collection("user").dropIndexes().catch(() => {});
    await db
      .collection("user")
      .createIndex({ email: 1 }, { unique: true, name: "user_email_uidx" })
      .catch((err) => console.warn("Could not recreate email index:", err.message));

    /* ---------------------------- users ---------------------------- */
    const admin = await createUserWithAccount(
      { ...ADMIN, role: "admin", farmName: "" },
      PLAIN_PASSWORD,
    );
    const operators = [];
    for (const operator of OPERATORS) {
      operators.push(
        await createUserWithAccount({ ...operator, role: "operator" }, PLAIN_PASSWORD),
      );
    }
    const buyers = [];
    for (const buyer of BUYERS) {
      buyers.push(
        await createUserWithAccount({ ...buyer, role: "user" }, PLAIN_PASSWORD),
      );
    }
    console.log(`Created 1 admin, ${operators.length} operators, ${buyers.length} buyers`);

    /* ---------------------------- crops ---------------------------- */
    const cropIds = {};
    for (const crop of CROPS) {
      const result = await db.collection("crops").insertOne({
        ...crop,
        isActive: true,
        createdAt: new Date(),
      });
      cropIds[crop.name] = result.insertedId;
    }
    console.log(`Created ${CROPS.length} crops`);

    /* --------------------------- batches --------------------------- */
    const batchIds = [];
    for (const batch of BATCHES) {
      const operator = operators[batch.op];
      const createdAt = dayOffset(-batch.createdDaysAgo);
      const result = await db.collection("batches").insertOne({
        cropId: cropIds[batch.crop],
        cropName: batch.crop,
        category: CROPS.find((crop) => crop.name === batch.crop).category,
        title: batch.title,
        description: batch.description,
        image: batch.image,
        district: batch.district,
        harvestDate: dayOffset(batch.harvestDays),
        totalKg: batch.totalKg,
        availableKg: batch.availableKg,
        pricePerKg: batch.pricePerKg,
        minOrderKg: batch.minOrderKg,
        deliveryCharge: batch.deliveryCharge,
        status: batch.status,
        operatorName: operator.name,
        operatorEmail: operator.email,
        farmName: operator.farmName,
        createdAt,
      });
      batchIds.push(result.insertedId);
    }
    console.log(`Created ${BATCHES.length} batches`);

    /* ---------------------------- orders --------------------------- */
    const paymentRows = [];
    for (const order of ORDERS) {
      const batch = BATCHES[order.b];
      const operator = operators[batch.op];
      const buyer = buyers[order.u];
      const createdAt = dayOffset(-order.daysAgo);
      const totalAmount = order.qty * batch.pricePerKg + batch.deliveryCharge;

      const result = await db.collection("orders").insertOne({
        batchId: batchIds[order.b],
        batchTitle: batch.title,
        cropName: batch.crop,
        image: batch.image,
        harvestDate: dayOffset(batch.harvestDays),
        operatorEmail: operator.email,
        farmName: operator.farmName,
        buyerName: buyer.name,
        buyerEmail: buyer.email,
        buyerPhone: buyer.phone,
        deliveryAddress: buyer.address,
        deliveryDistrict: buyer.district,
        quantityKg: order.qty,
        pricePerKg: batch.pricePerKg,
        deliveryCharge: batch.deliveryCharge,
        totalAmount,
        status: order.status,
        paymentStatus: order.payment,
        tranId: order.tran,
        createdAt,
      });

      paymentRows.push({
        orderId: result.insertedId,
        batchId: batchIds[order.b],
        tranId: order.tran,
        valId: order.val === "VALID" ? `VAL${order.tran}` : "",
        amount: totalAmount,
        currency: "BDT",
        status: order.val,
        cardType: order.card,
        buyerEmail: buyer.email,
        operatorEmail: operator.email,
        cropName: batch.crop,
        createdAt,
      });
    }
    console.log(`Created ${ORDERS.length} orders`);

    /* --------------------------- payments -------------------------- */
    if (paymentRows.length) await db.collection("payments").insertMany(paymentRows);
    console.log(`Created ${paymentRows.length} payments`);

    /* ---------------------------- summary -------------------------- */
    const revenue = paymentRows
      .filter((row) => row.status === "VALID")
      .reduce((sum, row) => sum + row.amount, 0);

    console.log("\nKrishiHaat seed complete");
    console.log(`  users      : 1 admin + ${operators.length} operators (2 verified, 1 pending) + ${buyers.length} buyers`);
    console.log(`  crops      : ${CROPS.length}`);
    console.log(`  batches    : ${BATCHES.length} (7 open incl. 2 sold out, 3 dispatched, 2 delivered, 1 cancelled)`);
    console.log(`  orders     : ${ORDERS.length}`);
    console.log(`  payments   : ${paymentRows.length} (VALID ${paymentRows.filter((p) => p.status === "VALID").length}, FAILED ${paymentRows.filter((p) => p.status === "FAILED").length}, CANCELLED ${paymentRows.filter((p) => p.status === "CANCELLED").length})`);
    console.log(`  revenue    : BDT ${revenue}`);
    console.log("\nAdmin login: admin@krishihaat.com / Krishi@123");
    console.log("Operators  : rafiqul@krishihaat.com, nasima@krishihaat.com (verified), jamal@krishihaat.com (pending)");
    console.log(`Buyers     : buyer1@krishihaat.com … buyer${BUYERS.length}@krishihaat.com`);
    console.log(`Password for all accounts: ${PLAIN_PASSWORD}`);
  } catch (err) {
    console.error("Error seeding database:", err);
    process.exitCode = 1;
  } finally {
    await client.close();
  }
}

seedDatabase();
