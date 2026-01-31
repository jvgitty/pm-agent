#!/usr/bin/env node
/**
 * Google Sheets wrapper for PM Agent - Candidate Tracker
 * Usage: node sheets.js <command> [args...]
 * 
 * Commands:
 *   list                           List all candidates
 *   add <json>                     Add candidate (JSON object)
 *   find <name>                    Find candidate by name
 *   update <row> <column> <value>  Update specific cell
 *   status <name> <new_status>     Update candidate status
 *   search <field> <value>         Search by field value
 */

const { google } = require('googleapis');
const fs = require('fs');
const path = require('path');

const SHEET_ID = '1w6P6Od8q2ZCNJBhGcQZ4AU1Kr2Fryg3YwWQryvfHC8g';
const CREDS_PATH = path.join(__dirname, '../../..', 'credentials/google-pm-agent.json');

const COLUMNS = {
  name: 0,
  email: 1,
  region: 2,
  role: 3,
  skills: 4,
  status: 5,
  priceRange: 6,
  portfolio: 7,
  source: 8,
  notes: 9,
  firstContact: 10,
  lastContact: 11,
  nextAction: 12
};

const STATUS_PIPELINE = ['Sourced', 'Contacted', 'Responded', 'Interviewing', 'Hired', 'Rejected'];

async function getClient() {
  const keyFile = JSON.parse(fs.readFileSync(CREDS_PATH, 'utf8'));
  const auth = new google.auth.GoogleAuth({
    credentials: keyFile,
    scopes: ['https://www.googleapis.com/auth/spreadsheets']
  });
  return auth.getClient();
}

async function getSheets() {
  const client = await getClient();
  return google.sheets({ version: 'v4', auth: client });
}

async function getAllCandidates() {
  const sheets = await getSheets();
  const res = await sheets.spreadsheets.values.get({
    spreadsheetId: SHEET_ID,
    range: 'Sheet1!A2:M1000'
  });
  
  const rows = res.data.values || [];
  return rows.map((row, idx) => ({
    row: idx + 2, // 1-indexed, skip header
    name: row[0] || '',
    email: row[1] || '',
    region: row[2] || '',
    role: row[3] || '',
    skills: row[4] || '',
    status: row[5] || '',
    priceRange: row[6] || '',
    portfolio: row[7] || '',
    source: row[8] || '',
    notes: row[9] || '',
    firstContact: row[10] || '',
    lastContact: row[11] || '',
    nextAction: row[12] || ''
  }));
}

async function addCandidate(candidate) {
  const sheets = await getSheets();
  const today = new Date().toISOString().split('T')[0];
  
  const row = [
    candidate.name || '',
    candidate.email || '',
    candidate.region || '',
    candidate.role || '',
    candidate.skills || '',
    candidate.status || 'Sourced',
    candidate.priceRange || '',
    candidate.portfolio || '',
    candidate.source || '',
    candidate.notes || '',
    candidate.firstContact || today,
    candidate.lastContact || today,
    candidate.nextAction || 'Review profile'
  ];
  
  const res = await sheets.spreadsheets.values.append({
    spreadsheetId: SHEET_ID,
    range: 'Sheet1!A:M',
    valueInputOption: 'RAW',
    requestBody: { values: [row] }
  });
  
  return { added: true, range: res.data.updates.updatedRange };
}

async function findCandidate(name) {
  const candidates = await getAllCandidates();
  const searchName = name.toLowerCase();
  return candidates.filter(c => c.name.toLowerCase().includes(searchName));
}

async function updateCell(row, column, value) {
  const sheets = await getSheets();
  const colLetter = String.fromCharCode(65 + COLUMNS[column]);
  const range = `Sheet1!${colLetter}${row}`;
  
  await sheets.spreadsheets.values.update({
    spreadsheetId: SHEET_ID,
    range,
    valueInputOption: 'RAW',
    requestBody: { values: [[value]] }
  });
  
  return { updated: true, range, value };
}

async function updateStatus(name, newStatus) {
  const candidates = await findCandidate(name);
  if (candidates.length === 0) {
    throw new Error(`Candidate "${name}" not found`);
  }
  if (candidates.length > 1) {
    throw new Error(`Multiple candidates found for "${name}": ${candidates.map(c => c.name).join(', ')}`);
  }
  
  const candidate = candidates[0];
  const today = new Date().toISOString().split('T')[0];
  
  // Update status
  await updateCell(candidate.row, 'status', newStatus);
  // Update last contact
  await updateCell(candidate.row, 'lastContact', today);
  
  // Set next action based on status
  const nextActions = {
    'Sourced': 'Review profile',
    'Contacted': 'Wait for response',
    'Responded': 'Schedule interview',
    'Interviewing': 'Conduct interview',
    'Hired': 'Onboarding',
    'Rejected': 'Archive'
  };
  await updateCell(candidate.row, 'nextAction', nextActions[newStatus] || '');
  
  return { 
    updated: true, 
    candidate: candidate.name, 
    oldStatus: candidate.status, 
    newStatus,
    row: candidate.row
  };
}

async function searchByField(field, value) {
  const candidates = await getAllCandidates();
  const searchValue = value.toLowerCase();
  return candidates.filter(c => {
    const fieldValue = c[field];
    return fieldValue && fieldValue.toLowerCase().includes(searchValue);
  });
}

// CLI
async function main() {
  const [,, command, ...args] = process.argv;
  
  try {
    switch (command) {
      case 'list':
        const all = await getAllCandidates();
        console.log(JSON.stringify(all, null, 2));
        break;
        
      case 'add':
        const candidate = JSON.parse(args[0]);
        console.log(JSON.stringify(await addCandidate(candidate), null, 2));
        break;
        
      case 'find':
        console.log(JSON.stringify(await findCandidate(args[0]), null, 2));
        break;
        
      case 'update':
        console.log(JSON.stringify(await updateCell(parseInt(args[0]), args[1], args[2]), null, 2));
        break;
        
      case 'status':
        console.log(JSON.stringify(await updateStatus(args[0], args[1]), null, 2));
        break;
        
      case 'search':
        console.log(JSON.stringify(await searchByField(args[0], args[1]), null, 2));
        break;
        
      default:
        console.log('Usage: node sheets.js <command> [args...]');
        console.log('Commands: list, add, find, update, status, search');
    }
  } catch (err) {
    console.error('Error:', err.message);
    process.exit(1);
  }
}

main();

module.exports = { 
  getAllCandidates, 
  addCandidate, 
  findCandidate, 
  updateCell, 
  updateStatus, 
  searchByField,
  SHEET_ID,
  COLUMNS,
  STATUS_PIPELINE
};
