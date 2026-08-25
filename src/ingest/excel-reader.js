const xlsx = require('xlsx');
const path = require('path');

function readProductsFromExcel(filePath) {
  const workbook = xlsx.readFile(filePath);
  const sheet = workbook.Sheets['Products'];
  if (!sheet) {
    throw new Error('Sheet named "Products" not found in the Excel file.');
  }

  const rawRows = xlsx.utils.sheet_to_json(sheet, { defval: '' });
  return rawRows;
}

function toNumberOrNull(value) {
  if (value === '' || value === null || value === undefined) return null;
  const cleaned = String(value).replace(/[^0-9.\-]/g, '').trim();
  if (cleaned === '') return null;
  const num = Number(cleaned);
  return Number.isNaN(num) ? null : num;
}

function cleanString(value) {
  if (value === null || value === undefined) return '';
  return String(value).trim();
}

// Normalizes casing so "baseus" and "Baseus" become the same value.
// Uses title case: first letter of each word capitalized.
function normalizeCase(value) {
  const cleaned = cleanString(value);
  if (!cleaned) return '';
  return cleaned
    .toLowerCase()
    .split(' ')
    .map((word) => (word ? word[0].toUpperCase() + word.slice(1) : word))
    .join(' ');
}

function normalizeRow(row) {
  const productPrice = toNumberOrNull(row['Product Price']);
  const salePrice = toNumberOrNull(row['Sale Price']);

  return {
    productId: cleanString(row['Product ID']),
    name: cleanString(row['Product Name']),
    category: normalizeCase(row['Category']),
    brand: normalizeCase(row['Brand']),
    description: cleanString(row['Short Description']),
    productPrice,
    salePrice,
    effectivePrice: salePrice !== null ? salePrice : productPrice,
    currency: cleanString(row['Currency']) || 'BDT',
    stockQuantity: toNumberOrNull(row['Stock Quantity']) ?? 0,
    warranty: cleanString(row['Warranty']),
    vendor: cleanString(row['Vendor']),
    color: cleanString(row['Color']),
    productLink: cleanString(row['Product Link']),
    imageUrl: cleanString(row['Image URL']),
    dateAdded: cleanString(row['Date Added']),
  };
}

module.exports = { readProductsFromExcel, normalizeRow };