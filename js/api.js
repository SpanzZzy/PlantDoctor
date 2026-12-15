/**
 * Plant Doctor ("Ask Dr. Murphy") — API Client
 * Handles file validation and communication with POST /api/v1/analyze.
 */
window.PlantDoctorAPI = (() => {
  const getConfig = () => window.PLANT_DOCTOR_CONFIG;

  /**
   * Validates a File object against the contract's MIME type and size rules.
   * @param {File} file
   * @returns {{ valid: boolean, error?: string }}
   */
  function validateFile(file) {
    const { ALLOWED_MIME_TYPES, MAX_FILE_SIZE_BYTES } = getConfig();

    if (!file) {
      return { valid: false, error: "Please select a file first." };
    }

    if (!ALLOWED_MIME_TYPES.includes(file.type)) {
      return {
        valid: false,
        error: "Please upload a JPG, PNG, WEBP image or a PDF document (max 10 MB).",
      };
    }

    if (file.size > MAX_FILE_SIZE_BYTES) {
      return {
        valid: false,
        error: "File is too large. Maximum allowed size is 10 MB.",
      };
    }

    return { valid: true };
  }

  /**
   * Sends the plant image or PDF to POST /api/v1/analyze.
   * @param {File} file
   * @param {string} [apiKey] Optional BYOK key
   * @returns {Promise<object>} AnalyzeSuccessResponse
   */
  async function analyzePlantFile(file, apiKey = "") {
    const config = getConfig();

    if (config.USE_MOCK_DATA) {
      return getMockResponse(file);
    }

    const formData = new FormData();
    formData.append("file", file);
    if (config.ASSISTANT_NAME) {
      formData.append("assistantName", config.ASSISTANT_NAME);
    }

    const headers = {};
    if (apiKey && apiKey.trim()) {
      headers["x-api-key"] = apiKey.trim();
    }

    const url = `${config.API_BASE_URL}${config.ANALYZE_ENDPOINT}`;
    const response = await fetch(url, {
      method: "POST",
      headers,
      body: formData,
    });

    let data;
    try {
      data = await response.json();
    } catch {
      throw new Error(`Server returned an unexpected response (HTTP ${response.status}).`);
    }

    if (!response.ok || data.ok === false) {
      const message =
        data?.error?.message || `Analysis failed (HTTP ${response.status}).`;
      const err = new Error(message);
      err.code = data?.error?.code || "SERVER_ERROR";
      throw err;
    }

    return data;
  }

  /**
   * Sample response matching Contract v2.0 for offline UI testing.
   */
  function getMockResponse(file) {
    return new Promise((resolve) => {
      setTimeout(() => {
        resolve({
          ok: true,
          analysisId: "murphy_mock_001",
          assistant: "dr.murphy",
          isPlantContent: true,
          fileMeta: {
            fileName: file.name,
            mimeType: file.type,
            sizeBytes: file.size,
          },
          summaryOfPlantLeaf: {
            problems: {
              hasProblems: true,
              headline: "Fungal Leaf Spot & Early Stress",
              items: [
                {
                  title: "Leaf Spot Disease",
                  severity: "moderate",
                  details: "Dark spots with lighter centers visible on the leaf blade.",
                  webContextNote:
                    "Commonly linked to excess moisture on foliage and poor air circulation.",
                },
              ],
            },
            basicInformation: {
              plantName: "Hibiscus",
              scientificName: "Hibiscus rosa-sinensis",
              leafSummary:
                "Broad ovate leaf with serrated margins; currently showing localized discoloration.",
              conditionLabel: "Needs Attention",
            },
            solutions: {
              steps: [
                "Remove heavily spotted leaves to prevent further fungal dispersion.",
                "Water directly at the soil base in the morning to keep foliage dry.",
                "Improve airflow around the plant and apply a suitable copper or neem fungicide.",
              ],
              prevention: [
                "Avoid overhead irrigation and ensure rapid soil drainage.",
                "Inspect new leaves weekly for signs of recurring lesions.",
              ],
            },
          },
        });
      }, 900);
    });
  }

  return {
    validateFile,
    analyzePlantFile,
  };
})();
