/* ============================================================================
   app.js — Logique principale du Générateur de CV commercial
   ----------------------------------------------------------------------------
   - Import CV (PDF via pdf.js OU texte collé)
   - Extraction KPI / verbes / compétences (regex)
   - Détection de la famille de poste + matching ATS (score %)
   - Suggestions de reformulation & conseils chiffrage
   - Éditeur visuel + aperçu live (Formats A / B / C)
   - Export PDF ATS-friendly via pdfmake
   - (Optionnel) Suggestions enrichies via OpenAI si clé fournie
   ========================================================================== */

(function () {
  'use strict';

  const T = window.CV_TEMPLATES;
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  /* ------------------------------------------------------------------ */
  /* État applicatif                                                     */
  /* ------------------------------------------------------------------ */
  const state = {
    rawCV: '',                 // texte brut du CV importé
    cv: blankCV(),             // modèle de données structuré
    targetTitle: '',           // intitulé du poste visé
    offerText: '',             // contenu de l'offre
    family: null,              // famille de poste détectée
    analysis: null,            // résultat du matching
    detectedKPIs: [],          // KPI détectés (avec cases à cocher)
    format: 'A',               // format de CV sélectionné
    accent: '#1A3C6E',         // couleur d'accent
    showPhoto: false,
    darkMode: false,
  };

  function blankCV() {
    return {
      fullName: '', title: '', email: '', phone: '', location: '',
      linkedin: '', photo: '', summary: '',
      experiences: [],   // {poste, entreprise, lieu, debut, fin, bullets:[]}
      formations: [],    // {diplome, ecole, date}
      competences: [],   // {nom, niveau(0-100)}
      langues: [],       // {nom, niveau}
      outils: [],        // [string]
      certifications: [],// [string]
    };
  }

  /* ================================================================== */
  /* PARSING DU CV                                                       */
  /* ================================================================== */

  // En-têtes de section reconnus (FR/EN), insensible à la casse
  const SECTION_PATTERNS = {
    summary: /^(r[ée]sum[ée](\s+professionnel)?|profil|accroche|about|summary|à propos)\b/i,
    experiences: /^(exp[ée]riences?(\s+professionnelles?)?|parcours|work experience|employment)\b/i,
    formations: /^(formations?|dipl[ôo]mes?|education|[ée]tudes|scolarit[ée])\b/i,
    competences: /^(comp[ée]tences?|skills|savoir-faire|expertises?)\b/i,
    langues: /^(langues?|languages?)\b/i,
    outils: /^(outils?|logiciels?|tools|software|technologies?)\b/i,
    certifications: /^(certifications?|certificats?|habilitations?)\b/i,
  };

  function parseCV(raw) {
    const cv = blankCV();
    const text = (raw || '').replace(/\r/g, '');
    const lines = text.split('\n').map((l) => l.trim());

    // --- Contact (regex robustes) ---
    const email = text.match(/[\w.+-]+@[\w-]+\.[\w.-]+/);
    if (email) cv.email = email[0];
    const phone = text.match(/(?:\+?\d{1,3}[\s.-]?)?(?:\(?\d{1,4}\)?[\s.-]?){2,5}\d{2,4}/g);
    if (phone) {
      const best = phone.map((p) => p.replace(/[^\d+]/g, '')).filter((p) => p.length >= 9)[0];
      if (best) cv.phone = best;
    }
    const linkedin = text.match(/(?:linkedin\.com\/in\/|linkedin\s*:?\s*)([\w-]+)/i);
    if (linkedin) cv.linkedin = 'linkedin.com/in/' + linkedin[1];

    // --- Nom + titre : on prend les 1ères lignes non vides ---
    const firstLines = lines.filter((l) => l.length > 0).slice(0, 6);
    if (firstLines.length) {
      // Le nom = 1ère ligne sans @, sans chiffre dominant, courte
      const nameLine = firstLines.find((l) =>
        !l.includes('@') && !/\d{4}/.test(l) && l.split(' ').length <= 5 && l.length < 45);
      if (nameLine) cv.fullName = clean(nameLine);
      // Le titre = ligne suivante plausible
      const idx = firstLines.indexOf(nameLine);
      if (idx >= 0 && firstLines[idx + 1] && !firstLines[idx + 1].includes('@')) {
        cv.title = clean(firstLines[idx + 1]);
      }
    }
    // Localisation (ville approximative)
    const loc = text.match(/\b(\d{5})\s+([A-ZÀ-Ÿ][a-zà-ÿ-]+)/);
    if (loc) cv.location = loc[2];

    // --- Découpage en sections ---
    const sections = splitSections(lines);

    if (sections.summary) cv.summary = sections.summary.join(' ').trim();

    if (sections.experiences) cv.experiences = parseExperiences(sections.experiences);

    if (sections.formations) {
      cv.formations = chunkBlocks(sections.formations).map((b) => {
        const date = (b.join(' ').match(/(\d{2}\/\d{4}|\d{4})(\s*[-–]\s*(\d{2}\/\d{4}|\d{4}|présent|aujourd'hui))?/i) || [''])[0];
        return { diplome: clean(b[0] || ''), ecole: clean(b[1] || ''), date: date };
      }).filter((f) => f.diplome);
    }

    if (sections.competences) {
      cv.competences = splitItems(sections.competences).slice(0, 12)
        .map((nom) => ({ nom: clean(nom), niveau: 80 }));
    }
    if (sections.langues) {
      cv.langues = splitItems(sections.langues).slice(0, 6).map((l) => {
        const niveau = (l.match(/(natif|courant|bilingue|c2|c1|professionnel|b2|interm[ée]diaire|b1|notions|a2|a1|scolaire)/i) || ['Courant'])[0];
        const nom = clean(l.replace(/[:–-].*$/, ''));
        return { nom: nom || clean(l), niveau: cap(niveau) };
      }).filter((l) => l.nom);
    }
    if (sections.outils) cv.outils = splitItems(sections.outils).map(clean).slice(0, 16);
    if (sections.certifications) cv.certifications = splitItems(sections.certifications).map(clean).slice(0, 8);

    // Fallback : si aucune expérience détectée, on met tout le corps en "summary"
    if (!cv.experiences.length && !cv.summary && text.length > 40) {
      cv.summary = text.slice(0, 400).trim();
    }
    return cv;
  }

  function splitSections(lines) {
    const out = {};
    let current = null;
    for (const line of lines) {
      let matched = null;
      for (const key in SECTION_PATTERNS) {
        if (SECTION_PATTERNS[key].test(line) && line.length < 40) { matched = key; break; }
      }
      if (matched) { current = matched; out[current] = out[current] || []; continue; }
      if (current && line) out[current].push(line);
    }
    return out;
  }

  function parseExperiences(lines) {
    return chunkBlocks(lines).map((block) => {
      const header = block[0] || '';
      const dateMatch = block.join(' ').match(/(\d{2}\/\d{4}|\d{4})\s*[-–à]\s*(\d{2}\/\d{4}|\d{4}|présent|aujourd'hui|en cours)/i);
      // Poste | Entreprise : on tente un split sur séparateurs
      const parts = header.split(/\s*[|•–\-–—]\s*|\s+chez\s+|\s+@\s+/i).filter(Boolean);
      const bullets = block.slice(1)
        .filter((l) => /^[•\-*▪◦·]/.test(l) || l.length > 30)
        .map((l) => clean(l.replace(/^[•\-*▪◦·]\s*/, '')))
        .filter((l) => l.length > 3);
      return {
        poste: clean(parts[0] || header),
        entreprise: clean(parts[1] || ''),
        lieu: '',
        debut: dateMatch ? normDate(dateMatch[1]) : '',
        fin: dateMatch ? normDate(dateMatch[2]) : '',
        bullets: bullets.length ? bullets : (block.slice(1).map(clean).filter(Boolean)),
      };
    }).filter((e) => e.poste);
  }

  // Regroupe des lignes en blocs (séparés par lignes vides ou nouvelle date)
  function chunkBlocks(lines) {
    const blocks = [];
    let cur = [];
    for (const l of lines) {
      const startsNew = /(\d{2}\/\d{4}|\b\d{4}\b)/.test(l) && cur.length > 1 && !/^[•\-*▪◦·]/.test(l);
      if (!l) { if (cur.length) { blocks.push(cur); cur = []; } continue; }
      if (startsNew) { if (cur.length) blocks.push(cur); cur = [l]; }
      else cur.push(l);
    }
    if (cur.length) blocks.push(cur);
    return blocks;
  }

  function splitItems(lines) {
    return lines.join('\n').split(/[\n,;•·|]/).map((s) => s.trim()).filter(Boolean);
  }
  const clean = (s) => (s || '').replace(/\s+/g, ' ').replace(/^[•\-*▪◦·:\s]+/, '').trim();
  const cap = (s) => s ? s.charAt(0).toUpperCase() + s.slice(1).toLowerCase() : s;
  function normDate(d) {
    if (!d) return '';
    if (/présent|aujourd|en cours/i.test(d)) return "Aujourd'hui";
    if (/^\d{4}$/.test(d)) return '01/' + d; // AAAA -> 01/AAAA (format MM/AAAA)
    return d;
  }

  /* ================================================================== */
  /* EXTRACTION KPI / VERBES / COMPÉTENCES                               */
  /* ================================================================== */

  function extractKPIs(text) {
    const found = new Set();
    const patterns = [
      /[+\-]?\d[\d\s.,]*\s?%/g,                         // pourcentages
      /\d[\d\s.,]*\s?(?:k€|K€|M€|€|euros?)/gi,          // montants
      /\b(?:[ée]quipe de|manag\w* de|encadr\w* de)\s+\d+/gi,
      /\b\d+\s+(?:commerciaux|collaborateurs|personnes|points de vente|pdv|clients|comptes|revendeurs|partenaires|magasins)/gi,
      /\bx?\s?\d+\s+(?:contrats?|deals?|leads?|références?)/gi,
    ];
    patterns.forEach((re) => {
      let m;
      while ((m = re.exec(text)) !== null) found.add(m[0].replace(/\s+/g, ' ').trim());
    });
    return Array.from(found);
  }

  // Détecte les bullets qui parlent d'équipe/CA SANS chiffre -> conseil
  function adviceFromCV(cv) {
    const tips = [];
    const allBullets = cv.experiences.flatMap((e) => e.bullets);
    const noNumber = (s) => !/\d/.test(s);
    allBullets.forEach((b) => {
      if (/(g[ée]r\w*|manag\w*|encadr\w*|anim\w*)\s+(une?\s+)?[ée]quipe/i.test(b) && noNumber(b)) {
        tips.push('💡 « ' + truncate(b, 50) + ' » → précisez le nombre de personnes managées et le CA géré.');
      }
      if (/(chiffre d'affaires|\bca\b|portefeuille)/i.test(b) && noNumber(b)) {
        tips.push('💡 « ' + truncate(b, 50) + ' » → ajoutez un montant (€ / k€ / M€).');
      }
      if (/(croissance|augment\w*|progress\w*|d[ée]velopp\w*)/i.test(b) && noNumber(b)) {
        tips.push('💡 « ' + truncate(b, 50) + ' » → quantifiez la progression en %.');
      }
    });
    if (state.family) state.family.advice.forEach((a) => tips.push('🎯 ' + a));
    return Array.from(new Set(tips)).slice(0, 8);
  }
  const truncate = (s, n) => s.length > n ? s.slice(0, n) + '…' : s;

  /* ================================================================== */
  /* DÉTECTION FAMILLE + MATCHING ATS                                   */
  /* ================================================================== */

  function detectFamily(title, offer) {
    const hay = (title + ' ' + offer).toLowerCase();
    let best = null, bestScore = 0;
    T.JOB_FAMILIES.forEach((fam) => {
      let score = 0;
      fam.aliases.forEach((a) => { if (hay.includes(a)) score += a.length * 3; });
      fam.keywords.forEach((k) => { if (hay.includes(k.toLowerCase())) score += 1; });
      if (score > bestScore) { bestScore = score; best = fam; }
    });
    return best || T.JOB_FAMILIES[1]; // défaut : Sales Manager
  }

  function tokenize(text) {
    return (text.toLowerCase().match(/[a-zà-ÿ0-9][a-zà-ÿ0-9'’-]{2,}/gi) || [])
      .map((w) => w.replace(/['’]/g, "'"))
      .filter((w) => !T.STOPWORDS.has(w));
  }

  // Mots-clés "importants" de l'offre = fréquence + présence dans family.keywords
  function offerKeywords(offer, family) {
    const tokens = tokenize(offer);
    const freq = {};
    tokens.forEach((t) => { freq[t] = (freq[t] || 0) + 1; });
    const famSet = new Set(family.keywords.flatMap((k) => tokenize(k)));
    const scored = Object.keys(freq).map((w) => ({
      word: w,
      weight: freq[w] + (famSet.has(w) ? 4 : 0),
    }));
    // garde le top + tous les family keywords présents dans l'offre
    return scored.filter((s) => s.weight >= 2 || famSet.has(s.word))
      .sort((a, b) => b.weight - a.weight)
      .slice(0, 30)
      .map((s) => s.word);
  }

  function analyze() {
    const family = state.family;
    const cvText = cvToPlainText(state.cv).toLowerCase();
    const cvTokens = new Set(tokenize(cvText));
    const keywords = offerKeywords(state.offerText, family);

    const present = [];
    const missing = [];
    keywords.forEach((kw) => {
      // match direct ou racine (5 1ers caractères) pour tolérer les flexions
      const root = kw.slice(0, Math.max(5, kw.length - 2));
      const hit = cvTokens.has(kw) || [...cvTokens].some((t) => t.startsWith(root));
      (hit ? present : missing).push(kw);
    });
    const score = keywords.length ? Math.round((present.length / keywords.length) * 100) : 0;

    return {
      score,
      total: keywords.length,
      present,
      missing: missing.slice(0, 12),
      keywords,
    };
  }

  function cvToPlainText(cv) {
    return [
      cv.fullName, cv.title, cv.summary,
      ...cv.experiences.flatMap((e) => [e.poste, e.entreprise, ...e.bullets]),
      ...cv.formations.flatMap((f) => [f.diplome, f.ecole]),
      ...cv.competences.map((c) => c.nom),
      ...cv.langues.map((l) => l.nom),
      ...cv.outils, ...cv.certifications,
    ].join(' ');
  }

  /* ================================================================== */
  /* SUGGESTIONS DE REFORMULATION                                        */
  /* ================================================================== */

  function reformulationSuggestions() {
    if (!state.family) return [];
    return state.family.bullets.map((tpl) => ({
      template: tpl,
      family: state.family.label,
    }));
  }

  // Enrichit l'accroche pro avec les mots-clés manquants + famille
  function buildSummary() {
    const fam = state.family;
    const cv = state.cv;
    const yrs = estimateYears(cv);
    const kw = (state.analysis ? state.analysis.missing.concat(state.analysis.present) : [])
      .slice(0, 6).join(', ');
    const base = cv.summary && cv.summary.length > 30 ? cv.summary : '';
    const role = state.targetTitle || (fam ? fam.label.split(' / ')[0] : 'Commercial');
    const generated = `${role} fort de ${yrs}+ ans d'expérience commerciale. ` +
      `Spécialisé en ${fam ? fam.skills.slice(0, 3).join(', ').toLowerCase() : 'développement commercial'}. ` +
      `Orienté résultats et atteinte des objectifs.${kw ? ' Compétences clés : ' + kw + '.' : ''}`;
    return base || generated;
  }

  function estimateYears(cv) {
    const years = [];
    cv.experiences.forEach((e) => {
      const d = (e.debut || '').match(/\d{4}/);
      if (d) years.push(parseInt(d[0], 10));
    });
    if (!years.length) return 5;
    return Math.max(3, new Date().getFullYear() - Math.min(...years));
  }

  /* ================================================================== */
  /* NAVIGATION ENTRE ÉTAPES                                             */
  /* ================================================================== */

  function goStep(n) {
    $$('.step').forEach((s) => s.classList.toggle('active', +s.dataset.step === n));
    $$('.progress-step').forEach((s) => {
      const sn = +s.dataset.step;
      s.classList.toggle('done', sn < n);
      s.classList.toggle('current', sn === n);
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  /* ================================================================== */
  /* INIT + ÉVÉNEMENTS                                                   */
  /* ================================================================== */

  function init() {
    // pdf.js worker
    if (window.pdfjsLib) {
      pdfjsLib.GlobalWorkerOptions.workerSrc =
        'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
    }
    setupImport();
    setupTargetStep();
    setupResultStep();
    setupExportStep();
    setupThemeAndAccent();
    populateFamilyDatalist();
  }

  /* ---------- ÉTAPE 1 : Import ---------- */
  function setupImport() {
    const drop = $('#dropzone');
    const fileInput = $('#fileInput');
    const textarea = $('#cvText');

    ['dragenter', 'dragover'].forEach((ev) =>
      drop.addEventListener(ev, (e) => { e.preventDefault(); drop.classList.add('drag'); }));
    ['dragleave', 'drop'].forEach((ev) =>
      drop.addEventListener(ev, (e) => { e.preventDefault(); drop.classList.remove('drag'); }));
    drop.addEventListener('drop', (e) => handleFile(e.dataTransfer.files[0]));
    drop.addEventListener('click', () => fileInput.click());
    fileInput.addEventListener('change', (e) => handleFile(e.target.files[0]));

    $('#btnAnalyzeCV').addEventListener('click', () => {
      const txt = textarea.value.trim();
      if (txt) state.rawCV = txt;
      if (!state.rawCV) { toast('Importez un PDF ou collez votre CV en texte.', true); return; }
      state.cv = parseCV(state.rawCV);
      state.detectedKPIs = extractKPIs(state.rawCV);
      toast('CV analysé ✓ — ' + state.cv.experiences.length + ' expérience(s) détectée(s)');
      goStep(2);
    });
  }

  async function handleFile(file) {
    if (!file) return;
    if (file.type === 'application/pdf' || /\.pdf$/i.test(file.name)) {
      toast('Lecture du PDF…');
      try {
        state.rawCV = await readPDF(file);
        $('#cvText').value = state.rawCV;
        $('#dropStatus').textContent = '✓ ' + file.name + ' importé (' + state.rawCV.length + ' caractères)';
      } catch (e) {
        toast('Erreur lecture PDF : ' + e.message, true);
      }
    } else if (/\.(txt|md)$/i.test(file.name) || file.type.startsWith('text')) {
      state.rawCV = await file.text();
      $('#cvText').value = state.rawCV;
      $('#dropStatus').textContent = '✓ ' + file.name + ' importé';
    } else {
      toast('Format non supporté. Utilisez PDF ou collez le texte.', true);
    }
  }

  async function readPDF(file) {
    const buf = await file.arrayBuffer();
    const pdf = await pdfjsLib.getDocument({ data: buf }).promise;
    let out = '';
    for (let i = 1; i <= pdf.numPages; i++) {
      const page = await pdf.getPage(i);
      const content = await page.getTextContent();
      // Reconstitue les lignes en regroupant par position verticale
      let lastY = null, line = '';
      content.items.forEach((item) => {
        const y = item.transform[5];
        if (lastY !== null && Math.abs(y - lastY) > 3) { out += line.trim() + '\n'; line = ''; }
        line += item.str + ' ';
        lastY = y;
      });
      out += line.trim() + '\n\n';
    }
    return out.trim();
  }

  /* ---------- ÉTAPE 2 : Poste visé ---------- */
  function setupTargetStep() {
    $('#btnAdaptCV').addEventListener('click', () => {
      state.targetTitle = $('#targetTitle').value.trim();
      state.offerText = $('#offerText').value.trim();
      if (!state.targetTitle && !state.offerText) {
        toast('Indiquez au moins un intitulé de poste ou une offre.', true); return;
      }
      state.family = detectFamily(state.targetTitle, state.offerText);
      state.analysis = analyze();
      // accroche enrichie
      if (!state.cv.summary || state.cv.summary.length < 30) state.cv.summary = buildSummary();
      if (!state.cv.title) state.cv.title = state.targetTitle || state.family.label.split(' / ')[0];
      renderResult();
      goStep(3);
    });
    $('#backTo1').addEventListener('click', () => goStep(1));
  }

  function populateFamilyDatalist() {
    const dl = $('#familyList');
    dl.innerHTML = T.JOB_FAMILIES.map((f) => `<option value="${f.label}">`).join('');
  }

  /* ---------- ÉTAPE 3 : Résultat ---------- */
  function setupResultStep() {
    $('#backTo2').addEventListener('click', () => goStep(2));
    $('#btnToExport').addEventListener('click', () => { renderPreview(); goStep(4); });
  }

  function renderResult() {
    const a = state.analysis;
    // a) Résumé d'analyse
    $('#matchScore').textContent = a.score + '%';
    $('#matchBar').style.width = a.score + '%';
    $('#matchBar').style.background = a.score >= 75 ? '#1E9E5A' : a.score >= 50 ? '#E0A100' : '#D8472B';
    $('#detectedFamily').textContent = state.family.label;
    $('#matchSummary').textContent =
      `Correspondance détectée : ${a.score}% — ${a.missing.length} mot(s)-clé(s) ATS manquant(s) identifié(s).`;

    // Mots-clés manquants (chips cliquables -> ajout aux compétences)
    $('#missingKeywords').innerHTML = a.missing.length
      ? a.missing.map((k) => `<button class="chip chip-missing" data-kw="${k}">+ ${k}</button>`).join('')
      : '<span class="muted">Aucun mot-clé majeur manquant 🎉</span>';
    $$('#missingKeywords .chip').forEach((c) => c.addEventListener('click', () => {
      const kw = c.dataset.kw;
      if (!state.cv.competences.some((x) => x.nom.toLowerCase() === kw)) {
        state.cv.competences.push({ nom: cap(kw), niveau: 75 });
      }
      c.classList.add('added'); c.textContent = '✓ ' + kw;
      renderEditor();
    }));

    // b) KPI détectés (cases à cocher)
    const kpiBox = $('#kpiSuggestions');
    if (state.detectedKPIs.length) {
      kpiBox.innerHTML = state.detectedKPIs.map((k, i) =>
        `<label class="kpi-item"><input type="checkbox" data-kpi="${i}" checked> <span>${k}</span></label>`).join('');
    } else {
      kpiBox.innerHTML = '<p class="muted">Aucun chiffre détecté automatiquement. Pensez à en ajouter manuellement (voir conseils ci-dessous).</p>';
    }

    // Conseils chiffrage
    const tips = adviceFromCV(state.cv);
    $('#adviceList').innerHTML = tips.length
      ? tips.map((t) => `<li>${t}</li>`).join('')
      : '<li class="muted">Votre CV est déjà bien chiffré 👍</li>';

    // Templates de reformulation par famille
    $('#reformList').innerHTML = reformulationSuggestions().map((s) =>
      `<li><span class="tpl">${s.template}</span> <button class="mini-btn" data-tpl="${encodeURIComponent(s.template)}">Utiliser</button></li>`).join('');
    $$('#reformList .mini-btn').forEach((b) => b.addEventListener('click', () => {
      const tpl = decodeURIComponent(b.dataset.tpl);
      if (state.cv.experiences[0]) {
        state.cv.experiences[0].bullets.unshift(tpl);
        renderEditor(); renderPreview();
        toast('Template ajouté à la 1ʳᵉ expérience (à compléter)');
      } else toast('Ajoutez d\'abord une expérience.', true);
    }));

    renderEditor();
  }

  /* ---------- Éditeur visuel (formulaire éditable) ---------- */
  function renderEditor() {
    const cv = state.cv;
    const box = $('#editor');
    box.innerHTML = `
      <div class="grid2">
        ${field('Nom complet', 'fullName', cv.fullName)}
        ${field('Titre / Poste', 'title', cv.title)}
        ${field('Email', 'email', cv.email)}
        ${field('Téléphone', 'phone', cv.phone)}
        ${field('Localisation', 'location', cv.location)}
        ${field('LinkedIn', 'linkedin', cv.linkedin)}
      </div>
      <label class="lbl">Accroche professionnelle</label>
      <textarea class="inp" data-field="summary" rows="3">${esc(cv.summary)}</textarea>

      <h4 class="edit-h">Expériences <button class="mini-btn" id="addExp">+ Ajouter</button></h4>
      <div id="expEditor"></div>

      <h4 class="edit-h">Compétences <button class="mini-btn" id="addComp">+ Ajouter</button></h4>
      <div id="compEditor" class="tagwrap"></div>

      <div class="grid2">
        <div>
          <h4 class="edit-h">Langues</h4>
          <div id="langEditor"></div>
        </div>
        <div>
          <h4 class="edit-h">Outils & Certifications</h4>
          ${field('Outils (séparés par virgule)', 'outils', cv.outils.join(', '))}
          ${field('Certifications (séparées par virgule)', 'certifications', cv.certifications.join(', '))}
        </div>
      </div>
    `;
    // Champs simples
    $$('#editor [data-field]').forEach((el) => el.addEventListener('input', () => {
      const f = el.dataset.field;
      if (f === 'outils' || f === 'certifications') cv[f] = el.value.split(',').map((s) => s.trim()).filter(Boolean);
      else cv[f] = el.value;
      renderPreview();
    }));

    renderExpEditor();
    renderCompEditor();
    renderLangEditor();

    $('#addExp').addEventListener('click', () => {
      cv.experiences.push({ poste: '', entreprise: '', lieu: '', debut: '', fin: '', bullets: [''] });
      renderExpEditor(); renderPreview();
    });
    $('#addComp').addEventListener('click', () => {
      cv.competences.push({ nom: 'Nouvelle compétence', niveau: 70 });
      renderCompEditor(); renderPreview();
    });
  }

  function renderExpEditor() {
    const box = $('#expEditor');
    box.innerHTML = state.cv.experiences.map((e, i) => `
      <div class="exp-card" data-i="${i}">
        <div class="grid2">
          ${field('Poste', 'poste', e.poste, i)}
          ${field('Entreprise', 'entreprise', e.entreprise, i)}
          ${field('Début (MM/AAAA)', 'debut', e.debut, i)}
          ${field('Fin (MM/AAAA)', 'fin', e.fin, i)}
        </div>
        <label class="lbl">Missions / Résultats (une ligne = un bullet)</label>
        <textarea class="inp" data-exp-bullets="${i}" rows="${Math.max(3, e.bullets.length + 1)}">${esc(e.bullets.join('\n'))}</textarea>
        <button class="mini-btn danger" data-del-exp="${i}">Supprimer cette expérience</button>
      </div>`).join('') || '<p class="muted">Aucune expérience. Cliquez sur « + Ajouter ».</p>';

    $$('#expEditor [data-field]').forEach((el) => el.addEventListener('input', () => {
      state.cv.experiences[+el.dataset.i][el.dataset.field] = el.value;
      renderPreview();
    }));
    $$('#expEditor [data-exp-bullets]').forEach((el) => el.addEventListener('input', () => {
      state.cv.experiences[+el.dataset.expBullets].bullets = el.value.split('\n').map((s) => s.trim()).filter(Boolean);
      renderPreview();
    }));
    $$('#expEditor [data-del-exp]').forEach((b) => b.addEventListener('click', () => {
      state.cv.experiences.splice(+b.dataset.delExp, 1); renderExpEditor(); renderPreview();
    }));
  }

  function renderCompEditor() {
    const box = $('#compEditor');
    box.innerHTML = state.cv.competences.map((c, i) => `
      <div class="tag">
        <input class="tag-name" data-comp="${i}" value="${esc(c.nom)}">
        <input type="range" min="20" max="100" step="5" value="${c.niveau}" data-comp-lvl="${i}">
        <button class="tag-del" data-del-comp="${i}">×</button>
      </div>`).join('') || '<span class="muted">Aucune compétence.</span>';
    $$('#compEditor [data-comp]').forEach((el) => el.addEventListener('input', () => {
      state.cv.competences[+el.dataset.comp].nom = el.value; renderPreview();
    }));
    $$('#compEditor [data-comp-lvl]').forEach((el) => el.addEventListener('input', () => {
      state.cv.competences[+el.dataset.compLvl].niveau = +el.value; renderPreview();
    }));
    $$('#compEditor [data-del-comp]').forEach((b) => b.addEventListener('click', () => {
      state.cv.competences.splice(+b.dataset.delComp, 1); renderCompEditor(); renderPreview();
    }));
  }

  function renderLangEditor() {
    const box = $('#langEditor');
    if (!state.cv.langues.length) state.cv.langues.push({ nom: '', niveau: 'Courant' });
    box.innerHTML = state.cv.langues.map((l, i) => `
      <div class="lang-row">
        <input class="inp" data-lang="${i}" placeholder="Langue" value="${esc(l.nom)}">
        <input class="inp" data-lang-lvl="${i}" placeholder="Niveau" value="${esc(l.niveau)}">
        <button class="tag-del" data-del-lang="${i}">×</button>
      </div>`).join('') +
      '<button class="mini-btn" id="addLang">+ Langue</button>';
    $$('#langEditor [data-lang]').forEach((el) => el.addEventListener('input', () => {
      state.cv.langues[+el.dataset.lang].nom = el.value; renderPreview();
    }));
    $$('#langEditor [data-lang-lvl]').forEach((el) => el.addEventListener('input', () => {
      state.cv.langues[+el.dataset.langLvl].niveau = el.value; renderPreview();
    }));
    $$('#langEditor [data-del-lang]').forEach((b) => b.addEventListener('click', () => {
      state.cv.langues.splice(+b.dataset.delLang, 1); renderLangEditor(); renderPreview();
    }));
    $('#addLang').addEventListener('click', () => {
      state.cv.langues.push({ nom: '', niveau: 'Courant' }); renderLangEditor();
    });
  }

  /* ---------- ÉTAPE 4 : Format + Export ---------- */
  function setupExportStep() {
    $('#backTo3').addEventListener('click', () => goStep(3));
    $$('.format-card').forEach((card) => card.addEventListener('click', () => {
      $$('.format-card').forEach((c) => c.classList.remove('selected'));
      card.classList.add('selected');
      state.format = card.dataset.format;
      renderPreview();
    }));
    $('#togglePhoto').addEventListener('change', (e) => { state.showPhoto = e.target.checked; renderPreview(); });
    $('#photoInput').addEventListener('change', async (e) => {
      const f = e.target.files[0]; if (!f) return;
      state.cv.photo = await fileToDataURL(f); renderPreview();
    });
    $('#btnDownloadPDF').addEventListener('click', exportPDF);
    $('#btnPrint').addEventListener('click', () => window.print());
  }

  function setupThemeAndAccent() {
    const accentWrap = $('#accentColors');
    accentWrap.innerHTML = T.ACCENT_COLORS.map((c, i) =>
      `<button class="accent-dot ${i === 0 ? 'sel' : ''}" style="background:${c.value}" data-color="${c.value}" title="${c.label}"></button>`).join('');
    $$('.accent-dot').forEach((d) => d.addEventListener('click', () => {
      $$('.accent-dot').forEach((x) => x.classList.remove('sel'));
      d.classList.add('sel'); state.accent = d.dataset.color; renderPreview();
    }));
    $('#customAccent').addEventListener('input', (e) => { state.accent = e.target.value; renderPreview(); });
    $('#darkToggle').addEventListener('click', () => {
      state.darkMode = !state.darkMode;
      document.body.classList.toggle('dark', state.darkMode);
      $('#darkToggle').textContent = state.darkMode ? '☀️' : '🌙';
    });
  }

  /* ================================================================== */
  /* APERÇU HTML (Formats A / B / C)                                    */
  /* ================================================================== */

  function renderPreview() {
    const host = $('#cvPreview');
    if (!host) return;
    host.className = 'cv-doc format-' + state.format;
    host.style.setProperty('--accent', state.accent);
    host.innerHTML = state.format === 'A' ? tplDoubleColumn()
      : state.format === 'B' ? tplATSPure()
      : tplBlocks();
    // pagination indicative
    estimatePages(host);
  }

  function contactLine() {
    const c = state.cv;
    return [c.email, c.phone, c.location, c.linkedin].filter(Boolean);
  }

  function tplDoubleColumn() {
    const c = state.cv;
    const photo = state.showPhoto && c.photo
      ? `<img class="cv-photo" src="${c.photo}" alt="photo">` : '';
    return `
      <div class="dc-left">
        ${photo}
        <h2 class="dc-name">${esc(c.fullName)}</h2>
        <p class="dc-title">${esc(c.title)}</p>
        <div class="dc-block"><h3>Contact</h3>
          ${contactLine().map((x) => `<p>${esc(x)}</p>`).join('')}</div>
        ${c.competences.length ? `<div class="dc-block"><h3>Compétences</h3>
          ${c.competences.map((s) => `<div class="skill"><span>${esc(s.nom)}</span>
            <div class="bar"><i style="width:${s.niveau}%"></i></div></div>`).join('')}</div>` : ''}
        ${c.langues.length ? `<div class="dc-block"><h3>Langues</h3>
          ${c.langues.filter((l) => l.nom).map((l) => `<p>${esc(l.nom)} — ${esc(l.niveau)}</p>`).join('')}</div>` : ''}
        ${c.outils.length ? `<div class="dc-block"><h3>Outils</h3><p>${c.outils.map(esc).join(' · ')}</p></div>` : ''}
        ${c.certifications.length ? `<div class="dc-block"><h3>Certifications</h3>
          ${c.certifications.map((x) => `<p>${esc(x)}</p>`).join('')}</div>` : ''}
      </div>
      <div class="dc-right">
        ${c.summary ? `<div class="sec"><h3>Profil</h3><p>${esc(c.summary)}</p></div>` : ''}
        <div class="sec"><h3>Expériences professionnelles</h3>${expBlocks()}</div>
        ${c.formations.length ? `<div class="sec"><h3>Formations</h3>${formBlocks()}</div>` : ''}
      </div>`;
  }

  function tplATSPure() {
    const c = state.cv;
    return `
      <header class="ats-head">
        <h1>${esc(c.fullName)}</h1>
        <p class="ats-title">${esc(c.title)}</p>
        <p class="ats-contact">${contactLine().map(esc).join('  •  ')}</p>
      </header>
      ${c.summary ? `<section><h2>RÉSUMÉ PROFESSIONNEL</h2><p>${esc(c.summary)}</p></section>` : ''}
      <section><h2>EXPÉRIENCES PROFESSIONNELLES</h2>${expBlocks(true)}</section>
      ${c.formations.length ? `<section><h2>FORMATIONS</h2>
        ${c.formations.map((f) => `<p><strong>${esc(f.diplome)}</strong> — ${esc(f.ecole)} ${f.date ? '(' + esc(f.date) + ')' : ''}</p>`).join('')}</section>` : ''}
      <section><h2>COMPÉTENCES</h2><p>${c.competences.map((s) => esc(s.nom)).join(' • ')}</p></section>
      ${c.outils.length ? `<section><h2>OUTILS</h2><p>${c.outils.map(esc).join(' • ')}</p></section>` : ''}
      ${c.langues.length ? `<section><h2>LANGUES</h2><p>${c.langues.filter((l) => l.nom).map((l) => esc(l.nom) + ' (' + esc(l.niveau) + ')').join(' • ')}</p></section>` : ''}
      ${c.certifications.length ? `<section><h2>CERTIFICATIONS</h2><p>${c.certifications.map(esc).join(' • ')}</p></section>` : ''}`;
  }

  function tplBlocks() {
    const c = state.cv;
    const kpis = state.detectedKPIs.slice(0, 6);
    return `
      <header class="bl-head">
        <div>
          <h1>${esc(c.fullName)}</h1>
          <p class="bl-title">${esc(c.title)}</p>
        </div>
        <p class="bl-contact">${contactLine().map(esc).join('<br>')}</p>
      </header>
      ${kpis.length ? `<div class="bl-kpis"><h3>Chiffres clés</h3>
        <div class="kpi-row">${kpis.map((k) => `<span class="kpi-pill">${esc(k)}</span>`).join('')}</div></div>` : ''}
      ${c.summary ? `<div class="bl-card"><h3>Profil</h3><p>${esc(c.summary)}</p></div>` : ''}
      <h3 class="bl-sec">Expériences</h3>
      ${c.experiences.map((e) => `
        <div class="bl-card exp">
          <div class="bl-exp-head"><strong>${esc(e.poste)}</strong>
            <span>${esc(e.entreprise)}</span>
            <em>${esc(e.debut)}${e.fin ? ' – ' + esc(e.fin) : ''}</em></div>
          <ul>${e.bullets.map((b) => `<li>${esc(b)}</li>`).join('')}</ul>
        </div>`).join('')}
      <div class="grid2">
        ${c.competences.length ? `<div class="bl-card"><h3>Compétences</h3>
          <p>${c.competences.map((s) => esc(s.nom)).join(' • ')}</p></div>` : ''}
        ${c.formations.length ? `<div class="bl-card"><h3>Formations</h3>
          ${c.formations.map((f) => `<p><strong>${esc(f.diplome)}</strong><br>${esc(f.ecole)} ${f.date ? '· ' + esc(f.date) : ''}</p>`).join('')}</div>` : ''}
      </div>`;
  }

  function expBlocks(ats) {
    return state.cv.experiences.map((e) => `
      <div class="exp">
        <div class="exp-head">
          <strong>${esc(e.poste)}</strong>${e.entreprise ? ' — ' + esc(e.entreprise) : ''}
          <span class="exp-date">${esc(e.debut)}${e.fin ? ' – ' + esc(e.fin) : ''}</span>
        </div>
        <ul>${e.bullets.map((b) => `<li>${esc(b)}</li>`).join('')}</ul>
      </div>`).join('');
  }
  function formBlocks() {
    return state.cv.formations.map((f) =>
      `<div class="form-row"><strong>${esc(f.diplome)}</strong> — ${esc(f.ecole)}
        <span class="exp-date">${esc(f.date)}</span></div>`).join('');
  }

  function estimatePages(host) {
    const A4 = 1122; // ~ px hauteur A4 @96dpi
    const pages = Math.max(1, Math.ceil(host.scrollHeight / A4));
    const badge = $('#pageBadge');
    if (badge) {
      badge.textContent = pages + ' page' + (pages > 1 ? 's' : '') + ' A4';
      badge.className = 'page-badge ' + (pages > 2 ? 'warn' : 'ok');
      if (pages > 2) badge.textContent += ' ⚠︎ risque de débordement';
    }
  }

  /* ================================================================== */
  /* EXPORT PDF (pdfmake — texte sélectionnable, ATS-friendly)          */
  /* ================================================================== */

  function exportPDF() {
    if (!window.pdfMake) { toast('pdfmake non chargé.', true); return; }
    const def = state.format === 'A' ? pdfDoubleColumn()
      : state.format === 'B' ? pdfATS()
      : pdfBlocks();
    pdfMake.createPdf(def).download(fileName());
    toast('PDF généré ✓');
  }

  function fileName() {
    const c = state.cv;
    const parts = (c.fullName || 'CV').split(' ');
    const prenom = parts[0] || 'Prenom';
    const nom = parts.slice(1).join('_') || 'Nom';
    const poste = (state.targetTitle || (state.family ? state.family.label : 'Poste'))
      .split('/')[0].trim().replace(/\s+/g, '_').replace(/[^\wÀ-ÿ_]/g, '');
    const date = new Date().toISOString().slice(0, 10);
    return `CV_${prenom}_${nom}_${poste}_${date}.pdf`.replace(/_+/g, '_');
  }

  // Réglages A4 + marges (15mm h/b, 12mm g/d) — interligne 1.4
  const PAGE = {
    pageSize: 'A4',
    pageMargins: [34, 42, 34, 42], // 12mm≈34pt, 15mm≈42pt
    defaultStyle: { font: 'Roboto', fontSize: 9.5, lineHeight: 1.4, color: '#222' },
  };

  function pdfATS() {
    const c = state.cv;
    const content = [];
    content.push({ text: c.fullName || '', fontSize: 18, bold: true });
    if (c.title) content.push({ text: c.title, fontSize: 11, color: '#444', margin: [0, 1, 0, 2] });
    content.push({ text: contactLine().join('  •  '), fontSize: 9, color: '#555', margin: [0, 0, 0, 8] });

    const sec = (title) => ({ text: title, bold: true, fontSize: 11, margin: [0, 8, 0, 4],
      color: state.accent, decoration: 'underline' });

    if (c.summary) { content.push(sec('RÉSUMÉ PROFESSIONNEL')); content.push({ text: c.summary }); }
    content.push(sec('EXPÉRIENCES PROFESSIONNELLES'));
    c.experiences.forEach((e) => {
      content.push({ text: [{ text: e.poste, bold: true },
        e.entreprise ? { text: ' — ' + e.entreprise } : {},
        { text: '   ' + [e.debut, e.fin].filter(Boolean).join(' – '), color: '#777', fontSize: 8.5 }],
        margin: [0, 4, 0, 1] });
      content.push({ ul: e.bullets.filter(Boolean), margin: [4, 0, 0, 2] });
    });
    if (c.formations.length) {
      content.push(sec('FORMATIONS'));
      c.formations.forEach((f) => content.push({ text: [{ text: f.diplome, bold: true },
        { text: ' — ' + f.ecole + (f.date ? ' (' + f.date + ')' : '') }], margin: [0, 1, 0, 1] }));
    }
    if (c.competences.length) { content.push(sec('COMPÉTENCES')); content.push({ text: c.competences.map((s) => s.nom).join(' • ') }); }
    if (c.outils.length) { content.push(sec('OUTILS')); content.push({ text: c.outils.join(' • ') }); }
    if (c.langues.length) { content.push(sec('LANGUES')); content.push({ text: c.langues.filter((l) => l.nom).map((l) => l.nom + ' (' + l.niveau + ')').join(' • ') }); }
    if (c.certifications.length) { content.push(sec('CERTIFICATIONS')); content.push({ text: c.certifications.join(' • ') }); }
    return Object.assign({}, PAGE, { content });
  }

  function pdfDoubleColumn() {
    const c = state.cv;
    const accent = state.accent;
    const leftStack = [];
    leftStack.push({ text: c.fullName || '', fontSize: 15, bold: true, color: '#fff', margin: [0, 0, 0, 2] });
    if (c.title) leftStack.push({ text: c.title, fontSize: 9.5, color: '#e8eef7', margin: [0, 0, 0, 8] });
    const leftSec = (t) => ({ text: t.toUpperCase(), bold: true, fontSize: 9.5, color: '#fff',
      margin: [0, 8, 0, 3] });
    leftStack.push(leftSec('Contact'));
    contactLine().forEach((x) => leftStack.push({ text: x, fontSize: 8.5, color: '#dfe7f2', margin: [0, 0, 0, 1] }));
    if (c.competences.length) {
      leftStack.push(leftSec('Compétences'));
      c.competences.forEach((s) => {
        leftStack.push({ text: s.nom, fontSize: 8.5, color: '#fff', margin: [0, 2, 0, 1] });
        leftStack.push({ canvas: [
          { type: 'rect', x: 0, y: 0, w: 120, h: 3, color: '#ffffff33' },
          { type: 'rect', x: 0, y: 0, w: 120 * s.niveau / 100, h: 3, color: '#ffffff' }] });
      });
    }
    if (c.langues.length) {
      leftStack.push(leftSec('Langues'));
      c.langues.filter((l) => l.nom).forEach((l) =>
        leftStack.push({ text: l.nom + ' — ' + l.niveau, fontSize: 8.5, color: '#dfe7f2', margin: [0, 0, 0, 1] }));
    }
    if (c.outils.length) { leftStack.push(leftSec('Outils')); leftStack.push({ text: c.outils.join(' · '), fontSize: 8.5, color: '#dfe7f2' }); }
    if (c.certifications.length) {
      leftStack.push(leftSec('Certifications'));
      c.certifications.forEach((x) => leftStack.push({ text: x, fontSize: 8.5, color: '#dfe7f2', margin: [0, 0, 0, 1] }));
    }

    const rightStack = [];
    const rSec = (t) => ({ text: t, bold: true, fontSize: 11.5, color: accent, margin: [0, 6, 0, 3] });
    if (c.summary) { rightStack.push(rSec('Profil')); rightStack.push({ text: c.summary, margin: [0, 0, 0, 4] }); }
    rightStack.push(rSec('Expériences professionnelles'));
    c.experiences.forEach((e) => {
      rightStack.push({ text: [{ text: e.poste, bold: true, color: '#222' },
        e.entreprise ? { text: ' — ' + e.entreprise, color: '#555' } : {}], margin: [0, 4, 0, 0] });
      rightStack.push({ text: [e.debut, e.fin].filter(Boolean).join(' – '), color: '#888', fontSize: 8, margin: [0, 0, 0, 1] });
      rightStack.push({ ul: e.bullets.filter(Boolean), margin: [2, 0, 0, 2] });
    });
    if (c.formations.length) {
      rightStack.push(rSec('Formations'));
      c.formations.forEach((f) => rightStack.push({ text: [{ text: f.diplome, bold: true },
        { text: ' — ' + f.ecole + (f.date ? ' (' + f.date + ')' : ''), color: '#555' }], margin: [0, 1, 0, 1] }));
    }

    return {
      pageSize: 'A4', pageMargins: [0, 0, 0, 0],
      defaultStyle: { font: 'Roboto', fontSize: 9.5, lineHeight: 1.4, color: '#222' },
      content: [{
        columns: [
          { width: 168, stack: leftStack, margin: [16, 24, 14, 24] },
          { width: '*', stack: rightStack, margin: [18, 24, 24, 24] },
        ],
        columnGap: 0,
      }],
      background: () => ({
        canvas: [{ type: 'rect', x: 0, y: 0, w: 168, h: 842, color: accent }],
      }),
    };
  }

  function pdfBlocks() {
    const c = state.cv;
    const accent = state.accent;
    const content = [];
    content.push({
      columns: [
        [{ text: c.fullName || '', fontSize: 17, bold: true, color: accent },
         { text: c.title || '', fontSize: 10.5, color: '#555' }],
        { text: contactLine().join('\n'), fontSize: 8.5, color: '#555', alignment: 'right' },
      ], margin: [0, 0, 0, 6],
    });
    const kpis = state.detectedKPIs.slice(0, 6);
    if (kpis.length) {
      content.push({ text: 'CHIFFRES CLÉS', bold: true, fontSize: 10, color: accent, margin: [0, 2, 0, 3] });
      content.push({
        table: { widths: kpis.map(() => '*'), body: [kpis.map((k) => ({
          text: k, fontSize: 8.5, alignment: 'center', margin: [2, 4, 2, 4], color: '#fff' }))] },
        layout: { fillColor: () => accent, hLineWidth: () => 0, vLineWidth: () => 2,
          vLineColor: () => '#ffffff' }, margin: [0, 0, 0, 8],
      });
    }
    const card = (title, body) => {
      content.push({ text: title, bold: true, fontSize: 11, color: accent, margin: [0, 6, 0, 3] });
      content.push({
        table: { widths: ['*'], body: [[{ stack: body, margin: [8, 6, 8, 6] }]] },
        layout: { fillColor: () => '#f6f8fb', hLineColor: () => '#e2e8f1', vLineColor: () => '#e2e8f1' },
        margin: [0, 0, 0, 4],
      });
    };
    if (c.summary) card('Profil', [{ text: c.summary }]);
    c.experiences.forEach((e) => card(e.poste || 'Expérience', [
      { text: [{ text: (e.entreprise || ''), color: '#555' },
        { text: '   ' + [e.debut, e.fin].filter(Boolean).join(' – '), color: '#999', fontSize: 8 }], margin: [0, 0, 0, 2] },
      { ul: e.bullets.filter(Boolean) },
    ]));
    if (c.competences.length) card('Compétences', [{ text: c.competences.map((s) => s.nom).join(' • ') }]);
    if (c.formations.length) card('Formations', c.formations.map((f) => ({
      text: [{ text: f.diplome, bold: true }, { text: ' — ' + f.ecole + (f.date ? ' (' + f.date + ')' : ''), color: '#555' }] })));
    return Object.assign({}, PAGE, { content });
  }

  /* ================================================================== */
  /* OPTIONNEL : suggestions enrichies via OpenAI                        */
  /* ================================================================== */

  async function callOpenAI() {
    const key = $('#openaiKey').value.trim();
    if (!key) { toast('Saisissez une clé OpenAI (optionnel).', true); return; }
    $('#aiStatus').textContent = '⏳ Génération en cours…';
    const prompt = `Tu es expert en recrutement commercial. Réécris ces expériences de CV pour le poste "${state.targetTitle}". ` +
      `Chaque bullet doit commencer par un verbe d'action, inclure un chiffre, et intégrer ces mots-clés ATS manquants : ${state.analysis.missing.join(', ')}. ` +
      `Réponds en JSON {"bullets":[...]}.\n\nExpériences:\n` +
      state.cv.experiences.map((e) => e.poste + ': ' + e.bullets.join(' | ')).join('\n');
    try {
      const res = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + key },
        body: JSON.stringify({ model: 'gpt-4o-mini', messages: [{ role: 'user', content: prompt }], temperature: 0.5 }),
      });
      const data = await res.json();
      if (data.error) throw new Error(data.error.message);
      const txt = data.choices[0].message.content;
      const json = JSON.parse(txt.match(/\{[\s\S]*\}/)[0]);
      $('#aiResult').innerHTML = '<h4>Suggestions IA :</h4><ul>' +
        json.bullets.map((b) => `<li>${esc(b)} <button class="mini-btn" data-ai="${encodeURIComponent(b)}">Ajouter</button></li>`).join('') + '</ul>';
      $$('#aiResult [data-ai]').forEach((btn) => btn.addEventListener('click', () => {
        const b = decodeURIComponent(btn.dataset.ai);
        if (state.cv.experiences[0]) { state.cv.experiences[0].bullets.unshift(b); renderEditor(); renderPreview(); }
      }));
      $('#aiStatus').textContent = '✓ Terminé';
    } catch (e) {
      $('#aiStatus').textContent = '❌ ' + e.message;
    }
  }

  /* ================================================================== */
  /* UTILITAIRES                                                         */
  /* ================================================================== */

  function field(label, name, value, idx) {
    const data = idx !== undefined ? `data-field="${name}" data-i="${idx}"` : `data-field="${name}"`;
    return `<div class="fld"><label class="lbl">${label}</label>
      <input class="inp" ${data} value="${esc(value || '')}"></div>`;
  }
  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }
  function fileToDataURL(file) {
    return new Promise((res) => { const r = new FileReader(); r.onload = () => res(r.result); r.readAsDataURL(file); });
  }
  let toastTimer;
  function toast(msg, isError) {
    const t = $('#toast');
    t.textContent = msg; t.className = 'toast show' + (isError ? ' error' : '');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { t.className = 'toast'; }, 3200);
  }

  // expose pour le bouton IA (onclick inline)
  window.__cvApp = { callOpenAI };

  document.addEventListener('DOMContentLoaded', init);
})();
