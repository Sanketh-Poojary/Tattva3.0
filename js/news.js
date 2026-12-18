// DAILY DISCOVERIES (EUROPE PMC + INATURALIST LIVE WILDLIFE)
// =========================================================================
const NEWS_QUERIES = {
  all: '(TITLE:"new species" OR TITLE:"discovery" OR TITLE:"genome") AND (animals OR plants OR bacteria OR fungi OR biodiversity) SORT_DATE:y',
  animals: '(TITLE:"new species" OR TITLE:"discovery") AND (mammal OR bird OR reptile OR amphibian OR insect OR fish) SORT_DATE:y',
  plants: '(TITLE:"new species" OR TITLE:"botanical" OR TITLE:"plant") AND (flora OR botany OR orchid OR fern OR tree) SORT_DATE:y',
  microbes: '(TITLE:"new species" OR TITLE:"novel" OR TITLE:"microbiome") AND (bacterium OR bacteria OR archaea OR virus OR microorganism) SORT_DATE:y',
  fungi: '(TITLE:"new species" OR TITLE:"marine" OR TITLE:"fungus") AND (fungi OR mushroom OR coral OR deep-sea) SORT_DATE:y',
  genomics: '(TITLE:"genome" OR TITLE:"CRISPR" OR TITLE:"metagenome") AND (biodiversity OR microbiology OR plant OR animal) SORT_DATE:y'
};

function setNewsTab(tab) {
  currentNewsTab = tab;
  const pBtn = document.getElementById('news-tab-papers');
  const wBtn = document.getElementById('news-tab-wild');
  const filters = document.getElementById('news-topic-filters');

  if (tab === 'papers') {
    pBtn.className = 'btn-3d px-5 py-2 rounded-full text-xs sm:text-sm';
    wBtn.className = 'px-5 py-2 rounded-full text-xs sm:text-sm font-bold bg-emerald-950/90 border border-emerald-500/25 text-emerald-200 hover:bg-emerald-900 transition';
    filters.classList.remove('hidden');
    loadScienceNews('all');
  } else {
    wBtn.className = 'btn-3d px-5 py-2 rounded-full text-xs sm:text-sm';
    pBtn.className = 'px-5 py-2 rounded-full text-xs sm:text-sm font-bold bg-emerald-950/90 border border-emerald-500/25 text-emerald-200 hover:bg-emerald-900 transition';
    filters.classList.add('hidden');
    loadSpottedWildToday();
  }
}

function guessOrganismFromTitle(title) {
  const m = (title || '').match(/\b([A-Z][a-z]{2,}\s+[a-z]{3,})\b/);
  if (m && !/^(The|New|First|Novel|From|With|Using|Study|Global|Marine|Deep|Ancient)\b/.test(m[1])) return m[1];
  return (title || '').split(/[:—–-]/)[0].split(' ').slice(0, 3).join(' ');
}

async function fetchEuropePmc(topic, size = 9) {
  const q = NEWS_QUERIES[topic] || NEWS_QUERIES.all;
  const url = `https://www.ebi.ac.uk/europepmc/webservices/rest/search?query=${encodeURIComponent(q)}&format=json&resultType=core&pageSize=${size}`;
  const res = await fetch(url);
  if (!res.ok) return [];
  const data = await res.json();
  return data?.resultList?.result || [];
}

async function loadScienceNews(topic) {
  document.querySelectorAll('.news-chip').forEach(b => {
    const active = b.dataset.topic === topic;
    b.className = active
      ? 'news-chip px-3.5 py-1.5 rounded-full text-xs font-bold bg-emerald-500/25 border border-emerald-400/40 text-emerald-100'
      : 'news-chip px-3.5 py-1.5 rounded-full text-xs font-semibold bg-emerald-950/80 border border-emerald-500/20 text-emerald-200';
  });

  const grid = document.getElementById('news-grid');
  const loader = document.getElementById('news-loader');
  grid.innerHTML = '';
  loader.classList.remove('hidden');

  let items = [];
  try { items = await fetchEuropePmc(topic, 9); } catch {}
  loader.classList.add('hidden');

  if (!items.length) {
    grid.innerHTML = `<div class="col-span-full card-3d rounded-3xl p-8 text-center text-sm text-emerald-200/75">Unable to load live science feed right now. Please try again in a moment.</div>`;
    return;
  }

  grid.innerHTML = items.map((art, i) => {
    const title = stripHtml(art.title || 'Untitled Discovery');
    const abs = stripHtml(art.abstractText || 'Open-access biological discovery indexed in Europe PMC.');
    const journal = art.journalTitle || 'Life Science Journal';
    const date = art.firstPublicationDate || art.pubYear || 'Recent';
    const link = art.pmid ? `https://pubmed.ncbi.nlm.nih.gov/${art.pmid}/` : `https://europepmc.org/search?query=${encodeURIComponent(title)}`;
    const orgGuess = guessOrganismFromTitle(title);
    const cardId = `news-exp-${i}`;

    return `
      <article class="card-3d rounded-3xl p-5 flex flex-col justify-between">
        <div>
          <div class="flex items-center justify-between gap-2 text-[11px] text-emerald-300/80 font-semibold mb-2">
            <span class="truncate">${escHtml(journal)}</span>
            <span class="shrink-0 text-amber-300">${escHtml(date)}</span>
          </div>
          <h3 class="font-display font-bold text-white text-base leading-snug mb-2.5">${escHtml(title)}</h3>
          <p class="text-xs text-emerald-100/75 leading-relaxed mb-3">${escHtml(abs.slice(0, 210))}${abs.length > 210 ? '...' : ''}</p>
          <div id="${cardId}" class="hidden p-3 rounded-xl bg-indigo-950/50 border border-indigo-400/25 text-xs text-indigo-100 mb-3"></div>
        </div>
        <div class="flex flex-wrap gap-1.5 pt-3 border-t border-emerald-500/15">
          <button onclick="explainDiscovery('${cardId}', '${escJsAttr(title)}', '${escJsAttr(abs.slice(0, 500))}')" class="px-2.5 py-1 rounded-full text-[11px] font-bold bg-indigo-500/20 hover:bg-indigo-500/30 border border-indigo-400/30 text-indigo-200">Explain Simply</button>
          <button onclick="runQuery('${escJsAttr(orgGuess)}')" class="px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/30 text-emerald-200">Explore</button>
          <a href="${link}" target="_blank" rel="noopener" class="px-2.5 py-1 rounded-full text-[11px] font-bold bg-sky-500/15 hover:bg-sky-500/25 border border-sky-400/30 text-sky-200">Paper &nearr;</a>
          <button onclick="speakText('${escJsAttr(title + '. ' + abs.slice(0, 260))}')" class="px-2.5 py-1 rounded-full text-[11px] font-semibold bg-emerald-950 text-emerald-200 border border-emerald-500/20">Listen</button>
        </div>
      </article>`;
  }).join('');
}

async function explainDiscovery(boxId, title, abstractText) {
  const box = document.getElementById(boxId);
  if (!box) return;
  box.classList.remove('hidden');
  box.textContent = 'Generating plain-English takeaway...';

  if (geminiApiKey) {
    const gem = await callGeminiApi('Explain this biological discovery in 2 simple, engaging sentences for a student.', `Title: ${title}\nAbstract: ${abstractText}`);
    if (gem.text) {
      box.innerHTML = `<strong>Plain-English Summary:</strong> ${escHtml(gem.text)}`;
      return;
    }
  }
  const firstTwo = (abstractText || title).split(/(?<=[.!?])\s+/).slice(0, 2).join(' ');
  box.innerHTML = `<strong>Key Takeaway:</strong> ${escHtml(firstTwo)}`;
}

async function loadSpottedWildToday() {
  const grid = document.getElementById('news-grid');
  const loader = document.getElementById('news-loader');
  grid.innerHTML = '';
  loader.classList.remove('hidden');

  try {
    const res = await fetch('https://api.inaturalist.org/v1/observations?photos=true&quality_grade=research&order=desc&order_by=created_at&per_page=12');
    const data = await res.json();
    loader.classList.add('hidden');
    const list = (data.results || []).filter(o => o.taxon && o.photos?.length);

    grid.innerHTML = list.map(o => {
      const img = o.photos[0].url.replace('square.', 'medium.');
      const cname = o.taxon.preferred_common_name || o.taxon.name;
      const sname = o.taxon.name;
      const place = o.place_guess || 'Wild Habitat';
      return `
        <article onclick="runQuery('${escJsAttr(sname)}')" class="card-3d tilt-card cursor-pointer rounded-3xl overflow-hidden flex flex-col">
          <div class="h-44 bg-emerald-950 overflow-hidden">
            <img src="${escHtml(img)}" alt="${escHtml(cname)}" class="w-full h-full object-cover" />
          </div>
          <div class="p-4 flex-1 flex flex-col justify-between">
            <div>
              <h3 class="font-display font-bold text-white text-lg truncate">${escHtml(cname)}</h3>
              <p class="text-xs italic text-emerald-300/80 truncate mb-2">${escHtml(sname)}</p>
            </div>
            <div class="text-[11px] text-emerald-200/65 flex items-center justify-between pt-2 border-t border-emerald-500/15">
              <span class="truncate">${escHtml(place)}</span>
              <span class="text-emerald-300 font-bold shrink-0 ml-2">Inspect &rarr;</span>
            </div>
          </div>
        </article>`;
    }).join('');
  } catch {
    loader.classList.add('hidden');
    grid.innerHTML = `<div class="col-span-full card-3d rounded-3xl p-8 text-center text-sm text-emerald-200/75">Could not load today's wild observations.</div>`;
  }
}

async function loadHomeNewsPreview() {
  const box = document.getElementById('home-news-preview');
  if (!box) return;
  try {
    const items = await fetchEuropePmc('all', 3);
    if (!items.length) return;
    box.innerHTML = items.map(art => {
      const title = stripHtml(art.title || 'New Discovery');
      const org = guessOrganismFromTitle(title);
      return `
        <div onclick="switchView('news')" class="card-3d cursor-pointer rounded-2xl p-4 flex flex-col justify-between">
          <div>
            <span class="text-[10px] font-bold uppercase text-amber-300">${escHtml(art.firstPublicationDate || 'Recent')} · ${escHtml((art.journalTitle || 'Science').slice(0, 26))}</span>
            <h4 class="font-display font-bold text-white text-sm mt-1 leading-snug line-clamp-3">${escHtml(title)}</h4>
          </div>
          <div class="mt-3 pt-2 border-t border-emerald-500/15 text-[11px] text-emerald-300 font-semibold">Read Discovery &rarr;</div>
        </div>`;
    }).join('');
  } catch {}
}

// =========================================================================
