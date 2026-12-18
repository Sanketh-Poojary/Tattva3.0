// Tattva — State, Curated Microbe Reference Atlas & Constants
// =========================================================================
// STATE & CONSTANTS
// =========================================================================
let currentView = 'discover';
let activeMap = null;
let photoMap = null;
let acTimer = null;
let currentSpotlightData = null;
let compareSlots = { 1: null, 2: null };
let notebook = JSON.parse(localStorage.getItem('tattva_notebook_v3') || '[]');
let geminiApiKey = localStorage.getItem('tattva_gemini_key') || '';

// Ambient Audio
let audioCtx = null;
let audioRunning = false;
let audioNodes = [];

// Voice of the Organism Audio Player State
let activeBioAudio = null;

// Photo ID State
let currentPhotoBase64 = null;
let cameraStream = null;
let cameraFacing = 'environment';
let mobilenetModelPromise = null;

// Daily News State
let newsLoaded = false;
let currentNewsTab = 'papers';

const TRIVIA_LIST = [
  "Ginkgo biloba is the sole surviving member of an ancient botanical lineage that thrived over 200 million years ago.",
  "Escherichia coli K-12 has a circular chromosome of roughly 4.6 million base pairs and ~4,300 genes in NCBI GenBank.",
  "Humpback whale songs can travel hundreds of kilometers underwater and evolve culturally across entire ocean basins.",
  "Thermus aquaticus, discovered in Yellowstone hot springs, gave molecular biology Taq polymerase for PCR.",
  "Common Nightingales can memorize and perform over 200 distinct acoustic song types during spring nights."
];
let triviaIdx = 0;

const CURATED_MICROBES = [
  { name: "Escherichia coli", cat: "Bacteria", gram: "Gram-negative rod", bio: "Model enteric bacterium foundational to genetics and recombinant DNA.", taxId: "562" },
  { name: "Bacillus subtilis", cat: "Bacteria", gram: "Gram-positive rod", bio: "Spore-forming soil bacterium widely used as a Gram-positive model.", taxId: "1423" },
  { name: "Staphylococcus aureus", cat: "Bacteria", gram: "Gram-positive coccus", bio: "Opportunistic skin and respiratory bacterium studied for antibiotic resistance.", taxId: "1280" },
  { name: "Pseudomonas aeruginosa", cat: "Bacteria", gram: "Gram-negative rod", bio: "Metabolically versatile environmental bacterium known for biofilm formation.", taxId: "287" },
  { name: "Mycobacterium tuberculosis", cat: "Bacteria", gram: "Acid-fast bacillus", bio: "Mycolic-acid walled pathogen responsible for tuberculosis worldwide.", taxId: "1773" },
  { name: "Lactobacillus acidophilus", cat: "Bacteria", gram: "Gram-positive rod", bio: "Beneficial lactic-acid fermenter common in gut microbiota and probiotics.", taxId: "1579" },
  { name: "Thermus aquaticus", cat: "Bacteria", gram: "Thermophile", bio: "Heat-loving bacterium whose Taq polymerase powers modern PCR.", taxId: "271" },
  { name: "Methanocaldococcus jannaschii", cat: "Archaea", gram: "Hyperthermophile", bio: "Deep-sea hydrothermal vent methanogen; first archaeon fully sequenced.", taxId: "2190" },
  { name: "Halobacterium salinarum", cat: "Archaea", gram: "Extreme halophile", bio: "Salt-loving archaeon producing light-driven proton pump bacteriorhodopsin.", taxId: "2242" },
  { name: "Severe acute respiratory syndrome coronavirus 2", cat: "Viruses", gram: "ssRNA(+) virus", bio: "Betacoronavirus extensively tracked through global genomic surveillance.", taxId: "2697049" },
  { name: "Escherichia virus T4", cat: "Viruses", gram: "dsDNA phage", bio: "Classic bacteriophage that helped establish the triplet genetic code.", taxId: "10665" },
  { name: "Saccharomyces cerevisiae", cat: "Microfungi", gram: "Budding yeast", bio: "Premier eukaryotic model organism in genomics, baking, and fermentation.", taxId: "4932" },
  { name: "Aspergillus niger", cat: "Microfungi", gram: "Filamentous fungus", bio: "Industrial workhorse fungus for citric acid and enzyme biotechnology.", taxId: "5061" },
  { name: "Penicillium chrysogenum", cat: "Microfungi", gram: "Filamentous fungus", bio: "Mold famous for natural biosynthesis of beta-lactam antibiotic penicillin.", taxId: "5076" },
  { name: "Plasmodium falciparum", cat: "Protists", gram: "Apicomplexan", bio: "Mosquito-borne protozoan parasite causing severe human malaria.", taxId: "5833" },
  { name: "Chlamydomonas reinhardtii", cat: "Protists", gram: "Green microalga", bio: "Biflagellate photosynthetic model for cilia biology and optogenetics.", taxId: "3055" }
];

let currentMode = 'search'; // 'search' | 'ai'
