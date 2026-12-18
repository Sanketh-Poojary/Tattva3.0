// AUTOCOMPLETE (RANK-FREE) & SEARCH FORM
// =========================================================================
const searchInput = document.getElementById('search-input');
const acBox = document.getElementById('autocomplete-box');

if (searchInput && acBox) searchInput.addEventListener('input', () => {
  const val = searchInput.value.trim();
  document.getElementById('clear-btn').classList.toggle('hidden', !val);
  if (currentMode === 'ai' || val.length < 2) {
    acBox.classList.add('hidden');
    return;
  }
  clearTimeout(acTimer);
  acTimer = setTimeout(async () => {
    const list = await fetchINatTaxa(val, 6);
    const sorted = [...list].sort((a, b) => scoreNameMatch(val, b) - scoreNameMatch(val, a)).slice(0, 5);
    if (!sorted.length) { acBox.classList.add('hidden'); return; }
    acBox.innerHTML = sorted.map(t => `
      <button type="button" onclick="runQuery('${escJsAttr(t.name)}')" class="w-full px-4 py-2.5 flex items-center gap-3 hover:bg-emerald-900/60 text-left transition border-b border-emerald-500/10 last:border-0">
        <img src="${escHtml(t.default_photo?.square_url || '')}" alt="" class="w-9 h-9 rounded-lg object-cover bg-emerald-950 shrink-0" onerror="this.style.visibility='hidden'" />
        <div class="min-w-0">
          <div class="text-sm font-bold text-white truncate">${escHtml(t.preferred_common_name || t.name)}</div>
          <div class="text-xs italic text-emerald-300/75 truncate">${escHtml(t.name)}</div>
        </div>
      </button>`).join('');
    acBox.classList.remove('hidden');
  }, 260);
});

document.addEventListener('click', (e) => {
  if (!acBox.contains(e.target) && e.target !== searchInput) acBox.classList.add('hidden');
});

document.getElementById('search-form')?.addEventListener('submit', (e) => {
  e.preventDefault();
  runQuery(searchInput.value);
});

function clearSearch() {
  searchInput.value = '';
  document.getElementById('clear-btn').classList.add('hidden');
  acBox.classList.add('hidden');
  searchInput.focus();
}

function surpriseMe() {
  const picks = ['Luscinia megarhynchos', 'Megaptera novaeangliae', 'Panthera tigris', 'Ailurus fulgens', 'Ginkgo biloba', 'Escherichia coli', 'Octopus vulgaris', 'Amanita muscaria'];
  const pick = picks[Math.floor(Math.random() * picks.length)];
  runQuery(pick);
}

// =========================================================================
