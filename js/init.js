// INIT
// =========================================================================
renderNotebook();
renderSmartSenseSupport();
updateNavHighlight();
updateAiBadges();
updateAiModeBadge();
const triviaEl = document.getElementById('trivia-text');
if (triviaEl) triviaEl.textContent = TRIVIA_LIST[0];
loadHomeNewsPreview();
