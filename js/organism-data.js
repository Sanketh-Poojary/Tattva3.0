// Tattva — Multi-Database Connectors (GBIF, iNaturalist, NCBI, UniProt, Wikipedia, Bioacoustics & Spell-Check)
// =========================================================================
// UTILITIES
// =========================================================================
function escJsAttr(str) {
  if (str === null || str === undefined) return '';
  return String(str)
    .replace(/\\/g, '\\\\')
    .replace(/'/g, "\\'")
    .replace(/\r?\n/g, ' ')
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function escHtml(str) {
  if (str === null || str === undefined) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function stripHtml(html) {
  const div = document.createElement('div');
  div.innerHTML = html || '';
  return (div.textContent || div.innerText || '').trim();
}

function normalizeText(s) {
  return (s || '').toLowerCase().replace(/[^a-z0-9\s]/g, '').trim();
}

// Name-similarity + kingdom intent scoring (e.g. "tiger" -> Panthera tigris, "rose"/"mango"/"ginkgo" -> Plantae, strictly rank-free)
function scoreNameMatch(query, taxon) {
  const q = normalizeText(query);
  const sci = normalizeText(taxon.name);
  const com = normalizeText(taxon.preferred_common_name);
  if (!q) return 0;

  const qPlural = q.endsWith('s') ? q.slice(0, -1) : q + 's';
  let score = 0;
  if (sci === q || com === q) {
    score = 1200;
  } else if (com === qPlural || sci === qPlural) {
    score = 1120;
  } else if (com.startsWith(q) || sci.startsWith(q)) {
    score = 840 - Math.min(140, Math.abs((com || sci).length - q.length) * 3);
  } else if (com.split(' ').includes(q) || sci.split(' ').includes(q)) {
    score = 660;
  } else if (com.includes(q) || sci.includes(q)) {
    score = 500;
  } else {
    score = 100;
  }

  const iconic = (taxon.iconic_taxon_name || '').toLowerCase();
  const userSpecifiedPlant = /\b(plant|tree|flower|orchid|lily|fern|moss|grass|weed|palm|pine|oak|berry|fruit|leaf|root|herb|shrub|vine|algae|cactus|bamboo|rose|lotus|tulsi|neem|banyan|mango|hibiscus|jasmine|marigold|sunflower|aloe|mint|basil|ginger|turmeric|ginkgo|maple|willow|cedar|birch|eucalyptus|lavender|daisy|tulip|daffodil|peony|iris|clover|ivy|sage|thyme|rosemary|peepal|coconut|banana|apple|orange|lemon|wheat|rice|corn|maize|potato|tomato)\b/i.test(q);
  const userSpecifiedMarineOrInsect = /\b(shark|fish|whale|dolphin|beetle|butterfly|moth|bee|wasp|ant|spider|crab|shrimp|snail|worm|coral|jellyfish)\b/i.test(q);

  if (userSpecifiedPlant) {
    if (iconic === 'plantae') score += 120;
  } else if (!userSpecifiedMarineOrInsect) {
    if (iconic === 'mammalia') score += 95;
    else if (['aves', 'reptilia', 'amphibia'].includes(iconic)) score += 75;
    else if (iconic === 'animalia' || iconic === 'actinopterygii') score += 45;
    else if (iconic === 'plantae') score -= 45;
  }

  // Gentle tie-breaker for well-documented real-world species (logarithmic, never rank-based)
  if (taxon.observations_count > 0) {
    score += Math.min(45, Math.log10(taxon.observations_count + 1) * 9);
  }
  return score;
}

function isMicrobeOrganism(sciName, ncbiDivision) {
  const div = (ncbiDivision || '').toLowerCase();
  const s = (sciName || '').toLowerCase();
  if (/bacteria|viruses|phage|archaea|prokaryote/.test(div)) return true;
  return CURATED_MICROBES.some(m => m.name.toLowerCase() === s) ||
    /\b(escherichia|bacillus|staphylococcus|streptococcus|pseudomonas|mycobacterium|lactobacillus|salmonella|clostridium|vibrio|thermus|halobacterium|methano|saccharomyces|aspergillus|penicillium|candida|plasmodium|trypanosoma|chlamydomonas|virus|coronavirus|bacteriophage)\b/i.test(s);
}

function buildNcbiUrls(sciName, taxId) {
  const enc = encodeURIComponent(sciName);
  return {
    taxonomy: taxId
      ? `https://www.ncbi.nlm.nih.gov/Taxonomy/Browser/wwwtax.cgi?id=${taxId}`
      : `https://www.ncbi.nlm.nih.gov/Taxonomy/Browser/wwwtax.cgi?name=${enc}`,
    genome: taxId
      ? `https://www.ncbi.nlm.nih.gov/datasets/taxonomy/${taxId}/`
      : `https://www.ncbi.nlm.nih.gov/datasets/genome/?taxon=${enc}`,
    genbank: taxId
      ? `https://www.ncbi.nlm.nih.gov/nuccore/?term=txid${taxId}[Organism:exp]`
      : `https://www.ncbi.nlm.nih.gov/nuccore/?term=${enc}[Organism]`,
    pubmed: `https://pubmed.ncbi.nlm.nih.gov/?term=${enc}`,
    uniprot: taxId
      ? `https://www.uniprot.org/proteomes?query=taxonomy_id:${taxId}`
      : `https://www.uniprot.org/uniprotkb?query=${enc}`,
    bacdive: `https://bacdive.dsmz.de/advsearch?site=advsearch&searchparams%5B73%5D%5Bcontenttype%5D=text&searchparams%5B73%5D%5Btypecontent%5D=contains&searchparams%5B73%5D%5Bsearchterm%5D=${enc}`,
    lpsn: `https://lpsn.dsmz.de/search?word=${enc}`
  };
}

function formatSimpleMarkdown(md) {
  return escHtml(md)
    .replace(/\*\*(.+?)\*\*/g, '<strong class="text-white">$1</strong>')
    .replace(/\*(.+?)\*/g, '<em>$1</em>')
    .replace(/\n\n+/g, '</p><p>')
    .replace(/\n/g, '<br/>')
    .replace(/^/, '<p>')
    .replace(/$/, '</p>');
}

function formatTimeSec(sec) {
  if (!isFinite(sec) || sec < 0) return '0:00';
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${s < 10 ? '0' : ''}${s}`;
}

// =========================================================================
// LIVE EXTERNAL APIs
// =========================================================================
async function fetchINatTaxa(query, limit = 10) {
  if (!query) return [];
  try {
    const res = await fetch(`https://api.inaturalist.org/v1/taxa/autocomplete?q=${encodeURIComponent(query)}&per_page=${limit}`);
    if (res.ok) {
      const data = await res.json();
      if (data.results?.length) return data.results;
    }
    const res2 = await fetch(`https://api.inaturalist.org/v1/taxa?q=${encodeURIComponent(query)}&per_page=${limit}`);
    if (!res2.ok) return [];
    const data2 = await res2.json();
    return data2.results || [];
  } catch { return []; }
}

// Dedicated Animals (kingdomKey=1) & Plants (kingdomKey=6) database lookup via GBIF
async function fetchGbifAnimalOrPlant(query) {
  if (!query) return null;
  for (const kingdomKey of [1, 6]) {
    try {
      const url = `https://api.gbif.org/v1/species/match?name=${encodeURIComponent(query)}&kingdomKey=${kingdomKey}&strict=false`;
      const res = await fetch(url);
      if (!res.ok) continue;
      const d = await res.json();
      if (d && d.usageKey && d.matchType !== 'NONE' && (d.confidence ?? 0) >= 75) {
        return {
          gbifKey: String(d.usageKey),
          scientificName: d.canonicalName || d.scientificName || query,
          kingdom: d.kingdom || (kingdomKey === 1 ? 'Animalia' : 'Plantae'),
          phylum: d.phylum || '',
          className: d.class || '',
          orderName: d.order || '',
          family: d.family || '',
          url: `https://www.gbif.org/species/${d.usageKey}`
        };
      }
    } catch {}
  }
  return null;
}

async function fetchNcbiTaxon(query) {
  if (!query) return null;
  try {
    const sRes = await fetch(`https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esearch.fcgi?db=taxonomy&term=${encodeURIComponent(query)}&retmode=json`);
    if (!sRes.ok) return null;
    const sData = await sRes.json();
    const ids = sData?.esearchresult?.idlist || [];
    if (!ids.length) return null;
    const taxId = String(ids[0]);
    const sumRes = await fetch(`https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esummary.fcgi?db=taxonomy&id=${taxId}&retmode=json`);
    if (!sumRes.ok) return { taxId, scientificName: query, commonName: '', division: '' };
    const sumData = await sumRes.json();
    const rec = sumData?.result?.[taxId];
    return {
      taxId,
      scientificName: rec?.scientificname || query,
      commonName: rec?.commonname || '',
      division: rec?.division || ''
    };
  } catch { return null; }
}

async function fetchNcbiSpellSuggestion(query) {
  try {
    const res = await fetch(`https://eutils.ncbi.nlm.nih.gov/entrez/eutils/espell.fcgi?db=taxonomy&term=${encodeURIComponent(query)}`);
    if (!res.ok) return null;
    const xml = await res.text();
    const m = xml.match(/<CorrectedQuery>([^<]+)<\/CorrectedQuery>/i);
    const corrected = m ? m[1].trim() : '';
    return corrected && corrected.toLowerCase() !== query.toLowerCase() ? corrected : null;
  } catch { return null; }
}

async function fetchWikiSpellSuggestion(query) {
  try {
    const url = `https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(query)}&srinfo=suggestion&srlimit=1&format=json&origin=*`;
    const res = await fetch(url);
    if (!res.ok) return null;
    const data = await res.json();
    const sug = data?.query?.searchinfo?.suggestion?.trim() || '';
    return sug && sug.toLowerCase() !== query.toLowerCase() ? sug : null;
  } catch { return null; }
}

// Generate smart biological spelling variants for common typos (e.g. "tigar" -> "tiger", "king kobra" -> "king cobra", "elefant" -> "elephant")
function buildPhoneticVariants(query) {
  const q = (query || '').trim().toLowerCase();
  const set = new Set();
  if (q.includes('k')) set.add(q.replace(/k/g, 'c'));
  if (q.includes('c')) set.add(q.replace(/c/g, 'k'));
  if (q.includes('f')) set.add(q.replace(/f/g, 'ph'));
  if (q.includes('ph')) set.add(q.replace(/ph/g, 'f'));
  if (q.includes('z')) set.add(q.replace(/z/g, 's'));
  if (/ar\b/.test(q)) set.add(q.replace(/ar\b/g, 'er'));
  if (/er\b/.test(q)) set.add(q.replace(/er\b/g, 'ar'));
  if (/or\b/.test(q)) set.add(q.replace(/or\b/g, 'er'));
  if (/y/.test(q)) set.add(q.replace(/y/g, 'i'));
  if (/ee/.test(q)) set.add(q.replace(/ee/g, 'ea'));
  if (/ea/.test(q)) set.add(q.replace(/ea/g, 'ee'));
  if (/a\b/.test(q)) set.add(q + 'h'); // e.g. cheeta -> cheetah
  // Collapse accidental double letters (e.g. "tigger" -> "tiger")
  const collapsed = q.replace(/([a-z])\1+/g, '$1');
  if (collapsed !== q) set.add(collapsed);
  set.delete(q);
  return [...set].slice(0, 6);
}

async function fetchNcbiGenomeMetrics(taxId) {
  if (!taxId) return null;
  try {
    const res = await fetch(`https://api.ncbi.nlm.nih.gov/datasets/v2/genome/taxon/${encodeURIComponent(taxId)}/dataset_report?page_size=3`);
    if (!res.ok) return null;
    const data = await res.json();
    const rep = data?.reports?.[0];
    if (!rep) return null;
    const stats = rep.assembly_stats || {};
    const bp = Number(stats.total_sequence_length || 0);
    return {
      accession: rep.accession || '',
      level: rep.assembly_info?.assembly_level || 'Scaffold',
      sizeMb: bp ? (bp / 1e6).toFixed(2) + ' Mb' : 'N/A',
      gcPercent: stats.gc_percent ? Number(stats.gc_percent).toFixed(1) + '%' : 'N/A',
      totalCount: data.total_count || 1
    };
  } catch { return null; }
}

async function fetchUniProtProteome(taxId) {
  if (!taxId) return null;
  try {
    const res = await fetch(`https://rest.uniprot.org/proteomes/search?query=taxonomy_id:${encodeURIComponent(taxId)}&size=1&format=json`);
    if (!res.ok) return null;
    const data = await res.json();
    const p = data?.results?.[0];
    if (!p) return null;
    return {
      id: p.id || '',
      proteinCount: p.proteinCount || null,
      strain: p.strain || ''
    };
  } catch { return null; }
}

// Strict biology filter so Wikipedia never returns jets, cars, movies, bands, or companies
function isBiologicalWikiData(d) {
  if (!d || !d.extract || d.type === 'disambiguation') return false;
  const desc = (d.description || '').toLowerCase();
  const text = (desc + ' ' + (d.extract || '').slice(0, 320)).toLowerCase();
  const nonBioRe = /\b(fighter aircraft|aircraft|airplane|aeroplane|helicopter|fighter jet|warplane|missile|automobile|sports car|motorcycle|video game|film|movie|television series|novel|song|album|band|musician|company|corporation|programming language|software|roller coaster|rollercoaster|brewery|beer|football|basketball|wrestler|politician|actor|singer)\b/i;
  if (nonBioRe.test(desc) || nonBioRe.test(text)) return false;
  const bioRe = /\b(species|genus|family|order|phylum|kingdom|organism|animal|mammal|bird|reptile|snake|amphibian|fish|insect|spider|arachnid|crustacean|mollusk|mollusc|plant|tree|flower|shrub|herb|fern|moss|fungus|fungi|mushroom|yeast|mold|mould|bacterium|bacteria|archaeon|archaea|virus|microorganism|microbe|protist|alga|algae|coral|venomous|carnivore|herbivore|omnivore|native to|endemic to|habitat|wild|flora|fauna|botanical|zoological)\b/i;
  return bioRe.test(text);
}

async function fetchWikiByExactTitle(title, requireBio = true) {
  if (!title) return null;
  try {
    const res = await fetch(`https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title.replace(/\s+/g, '_'))}`);
    if (!res.ok) return null;
    const d = await res.json();
    if (!d?.extract || d.type === 'disambiguation') return null;
    if (requireBio && !isBiologicalWikiData(d)) return null;
    return { title: d.title, extract: d.extract, image: d.thumbnail?.source || null, url: d.content_urls?.desktop?.page || null };
  } catch { return null; }
}

async function fetchWikiSummary(sciName, commonName = '', inatWikiUrl = '') {
  // 1. If iNaturalist already gave an exact verified Wikipedia URL, use that exact article title first!
  if (inatWikiUrl) {
    const m = inatWikiUrl.match(/\/wiki\/([^#?]+)/);
    if (m && m[1]) {
      const exact = await fetchWikiByExactTitle(decodeURIComponent(m[1]), false);
      if (exact) return exact;
    }
  }
  // 2. Try verified scientific name directly (binomial names are unambiguously biological)
  if (sciName) {
    const bySci = await fetchWikiByExactTitle(sciName, true);
    if (bySci) return bySci;
  }
  // 3. Try common name with strict biological verification
  if (commonName && commonName.toLowerCase() !== (sciName || '').toLowerCase()) {
    const byCom = await fetchWikiByExactTitle(commonName, true);
    if (byCom) return byCom;
  }
  return null;
}

// LIVE BIOACOUSTICS: iNaturalist Sounds + Wikimedia Commons Audio
async function fetchOrganismSounds(taxonId, sciName, commonName) {
  const tracks = [];
  const seenUrls = new Set();

  // 1. iNaturalist live field recordings
  if (taxonId) {
    try {
      const res = await fetch(`https://api.inaturalist.org/v1/observations?taxon_id=${taxonId}&sounds=true&quality_grade=research&per_page=8`);
      if (res.ok) {
        const data = await res.json();
        (data.results || []).forEach(obs => {
          (obs.sounds || []).forEach(snd => {
            const url = snd.file_url;
            if (url && !seenUrls.has(url) && /\.(mp3|wav|ogg|m4a|flac)/i.test(url)) {
              seenUrls.add(url);
              tracks.push({
                url,
                source: 'iNaturalist Field Recording',
                recordist: obs.user?.name || obs.user?.login || 'Citizen Scientist',
                place: obs.place_guess || 'Wild Habitat',
                obsUrl: obs.uri || ''
              });
            }
          });
        });
      }
    } catch {}
  }

  // 2. Wikimedia Commons Audio fallback/supplement
  if (tracks.length < 3 && (sciName || commonName)) {
    try {
      const q = `${sciName || commonName} filetype:audio`;
      const wmUrl = `https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrnamespace=6&gsrsearch=${encodeURIComponent(q)}&gsrlimit=5&prop=imageinfo&iiprop=url|mime|extmetadata&format=json&origin=*`;
      const res = await fetch(wmUrl);
      if (res.ok) {
        const data = await res.json();
        const pages = Object.values(data?.query?.pages || {});
        pages.forEach(p => {
          const info = p?.imageinfo?.[0];
          if (info?.url && /^audio\//i.test(info.mime || '') && !seenUrls.has(info.url)) {
            seenUrls.add(info.url);
            const artist = stripHtml(info.extmetadata?.Artist?.value || 'Wikimedia Commons');
            tracks.push({
              url: info.url,
              source: 'Wikimedia Commons Audio',
              recordist: artist.slice(0, 50) || 'Wikimedia Commons',
              place: (p.title || '').replace(/^File:/i, '').replace(/\.[^.]+$/, '').slice(0, 55),
              obsUrl: `https://commons.wikimedia.org/wiki/${encodeURIComponent(p.title || '')}`
            });
          }
        });
      }
    } catch {}
  }

  return tracks.slice(0, 5);
}

// Logical classification reasoning: determines whether an organism is an Animal, a Plant, or another biological group
function inferLogicalKingdom(inatTaxon, gbifData, ncbiData, sciName, commonName) {
  const iconic = (inatTaxon?.iconic_taxon_name || '').toLowerCase();
  const gbifKingdom = (gbifData?.kingdom || '').toLowerCase();
  const division = (ncbiData?.division || '').toLowerCase();
  const combinedName = `${sciName || ''} ${commonName || ''}`.toLowerCase();

  // Check explicit non-animal/non-plant microbial or fungal signals first
  if (/bacteria|viruses|phage|archaea|prokaryote/.test(division) || isMicrobeOrganism(sciName, division)) {
    if (/\b(saccharomyces|aspergillus|penicillium|candida|fungus|fungi|mold|mould|yeast)\b/i.test(combinedName)) {
      return {
        category: 'Microorganism (Microfungus)',
        isAnimal: false,
        isPlant: false,
        badgeLabel: 'Microfungus · Not an Animal or Plant',
        badgeClass: 'bg-amber-400/15 text-amber-200 border-amber-400/35',
        reason: `Logical check: ${sciName} is classified as a microscopic fungus/yeast rather than an animal or a plant.`
      };
    }
    return {
      category: 'Microorganism',
      isAnimal: false,
      isPlant: false,
      badgeLabel: 'Microorganism · Not an Animal or Plant',
      badgeClass: 'bg-sky-500/20 text-sky-200 border-sky-400/35',
      reason: `Logical check: ${sciName} is a microorganism (${ncbiData?.division || 'microbial lineage'}), distinct from multicellular animals and plants.`
    };
  }

  if (iconic === 'fungi' || /\b(amanita|boletus|agaricus|mushroom|fungi|fungus|lichen)\b/i.test(combinedName)) {
    return {
      category: 'Fungus',
      isAnimal: false,
      isPlant: false,
      badgeLabel: 'Fungus · Neither Animal nor Plant',
      badgeClass: 'bg-amber-400/15 text-amber-200 border-amber-400/35',
      reason: `Logical check: ${sciName} belongs to Kingdom Fungi—it absorbs nutrients rather than photosynthesizing like a plant or moving/ingesting like an animal.`
    };
  }

  // Check Animalia
  const isAnimalByIconic = ['mammalia', 'aves', 'reptilia', 'amphibia', 'actinopterygii', 'animalia', 'insecta', 'arachnida', 'mollusca'].includes(iconic);
  const isAnimalByGbif = gbifKingdom === 'animalia' || /\b(animals|vertebrates|invertebrates|arthropods|chordates)\b/.test(division);
  if (isAnimalByIconic || isAnimalByGbif) {
    const groupHint = iconic && iconic !== 'animalia' ? ` (${iconic})` : (gbifData?.className ? ` (${gbifData.className})` : '');
    return {
      category: 'Animal',
      isAnimal: true,
      isPlant: false,
      badgeLabel: 'Animal (Kingdom Animalia)',
      badgeClass: 'bg-emerald-500/20 text-emerald-200 border-emerald-400/40',
      reason: `Logical check: ${commonName} (${sciName}) is an ANIMAL${groupHint}—verified in ${gbifKingdom === 'animalia' ? 'GBIF Animalia' : 'biological taxonomy'} as a multicellular heterotrophic organism, not a plant.`
    };
  }

  // Check Plantae
  const isPlantByIconic = iconic === 'plantae';
  const isPlantByGbif = gbifKingdom === 'plantae' || /\b(plants and fungi|plants)\b/.test(division);
  if (isPlantByIconic || isPlantByGbif) {
    const groupHint = gbifData?.className ? ` (${gbifData.className})` : '';
    return {
      category: 'Plant',
      isAnimal: false,
      isPlant: true,
      badgeLabel: 'Plant (Kingdom Plantae)',
      badgeClass: 'bg-lime-500/20 text-lime-200 border-lime-400/40',
      reason: `Logical check: ${commonName} (${sciName}) is a PLANT${groupHint}—verified as a botanical/photosynthetic organism in Kingdom Plantae, not an animal.`
    };
  }

  // Fallback logical check on description/name
  return {
    category: 'Living Organism',
    isAnimal: false,
    isPlant: false,
    badgeLabel: 'Verified Organism',
    badgeClass: 'bg-teal-500/20 text-teal-200 border-teal-400/35',
    reason: `Logical check: ${sciName} is a verified biological organism; check its taxonomy and molecular links below for kingdom details.`
  };
}

// Unified single-organism resolver (strictly rank-free + GBIF Animalia/Plantae + biology-verified + spell-check recovery)
async function resolveSingleOrganism(query) {
  let activeQuery = (query || '').trim();
  let correctedFrom = null;

  let [inatList, ncbiInitial, gbifInitial] = await Promise.all([
    fetchINatTaxa(activeQuery, 10),
    fetchNcbiTaxon(activeQuery),
    fetchGbifAnimalOrPlant(activeQuery)
  ]);

  const topInitialScore = inatList.length
    ? Math.max(...inatList.map(t => scoreNameMatch(activeQuery, t)))
    : 0;

  // If no biological database matched OR the match is only a weak substring (e.g. typo "tigar" or "king kobra"), run automatic biological spell-check!
  if ((!inatList.length && !ncbiInitial && !gbifInitial) || (topInitialScore < 720 && activeQuery.length >= 4)) {
    const [ncbiSug, wikiSug] = await Promise.all([
      fetchNcbiSpellSuggestion(activeQuery),
      fetchWikiSpellSuggestion(activeQuery)
    ]);
    const candidates = [
      ...buildPhoneticVariants(activeQuery),
      ...(ncbiSug ? [ncbiSug] : []),
      ...(wikiSug ? [wikiSug] : [])
    ].filter((v, i, arr) => v && arr.indexOf(v) === i);

    for (const cand of candidates) {
      const [cInat, cNcbi, cGbif] = await Promise.all([
        fetchINatTaxa(cand, 10),
        fetchNcbiTaxon(cand),
        fetchGbifAnimalOrPlant(cand)
      ]);
      if (cInat.length || cNcbi || cGbif) {
        inatList = cInat;
        ncbiInitial = cNcbi;
        gbifInitial = cGbif;
        correctedFrom = activeQuery;
        activeQuery = cand;
        break;
      }
    }
  }

  const rankedByName = [...inatList].sort((a, b) => scoreNameMatch(activeQuery, b) - scoreNameMatch(activeQuery, a));
  const bestInat = rankedByName[0] || null;
  const alternatives = rankedByName.slice(1, 5);

  // STRICT BIOLOGY GATE: Must exist in iNaturalist, NCBI, or GBIF (Animalia/Plantae) — never show non-biological articles
  const found = Boolean(bestInat || ncbiInitial || gbifInitial);
  if (!found) {
    return {
      found: false,
      query,
      correctedFrom: null,
      id: null,
      scientificName: query,
      commonName: query,
      description: '',
      photos: [],
      observations: 0,
      status: null,
      wikiUrl: null,
      ncbi: null,
      gbif: null,
      ncbiUrls: buildNcbiUrls(query, null),
      isMicrobe: false,
      alternatives: []
    };
  }

  const sciName = bestInat?.name || gbifInitial?.scientificName || ncbiInitial?.scientificName || activeQuery;
  const commonName = bestInat?.preferred_common_name || ncbiInitial?.commonName || sciName;

  let [ncbi, gbif] = await Promise.all([
    ncbiInitial ? Promise.resolve(ncbiInitial) : fetchNcbiTaxon(sciName),
    gbifInitial ? Promise.resolve(gbifInitial) : fetchGbifAnimalOrPlant(sciName)
  ]);

  // Wikipedia is strictly used to enrich the verified biological organism
  let description = stripHtml(bestInat?.wikipedia_summary || '');
  let wiki = null;
  if (!description || description.length < 40) {
    wiki = await fetchWikiSummary(sciName, commonName, bestInat?.wikipedia_url || '');
    if (wiki?.extract) description = wiki.extract;
  }

  if (!description) {
    const obs = bestInat?.observations_count
      ? `It has ${bestInat.observations_count.toLocaleString()} verified global observations recorded on iNaturalist.`
      : 'It is indexed in the NCBI Taxonomy molecular database.';
    const div = ncbi?.division ? ` Biological division: ${ncbi.division}.` : '';
    description = `${commonName} (${sciName}) is a documented living organism.${div} ${obs}`;
  }

  const photos = [];
  if (bestInat?.default_photo?.medium_url) {
    photos.push(bestInat.default_photo.medium_url.replace('medium.', 'large.'));
  }
  if (bestInat?.taxon_photos?.length) {
    bestInat.taxon_photos.slice(0, 4).forEach(tp => {
      const u = tp?.photo?.large_url || tp?.photo?.medium_url;
      if (u && !photos.includes(u)) photos.push(u);
    });
  }
  if (!photos.length && wiki?.image) photos.push(wiki.image);

  const logicalKingdom = inferLogicalKingdom(bestInat, gbif, ncbi, sciName, commonName);

  return {
    found: true,
    query: activeQuery,
    correctedFrom,
    id: bestInat?.id || null,
    scientificName: sciName,
    commonName,
    description,
    photos,
    observations: bestInat?.observations_count || 0,
    status: bestInat?.conservation_status?.status_name || null,
    wikiUrl: bestInat?.wikipedia_url || wiki?.url || null,
    ncbi,
    gbif,
    logicalKingdom,
    ncbiUrls: buildNcbiUrls(sciName, ncbi?.taxId),
    isMicrobe: isMicrobeOrganism(sciName, ncbi?.division),
    alternatives
  };
}

// Fetch recent scientific papers for a topic or organism via Europe PMC
async function fetchLatestPapersForTopic(topicQuery, size = 4) {
  if (!topicQuery) return [];
  try {
    const rawQ = `("${topicQuery}" OR ${topicQuery}) AND (discovery OR genome OR ecology OR microbiology OR conservation) SORT_DATE:y`;
    const res = await fetch(`https://www.ebi.ac.uk/europepmc/webservices/rest/search?query=${encodeURIComponent(rawQ)}&format=json&resultType=core&pageSize=${size}`);
    if (!res.ok) return [];
    const data = await res.json();
    return (data?.resultList?.result || []).map(art => ({
      title: stripHtml(art.title || 'Untitled Paper'),
      journal: art.journalTitle || 'Journal',
      date: art.firstPublicationDate || art.pubYear || 'Recent',
      url: art.pmid ? `https://pubmed.ncbi.nlm.nih.gov/${art.pmid}/` : `https://europepmc.org/search?query=${encodeURIComponent(stripHtml(art.title || topicQuery))}`
    }));
  } catch {
    return [];
  }
}

// Call Gemini API with optional Google Search grounding for up-to-date information
async function callGeminiWithLatestSearch(userPrompt, liveContext, useSearchGrounding = true, modelName = 'gemini-3.8-flash') {
  if (!geminiApiKey) return { text: '', sources: [], error: '' };
  const chosenModel = (modelName || localStorage.getItem('tattva_gemini_model') || 'gemini-3.8-flash').trim();
  const body = {
    contents: [{
      parts: [{
        text: `You are Tattva AI, a biodiversity, microbiology, and bioinformatics assistant. Never output numbered rank lists for organisms. Clearly state whether an organism is an animal, plant, microorganism, or fungus when relevant, and include the latest facts and recent developments grounded in the provided database context and web search.\n\nLive Database Context:\n${liveContext}\n\nQuestion: ${userPrompt}`
      }]
    }]
  };
  if (useSearchGrounding) {
    body.tools = [{ google_search: {} }];
  }

  try {
    const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(chosenModel)}:generateContent`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': geminiApiKey
      },
      body: JSON.stringify(body)
    });
    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      return { text: '', sources: [], error: errData?.error?.message || `HTTP ${res.status}` };
    }
    const data = await res.json();
    const cand = data?.candidates?.[0];
    const text = cand?.content?.parts?.[0]?.text || '';
    const chunks = cand?.groundingMetadata?.groundingChunks || [];
    const sources = chunks
      .map(c => c?.web)
      .filter(w => w?.uri)
      .slice(0, 4)
      .map(w => ({ title: w.title || 'Web Source', url: w.uri }));
    return { text, sources, error: '' };
  } catch (e) {
    return { text: '', sources: [], error: e.message || 'Network error' };
  }
}
