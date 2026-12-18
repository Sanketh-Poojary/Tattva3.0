// Tattva — UI Rendering, Voice Player, Photo ID Scanner, Microbe Hub & Interactive Tools
// =========================================================================
// VIEW & MODE NAVIGATION
// =========================================================================
function goHome() {
  stopBioAudio();
  stopLiveCamera();
  switchView('discover');
  setMode('search');
  document.getElementById('spotlight-container').innerHTML = '';
  document.getElementById('alternatives-container').innerHTML = '';
  document.getElementById('initial-showcase')?.classList.remove('hidden');
  const si = document.getElementById('search-input');
  if (si) si.value = '';
  document.getElementById('clear-btn')?.classList.add('hidden');
  document.getElementById('autocomplete-box')?.classList.add('hidden');
}

function switchView(view) {
  stopBioAudio();
  if (view !== 'photo') stopLiveCamera();
  currentView = view;
  ['discover', 'photo', 'news', 'microbes', 'about'].forEach(v => {
    document.getElementById(`view-${v}`).classList.toggle('hidden', v !== view);
  });
  updateNavHighlight();

  if (view === 'news' && !newsLoaded) {
    newsLoaded = true;
    loadScienceNews('all');
  }
  if (view === 'microbes') {
    renderMicrobeAtlas('all');
  }
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function updateNavHighlight() {
  const map = {
    discover: document.getElementById('nav-discover'),
    ai: document.getElementById('nav-ai'),
    photo: document.getElementById('nav-photo'),
    news: document.getElementById('nav-news'),
    microbes: document.getElementById('nav-microbes'),
    about: document.getElementById('nav-about')
  };
  Object.values(map).forEach(btn => {
    if (!btn) return;
    btn.className = 'px-3.5 py-1.5 rounded-full text-xs xl:text-sm font-semibold text-emerald-100/75 hover:text-white transition';
  });
  if (currentView === 'discover' && currentMode === 'ai' && map.ai) {
    map.ai.className = 'px-3.5 py-1.5 rounded-full text-xs xl:text-sm font-semibold bg-gradient-to-r from-blue-500/35 to-emerald-500/35 text-white border border-purple-400/35 transition';
  } else if (map[currentView]) {
    map[currentView].className = 'px-3.5 py-1.5 rounded-full text-xs xl:text-sm font-semibold bg-emerald-500/20 text-emerald-200 transition';
  }
}

function setMode(mode) {
  currentMode = mode;
  const aiPill = document.getElementById('ai-mode-pill');
  const aiSection = document.getElementById('ai-mode-section');
  const searchResults = document.getElementById('search-results-section');
  const input = document.getElementById('search-input');
  if (!aiSection || !searchResults || !input) return;

  if (mode === 'ai') {
    aiPill?.classList.add('active');
    aiSection.classList.remove('hidden');
    searchResults.classList.add('hidden');
    input.placeholder = 'Ask AI Mode anything + latest updates (e.g. "Latest on E. coli" or "Tiger vs Lion")...';
  } else {
    aiPill?.classList.remove('active');
    aiSection.classList.add('hidden');
    searchResults.classList.remove('hidden');
    input.placeholder = 'Search any species (e.g. Tiger, Nightingale, Ginkgo biloba, E. coli)...';
  }
  updateNavHighlight();
  updateAiModeBadge();
}

function toggleMode() {
  setMode(currentMode === 'search' ? 'ai' : 'search');
}

// =========================================================================
// VOICE OF THE ORGANISM — BIOACOUSTICS PLAYER
// =========================================================================
function stopBioAudio() {
  if (activeBioAudio) {
    try { activeBioAudio.pause(); } catch {}
    activeBioAudio = null;
  }
}

async function mountVoicePlayer(containerId, taxonId, sciName, commonName) {
  const container = document.getElementById(containerId);
  if (!container) return;

  container.innerHTML = `
    <div class="p-4 rounded-2xl bg-[#071712] border border-emerald-400/20 flex items-center gap-3 text-xs text-emerald-200/75">
      <div class="w-4 h-4 rounded-full border-2 border-emerald-500/30 border-t-emerald-400 animate-spin shrink-0"></div>
      Searching live bioacoustic recordings for <em>${escHtml(sciName)}</em>...
    </div>`;

  const tracks = await fetchOrganismSounds(taxonId, sciName, commonName);
  if (!document.getElementById(containerId)) return;

  if (!tracks.length) {
    container.innerHTML = `
      <div class="p-4 rounded-2xl bg-[#071712] border border-emerald-500/15 flex flex-wrap items-center justify-between gap-2 text-xs text-emerald-200/65">
        <span><strong>Voice of the Organism:</strong> No wild vocalization recordings available for this organism (likely silent or non-vocal).</span>
        <button onclick="speakText('${escJsAttr(commonName + '. ' + sciName)}')" class="px-3 py-1 rounded-full bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-200 font-semibold">Pronounce Name</button>
      </div>`;
    return;
  }

  const uid = 'bio_' + Math.random().toString(36).slice(2, 8);
  window[uid + '_tracks'] = tracks;
  window[uid + '_idx'] = 0;

  container.innerHTML = `
    <div id="${uid}_wrap" class="p-4 rounded-2xl bg-gradient-to-r from-[#071a14] via-[#09211b] to-[#081a21] border border-emerald-400/30">
      <div class="flex flex-wrap items-center justify-between gap-2 mb-3">
        <div class="flex items-center gap-2.5">
          <div id="${uid}_eq" class="flex items-end gap-1 h-5 px-1">
            <span class="eq-bar h-3"></span>
            <span class="eq-bar h-5"></span>
            <span class="eq-bar h-4"></span>
            <span class="eq-bar h-5"></span>
            <span class="eq-bar h-3"></span>
            <span class="eq-bar h-4"></span>
          </div>
          <span class="text-xs font-bold uppercase tracking-wider text-emerald-300">Voice of the Organism</span>
        </div>
        <div class="flex flex-wrap gap-1.5" id="${uid}_pills">
          ${tracks.map((_, i) => `
            <button onclick="selectBioTrack('${uid}', ${i})" class="bio-pill-${uid} px-2.5 py-0.5 rounded-full text-[11px] font-bold transition ${i === 0 ? 'bg-emerald-400 text-emerald-950' : 'bg-emerald-950 text-emerald-200 border border-emerald-500/25'}">Call ${i + 1}</button>
          `).join('')}
        </div>
      </div>

      <div class="flex items-center gap-3">
        <button id="${uid}_play" onclick="toggleBioPlay('${uid}')" class="w-10 h-10 rounded-full btn-3d flex items-center justify-center shrink-0" title="Play / Pause Organism Voice">
          <svg class="w-4 h-4 ml-0.5" fill="currentColor" viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg>
        </button>
        <div class="flex-1 min-w-0">
          <input id="${uid}_seek" type="range" min="0" max="100" value="0" class="bio-slider w-full" oninput="seekBioAudio('${uid}', this.value)" />
          <div class="flex items-center justify-between text-[11px] text-emerald-200/70 mt-1">
            <span id="${uid}_time">0:00 / 0:00</span>
            <span id="${uid}_meta" class="truncate ml-3">${escHtml(tracks[0].source)} · ${escHtml(tracks[0].recordist)}</span>
          </div>
        </div>
        <div class="hidden sm:flex items-center gap-1.5 w-24 shrink-0">
          <svg class="w-3.5 h-3.5 text-emerald-300" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M11 5 6 9H2v6h4l5 4V5Z"/></svg>
          <input type="range" min="0" max="1" step="0.05" value="0.9" class="bio-slider w-full" oninput="if(activeBioAudio) activeBioAudio.volume=this.value" />
        </div>
      </div>
      <audio id="${uid}_audio" preload="none" src="${escHtml(tracks[0].url)}"></audio>
    </div>
  `;

  wireBioAudioEvents(uid);
}

function wireBioAudioEvents(uid) {
  const audio = document.getElementById(uid + '_audio');
  const eq = document.getElementById(uid + '_eq');
  const playBtn = document.getElementById(uid + '_play');
  const seek = document.getElementById(uid + '_seek');
  const timeEl = document.getElementById(uid + '_time');
  if (!audio) return;

  audio.addEventListener('play', () => {
    if (activeBioAudio && activeBioAudio !== audio) activeBioAudio.pause();
    activeBioAudio = audio;
    eq?.classList.add('eq-playing');
    if (playBtn) playBtn.innerHTML = '<svg class="w-4 h-4" fill="currentColor" viewBox="0 0 24 24"><path d="M6 5h4v14H6zm8 0h4v14h-4z"/></svg>';
  });

  const onStop = () => {
    eq?.classList.remove('eq-playing');
    if (playBtn) playBtn.innerHTML = '<svg class="w-4 h-4 ml-0.5" fill="currentColor" viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg>';
  };
  audio.addEventListener('pause', onStop);
  audio.addEventListener('ended', onStop);

  audio.addEventListener('timeupdate', () => {
    if (!audio.duration) return;
    seek.value = (audio.currentTime / audio.duration) * 100;
    timeEl.textContent = `${formatTimeSec(audio.currentTime)} / ${formatTimeSec(audio.duration)}`;
  });

  audio.addEventListener('loadedmetadata', () => {
    timeEl.textContent = `0:00 / ${formatTimeSec(audio.duration)}`;
  });
}

function toggleBioPlay(uid) {
  const audio = document.getElementById(uid + '_audio');
  if (!audio) return;
  if (audio.paused) {
    audio.play().catch(() => {});
  } else {
    audio.pause();
  }
}

function seekBioAudio(uid, pct) {
  const audio = document.getElementById(uid + '_audio');
  if (audio && audio.duration) {
    audio.currentTime = (pct / 100) * audio.duration;
  }
}

function selectBioTrack(uid, idx) {
  const tracks = window[uid + '_tracks'] || [];
  const t = tracks[idx];
  const audio = document.getElementById(uid + '_audio');
  const meta = document.getElementById(uid + '_meta');
  if (!t || !audio) return;

  audio.pause();
  audio.src = t.url;
  audio.load();
  audio.play().catch(() => {});
  if (meta) meta.textContent = `${t.source} · ${t.recordist}`;

  document.querySelectorAll(`.bio-pill-${uid}`).forEach((b, i) => {
    b.className = `bio-pill-${uid} px-2.5 py-0.5 rounded-full text-[11px] font-bold transition ${i === idx ? 'bg-emerald-400 text-emerald-950' : 'bg-emerald-950 text-emerald-200 border border-emerald-500/25'}`;
  });
}

// =========================================================================
// DIRECT RANK-FREE SINGLE ANSWER SEARCH
// =========================================================================
function openSearchSidebarCamera() {
  switchView('photo');
  setTimeout(() => {
    if (typeof startLiveCamera === 'function') startLiveCamera();
  }, 150);
}

function openSearchSidebarUpload() {
  switchView('photo');
  setTimeout(() => {
    const fileInp = document.getElementById('photo-file-input');
    if (fileInp) fileInp.click();
  }, 150);
}

async function runQuery(q) {
  const query = (q || '').trim();
  if (!query) return;
  if (currentView !== 'discover') switchView('discover');
  document.getElementById('search-input').value = query;
  document.getElementById('clear-btn').classList.remove('hidden');
  document.getElementById('autocomplete-box').classList.add('hidden');

  if (currentMode === 'ai') {
    await askAi(query);
    return;
  }

  stopBioAudio();
  document.getElementById('initial-showcase').classList.add('hidden');
  document.getElementById('spotlight-container').innerHTML = '';
  document.getElementById('alternatives-container').innerHTML = '';
  document.getElementById('loader').classList.remove('hidden');

  const result = await resolveSingleOrganism(query);
  document.getElementById('loader').classList.add('hidden');

  if (!result.found) {
    document.getElementById('spotlight-container').innerHTML = `
      <div class="card-3d rounded-3xl p-8 text-center">
        <h3 class="font-display text-2xl font-bold text-white mb-2">Organism Not Located</h3>
        <p class="text-sm text-emerald-200/75 mb-5">No direct match found for "<strong>${escHtml(query)}</strong>" in iNaturalist or NCBI.</p>
        <div class="flex flex-wrap justify-center gap-3">
          <button onclick="switchView('photo')" class="px-4 py-2 rounded-full text-xs font-bold bg-emerald-950 hover:bg-emerald-900 border border-emerald-400/30 text-emerald-200">Identify via Photo ID</button>
          <button onclick="surpriseMe()" class="btn-3d px-4 py-2 rounded-full text-xs">Surprise Organism</button>
        </div>
      </div>`;
    return;
  }

  currentSpotlightData = result;
  renderSpotlight(result);
  renderAlternatives(result.alternatives);
}

function renderSpotlight(d) {
  const isSaved = notebook.some(item => item.scientificName === d.scientificName);
  const mainImg = d.photos[0] || '';
  const thumbsHtml = d.photos.length > 1 ? `
    <div class="flex gap-2 mt-3 overflow-x-auto pb-1">
      ${d.photos.map((p, idx) => `
        <img src="${escHtml(p)}" onclick="document.getElementById('spot-hero-img').src='${escHtml(p)}'" alt="Thumbnail ${idx + 1}" class="w-16 h-12 object-cover rounded-xl cursor-pointer border border-emerald-400/25 hover:border-emerald-300 transition shrink-0" />
      `).join('')}
    </div>` : '';

  const statusBadge = d.status
    ? `<span class="px-3 py-1 rounded-full text-xs font-bold bg-amber-400/15 text-amber-300 border border-amber-400/30 capitalize">${escHtml(d.status)}</span>`
    : '';

  const taxIdPill = d.ncbi?.taxId
    ? `<span class="px-3 py-1 rounded-full text-xs font-mono font-bold bg-sky-500/15 text-sky-300 border border-sky-400/30">NCBI TaxID: ${escHtml(d.ncbi.taxId)}</span>`
    : `<span class="px-3 py-1 rounded-full text-xs font-semibold bg-sky-500/15 text-sky-300 border border-sky-400/30">NCBI Direct Link</span>`;

  const correctionBanner = d.correctedFrom
    ? `<div class="mb-4 px-4 py-2.5 rounded-2xl bg-emerald-500/10 border border-emerald-400/30 text-xs text-emerald-200 flex items-center gap-2">
         <span class="w-2 h-2 rounded-full bg-emerald-400 shrink-0"></span>
         <span>Auto-corrected spelling from <strong>"${escHtml(d.correctedFrom)}"</strong> to verified organism <strong>"${escHtml(d.commonName)}"</strong> (<em>${escHtml(d.scientificName)}</em>).</span>
       </div>`
    : '';

  document.getElementById('spotlight-container').innerHTML = `
    <div class="mb-3 flex items-center justify-between gap-2">
      <button type="button" onclick="goHome()" class="px-3.5 py-1.5 rounded-full text-xs font-bold well-3d text-emerald-200 hover:border-emerald-400/40 transition">&larr; Back to Front Page</button>
      <span class="text-[11px] text-emerald-300/70">Direct Rank-Free Match</span>
    </div>
    ${correctionBanner}
    <article class="card-3d rounded-3xl p-5 sm:p-8">
      <div class="grid lg:grid-cols-12 gap-6 items-start">
        <!-- Left Visuals -->
        <div class="lg:col-span-5">
          ${mainImg
            ? `<div class="rounded-2xl overflow-hidden border border-emerald-400/20 bg-emerald-950/60 aspect-[4/3]">
                 <img id="spot-hero-img" src="${escHtml(mainImg)}" alt="${escHtml(d.commonName)}" class="w-full h-full object-cover" />
               </div>`
            : `<div class="rounded-2xl border border-sky-400/25 bg-gradient-to-br from-emerald-950 via-teal-950 to-sky-950 aspect-[4/3] flex flex-col items-center justify-center p-6 text-center">
                 <svg class="w-14 h-14 text-sky-400/70 mb-2" fill="none" stroke="currentColor" stroke-width="1.6" viewBox="0 0 24 24">
                   <circle cx="12" cy="12" r="7"/><path stroke-linecap="round" d="M12 2v3m0 14v3M2 12h3m14 0h3M6.3 6.3l2.1 2.1m7.2 7.2 2.1 2.1m0-11.4-2.1 2.1m-7.2 7.2-2.1 2.1"/>
                 </svg>
                 <span class="text-xs font-semibold text-sky-200/80">Microbial / Genomics Specimen</span>
               </div>`
          }
          ${thumbsHtml}
        </div>

        <!-- Right Knowledge Panel (Strictly Zero Rank Badges) -->
        <div class="lg:col-span-7 flex flex-col justify-between">
          <div>
            <div class="flex flex-wrap items-center gap-2 mb-2.5">
              ${d.logicalKingdom ? `<span class="px-3 py-1 rounded-full text-xs font-extrabold border ${d.logicalKingdom.badgeClass}">${escHtml(d.logicalKingdom.badgeLabel)}</span>` : ''}
              ${taxIdPill}
              ${statusBadge}
              ${d.observations ? `<span class="px-3 py-1 rounded-full text-xs font-semibold bg-emerald-500/15 text-emerald-300 border border-emerald-400/25">${d.observations.toLocaleString()} Global Sightings</span>` : ''}
            </div>

            <h2 class="font-display text-3xl sm:text-4xl font-black text-white leading-tight">${escHtml(d.commonName)}</h2>
            <p class="text-base italic text-emerald-300/85 mb-3">${escHtml(d.scientificName)}</p>

            ${d.logicalKingdom ? `
              <div class="logic-verdict-box rounded-2xl px-4 py-2.5 mb-4 text-xs sm:text-sm text-emerald-50">
                <strong>Answer:</strong> ${escHtml(d.logicalKingdom.reason)}
              </div>
            ` : ''}

            <p class="text-sm sm:text-base text-emerald-100/85 leading-relaxed mb-5">${escHtml(d.description)}</p>

            <!-- Action Buttons -->
            <div class="flex flex-wrap gap-2 mb-5">
              <button onclick="speakText('${escJsAttr(d.commonName + '. ' + d.scientificName + '. ' + d.description)}')" class="px-4 py-2 rounded-full text-xs font-bold bg-emerald-950 hover:bg-emerald-900 border border-emerald-400/25 text-emerald-200 transition">Listen Aloud</button>
              <button onclick="saveCurrentToNotebook()" class="px-4 py-2 rounded-full text-xs font-bold ${isSaved ? 'bg-amber-400/20 text-amber-200 border-amber-400/40' : 'bg-emerald-950 hover:bg-emerald-900 text-emerald-200 border-emerald-400/25'} border transition">
                ${isSaved ? 'Saved in Notebook' : 'Save to Notebook'}
              </button>
              ${d.gbif ? `<a href="${escHtml(d.gbif.url)}" target="_blank" rel="noopener" class="px-4 py-2 rounded-full text-xs font-bold bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/35 text-emerald-200 transition">GBIF Species &nearr;</a>` : ''}
            </div>
          </div>

          <!-- Voice of the Organism Live Bioacoustics Mount -->
          <div id="spotlight-voice-box" class="mb-5"></div>

          <!-- NCBI Genomics & Bioinformatics Hub -->
          <div class="p-4 rounded-2xl bg-[#071611] border border-sky-400/25">
            <div class="flex items-center justify-between gap-2 mb-3">
              <span class="text-xs font-bold uppercase tracking-wider text-sky-300">NCBI Database &amp; Molecular Hub</span>
              ${d.ncbi?.division ? `<span class="text-[11px] text-emerald-200/60">${escHtml(d.ncbi.division)}</span>` : ''}
            </div>
            <div class="grid grid-cols-2 sm:grid-cols-4 gap-2">
              <a href="${d.ncbiUrls.taxonomy}" target="_blank" rel="noopener" class="px-3 py-2 rounded-xl bg-sky-500/15 hover:bg-sky-500/25 border border-sky-400/30 text-center text-xs font-bold text-sky-200 transition">NCBI Taxonomy &nearr;</a>
              <a href="${d.ncbiUrls.genome}" target="_blank" rel="noopener" class="px-3 py-2 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/30 text-center text-xs font-bold text-emerald-200 transition">NCBI Genome &nearr;</a>
              <a href="${d.ncbiUrls.genbank}" target="_blank" rel="noopener" class="px-3 py-2 rounded-xl bg-purple-500/15 hover:bg-purple-500/25 border border-purple-400/30 text-center text-xs font-bold text-purple-200 transition">GenBank DNA &nearr;</a>
              <a href="${d.ncbiUrls.pubmed}" target="_blank" rel="noopener" class="px-3 py-2 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-400/30 text-center text-xs font-bold text-amber-200 transition">PubMed Papers &nearr;</a>
            </div>
          </div>
        </div>
      </div>

      <!-- Auto Microorganism Genomics Enrichment (if microbial) -->
      <div id="spotlight-microbe-enrichment" class="mt-5"></div>

      <!-- Embedded Live Occurrence Map -->
      ${d.id ? `
        <div class="mt-6 pt-6 border-t border-emerald-500/15">
          <div class="flex items-center justify-between mb-3">
            <h3 class="font-display text-lg font-bold text-emerald-100">Live Global Occurrence Map</h3>
            <span class="text-xs text-emerald-300/70">Real-time iNaturalist GPS sightings</span>
          </div>
          <div id="spotlight-map" class="w-full h-64 sm:h-72 rounded-2xl overflow-hidden border border-emerald-400/20"></div>
        </div>
      ` : ''}
    </article>
  `;

  // Mount async bioacoustics player
  if (!d.isMicrobe) {
    mountVoicePlayer('spotlight-voice-box', d.id, d.scientificName, d.commonName);
  } else {
    document.getElementById('spotlight-voice-box').innerHTML = '';
    mountInlineMicrobeMetrics('spotlight-microbe-enrichment', d.scientificName, d.ncbi?.taxId, d.ncbiUrls);
  }

  if (d.id) {
    setTimeout(() => initLeafletMap('spotlight-map', d.id, 'main'), 120);
  }
}

async function mountInlineMicrobeMetrics(containerId, sciName, taxId, urls) {
  const box = document.getElementById(containerId);
  if (!box) return;
  box.innerHTML = `<div class="p-4 rounded-2xl bg-sky-950/35 border border-sky-400/25 text-xs text-sky-200/80">Loading live NCBI Datasets v2 genome &amp; UniProt proteome metrics for <em>${escHtml(sciName)}</em>...</div>`;

  const [genome, proteome] = await Promise.all([
    fetchNcbiGenomeMetrics(taxId),
    fetchUniProtProteome(taxId)
  ]);
  if (!document.getElementById(containerId)) return;

  box.innerHTML = `
    <div class="p-5 rounded-2xl bg-gradient-to-r from-[#071a1f] to-[#081f1b] border border-sky-400/30">
      <div class="flex flex-wrap items-center justify-between gap-2 mb-3">
        <span class="text-xs font-bold uppercase tracking-wider text-sky-300">Microorganism Genome &amp; Proteome Snapshot</span>
        <button onclick="switchView('microbes'); inspectMicrobe('${escJsAttr(sciName)}')" class="text-xs font-bold text-emerald-300 hover:underline">Open Full Microbe Hub &rarr;</button>
      </div>
      <div class="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-4">
        <div class="p-3 rounded-xl bg-emerald-950/70 border border-sky-400/20">
          <div class="text-[10px] uppercase text-sky-300/75 font-bold">Genome Size</div>
          <div class="text-sm font-mono font-bold text-white mt-0.5">${escHtml(genome?.sizeMb || 'See NCBI')}</div>
        </div>
        <div class="p-3 rounded-xl bg-emerald-950/70 border border-sky-400/20">
          <div class="text-[10px] uppercase text-sky-300/75 font-bold">GC Content</div>
          <div class="text-sm font-mono font-bold text-white mt-0.5">${escHtml(genome?.gcPercent || 'See NCBI')}</div>
        </div>
        <div class="p-3 rounded-xl bg-emerald-950/70 border border-sky-400/20">
          <div class="text-[10px] uppercase text-sky-300/75 font-bold">Assembly Level</div>
          <div class="text-sm font-bold text-emerald-200 mt-0.5">${escHtml(genome?.level || 'Reference')}</div>
        </div>
        <div class="p-3 rounded-xl bg-emerald-950/70 border border-sky-400/20">
          <div class="text-[10px] uppercase text-sky-300/75 font-bold">UniProt Proteins</div>
          <div class="text-sm font-mono font-bold text-amber-200 mt-0.5">${proteome?.proteinCount ? proteome.proteinCount.toLocaleString() : 'Indexed'}</div>
        </div>
      </div>
      <div class="flex flex-wrap gap-2">
        <a href="${urls.uniprot}" target="_blank" rel="noopener" class="px-3 py-1.5 rounded-full text-xs font-bold bg-indigo-500/20 hover:bg-indigo-500/30 border border-indigo-400/30 text-indigo-200">UniProt Proteome &nearr;</a>
        <a href="${urls.bacdive}" target="_blank" rel="noopener" class="px-3 py-1.5 rounded-full text-xs font-bold bg-teal-500/20 hover:bg-teal-500/30 border border-teal-400/30 text-teal-200">BacDive (DSMZ) &nearr;</a>
        <a href="${urls.lpsn}" target="_blank" rel="noopener" class="px-3 py-1.5 rounded-full text-xs font-bold bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/30 text-emerald-200">LPSN Nomenclature &nearr;</a>
      </div>
    </div>`;
}

function initLeafletMap(elementId, taxonId, slot) {
  const el = document.getElementById(elementId);
  if (!el || typeof L === 'undefined') return;
  if (slot === 'main' && activeMap) { activeMap.remove(); activeMap = null; }
  if (slot === 'photo' && photoMap) { photoMap.remove(); photoMap = null; }

  const map = L.map(el, { scrollWheelZoom: false }).setView([20, 10], 2);
  L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', {
    attribution: '&copy; OpenStreetMap &copy; CARTO', maxZoom: 18
  }).addTo(map);
  L.tileLayer(`https://api.inaturalist.org/v1/points/{z}/{x}/{y}.png?taxon_id=${taxonId}`, {
    attribution: 'Sightings &copy; iNaturalist', maxZoom: 18
  }).addTo(map);

  if (slot === 'main') activeMap = map;
  if (slot === 'photo') photoMap = map;
  setTimeout(() => map.invalidateSize(), 200);
}

function renderAlternatives(alts) {
  const box = document.getElementById('alternatives-container');
  if (!alts || !alts.length) { box.innerHTML = ''; return; }
  box.innerHTML = `
    <div class="text-center">
      <button onclick="document.getElementById('alts-grid').classList.toggle('hidden')" class="px-4 py-2 rounded-full text-xs font-semibold bg-emerald-950/80 hover:bg-emerald-900 border border-emerald-500/20 text-emerald-200/80 transition">
        Not what you meant? Show other close name matches (${alts.length})
      </button>
    </div>
    <div id="alts-grid" class="hidden grid sm:grid-cols-2 gap-4 mt-4">
      ${alts.map(t => {
        const img = t.default_photo?.square_url || '';
        const cname = t.preferred_common_name || t.name;
        const ncbiLink = `https://www.ncbi.nlm.nih.gov/Taxonomy/Browser/wwwtax.cgi?name=${encodeURIComponent(t.name)}`;
        return `
          <div class="card-3d rounded-2xl p-3.5 flex items-center gap-3.5">
            <div onclick="runQuery('${escJsAttr(t.name)}')" class="w-14 h-14 rounded-xl overflow-hidden bg-emerald-950 shrink-0 cursor-pointer border border-emerald-500/20">
              ${img ? `<img src="${escHtml(img)}" alt="${escHtml(cname)}" class="w-full h-full object-cover" />` : ''}
            </div>
            <div onclick="runQuery('${escJsAttr(t.name)}')" class="flex-1 min-w-0 cursor-pointer">
              <h4 class="font-display font-bold text-white truncate">${escHtml(cname)}</h4>
              <p class="text-xs italic text-emerald-300/75 truncate">${escHtml(t.name)}</p>
            </div>
            <a href="${ncbiLink}" target="_blank" rel="noopener" class="px-2.5 py-1.5 rounded-lg bg-sky-500/15 hover:bg-sky-500/25 border border-sky-400/30 text-[11px] font-bold text-sky-200 shrink-0">NCBI &nearr;</a>
          </div>`;
      }).join('')}
    </div>`;
}

// =========================================================================
