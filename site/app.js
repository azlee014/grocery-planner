/* Weekly Grocery Planner: household -> diet -> inspiration -> quiz -> plan -> pantry -> stores -> list.
   All answers are kept in this browser's localStorage; nothing is sent to a server. */
(function () {
  "use strict";

  const KEY = "grocery-planner-v1";
  const LIBRARY_URL = "https://anitaetc.com/recipes";

  const STORES = [
    { id: "wfm", name: "Whole Foods" },
    { id: "fm", name: "Farmers' market" },
    { id: "gus", name: "Gus's Community Market (Haight)" },
    { id: "costco", name: "Costco" },
    { id: "tj", name: "Trader Joe's" },
  ];
  const FALLBACK_ORDER = ["gus", "wfm", "tj", "costco", "fm"];

  const CATEGORY_LABEL = {
    produce: "Produce & herbs", meat: "Meat", seafood: "Seafood", protein: "Tofu & tempeh", dairy: "Dairy & eggs",
    pantry: "Pantry", bakery: "Bread & bakery", frozen: "Frozen", spices: "Spices", basics: "Basics", other: "Other",
  };

  // Suggested routing rules. "match" is either a category or a list of item names.
  const SUGGESTED_RULES = [
    { id: "r1", label: "Fresh produce & herbs", match: { categories: ["produce"] }, store: "fm", on: true },
    { id: "r2", label: "Meat & seafood", match: { categories: ["meat", "seafood"] }, store: "wfm", on: true },
    { id: "r3", label: "Bulk staples (eggs, rice, oats, nuts, olive oil, quinoa)", match: { items: ["eggs", "rice", "oats", "nuts", "olive oil", "quinoa", "seeds", "nut butter", "coconut milk", "canned tomatoes"] }, store: "costco", on: true },
    { id: "r4", label: "Cheese, yogurt, bread, frozen & snacks", match: { categories: ["bakery", "frozen"], items: ["feta", "parmesan", "mozzarella", "cheddar", "goat cheese", "halloumi", "greek yogurt", "cottage cheese", "ricotta", "cream cheese"] }, store: "tj", on: true },
    { id: "r5", label: "Tofu, tempeh & plant milk", match: { categories: ["protein"], items: ["plant milk"] }, store: "tj", on: true },
    { id: "r6", label: "Spices, sauces & specialty items", match: { categories: ["spices"], items: ["soy sauce", "chile crisp", "vinegar", "mustard", "olives & capers", "stock"] }, store: "gus", on: true },
    { id: "r7", label: "Everything else (top-up shop)", match: { all: true }, store: "gus", on: true },
  ];

  // EWG Shopper's Guide to Pesticides in Produce, 2026 edition (as reported in coverage of the March 2026 release).
  const EWG_URL = "https://www.ewg.org/foodnews/";
  const DIRTY = new Set(["spinach", "kale", "collard greens", "strawberries", "grapes", "nectarines", "peaches", "cherries", "apples", "blackberries", "pears", "blueberries"]);
  const CLEAN = new Set(["pineapple", "corn", "avocado", "papaya", "onions", "peas", "asparagus", "cabbage", "cauliflower", "watermelon", "mangoes", "bananas", "carrots", "mushrooms", "kiwi"]);
  const FROZEN_OK = new Set(["strawberries", "blueberries", "raspberries", "blackberries", "cherries", "peas", "corn", "spinach", "green beans"]);
  const NO_SEASON_DATA_OK = new Set(["fresh herbs"]); // sold at SF markets most of the year; no seasonality data for herbs
  const SEAFOOD_WATCH = "https://www.seafoodwatch.org/";

  // San Francisco farmers' markets by day (Edible San Francisco guide, last updated July 2025).
  const MARKETS_SOURCE = "https://www.ediblesf.com/home/san-francisco-farmers-market-guide";
  const MARKETS = [
    { id: "ferry-tue", name: "Ferry Plaza (Foodwise)", day: "Tue", hours: "10am–2pm", where: "Ferry Building", url: "https://foodwise.org/markets/ferry-plaza-farmers-market/" },
    { id: "hotc-wed", name: "Heart of the City", day: "Wed", hours: "7am–5pm", where: "147 Fulton St (UN Plaza)" },
    { id: "kaiser-wed", name: "Kaiser Permanente", day: "Wed", hours: "10am–2pm", where: "Geary at St. Joseph's" },
    { id: "va-wed", name: "VA Medical Center", day: "Wed", hours: "10am–2pm", where: "42nd Ave & Clement" },
    { id: "castro-wed", name: "Castro", day: "Wed", hours: "3pm–7pm", where: "Noe at Market", seasonal: true },
    { id: "sfsu-thu", name: "SF State", day: "Thu", hours: "10am–3pm", where: "19th Ave & Holloway" },
    { id: "ferry-thu", name: "Ferry Plaza (Foodwise)", day: "Thu", hours: "10am–2pm", where: "Ferry Building", url: "https://foodwise.org/markets/ferry-plaza-farmers-market/" },
    { id: "mission-thu", name: "Mission Community Market", day: "Thu", hours: "3pm–7pm", where: "Mission & 22nd" },
    { id: "alemany-sat", name: "Alemany", day: "Sat", hours: "6am–2:30pm", where: "100 Alemany Blvd" },
    { id: "fillmore-sat", name: "Fillmore", day: "Sat", hours: "9am–1pm", where: "1700 O'Farrell St" },
    { id: "ferry-sat", name: "Ferry Plaza (Foodwise)", day: "Sat", hours: "8am–2pm", where: "Ferry Building", url: "https://foodwise.org/markets/ferry-plaza-farmers-market/", big: true },
    { id: "noe-sat", name: "Noe Valley", day: "Sat", hours: "8am–1pm", where: "3861 24th St" },
    { id: "northbeach-sat", name: "North Beach", day: "Sat", hours: "9am–1pm", where: "725 Greenwich St" },
    { id: "clement-sun", name: "Clement Street", day: "Sun", hours: "9am–2pm", where: "200 Clement St" },
    { id: "divis-sun", name: "Divisadero", day: "Sun", hours: "10am–2pm", where: "Grove & Divisadero (near the Haight)" },
    { id: "fortmason-sun", name: "Fort Mason Center", day: "Sun", hours: "9:30am–1:30pm", where: "Marina Blvd" },
    { id: "innersunset-sun", name: "Inner Sunset", day: "Sun", hours: "9am–1pm", where: "1315 8th Ave" },
    { id: "hotc-sun", name: "Heart of the City", day: "Sun", hours: "7am–5pm", where: "1182 Market St (UN Plaza)" },
    { id: "outersunset-sun", name: "Outer Sunset Market & Mercantile", day: "Sun", hours: "9am–1pm", where: "1994 37th Ave" },
  ];

  // Non-produce items a shopper may prefer to buy from farms at the market.
  const FM_PREFS = [
    { id: "meat", label: "Meat (locally raised, pasture-raised or grass-fed)", categories: ["meat"] },
    { id: "eggs", label: "Eggs (pasture-raised)", items: ["eggs"] },
    { id: "dairy", label: "Milk, yogurt & cheese", items: ["milk", "greek yogurt", "butter", "heavy cream", "feta", "goat cheese", "ricotta", "cheddar", "mozzarella", "parmesan", "cottage cheese", "cream cheese"] },
    { id: "seafood", label: "Seafood (local catch)", categories: ["seafood"] },
    { id: "bread", label: "Bread", categories: ["bakery"] },
    { id: "honey", label: "Honey, nuts & dried fruit", items: ["honey", "nuts"] },
  ];

  // "What's usually in your cart?" Each answer quietly sets how particular (tier 0-2) and how
  // price-minded (value) the shopper is. The rest of the app flexes on those numbers.
  const CART = [
    { id: "milk", q: "The milk in your fridge is usually…", options: [
      ["regular", "Regular", "Whatever's there", { tier: 0 }], ["organic", "Organic", "", { tier: 1 }],
      ["pastured", "Pasture-raised or local dairy", "Straus, Clover, farm milk", { tier: 2 }],
      ["plant", "Plant milk", "Oat, almond, soy", { plant: true }], ["none", "I don't buy milk", "", {}]] },
    { id: "eggs", q: "Your eggs are…", options: [
      ["cheap", "The best price", "", { tier: 0, value: 1 }], ["cagefree", "Cage-free", "", { tier: 1 }],
      ["organic", "Organic", "", { tier: 1 }], ["pastured", "Pasture-raised", "", { tier: 2 }], ["none", "I don't buy eggs", "", {}]] },
    { id: "meat", q: "When you buy chicken or meat, you pick…", options: [
      ["sale", "What's on sale", "", { tier: 0, value: 1 }], ["organic", "Organic", "", { tier: 1 }],
      ["pastured", "Pasture-raised or grass-fed", "From a farm I trust", { tier: 2 }], ["rarely", "I rarely eat meat", "", { lowMeat: true }]] },
    { id: "produce", q: "Your fruit and vegetables are…", options: [
      ["conventional", "Conventional", "Price and convenience first", { tier: 0, value: 0.5 }],
      ["sometimes", "Organic when it matters", "Berries, greens", { tier: 1 }],
      ["mostly", "Mostly organic", "", { tier: 2 }], ["market", "Farmers' market first", "Local and seasonal", { tier: 2, local: true }]] },
    { id: "style", q: "At checkout, you're the type to…", options: [
      ["deals", "Hunt for deals", "Coupons, sales, store brands", { value: 2 }], ["bulk", "Buy in bulk", "Stock up and save", { value: 1.5 }],
      ["mix", "Splurge on a few things", "Save on the rest", { value: 1 }], ["quality", "Pay for quality", "Worth it", { value: 0 }]] },
  ];
  const CART_TIER_LABEL = { 0: "conventional", 1: "organic", 2: "pasture-raised" };

  const PANTRY_DEFAULT_HAVE = new Set(["salt & pepper", "water", "olive oil", "neutral oil", "baking basics"]);

  const QUIZ = [
    { id: "time", q: "A weeknight dinner should take…", options: [
      ["quick", "30 minutes or less", "Get me fed"], ["hour", "Up to an hour", "Some chopping is fine"], ["project", "As long as it takes", "Cooking is the fun part"]] },
    { id: "flavor", q: "Pick the bite that sounds best right now", options: [
      ["bright", "Bright & herby", "Lemon, dill, a splash of vinegar"], ["warm-spice", "Warm & spiced", "Cumin, turmeric, curry"],
      ["comfort", "Cozy & creamy", "Butter, cheese, potatoes"], ["bold-global", "Bold & punchy", "Chile crisp, miso, ginger"]] },
    { id: "format", q: "Your ideal dinner looks like…", options: [
      ["soup", "A big pot", "Soups, stews, dal"], ["bowl", "A bowl", "Grains, curry, tofu"], ["salad", "A hearty salad", "Beans, greens, crunch"],
      ["pasta", "A plate of pasta", "Noodles of all kinds"], ["roast", "A sheet pan or roast", "Chicken thighs, roasted veg"]] },
    { id: "adventure", q: "This week, how adventurous are you?", options: [
      ["favorites", "Old favorites", "Cook the ones I picked"], ["mix", "A mix", "Some favorites, some new"], ["surprise", "Surprise me", "Similar vibe, new recipes"]] },
    { id: "rhythm", q: "Sunday afternoon you are…", options: [
      ["prep", "Prepping for the week", "Wash, chop, cook ahead"], ["asgo", "Out doing other things", "I cook as I go"]] },
  ];
  const PERSONA_ADJ = { bright: "Herb-Forward", "warm-spice": "Spice-Seeking", comfort: "Cozy", "bold-global": "Flavor-Chasing" };
  const PERSONA_NOUN = { soup: "Big-Pot Simmerer", bowl: "Bowl Builder", salad: "Salad Architect", pasta: "Pasta Devotee", roast: "Sheet-Pan Strategist" };
  const PERSONA_BLURB = {
    soup: "You like one pot that feeds you for days.", bowl: "You like a base, a protein and a sauce, mixed and matched.",
    salad: "You want texture and crunch, with enough beans and grains to make it dinner.",
    pasta: "You want a plate that feels like a treat but still pulls its weight.", roast: "You want the oven to do the work.",
  };

  const STEPS = [
    ["household", "Household"], ["diet", "Diet"], ["cart", "Your cart"], ["inspire", "Inspiration"], ["quiz", "Quiz"],
    ["plan", "Recipes"], ["pantry", "Pantry"], ["stores", "Stores"], ["list", "Shopping list"],
  ];

  const defaults = () => ({
    step: "household",
    household: { people: 2, dinners: 4, lunches: 3, breakfasts: 0, style: "leftovers", batch: false, batchCount: 1 },
    diet: { goals: ["high-protein", "high-fiber"], style: "any", avoid: [], exclude: "" },
    picks: [],
    quiz: {},
    plan: null,
    pantryHave: [],       // item names the user has this week
    staples: [],          // item names the user always keeps
    stores: STORES.map((s) => s.id),
    rules: SUGGESTED_RULES.map((r) => ({ id: r.id, store: r.store, on: r.on })),
    extra: "",
    bought: [],
    cart: {},             // answers to the "Your cart" step
    fmPrefs: null,        // null until the user touches them; then a list of FM_PREFS ids
    markets: [],          // farmers' markets the user goes to (empty = show all)
  });

  let S = load();
  let RECIPES = [];
  let BY_ID = {};
  let inspireQuery = "";

  function load() {
    try {
      const raw = JSON.parse(localStorage.getItem(KEY) || "null");
      if (raw) return Object.assign(defaults(), raw);
    } catch (e) { /* ignore */ }
    return defaults();
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* storage full or blocked */ } }

  const $ = (sel) => document.querySelector(sel);
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const storeName = (id) => (STORES.find((s) => s.id === id) || {}).name || id;

  // ---------- shopper profile (inferred from the cart step) ----------
  let SEASON = { months: {} };
  const MONTH = new Date().getMonth() + 1;
  const MONTH_NAME = new Date().toLocaleString("en-US", { month: "long" });

  function profile() {
    const tiers = {}; let value = 0, valueN = 0; const flags = {};
    CART.forEach((q) => {
      const ans = S.cart[q.id]; if (!ans) return;
      const meta = q.options.find((o) => o[0] === ans)[3];
      if (meta.tier != null) tiers[q.id] = meta.tier;
      if (meta.value != null) { value += meta.value; valueN++; }
      ["plant", "lowMeat", "local"].forEach((f) => { if (meta[f]) flags[f] = true; });
    });
    const vals = Object.values(tiers);
    const level = vals.length ? Math.round(vals.reduce((a, b) => a + b, 0) / vals.length) : 1;
    const top = vals.length ? Math.max(...vals) : 0;
    const topCat = Object.keys(tiers).find((k) => tiers[k] === top);
    // checkout style sets the base; buying eggs and meat on price nudges it up
    const style = S.cart.style ? CART[4].options.find((o) => o[0] === S.cart.style)[3].value : 1;
    const cheap = ["eggs", "meat"].filter((k) => ["cheap", "sale"].includes(S.cart[k])).length;
    const valueLevel = valueN ? Math.min(2, Math.round(style + (cheap >= 2 ? 0.5 : 0))) : 1;
    const answered = Object.keys(S.cart).length > 0;
    return { tiers, level, top, topCat, value: valueLevel, flags, answered };
  }
  function shopperTitle(p) {
    const a = ["Easygoing", "Thoughtful", "Particular"][p.level];
    const b = ["Quality Seeker", "Smart Spender", "Deal Hunter"][p.value];
    return `${a} ${b}`;
  }
  // The FM preferences start from what the shopper already buys, until they change them.
  function fmPrefs() {
    if (S.fmPrefs) return S.fmPrefs;
    const p = profile(); const out = [];
    if (p.tiers.meat === 2) out.push("meat");
    if (p.tiers.eggs === 2) out.push("eggs");
    if (p.tiers.milk === 2) out.push("dairy");
    return out;
  }
  // Category upgrades worth suggesting: the shopper holds a higher standard elsewhere.
  function upgradeIdeas() {
    const p = profile(); const ideas = [];
    if (!p.answered || p.top < 1) return ideas;
    const PHRASE = {
      milk: { organic: "organic milk", pastured: "pasture-raised milk" }, eggs: { cagefree: "cage-free eggs", organic: "organic eggs", pastured: "pasture-raised eggs" },
      meat: { organic: "organic meat", pastured: "pasture-raised meat" },
      produce: { sometimes: "organic produce", mostly: "mostly organic produce", market: "farmers' market produce" },
    };
    const have = PHRASE[p.topCat][S.cart[p.topCat]];
    const want = { milk: "dairy", eggs: "eggs", meat: "meat" };
    Object.keys(want).forEach((k) => {
      if (k === p.topCat || p.tiers[k] == null || p.tiers[k] >= p.top) return;
      if (k === "meat" && p.flags.lowMeat) return;
      const label = { milk: "organic or pasture-raised milk and yogurt", eggs: "pasture-raised eggs", meat: "pasture-raised or grass-fed meat" }[k];
      ideas.push({ pref: want[k], label, have, text: `You already buy ${have}, so ${label} may be worth a try.` });
    });
    return ideas;
  }

  // ---------- seasonality & produce guidance ----------
  function inSeason(name) {
    if (!name) return null;
    if (NO_SEASON_DATA_OK.has(name)) return true;
    const m = SEASON.months[name];
    if (!m) return null;        // not grown locally or no data (bananas, ginger, pineapple…)
    return m.includes(MONTH);
  }
  function produceStatus(a) {
    const names = [...new Set(a.produce)].filter(Boolean);
    if (!names.length) return { names, status: null };
    const st = names.map(inSeason);
    if (st.every((x) => x === true)) return { names, status: "in" };
    if (st.some((x) => x === false)) return { names, status: "out", outNames: names.filter((n, i) => st[i] === false) };
    return { names, status: "unknown" };
  }
  function tipsFor(a, store) {
    const p = profile(); const tips = [];
    const ps = produceStatus(a);
    if (ps.status === "in") tips.push({ cls: "good", t: "🌱 In season" });
    if (ps.status === "out") {
      tips.push({ cls: "warn", t: `Out of season locally in ${MONTH_NAME}` });
      if (ps.outNames.some((n) => FROZEN_OK.has(n)) && (p.level >= 1 || p.value >= 1)) tips.push({ cls: "save", t: "Frozen works here and costs less" });
    }
    if (ps.status === "unknown" && ps.names.some((n) => !SEASON.months[n])) tips.push({ cls: "", t: "No local season data" });
    const dirty = ps.names.filter((n) => DIRTY.has(n));
    const clean = ps.names.filter((n) => CLEAN.has(n));
    if (dirty.length && p.level >= 1) tips.push({ cls: "eco", t: "Worth buying organic (Dirty Dozen)", href: EWG_URL });
    else if (dirty.length && p.level === 0 && p.value < 2) tips.push({ cls: "", t: "If you buy one thing organic, make it this", href: EWG_URL });
    if (clean.length && (p.value >= 1 || p.level >= 1)) tips.push({ cls: "save", t: "Conventional is fine (Clean Fifteen)", href: EWG_URL });
    if (a.category === "meat" && !(p.flags.lowMeat)) {
      if (p.answered && p.top >= 1 && (p.tiers.meat == null || p.tiers.meat < p.top)) tips.push({ cls: "eco", t: "Try pasture-raised or grass-fed" });
      if (p.value >= 1 && store === "costco") tips.push({ cls: "save", t: "Bulk pack: freeze what you won't use this week" });
    }
    if (a.item === "eggs" && p.answered && p.top >= 1 && (p.tiers.eggs == null || p.tiers.eggs < p.top)) tips.push({ cls: "eco", t: "Try pasture-raised" });
    if (a.category === "seafood" && p.level >= 1) tips.push({ cls: "eco", t: "Check Seafood Watch for a Best Choice", href: SEAFOOD_WATCH });
    if (store === "costco" && p.value >= 1 && ["pantry", "basics"].includes(a.category)) tips.push({ cls: "save", t: "Bulk lasts for weeks" });
    return tips;
  }

  // ---------- recipe filtering & scoring ----------
  function excludeTerms() {
    return S.diet.exclude.split(/[,\n]/).map((x) => x.trim().toLowerCase()).filter(Boolean);
  }
  function fitsDiet(r) {
    const t = new Set(r.tags);
    if (S.diet.style !== "any" && !t.has(S.diet.style)) return false;
    for (const a of S.diet.avoid) if (!t.has(a)) return false;
    const ex = excludeTerms();
    if (ex.length) {
      const blob = r.title.toLowerCase() + " " + r.ingredients.map((i) => i.text.toLowerCase()).join(" ");
      if (ex.some((e) => blob.includes(e))) return false;
    }
    return true;
  }
  const savory = (r) => !["Dessert", "Baking"].includes(r.course);
  function itemSet(r) { return new Set(r.ingredients.filter((i) => !["basics", "spices"].includes(i.category)).map((i) => i.item)); }
  function jaccard(a, b) { let n = 0; a.forEach((x) => { if (b.has(x)) n++; }); return n / (a.size + b.size - n || 1); }

  function score(r) {
    let s = 0; const why = [];
    const t = new Set(r.tags);
    if (S.diet.goals.includes("high-protein")) { s += r.proteinScore * 1.5 + (t.has("high-protein") ? 2 : -3); if (t.has("high-protein")) why.push("protein-rich"); }
    if (S.diet.goals.includes("high-fiber")) { s += r.fiberScore + (t.has("high-fiber") ? 2 : -2); if (t.has("high-fiber")) why.push("high fiber"); }
    const q = S.quiz;
    if (q.flavor && r.flavor.includes(q.flavor)) { s += 2; why.push(QUIZ[1].options.find((o) => o[0] === q.flavor)[1].toLowerCase()); }
    if (q.format && r.format.includes(q.format)) { s += 2.5; why.push("your kind of dinner"); }
    if (q.time && r.time) {
      const lim = { quick: 35, hour: 65, project: 9999 }[q.time];
      if (r.time <= lim) s += 1; else s -= Math.min(3, (r.time - lim) / 30);
    }
    if (S.household.batch && t.has("batch-friendly")) { s += 1.5; why.push("batch-friendly"); }
    const prof = profile();
    const fresh = r.ingredients.filter((i) => i.produce && !NO_SEASON_DATA_OK.has(i.produce));
    if (fresh.length) {
      const share = fresh.filter((i) => inSeason(i.produce) === true).length / fresh.length;
      s += share * (prof.level >= 1 || prof.flags.local ? 3 : 1.5);
      if (share >= 0.75 && fresh.length >= 2) why.push("in season now");
    }
    if ((prof.level >= 1 || prof.flags.lowMeat) && t.has("vegetarian") && S.diet.style === "any") { s += 0.8; }
    if (prof.value >= 1 && itemSet(r).size && [...itemSet(r)].some((x) => ["lentils", "chickpeas", "white beans", "black beans", "eggs", "tofu"].includes(x))) {
      s += prof.value * 0.6; why.push("budget-friendly protein");
    }
    const picked = S.picks.includes(r.id);
    if (S.picks.length) {
      const sets = S.picks.map((id) => BY_ID[id]).filter(Boolean).map(itemSet);
      const mine = itemSet(r);
      const sim = Math.max(0, ...sets.map((x) => jaccard(mine, x)));
      s += sim * 6;
      if (!picked && sim > 0.2) why.push("similar to recipes you picked");
    }
    if (picked) {
      const bonus = { favorites: 6, mix: 3, surprise: -4 }[q.adventure || "mix"];
      s += bonus; if (bonus > 0) why.unshift("you picked it");
    }
    return { s, why: [...new Set(why)].slice(0, 3) };
  }

  function mainProtein(r) {
    const p = r.ingredients.find((i) => ["meat", "seafood", "protein"].includes(i.category) || ["lentils", "chickpeas", "white beans", "black beans", "eggs"].includes(i.item));
    return p ? p.item : null;
  }

  function slotsNeeded() {
    const h = S.household; const slots = [];
    let dinners = h.dinners, lunches = h.lunches;
    let batches = h.batch ? Math.min(h.batchCount, dinners) : 0;
    // a batch recipe is cooked once (double) and covers two dinners
    for (let i = 0; i < batches; i++) { slots.push({ meal: "Dinner", batch: true, covers: 2 }); dinners -= 2; }
    for (let i = 0; i < Math.max(0, dinners); i++) slots.push({ meal: "Dinner", covers: 1 });
    // leftovers: each dinner is cooked with extra servings that become a lunch
    if (h.style === "leftovers") lunches = Math.max(0, lunches - slots.length);
    for (let i = 0; i < lunches; i++) slots.push({ meal: "Lunch", covers: 1 });
    for (let i = 0; i < h.breakfasts; i++) slots.push({ meal: "Breakfast", covers: 1 });
    return slots;
  }
  function candidatesFor(meal) {
    const courses = { Dinner: ["Dinner", "Lunch"], Lunch: ["Lunch", "Dinner", "Sides"], Breakfast: ["Breakfast"] }[meal];
    return RECIPES.filter((r) => courses.includes(r.course) && fitsDiet(r));
  }
  function servingsFor(slot) {
    const h = S.household;
    let per = h.people * slot.covers;
    if (slot.meal === "Dinner" && h.style === "leftovers") per += h.people;
    if (h.style === "lots") per = Math.ceil(per * 1.5);
    return per;
  }

  function buildPlan(keepLocked) {
    const old = keepLocked && S.plan ? S.plan : [];
    const slots = slotsNeeded();
    const used = new Set(); const proteins = {};
    const plan = slots.map((slot, i) => {
      const prev = old[i];
      if (prev && prev.locked && prev.meal === slot.meal && BY_ID[prev.id]) {
        used.add(prev.id); const mp = mainProtein(BY_ID[prev.id]); if (mp) proteins[mp] = (proteins[mp] || 0) + 1;
        return Object.assign({}, slot, { id: prev.id, locked: true, servings: servingsFor(slot) });
      }
      return Object.assign({}, slot, { id: null, locked: false, servings: servingsFor(slot) });
    });
    plan.forEach((p) => {
      if (p.id) return;
      p.id = pickBest(p, used, proteins);
      if (p.id) { used.add(p.id); const mp = mainProtein(BY_ID[p.id]); if (mp) proteins[mp] = (proteins[mp] || 0) + 1; }
    });
    S.plan = plan; save();
  }
  function pickBest(slot, used, proteins, skip) {
    let best = null, bestS = -1e9;
    for (const r of candidatesFor(slot.meal)) {
      if (used.has(r.id) || (skip && skip.has(r.id))) continue;
      if (slot.batch && !r.tags.includes("batch-friendly")) continue;
      let { s } = score(r);
      const mp = mainProtein(r); if (mp && proteins[mp]) s -= 2.5 * proteins[mp];
      if (s > bestS) { bestS = s; best = r.id; }
    }
    if (!best && slot.batch) return pickBest(Object.assign({}, slot, { batch: false }), used, proteins, skip);
    return best;
  }
  function swap(i) {
    const p = S.plan[i];
    p.tried = (p.tried || []).concat(p.id ? [p.id] : []);
    const used = new Set(S.plan.map((x) => x.id)); const proteins = {};
    S.plan.forEach((x, j) => { if (j !== i && x.id) { const mp = mainProtein(BY_ID[x.id]); if (mp) proteins[mp] = (proteins[mp] || 0) + 1; } });
    let next = pickBest(p, used, proteins, new Set(p.tried));
    if (!next) { p.tried = []; next = pickBest(p, used, proteins, new Set([p.id])); }
    if (next) p.id = next;
    save(); render();
  }

  // ---------- ingredients ----------
  function needed() {
    const agg = {};
    (S.plan || []).forEach((p) => {
      const r = BY_ID[p.id]; if (!r) return;
      const scale = p.servings / (r.servings || 4);
      r.ingredients.forEach((ing) => {
        if (ing.category === "subrecipe") return;   // "1 quantity of the dressing (page 43)": made from the recipe's other lines
        // fresh produce is listed by type ("spinach", "winter squash") so each can follow its own season
        const key = ing.produce || ing.item;
        const a = agg[key] || (agg[key] = { item: key, category: ing.category, amounts: {}, loose: 0, recipes: new Set(), lines: [], produce: [] });
        if (ing.produce) a.produce.push(ing.produce);
        if (ing.qty != null) { const u = ing.unit || "count"; a.amounts[u] = (a.amounts[u] || 0) + ing.qty * scale; } else a.loose++;
        a.recipes.add(r.title); a.lines.push(ing.text);
      });
    });
    return Object.values(agg);
  }
  function fmtQty(n) {
    if (n >= 10) return String(Math.round(n));
    const whole = Math.floor(n), frac = n - whole;
    const marks = [[0, ""], [0.25, "¼"], [1 / 3, "⅓"], [0.5, "½"], [2 / 3, "⅔"], [0.75, "¾"], [1, ""]];
    let best = marks[0]; marks.forEach((m) => { if (Math.abs(frac - m[0]) < Math.abs(frac - best[0])) best = m; });
    const w = best[0] === 1 ? whole + 1 : whole;
    return (w ? String(w) : "") + best[1] || "a little";
  }
  function amountText(a) {
    const parts = Object.entries(a.amounts).map(([u, n]) => {
      if (u === "count") return fmtQty(Math.max(n, 0.25));
      return fmtQty(n) + " " + u;
    });
    if (!parts.length) return "as needed";
    return parts.join(" + ") + (a.loose ? " + a bit more" : "");
  }

  // ---------- store routing ----------
  function parseExtra() {
    const out = { rules: [], skip: [], notes: [], parsed: [] };
    const names = STORES.map((s) => ({ id: s.id, keys: [s.name.toLowerCase(), s.id] }));
    names.find((n) => n.id === "fm").keys.push("farmers market", "farmer's market", "farmers' market", "market");
    names.find((n) => n.id === "gus").keys.push("gus's", "gus", "guss");
    names.find((n) => n.id === "wfm").keys.push("wfm", "whole foods");
    names.find((n) => n.id === "tj").keys.push("tj's", "tjs", "trader joes", "trader joe's");
    const findStore = (txt) => {
      txt = txt.toLowerCase().replace(/[.!]$/, "").trim();
      let hit = null, len = 0;
      names.forEach((n) => n.keys.forEach((k) => { if (txt.includes(k) && k.length > len) { hit = n.id; len = k.length; } }));
      return hit;
    };
    S.extra.split("\n").map((l) => l.trim()).filter(Boolean).forEach((line) => {
      const low = line.toLowerCase();
      let m = low.match(/^(?:skip|avoid|no|not)\s+(.+)$/);
      if (m && findStore(m[1])) { const id = findStore(m[1]); out.skip.push(id); out.parsed.push({ line, ok: true, msg: "Not shopping at " + storeName(id) }); return; }
      m = low.match(/^(?:buy\s+|get\s+)?(.+?)\s+(?:at|from|@)\s+(.+)$/);
      if (m && findStore(m[2])) {
        const id = findStore(m[2]);
        const items = m[1].split(/,|\band\b|&/).map((x) => x.trim().replace(/^the\s+/, "")).filter(Boolean);
        out.rules.push({ items, store: id });
        out.parsed.push({ line, ok: true, msg: items.join(", ") + " → " + storeName(id) });
        return;
      }
      out.notes.push(line); out.parsed.push({ line, ok: false, msg: "Kept as a note on your list" });
    });
    return out;
  }
  function activeStores(extra) { return S.stores.filter((id) => !extra.skip.includes(id)); }
  function routeItem(a, extra) {
    const active = activeStores(extra);
    const ok = (id) => active.includes(id);
    const fallback = () => FALLBACK_ORDER.find(ok) || active[0] || null;
    for (const r of extra.rules) {
      if (r.items.some((x) => a.item.includes(x) || x.includes(a.item) || a.lines.some((l) => l.toLowerCase().includes(x)))) {
        return { store: ok(r.store) ? r.store : fallback(), why: "your instruction" };
      }
    }
    if (ok("fm")) {
      for (const id of fmPrefs()) {
        const pref = FM_PREFS.find((x) => x.id === id); if (!pref) continue;
        if ((pref.categories || []).includes(a.category) || (pref.items || []).includes(a.item)) return { store: "fm", why: "you prefer it from the market" };
      }
    }
    let skippedSeason = false;
    for (const rr of S.rules) {
      if (!rr.on) continue;
      const def = SUGGESTED_RULES.find((x) => x.id === rr.id); if (!def) continue;
      const m = def.match;
      const hit = m.all || (m.categories || []).includes(a.category) || (m.items || []).includes(a.item);
      if (!hit) continue;
      // Farmers' markets only sell what's growing: send out-of-season or non-local produce elsewhere.
      if (rr.store === "fm" && a.category === "produce" && produceStatus(a).status !== "in") { skippedSeason = true; continue; }
      const store = ok(rr.store) ? rr.store : fallback();
      return { store, why: skippedSeason ? "not at the market this time of year" : def.label };
    }
    return { store: fallback(), why: "default" };
  }

  // ---------- rendering ----------
  function setStep(id) { S.step = id; save(); render(); window.scrollTo(0, 0); $("#app").focus({ preventScroll: true }); }
  function stepIndex() { return STEPS.findIndex((s) => s[0] === S.step); }

  function renderSteps() {
    const idx = stepIndex();
    $("#steps").innerHTML = STEPS.map(([id, label], i) =>
      `<button type="button" data-step="${id}" class="${i === idx ? "current" : i < idx ? "done" : ""}" ${i === idx ? 'aria-current="step"' : ""}>${i + 1}. ${label}</button>`).join("");
  }
  function renderFoot() {
    const idx = stepIndex();
    const back = idx > 0 ? `<button class="btn" type="button" data-go="${STEPS[idx - 1][0]}">← Back</button>` : "<span></span>";
    let nextLabel = idx < STEPS.length - 1 ? "Next: " + STEPS[idx + 1][1] + " →" : "";
    if (S.step === "quiz") nextLabel = "Show my recipes →";
    const next = nextLabel ? `<button class="btn primary" type="button" data-go="${STEPS[idx + 1][0]}">${nextLabel}</button>` : `<button class="btn primary" type="button" data-print>Print list</button>`;
    $("#footnav").innerHTML = back + next;
  }

  function stepper(path, val, min, max) {
    return `<span class="stepper"><button type="button" aria-label="decrease" data-inc="${path}" data-d="-1" data-min="${min}" data-max="${max}">−</button><output>${val}</output><button type="button" aria-label="increase" data-inc="${path}" data-d="1" data-min="${min}" data-max="${max}">+</button></span>`;
  }
  function choice(path, value, title, sub, current) {
    return `<button type="button" class="choice" data-set="${path}" data-val="${esc(value)}" aria-pressed="${current === value}">${esc(title)}${sub ? `<small>${esc(sub)}</small>` : ""}</button>`;
  }
  function chip(path, value, label, list) {
    return `<button type="button" class="chip" data-toggle="${path}" data-val="${esc(value)}" aria-pressed="${list.includes(value)}">${esc(label)}</button>`;
  }

  const VIEWS = {
    household() {
      const h = S.household;
      return `<h1>Who are you cooking for?</h1><p class="lede">This sets how much of everything goes on the list.</p>
      <div class="card"><div class="field"><label class="lbl">People you're feeding</label>${stepper("household.people", h.people, 1, 12)}</div>
      <div class="row"><div class="field"><label class="lbl">Dinners this week</label>${stepper("household.dinners", h.dinners, 0, 7)}</div>
      <div class="field"><label class="lbl">Lunches</label>${stepper("household.lunches", h.lunches, 0, 7)}</div>
      <div class="field"><label class="lbl">Breakfasts</label>${stepper("household.breakfasts", h.breakfasts, 0, 7)}</div></div></div>
      <div class="card"><label class="lbl"><b>How much do you want to make?</b></label>
      ${choice("household.style", "exact", "Just enough", "Each recipe sized for one meal", h.style)}
      ${choice("household.style", "leftovers", "Leftovers for lunch", "Dinners make extra, and those cover lunches", h.style)}
      ${choice("household.style", "lots", "Make a lot", "Everything at 1.5×, freezer and snacks welcome", h.style)}</div>
      <div class="card"><label class="check"><input type="checkbox" data-check="household.batch" ${h.batch ? "checked" : ""}><span><b>Plan a batch-cooking session</b><span class="sub">A big-pot recipe is cooked once, doubled, and covers two dinners.</span></span></label>
      ${h.batch ? `<div class="field" style="margin:10px 0 0 30px"><label class="lbl">Batch recipes</label>${stepper("household.batchCount", h.batchCount, 1, 3)}</div>` : ""}</div>`;
    },
    diet() {
      const d = S.diet;
      return `<h1>Your dietary needs</h1><p class="lede">Recipes that don't fit are left out. Protein and fiber are judged from each recipe's ingredients, so treat them as estimates.</p>
      <div class="card"><label class="lbl"><b>Goals</b></label><div class="chips">
        ${chip("diet.goals", "high-protein", "High protein", d.goals)}${chip("diet.goals", "high-fiber", "High fiber", d.goals)}</div></div>
      <div class="card"><label class="lbl"><b>Eating style</b></label><div class="chips">
        ${[["any", "No restriction"], ["pescatarian", "Pescatarian"], ["vegetarian", "Vegetarian"], ["vegan", "Vegan"]].map(([v, l]) =>
          `<button type="button" class="chip" data-set="diet.style" data-val="${v}" aria-pressed="${d.style === v}">${l}</button>`).join("")}</div></div>
      <div class="card"><label class="lbl"><b>Avoid</b></label><div class="chips">
        ${chip("diet.avoid", "dairy-free", "Dairy", d.avoid)}${chip("diet.avoid", "gluten-free", "Gluten", d.avoid)}</div>
        <div class="field" style="margin-top:14px"><label class="lbl" for="exclude">Never include (comma-separated)</label>
        <input type="text" id="exclude" data-text="diet.exclude" value="${esc(d.exclude)}" placeholder="e.g. mushrooms, cilantro, pork"></div></div>
      <p class="muted small">${RECIPES.filter((r) => savory(r) && fitsDiet(r)).length} of your savory recipes fit.</p>`;
    },
    cart() {
      const p = profile();
      const n = Object.keys(S.cart).length;
      return `<h1>What's usually in your cart?</h1><p class="lede">No wrong answers. This helps the app know which tips are useful to you and which would just be noise.</p>
      ${CART.map((q, i) => `<div class="card"><label class="lbl"><b>${i + 1}. ${esc(q.q)}</b></label><div class="chips">
        ${q.options.map((o) => `<button type="button" class="chip" data-set="cart.${q.id}" data-val="${o[0]}" aria-pressed="${S.cart[q.id] === o[0]}" title="${esc(o[2])}">${esc(o[1])}</button>`).join("")}</div></div>`).join("")}
      ${n >= 3 ? `<div class="persona" aria-live="polite"><div class="small" style="opacity:.8;text-transform:uppercase;letter-spacing:1.5px">Your shopping style</div>
        <h2>The ${shopperTitle(p)}</h2><p style="margin:0">${shopperBlurb(p)}</p></div>` : `<p class="muted small">Answer ${3 - n} more to see your shopping style.</p>`}`;
    },
    inspire() {
      const q = inspireQuery.toLowerCase();
      const list = RECIPES.filter((r) => savory(r) && fitsDiet(r) && (!q || r.title.toLowerCase().includes(q) || r.ingredients.some((i) => i.item.includes(q))));
      return `<h1>Which recipes inspire you?</h1><p class="lede">Tap a few that sound good this week (3 to 8 is plenty). They steer the suggestions toward similar flavors and ingredients.</p>
      <div class="row noprint" style="margin-bottom:14px"><input type="text" id="search" placeholder="Search by name or ingredient (e.g. lentil, salmon)" value="${esc(inspireQuery)}" style="max-width:420px">
      <span class="muted">${S.picks.length} picked</span></div>
      <div class="grid">${list.map((r) => {
        const on = S.picks.includes(r.id);
        return `<button type="button" class="rcard" data-pick="${r.id}" aria-pressed="${on}"><span class="heart" aria-hidden="true">${on ? "♥" : "♡"}</span>
        <span class="t">${esc(r.title)}</span><span class="muted small">${esc(r.course)}${r.time ? " · " + r.time + " min" : ""}</span>
        <span class="tags">${r.tags.filter((t) => ["high-protein", "high-fiber", "batch-friendly"].includes(t)).map((t) => `<span class="tag good">${t}</span>`).join("")}</span></button>`;
      }).join("") || '<p class="muted">No recipes match. Loosen the diet filters or the search.</p>'}</div>`;
    },
    quiz() {
      const done = QUIZ.every((x) => S.quiz[x.id]);
      return `<h1>What's your cooking personality?</h1><p class="lede">Five quick questions. Your answers and your picks shape the week's recipes.</p>
      ${QUIZ.map((x, n) => `<div class="card"><label class="lbl"><b>${n + 1}. ${esc(x.q)}</b></label>${x.options.map((o) => choice("quiz." + x.id, o[0], o[1], o[2], S.quiz[x.id])).join("")}</div>`).join("")}
      ${done ? personaCard() : ""}`;
    },
    plan() {
      if (!S.plan || !S.plan.length || S.plan.some((p) => p.id && !BY_ID[p.id])) buildPlan(false);
      const items = S.plan.map((p, i) => {
        const r = BY_ID[p.id];
        if (!r) return `<div class="card"><span class="slot">${p.meal}</span><p class="muted">No recipe fits this slot with your filters.</p></div>`;
        const { why } = score(r);
        return `<div class="card plan-item"><div><div class="slot">${p.meal}${p.batch ? " · batch cook (covers 2 dinners)" : ""}</div>
          <div><b>${esc(r.title)}</b> <span class="muted small">${r.time ? r.time + " min" + (r.timeEstimated ? " (est.)" : "") : ""}</span></div>
          <div class="why">Makes ${p.servings} servings${why.length ? " · " + esc(why.join(", ")) : ""}</div>
          <div class="tags">${r.tags.filter((t) => ["high-protein", "high-fiber", "vegetarian", "vegan", "gluten-free", "dairy-free"].includes(t)).map((t) => `<span class="tag">${t}</span>`).join("")}</div></div>
          <div class="row" style="flex-wrap:nowrap"><button type="button" class="btn" data-lock="${i}" aria-pressed="${!!p.locked}">${p.locked ? "🔒 Kept" : "Keep"}</button>
          <button type="button" class="btn" data-swap="${i}" ${p.locked ? "disabled" : ""}>Swap</button></div></div>`;
      }).join("");
      return `<h1>This week's recipes</h1><p class="lede">Picked from your library for your diet, quiz and picks. Keep the ones you like and swap the rest. Full recipes are in <a href="${LIBRARY_URL}" target="_blank" rel="noopener">your recipe library</a>.</p>
        ${S.quiz.format && S.quiz.flavor ? `<div class="banner">Cooking as <b>The ${PERSONA_ADJ[S.quiz.flavor]} ${PERSONA_NOUN[S.quiz.format]}</b>.</div>` : ""}
        ${items || '<p class="muted">Add some meals on the Household step.</p>'}
        <button type="button" class="btn noprint" data-reshuffle>Regenerate the ones I haven't kept</button>`;
    },
    pantry() {
      const need = needed();
      if (!S._pantryInit) {
        const have = new Set(S.pantryHave.concat(S.staples));
        need.forEach((a) => { if (PANTRY_DEFAULT_HAVE.has(a.item)) have.add(a.item); });
        S.pantryHave = [...have]; S._pantryInit = true; save();
      }
      const groups = {};
      need.forEach((a) => (groups[a.category] = groups[a.category] || []).push(a));
      const order = ["basics", "spices", "pantry", "dairy", "protein", "produce", "meat", "seafood", "bakery", "frozen", "other"];
      return `<h1>What's already in your kitchen?</h1><p class="lede">Check everything you already have enough of. Checked items stay off the shopping list.</p>
      <div class="row noprint" style="margin-bottom:14px"><button type="button" class="btn" data-haveall="basics">I have all the basics</button>
      <button type="button" class="btn" data-haveall="spices">I have all the spices</button><button type="button" class="btn" data-haveall="pantry">I have all the pantry items</button>
      <button type="button" class="btn" data-havenone>Uncheck all</button></div>
      ${order.filter((c) => groups[c]).map((c) => `<div class="card"><h2 style="margin-top:0">${CATEGORY_LABEL[c]}</h2><div class="checklist">
        ${groups[c].sort((a, b) => a.item.localeCompare(b.item)).map((a) => `<label class="check"><input type="checkbox" data-have="${esc(a.item)}" ${S.pantryHave.includes(a.item) ? "checked" : ""}>
        <span>${esc(a.item)}<span class="sub">${esc(amountText(a))} · ${esc([...a.recipes].slice(0, 2).join(", "))}${a.recipes.size > 2 ? " +" + (a.recipes.size - 2) : ""}</span></span></label>`).join("")}</div></div>`).join("")}
      <div class="card"><label class="check"><input type="checkbox" data-remember ${S.rememberStaples ? "checked" : ""}><span><b>Remember what I checked as my staples</b><span class="sub">Next week these start checked.</span></span></label></div>`;
    },
    stores() {
      const extra = parseExtra();
      return `<h1>Where do you shop?</h1><p class="lede">Choose your stores, adjust the suggested rules, and add your own instructions.</p>
      <div class="card"><label class="lbl"><b>Stores this week</b></label><div class="chips">${STORES.map((s) => chip("stores", s.id, s.name, S.stores)).join("")}</div></div>
      <div class="card"><label class="lbl"><b>Suggested rules</b> <span class="muted small">Rules are applied top to bottom; the first match wins.</span></label>
      ${SUGGESTED_RULES.map((def) => { const r = S.rules.find((x) => x.id === def.id) || def;
        return `<div class="rule"><input type="checkbox" data-ruleon="${def.id}" ${r.on ? "checked" : ""} aria-label="use rule"><span style="flex:1">${esc(def.label)}</span>
        <select data-rulestore="${def.id}" aria-label="store for ${esc(def.label)}">${STORES.map((s) => `<option value="${s.id}" ${s.id === r.store ? "selected" : ""}>${esc(s.name)}</option>`).join("")}</select></div>`; }).join("")}
      </div>
      ${S.stores.includes("fm") ? marketPrefsCard() : ""}
      <div class="card"><label class="lbl" for="extra"><b>Anything else?</b> <span class="muted small">One instruction per line.</span></label>
      <textarea id="extra" data-text="extra" placeholder="eggs at the farmers market&#10;salmon from Gus's&#10;skip Costco this week&#10;buy organic berries">${esc(S.extra)}</textarea>
      <p class="muted small">Lines like "<i>item</i> at <i>store</i>" or "skip <i>store</i>" change the routing. Anything else is kept as a note on your list.</p>
      <ul class="parse" id="parse">${parseHtml(extra)}</ul></div>`;
    },
    list() {
      const extra = parseExtra();
      const buy = needed().filter((a) => !S.pantryHave.includes(a.item));
      const by = {};
      buy.forEach((a) => { const r = routeItem(a, extra); const k = r.store || "none"; (by[k] = by[k] || []).push(Object.assign({ why: r.why }, a)); });
      const order = STORES.map((s) => s.id).concat(["none"]).filter((k) => by[k]);
      const recipes = (S.plan || []).map((p) => BY_ID[p.id]).filter(Boolean);
      const tipHtml = (a, k) => tipsFor(a, k).map((t) => t.href
        ? `<a class="tag ${t.cls}" href="${t.href}" target="_blank" rel="noopener">${esc(t.t)}</a>` : `<span class="tag ${t.cls}">${esc(t.t)}</span>`).join("");
      return `<h1>Your shopping list</h1><p class="lede">${buy.length} items across ${order.length} store${order.length === 1 ? "" : "s"} for ${S.household.people} ${S.household.people === 1 ? "person" : "people"}. Amounts are scaled from each recipe's servings and rounded.</p>
      ${weekCard(buy, by, recipes)}
      <div class="row noprint" style="margin-bottom:16px"><button type="button" class="btn" data-copy>Copy list as text</button><button type="button" class="btn" data-print>Print</button></div>
      ${order.map((k) => `<div class="card"><div class="store-head"><h2>${k === "none" ? "No store selected" : esc(storeName(k))}</h2><span class="muted small">${by[k].length} items</span></div>
        <div class="checklist" style="margin-top:10px">${by[k].sort((a, b) => a.category.localeCompare(b.category) || a.item.localeCompare(b.item)).map((a) => {
          const got = S.bought.includes(a.item);
          return `<label class="check"><input type="checkbox" data-bought="${esc(a.item)}" ${got ? "checked" : ""}><span class="${got ? "done-item" : ""}">${esc(a.item)} <b>${esc(amountText(a))}</b>
          <span class="sub" title="${esc(a.lines.join("\n"))}">${esc([...a.recipes].join(", "))}${/^(you|your|not )/.test(a.why || "") ? " · " + esc(a.why) : ""}</span><span class="tags">${tipHtml(a, k)}</span></span></label>`; }).join("")}</div>
        ${k === "fm" ? marketsPanel(by[k]) : ""}</div>`).join("")}
      ${extra.notes.length ? `<div class="card"><h2 style="margin-top:0">Your notes</h2><ul>${extra.notes.map((n) => `<li>${esc(n)}</li>`).join("")}</ul></div>` : ""}
      <div class="card"><h2 style="margin-top:0">Recipes this week</h2><ul>${recipes.map((r) => `<li>${esc(r.title)}${r.url ? ` · <a href="${esc(r.url)}" target="_blank" rel="noopener">original</a>` : ""}</li>`).join("")}</ul>
      <p class="muted small">Hover an item to see the exact recipe lines it came from. Open <a href="${LIBRARY_URL}" target="_blank" rel="noopener">your recipe library</a> for the full methods.</p></div>`;
    },
  };

  function personaCard() {
    const q = S.quiz;
    const name = `The ${PERSONA_ADJ[q.flavor]} ${PERSONA_NOUN[q.format]}`;
    const time = { quick: "Weeknights stay under about 30 minutes.", hour: "Weeknights can run up to an hour.", project: "Long cooks are welcome." }[q.time];
    const adv = { favorites: "Your picks come first.", mix: "Your picks are mixed with similar recipes.", surprise: "Your picks set the vibe, and the plan leans toward recipes you didn't pick." }[q.adventure];
    const rhythm = q.rhythm === "prep" ? " You like to prep ahead, so turn on batch cooking on the Household step if it's off." : "";
    return `<div class="persona" aria-live="polite"><div class="small" style="opacity:.8;text-transform:uppercase;letter-spacing:1.5px">Your cooking personality</div>
      <h2>${name}</h2><p style="margin:0">${PERSONA_BLURB[q.format]} ${time} ${adv}${rhythm}</p></div>`;
  }
  // A small, honest scoreboard: counts only, no invented savings or carbon numbers.
  function weekCard(buy, by, recipes) {
    const p = profile();
    const fresh = buy.filter((a) => a.category === "produce" && produceStatus(a).status);
    const inS = fresh.filter((a) => produceStatus(a).status === "in").length;
    const meatless = (S.plan || []).filter((x) => BY_ID[x.id] && BY_ID[x.id].tags.includes("vegetarian")).length;
    const local = (by.fm || []).length;
    const savers = buy.reduce((n, a) => n + tipsFor(a, routeItem(a, parseExtra()).store).filter((t) => t.cls === "save").length, 0);
    const stats = [
      [`${inS}/${fresh.length}`, "fresh produce in season"],
      [`${meatless}/${(S.plan || []).length}`, "meatless meals"],
      [String(local), "items from local farms"],
    ];
    if (p.value >= 1) stats.push([String(savers), "money-saving tips"]);
    const challenge = weeklyChallenge(p, buy);
    return `<div class="card week"><div class="row" style="justify-content:space-between"><b>Your week</b>${p.answered ? `<span class="muted small">The ${shopperTitle(p)}</span>` : ""}</div>
      <div class="stats">${stats.map(([n, l]) => `<div class="stat"><span class="n">${n}</span><span class="l">${l}</span></div>`).join("")}</div>
      ${challenge ? `<div class="banner" style="margin:12px 0 0">🎯 <b>Try this week:</b> ${esc(challenge)}</div>` : ""}</div>`;
  }
  function weeklyChallenge(p, buy) {
    const has = (pred) => buy.some(pred);
    const ideas = upgradeIdeas();
    if (ideas.length) return `pick up ${ideas[0].label} at the market. You already buy ${ideas[0].have}, so see if you like them as much.`;
    if (p.level === 0 && has((a) => a.produce.some((n) => DIRTY.has(n)))) return "buy just one Dirty Dozen item organic. Start with whatever leafy green or berry is on your list.";
    if (has((a) => a.category === "produce" && produceStatus(a).status === "out")) return "swap one out-of-season item for something on the market list, or use frozen.";
    if (p.value >= 1) return "cook the batch recipe twice as big and freeze half for next week.";
    return "bring your own bags and buy loose produce instead of packaged.";
  }
  function marketPrefsCard() {
    const prefs = fmPrefs(); const ideas = upgradeIdeas();
    const seasonal = needed().filter((a) => a.category === "produce" && !S.pantryHave.includes(a.item));
    const inNow = seasonal.filter((a) => produceStatus(a).status === "in").map((a) => a.item);
    const outNow = seasonal.filter((a) => produceStatus(a).status !== "in").map((a) => a.item);
    return `<div class="card"><label class="lbl"><b>Farmers' market</b></label>
      <p class="small" style="margin-top:0">Produce goes to the market only when it's in season in ${MONTH_NAME}.
      ${inNow.length ? `<br><span class="ok">🌱 At the market now: ${esc(inNow.join(", "))}</span>` : ""}
      ${outNow.length ? `<br><span class="note">Elsewhere this week (out of season or not grown locally): ${esc(outNow.join(", "))}</span>` : ""}</p>
      <label class="lbl" style="margin-top:12px">Also buy these from the market</label>
      ${FM_PREFS.map((f) => `<label class="check"><input type="checkbox" data-fmpref="${f.id}" ${prefs.includes(f.id) ? "checked" : ""}><span>${esc(f.label)}</span></label>`).join("")}
      ${ideas.length ? `<div class="banner" style="margin-top:10px">${ideas.map((i) => `💡 ${esc(i.text)}${prefs.includes(i.pref) ? "" : ` <button type="button" class="textbtn" data-fmadd="${i.pref}">Add to market list</button>`}`).join("<br>")}</div>` : ""}
      <label class="lbl" style="margin-top:12px">Markets you go to <span class="muted small">(leave empty to see all)</span></label>
      <div class="chips">${MARKETS.map((m) => chip("markets", m.id, `${m.day} · ${m.name}`, S.markets)).join("")}</div></div>`;
  }
  function marketsPanel(items) {
    const list = S.markets.length ? MARKETS.filter((m) => S.markets.includes(m.id)) : MARKETS;
    const needsFarm = items.some((a) => a.category !== "produce");
    return `<details class="small" style="margin-top:10px" ${S.markets.length ? "open" : ""}><summary><b>Where to go</b> (${list.length} market${list.length === 1 ? "" : "s"})</summary>
      <p class="muted">Any of these may carry what's in season. Stalls change week to week, so this is not an inventory check.
      ${needsFarm ? " For meat, eggs and dairy, larger markets have more farms to pick from: Foodwise says Saturday's Ferry Plaza market has more than 100 vendors." : ""}</p>
      <ul>${list.map((m) => `<li><b>${esc(m.day)}</b> ${m.url ? `<a href="${m.url}" target="_blank" rel="noopener">${esc(m.name)}</a>` : esc(m.name)}, ${esc(m.hours)}, ${esc(m.where)}${m.seasonal ? " (seasonal)" : ""}</li>`).join("")}</ul>
      <p class="muted">Days and hours from <a href="${MARKETS_SOURCE}" target="_blank" rel="noopener">Edible San Francisco</a> (July 2025). Check before you go.</p></details>`;
  }
  function shopperBlurb(p) {
    const lvl = [
      "You'll get a short list with a few easy wins, like the one item most worth buying organic.",
      "You'll see what's in season, where organic is worth it, and where conventional is just fine.",
      "You'll see seasonality, organic picks, and farm-raised options for meat, eggs and dairy at the market.",
    ][p.level];
    const val = [
      " Price tips stay quiet.",
      " You'll also see where to save, like Clean Fifteen produce and frozen berries out of season.",
      " Savings come first: bulk staples, cheap proteins like beans and lentils, and where conventional is fine.",
    ][p.value];
    return lvl + val;
  }
  function parseHtml(extra) {
    return extra.parsed.map((p) => `<li class="${p.ok ? "ok" : "note"}">${p.ok ? "✓" : "✎"} “${esc(p.line)}”: ${esc(p.msg)}</li>`).join("");
  }

  function render() {
    renderSteps(); renderFoot();
    $("#app").innerHTML = VIEWS[S.step]();
  }

  // ---------- events ----------
  function getPath(path) { return path.split(".").reduce((o, k) => o[k], S); }
  function setPath(path, v) { const ks = path.split("."); const last = ks.pop(); ks.reduce((o, k) => o[k], S)[last] = v; }
  const PLAN_INPUTS = /^(household|diet|quiz|picks|cart)/;
  function invalidate(path) { if (PLAN_INPUTS.test(path)) { if (S.plan) buildPlan(true); S._pantryInit = false; } }

  document.addEventListener("click", (e) => {
    const t = e.target.closest("button"); if (!t) return;
    const d = t.dataset;
    if (d.step) return setStep(d.step);
    if (d.go) { if (S.step === "quiz" || d.go === "plan") { if (!S.plan) buildPlan(false); } return setStep(d.go); }
    if (d.inc) { const v = Math.min(+d.max, Math.max(+d.min, getPath(d.inc) + +d.d)); setPath(d.inc, v); invalidate(d.inc); save(); return render(); }
    if (d.set) { setPath(d.set, d.val); invalidate(d.set); save(); return render(); }
    if (d.toggle) { const a = getPath(d.toggle); const i = a.indexOf(d.val); if (i >= 0) a.splice(i, 1); else a.push(d.val); invalidate(d.toggle); save(); return render(); }
    if (d.pick) { const i = S.picks.indexOf(d.pick); if (i >= 0) S.picks.splice(i, 1); else S.picks.push(d.pick); invalidate("picks"); save(); return render(); }
    if (d.swap) return swap(+d.swap);
    if (d.fmadd) { const set = new Set(fmPrefs()); set.add(d.fmadd); S.fmPrefs = [...set]; save(); return render(); }
    if (d.lock) { const p = S.plan[+d.lock]; p.locked = !p.locked; S._pantryInit = false; save(); return render(); }
    if (d.reshuffle != null) { S.plan.forEach((p) => { if (!p.locked) p.id = null; }); buildPlanFromCurrent(); return render(); }
    if (d.haveall) { const set = new Set(S.pantryHave); needed().filter((a) => a.category === d.haveall).forEach((a) => set.add(a.item)); S.pantryHave = [...set]; syncStaples(); save(); return render(); }
    if (d.havenone != null) { S.pantryHave = []; syncStaples(); save(); return render(); }
    if (d.copy != null) return copyList();
    if (d.print != null) return window.print();
  });
  document.getElementById("startOver").addEventListener("click", () => {
    const keep = { staples: S.staples, rememberStaples: S.rememberStaples, rules: S.rules, extra: S.extra, stores: S.stores };
    S = Object.assign(defaults(), keep); save(); render();
  });
  document.addEventListener("change", (e) => {
    const t = e.target; const d = t.dataset;
    if (d.check) { setPath(d.check, t.checked); invalidate(d.check); save(); return render(); }
    if (d.have) { const set = new Set(S.pantryHave); t.checked ? set.add(d.have) : set.delete(d.have); S.pantryHave = [...set]; syncStaples(); save(); return; }
    if (d.remember != null) { S.rememberStaples = t.checked; syncStaples(); save(); return; }
    if (d.fmpref) { const set = new Set(fmPrefs()); t.checked ? set.add(d.fmpref) : set.delete(d.fmpref); S.fmPrefs = [...set]; save(); return render(); }
    if (d.ruleon) { S.rules.find((r) => r.id === d.ruleon).on = t.checked; save(); return; }
    if (d.rulestore) { S.rules.find((r) => r.id === d.rulestore).store = t.value; save(); return; }
    if (d.bought) { const set = new Set(S.bought); t.checked ? set.add(d.bought) : set.delete(d.bought); S.bought = [...set]; save(); return render(); }
  });
  document.addEventListener("input", (e) => {
    const t = e.target;
    if (t.id === "search") { inspireQuery = t.value; const pos = t.selectionStart; render(); const s = $("#search"); s.focus(); s.setSelectionRange(pos, pos); return; }
    if (t.dataset.text) {
      setPath(t.dataset.text, t.value); save();
      if (t.dataset.text === "extra") $("#parse").innerHTML = parseHtml(parseExtra());
      if (t.dataset.text === "diet.exclude") invalidate("diet");
    }
  });

  function buildPlanFromCurrent() {
    const used = new Set(S.plan.filter((p) => p.id).map((p) => p.id)); const proteins = {};
    S.plan.forEach((p) => { if (p.id) { const mp = mainProtein(BY_ID[p.id]); if (mp) proteins[mp] = (proteins[mp] || 0) + 1; } });
    S.plan.forEach((p) => { if (!p.id) { p.tried = []; p.id = pickBest(p, used, proteins, new Set()); if (p.id) { used.add(p.id); const mp = mainProtein(BY_ID[p.id]); if (mp) proteins[mp] = (proteins[mp] || 0) + 1; } } });
    S._pantryInit = false; save();
  }
  function syncStaples() { if (S.rememberStaples) S.staples = [...S.pantryHave]; }

  function copyList() {
    const extra = parseExtra();
    const buy = needed().filter((a) => !S.pantryHave.includes(a.item));
    const by = {};
    buy.forEach((a) => { const k = routeItem(a, extra).store || "none"; (by[k] = by[k] || []).push(a); });
    const txt = Object.entries(by).map(([k, arr]) => (k === "none" ? "No store" : storeName(k)).toUpperCase() + "\n" +
      arr.map((a) => "- " + a.item + " (" + amountText(a) + ")").join("\n")).join("\n\n") + (extra.notes.length ? "\n\nNOTES\n" + extra.notes.map((n) => "- " + n).join("\n") : "");
    navigator.clipboard.writeText(txt).then(() => alert("Copied."), () => prompt("Copy your list:", txt));
  }

  fetch("data/seasonality.json").then((r) => r.json()).then((d) => { SEASON = d; }).catch(() => { /* no seasonality: produce stays at its rule's store */ })
    .then(() => fetch("data/recipes.json")).then((r) => r.json()).then((data) => {
    RECIPES = data.recipes; BY_ID = Object.fromEntries(RECIPES.map((r) => [r.id, r]));
    S.picks = S.picks.filter((id) => BY_ID[id]);
    render();
  }).catch(() => { $("#app").innerHTML = '<p>Could not load the recipe library. Refresh to try again.</p>'; });
})();
