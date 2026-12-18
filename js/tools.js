// COMPARE MODAL & AI SETTINGS
// =========================================================================
function openCompareModal() { document.getElementById('compare-modal').classList.remove('hidden'); }
function closeCompareModal() { document.getElementById('compare-modal').classList.add('hidden'); }

async function loadCompareSlot(slotNum) {
  const q = document.getElementById(`cmp-input-${slotNum}`).value.trim();
  if (!q) return;
  const box = document.getElementById(`cmp-slot-${slotNum}`);
  box.innerHTML = `<span class="text-emerald-300 text-xs">Loading ${escHtml(q)}...</span>`;

  const d = await resolveSingleOrganism(q);
  compareSlots[slotNum] = d;
  if (!d.found) {
    box.innerHTML = `<span class="text-amber-300 text-xs">No match found for "${escHtml(q)}".</span>`;
    return;
  }

  box.className = 'p-4 rounded-2xl bg-emerald-950/70 border border-emerald-500/20';
  box.innerHTML = `
    <div class="flex items-center gap-3 mb-3">
      ${d.photos[0] ? `<img src="${escHtml(d.photos[0])}" class="w-14 h-14 rounded-xl object-cover border border-emerald-400/25" />` : ''}
      <div>
        <h4 class="font-display font-bold text-white text-lg">${escHtml(d.commonName)}</h4>
        <p class="text-xs italic text-emerald-300">${escHtml(d.scientificName)}</p>
      </div>
    </div>
    <p class="text-xs text-emerald-100/80 leading-relaxed mb-3">${escHtml(d.description.slice(0, 220))}${d.description.length > 220 ? '...' : ''}</p>
    <div class="flex flex-wrap gap-2 text-[11px]">
      <span class="px-2.5 py-1 rounded-full bg-emerald-500/15 text-emerald-200">${d.observations.toLocaleString()} sightings</span>
      <a href="${d.ncbiUrls.taxonomy}" target="_blank" rel="noopener" class="px-2.5 py-1 rounded-full bg-sky-500/15 text-sky-200 font-bold">NCBI &nearr;</a>
    </div>`;

  if (compareSlots[1]?.found && compareSlots[2]?.found) {
    const a = compareSlots[1], b = compareSlots[2];
    const diffBox = document.getElementById('cmp-diff-box');
    diffBox.classList.remove('hidden');
    diffBox.innerHTML = `
      <div class="font-display font-bold text-emerald-300 mb-1">Key Comparison Summary</div>
      <p class="text-xs leading-relaxed">
        <strong>${escHtml(a.commonName)}</strong> (NCBI TaxID: ${escHtml(a.ncbi?.taxId || 'N/A')}, ${a.observations.toLocaleString()} sightings) vs.
        <strong>${escHtml(b.commonName)}</strong> (NCBI TaxID: ${escHtml(b.ncbi?.taxId || 'N/A')}, ${b.observations.toLocaleString()} sightings).
        ${a.status || b.status ? `Conservation: ${escHtml(a.commonName)} (${escHtml(a.status || 'Not listed')}) · ${escHtml(b.commonName)} (${escHtml(b.status || 'Not listed')}).` : ''}
      </p>`;
  }
}

function saveGeminiKey() {
  const inp = document.getElementById('gemini-key-input');
  if (!inp) return;
  geminiApiKey = inp.value.trim();
  localStorage.setItem('tattva_gemini_key', geminiApiKey);
  updateAiBadges();
}
function clearGeminiKey() {
  geminiApiKey = '';
  localStorage.removeItem('tattva_gemini_key');
  const inp = document.getElementById('gemini-key-input');
  if (inp) inp.value = '';
  const modalInp = document.getElementById('ai-modal-key-input');
  if (modalInp) modalInp.value = '';
  updateAiBadges();
  updateAiModeBadge();
  closeAiSettings();
}
function updateAiBadges() {
  const b2 = document.getElementById('vision-engine-pill');
  const inp = document.getElementById('gemini-key-input');
  if (inp && geminiApiKey) inp.value = geminiApiKey;
  if (b2) b2.textContent = geminiApiKey ? 'Gemini 3.8 Flash Vision' : 'On-Device MobileNet AI';
}

// =========================================================================
// SPEECH, PROCEDURAL FOREST AUDIO, TRIVIA & 3D TILT
// =========================================================================
function speakText(text) {
  if (!('speechSynthesis' in window)) return;
  window.speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.rate = 0.98;
  window.speechSynthesis.speak(u);
}

function toggleForestAudio() {
  const btn = document.getElementById('audio-btn');
  if (audioRunning) {
    audioNodes.forEach(n => { try { n.stop?.(); n.disconnect?.(); } catch {} });
    audioNodes = [];
    audioRunning = false;
    btn.classList.remove('border-emerald-300', 'bg-emerald-500/30');
    return;
  }
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    const bufferSize = 2 * audioCtx.sampleRate;
    const noiseBuffer = audioCtx.createBuffer(1, bufferSize, audioCtx.sampleRate);
    const output = noiseBuffer.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.997 * b0 + white * 0.029;
      b1 = 0.985 * b1 + white * 0.032;
      b2 = 0.950 * b2 + white * 0.048;
      output[i] = (b0 + b1 + b2) * 0.12;
    }
    const src = audioCtx.createBufferSource();
    src.buffer = noiseBuffer;
    src.loop = true;

    const filter = audioCtx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 420;

    const gain = audioCtx.createGain();
    gain.gain.value = 0.24;

    src.connect(filter).connect(gain).connect(audioCtx.destination);
    src.start();
    audioNodes = [src, filter, gain];
    audioRunning = true;
    btn.classList.add('border-emerald-300', 'bg-emerald-500/30');
  } catch {}
}

function renderSmartSenseSupport() {
  const countEl = document.getElementById('support-sticker-count');
  const labelEl = document.getElementById('support-sticker-label');
  const btn = document.getElementById('support-sticker-btn');
  if (!countEl || !labelEl || !btn) return;
  const supported = localStorage.getItem('tattva_smart_sense_supported') === '1';
  const count = Number(localStorage.getItem('tattva_smart_sense_count') || (supported ? '1' : '0'));
  countEl.textContent = count;
  labelEl.textContent = supported ? 'Supported!' : 'Support This Idea';
  if (supported) {
    btn.classList.add('bg-emerald-500/25', 'border-emerald-400/50', 'text-emerald-200');
  }
}

function supportSmartSense() {
  const already = localStorage.getItem('tattva_smart_sense_supported') === '1';
  if (already) return;
  const nextCount = Number(localStorage.getItem('tattva_smart_sense_count') || '0') + 1;
  localStorage.setItem('tattva_smart_sense_supported', '1');
  localStorage.setItem('tattva_smart_sense_count', String(nextCount));
  renderSmartSenseSupport();
}

function nextTrivia() {
  triviaIdx = (triviaIdx + 1) % TRIVIA_LIST.length;
  document.getElementById('trivia-text').textContent = TRIVIA_LIST[triviaIdx];
}

if (window.matchMedia && window.matchMedia('(hover: hover)').matches) {
  let tiltRaf = null;
  document.addEventListener('mousemove', (e) => {
    if (tiltRaf) return;
    const cx = e.clientX, cy = e.clientY;
    tiltRaf = requestAnimationFrame(() => {
      tiltRaf = null;
      document.querySelectorAll('.tilt-card').forEach(card => {
        const rect = card.getBoundingClientRect();
        if (cx >= rect.left && cx <= rect.right && cy >= rect.top && cy <= rect.bottom) {
          const x = (cx - rect.left) / rect.width - 0.5;
          const y = (cy - rect.top) / rect.height - 0.5;
          card.style.transform = `perspective(1000px) rotateY(${(x * 8).toFixed(2)}deg) rotateX(${(-y * 8).toFixed(2)}deg) translateY(-4px)`;
        } else if (card.style.transform) {
          card.style.transform = '';
        }
      });
    });
  });
}

// Drag & Drop support on Photo Dropzone
const dz = document.getElementById('photo-dropzone');
if (dz) {
dz.addEventListener('dragover', (e) => { e.preventDefault(); dz.classList.add('border-emerald-300'); });
dz.addEventListener('dragleave', () => dz.classList.remove('border-emerald-300'));
dz.addEventListener('drop', async (e) => {
  e.preventDefault();
  dz.classList.remove('border-emerald-300');
  const f = e.dataTransfer?.files?.[0];
  if (f && f.type.startsWith('image/')) {
    stopLiveCamera();
    currentPhotoBase64 = await compressImageFile(f);
    showPhotoPreview(currentPhotoBase64);
  }
});
}

// =========================================================================
