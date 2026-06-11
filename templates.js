/* ============================================================================
   templates.js — Dictionnaire métier par famille de poste commercial
   ----------------------------------------------------------------------------
   Chaque famille définit :
     - id         : identifiant interne
     - label      : intitulé affiché (et suggestion d'autocomplétion)
     - aliases    : variantes d'intitulés reconnues (matching de l'offre/poste)
     - keywords   : mots-clés ATS prioritaires à faire apparaître dans le CV
     - skills     : compétences clés à mettre en avant (colonne / section)
     - actionVerbs: verbes d'action forts adaptés à la famille
     - bullets    : templates de bullets paramétrables (X = à compléter)
     - advice     : conseils de chiffrage / KPI propres à la famille
   Tout est exploité par app.js (matching, suggestions, reformulation).
   ========================================================================== */

const JOB_FAMILIES = [
  {
    id: 'chef-des-ventes',
    label: 'Chef des Ventes / National Sales Manager',
    aliases: ['chef des ventes', 'national sales manager', 'chef de vente', 'nsm'],
    keywords: ['management', 'force de vente', 'sell-out', 'sell-in', 'chiffre d\'affaires',
      'objectifs', 'KPI', 'plan d\'action commercial', 'animation réseau', 'coaching',
      'reporting', 'CRM', 'marge', 'budget', 'prévisions', 'GMS', 'distribution'],
    skills: ['Management d\'équipe', 'Stratégie sell-out', 'Pilotage des KPI',
      'Négociation grands comptes', 'Animation réseau', 'Coaching commercial',
      'Reporting & forecast', 'CRM (Salesforce)'],
    actionVerbs: ['Piloté', 'Encadré', 'Déployé', 'Développé', 'Structuré', 'Animé', 'Boosté'],
    bullets: [
      'Piloté une équipe de X commerciaux terrain, générant +X% de croissance sur le périmètre [zone]',
      'Déployé la stratégie sell-out sur X points de vente, atteignant X€ de CA',
      'Encadré et coaché X chefs de secteur, portant le taux d\'atteinte des objectifs à X%',
      'Structuré le plan d\'action commercial annuel, réduisant le délai de conversion de X%',
      'Négocié les accords-cadres avec X enseignes nationales (CA cumulé X M€)',
    ],
    advice: [
      'Précisez la taille de l\'équipe managée (nb de commerciaux / chefs de secteur).',
      'Indiquez le CA géré et la croissance sell-out en %.',
      'Mentionnez le nombre de points de vente ou le périmètre géographique.',
    ],
  },
  {
    id: 'sales-manager',
    label: 'Sales Manager / Responsable Commercial',
    aliases: ['sales manager', 'responsable commercial', 'responsable des ventes', 'resp commercial'],
    keywords: ['développement commercial', 'portefeuille clients', 'objectifs', 'pipeline',
      'closing', 'prospection', 'fidélisation', 'CA', 'marge', 'CRM', 'reporting',
      'négociation', 'B2B', 'cycle de vente', 'forecast'],
    skills: ['Développement de portefeuille', 'Négociation B2B', 'Gestion de pipeline',
      'Closing', 'Prospection', 'Fidélisation client', 'Reporting CRM', 'Forecast'],
    actionVerbs: ['Développé', 'Conquis', 'Fidélisé', 'Négocié', 'Augmenté', 'Géré', 'Prospecté'],
    bullets: [
      'Développé un portefeuille de X clients B2B, générant X€ de CA annuel récurrent',
      'Augmenté le taux de transformation du pipeline de X% en X mois',
      'Négocié et signé X contrats stratégiques (panier moyen X€)',
      'Fidélisé un portefeuille clé avec un taux de rétention de X%',
      'Conquis X nouveaux comptes sur le segment [secteur]',
    ],
    advice: [
      'Quantifiez votre portefeuille (nb de clients, CA généré).',
      'Précisez votre taux de transformation / closing.',
      'Ajoutez le panier moyen ou la valeur des contrats signés.',
    ],
  },
  {
    id: 'business-developer',
    label: 'Business Manager / Business Developer',
    aliases: ['business developer', 'business manager', 'biz dev', 'business development', 'développeur d\'affaires'],
    keywords: ['développement', 'prospection', 'lead generation', 'partenariats', 'closing',
      'pipeline', 'growth', 'cold calling', 'go-to-market', 'acquisition', 'cross-sell',
      'up-sell', 'CRM', 'KPI', 'ROI'],
    skills: ['Lead generation', 'Prospection multicanale', 'Closing', 'Partenariats stratégiques',
      'Go-to-market', 'Account growth', 'Cold calling', 'Analyse ROI'],
    actionVerbs: ['Généré', 'Initié', 'Conclu', 'Lancé', 'Acquis', 'Identifié', 'Scalé'],
    bullets: [
      'Généré X leads qualifiés/mois via une stratégie de prospection multicanale',
      'Conclu X partenariats stratégiques représentant X€ de pipeline',
      'Lancé l\'offre [produit] sur un nouveau marché, atteignant X€ en X mois',
      'Acquis X nouveaux clients avec un coût d\'acquisition réduit de X%',
      'Scalé le chiffre d\'affaires de X€ à X€ en X ans',
    ],
    advice: [
      'Chiffrez le volume de leads générés et le taux de qualification.',
      'Précisez le pipeline créé et le CA converti.',
      'Mentionnez les marchés/segments ouverts.',
    ],
  },
  {
    id: 'key-account-manager',
    label: 'Key Account Manager / Responsable Grands Comptes',
    aliases: ['key account manager', 'kam', 'grands comptes', 'responsable grands comptes', 'account manager'],
    keywords: ['grands comptes', 'négociation', 'comptes stratégiques', 'fidélisation',
      'plan de compte', 'cross-sell', 'up-sell', 'CA', 'marge', 'rentabilité',
      'interlocuteur', 'C-level', 'contractualisation', 'centrale d\'achat'],
    skills: ['Gestion grands comptes', 'Négociation C-level', 'Plan de compte stratégique',
      'Cross-sell / Up-sell', 'Contractualisation', 'Fidélisation', 'Pilotage de la rentabilité'],
    actionVerbs: ['Géré', 'Négocié', 'Fidélisé', 'Développé', 'Sécurisé', 'Optimisé', 'Renouvelé'],
    bullets: [
      'Géré un portefeuille de X comptes stratégiques (CA cumulé X M€)',
      'Négocié les accords annuels avec les centrales d\'achat, sécurisant +X% de marge',
      'Développé le cross-sell sur les comptes clés, générant X€ de CA additionnel',
      'Fidélisé les X comptes majeurs avec un taux de renouvellement de X%',
      'Élaboré les plans de compte stratégiques pour X clients grands comptes',
    ],
    advice: [
      'Indiquez le nombre de comptes gérés et le CA cumulé.',
      'Précisez le niveau d\'interlocuteurs (achats, direction, C-level).',
      'Quantifiez la croissance / rétention sur les comptes clés.',
    ],
  },
  {
    id: 'chef-de-secteur',
    label: 'Chef de Secteur / Area Sales Manager',
    aliases: ['chef de secteur', 'area sales manager', 'asm', 'commercial terrain', 'attaché commercial'],
    keywords: ['secteur', 'GMS', 'points de vente', 'merchandising', 'sell-out', 'DN', 'DV',
      'linéaire', 'implantation', 'promotion', 'référencement', 'tournée', 'PDV', 'parts de marché'],
    skills: ['Animation de secteur', 'Merchandising', 'Référencement', 'Négociation PDV',
      'Sell-out terrain', 'Gestion de tournées', 'Développement DN/DV', 'Plans promo'],
    actionVerbs: ['Développé', 'Implanté', 'Référencé', 'Animé', 'Négocié', 'Optimisé', 'Couvert'],
    bullets: [
      'Développé un secteur de X points de vente, portant la DN de X% à X%',
      'Référencé X nouvelles références produits en linéaire (sell-out +X%)',
      'Négocié les implantations et plans promo, gagnant X% de parts de linéaire',
      'Animé X tournées/semaine et atteint X% des objectifs sell-out',
      'Augmenté le CA du secteur de X€ à X€ (+X%)',
    ],
    advice: [
      'Précisez le nombre de points de vente couverts.',
      'Indiquez vos taux de DN/DV et leur évolution.',
      'Ajoutez la croissance sell-out et les parts de linéaire gagnées.',
    ],
  },
  {
    id: 'directeur-commercial',
    label: 'Directeur Commercial / Head of Sales',
    aliases: ['directeur commercial', 'head of sales', 'directeur des ventes', 'vp sales', 'sales director'],
    keywords: ['stratégie commerciale', 'P&L', 'budget', 'force de vente', 'croissance',
      'marge', 'rentabilité', 'KPI', 'management', 'développement', 'transformation',
      'go-to-market', 'pricing', 'forecast', 'comité de direction'],
    skills: ['Stratégie commerciale', 'Pilotage P&L', 'Management de managers',
      'Construction budgétaire', 'Politique de pricing', 'Transformation commerciale',
      'Go-to-market', 'Reporting COMEX'],
    actionVerbs: ['Défini', 'Piloté', 'Transformé', 'Dirigé', 'Restructuré', 'Doublé', 'Optimisé'],
    bullets: [
      'Défini et déployé la stratégie commerciale, portant le CA de X M€ à X M€',
      'Dirigé une force de vente de X personnes (X managers en direct)',
      'Piloté un P&L de X M€ et amélioré la marge brute de X points',
      'Transformé l\'organisation commerciale, réduisant le cycle de vente de X%',
      'Construit et tenu le budget annuel (objectif X M€ atteint à X%)',
    ],
    advice: [
      'Indiquez le CA / P&L sous votre responsabilité.',
      'Précisez la taille totale de la force de vente managée.',
      'Quantifiez l\'amélioration de marge et la croissance pluriannuelle.',
    ],
  },
  {
    id: 'formateur-commercial',
    label: 'Formateur Commercial / Sales Trainer',
    aliases: ['formateur commercial', 'sales trainer', 'formateur des ventes', 'sales enablement', 'sales coach'],
    keywords: ['formation', 'ingénierie pédagogique', 'coaching', 'onboarding', 'montée en compétences',
      'techniques de vente', 'sales enablement', 'jeux de rôle', 'évaluation', 'support de formation',
      'animation', 'présentiel', 'distanciel', 'certification'],
    skills: ['Ingénierie pédagogique', 'Coaching commercial', 'Animation présentiel/distanciel',
      'Onboarding force de vente', 'Techniques de vente', 'Sales enablement',
      'Évaluation des acquis', 'Création de supports'],
    actionVerbs: ['Formé', 'Conçu', 'Animé', 'Coaché', 'Déployé', 'Accompagné', 'Certifié'],
    bullets: [
      'Formé X commerciaux/an aux techniques de vente, +X% de performance post-formation',
      'Conçu X modules de formation et un parcours d\'onboarding de X jours',
      'Coaché individuellement X commerciaux, réduisant la rampe de montée en compétence de X%',
      'Animé X sessions présentiel/distanciel avec un taux de satisfaction de X%',
      'Déployé un programme de sales enablement sur X pays/régions',
    ],
    advice: [
      'Indiquez le nombre de personnes formées par an.',
      'Mesurez l\'impact (perf post-formation, satisfaction, taux de complétion).',
      'Précisez les formats (présentiel, distanciel, e-learning).',
    ],
  },
  {
    id: 'account-executive',
    label: 'Account Executive / Chargé d\'Affaires',
    aliases: ['account executive', 'chargé d\'affaires', 'charge d affaires', 'ae', 'ingénieur d\'affaires'],
    keywords: ['cycle de vente', 'closing', 'pipeline', 'quota', 'démonstration', 'proposition commerciale',
      'négociation', 'SaaS', 'B2B', 'discovery', 'CRM', 'forecast', 'MEDDIC', 'closing rate'],
    skills: ['Gestion du cycle de vente', 'Closing', 'Discovery & qualification',
      'Démonstration produit', 'Négociation B2B', 'Atteinte de quota', 'Forecast CRM',
      'Méthodologies (MEDDIC, SPIN)'],
    actionVerbs: ['Atteint', 'Conclu', 'Géré', 'Dépassé', 'Qualifié', 'Négocié', 'Signé'],
    bullets: [
      'Dépassé mon quota annuel de X% (X€ vs objectif X€)',
      'Géré un cycle de vente complet de X mois sur des deals de X€ en moyenne',
      'Conclu X contrats/an avec un taux de closing de X%',
      'Qualifié et converti X opportunités issues du pipeline marketing',
      'Signé le plus gros contrat de l\'année (X€) sur le segment [secteur]',
    ],
    advice: [
      'Indiquez votre quota et votre taux d\'atteinte.',
      'Précisez la taille moyenne des deals et le cycle de vente.',
      'Ajoutez votre taux de closing.',
    ],
  },
  {
    id: 'channel-manager',
    label: 'Channel Manager / Responsable Réseau Revendeurs',
    aliases: ['channel manager', 'responsable réseau', 'responsable revendeurs', 'partner manager', 'indirect sales'],
    keywords: ['réseau', 'revendeurs', 'distributeurs', 'partenaires', 'channel', 'indirect',
      'recrutement partenaires', 'animation réseau', 'incentives', 'co-marketing', 'sell-through',
      'certification partenaires', 'CA indirect', 'programme partenaire'],
    skills: ['Animation réseau revendeurs', 'Recrutement de partenaires', 'Vente indirecte',
      'Programme partenaire', 'Co-marketing', 'Incentives', 'Sell-through', 'Certification réseau'],
    actionVerbs: ['Recruté', 'Animé', 'Développé', 'Structuré', 'Fidélisé', 'Activé', 'Formé'],
    bullets: [
      'Recruté et activé X nouveaux revendeurs, générant X€ de CA indirect',
      'Animé un réseau de X partenaires, portant le sell-through à +X%',
      'Structuré le programme partenaire (niveaux, incentives, certifications)',
      'Développé le CA indirect de X€ à X€ (+X%) en X ans',
      'Déployé X opérations de co-marketing avec les partenaires clés',
    ],
    advice: [
      'Indiquez le nombre de revendeurs/partenaires animés ou recrutés.',
      'Précisez le CA indirect généré et sa croissance.',
      'Mentionnez le sell-through et les programmes d\'incentives.',
    ],
  },
  {
    id: 'customer-success-manager',
    label: 'Customer Success Manager',
    aliases: ['customer success manager', 'csm', 'customer success', 'responsable succès client'],
    keywords: ['rétention', 'churn', 'onboarding', 'NPS', 'upsell', 'renouvellement', 'satisfaction',
      'adoption', 'health score', 'QBR', 'fidélisation', 'expansion', 'ARR', 'MRR', 'CSAT'],
    skills: ['Rétention & anti-churn', 'Onboarding client', 'Upsell / Expansion',
      'Pilotage NPS / CSAT', 'Business reviews (QBR)', 'Adoption produit',
      'Gestion de la satisfaction', 'Renouvellements'],
    actionVerbs: ['Fidélisé', 'Réduit', 'Augmenté', 'Accompagné', 'Renouvelé', 'Développé', 'Suivi'],
    bullets: [
      'Réduit le churn de X% à X% sur un portefeuille de X comptes',
      'Augmenté l\'expansion (upsell/cross-sell) générant +X€ d\'ARR',
      'Porté le NPS de X à X et le taux de renouvellement à X%',
      'Accompagné l\'onboarding de X clients avec un time-to-value de X jours',
      'Géré un portefeuille de X€ d\'ARR avec un taux de rétention nette de X%',
    ],
    advice: [
      'Quantifiez la rétention / réduction du churn.',
      'Indiquez l\'ARR/MRR géré et l\'expansion générée.',
      'Ajoutez vos scores NPS/CSAT et leur évolution.',
    ],
  },
  {
    id: 'pre-sales',
    label: 'Pre-Sales / Ingénieur Commercial',
    aliases: ['pre-sales', 'presales', 'ingénieur commercial', 'ingenieur commercial', 'sales engineer', 'avant-vente'],
    keywords: ['avant-vente', 'démonstration', 'POC', 'cahier des charges', 'solution', 'technique',
      'réponse appel d\'offres', 'expertise', 'cadrage', 'architecture', 'soutenance',
      'qualification technique', 'RFP', 'maquettage'],
    skills: ['Avant-vente technique', 'Démonstration produit', 'Proof of Concept (POC)',
      'Réponse aux appels d\'offres', 'Cadrage de solution', 'Soutenance technique',
      'Qualification des besoins', 'Architecture de solution'],
    actionVerbs: ['Conçu', 'Démontré', 'Cadré', 'Répondu', 'Maquetté', 'Accompagné', 'Convaincu'],
    bullets: [
      'Réalisé X démonstrations/POC, contribuant à X€ de CA signé',
      'Répondu à X appels d\'offres avec un taux de succès de X%',
      'Cadré les besoins techniques de X clients en phase d\'avant-vente',
      'Conçu X maquettes/architectures de solution sur mesure',
      'Accompagné les commerciaux sur X soutenances stratégiques',
    ],
    advice: [
      'Indiquez le nombre de POC/démos et le CA influencé.',
      'Précisez votre taux de succès sur les appels d\'offres.',
      'Mentionnez les technologies / solutions maîtrisées.',
    ],
  },
  {
    id: 'team-leader-fdv',
    label: 'Team Leader Force de Vente',
    aliases: ['team leader', 'team lead', 'responsable d\'équipe', 'superviseur des ventes', 'lead commercial'],
    keywords: ['management', 'équipe', 'objectifs', 'coaching', 'animation', 'KPI', 'reporting',
      'motivation', 'performance', 'plan d\'action', 'suivi', 'montée en compétences', 'closing'],
    skills: ['Management de proximité', 'Coaching terrain', 'Animation d\'équipe',
      'Pilotage des objectifs', 'Reporting de performance', 'Montée en compétences',
      'Motivation & incentives', 'Suivi des KPI'],
    actionVerbs: ['Managé', 'Coaché', 'Animé', 'Motivé', 'Atteint', 'Accompagné', 'Encadré'],
    bullets: [
      'Managé une équipe de X commerciaux, atteignant X% des objectifs collectifs',
      'Coaché les commerciaux en difficulté, améliorant leur performance de X%',
      'Animé les rituels commerciaux (brief, suivi pipeline, challenges)',
      'Porté le taux d\'atteinte des objectifs de l\'équipe de X% à X%',
      'Accompagné la montée en compétence de X juniors vers l\'autonomie',
    ],
    advice: [
      'Précisez la taille de l\'équipe encadrée.',
      'Indiquez le taux d\'atteinte des objectifs de l\'équipe.',
      'Ajoutez les progrès de performance obtenus via le coaching.',
    ],
  },
];

/* Verbes d'action forts génériques (fallback, tous secteurs commerciaux) */
const STRONG_ACTION_VERBS = [
  'Piloté', 'Développé', 'Négocié', 'Géré', 'Encadré', 'Déployé', 'Conquis', 'Augmenté',
  'Optimisé', 'Structuré', 'Animé', 'Dirigé', 'Coaché', 'Généré', 'Fidélisé', 'Atteint',
  'Dépassé', 'Conclu', 'Signé', 'Lancé', 'Transformé', 'Boosté', 'Restructuré', 'Accompagné',
];

/* Mots vides FR/EN ignorés lors du matching ATS */
const STOPWORDS = new Set([
  'le', 'la', 'les', 'un', 'une', 'des', 'de', 'du', 'et', 'ou', 'à', 'au', 'aux', 'en',
  'dans', 'sur', 'pour', 'par', 'avec', 'sans', 'vous', 'nous', 'votre', 'vos', 'notre',
  'nos', 'son', 'sa', 'ses', 'ce', 'cet', 'cette', 'ces', 'qui', 'que', 'quoi', 'dont',
  'est', 'sont', 'être', 'avoir', 'plus', 'moins', 'très', 'bien', 'tout', 'tous', 'toute',
  'the', 'a', 'an', 'and', 'or', 'to', 'of', 'in', 'on', 'for', 'with', 'as', 'is', 'are',
  'you', 'we', 'our', 'your', 'this', 'that', 'will', 'can', 'must', 'should', 'we\'re',
  'au sein', 'ainsi', 'afin', 'chez', 'leur', 'leurs', 'mais', 'donc', 'car', 'ni', 'se',
  'poste', 'mission', 'missions', 'profil', 'entreprise', 'société', 'recherche', 'cdi',
  'cdd', 'h/f', 'f/h', 'rejoindre', 'équipe', 'salaire', 'expérience', 'années', 'an', 'ans',
]);

/* Palette de couleurs d'accent proposées (Format A & C) */
const ACCENT_COLORS = [
  { id: 'bleu', label: 'Bleu corporate', value: '#1A3C6E' },
  { id: 'anthracite', label: 'Gris anthracite', value: '#36454F' },
  { id: 'vert', label: 'Vert foncé', value: '#1E4D3B' },
  { id: 'bordeaux', label: 'Bordeaux', value: '#6E1A2E' },
  { id: 'marine', label: 'Bleu marine', value: '#14213D' },
];

/* Export global (consommé par app.js — chargement classique <script>) */
window.CV_TEMPLATES = {
  JOB_FAMILIES,
  STRONG_ACTION_VERBS,
  STOPWORDS,
  ACCENT_COLORS,
};
