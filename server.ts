import express from "express";
import path from "path";
import fs from "fs";
import os from "os";
import { randomUUID } from "crypto";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI } from "@google/genai";

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.use(express.json());
app.use((err: any, _req: express.Request, res: express.Response, next: express.NextFunction) => {
  if (err instanceof SyntaxError && "body" in err) {
    return res.status(400).json({ error: "Invalid JSON request body." });
  }
  next(err);
});

// Initialize Gemini SDK with optional environment variable for robust assistant fallback and telemetry
let ai: GoogleGenAI | null = null;
const geminiApiKey = process.env.GEMINI_API_KEY;
if (geminiApiKey) {
  try {
    ai = new GoogleGenAI({
      apiKey: geminiApiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        }
      }
    });
  } catch (error) {
    console.warn("Failed to initialize Gemini SDK:", error);
  }
}

// Ensure the local listings storage directory exists (fallback to tmpdir on read-only FS)
function resolveDataDir(): string {
  const candidates = [
    path.join(process.cwd(), "data"),
    path.join(os.tmpdir(), "agroconnect-data"),
  ];
  for (const dir of candidates) {
    try {
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
      return dir;
    } catch {
      // Try next writable location (e.g. serverless read-only filesystem)
    }
  }
  return candidates[1];
}

const DATA_DIR = resolveDataDir();
const LISTINGS_FILE = path.join(DATA_DIR, "listings.json");

// Default crop listings to seed the storage if it does not exist
const SEED_LISTINGS = [
  {
    id: "1",
    cropName: "Organic Basmati Paddy",
    farmerName: "Sarabjit Singh",
    quantity: "5000 kg",
    price: "45",
    location: "Amritsar, Punjab",
    phone: "9876543210",
    cropType: "Grain",
    description: "High-quality, long-grain Basmati rice paddy. Cultivated using only organic vermicompost and cow manure. Zero synthetic pesticides used.",
    imageUrl: "https://images.unsplash.com/photo-1586201375761-83865001e31c?auto=format&fit=crop&q=80&w=400"
  },
  {
    id: "2",
    cropName: "Fresh Cavendish Bananas",
    farmerName: "Ramesh Gowda",
    quantity: "800 kg",
    price: "32",
    location: "Mandya, Karnataka",
    phone: "9123456789",
    cropType: "Fruit",
    description: "Sweet, residue-free Cavendish banana bunches. Ideal maturity level, direct harvesting from organic orchard.",
    imageUrl: "https://images.unsplash.com/photo-1571771894821-ce9b6c11b08e?auto=format&fit=crop&q=80&w=400"
  },
  {
    id: "3",
    cropName: "Red Nashik Onions",
    farmerName: "Balasaheb Patil",
    quantity: "3200 kg",
    price: "24",
    location: "Nashik, Maharashtra",
    phone: "9555512345",
    cropType: "Vegetable",
    description: "Excellent quality Nashik sun-cured red onions. Well-dried tail, high storage shelf life of up to 4 months.",
    imageUrl: "https://images.unsplash.com/photo-1618512496248-a07fe83aa630?auto=format&fit=crop&q=80&w=400"
  },
  {
    id: "4",
    cropName: "Golden Turmeric Fingertips",
    farmerName: "Ananya Reddy",
    quantity: "1200 kg",
    price: "98",
    location: "Erode, Tamil Nadu",
    phone: "8884442211",
    cropType: "Spices",
    description: "High curcumin (5.3%) turmeric fingers. Harvested in March, well steamed, polished, and moisture-controlled.",
    imageUrl: "https://images.unsplash.com/photo-1615485290382-441e4d049cb5?auto=format&fit=crop&q=80&w=400"
  }
];

try {
  if (!fs.existsSync(LISTINGS_FILE)) {
    fs.writeFileSync(LISTINGS_FILE, JSON.stringify(SEED_LISTINGS, null, 2));
  }
} catch {
  // Fallback safely if storage is read-only
}

// ----------------------
// BACKUP MANDI CROP DATA (Fallback)
// ----------------------
const BACKUP_MANDI_DATA = [
  { state: "Karnataka", district: "Bangalore", market: "Binny Mill", commodity: "Tomato", variety: "Tomato", arrival_date: "10/06/2026", min_price: "2000", max_price: "3500", modal_price: "2800" },
  { state: "Karnataka", district: "Shimoga", market: "Shimoga", commodity: "Rice", variety: "Fine", arrival_date: "10/06/2026", min_price: "4500", max_price: "5500", modal_price: "5000" },
  { state: "Karnataka", district: "Chamarajnagar", market: "Chamarajnagar", commodity: "Onion", variety: "Local", arrival_date: "10/06/2026", min_price: "1250", max_price: "2100", modal_price: "1650" },
  { state: "Karnataka", district: "Kolar", market: "Kolar", commodity: "Tomato", variety: "Tomato", arrival_date: "10/06/2026", min_price: "1600", max_price: "2400", modal_price: "2050" },
  { state: "Maharashtra", district: "Pune", market: "Pune", commodity: "Potato", variety: "Local", arrival_date: "09/06/2026", min_price: "1500", max_price: "2500", modal_price: "2000" },
  { state: "Maharashtra", district: "Nashik", market: "Lasalgaon", commodity: "Onion", variety: "Red Onion", arrival_date: "10/06/2026", min_price: "1800", max_price: "3100", modal_price: "2600" },
  { state: "Punjab", district: "Amritsar", market: "Amritsar", commodity: "Wheat", variety: "Kanak", arrival_date: "10/06/2026", min_price: "2200", max_price: "2500", modal_price: "2350" },
  { state: "Punjab", district: "Ludhiana", market: "Ludhiana", commodity: "Potato", variety: "Common", arrival_date: "10/06/2026", min_price: "1100", max_price: "1900", modal_price: "1450" },
  { state: "Delhi", district: "Delhi", market: "Azadpur", commodity: "Apple", variety: "Delicious", arrival_date: "10/06/2026", min_price: "8000", max_price: "12000", modal_price: "10000" },
  { state: "Delhi", district: "Delhi", market: "Azadpur", commodity: "Tomato", variety: "Tomato", arrival_date: "10/06/2026", min_price: "1800", max_price: "3100", modal_price: "2400" },
  { state: "Haryana", district: "Kurukshetra", market: "Shahbad", commodity: "Maize", variety: "Hybrid", arrival_date: "09/06/2026", min_price: "1800", max_price: "2200", modal_price: "2050" },
  { state: "Uttar Pradesh", district: "Agra", market: "Agra", commodity: "Potato", variety: "Desi", arrival_date: "10/06/2026", min_price: "1200", max_price: "1800", modal_price: "1500" },
  { state: "Uttar Pradesh", district: "Bareilly", market: "Bareilly", commodity: "Rice", variety: "Fine", arrival_date: "10/06/2026", min_price: "3200", max_price: "3800", modal_price: "3500" },
  { state: "Rajasthan", district: "Jaipur", market: "Chomu", commodity: "Bajra(Pearl Millet)", variety: "Other", arrival_date: "10/06/2026", min_price: "1900", max_price: "2300", modal_price: "2100" },
  { state: "Madhya Pradesh", district: "Indore", market: "Indore", commodity: "Soya Bean", variety: "Yellow", arrival_date: "10/06/2026", min_price: "3800", max_price: "4700", modal_price: "4300" }
];

// ======================
// API ENDPOINTS
// ======================

// 1. GET MANDI PRICES (with Government Crop API proxy and offline backup fallback)
function firstQueryString(val: unknown): string {
  if (typeof val === "string") return val.trim();
  if (Array.isArray(val) && typeof val[0] === "string") return val[0].trim();
  return "";
}

app.get("/api/mandi-prices", async (req, res) => {
  const stateFilter = firstQueryString(req.query.state);
  const commodityFilter = firstQueryString(req.query.commodity);
  try {
    const govApiKey = process.env.GOV_DATA_API_KEY;
    let url = "https://api.data.gov.in/resource/9ef84268-d588-465a-a308-a864a43d0070?format=json&limit=200";
    if (govApiKey) {
      url += `&api-key=${encodeURIComponent(govApiKey)}`;
    } else {
      // If no API key provided, go straight to fallback to keep deployment secure and clean
      throw new Error("No govApiKey configured; fetching from cache.");
    }
    
    // Add filtering on crop API side if helpful, or we can filter in memory.
    // Setting up the fetch with a timeout of 3.5 seconds so that the application remains snappy
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 3500);
    let data: any;
    try {
      const response = await fetch(url, { signal: controller.signal });
      if (!response.ok) {
        throw new Error(`Government API returned HTTP status ${response.status}`);
      }
      data = await response.json();
    } finally {
      clearTimeout(timeoutId);
    }

    const records = Array.isArray(data?.records) ? data.records : [];
    
    // Normalize properties since Government formats can have uppercase or lowercase fields
    let normalized = records.map((r: any) => ({
      state: r.state,
      district: r.district,
      market: r.market,
      commodity: r.commodity,
      variety: r.variety || r.variety_name || "Regular",
      arrival_date: r.arrival_date,
      min_price: r.min_price?.toString() || "0",
      max_price: r.max_price?.toString() || "0",
      modal_price: r.modal_price?.toString() || "0"
    }));

    if (normalized.length === 0) {
      throw new Error("No records returned from Crop Data API; falling back to offline records");
    }

    // Filter server side if requested
    if (stateFilter) {
      normalized = normalized.filter(
        (r: any) => typeof r.state === "string" && r.state.trim().toLowerCase() === stateFilter.toLowerCase()
      );
    }
    if (commodityFilter) {
      normalized = normalized.filter(
        (r: any) => typeof r.commodity === "string" && r.commodity.toLowerCase().includes(commodityFilter.toLowerCase())
      );
    }

    res.json({
      status: "success",
      source: "Government Portal (api.data.gov.in)",
      timestamp: new Date().toISOString(),
      records: normalized
    });

  } catch (error: any) {
    console.warn("Error calling crop data API, shifting to cached local backup:", error.message || error);
    
    // Feed the cached database backup filter
    let records = [...BACKUP_MANDI_DATA];
    
    if (stateFilter) {
      records = records.filter(r => r.state.toLowerCase() === stateFilter.toLowerCase());
    }
    if (commodityFilter) {
      records = records.filter(r => r.commodity.toLowerCase().includes(commodityFilter.toLowerCase()));
    }
    
    res.json({
      status: "success",
      source: "Offline Saved Copy (Live API connection error)",
      timestamp: new Date().toISOString(),
      records: records
    });
  }
});

// 2. GEMINI VOICE/CHAT ASSISTANT (with OpenRouter as fallback)
app.post("/api/chat", async (req, res) => {
  const body = req.body && typeof req.body === "object" && !Array.isArray(req.body) ? req.body : {};
  const rawQuery = body.query;
  const lang = typeof body.lang === "string" ? body.lang.trim().toLowerCase() : undefined;
  if (typeof rawQuery !== "string" || !rawQuery.trim()) {
    return res.status(400).json({ error: "A non-empty string 'query' is required" });
  }
  const query = rawQuery.trim().slice(0, 2000);

  // Construct standard Indian farmer helper context instruction prompt
  const systemContext = `You are AgroConnect, a helpful farming voice and chat assistant for Indian farmers. Answer questions about crop diseases, fertilizers, irrigation, weather adaptation, crop rotation, and sustainable/organic practices. Keep answers simple, super practical, and action-oriented. Stay friendly and supportive.
Keep answers in simple formatted text. Use bullet points or short lines where possible so they style beautifully on mobile screens. Do not use complex HTML tags, but plain Markdown (such as simple tables, numbered points, or clean headers) is perfect!`;

  let langInstruction = "";
  if (lang === "kn") {
    langInstruction = "Please reply in Kannada (ಕನ್ನಡ) script. Keep the words simple, agricultural, and easy for a Karnataka farmer to read.";
  } else if (lang === "hi") {
    langInstruction = "Please reply in Hindi (हिन्दी) Devanagari script. Keep words practical, clear, and direct.";
  } else {
    langInstruction = "Please reply in simple plain English with easy terms.";
  }

  const promptMessage = `${systemContext}\n\nClient requests response in: ${langInstruction}\n\nFarmer Query: ${query}`;

  // First choice: Google Gemini (highly reliable, fast and first-party)
  if (ai) {
    try {
      const geminiResponse = await ai.models.generateContent({
        model: "gemini-3.5-flash",
        contents: promptMessage
      });
      
      if (geminiResponse.text) {
        return res.json({
          status: "success",
          response: geminiResponse.text.trim(),
          source: "Google Gemini (3.5 Flash)",
          confidence: "98%"
        });
      }
    } catch (geminiError: any) {
      console.warn("Google Gemini API error, attempting OpenRouter fallback...", geminiError.message || geminiError);
    }
  }

  // Second choice: OpenRouter API fallback
  const apiKey = process.env.OPENROUTER_API_KEY;
  try {
    if (!apiKey) {
      throw new Error("No OPENROUTER_API_KEY environment variable provided.");
    }
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 6000); // 6 Sec timeout for snappy speech assistant

    let responseStatus = 0;
    let content: unknown;
    try {
      const response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${apiKey}`,
          "Content-Type": "application/json",
          "HTTP-Referer": "https://aistudio.google.com/build",
          "X-Title": "AgroConnect Farming Assistant"
        },
        body: JSON.stringify({
          model: "mistralai/mistral-7b-instruct:free", // Use free fallback or standard instruct model
          messages: [{ role: "user", content: promptMessage }]
        }),
        signal: controller.signal
      });

      responseStatus = response.status;
      if (response.ok) {
        const data = await response.json();
        content = data?.choices?.[0]?.message?.content;
      }
    } finally {
      clearTimeout(timeoutId);
    }

    if (typeof content === "string" && content.trim()) {
      return res.json({
        status: "success",
        response: content.trim(),
        source: "OpenRouter (Mistral 7B)",
        confidence: "94%"
      });
    }
    throw new Error(`OpenRouter returned status ${responseStatus}`);
    
  } catch (orError: any) {
    console.warn("OpenRouter API error/timeout, using offline recovery engine...", orError.message || orError);
    
    // Default mock local responsive system if APIs are offline or unconfigured
    let localAns = "I apologize, but my satellite connection is currently running slowly. Please ensure your chemical controls are adjusted. For organic soil health, mix 10 kg Vermicompost with 1 kg Trichoderma per acre during land preparation. Irrigation is best done early in the morning.";
    if (lang === "kn") {
      localAns = "ಕ್ಷಮಿಸಿ, ನನ್ನ ಸಂಪರ್ಕವು ಪ್ರಸ್ತುತ ನಿಧಾನವಾಗಿದೆ. ಸಾವಯವ ಕೃಷಿಗಾಗಿ, ಸಾಲು ತಯಾರಿಕೆಯಲ್ಲಿ ಪ್ರತಿ ಎಕರೆಗೆ 10 ಕೆಜಿ ಎರೆಗೊಬ್ಬರ ಮತ್ತು 1 ಕೆಜಿ ಟ್ರೈಕೋಡರ್ಮಾ ಮಿಶ್ರಣ ಮಾಡಿ. ಬೆಳಿಗ್ಗೆ ಬೇಗನೆ ನೀರಾವರಿ ಮಾಡುವುದು ಉತ್ತಮ.";
    } else if (lang === "hi") {
      localAns = "क्षमा करें, मेरा सर्वर सिगनल इस समय धीमा है। जैविक खेती के लिए, भूमि की तैयारी के दौरान प्रति एकड़ 10 किलोग्राम केंचुआ खाद के साथ 1 किलोग्राम ट्राइकोडरमा मिलाएं। सुबह जल्दी सिंचाई करना सर्वोत्तम होता है।";
    }

    res.json({
      status: "success",
      response: localAns,
      source: "AgroConnect Offline Engine",
      confidence: "80%"
    });
  }
});

// 3. MARKETPLACE CRUD
function isValidHttpUrl(rawUrl: string): boolean {
  if (!rawUrl || rawUrl.includes("\\")) return false;
  try {
    const parsed = new URL(rawUrl);
    if (parsed.username || parsed.password) return false;
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

function readListingsSafe() {
  try {
    if (fs.existsSync(LISTINGS_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(LISTINGS_FILE, "utf-8"));
      if (Array.isArray(parsed)) {
        return parsed.filter((item) => item !== null && typeof item === "object" && !Array.isArray(item));
      }
    }
  } catch {
    // Fall back to seed data if storage is unreadable or corrupted
  }
  return [...SEED_LISTINGS];
}

// GET /api/listings (supports optional ?q= and ?type= filters)
app.get("/api/listings", (req, res) => {
  const firstStr = (val: unknown): string => {
    const raw = Array.isArray(val) ? val[0] : val;
    return typeof raw === "string" ? raw.trim() : "";
  };
  const q = firstStr(req.query.q).toLowerCase();
  const cropType = firstStr(req.query.type);

  let listings = readListingsSafe();
  if (cropType) {
    const lowerType = cropType.toLowerCase();
    listings = listings.filter(
      (item) => typeof item.cropType === "string" && item.cropType.trim().toLowerCase() === lowerType
    );
  }
  if (q) {
    listings = listings.filter((item) =>
      [item.cropName, item.farmerName, item.location, item.description]
        .some((field) => typeof field === "string" && field.toLowerCase().includes(q))
    );
  }
  res.json(listings);
});

// POST /api/listings
app.post("/api/listings", (req, res) => {
  try {
    const body = req.body && typeof req.body === "object" && !Array.isArray(req.body) ? req.body : {};
    const strField = (val: unknown) => (typeof val === "string" ? val.trim() : "");
    const cropName = strField(body.cropName);
    const farmerName = strField(body.farmerName);
    const quantity = strField(body.quantity);
    const price = strField(body.price);
    const location = strField(body.location);
    const phone = strField(body.phone);
    const cropType = strField(body.cropType);
    const description = strField(body.description);
    const imageUrl = strField(body.imageUrl);

    if (!cropName || !farmerName || !quantity || !price || !location || !phone) {
      return res.status(400).json({ error: "Missing required listing fields." });
    }
    if (
      cropName.length > 120 ||
      farmerName.length > 120 ||
      quantity.length > 60 ||
      location.length > 120 ||
      description.length > 1000 ||
      phone.length > 30 ||
      price.length > 32 ||
      cropType.length > 40 ||
      imageUrl.length > 2048
    ) {
      return res.status(400).json({ error: "One or more listing fields exceed maximum length." });
    }
    const cleanPhoneDigits = phone.replace(/\D/g, "");
    if (cleanPhoneDigits.length < 10 || cleanPhoneDigits.length > 15) {
      return res.status(400).json({ error: "Please provide a valid 10 to 15 digit contact phone number." });
    }
    const numericPrice = Number(price);
    if (!Number.isFinite(numericPrice) || numericPrice <= 0) {
      return res.status(400).json({ error: "Listing price must be a positive number." });
    }
    if (imageUrl && !isValidHttpUrl(imageUrl)) {
      return res.status(400).json({ error: "imageUrl must be a valid http(s) URL." });
    }

    const listings = readListingsSafe();

    // Standard high-quality defaults for product photos based on types if none provided
    let finalImageUrl = imageUrl;
    if (!finalImageUrl) {
      const lowCrop = cropName.toLowerCase();
      if (lowCrop.includes("tomato")) {
        finalImageUrl = "https://images.unsplash.com/photo-1595855759920-86582396756a?auto=format&fit=crop&q=80&w=400";
      } else if (lowCrop.includes("rice") || lowCrop.includes("paddy") || lowCrop.includes("grain")) {
        finalImageUrl = "https://images.unsplash.com/photo-1586201375761-83865001e31c?auto=format&fit=crop&q=80&w=400";
      } else if (lowCrop.includes("onion")) {
        finalImageUrl = "https://images.unsplash.com/photo-1618512496248-a07fe83aa630?auto=format&fit=crop&q=80&w=400";
      } else if (lowCrop.includes("potato")) {
        finalImageUrl = "https://images.unsplash.com/photo-1518977676601-b53f82aba655?auto=format&fit=crop&q=80&w=400";
      } else if (lowCrop.includes("pepper") || lowCrop.includes("chilli")) {
        finalImageUrl = "https://images.unsplash.com/photo-1588166524941-3bf61a9c41db?auto=format&fit=crop&q=80&w=400";
      } else {
        // Fallback beautiful Indian farm landscape
        finalImageUrl = "https://images.unsplash.com/photo-1500937386664-56d1dfef3854?auto=format&fit=crop&q=80&w=400";
      }
    }

    const newListing = {
      id: `${Date.now()}-${randomUUID().slice(0, 8)}`,
      cropName,
      farmerName,
      quantity,
      price: numericPrice.toString(),
      location,
      phone,
      cropType: cropType || "Other",
      description: description || "Fresh farm produce available for immediate collection.",
      imageUrl: finalImageUrl
    };

    listings.unshift(newListing);
    try {
      fs.writeFileSync(LISTINGS_FILE, JSON.stringify(listings, null, 2));
    } catch {
      // Allow read-only environments to return created listing without crashing
    }

    res.status(201).json({ status: "success", listing: newListing });
  } catch {
    res.status(500).json({ error: "Failed to create crop listing." });
  }
});


// Return JSON 404 for unknown API routes before static/SPA fallback
app.all("/api/*", (_req, res) => {
  res.status(404).json({ error: "API route not found" });
});

// ======================
// VITE OR STATIC SERVING MIDDLEWARE
// ======================

async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    // Serve HTML
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  return app.listen(PORT, "0.0.0.0", () => {
    console.log(`[AgroConnect] Full-stack server running successfully on http://0.0.0.0:${PORT}`);
  });
}

if (!process.env.VERCEL && process.env.AGROCONNECT_NO_LISTEN !== "1") {
  startServer();
}

export { app, startServer };
export default app;
