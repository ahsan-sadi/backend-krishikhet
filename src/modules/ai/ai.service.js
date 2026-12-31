import { Batch } from "../batch/batch.model.js";
import { Crop } from "../crop/crop.model.js";
import { GEMINI_API_KEY, GEMINI_MODEL } from "../../config/env.js";

const BUSY_MESSAGE =
  "The AI assistant is busy right now. Please try again in a moment.";

function busyError() {
  const err = new Error(BUSY_MESSAGE);
  err.status = 503;
  err.expose = true; // the friendly message is part of the API contract
  return err;
}

/* ------------------------------------------------------------------
   Google Gemini over plain REST — no SDK dependency. The key never
   leaves this server: it only ever appears in the outbound URL.
------------------------------------------------------------------ */
async function callGemini(systemInstruction, userText) {
  if (!GEMINI_API_KEY) {
    console.warn("[ai] GEMINI_API_KEY is not set");
    throw busyError();
  }

  const endpoint =
    `https://generativelanguage.googleapis.com/v1beta/models/` +
    `${encodeURIComponent(GEMINI_MODEL)}:generateContent?key=${encodeURIComponent(GEMINI_API_KEY)}`;

  let res;
  try {
    res = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ role: "user", parts: [{ text: userText }] }],
        systemInstruction: { parts: [{ text: systemInstruction }] },
        generationConfig: { temperature: 0.65, maxOutputTokens: 800 },
      }),
    });
  } catch (err) {
    console.warn("[ai] Gemini request failed:", err?.message || err);
    throw busyError();
  }

  if (!res.ok) {
    /* 429 quota, 4xx key issues, 5xx upstream — all invisible to the client. */
    console.warn(`[ai] Gemini responded ${res.status}`);
    throw busyError();
  }

  const data = await res.json().catch(() => null);
  const parts = data?.candidates?.[0]?.content?.parts || [];
  const reply = parts.map((part) => part.text || "").join("").trim();

  if (!reply) {
    console.warn("[ai] Gemini returned an empty candidate");
    throw busyError();
  }
  return reply;
}

const formatKg = (value) => `${Number(value).toLocaleString("en-US")} kg`;
const formatDate = (value) =>
  value ? new Date(value).toLocaleDateString("en-GB") : "TBA";

/* --------------------------- assistant ---------------------------- */

const ASSISTANT_SYSTEM = (batchLines, cropNames) =>
  `You are the KrishiHaat Harvest Assistant for a Bangladeshi farm-to-home pre-order platform. You help buyers find open harvest batches. Only recommend batches from the provided list; if nothing matches, say so honestly and suggest nearby districts/categories. Keep answers concise and friendly; use BDT and kg; reply in Bangla if the user writes Bangla.

Open harvest batches:
${batchLines.join("\n") || "(none right now)"}

Active crops on the platform: ${cropNames.join(", ") || "(none)"}`;

export async function getAssistantReply(message) {
  const [batches, crops] = await Promise.all([
    Batch.find({ status: "open" })
      .sort({ createdAt: -1 })
      .limit(12)
      .select(
        "title cropName district pricePerKg availableKg harvestDate farmName minOrderKg deliveryCharge status",
      )
      .lean(),
    Crop.find({ isActive: true }).select("name").sort({ name: 1 }).lean(),
  ]);

  const batchLines = batches.map(
    (batch, index) =>
      `${index + 1}. ${batch.title} — ${batch.cropName}, ${batch.district} | ` +
      `BDT ${batch.pricePerKg}/kg | left: ${formatKg(batch.availableKg)} | ` +
      `harvest ${formatDate(batch.harvestDate)} | min ${batch.minOrderKg} kg | ` +
      `delivery BDT ${batch.deliveryCharge} | farm: ${batch.farmName || "n/a"}`,
  );

  return callGemini(
    ASSISTANT_SYSTEM(batchLines, crops.map((crop) => crop.name)),
    String(message || "").trim(),
  );
}

/* ---------------------------- crop tips --------------------------- */

export async function getCropTips(cropName, category) {
  const systemInstruction =
    "You are the KrishiHaat Harvest Assistant for a Bangladeshi farm-to-home " +
    "pre-order platform. Answer with practical storage tips and 2-3 simple " +
    "Bangladeshi recipes for the crop the user asks about. Keep it friendly " +
    "and concise; use kg and BDT where relevant; reply in Bangla if the user " +
    "writes Bangla.";
  const userText =
    `Crop: ${cropName}` + (category ? `\nCategory: ${category}` : "");
  return callGemini(systemInstruction, userText);
}

/* ------------------------ batch description ----------------------- */

export async function getBatchDescription(input) {
  const { cropName, district, keywords, quality, harvestDate } = input;
  const systemInstruction =
    "You are a copywriter for KrishiHaat, a Bangladeshi farm-to-home " +
    "pre-order platform. Write an attractive batch description of 60-90 " +
    "words for a verified farmer group's upcoming harvest. Mention the crop, " +
    "district, quality and harvest timing naturally, highlight freshness and " +
    "direct-from-farm delivery, and end with a light call to pre-order. Plain " +
    "text only — no headings, no markdown, no bullet points.";
  const userText = [
    `Crop: ${cropName}`,
    district ? `District: ${district}` : null,
    quality ? `Quality: ${quality}` : null,
    harvestDate ? `Harvest date: ${formatDate(harvestDate)}` : null,
    keywords ? `Keywords to include: ${keywords}` : null,
  ]
    .filter(Boolean)
    .join("\n");
  return callGemini(systemInstruction, userText);
}

/* ------------------------- price suggestion ----------------------- */

export async function getPriceSuggestion({ cropId, district }) {
  const crop = await Crop.findById(cropId).lean();
  if (!crop) {
    const err = new Error("Crop not found");
    err.status = 404;
    throw err;
  }

  const query = { cropId: crop._id, status: "open" };
  if (district) query.district = String(district);

  const openBatches = await Batch.find(query)
    .select("pricePerKg")
    .lean();

  const prices = openBatches.map((batch) => Number(batch.pricePerKg));
  const count = prices.length;
  const min = count ? Math.min(...prices) : 0;
  const max = count ? Math.max(...prices) : 0;
  const avg = count ? Math.round((prices.reduce((a, b) => a + b, 0) / count) * 10) / 10 : 0;

  const systemInstruction =
    "You are a pricing advisor for KrishiHaat, a Bangladeshi farm-to-home " +
    "pre-order platform. Given the current open batches for a crop and the " +
    "crop's season, suggest ONE fair price per kg in BDT for a new batch, " +
    "plus exactly one line of reasoning. Reply with a short paragraph: the " +
    "suggested price first, then the reason. Reply in Bangla if the user " +
    "writes Bangla.";
  const userText = [
    `Crop: ${crop.name} (${crop.category})`,
    crop.season ? `Season: ${crop.season}` : null,
    district ? `District: ${district}` : null,
    `Current open batches: ${count}`,
    count ? `Price range: BDT ${min}–${max}/kg, average BDT ${avg}/kg` : "No open batches yet for this crop.",
  ]
    .filter(Boolean)
    .join("\n");

  const reply = await callGemini(systemInstruction, userText);
  return { reply, stats: { min, avg, max, count } };
}
