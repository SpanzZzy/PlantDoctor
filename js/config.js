/**
 * Plant Doctor ("Ask Dr. Murphy") — Frontend Configuration
 * Edit this file to point to your backend server or adjust upload limits.
 */
window.PLANT_DOCTOR_CONFIG = {
  // Leave empty ("") if frontend and backend are served from the same origin.
  // Example for local Express backend: "http://localhost:3000"
  API_BASE_URL: "https://plant-doctor-api-mb23.onrender.com",

  // Endpoint defined in the Frontend & Backend Contract (v2.0)
  ANALYZE_ENDPOINT: "/api/v1/analyze",

  // Optional assistant identifier sent in multipart/form-data
  ASSISTANT_NAME: "dr.murphy",

  // File validation rules matching backend contract
  MAX_FILE_SIZE_BYTES: 10 * 1024 * 1024, // 10 MB
  ALLOWED_MIME_TYPES: [
    "image/jpeg",
    "image/png",
    "image/webp",
    "application/pdf",
  ],

  // Set to true to preview UI with sample contract data when backend is offline
  USE_MOCK_DATA: false,
};
