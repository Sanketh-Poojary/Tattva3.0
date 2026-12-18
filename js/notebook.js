// FIELD NOTEBOOK
// =========================================================================
function renderNotebook() {
  document.getElementById('notebook-count').textContent = notebook.length;
  const listEl = document.getElementById('notebook-list');
  if (!notebook.length) {
    listEl.innerHTML = `<p class="text-sm text-emerald-200/55 text-center mt-10">No saved entries yet. Click <strong>Save</strong> on any species or microbe profile.</p>`;
    return;
  }
  listEl.innerHTML = notebook.map((item, idx) => `
    <div class="p-4 rounded-2xl bg-emerald-950/75 border border-emerald-500/20">
      <div class="flex items-start justify-between gap-2">
        <div class="cursor-pointer" onclick="toggleNotebook(false); switchView('discover'); runQuery('${escJsAttr(item.scientificName)}')">
          <div class="font-display font-bold text-white">${escHtml(item.commonName)}</div>
          <div class="text-xs italic text-emerald-300/75">${escHtml(item.scientificName)}</div>
        </div>
        <button onclick="removeNotebookItem(${idx})" class="text-xs text-rose-300/80 hover:text-rose-200">Remove</button>
      </div>
      <textarea onchange="updateNote(${idx}, this.value)" placeholder="Add lab or field notes..." class="w-full mt-2.5 p-2 rounded-xl bg-[#071510] border border-emerald-500/20 text-xs text-emerald-100 focus:outline-none focus:border-emerald-400" rows="2">${escHtml(item.note || '')}</textarea>
    </div>`).join('');
}

function saveCustomToNotebook(commonName, scientificName, taxId) {
  if (!notebook.some(i => i.scientificName === scientificName)) {
    notebook.unshift({ commonName, scientificName, taxId: taxId || '', note: '' });
    localStorage.setItem('tattva_notebook_v3', JSON.stringify(notebook));
    renderNotebook();
  }
  toggleNotebook(true);
}

function saveCurrentToNotebook() {
  if (!currentSpotlightData) return;
  saveCustomToNotebook(currentSpotlightData.commonName, currentSpotlightData.scientificName, currentSpotlightData.ncbi?.taxId || '');
  renderSpotlight(currentSpotlightData);
}

function updateNote(idx, val) {
  if (!notebook[idx]) return;
  notebook[idx].note = val;
  localStorage.setItem('tattva_notebook_v3', JSON.stringify(notebook));
}

function removeNotebookItem(idx) {
  notebook.splice(idx, 1);
  localStorage.setItem('tattva_notebook_v3', JSON.stringify(notebook));
  renderNotebook();
}

function toggleNotebook(open) {
  document.getElementById('notebook-drawer').classList.toggle('translate-x-full', !open);
}

function exportNotebook() {
  if (!notebook.length) return;
  const md = '# Tattva Field Notebook\n\n' + notebook.map(i =>
    `## ${i.commonName} (*${i.scientificName}*)\n- NCBI TaxID: ${i.taxId || 'N/A'}\n- Notes: ${i.note || 'None'}\n`
  ).join('\n');
  const blob = new Blob([md], { type: 'text/markdown' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'tattva-field-notebook.md';
  a.click();
}

// =========================================================================
