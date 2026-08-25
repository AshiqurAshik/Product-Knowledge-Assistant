require('dotenv/config');
const path = require('path');
const { readProductsFromExcel } = require('./ingest/excel-reader');

const EXCEL_PATH = path.join(__dirname, '../data/products.xlsx');

function main() {
  const rows = readProductsFromExcel(EXCEL_PATH);
  console.log(`Total rows: ${rows.length}\n`);

  const issues = {
    blankCells: [],
    pricesAsText: [],
    duplicateIds: {},
    strayWhitespace: [],
    inconsistentCapitalization: new Set(),
  };

  const idCounts = {};

  rows.forEach((row, i) => {
    const rowNum = i + 2; // account for header row

    // blank cells in key fields
    ['Product ID', 'Product Name', 'Product Price', 'Currency'].forEach((field) => {
      if (row[field] === '' || row[field] === undefined) {
        issues.blankCells.push(`Row ${rowNum}: blank "${field}"`);
      }
    });

    // prices stored as text (contains non-numeric characters beyond decimal point)
    ['Product Price', 'Sale Price'].forEach((field) => {
      const val = row[field];
      if (val !== '' && val !== undefined && typeof val === 'string') {
        if (/[^\d.\-,\s]/.test(val) || val.trim() !== val) {
          issues.pricesAsText.push(`Row ${rowNum}: "${field}" = "${val}"`);
        }
      }
    });

    // stray whitespace in name/brand
    ['Product Name', 'Brand', 'Category'].forEach((field) => {
      const val = row[field];
      if (typeof val === 'string' && val !== val.trim()) {
        issues.strayWhitespace.push(`Row ${rowNum}: "${field}" = "${val}"`);
      }
    });

    // inconsistent capitalization in Category/Brand (collect unique variants)
    ['Category', 'Brand'].forEach((field) => {
      const val = row[field];
      if (typeof val === 'string' && val.trim()) {
        issues.inconsistentCapitalization.add(`${field}: "${val}"`);
      }
    });

    // duplicate Product IDs
    const id = row['Product ID'];
    if (id) {
      idCounts[id] = (idCounts[id] || 0) + 1;
    }
  });

  Object.entries(idCounts).forEach(([id, count]) => {
    if (count > 1) issues.duplicateIds[id] = count;
  });

  console.log('--- Blank cells in key fields ---');
  console.log(issues.blankCells.length ? issues.blankCells.join('\n') : 'None found');

  console.log('\n--- Prices possibly stored as text / with stray characters ---');
  console.log(issues.pricesAsText.length ? issues.pricesAsText.join('\n') : 'None found');

  console.log('\n--- Stray whitespace in name/brand/category ---');
  console.log(issues.strayWhitespace.length ? issues.strayWhitespace.join('\n') : 'None found');

  console.log('\n--- Duplicate Product IDs ---');
  console.log(
    Object.keys(issues.duplicateIds).length
      ? JSON.stringify(issues.duplicateIds, null, 2)
      : 'None found',
  );

  console.log('\n--- All Category/Brand values seen (check for casing mismatches) ---');
  console.log([...issues.inconsistentCapitalization].sort().join('\n'));
}

main();