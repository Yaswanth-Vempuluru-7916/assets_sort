const fs = require('fs');
const path = require('path');

// ==================== CONFIG ====================
// Change this to 85, 95, etc. — only here!
const P = 85;  // 90th percentile

// Route filter: "" = match any
const route = {
  source_chain: "ethereum",          // any
  source_asset: "WBTC",      // must be USDC
  destination_chain: "bitcoin",     // any
  destination_asset: "BTC"  // must be USDC
};

// Input file (contains: { "recordsArray": [ ... ] })
const INPUT_FILE = 'input.json';

// Output file
const OUTPUT_FILE = 'percentile_result.txt';

// ==================== PERCENTILE FUNCTION ====================
function calculatePercentile(sortedValues, percentile) {
  if (sortedValues.length === 0) return null;
  if (sortedValues.length === 1) return sortedValues[0];

  const n = sortedValues.length;
  const rank = (percentile / 100) * (n - 1);
  const lower = Math.floor(rank);
  const upper = Math.ceil(rank);
  const fraction = rank - lower;

  if (lower === upper) return sortedValues[lower];

  return sortedValues[lower] + fraction * (sortedValues[upper] - sortedValues[lower]);
}

// ==================== MAIN ====================
function main() {
  // --- Read and parse input file ---
  let recordsArray;
  try {
    const raw = fs.readFileSync(INPUT_FILE, 'utf8');
    const data = JSON.parse(raw);
    recordsArray = data.recordsArray;

    if (!Array.isArray(recordsArray)) {
      throw new Error('JSON must contain "recordsArray" as an array');
    }
  } catch (err) {
    console.error(`Error reading ${INPUT_FILE}:`, err.message);
    process.exit(1);
  }

  // --- Collect matching volumes ---
  const allVolumes = [];

  for (const record of recordsArray) {
    if (!record.orders || !Array.isArray(record.orders)) continue;

    const matching = record.orders.filter(order => {
      return (
        (route.source_chain === "" || order.source_chain === route.source_chain) &&
        (route.source_asset === "" || order.source_asset === route.source_asset) &&
        (route.destination_chain === "" || order.destination_chain === route.destination_chain) &&
        (route.destination_asset === "" || order.destination_asset === route.destination_asset)
      );
    });

    matching.forEach(order => {
      if (typeof order.volume === 'number' && !isNaN(order.volume)) {
        allVolumes.push(order.volume);
      }
    });
  }

  console.log(`Found ${allVolumes.length} matching order(s) for ${P}th percentile.`);

  if (allVolumes.length === 0) {
    console.log(`No matches → ${P}th percentile = null`);
    fs.writeFileSync(OUTPUT_FILE, 'null\n');
    return;
  }

  // --- Compute percentile ---
  allVolumes.sort((a, b) => a - b);
  const result = calculatePercentile(allVolumes, P);

  // --- Save result ---
  fs.writeFileSync(OUTPUT_FILE, result.toFixed(10) + '\n');

  console.log(`${P}th Percentile: ${result.toFixed(6)}`);
  console.log(`Result saved to: ${path.resolve(OUTPUT_FILE)}`);
}

// ==================== RUN ====================
main();