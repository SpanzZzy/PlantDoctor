/**
 * Plant Doctor ("Ask Dr. Murphy") — UI Renderer
 * Pure DOM helpers for updating steps, previews, summary states, and modals.
 */
window.PlantDoctorUI = (() => {
  const els = {
    stepsGuide: document.getElementById("steps-guide"),
    dropzonePrompt: document.getElementById("dropzone-prompt"),
    filePreview: document.getElementById("file-preview"),
    previewImage: document.getElementById("preview-image"),
    previewPdf: document.getElementById("preview-pdf"),
    previewFilename: document.getElementById("preview-filename"),
    previewFilesize: document.getElementById("preview-filesize"),
    uploadError: document.getElementById("upload-error"),
    analyzeBtn: document.getElementById("analyze-btn"),
    resetBtn: document.getElementById("reset-btn"),
    summaryContent: document.getElementById("summary-content"),
    conditionBadge: document.getElementById("condition-badge"),
    termsModal: document.getElementById("terms-modal"),
  };

  /**
   * Escapes HTML special characters to safely render dynamic strings.
   */
  function escapeHtml(value) {
    const str = String(value ?? "");
    return str
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  /**
   * Formats byte counts into human-readable sizes.
   */
  function formatBytes(bytes) {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  }

  /**
   * Highlights the active step (1 = idle, 2 = loading, 3 = results ready).
   */
  function setActiveStep(stepNumber) {
    const items = els.stepsGuide.querySelectorAll(".step-item");
    items.forEach((item) => {
      const isMatch = Number(item.dataset.step) === stepNumber;
      item.classList.toggle("step-item--active", isMatch);
    });
  }

  function showUploadError(message) {
    els.uploadError.textContent = message;
    els.uploadError.classList.remove("hidden");
  }

  function clearUploadError() {
    els.uploadError.textContent = "";
    els.uploadError.classList.add("hidden");
  }

  /**
   * Displays either an image thumbnail or a PDF badge for the selected file.
   */
  function showFilePreview(file) {
    clearUploadError();
    els.dropzonePrompt.classList.add("hidden");
    els.filePreview.classList.remove("hidden");
    els.previewFilename.textContent = file.name;
    els.previewFilesize.textContent = formatBytes(file.size);

    if (file.type === "application/pdf") {
      els.previewImage.classList.add("hidden");
      els.previewImage.removeAttribute("src");
      els.previewPdf.classList.remove("hidden");
    } else {
      els.previewPdf.classList.add("hidden");
      const reader = new FileReader();
      reader.onload = (event) => {
        els.previewImage.src = event.target.result;
        els.previewImage.classList.remove("hidden");
      };
      reader.readAsDataURL(file);
    }

    els.analyzeBtn.disabled = false;
    els.resetBtn.classList.remove("hidden");
  }

  function clearFilePreview() {
    clearUploadError();
    els.filePreview.classList.add("hidden");
    els.dropzonePrompt.classList.remove("hidden");
    els.previewImage.classList.add("hidden");
    els.previewImage.removeAttribute("src");
    els.previewPdf.classList.add("hidden");
    els.previewFilename.textContent = "";
    els.previewFilesize.textContent = "";
    els.analyzeBtn.disabled = true;
    els.resetBtn.classList.add("hidden");
  }

  function setLoadingState(isLoading, statusText = "Dr. Murphy is examining your upload...") {
    els.analyzeBtn.disabled = isLoading;
    els.analyzeBtn.textContent = isLoading ? "Analyzing..." : "Ask Dr. Murphy";

    if (isLoading) {
      setActiveStep(2);
      hideConditionBadge();
      els.summaryContent.innerHTML = `
        <div class="summary-loading">
          <div class="spinner" aria-hidden="true"></div>
          <p><strong id="loading-status-text">${escapeHtml(statusText)}</strong></p>
          <p class="card__hint">Please wait while we process your plant.</p>
        </div>
      `;
    }
  }

  function updateLoadingStatus(statusText) {
    const el = document.getElementById("loading-status-text");
    if (el) {
      el.textContent = statusText;
    }
  }

  function hideConditionBadge() {
    els.conditionBadge.className = "condition-badge hidden";
    els.conditionBadge.textContent = "";
  }

  function showConditionBadge(label) {
    const normalized = String(label || "").toLowerCase();
    let modifier = "condition-badge--attention";
    if (normalized === "healthy") modifier = "condition-badge--healthy";
    if (normalized === "critical") modifier = "condition-badge--critical";

    els.conditionBadge.className = `condition-badge ${modifier}`;
    els.conditionBadge.textContent = label;
  }

  function renderIdleSummary() {
    setActiveStep(1);
    hideConditionBadge();
    els.summaryContent.innerHTML = `
      <div class="summary-placeholder">
        <p class="summary-placeholder__title">Waiting for your upload</p>
        <p class="summary-placeholder__text">
          Once you upload a plant photo or PDF, Dr. Murphy will provide:
        </p>
        <ol class="summary-placeholder__list">
          <li><strong>Problems</strong> — detected diseases, pests, or stress</li>
          <li><strong>Basic Information</strong> — plant name, scientific name &amp; leaf summary</li>
          <li><strong>Solutions</strong> — actionable treatment steps &amp; prevention tips</li>
        </ol>
      </div>
    `;
  }

  /**
   * Renders the structured SummaryOfPlantLeaf payload from POST /api/v1/analyze.
   */
  function renderPlantSummary(summary) {
    setActiveStep(3);

    const { problems, basicInformation, solutions } = summary;

    if (basicInformation?.conditionLabel) {
      showConditionBadge(basicInformation.conditionLabel);
    } else {
      hideConditionBadge();
    }

    const problemItemsHtml =
      problems?.items?.length > 0
        ? problems.items
            .map((item) => {
              const severity = escapeHtml(item.severity || "low").toLowerCase();
              const noteHtml = item.webContextNote
                ? `<p class="problem-item__note">${escapeHtml(item.webContextNote)}</p>`
                : "";
              return `
                <div class="problem-item">
                  <div class="problem-item__top">
                    <span class="problem-item__title">${escapeHtml(item.title)}</span>
                    <span class="severity-tag severity-tag--${severity}">${severity}</span>
                  </div>
                  <p class="problem-item__details">${escapeHtml(item.details)}</p>
                  ${noteHtml}
                </div>
              `;
            })
            .join("")
        : `<p class="summary-placeholder__text">No specific issues detected.</p>`;

    const stepsHtml = (solutions?.steps || [])
      .map((step) => `<li>${escapeHtml(step)}</li>`)
      .join("");

    const preventionHtml = (solutions?.prevention || [])
      .map((tip) => `<li>${escapeHtml(tip)}</li>`)
      .join("");

    els.summaryContent.innerHTML = `
      <div class="summary-sections">
        <section class="summary-block">
          <h3 class="summary-block__title">1. Problems</h3>
          <p class="summary-block__headline">${escapeHtml(problems?.headline || "Assessment")}</p>
          <div class="problem-list">${problemItemsHtml}</div>
        </section>

        <section class="summary-block">
          <h3 class="summary-block__title">2. Basic Information</h3>
          <dl class="info-grid">
            <div>
              <dt class="info-grid__label">Plant Name</dt>
              <dd class="info-grid__value">${escapeHtml(basicInformation?.plantName || "Unknown")}</dd>
            </div>
            <div>
              <dt class="info-grid__label">Scientific Name</dt>
              <dd class="info-grid__value"><em>${escapeHtml(basicInformation?.scientificName || "—")}</em></dd>
            </div>
            <div>
              <dt class="info-grid__label">Hindi Name</dt>
              <dd class="info-grid__value">${escapeHtml(basicInformation?.hindiName || "—")}</dd>
            </div>
            <div>
              <dt class="info-grid__label">Marathi Name</dt>
              <dd class="info-grid__value">${escapeHtml(basicInformation?.marathiName || "—")}</dd>
            </div>
            <div class="info-grid__full">
              <dt class="info-grid__label">Leaf Summary</dt>
              <dd class="info-grid__value">${escapeHtml(basicInformation?.leafSummary || "—")}</dd>
            </div>
          </dl>
        </section>

        <section class="summary-block">
          <h3 class="summary-block__title">3. Solutions</h3>
          <p class="solution-subheading">Recommended Steps</p>
          <ol class="summary-list">${stepsHtml || "<li>No action steps provided.</li>"}</ol>
          <p class="solution-subheading">Prevention Tips</p>
          <ul class="summary-list">${preventionHtml || "<li>Continue regular plant monitoring.</li>"}</ul>
        </section>
      </div>
    `;
  }

  /**
   * Renders the 200 OK branch where isPlantContent is false.
   */
  function renderNonPlantMessage(message) {
    setActiveStep(1);
    hideConditionBadge();
    els.summaryContent.innerHTML = `
      <div class="summary-notice summary-notice--warning" role="status">
        <strong>No plant detected:</strong>
        <p style="margin: 0.4rem 0 0;">${escapeHtml(message)}</p>
      </div>
    `;
  }

  function renderErrorState(message) {
    setActiveStep(1);
    hideConditionBadge();
    els.summaryContent.innerHTML = `
      <div class="summary-notice summary-notice--error" role="alert">
        <strong>Analysis failed:</strong>
        <p style="margin: 0.4rem 0 0;">${escapeHtml(message)}</p>
      </div>
    `;
  }

  function openTermsModal() {
    els.termsModal.classList.remove("hidden");
  }

  function closeTermsModal() {
    els.termsModal.classList.add("hidden");
  }

  return {
    setActiveStep,
    showUploadError,
    clearUploadError,
    showFilePreview,
    clearFilePreview,
    setLoadingState,
    updateLoadingStatus,
    renderIdleSummary,
    renderPlantSummary,
    renderNonPlantMessage,
    renderErrorState,
    openTermsModal,
    closeTermsModal,
  };
})();
