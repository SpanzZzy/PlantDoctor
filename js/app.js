/**
 * Plant Doctor ("Ask Dr. Murphy") — Main Application Controller
 * Wires up user interactions between UploadDropzone, API client, and UI renderer.
 */
document.addEventListener("DOMContentLoaded", () => {
  const API = window.PlantDoctorAPI;
  const UI = window.PlantDoctorUI;

  let selectedFile = null;

  // DOM Elements
  const heroCtaBtn = document.getElementById("hero-cta-btn");
  const uploadSection = document.getElementById("upload-section");
  const dropzone = document.getElementById("dropzone");
  const fileInput = document.getElementById("file-input");
  const cameraInput = document.getElementById("camera-input");
  const browseBtn = document.getElementById("browse-btn");
  const cameraBtn = document.getElementById("camera-btn");
  const analyzeBtn = document.getElementById("analyze-btn");
  const resetBtn = document.getElementById("reset-btn");
  const byokInput = document.getElementById("byok-input");

  const termsOpenBtn = document.getElementById("terms-open-btn");
  const termsCloseBtn = document.getElementById("terms-close-btn");
  const termsAcceptBtn = document.getElementById("terms-accept-btn");
  const termsBackdrop = document.getElementById("terms-backdrop");

  // 1. Hero CTA -> smooth scroll to upload section
  heroCtaBtn.addEventListener("click", () => {
    uploadSection.scrollIntoView({ behavior: "smooth", block: "start" });
  });

  // 2. File selection handler (shared by browse, camera, and drag-and-drop)
  function handleFileSelection(file) {
    if (!file) return;
    const validation = API.validateFile(file);
    if (!validation.valid) {
      selectedFile = null;
      UI.clearFilePreview();
      UI.showUploadError(validation.error);
      return;
    }

    selectedFile = file;
    UI.showFilePreview(file);
    UI.renderIdleSummary();
  }

  browseBtn.addEventListener("click", () => fileInput.click());
  cameraBtn.addEventListener("click", async () => {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      cameraInput.click();
      return;
    }

    let stream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "environment" },
      });
    } catch (err) {
      UI.showError("Camera access was denied or is unavailable.");
      return;
    }

    const overlay = document.createElement("div");
    overlay.style.cssText =
      "position:fixed;inset:0;background:rgba(0,0,0,0.75);display:flex;align-items:center;justify-content:center;z-index:9999;padding:16px;";

    const modal = document.createElement("div");
    modal.style.cssText =
      "background:#fff;border-radius:12px;padding:16px;max-width:480px;width:100%;display:flex;flex-direction:column;gap:12px;";

    const video = document.createElement("video");
    video.autoplay = true;
    video.playsInline = true;
    video.srcObject = stream;
    video.style.cssText = "width:100%;border-radius:8px;background:#000;";

    const actions = document.createElement("div");
    actions.style.cssText = "display:flex;gap:8px;justify-content:flex-end;";

    const cancelBtn = document.createElement("button");
    cancelBtn.type = "button";
    cancelBtn.className = "btn btn--secondary";
    cancelBtn.textContent = "Cancel";

    const captureBtn = document.createElement("button");
    captureBtn.type = "button";
    captureBtn.className = "btn btn--primary";
    captureBtn.textContent = "Capture Photo";

    function closeCamera() {
      stream.getTracks().forEach((track) => track.stop());
      overlay.remove();
    }

    cancelBtn.addEventListener("click", closeCamera);
    captureBtn.addEventListener("click", () => {
      const canvas = document.createElement("canvas");
      canvas.width = video.videoWidth || 640;
      canvas.height = video.videoHeight || 480;
      canvas.getContext("2d").drawImage(video, 0, 0, canvas.width, canvas.height);
      canvas.toBlob(
        (blob) => {
          if (blob) {
            const file = new File([blob], `camera_${Date.now()}.jpg`, {
              type: "image/jpeg",
            });
            handleFileSelection(file);
          }
          closeCamera();
        },
        "image/jpeg",
        0.92
      );
    });

    actions.append(cancelBtn, captureBtn);
    modal.append(video, actions);
    overlay.append(modal);
    document.body.appendChild(overlay);
  });

  dropzone.addEventListener("click", () => fileInput.click());
  dropzone.addEventListener("keydown", (event) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      fileInput.click();
    }
  });

  fileInput.addEventListener("change", (event) => {
    handleFileSelection(event.target.files[0]);
  });

  cameraInput.addEventListener("change", (event) => {
    handleFileSelection(event.target.files[0]);
  });

  // 3. Drag & Drop events
  dropzone.addEventListener("dragover", (event) => {
    event.preventDefault();
    dropzone.classList.add("dropzone--dragover");
  });

  dropzone.addEventListener("dragleave", () => {
    dropzone.classList.remove("dropzone--dragover");
  });

  dropzone.addEventListener("drop", (event) => {
    event.preventDefault();
    dropzone.classList.remove("dropzone--dragover");
    const droppedFile = event.dataTransfer?.files?.[0];
    handleFileSelection(droppedFile);
  });

  // 4. Analyze ("Ask Dr. Murphy")
  analyzeBtn.addEventListener("click", async () => {
    if (!selectedFile) return;

    UI.clearUploadError();
    UI.setLoadingState(true, "Optimizing image for fast analysis...");

    const stageTimer1 = setTimeout(() => {
      UI.updateLoadingStatus("AI is inspecting leaf & plant health...");
    }, 2500);

    const stageTimer2 = setTimeout(() => {
      UI.updateLoadingStatus("Preparing your diagnosis...");
    }, 8000);

    try {
      const apiKey = byokInput ? byokInput.value : "";
      const result = await API.analyzePlantFile(selectedFile, apiKey, (stage) => {
        UI.updateLoadingStatus(stage);
      });

      if (result.isPlantContent && result.summaryOfPlantLeaf) {
        UI.renderPlantSummary(result.summaryOfPlantLeaf);
      } else {
        UI.renderNonPlantMessage(
          result.message ||
            "Dr. Murphy couldn't spot a plant or leaf in this upload. Please upload a clear plant photo or document."
        );
      }
    } catch (error) {
      UI.renderErrorState(error.message || "Something went wrong. Please try again.");
    } finally {
      clearTimeout(stageTimer1);
      clearTimeout(stageTimer2);
      UI.setLoadingState(false);
    }
  });

  // 5. Reset / Clear
  resetBtn.addEventListener("click", () => {
    selectedFile = null;
    fileInput.value = "";
    cameraInput.value = "";
    UI.clearFilePreview();
    UI.renderIdleSummary();
  });

  // 6. Terms & Conditions Modal
  termsOpenBtn.addEventListener("click", UI.openTermsModal);
  termsCloseBtn.addEventListener("click", UI.closeTermsModal);
  termsAcceptBtn.addEventListener("click", UI.closeTermsModal);
  termsBackdrop.addEventListener("click", UI.closeTermsModal);

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      UI.closeTermsModal();
    }
  });
});
