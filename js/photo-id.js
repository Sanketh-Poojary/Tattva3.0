// PHOTO ID (LIVE CAMERA + UPLOAD + GEMINI VISION / MOBILENET FALLBACK)
// =========================================================================
function compressImageFile(fileOrCanvas) {
  return new Promise((resolve) => {
    const finalize = (imgEl) => {
      const maxDim = 1024;
      let w = imgEl.naturalWidth || imgEl.videoWidth || imgEl.width;
      let h = imgEl.naturalHeight || imgEl.videoHeight || imgEl.height;
      if (w > maxDim || h > maxDim) {
        const scale = maxDim / Math.max(w, h);
        w = Math.round(w * scale);
        h = Math.round(h * scale);
      }
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      canvas.getContext('2d').drawImage(imgEl, 0, 0, w, h);
      resolve(canvas.toDataURL('image/jpeg', 0.85));
    };

    if (fileOrCanvas instanceof HTMLVideoElement) {
      finalize(fileOrCanvas);
      return;
    }
    const reader = new FileReader();
    reader.onload = (ev) => {
      const img = new Image();
      img.onload = () => finalize(img);
      img.src = ev.target.result;
    };
    reader.readAsDataURL(fileOrCanvas);
  });
}

async function handlePhotoUpload(e) {
  const file = e.target.files?.[0];
  if (!file) return;
  stopLiveCamera();
  currentPhotoBase64 = await compressImageFile(file);
  showPhotoPreview(currentPhotoBase64);
}

function showPhotoPreview(dataUrl) {
  const img = document.getElementById('photo-preview-img');
  img.src = dataUrl;
  img.classList.remove('hidden');
  document.getElementById('photo-placeholder').classList.add('hidden');
  document.getElementById('camera-video').classList.add('hidden');
}

async function startLiveCamera() {
  stopLiveCamera();
  try {
    cameraStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: cameraFacing } });
    const video = document.getElementById('camera-video');
    video.srcObject = cameraStream;
    video.classList.remove('hidden');
    document.getElementById('photo-preview-img').classList.add('hidden');
    document.getElementById('photo-placeholder').classList.add('hidden');
    document.getElementById('snap-cam-btn').classList.remove('hidden');
    document.getElementById('flip-cam-btn').classList.remove('hidden');
    document.getElementById('stop-cam-btn').classList.remove('hidden');
  } catch {
    alert('Camera permission unavailable in this browser context. Please use Upload or Mobile Camera instead.');
  }
}

function flipCamera() {
  cameraFacing = cameraFacing === 'environment' ? 'user' : 'environment';
  startLiveCamera();
}

async function captureCameraFrame() {
  const video = document.getElementById('camera-video');
  if (!video || !cameraStream) return;
  currentPhotoBase64 = await compressImageFile(video);
  stopLiveCamera();
  showPhotoPreview(currentPhotoBase64);
}

function stopLiveCamera() {
  if (cameraStream) {
    cameraStream.getTracks().forEach(t => t.stop());
    cameraStream = null;
  }
  document.getElementById('camera-video')?.classList.add('hidden');
  document.getElementById('snap-cam-btn')?.classList.add('hidden');
  document.getElementById('flip-cam-btn')?.classList.add('hidden');
  document.getElementById('stop-cam-btn')?.classList.add('hidden');
}

function loadScriptOnce(src) {
  return new Promise((resolve, reject) => {
    if (document.querySelector(`script[src="${src}"]`)) return resolve();
    const s = document.createElement('script');
    s.src = src;
    s.onload = resolve;
    s.onerror = reject;
    document.head.appendChild(s);
  });
}

async function classifyWithMobileNet(imgEl) {
  if (!mobilenetModelPromise) {
    mobilenetModelPromise = (async () => {
      await loadScriptOnce('https://cdn.jsdelivr.net/npm/@tensorflow/tfjs@4.20.0/dist/tf.min.js');
      await loadScriptOnce('https://cdn.jsdelivr.net/npm/@tensorflow-models/mobilenet@2.1.1/dist/mobilenet.min.js');
      return window.mobilenet.load();
    })();
  }
  const model = await mobilenetModelPromise;
  const preds = await model.classify(imgEl);
  if (!preds?.length) return null;
  const top = preds[0];
  const cleanName = top.className.split(',')[0].trim();
  return {
    commonName: cleanName,
    scientificName: cleanName,
    confidence: Math.round(top.probability * 100) + '%',
    visualClues: 'Classified locally in your browser using TensorFlow.js MobileNet.',
    safetyNote: 'Always verify wild plants, fungi, or venomous animals with local experts before touching.',
    lookAlikes: preds.slice(1, 3).map(p => p.className.split(',')[0].trim()),
    engine: 'MobileNet On-Device Vision'
  };
}

async function identifyCurrentPhoto() {
  if (!currentPhotoBase64) {
    alert('Please capture or upload a photo first.');
    return;
  }
  const hint = document.getElementById('photo-hint-input').value.trim();
  const loader = document.getElementById('photo-loader');
  const loaderMsg = document.getElementById('photo-loader-msg');
  const out = document.getElementById('photo-result-container');
  out.innerHTML = '';
  loader.classList.remove('hidden');

  let vision = null;

  // Engine 1: Gemini 3.8 Flash Vision (if key saved)
  if (geminiApiKey) {
    loaderMsg.textContent = 'Analyzing specimen with Gemini 3.8 Flash Vision...';
    const prompt = `Identify the living organism in this image. Return ONLY valid JSON with keys: "commonName", "scientificName", "confidence" (e.g. "High (92%)"), "visualClues" (1-2 sentences), "safetyNote" (toxicity/venom note or "Harmless / standard caution"), "lookAlikes" (array of up to 2 similar species names). ${hint ? 'User habitat hint: ' + hint : ''}`;
    const gem = await callGeminiApi(prompt, 'Strict JSON biological photo identification.', currentPhotoBase64);
    if (gem.text) {
      try {
        const jsonStr = gem.text.replace(/```json|```/gi, '').trim();
        const parsed = JSON.parse(jsonStr);
        if (parsed?.scientificName || parsed?.commonName) {
          vision = { ...parsed, engine: 'Gemini 3.8 Flash Vision' };
        }
      } catch {}
    }
  }

  // Engine 2: Zero-key TensorFlow.js MobileNet fallback
  if (!vision) {
    loaderMsg.textContent = 'Running browser-side MobileNet Vision AI (no API key needed)...';
    try {
      const imgEl = document.getElementById('photo-preview-img');
      vision = await classifyWithMobileNet(imgEl);
    } catch {}
  }

  if (!vision) {
    loader.classList.add('hidden');
    out.innerHTML = `<div class="card-3d rounded-3xl p-6 text-center text-sm text-amber-200">Could not identify this image automatically. Try a clearer close-up photo or connect a Gemini API key in API Key Settings.</div>`;
    return;
  }

  loaderMsg.textContent = `Cross-referencing ${vision.scientificName || vision.commonName} with iNaturalist, NCBI & Bioacoustics...`;
  const enriched = await resolveSingleOrganism(vision.scientificName || vision.commonName);
  loader.classList.add('hidden');

  out.innerHTML = `
    <article class="card-3d rounded-3xl p-5 sm:p-7">
      <div class="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-emerald-500/15 mb-5">
        <div class="flex flex-wrap items-center gap-2">
          <span class="px-3 py-1 rounded-full text-xs font-bold bg-emerald-500/20 text-emerald-200 border border-emerald-400/35">${escHtml(vision.engine)}</span>
          <span class="px-3 py-1 rounded-full text-xs font-bold bg-amber-400/15 text-amber-200 border border-amber-400/30">Confidence: ${escHtml(vision.confidence || 'Estimated')}</span>
        </div>
        <button onclick="switchView('discover'); runQuery('${escJsAttr(enriched.scientificName)}')" class="text-xs font-bold text-emerald-300 hover:underline">Open Full Spotlight &rarr;</button>
      </div>

      <div class="grid md:grid-cols-12 gap-6">
        <div class="md:col-span-5 grid grid-cols-2 gap-3">
          <div>
            <div class="text-[11px] font-bold text-emerald-300/70 mb-1">Your Photo</div>
            <img src="${currentPhotoBase64}" class="w-full h-40 object-cover rounded-2xl border border-emerald-400/25" alt="Uploaded photo" />
          </div>
          <div>
            <div class="text-[11px] font-bold text-emerald-300/70 mb-1">Database Reference</div>
            ${enriched.photos[0]
              ? `<img src="${escHtml(enriched.photos[0])}" class="w-full h-40 object-cover rounded-2xl border border-emerald-400/25" alt="Reference specimen" />`
              : `<div class="w-full h-40 rounded-2xl bg-emerald-950/70 border border-emerald-500/20 flex items-center justify-center text-xs text-emerald-200/50">No photo</div>`}
          </div>
        </div>

        <div class="md:col-span-7">
          ${enriched.logicalKingdom ? `<div class="mb-2"><span class="px-3 py-1 rounded-full text-xs font-extrabold border ${enriched.logicalKingdom.badgeClass}">${escHtml(enriched.logicalKingdom.badgeLabel)}</span></div>` : ''}
          <h2 class="font-display text-2xl sm:text-3xl font-black text-white">${escHtml(enriched.commonName || vision.commonName)}</h2>
          <p class="text-sm italic text-emerald-300 mb-2">${escHtml(enriched.scientificName || vision.scientificName)}</p>
          ${enriched.logicalKingdom ? `<div class="logic-verdict-box rounded-xl px-3.5 py-2 mb-3 text-xs text-emerald-50"><strong>Answer:</strong> ${escHtml(enriched.logicalKingdom.reason)}</div>` : ''}
          <p class="text-sm text-emerald-100/85 leading-relaxed mb-3">${escHtml(enriched.description)}</p>

          <div class="grid sm:grid-cols-2 gap-3 mb-4 text-xs">
            <div class="p-3 rounded-xl bg-emerald-950/70 border border-emerald-500/15">
              <div class="font-bold text-emerald-300 mb-1">Visual Identification Clues</div>
              <p class="text-emerald-100/80">${escHtml(vision.visualClues || 'Matched by morphological features.')}</p>
            </div>
            <div class="p-3 rounded-xl bg-amber-950/30 border border-amber-400/25">
              <div class="font-bold text-amber-300 mb-1">Safety &amp; Caution Note</div>
              <p class="text-amber-100/85">${escHtml(vision.safetyNote || 'Use standard field caution.')}</p>
            </div>
          </div>

          <div id="photo-voice-box" class="mb-4"></div>

          <div class="flex flex-wrap gap-2">
            <a href="${enriched.ncbiUrls.taxonomy}" target="_blank" rel="noopener" class="px-3 py-1.5 rounded-full text-xs font-bold bg-sky-500/15 text-sky-200 border border-sky-400/30">NCBI Taxonomy &nearr;</a>
            <a href="${enriched.ncbiUrls.genome}" target="_blank" rel="noopener" class="px-3 py-1.5 rounded-full text-xs font-bold bg-emerald-500/15 text-emerald-200 border border-emerald-400/30">NCBI Genome &nearr;</a>
            <a href="${enriched.ncbiUrls.genbank}" target="_blank" rel="noopener" class="px-3 py-1.5 rounded-full text-xs font-bold bg-purple-500/15 text-purple-200 border border-purple-400/30">GenBank DNA &nearr;</a>
          </div>
        </div>
      </div>

      ${enriched.id ? `<div id="photo-map" class="w-full h-56 rounded-2xl overflow-hidden border border-emerald-400/20 mt-5"></div>` : ''}
    </article>`;

  mountVoicePlayer('photo-voice-box', enriched.id, enriched.scientificName, enriched.commonName);
  if (enriched.id) setTimeout(() => initLeafletMap('photo-map', enriched.id, 'photo'), 140);
}

// =========================================================================
