require("dotenv").config();
const express = require("express");
const cors = require("cors");
const multer = require("multer");
const path = require("path");

const app = express();
const PORT = process.env.PORT || 3000;

// ==========================================
// 1. CONFIGURATION (Easy to edit & debug)
// ==========================================
/**
 * Resolves the NVIDIA API key using BYOK (request header or body) first,
 * falling back to NVIDIA_API_KEY from .env.
 */
function resolveApiKey(req) {
  const headerKey = req.headers["x-api-key"];
  const bodyKey = req.body?.apiKey;
  const byokKey = typeof headerKey === "string" ? headerKey.trim() : typeof bodyKey === "string" ? bodyKey.trim() : "";
  return byokKey || process.env.NVIDIA_API_KEY || "";
}

const NVIDIA_API_URL = "https://integrate.api.nvidia.com/v1/chat/completions";
const NVIDIA_VISION_MODEL = "nvidia/nemotron-3-nano-omni-30b-a3b-reasoning";

const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB
const ALLOWED_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "application/pdf",
];

// ==========================================
// 2. MIDDLEWARE & STATIC FRONTEND
// ==========================================
app.use(cors());
app.use(express.json());

// Serve index.html, css/, and js/ from the project root
app.use(express.static(path.join(__dirname)));

// ==========================================
// 3. FILE UPLOAD SETUP (Multer)
// ==========================================
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_FILE_SIZE_BYTES },
  fileFilter: (req, file, cb) => {
    if (ALLOWED_MIME_TYPES.includes(file.type || file.mimetype)) {
      cb(null, true);
    } else {
      const err = new Error(
        "Please upload a JPG, PNG, WEBP image or a PDF document (max 10 MB)."
      );
      err.code = "UNSUPPORTED_FILE_TYPE";
      cb(err, false);
    }
  },
});

// ==========================================
// 4. HELPER: CALL NVIDIA VISION API
// ==========================================
async function analyzeWithNvidiaAI(fileBuffer, mimeType, fileName, apiKey) {
  const systemPrompt = `You are Dr. Murphy, an expert plant pathologist and botanist.
Analyze the uploaded plant/leaf image and respond ONLY with valid JSON (no markdown, no extra text).

If the image DOES NOT contain a plant, leaf, flower, stem, or plant-related content, return:
{
  "isPlantContent": false,
  "message": "Dr. Murphy couldn't spot a plant or leaf in this upload. Please upload a clear plant photo or document.",
  "summaryOfPlantLeaf": null
}

If the image DOES contain a plant or leaf, return:
{
  "isPlantContent": true,
  "summaryOfPlantLeaf": {
    "problems": {
      "hasProblems": true,
      "headline": "Short headline of the main issue or 'Healthy Plant'",
      "items": [
        {
          "title": "Problem name",
          "severity": "low" | "moderate" | "high" | "critical",
          "details": "Clear description of what is visible on the leaf/plant.",
          "webContextNote": "Brief helpful context on why this happens."
        }
      ]
    },
    "basicInformation": {
      "plantName": "Common plant name",
      "scientificName": "Scientific name",
      "hindiName": "Hindi name (or '—' if unknown)",
      "marathiName": "Marathi name (or '—' if unknown)",
      "leafSummary": "Short summary of the plant species or leaf characteristics.",
      "conditionLabel": "Healthy" | "Needs Attention" | "Critical"
    },
    "solutions": {
      "steps": [
        "Actionable step 1 to treat the issue",
        "Actionable step 2"
      ],
      "prevention": [
        "Preventive tip 1",
        "Preventive tip 2"
      ]
    }
  }
}`;

  let userContent;

  if (mimeType === "application/pdf") {
    const rawText = fileBuffer
      .toString("utf8")
      .replace(/[^\x20-\x7E\n]/g, " ")
      .slice(0, 4000);
    userContent = [
      {
        type: "text",
        text: `The user uploaded a PDF document named "${fileName}". Extracted text snippet:\n${rawText}\n\nAnalyze any plant/leaf information and return the JSON contract.`,
      },
    ];
  } else {
    const base64Image = fileBuffer.toString("base64");
    const dataUrl = `data:${mimeType};base64,${base64Image}`;
    userContent = [
      {
        type: "text",
        text: "Please analyze this plant/leaf image and return the JSON response.",
      },
      {
        type: "image_url",
        image_url: { url: dataUrl },
      },
    ];
  }

  const response = await fetch(NVIDIA_API_URL, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: NVIDIA_VISION_MODEL,
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userContent },
      ],
      temperature: 0.2,
      max_tokens: 8192,
    }),
  });

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`NVIDIA API HTTP ${response.status}: ${errText}`);
  }

  const data = await response.json();
  const rawContent = data?.choices?.[0]?.message?.content;

  if (!rawContent) {
    throw new Error("NVIDIA API returned an empty response.");
  }

  // Strip markdown code fences if the model wrapped the JSON
  const cleanedJson = rawContent
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/```\s*$/i, "")
    .trim();

  return JSON.parse(cleanedJson);
}

// ==========================================
// 5. API ROUTE: POST /api/v1/analyze
// ==========================================
app.post("/api/v1/analyze", upload.single("file"), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        ok: false,
        error: {
          code: "MISSING_FILE",
          message: "No file attached in the 'file' field.",
        },
      });
    }

    const { originalname, mimetype, size, buffer } = req.file;
    const assistantName = req.body?.assistantName || "dr.murphy";
    const analysisId = `murphy_${Date.now()}`;

    console.log(
      `[Analyze] Processing ${originalname} (${mimetype}, ${size} bytes)...`
    );

    const apiKey = resolveApiKey(req);
    if (!apiKey) {
      return res.status(401).json({
        ok: false,
        error: {
          code: "MISSING_API_KEY",
          message:
            "No NVIDIA API key provided. Enter your own key (BYOK) or set NVIDIA_API_KEY in .env.",
        },
      });
    }

    const aiResult = await analyzeWithNvidiaAI(buffer, mimetype, originalname, apiKey);

    return res.status(200).json({
      ok: true,
      analysisId,
      assistant: assistantName,
      isPlantContent: Boolean(aiResult.isPlantContent),
      fileMeta: {
        fileName: originalname,
        mimeType: mimetype,
        sizeBytes: size,
      },
      message: aiResult.message || undefined,
      summaryOfPlantLeaf: aiResult.isPlantContent
        ? aiResult.summaryOfPlantLeaf
        : null,
    });
  } catch (err) {
    console.error("[Analyze Error]", err.message);
    return res.status(502).json({
      ok: false,
      error: {
        code: "GEMINI_API_ERROR",
        message:
          "Dr. Murphy could not analyze the file right now. Please try again.",
        details: err.message,
      },
    });
  }
});

// ==========================================
// 6. MULTER & GLOBAL ERROR HANDLER
// ==========================================
app.use((err, req, res, next) => {
  if (err instanceof multer.MulterError && err.code === "LIMIT_FILE_SIZE") {
    return res.status(413).json({
      ok: false,
      error: {
        code: "FILE_TOO_LARGE",
        message: "File payload exceeds 10 MB.",
      },
    });
  }

  if (err.code === "UNSUPPORTED_FILE_TYPE") {
    return res.status(400).json({
      ok: false,
      error: {
        code: "UNSUPPORTED_FILE_TYPE",
        message: err.message,
      },
    });
  }

  console.error("[Server Error]", err);
  return res.status(500).json({
    ok: false,
    error: {
      code: "SERVER_ERROR",
      message: "Unexpected backend failure.",
    },
  });
});

// ==========================================
// 7. START SERVER
// ==========================================
if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`Plant Doctor ("Ask Dr. Murphy") running at http://localhost:${PORT}`);
  });
}

module.exports = app;
