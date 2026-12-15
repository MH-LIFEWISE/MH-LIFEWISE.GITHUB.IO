// Public page schema. Never reuse a personal backup as the public document.
const take = (value, keys) => Object.fromEntries(keys.filter((key) => Object.hasOwn(value || {}, key)).map((key) => [key, value[key]]));
const map = (value, fn) => Array.isArray(value) ? value.filter((v) => v && typeof v === 'object' && !Array.isArray(v)).map(fn) : [];
export function publicTemplate(input) {
  const d = JSON.parse(JSON.stringify(input || {}));
  const cms = take(d.cms, ['brandIcon','searchPlaceholder','announcement','tabs','bannersText','widgets','breathModes','timerPresets','sectionTitles','legal','theme','textOverrides','linkOverrides','panelStyles','hiddenBlocks','customCode']);
  if (cms.theme) cms.theme = take(cms.theme, ['bgDark','bgLight','surfaceDark','surfaceLight','textDark','textLight','accentDark','accentLight','warmDark','warmLight','radius','fontScale']);
  if (cms.customCode) {
    cms.customCode = take(cms.customCode, ['enabled','htmlTop','htmlBottom']);
    for (const slot of ['htmlTop','htmlBottom']) if (slot in cms.customCode) cms.customCode[slot] = String(cms.customCode[slot] || '').slice(0, 15000);
  }
  const resetDone = (rows, keys) => map(rows, (r) => ({ ...take(r, keys), done: false }));
  return {
    meta: take(d.meta, ['brandName','subtitle','motto','heroBanner','banners','waterGoalCups','cupMl','driveExercisesUrl','driveMotivationUrl']),
    cms,
    dailyPhases: map(d.dailyPhases, (r) => ({ ...take(r, ['id','icon','title','subtitle']), items: resetDone(r.items, ['id','text','tag']) })),
    guides: map(d.guides, (r) => ({ ...take(r, ['id','category','icon','title','pinned','summary','points','note']), links: map(r.links, (l) => take(l, ['label','url'])) })),
    workouts: map(d.workouts, (r) => ({ ...take(r, ['id','featured','name','tag','goal','notes']), exercises: resetDone(r.exercises, ['id','name','sets','reps','rest','tip','video']) })),
    nutrition: take(d.nutrition, ['principles','recipes','foodGroups','supplements']),
    maintenance: map(d.maintenance, (r) => ({ ...take(r, ['id','title','category','intervalDays','details']), lastDone: '' })),
    checklists: map(d.checklists, (r) => ({ ...take(r, ['id','icon','title']), items: resetDone(r.items, ['id','text']) })),
    // Retain the published recommendations, not completed/next appointments or user notes.
    checkups: map(d.checkups, (r) => ({ ...take(r, ['id','doctor','frequency']), lastDate: '', nextDate: '', notes: String(r.publicDescription ?? r.notes ?? '') })),
    scientificAudit: map(d.scientificAudit, (r) => take(r, ['topic','before','after'])),
  };
}

export function safeColor(value, fallback = '') {
  return /^#(?:[\da-f]{3}|[\da-f]{4}|[\da-f]{6}|[\da-f]{8})$/i.test(value || '') ? value : fallback;
}

// Render only passive formatting. Parse into an inert template, then copy
// whitelisted elements with no source attributes into a new fragment.
export function passiveHtml(raw) {
  const allowed = new Set(['P','DIV','SPAN','STRONG','B','EM','I','U','BR','HR','UL','OL','LI','BLOCKQUOTE','H2','H3','H4','H5','H6','SMALL','CODE','PRE']);
  const template = document.createElement('template');
  template.innerHTML = String(raw || '').slice(0, 15000);
  const fragment = document.createDocumentFragment();
  const copy = (parent, child, depth) => {
    if (depth > 40) return;
    if (child.nodeType === Node.TEXT_NODE) { parent.append(child.data); return; }
    if (!allowed.has(child.tagName)) return;
    const node = document.createElement(child.tagName.toLowerCase());
    for (const nested of child.childNodes) copy(node, nested, depth + 1);
    parent.append(node);
  };
  for (const node of template.content.childNodes) copy(fragment, node, 0);
  return fragment;
}
