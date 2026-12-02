const CATEGORIES = [
  { id: 'fruiting',  label: 'Fruiting Vegetables', icon: '🍅' },
  { id: 'brassica',  label: 'Brassicas',            icon: '🥦' },
  { id: 'greens',    label: 'Leafy Greens',         icon: '🥗' },
  { id: 'root',      label: 'Root Vegetables',      icon: '🥕' },
  { id: 'allium',    label: 'Alliums',              icon: '🧅' },
  { id: 'herb',      label: 'Herbs',                icon: '🌿' },
];

// plantSpacing     = inches between plants within a row (vertical)
// rowSpacing       = inches between rows (horizontal)
// yieldWeight      = grams estimated per harvest unit
// yieldMultiplier  = harvest units per plant (3 for multisown, else 1)
// daysToHarvest    = days from planting to harvest-ready
const PLANTS = [
  // ── Fruiting ─────────────────────────────────────────────────────────────
  { id: 'tomato',        name: 'Tomato',               emoji: '🍅', category: 'fruiting', color: '#e74c3c', plantSpacing: 24,  rowSpacing: 36,  yieldWeight: 3500, yieldMultiplier: 1, daysToHarvest:  75, tip: 'Stake or cage. Deep water, full sun.' },
  { id: 'cherry-tomato', name: 'Cherry Tomato',        emoji: '🍅', category: 'fruiting', color: '#c0392b', plantSpacing: 18,  rowSpacing: 30,  yieldWeight: 2000, yieldMultiplier: 1, daysToHarvest:  65, tip: 'Very productive. Full sun.' },
  { id: 'pepper',        name: 'Pepper',               emoji: '🫑', category: 'fruiting', color: '#e67e22', plantSpacing: 14,  rowSpacing: 18,  yieldWeight:  600, yieldMultiplier: 1, daysToHarvest:  75, tip: 'Warm soil required. Full sun.' },
  { id: 'eggplant',      name: 'Eggplant',             emoji: '🍆', category: 'fruiting', color: '#8e44ad', plantSpacing: 18,  rowSpacing: 24,  yieldWeight: 1500, yieldMultiplier: 1, daysToHarvest:  80, tip: 'Loves heat. Full sun.' },
  { id: 'cucumber',      name: 'Cucumber',             emoji: '🥒', category: 'fruiting', color: '#27ae60', plantSpacing: 12,  rowSpacing: 36,  yieldWeight: 3000, yieldMultiplier: 1, daysToHarvest:  55, tip: 'Trellis saves space. Full sun.' },
  { id: 'zucchini',      name: 'Zucchini',             emoji: '🥒', category: 'fruiting', color: '#2ecc71', plantSpacing: 24,  rowSpacing: 36,  yieldWeight: 5000, yieldMultiplier: 1, daysToHarvest:  50, tip: 'Large plant. Needs space.' },
  { id: 'squash',        name: 'Winter Squash',        emoji: '🎃', category: 'fruiting', color: '#e59866', plantSpacing: 36,  rowSpacing: 48,  yieldWeight: 3000, yieldMultiplier: 1, daysToHarvest: 100, tip: 'Vining. Needs lots of room.' },
  { id: 'pumpkin',       name: 'Pumpkin',              emoji: '🎃', category: 'fruiting', color: '#e67e22', plantSpacing: 36,  rowSpacing: 48,  yieldWeight: 5000, yieldMultiplier: 1, daysToHarvest: 110, tip: 'Full sun. Long season.' },
  { id: 'melon',         name: 'Melon',                emoji: '🍈', category: 'fruiting', color: '#f7dc6f', plantSpacing: 36,  rowSpacing: 60,  yieldWeight: 4000, yieldMultiplier: 1, daysToHarvest:  90, tip: 'Very long season. Full sun.' },
  { id: 'corn',          name: 'Corn',                 emoji: '🌽', category: 'fruiting', color: '#f4d03f', plantSpacing:  6,  rowSpacing: 30,  yieldWeight:  250, yieldMultiplier: 1, daysToHarvest:  75, tip: 'Plant in blocks for pollination.' },
  { id: 'peas',          name: 'Peas',                 emoji: '🫛', category: 'fruiting', color: '#a9dfbf', plantSpacing:  3,  rowSpacing: 18,  yieldWeight:  200, yieldMultiplier: 1, daysToHarvest:  60, tip: 'Cool weather. Trellis needed.' },
  { id: 'beans-bush',    name: 'Bush Beans',           emoji: '🫘', category: 'fruiting', color: '#58d68d', plantSpacing:  4,  rowSpacing: 18,  yieldWeight:  350, yieldMultiplier: 1, daysToHarvest:  55, tip: 'No support needed. Full sun.' },
  { id: 'beans-pole',    name: 'Pole Beans',           emoji: '🫘', category: 'fruiting', color: '#1e8449', plantSpacing:  3,  rowSpacing: 24,  yieldWeight:  500, yieldMultiplier: 1, daysToHarvest:  65, tip: 'Trellis required. High yield.' },
  { id: 'strawberry',    name: 'Strawberry',           emoji: '🍓', category: 'fruiting', color: '#e74c3c', plantSpacing: 12,  rowSpacing: 24,  yieldWeight:  300, yieldMultiplier: 1, daysToHarvest:  30, tip: 'Perennial. Runners spread. Net from birds.' },

  // ── Brassica ──────────────────────────────────────────────────────────────
  { id: 'broccoli',      name: 'Broccoli',             emoji: '🥦', category: 'brassica', color: '#1a5276', plantSpacing: 18,  rowSpacing: 24,  yieldWeight:  500, yieldMultiplier: 1, daysToHarvest:  80, tip: 'Cool season. Cut and it regrows.' },
  { id: 'cabbage',       name: 'Cabbage',              emoji: '🥬', category: 'brassica', color: '#2471a3', plantSpacing: 12,  rowSpacing: 12,  yieldWeight: 1000, yieldMultiplier: 1, daysToHarvest:  80, tip: 'Cool season. Needs consistent water.' },
  { id: 'cauliflower',   name: 'Cauliflower',          emoji: '🥦', category: 'brassica', color: '#d5d8dc', plantSpacing: 18,  rowSpacing: 24,  yieldWeight:  700, yieldMultiplier: 1, daysToHarvest:  85, tip: 'Blanch heads by tying leaves.' },
  { id: 'kale',          name: 'Kale',                 emoji: '🥬', category: 'brassica', color: '#145a32', plantSpacing: 12,  rowSpacing: 18,  yieldWeight:  600, yieldMultiplier: 1, daysToHarvest:  55, tip: 'Frost hardy. Very productive.' },
  { id: 'brussels',      name: 'Brussels Sprouts',     emoji: '🫛', category: 'brassica', color: '#1e8449', plantSpacing: 18,  rowSpacing: 24,  yieldWeight:  350, yieldMultiplier: 1, daysToHarvest: 100, tip: 'Long season (90 days+).' },
  { id: 'kohlrabi',      name: 'Kohlrabi',             emoji: '🥦', category: 'brassica', color: '#76d7c4', plantSpacing:  6,  rowSpacing: 12,  yieldWeight:  250, yieldMultiplier: 1, daysToHarvest:  50, tip: 'Fast crop. Harvest small.' },

  // ── Leafy Greens ──────────────────────────────────────────────────────────
  { id: 'lettuce-leaf',  name: 'Leaf Lettuce',         emoji: '🥗', category: 'greens',   color: '#52be80', plantSpacing:  6,  rowSpacing: 12,  yieldWeight:  200, yieldMultiplier: 1, daysToHarvest:  45, tip: 'Cut-and-come-again. Part shade OK.' },
  { id: 'lettuce-head',  name: 'Head Lettuce',         emoji: '🥬', category: 'greens',   color: '#82e0aa', plantSpacing: 12,  rowSpacing: 14,  yieldWeight:  450, yieldMultiplier: 1, daysToHarvest:  65, tip: 'Bolts in heat. Succession plant.' },
  { id: 'spinach',       name: 'Spinach',              emoji: '🥬', category: 'greens',   color: '#196f3d', plantSpacing:  4,  rowSpacing:  8,  yieldWeight:  120, yieldMultiplier: 1, daysToHarvest:  40, tip: 'Cool weather. Shade extends season.' },
  { id: 'chard',         name: 'Swiss Chard',          emoji: '🌈', category: 'greens',   color: '#d4e6f1', plantSpacing:  8,  rowSpacing: 18,  yieldWeight:  300, yieldMultiplier: 1, daysToHarvest:  55, tip: 'Heat tolerant leafy green.' },
  { id: 'arugula',       name: 'Arugula',              emoji: '🌿', category: 'greens',   color: '#1d8348', plantSpacing:  4,  rowSpacing:  8,  yieldWeight:   80, yieldMultiplier: 1, daysToHarvest:  35, tip: 'Fast growing. Peppery flavour.' },
  { id: 'collards',      name: 'Collard Greens',       emoji: '🥬', category: 'greens',   color: '#0b5345', plantSpacing: 12,  rowSpacing: 24,  yieldWeight:  350, yieldMultiplier: 1, daysToHarvest:  65, tip: 'Heat and frost tolerant.' },

  // ── Root Vegetables ───────────────────────────────────────────────────────
  { id: 'carrot',        name: 'Carrot',               emoji: '🥕', category: 'root',     color: '#e67e22', plantSpacing:  3,  rowSpacing: 10,  yieldWeight:   80, yieldMultiplier: 1, daysToHarvest:  70, tip: 'Needs loose, deep soil.' },
  { id: 'beet',          name: 'Beet',                 emoji: '🫐', category: 'root',     color: '#922b21', plantSpacing:  4,  rowSpacing: 12,  yieldWeight:  150, yieldMultiplier: 1, daysToHarvest:  60, tip: 'Edible leaves and roots.' },
  { id: 'beet-multi',    name: 'Beetroot (Multisown)', emoji: '🫐', category: 'root',     color: '#6e2018', plantSpacing:  5.5,rowSpacing:  5.5,yieldWeight:  150, yieldMultiplier: 3, daysToHarvest:  60, tip: 'Multisown clumps (≈14cm × 14cm). 3-4 seeds per station.' },
  { id: 'radish',        name: 'Radish',               emoji: '🔴', category: 'root',     color: '#c0392b', plantSpacing:  2,  rowSpacing:  4,  yieldWeight:   20, yieldMultiplier: 1, daysToHarvest:  25, tip: '25-day harvest. Fill gaps.' },
  { id: 'turnip',        name: 'Turnip',               emoji: '⚪', category: 'root',     color: '#d7dbdd', plantSpacing:  4,  rowSpacing: 12,  yieldWeight:  200, yieldMultiplier: 1, daysToHarvest:  50, tip: 'Cool season dual-purpose crop.' },
  { id: 'turnip-multi',  name: 'Turnip (Multisown)',   emoji: '⚪', category: 'root',     color: '#b2bec3', plantSpacing:  9,  rowSpacing:  9,  yieldWeight:  200, yieldMultiplier: 3, daysToHarvest:  50, tip: 'Multisown clumps. 3-4 seeds per station. Thin after germination.' },
  { id: 'parsnip',       name: 'Parsnip',              emoji: '🤍', category: 'root',     color: '#fdebd0', plantSpacing:  4,  rowSpacing: 18,  yieldWeight:  180, yieldMultiplier: 1, daysToHarvest: 120, tip: 'Long season. Sweetens after frost.' },
  { id: 'potato',        name: 'Potato',               emoji: '🥔', category: 'root',     color: '#a04000', plantSpacing: 12,  rowSpacing: 30,  yieldWeight:  600, yieldMultiplier: 1, daysToHarvest:  90, tip: 'Mound soil as it grows.' },
  { id: 'sweet-potato',  name: 'Sweet Potato',         emoji: '🍠', category: 'root',     color: '#cb4335', plantSpacing: 12,  rowSpacing: 36,  yieldWeight:  900, yieldMultiplier: 1, daysToHarvest: 100, tip: 'Warm season. Vining habit.' },

  // ── Alliums ───────────────────────────────────────────────────────────────
  { id: 'onion',         name: 'Onion',                emoji: '🧅', category: 'allium',   color: '#9b59b6', plantSpacing:  4,  rowSpacing: 12,  yieldWeight:  120, yieldMultiplier: 1, daysToHarvest: 100, tip: 'Good pest deterrent plant.' },
  { id: 'garlic',        name: 'Garlic',               emoji: '🧄', category: 'allium',   color: '#7d6608', plantSpacing:  6,  rowSpacing:  8,  yieldWeight:   70, yieldMultiplier: 1, daysToHarvest: 240, tip: 'Plant in fall, harvest in summer.' },
  { id: 'leek',          name: 'Leek',                 emoji: '🌿', category: 'allium',   color: '#196f3d', plantSpacing:  6,  rowSpacing: 12,  yieldWeight:  200, yieldMultiplier: 1, daysToHarvest: 150, tip: 'Long season. Very cold hardy.' },
  { id: 'leek-multi',    name: 'Leek (Multisown)',     emoji: '🌿', category: 'allium',   color: '#0e6655', plantSpacing:  9.5,rowSpacing: 14,  yieldWeight:  200, yieldMultiplier: 3, daysToHarvest: 150, tip: 'Multisown clumps (≈24cm × 36cm). 4-6 seeds per station.' },
  { id: 'chives',        name: 'Chives',               emoji: '🌱', category: 'allium',   color: '#82e0aa', plantSpacing:  4,  rowSpacing:  8,  yieldWeight:   40, yieldMultiplier: 1, daysToHarvest:  60, tip: 'Perennial. Deters aphids.' },
  { id: 'shallot',       name: 'Shallot',              emoji: '🧅', category: 'allium',   color: '#d7bde2', plantSpacing:  6,  rowSpacing: 12,  yieldWeight:  100, yieldMultiplier: 1, daysToHarvest:  90, tip: 'Milder flavour than onion.' },

  // ── Herbs ─────────────────────────────────────────────────────────────────
  { id: 'basil',         name: 'Basil',                emoji: '🌿', category: 'herb',     color: '#1e8449', plantSpacing: 10,  rowSpacing: 14,  yieldWeight:  100, yieldMultiplier: 1, daysToHarvest:  60, tip: 'Tomato\'s best companion. No frost.' },
  { id: 'parsley',       name: 'Parsley',              emoji: '🌿', category: 'herb',     color: '#148f77', plantSpacing:  8,  rowSpacing: 12,  yieldWeight:  120, yieldMultiplier: 1, daysToHarvest:  70, tip: 'Biennial. Attracts beneficial insects.' },
  { id: 'dill',          name: 'Dill',                 emoji: '🌿', category: 'herb',     color: '#138d75', plantSpacing:  6,  rowSpacing: 12,  yieldWeight:   40, yieldMultiplier: 1, daysToHarvest:  40, tip: 'Great with cucumbers. Self-seeds.' },
  { id: 'cilantro',      name: 'Cilantro',             emoji: '🌿', category: 'herb',     color: '#17a589', plantSpacing:  6,  rowSpacing: 10,  yieldWeight:   30, yieldMultiplier: 1, daysToHarvest:  45, tip: 'Bolt-prone in heat. Succession plant.' },
  { id: 'mint',          name: 'Mint',                 emoji: '🌿', category: 'herb',     color: '#0e6655', plantSpacing: 12,  rowSpacing: 18,  yieldWeight:  100, yieldMultiplier: 1, daysToHarvest:  90, tip: 'Keep in containers! Spreads aggressively.' },
  { id: 'sage',          name: 'Sage',                 emoji: '🌿', category: 'herb',     color: '#7d6608', plantSpacing: 18,  rowSpacing: 24,  yieldWeight:   40, yieldMultiplier: 1, daysToHarvest:  80, tip: 'Perennial. Deer resistant.' },
  { id: 'thyme',         name: 'Thyme',                emoji: '🌿', category: 'herb',     color: '#196f3d', plantSpacing: 12,  rowSpacing: 18,  yieldWeight:   30, yieldMultiplier: 1, daysToHarvest:  80, tip: 'Perennial. Drought tolerant.' },
  { id: 'rosemary',      name: 'Rosemary',             emoji: '🌿', category: 'herb',     color: '#0b5345', plantSpacing: 24,  rowSpacing: 36,  yieldWeight:   50, yieldMultiplier: 1, daysToHarvest: 180, tip: 'Perennial. Mediterranean herb.' },
  { id: 'oregano',       name: 'Oregano',              emoji: '🌿', category: 'herb',     color: '#117a65', plantSpacing: 12,  rowSpacing: 18,  yieldWeight:   40, yieldMultiplier: 1, daysToHarvest:  80, tip: 'Perennial. Great ground cover.' },
  { id: 'lavender',      name: 'Lavender',             emoji: '💜', category: 'herb',     color: '#7d3c98', plantSpacing: 18,  rowSpacing: 24,  yieldWeight:   20, yieldMultiplier: 1, daysToHarvest: 100, tip: 'Perennial. Attracts pollinators.' },
];

function getPlant(id) {
  return PLANTS.find(p => p.id === id);
}

// pw = horizontal (between rows), ph = vertical (between plants in a row)
function plantFootprint(plant) {
  return {
    pw: plant.rowSpacing   / 12,
    ph: plant.plantSpacing / 12,
  };
}

// Supports per-instance spacing overrides
function instFootprint(inst, plant) {
  if (inst && inst.customSpacing) {
    return {
      pw: inst.customSpacing.rowSpacing   / 12,
      ph: inst.customSpacing.plantSpacing / 12,
    };
  }
  return plantFootprint(plant);
}

function harvestEntry(plant, instanceCount) {
  const vegetables = instanceCount * plant.yieldMultiplier;
  return { vegetables, weightG: vegetables * plant.yieldWeight };
}
