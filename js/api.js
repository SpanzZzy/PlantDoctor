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
   * Compresses an image File using an offscreen canvas so uploads and AI
   * vision processing are fast. PDFs are returned unchanged.
   * @param {File} file
   * @returns {Promise<File>}
   */
  async function compressImageIfNeeded(file) {
    if (!file || file.type === "application/pdf") {
      return file;
    }

    const MAX_DIMENSION = 1024;
    const TARGET_BYTES = 450 * 1024;

    const img = await new Promise((resolve, reject) => {
      const url = URL.createObjectURL(file);
      const image = new Image();
      image.onload = () => {
        URL.revokeObjectURL(url);
        resolve(image);
      };
      image.onerror = () => {
        URL.revokeObjectURL(url);
        reject(new Error("Could not read image for compression."));
      };
      image.src = url;
    });

    let { width, height } = img;
    if (width > MAX_DIMENSION || height > MAX_DIMENSION) {
      if (width >= height) {
        height = Math.round((height * MAX_DIMENSION) / width);
        width = MAX_DIMENSION;
      } else {
        width = Math.round((width * MAX_DIMENSION) / height);
        height = MAX_DIMENSION;
      }
    }

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    ctx.drawImage(img, 0, 0, width, height);

    const toBlob = (quality) =>
      new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", quality));

    let blob = await toBlob(0.72);
    if (blob && blob.size > TARGET_BYTES) {
      blob = await toBlob(0.52);
    }

    if (!blob) return file;

    const baseName = file.name.replace(/\.[^.]+$/, "");
    return new File([blob], `${baseName}.jpg`, { type: "image/jpeg" });
  }

  /**
   * Sends the plant image or PDF to POST /api/v1/analyze.
   * @param {File} file
   * @param {string} [apiKey] Optional BYOK key
   * @param {(stage: string) => void} [onProgress] Optional progress callback
   * @returns {Promise<object>} AnalyzeSuccessResponse
   */
  async function analyzePlantFile(file, apiKey = "", onProgress = null) {
    const config = getConfig();

    if (config.USE_MOCK_DATA) {
      return getMockResponse(file);
    }

    if (onProgress) onProgress("Optimizing image for fast analysis...");
    const preparedFile = await compressImageIfNeeded(file);

    if (onProgress) onProgress("Uploading to Dr. Murphy...");
    const formData = new FormData();
    formData.append("file", preparedFile);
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
