# PlantDoctor
# 🌿 Plant Doctor — AI-Powered Botanical Diagnostic App

Plant Doctor is a full-stack web/mobile application that diagnoses plant health from leaf and plant images. Users can upload a photo (`JPG`, `PNG`, `WEBP`) or capture a live picture via their device camera. The backend leverages the **Google Gemini Multimodal API** (with Structured Outputs and Grounding) to analyze the image and return actionable diagnostics across three distinct categories:

1. **Plant Overview:** Identification (common & scientific name) and a concise summary of the plant/leaf.
2. **Detected Problems:** Current diseases, pests, or nutrient deficiencies identified via visual inspection and web-grounded botanical knowledge.
3. **Recommended Solutions:** Step-by-step immediate treatment, organic/chemical remedies, and preventive care.

---

## 🏗️ System Architecture & Workflow

```text
[User Device: Camera / File Upload]
               │
               ▼  (Multipart/Form-Data: Image File)
[Frontend Client (React / Next.js / HTML+JS)]
               │
               ▼  (POST /api/v1/diagnose)
[Backend API Server (Node.js/Express or Python/FastAPI)]
               │
               ├─► Validates image (MIME type, max size 10MB)
               ├─► Calls Google Gemini API (`gemini-2.5-flash` / `gemini-2.5-pro`)
               │   with `response_mime_type: "application/json"` & strict JSON Schema
               ▼
[Structured 3-Category JSON Response]
               │
               ▼
[Frontend Renders 3 Diagnostic Cards: Overview | Problems | Solutions]
