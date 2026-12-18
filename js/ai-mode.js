// AI MODE ENGINE (Built-in Bio-Synthesis + Gemini 3.8 Flash)
// =========================================================================
async function callGeminiApi(userPrompt, liveContext, inlineImageBase64 = null) {
  if (!geminiApiKey) return { text: '', error: '' };
  try {
    const parts = [{
      text: `You are Tattva AI, an accurate biodiversity, microbiology, and bioinformatics assistant. Never output numbered rank lists. Ground answers in the live context when provided:\n\n${liveContext}\n\nUser request: ${userPrompt}`
    }];
    if (inlineImageBase64) {
      parts.push({
        inlineData: {
          mimeType: 'image/jpeg',
          data: inlineImageBase64.replace(/^data:image\/\w+;base64,/, '')
        }
      });
    }
    const res = await fetch('https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash:generateContent', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': geminiApiKey
      },
      body: JSON.stringify({ contents: [{ parts }] })
    });
    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      return { text: '', error: errData?.error?.message || `API HTTP ${res.status}` };
    }
    const data = await res.json();
    return { text: data?.candidates?.[0]?.content?.parts?.[0]?.text || '', error: '' };
  } catch (e) {
    return { text: '', error: e.message || 'Network error' };
  }
}



function extractAiSubject(prompt) {
  const cleaned = (prompt || '').trim();
  const vsMatch = cleaned.match(/(?:compare\s+)?(.+?)\s+(?:vs\.?|versus|and|with)\s+(.+)/i);
  if (vsMatch && /compare|vs\.?|versus|difference/i.test(cleaned)) {
    const cleanPart = s => s.replace(/^(what is the difference between|compare|tell me about|latest on)\s+/i, '').replace(/[?.!]+$/, '').trim();
    return { type: 'compare', a: cleanPart(vsMatch[1]), b: cleanPart(vsMatch[2]) };
  }
  const stripped = cleaned
    .replace(/^(latest discoveries and genome facts about|recent research updates on|is|tell me about|explain|what is|what are|latest on|latest news on|updates on)\s+/i, '')
    .replace(/\b(an animal or plant and what is its latest conservation status\??|latest discoveries|genome facts|research updates|latest|news|updates|biology|genomics)\b/gi, '')
    .replace(/[?.!]+$/, '')
    .trim();
  return { type: 'single', subject: stripped || cleaned };
}

async function askAi(promptText) {
  const prompt = (promptText || '').trim();
  if (!prompt) return;
  if (currentView !== 'discover') switchView('discover');
  if (currentMode !== 'ai') setMode('ai');

  document.getElementById('search-input').value = '';
  document.getElementById('clear-btn')?.classList.add('hidden');
  document.getElementById('ai-starter-prompts')?.classList.add('hidden');

  const feed = document.getElementById('ai-feed');
  const turnId = 'ai-turn-' + Date.now();
  feed.insertAdjacentHTML('beforeend', `
    <div class="flex justify-end">
      <div class="ai-bubble-user max-w-xl px-4 py-2.5 rounded-2xl rounded-tr-sm text-sm text-emerald-50 font-medium">${escHtml(prompt)}</div>
    </div>
    <div id="${turnId}" class="card-3d rounded-3xl p-5 sm:p-6">
      <div class="flex items-center gap-2 text-xs font-bold text-emerald-300">
        <span class="w-2 h-2 rounded-full bg-emerald-400 animate-ping"></span>
        Synthesizing live organism data &amp; latest findings...
      </div>
    </div>`);

  const turnEl = document.getElementById(turnId);
  turnEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' });

  const intent = extractAiSubject(prompt);
  const useSearch = Boolean(document.getElementById('ai-search-grounding-toggle')?.checked);
  const modelName = localStorage.getItem('tattva_gemini_model') || 'gemini-3.8-flash';

  let bodyHtml = '';
  let sourcesChips = [];
  let apiNotice = '';
  let speakSummary = '';

  if (intent.type === 'compare') {
    const [orgA, orgB, papersA] = await Promise.all([
      resolveSingleOrganism(intent.a),
      resolveSingleOrganism(intent.b),
      fetchLatestPapersForTopic(intent.a, 2)
    ]);
    const ctx = `A: ${orgA.commonName} (${orgA.scientificName}) [${orgA.logicalKingdom?.category || 'Organism'}] - ${orgA.description}\nB: ${orgB.commonName} (${orgB.scientificName}) [${orgB.logicalKingdom?.category || 'Organism'}] - ${orgB.description}`;
    const gem = geminiApiKey ? await callGeminiWithLatestSearch(prompt, ctx, useSearch, modelName) : { text: '', sources: [], error: '' };
    if (gem.error) apiNotice = `<p class="text-[11px] text-amber-300/85 mb-2">Gemini API note (${escHtml(gem.error)}) — showing live database synthesis.</p>`;

    if (gem.text) {
      bodyHtml = formatSimpleMarkdown(gem.text);
      speakSummary = gem.text;
    } else {
      bodyHtml = `
        <div class="grid sm:grid-cols-2 gap-3 mb-3">
          <div class="well-3d rounded-2xl p-4">
            <span class="text-[11px] font-bold text-emerald-300">${escHtml(orgA.logicalKingdom?.badgeLabel || 'Organism')}</span>
            <h3 class="font-display text-lg font-bold text-white mt-0.5">${escHtml(orgA.commonName)} <span class="italic text-xs font-normal text-emerald-300">(${escHtml(orgA.scientificName)})</span></h3>
            <p class="text-xs text-emerald-100/80 mt-1.5 leading-relaxed">${escHtml(orgA.description.slice(0, 240))}${orgA.description.length > 240 ? '...' : ''}</p>
          </div>
          <div class="well-3d rounded-2xl p-4">
            <span class="text-[11px] font-bold text-amber-300">${escHtml(orgB.logicalKingdom?.badgeLabel || 'Organism')}</span>
            <h3 class="font-display text-lg font-bold text-white mt-0.5">${escHtml(orgB.commonName)} <span class="italic text-xs font-normal text-emerald-300">(${escHtml(orgB.scientificName)})</span></h3>
            <p class="text-xs text-emerald-100/80 mt-1.5 leading-relaxed">${escHtml(orgB.description.slice(0, 240))}${orgB.description.length > 240 ? '...' : ''}</p>
          </div>
        </div>`;
      speakSummary = `${orgA.commonName} versus ${orgB.commonName}. ${orgA.description}`;
    }

    if (orgA.gbif?.url) sourcesChips.push({ title: `GBIF: ${orgA.scientificName}`, url: orgA.gbif.url });
    if (orgB.gbif?.url) sourcesChips.push({ title: `GBIF: ${orgB.scientificName}`, url: orgB.gbif.url });
    sourcesChips.push({ title: `NCBI: ${orgA.scientificName}`, url: orgA.ncbiUrls.taxonomy });
    papersA.forEach(p => sourcesChips.push({ title: `${p.date} · ${p.title.slice(0, 42)}`, url: p.url }));
    gem.sources.forEach(s => sourcesChips.push(s));
  } else {
    const [org, papers] = await Promise.all([
      resolveSingleOrganism(intent.subject),
      fetchLatestPapersForTopic(intent.subject, 3)
    ]);
    const paperSummary = papers.map(p => `- (${p.date}) ${p.title} [${p.journal}]`).join('\n');
    const ctx = `Organism: ${org.commonName} (${org.scientificName}). Classification: ${org.logicalKingdom?.reason || 'Verified organism'}. NCBI TaxID: ${org.ncbi?.taxId || 'N/A'}. Sightings: ${org.observations}. Summary: ${org.description}\nLatest Europe PMC Papers:\n${paperSummary || 'None'}`;
    const gem = geminiApiKey ? await callGeminiWithLatestSearch(prompt, ctx, useSearch, modelName) : { text: '', sources: [], error: '' };
    if (gem.error) apiNotice = `<p class="text-[11px] text-amber-300/85 mb-2">Gemini API note (${escHtml(gem.error)}) — showing live database + latest papers synthesis.</p>`;

    if (gem.text) {
      bodyHtml = formatSimpleMarkdown(gem.text);
      speakSummary = gem.text;
    } else if (org.found) {
      const thumb = org.photos[0] ? `<img src="${escHtml(org.photos[0])}" alt="${escHtml(org.commonName)}" class="w-24 h-24 rounded-2xl object-cover border border-emerald-400/25 shrink-0" />` : '';
      const papersListHtml = papers.length
        ? `<div class="mt-4 pt-3 border-t border-emerald-500/15">
             <div class="text-xs font-bold uppercase tracking-wider text-amber-300 mb-2">Latest Published Research (Europe PMC)</div>
             <ul class="space-y-1.5 text-xs">
               ${papers.map(p => `<li><a href="${escHtml(p.url)}" target="_blank" rel="noopener" class="text-emerald-200 hover:text-emerald-300 underline">${escHtml(p.title)}</a> <span class="text-emerald-200/55">(${escHtml(p.date)} · ${escHtml(p.journal)})</span></li>`).join('')}
             </ul>
           </div>`
        : '';

      bodyHtml = `
        <div class="flex flex-col sm:flex-row gap-4 items-start">
          ${thumb}
          <div class="flex-1">
            <div class="flex flex-wrap items-center gap-2 mb-1.5">
              ${org.logicalKingdom ? `<span class="px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${org.logicalKingdom.badgeClass}">${escHtml(org.logicalKingdom.badgeLabel)}</span>` : ''}
              ${org.ncbi?.taxId ? `<span class="text-[11px] font-mono text-sky-300">TaxID: ${escHtml(org.ncbi.taxId)}</span>` : ''}
            </div>
            <h3 class="font-display text-xl font-bold text-white">${escHtml(org.commonName)} <span class="text-sm font-normal italic text-emerald-300">(${escHtml(org.scientificName)})</span></h3>
            ${org.logicalKingdom ? `<p class="text-xs text-emerald-200/90 mt-1.5"><strong>Answer:</strong> ${escHtml(org.logicalKingdom.reason)}</p>` : ''}
            <p class="mt-2 text-sm text-emerald-100/85 leading-relaxed">${escHtml(org.description)}</p>
            ${papersListHtml}
          </div>
        </div>`;
      speakSummary = `${org.commonName}. ${org.logicalKingdom?.reason || ''} ${org.description}`;
    } else {
      bodyHtml = `<p class="text-sm text-emerald-100/80">No direct organism match found for "<strong>${escHtml(prompt)}</strong>". Try a species name or save a Gemini API key under <strong>API Key</strong> for open-ended questions.</p>`;
    }

    if (org.found) {
      if (org.gbif?.url) sourcesChips.push({ title: `GBIF ${org.gbif.kingdom}`, url: org.gbif.url });
      sourcesChips.push({ title: 'NCBI Taxonomy', url: org.ncbiUrls.taxonomy });
      sourcesChips.push({ title: 'PubMed', url: org.ncbiUrls.pubmed });
      papers.forEach(p => sourcesChips.push({ title: `${p.date} · Paper`, url: p.url }));
      gem.sources.forEach(s => sourcesChips.push(s));
    }
  }

  const uniqueSources = [];
  const seenSrc = new Set();
  for (const s of sourcesChips) {
    if (s?.url && !seenSrc.has(s.url)) {
      seenSrc.add(s.url);
      uniqueSources.push(s);
    }
  }

  turnEl.innerHTML = `
    <div class="flex flex-wrap items-center justify-between gap-2 mb-3">
      <div class="flex items-center gap-2 text-xs font-bold text-emerald-300">
        <span class="w-2 h-2 rounded-full bg-emerald-400"></span>
        Tattva AI Mode · ${geminiApiKey && !apiNotice ? escHtml(modelName) + (useSearch ? ' + Search' : '') : 'Live Databases + Europe PMC'}
      </div>
      <div class="flex items-center gap-3">
        ${speakSummary ? `<button type="button" onclick="speakText('${escJsAttr(speakSummary.slice(0, 600))}')" class="text-xs text-emerald-300/85 hover:text-emerald-200 font-semibold">Listen</button>` : ''}
        ${intent.type === 'single' ? `<button type="button" onclick="setMode('search'); runQuery('${escJsAttr(intent.subject)}')" class="text-xs text-sky-300 hover:underline font-semibold">Direct Spotlight &rarr;</button>` : ''}
      </div>
    </div>
    ${apiNotice}
    <div class="text-sm text-emerald-100/90 leading-relaxed space-y-2">${bodyHtml}</div>
    ${uniqueSources.length ? `
      <div class="flex flex-wrap gap-2 mt-4 pt-3 border-t border-emerald-500/15">
        ${uniqueSources.slice(0, 5).map(s => `<a href="${escHtml(s.url)}" target="_blank" rel="noopener" class="px-3 py-1 rounded-full text-[11px] font-bold well-3d text-sky-200 hover:border-sky-400/40 transition">${escHtml(s.title)} &nearr;</a>`).join('')}
      </div>` : ''}
  `;
}

function clearAiThread() {
  const feed = document.getElementById('ai-feed');
  if (feed) feed.innerHTML = '';
  document.getElementById('ai-starter-prompts')?.classList.remove('hidden');
}

function openAiSettings() {
  const keyInp = document.getElementById('ai-modal-key-input');
  const modInp = document.getElementById('ai-model-input');
  if (keyInp) keyInp.value = geminiApiKey;
  if (modInp) modInp.value = localStorage.getItem('tattva_gemini_model') || 'gemini-3.8-flash';
  document.getElementById('ai-settings-modal')?.classList.remove('hidden');
}

function closeAiSettings() {
  document.getElementById('ai-settings-modal')?.classList.add('hidden');
}

function saveAiModalKey() {
  const keyInp = document.getElementById('ai-modal-key-input');
  const modInp = document.getElementById('ai-model-input');
  if (keyInp) {
    geminiApiKey = keyInp.value.trim();
    localStorage.setItem('tattva_gemini_key', geminiApiKey);
  }
  if (modInp && modInp.value.trim()) {
    localStorage.setItem('tattva_gemini_model', modInp.value.trim());
  }
  updateAiModeBadge();
  updateAiBadges();
  closeAiSettings();
}

function updateAiModeBadge() {
  const badge = document.getElementById('ai-engine-badge');
  if (!badge) return;
  const model = localStorage.getItem('tattva_gemini_model') || 'gemini-3.8-flash';
  badge.textContent = geminiApiKey ? `${model} + Live Data` : 'Live Bio + Latest Feed';
}

// =========================================================================
