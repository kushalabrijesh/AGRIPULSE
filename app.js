const UNIVERSAL_THRESHOLDS = {
  nitrogen: 20,
  phosphorus: 15,
  potassium: 150,
};

const FERTILIZER_CONFIG = {
  nitrogen: {
    product: "Urea",
    content_percent: 46, // Urea is 46% Nitrogen
    kg_per_acre_default: 40, // Base fallback
  },
  phosphorus: {
    product: "DAP (Diammonium Phosphate)",
    content_percent: 46, // DAP is 46% P2O5
    kg_per_acre_default: 25,
  },
  potassium: {
    product: "MOP (Muriate of Potash)",
    content_percent: 60, // MOP is 60% K2O
    kg_per_acre_default: 20,
  }
};

const NUTRIENT_NAMES = {
  nitrogen: "Nitrogen",
  phosphorus: "Phosphorus",
  potassium: "Potassium",
};

const NUTRIENT_ROLES = {
  nitrogen: "leaf and stem growth",
  phosphorus: "root strength and early growth",
  potassium: "fruit quality and water balance",
};

const CROP_CONFIGS = {
  TOMATO: {
    phMin: 6.0,
    phMax: 7.0,
    keyNutrient: "potassium",
    keyThreshold: 200,
  },
  WHEAT: {
    phMin: 6.0,
    phMax: 7.5,
    keyNutrient: "nitrogen",
    keyThreshold: 30,
  },
  RICE: {
    phMin: 5.0,
    phMax: 6.5,
    keyNutrient: "phosphorus",
    keyThreshold: 25,
  },
  MAIZE: {
    phMin: 5.8,
    phMax: 7.0,
    keyNutrient: "nitrogen",
    keyThreshold: 35,
  },
};

const SCHEMA_TEMPLATE = {
  soil_id: "SOIL_XXX",
  target_crop: "CROP_NAME",
  health_metrics: {
    overall_health: "Optimal|Deficient|Critical",
    critical_deficiencies: ["List", "of", "nutrients"],
  },
  recommendation: {
    fertilizer_plan: "Specific action text",
    suitability_score: 0.0,
  },
  ai_explanation: "LLM generated farmer-friendly summary",
};

const csvFile = document.querySelector("#csvFile");
const analyzeBtn = document.getElementById("analyzeBtn");
const errorEl = document.getElementById("error");
const resultsEl = document.getElementById("results");
const schemaOutput = document.getElementById("schemaOutput");
const batchSummary = document.getElementById("batchSummary");
const summaryTableBody = document.querySelector("#batchSummary tbody");
const fileNameDisplay = document.getElementById("fileName");
const dropArea = document.querySelector(".file-drop-area");
const targetCropSelect = document.getElementById("targetCrop");
const resultModal = document.getElementById("resultModal");
const modalResults = document.getElementById("modal-results");

// Drag & Drop Styling
csvFile.addEventListener("change", function(e) {
  if (this.files && this.files[0]) {
    fileNameDisplay.textContent = "✅ File Selected: " + this.files[0].name;
    dropArea.style.borderColor = "#10b981";
    dropArea.style.backgroundColor = "#ecfdf5";
  }
});

// Modal Logic
window.closeModal = function() {
    resultModal.style.display = "none";
}

// Close when clicking outside
window.onclick = function(event) {
  if (event.target == resultModal) {
    resultModal.style.display = "none";
  }
}

// Download Sample Function
window.downloadSample = function() {
    const csvContent = "data:text/csv;charset=utf-8,soil_id,nitrogen,phosphorus,potassium,ph_level\nSOIL_001,25,20,180,6.5\nSOIL_002,12,18,160,6.2\nSOIL_003,50,40,220,6.8";
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", "sample_soil_data.csv");
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
}

schemaOutput.textContent = JSON.stringify(SCHEMA_TEMPLATE, null, 2);
console.log("AgriPulse schema:", SCHEMA_TEMPLATE);

analyzeBtn.addEventListener("click", () => {
  errorEl.textContent = "";
  // We keep previous results on main page, but clear modal results
  modalResults.innerHTML = "";
  // resultsEl.innerHTML = ""; // Optional: Clear main results or append? Let's clear main results too for consistency
  resultsEl.innerHTML = "";
  summaryTableBody.innerHTML = "";
  batchSummary.style.display = "none";

  if (!csvFile.files.length) {
    errorEl.textContent = "Upload a CSV file to continue.";
    return;
  }

  const file = csvFile.files[0];
  const reader = new FileReader();

  reader.onload = () => {
    const { rows, errors } = parseCsv(reader.result);
    if (errors.length) {
      errorEl.textContent = errors.join(" ");
      return;
    }

  if (!rows.length) {
    errorEl.textContent = "No soil records found in the CSV file.";
    return;
  }
    
    // Show summary table on main dashboard
    document.getElementById("batchSummary").style.display = "block";
    const tbody = document.querySelector("#batchSummary tbody");
    tbody.innerHTML = "";

    const selectedCrop = targetCropSelect ? targetCropSelect.value : "AUTO";
    const outputs = rows.map((row) => buildAnalysis(row, selectedCrop));
    
    // 1. Render Summary Rows
    outputs.forEach(({ output }) => renderSummaryRow(output, tbody));
    
    // 2. Render Detail Cards -> INTO MODAL and Main Page
    // Pop out the modal
    resultModal.style.display = "flex";
    
    outputs.forEach(({ output, row, alternatives }) => {
        // Render to modal
        renderResult(output, row, alternatives, modalResults);
        // Also render to main page for persistence after close
        renderResult(output, row, alternatives, resultsEl);
    });
  };

  reader.onerror = () => {
    errorEl.textContent = "Unable to read the CSV file. Please try again.";
  };

  reader.readAsText(file);
});

function renderSummaryRow(output, tbody) {
    const tr = document.createElement("tr");
    
    const score = output.recommendation.suitability_score;
    let statusClass = "critical";
    if (score >= 80) statusClass = "optimal";
    else if (score >= 50) statusClass = "deficient";

    tr.innerHTML = `
        <td style="padding: 16px; font-weight: 500;">${output.soil_id}</td>
        <td style="padding: 16px;">${output.target_crop}</td>
        <td style="padding: 16px; font-weight: bold;">${score}%</td>
        <td style="padding: 16px;">
            <span class="status-badge ${statusClass}">
                ${output.health_metrics.overall_health}
            </span>
        </td>
        <td style="padding: 16px;">
            <button onclick="openReport('${output.soil_id}')" 
                style="background: none; border: 1px solid #d1d5db; padding: 6px 12px; border-radius: 8px; cursor: pointer; color: #4b5563; font-size: 0.85rem; font-weight: 500;">
                View Report
            </button>
        </td>
    `;
    tbody.appendChild(tr);
}

// Function to open specific report in modal from table
window.openReport = function(soilId) {
    // For simplicity, we just reopen the modal as all results are there. 
    // Ideally we would scroll to specific ID.
    resultModal.style.display = "flex";
    const el = document.getElementById(`report-modal-${soilId}`);
    if(el) el.scrollIntoView({behavior: 'smooth'});
}

function parseCsv(text) {
  const errors = [];
  const lines = text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);

  if (lines.length < 2) {
    return { rows: [], errors: ["CSV must include a header and at least one row."] };
  }

  const headers = lines[0]
    .split(",")
    .map((header) => header.trim().toLowerCase());

  const requiredHeaders = [
    "soil_id",
    "nitrogen",
    "phosphorus",
    "potassium",
    "ph_level",
  ];

  const missingHeaders = requiredHeaders.filter(
    (header) => !headers.includes(header)
  );

  if (missingHeaders.length) {
    return {
      rows: [],
      errors: [`Missing required headers: ${missingHeaders.join(", ")}.`],
    };
  }

  const rows = [];

  lines.slice(1).forEach((line, index) => {
    const values = line.split(",").map((value) => value.trim());
    if (values.length < headers.length) {
      errors.push(`Row ${index + 2} is missing columns.`);
      return;
    }

    const row = {};
    headers.forEach((header, idx) => {
      row[header] = values[idx];
    });

    row.nitrogen = parseFloat(row.nitrogen);
    row.phosphorus = parseFloat(row.phosphorus);
    row.potassium = parseFloat(row.potassium);
    row.ph_level = parseFloat(row.ph_level);

    if (
      Number.isNaN(row.nitrogen) ||
      Number.isNaN(row.phosphorus) ||
      Number.isNaN(row.potassium) ||
      Number.isNaN(row.ph_level)
    ) {
      errors.push(`Row ${index + 2} has invalid numeric values.`);
      return;
    }

    rows.push(row);
  });

  return { rows, errors };
}

function getCropScores(row) {
  return Object.keys(CROP_CONFIGS).map((crop) => evaluateSoilForCrop(row, crop));
}

function buildAnalysis(row, selectedCrop) {
  const cropScores = getCropScores(row).sort((a, b) => b.score - a.score);
  const chosen =
    selectedCrop === "AUTO"
      ? cropScores[0]
      : cropScores.find((crop) => crop.crop === selectedCrop) || cropScores[0];

  const alternatives = cropScores
    .filter((crop) => crop.crop !== chosen.crop)
    .map((crop) => ({
      crop: crop.crop,
      score: crop.score,
      health: crop.health,
    }));

  return {
    row,
    output: chosen.details,
    alternatives,
  };
}

function evaluateSoilForCrop(row, cropName) {
  const config = CROP_CONFIGS[cropName];
  const phInRange = row.ph_level >= config.phMin && row.ph_level <= config.phMax;
  let score = 100; // Base Score: 100%

  // 1. pH Penalty: -20 pts if the pH is outside the crop's Ideal Range.
  if (!phInRange) {
    score -= 20;
  }

  const deficiencies = [];

  // 2. Standard Deficiency: -15 pts for each nutrient (N, P, K) below the Universal Threshold.
  Object.keys(UNIVERSAL_THRESHOLDS).forEach((nutrient) => {
    if (row[nutrient] < UNIVERSAL_THRESHOLDS[nutrient]) {
      deficiencies.push(nutrient);
      score -= 15;
    }
  });

  const keyNutrient = config.keyNutrient;
  const keyDeficient = row[keyNutrient] < config.keyThreshold;

  // 3. Critical Crop Penalty: -10 pts (Additional) if the crop's Key Nutrient is below its High Demand Threshold.
  if (keyDeficient) {
    score -= 10;
  }

  // Cap score between 0 and 100
  score = Math.max(0, Math.min(100, score));

  const criticalDeficiencies = new Set(deficiencies);
  if (keyDeficient) {
    criticalDeficiencies.add(keyNutrient);
  }

  const criticalList = Array.from(criticalDeficiencies).map(
    (nutrient) => NUTRIENT_NAMES[nutrient]
  );

  const fertilizerPlanList = [];
  
  // Create a combined set of deficiencies + key nutrient
  const fertilizerTargets = new Set(deficiencies);
  if (keyDeficient) {
    fertilizerTargets.add(keyNutrient);
  }

  fertilizerTargets.forEach(nutrient => {
    // Determine the threshold for this nutrient
    // If it's the key nutrient, use crop-specific threshold. Otherwise, use universal.
    let threshold = UNIVERSAL_THRESHOLDS[nutrient];
    if (nutrient === config.keyNutrient && keyDeficient) {
        threshold = config.keyThreshold;
    }
    
    const current = row[nutrient];
    const deficit = threshold - current; // e.g. 30 - 12 = 18 mg/kg
    
    const conf = FERTILIZER_CONFIG[nutrient] || FERTILIZER_CONFIG.nitrogen; // default fallback if needed
    
    let doseKg = conf.kg_per_acre_default;
    // Simple scaling logic based on deficit magnitude
    if (deficit > 20) doseKg += 20;
    else if (deficit > 10) doseKg += 10;

    fertilizerPlanList.push(
      `<strong>${NUTRIENT_NAMES[nutrient]} Deficient</strong> (Current: ${current} mg/kg, Required: ${threshold} mg/kg)<br>Recommended: Apply <strong>${doseKg} kg/acre ${conf.product}</strong>`
    );
  });

  const fertilizerPlan =
    fertilizerPlanList.length > 0
      ? fertilizerPlanList.join("<br><br>")
      : "No fertilizer required. Maintain current nutrient plan.";

  const overallHealth = determineHealth(score, criticalList, phInRange);
  const aiExplanation = buildExplanation(
    row,
    cropName,
    config,
    deficiencies,
    keyDeficient,
    phInRange,
    fertilizerTargets // This is now a Set containing strings like "nitrogen", "potassium"
  );

  return {
    crop: cropName,
    score: Number(score.toFixed(1)),
    health: overallHealth,
    details: {
      soil_id: row.soil_id,
      target_crop: cropName, // The "target" is now the best recommended crop
      health_metrics: {
        overall_health: overallHealth,
        critical_deficiencies: criticalList,
      },
      recommendation: {
        fertilizer_plan: fertilizerPlan,
        suitability_score: Number(score.toFixed(1)),
      },
      ai_explanation: aiExplanation,
    }
  };
}

function determineHealth(score, criticalList, phInRange) {
  if (score >= 80 && criticalList.length === 0 && phInRange) {
    return "Optimal";
  }

  if (score < 50) {
    return "Critical";
  }

  return "Deficient";
}

function buildExplanation(
  row,
  cropName,
  config,
  deficiencies,
  keyDeficient,
  phInRange,
  fertilizerTargets
) {
  const messages = [];
  messages.push(
    `For ${cropName.toLowerCase()}, the ideal soil pH is ${config.phMin} to ${config.phMax}.`
  );

  if (!phInRange) {
    messages.push(
      `Your pH is ${row.ph_level}, which makes it harder for roots to absorb nutrients.`
    );
  }

  if (deficiencies.length) {
    messages.push("<strong>Soil Health:</strong>");
    const details = deficiencies
      .map(
        (nutrient) =>
          `Your soil lacks <strong>${NUTRIENT_NAMES[nutrient]}</strong>.`
      )
      .join(" ");
    messages.push(details);
    
    // Explain WHY
    const why = deficiencies.map(n => `This nutrient helps with <strong>${NUTRIENT_ROLES[n]}</strong>.`).join(" ");
    messages.push(why);
  } else {
    messages.push("<strong>Soil Health:</strong> Your soil has good nutrient levels.");
  }

  if (fertilizerTargets.size) {
    const fertilizers = Array.from(fertilizerTargets)
      .map((nutrient) => FERTILIZER_CONFIG[nutrient].product)
      .join(" and ");
    messages.push(
      `<br><br><strong>Action Plan:</strong> Add <strong>${fertilizers}</strong> to improve crop growth.`
    );
  } else {
    messages.push("<br><br><strong>Action Plan:</strong> No extra fertilizer needed right now.");
  }

  return messages.join(" ");
}

function renderResult(output, row, alternatives, containerElement) {
  // If no container provided, default to resultsEl (backwards compatibility)
  const targetContainer = containerElement || resultsEl;
  
  const card = document.createElement("div");
  // const statusClass = output.health_metrics.overall_health.toLowerCase();
  // Map "Optimal", "Deficient", "Critical" to CSS classes
  const health = output.health_metrics.overall_health.toLowerCase();
  let statusClass = health;
  if(health === 'optimal') statusClass = 'optimal'; 
  else if(health === 'deficient') statusClass = 'deficient';
  else if(health === 'critical') statusClass = 'critical';

  card.className = `result-card ${statusClass}`;

  const deficiencyText = output.health_metrics.critical_deficiencies.length
    ? output.health_metrics.critical_deficiencies.join(", ")
    : "None";
  
  // Helper to pick crop icon
  const cropIcons = { TOMATO: "🍅", WHEAT: "🌾", RICE: "🍚", MAIZE: "🌽" };
  const cropIcon = cropIcons[output.target_crop.toUpperCase()] || "🌱";
  
  // Unique ID for charts based on container context
  const contextSuffix = targetContainer.id === 'modal-results' ? '-modal' : '';
  const uniqueId = output.soil_id + contextSuffix;

  card.innerHTML = `
    <div class="best-crop-row">
        <div class="crop-icon-bg">${cropIcon}</div>
        <div>
            <div class="result-meta" style="margin-bottom: 0; font-size: 0.8rem;">ID: ${output.soil_id}</div>
            <div class="crop-name">${output.target_crop}</div>
        </div>
        <div class="status-badge ${statusClass}" style="margin-left: auto;">${output.health_metrics.overall_health}</div>
    </div>

    <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 20px; margin-bottom: 20px;">
        <div>
           <div style="font-size: 0.8rem; color: #6b7280; margin-bottom: 4px;">Suitability Score</div>
           <div style="font-size: 1.5rem; font-weight: 700; color: #111827;">${output.recommendation.suitability_score}%</div>
        </div>
        <div>
           <div style="font-size: 0.8rem; color: #6b7280; margin-bottom: 4px;">Critical Deficiencies</div>
           <div style="font-size: 0.95rem; font-weight: 500; color: #ef4444;">${deficiencyText}</div>
        </div>
    </div>

    <div class="metric-row" style="background: #fffbeb; padding: 15px; border-radius: 12px; border-left: 4px solid #f59e0b;">
       <strong style="display: block; margin-bottom: 8px; color: #92400e;">🧪 Fertilizer Plan</strong>
       <div style="font-size: 0.9rem; line-height: 1.5; color: #78350f;">${output.recommendation.fertilizer_plan}</div>
    </div>

    <div class="charts-container" style="height: 200px;">
      <div style="flex: 1; position: relative;">
        <canvas id="radar-${uniqueId}"></canvas>
      </div>
      <div style="flex: 1; position: relative;">
        <canvas id="bar-${uniqueId}"></canvas>
      </div>
    </div>

    <div style="background: #f0fdf4; padding: 16px; border-radius: 12px; border: 1px solid #bbf7d0; margin-bottom: 20px;">
        <div style="display: flex; gap: 8px; margin-bottom: 8px; color: #166534; font-weight: 600;">
           <span>🤖 AI Insight</span>
        </div>
        <p style="font-size: 0.9rem; color: #14532d; line-height: 1.6;">${output.ai_explanation}</p>
    </div>

    ${alternatives && alternatives.length ? `
        <div style="margin-bottom: 20px;">
             <div style="font-size: 0.75rem; color: #9ca3af; text-transform: uppercase; letter-spacing: 0.5px; font-weight: 600; margin-bottom: 8px;">Alternative Crops</div>
             <div style="display: flex; gap: 8px; flex-wrap: wrap;">
               ${alternatives.map(c => `
                 <div style="background: #f9fafb; padding: 6px 12px; border-radius: 8px; font-size: 0.85rem; border: 1px solid #e5e7eb; display: flex; align-items: center; gap: 6px;">
                     <span style="font-weight: 600; color: #4b5563;">${c.crop}</span> 
                     <span style="color: ${c.score >= 80 ? '#10b981' : c.score >= 50 ? '#f59e0b' : '#ef4444'}; font-weight: 700;">${c.score}%</span>
                  </div>
                `).join('')}
             </div>
        </div>
    ` : ''}

    <button onclick="downloadReport('${output.soil_id}')" class="action-btn">
        📄 Download PDF Report
    </button>
    
    <div style="margin-top: 15px;">
        <details>
            <summary style="font-size: 0.8rem; color: #9ca3af; cursor: pointer;">View Raw JSON</summary>
            <pre class="code-block" style="margin-top: 10px;">${JSON.stringify(output, null, 2)}</pre>
        </details>
    </div>
  `;

  targetContainer.appendChild(card);
  
  // Assign ID to card for PDF capture / scrolling
  // If in modal, use separate ID
  card.id = `report-${uniqueId}`;

  // --- 1. Radar Chart (Nutrient Balance) ---
  const radarCtx = document.getElementById(`radar-${uniqueId}`).getContext('2d');
  
  // Normalize values for radar chart (mock scale 0-100 relative to requirements)
  // We'll map current / required * 100, capped at 100 for clean visual
  const nReq = UNIVERSAL_THRESHOLDS.nitrogen;
  const pReq = UNIVERSAL_THRESHOLDS.phosphorus;
  const kReq = UNIVERSAL_THRESHOLDS.potassium;
  
  // For display, we want to show how close to "Required" they are
  // 100% means "Meets Requirement". <100% is deficient.
  const nScore = Math.min(100, (row.nitrogen / nReq) * 100);
  const pScore = Math.min(100, (row.phosphorus / pReq) * 100);
  const kScore = Math.min(100, (row.potassium / kReq) * 100);
  
  new Chart(radarCtx, {
    type: 'radar',
    data: {
      labels: ['Nitrogen', 'Phosphorus', 'Potassium'],
      datasets: [{
        label: 'Nutrient Levels (% of Required)',
        data: [nScore, pScore, kScore],
        backgroundColor: 'rgba(46, 125, 50, 0.2)',
        borderColor: '#2e7d32',
        pointBackgroundColor: '#2e7d32',
        borderWidth: 2
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      scales: {
        r: {
          angleLines: { display: true },
          suggestedMin: 0,
          suggestedMax: 100,
          ticks: { display: false } // Hide numbers for cleaner look
        }
      },
      plugins: {
        legend: { position: 'bottom', labels: { boxWidth: 10 } }
      }
    }
  });

  // --- 2. Bar Chart (Absolute Values vs Thresholds) ---
  const barCtx = document.getElementById(`bar-${uniqueId}`).getContext('2d');
  
  new Chart(barCtx, {
    type: 'bar',
    data: {
      labels: ['N', 'P', 'K'],
      datasets: [
        {
          label: 'Current Level (mg/kg)',
          data: [row.nitrogen, row.phosphorus, row.potassium],
          backgroundColor: '#1b5e20', // Dark Green
        },
        {
          label: 'Required Threshold',
          data: [nReq, pReq, kReq], // Thresholds
          backgroundColor: 'rgba(200, 200, 200, 0.5)', // Grey overlay
          type: 'bar',
          barPercentage: 0.5, // Thinner bar for threshold
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      scales: {
        y: { beginAtZero: true }
      },
      plugins: {
        legend: { position: 'bottom', labels: { boxWidth: 10 } }
      }
    }
  });
}

function downloadReport(soilId) {
  let element = document.getElementById(`report-${soilId}`);
  
  // If modal is open, prefer the modal element
  const modal = document.getElementById('resultModal');
  if (modal && modal.style.display !== 'none') {
      const modalEl = document.getElementById(`report-${soilId}-modal`);
      if (modalEl) element = modalEl;
  }

  if (!element) return;

  // 1. Expand JSON details for PDF
  const details = element.querySelector('details');
  const wasOpen = details && details.hasAttribute('open');
  if (details) details.setAttribute('open', 'true');

  // 2. Hide Download Button for PDF
  const btn = element.querySelector('.action-btn');
  if (btn) btn.style.display = 'none';

  // 3. Generate PDF
  const opt = {
    margin:       10,
    filename:     `AgriPulse_Report_${soilId}.pdf`,
    image:        { type: 'jpeg', quality: 0.98 },
    html2canvas:  { scale: 2 },
    jsPDF:        { unit: 'mm', format: 'a4', orientation: 'portrait' }
  };
  
  html2pdf().set(opt).from(element).save().then(() => {
      // 4. Restore State
      if (details && !wasOpen) details.removeAttribute('open');
      if (btn) btn.style.display = ''; // Restore button
  });
}

// Chat Widget Logic
let isChatOpen = false;
const chatWidget = document.getElementById('chat-widget');
const chatToggleBtn = document.getElementById('chat-toggle-btn');
const chatHistory = document.getElementById('chat-history');
const chatInput = document.getElementById('chat-input');
const sendBtn = document.querySelector('#chat-widget button[onclick="sendMessage()"]');

function toggleChat() {
  isChatOpen = !isChatOpen;
  if (isChatOpen) {
    chatWidget.style.display = 'flex';
    chatToggleBtn.style.display = 'none';
  } else {
    chatWidget.style.display = 'none';
    chatToggleBtn.style.display = 'flex';
    chatToggleBtn.style.justifyContent = 'center';
    chatToggleBtn.style.alignItems = 'center';
  }
}

// Bind enter key
chatInput.addEventListener('keypress', function (e) {
    if (e.key === 'Enter') {
      sendMessage();
    }
});

function sendMessage() {
  const msg = chatInput.value.trim();
  if (!msg) return;
  
  // User message
  addMessage(msg, 'user');
  chatInput.value = '';
  
  // Mock AI Response
  setTimeout(() => {
    let response = "That's a great question! I'm here to help with soil and crops.";
    const lower = msg.toLowerCase();
    
    if (lower.includes('nitrogen') || lower.includes('urea')) {
      response = "Nitrogen is essential for leaf growth and green color. Deficiency leads to yellowing leaves. Urea is the best source (46% N).";
    } else if (lower.includes('tomato')) {
      response = "Tomatoes need high Potassium for fruit quality. Ideal pH is 6.0-7.0. Watch out for blossom end rot!";
    } else if (lower.includes('fertilizer') || lower.includes('dap') || lower.includes('mop')) {
      response = "Common fertilizers include Urea (N), DAP (P), and MOP (K). Always test soil first to avoid over-fertilizing.";
    } else if (lower.includes('rice') || lower.includes('paddy')) {
      response = "Rice grows best in clayey soil with pH 5.0-6.5. Phosphorus is key for early root development.";
    } else if (lower.includes('wheat')) {
      response = "Wheat thrives in well-drained loamy soil. It needs balanced Nitrogen for grain filling.";
    } else if (lower.includes('ph') || lower.includes('acid')) {
      response = "Soil pH affects nutrient availability. Most crops prefer 6.0-7.0. Add lime to raise pH, or sulfur to lower it.";
    }
    
    addMessage(response, 'ai');
  }, 600);
}

function addMessage(text, sender) {
  const div = document.createElement('div');
  div.style.padding = '8px 12px';
  div.style.borderRadius = '12px';
  div.style.marginBottom = '8px';
  div.style.maxWidth = '85%';
  div.style.wordWrap = 'break-word';
  div.style.fontSize = '0.9rem';
  
  if (sender === 'user') {
    div.style.background = '#e3f2fd';
    div.style.alignSelf = 'flex-end';
    div.style.marginLeft = 'auto';
    div.style.color = '#0d47a1';
    div.textContent = text;
  } else {
    div.style.background = '#e8f5e9';
    div.style.alignSelf = 'flex-start';
    div.style.color = '#1b5e20';
    div.innerHTML = `<strong>🌱 AgriPulse:</strong> ${text}`;
  }
  
  chatHistory.appendChild(div);
  chatHistory.scrollTop = chatHistory.scrollHeight;
}

// Set initial state
isChatOpen = true; 
toggleChat(); // This closes it and shows the button

