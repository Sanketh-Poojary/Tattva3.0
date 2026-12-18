// MICROORGANISM DATABASE HUB
// =========================================================================
function renderMicrobeAtlas(cat) {
  document.querySelectorAll('.mcat-btn').forEach(b => {
    const active = b.dataset.mcat === cat;
    b.className = active
      ? 'mcat-btn px-3 py-1 rounded-full text-xs font-bold bg-sky-500/25 border border-sky-400/40 text-sky-100'
      : 'mcat-btn px-3 py-1 rounded-full text-xs font-semibold bg-emerald-950/80 border border-emerald-500/20 text-emerald-200';
  });

  const list = cat === 'all' ? CURATED_MICROBES : CURATED_MICROBES.filter(m => m.cat === cat);
  document.getElementById('microbe-atlas-grid').innerHTML = list.map(m => `
    <div onclick="inspectMicrobe('${escJsAttr(m.name)}', '${m.taxId}')" class="card-3d tilt-card cursor-pointer rounded-2xl p-4 flex flex-col justify-between">
      <div>
        <div class="flex items-center justify-between gap-2 mb-1.5">
          <span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-sky-500/15 text-sky-300 border border-sky-400/25">${escHtml(m.cat)}</span>
          <span class="text-[10px] font-mono text-emerald-300/70">txid:${escHtml(m.taxId)}</span>
        </div>
        <h3 class="font-display font-bold text-white text-base italic leading-snug">${escHtml(m.name)}</h3>
        <p class="text-[11px] text-amber-300/85 mb-2">${escHtml(m.gram)}</p>
        <p class="text-xs text-emerald-100/75 leading-relaxed">${escHtml(m.bio)}</p>
      </div>
      <div class="mt-3 pt-2.5 border-t border-emerald-500/15 text-[11px] font-bold text-sky-300 flex items-center justify-between">
        <span>Live Genome &amp; Proteome</span><span>&rarr;</span>
      </div>
    </div>`).join('');
}

async function inspectMicrobe(query, presetTaxId = null) {
  const box = document.getElementById('microbe-detail-container');
  box.innerHTML = `
    <div class="card-3d rounded-3xl p-8 text-center">
      <div class="w-10 h-10 rounded-full border-4 border-sky-500/20 border-t-sky-400 animate-spin mx-auto mb-3"></div>
      <p class="text-sm text-sky-200/80">Querying NCBI Taxonomy, Datasets v2 Genome Metrics, UniProt &amp; Europe PMC for <em>${escHtml(query)}</em>...</p>
    </div>`;
  box.scrollIntoView({ behavior: 'smooth', block: 'nearest' });

  const ncbi = presetTaxId ? { taxId: presetTaxId, scientificName: query, division: 'Microorganism' } : await fetchNcbiTaxon(query);
  const sciName = ncbi?.scientificName || query;
  const taxId = ncbi?.taxId || presetTaxId;
  const urls = buildNcbiUrls(sciName, taxId);

  const [wiki, genome, proteome, papers] = await Promise.all([
    fetchWikiSummary(sciName),
    fetchNcbiGenomeMetrics(taxId),
    fetchUniProtProteome(taxId),
    fetch(`https://www.ebi.ac.uk/europepmc/webservices/rest/search?query=${encodeURIComponent(`TITLE:"${sciName}"`)}&format=json&pageSize=3`)
      .then(r => r.ok ? r.json() : null)
      .then(d => d?.resultList?.result || [])
      .catch(() => [])
  ]);

  const curated = CURATED_MICROBES.find(m => m.name.toLowerCase() === sciName.toLowerCase());
  const overview = wiki?.extract || curated?.bio || `${sciName} is a documented microorganism indexed in NCBI Taxonomy and molecular databases.`;

  box.innerHTML = `
    <article class="card-3d rounded-3xl p-6 sm:p-8 border-sky-400/30">
      <div class="flex flex-wrap items-start justify-between gap-4 pb-5 border-b border-emerald-500/15 mb-5">
        <div>
          <div class="flex flex-wrap items-center gap-2 mb-2">
            ${taxId ? `<span class="px-3 py-1 rounded-full text-xs font-mono font-bold bg-sky-500/20 text-sky-200 border border-sky-400/35">NCBI TaxID: ${escHtml(taxId)}</span>` : ''}
            ${curated?.cat ? `<span class="px-3 py-1 rounded-full text-xs font-bold bg-emerald-500/15 text-emerald-200 border border-emerald-400/30">${escHtml(curated.cat)}</span>` : ''}
            ${curated?.gram ? `<span class="px-3 py-1 rounded-full text-xs font-semibold bg-amber-400/15 text-amber-200 border border-amber-400/30">${escHtml(curated.gram)}</span>` : ''}
          </div>
          <h2 class="font-display text-2xl sm:text-4xl font-black text-white italic">${escHtml(sciName)}</h2>
        </div>
        <div class="flex gap-2">
          <button onclick="speakText('${escJsAttr(sciName + '. ' + overview)}')" class="px-4 py-2 rounded-full text-xs font-bold bg-emerald-950 hover:bg-emerald-900 border border-emerald-400/25 text-emerald-200">Listen</button>
          <button onclick="saveCustomToNotebook('${escJsAttr(sciName)}', '${escJsAttr(sciName)}', '${escHtml(taxId || '')}')" class="btn-3d px-4 py-2 rounded-full text-xs">Save</button>
        </div>
      </div>

      <p class="text-sm sm:text-base text-emerald-100/85 leading-relaxed mb-6">${escHtml(overview)}</p>

      <!-- Live Genome & Proteome Telemetry -->
      <div class="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-6">
        <div class="p-4 rounded-2xl bg-[#071619] border border-sky-400/25">
          <div class="text-[11px] uppercase font-bold text-sky-300/75">Genome Size</div>
          <div class="text-lg font-mono font-bold text-white mt-1">${escHtml(genome?.sizeMb || 'View NCBI')}</div>
          <div class="text-[10px] text-emerald-200/55 mt-0.5">${escHtml(genome?.accession || 'NCBI Datasets v2')}</div>
        </div>
        <div class="p-4 rounded-2xl bg-[#071619] border border-sky-400/25">
          <div class="text-[11px] uppercase font-bold text-sky-300/75">GC Content</div>
          <div class="text-lg font-mono font-bold text-emerald-300 mt-1">${escHtml(genome?.gcPercent || 'View NCBI')}</div>
          <div class="text-[10px] text-emerald-200/55 mt-0.5">Assembly: ${escHtml(genome?.level || 'Reference')}</div>
        </div>
        <div class="p-4 rounded-2xl bg-[#071619] border border-indigo-400/25">
          <div class="text-[11px] uppercase font-bold text-indigo-300/75">UniProt Proteins</div>
          <div class="text-lg font-mono font-bold text-indigo-200 mt-1">${proteome?.proteinCount ? proteome.proteinCount.toLocaleString() : 'Indexed'}</div>
          <div class="text-[10px] text-emerald-200/55 mt-0.5">${escHtml(proteome?.id || 'UniProtKB')}</div>
        </div>
        <div class="p-4 rounded-2xl bg-[#071619] border border-amber-400/25">
          <div class="text-[11px] uppercase font-bold text-amber-300/75">NCBI Assemblies</div>
          <div class="text-lg font-mono font-bold text-amber-200 mt-1">${genome?.totalCount ? genome.totalCount.toLocaleString() : 'Live'}</div>
          <div class="text-[10px] text-emerald-200/55 mt-0.5">Public Genomic Records</div>
        </div>
      </div>

      <!-- Direct Microbiology & Bioinformatics Portals -->
      <div class="flex flex-wrap gap-2 mb-6">
        <a href="${urls.taxonomy}" target="_blank" rel="noopener" class="px-3.5 py-2 rounded-xl bg-sky-500/20 hover:bg-sky-500/30 border border-sky-400/35 text-xs font-bold text-sky-200">NCBI Taxonomy &nearr;</a>
        <a href="${urls.genome}" target="_blank" rel="noopener" class="px-3.5 py-2 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/35 text-xs font-bold text-emerald-200">NCBI Genome &nearr;</a>
        <a href="${urls.genbank}" target="_blank" rel="noopener" class="px-3.5 py-2 rounded-xl bg-purple-500/20 hover:bg-purple-500/30 border border-purple-400/35 text-xs font-bold text-purple-200">GenBank DNA &nearr;</a>
        <a href="${urls.uniprot}" target="_blank" rel="noopener" class="px-3.5 py-2 rounded-xl bg-indigo-500/20 hover:bg-indigo-500/30 border border-indigo-400/35 text-xs font-bold text-indigo-200">UniProt Proteome &nearr;</a>
        <a href="${urls.bacdive}" target="_blank" rel="noopener" class="px-3.5 py-2 rounded-xl bg-teal-500/20 hover:bg-teal-500/30 border border-teal-400/35 text-xs font-bold text-teal-200">BacDive (DSMZ) &nearr;</a>
        <a href="${urls.lpsn}" target="_blank" rel="noopener" class="px-3.5 py-2 rounded-xl bg-emerald-950 hover:bg-emerald-900 border border-emerald-400/30 text-xs font-bold text-emerald-200">LPSN &nearr;</a>
        <a href="${urls.pubmed}" target="_blank" rel="noopener" class="px-3.5 py-2 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/35 text-xs font-bold text-amber-200">PubMed &nearr;</a>
      </div>

      ${papers.length ? `
        <div class="pt-4 border-t border-emerald-500/15">
          <h3 class="font-display text-sm font-bold uppercase tracking-wider text-emerald-300 mb-3">Recent Microbiology Research Papers</h3>
          <div class="grid sm:grid-cols-3 gap-3">
            ${papers.map(p => `
              <a href="${p.pmid ? 'https://pubmed.ncbi.nlm.nih.gov/' + p.pmid + '/' : 'https://europepmc.org/search?query=' + encodeURIComponent(p.title || sciName)}" target="_blank" rel="noopener" class="p-3 rounded-xl bg-emerald-950/60 hover:bg-emerald-900/70 border border-emerald-500/20 block transition">
                <div class="text-[10px] text-amber-300 font-bold mb-1">${escHtml(p.pubYear || 'Recent')} · ${escHtml((p.journalTitle || 'Journal').slice(0, 24))}</div>
                <div class="text-xs font-semibold text-white leading-snug line-clamp-3">${escHtml(stripHtml(p.title || ''))}</div>
              </a>`).join('')}
          </div>
        </div>` : ''}
    </article>`;
}

document.getElementById('microbe-search-form')?.addEventListener('submit', (e) => {
  e.preventDefault();
  const q = document.getElementById('microbe-search-input').value.trim();
  if (q) inspectMicrobe(q);
});

// =========================================================================
