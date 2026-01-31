#!/usr/bin/env node
/**
 * PM Agent - Main orchestration script
 * Usage: node pm-agent.js <command> [args...]
 * 
 * Commands:
 *   hire <role> [region] [budget]  Start hiring pipeline for a role
 *   pipeline                       Show current hiring pipeline status
 *   candidate <action> [args]      Manage candidates (add/update/find)
 */

const clickup = require('./clickup');
const sheets = require('./sheets');
const calendar = require('./calendar');

// Get or create the Hiring list in ClickUp
async function getHiringList() {
  const lists = await clickup.listLists(clickup.SPACE_ID);
  let hiringList = lists.find(l => l.name === 'Hiring');
  
  if (!hiringList) {
    // Create the list
    const res = await clickup.apiCall('POST', `/space/${clickup.SPACE_ID}/list`, {
      name: 'Hiring',
      content: 'Hiring pipeline managed by PM Agent'
    });
    hiringList = { id: res.id, name: res.name };
    console.log('Created Hiring list:', hiringList.id);
  }
  
  return hiringList;
}

async function startHiringPipeline(role, region = 'Global', budget = 'Market rate') {
  console.log(`\n🚀 Starting hiring pipeline for: ${role}`);
  console.log(`   Region: ${region}`);
  console.log(`   Budget: ${budget}\n`);
  
  // 1. Create ClickUp task
  const hiringList = await getHiringList();
  const task = await clickup.createTask(
    hiringList.id,
    `Hire: ${role}`,
    `**Role:** ${role}\n**Region:** ${region}\n**Budget:** ${budget}\n\n**Status:** Sourcing candidates\n\n---\nManaged by PM Agent`
  );
  console.log(`✓ Created ClickUp task: ${task.name}`);
  console.log(`  URL: ${task.url}`);
  
  // 2. Determine platforms based on region
  const platforms = getPlatformsForRegion(region);
  console.log(`\n📍 Recommended platforms for ${region}:`);
  platforms.forEach(p => console.log(`   - ${p}`));
  
  // 3. Add comment to task with sourcing plan
  await clickup.addComment(task.id, 
    `Sourcing plan created:\n\nPlatforms to search:\n${platforms.map(p => `- ${p}`).join('\n')}\n\nBudget: ${budget}\n\nCandidates will be tracked in Google Sheets.`
  );
  console.log(`✓ Added sourcing plan to task`);
  
  return {
    taskId: task.id,
    taskUrl: task.url,
    role,
    region,
    budget,
    platforms
  };
}

function getPlatformsForRegion(region) {
  const regionLower = region.toLowerCase();
  
  if (regionLower.includes('philippines') || regionLower.includes('ph')) {
    return ['OnlineJobs.ph', 'Upwork', 'LinkedIn'];
  }
  if (regionLower.includes('india') || regionLower.includes('in')) {
    return ['Naukri', 'Internshala', 'Upwork', 'LinkedIn'];
  }
  if (regionLower.includes('europe') || regionLower.includes('eastern')) {
    return ['Djinni', 'JustJoin.it', 'LinkedIn', 'Upwork'];
  }
  if (regionLower.includes('latin') || regionLower.includes('latam') || regionLower.includes('south america')) {
    return ['Workana', 'GetOnBoard', 'LinkedIn', 'Upwork'];
  }
  if (regionLower.includes('africa') || regionLower.includes('south africa')) {
    return ['Careers24', 'PNet', 'LinkedIn', 'Upwork'];
  }
  
  // Global/default
  return ['LinkedIn', 'Upwork', 'Fiverr', 'Toptal', 'Indeed'];
}

async function showPipeline() {
  console.log('\n📊 Current Hiring Pipeline\n');
  
  // Get all candidates from sheets
  const candidates = await sheets.getAllCandidates();
  
  if (candidates.length === 0) {
    console.log('No candidates in pipeline yet.');
    return { total: 0, byStatus: {} };
  }
  
  // Group by status
  const byStatus = {};
  sheets.STATUS_PIPELINE.forEach(status => byStatus[status] = []);
  
  candidates.forEach(c => {
    const status = c.status || 'Sourced';
    if (!byStatus[status]) byStatus[status] = [];
    byStatus[status].push(c);
  });
  
  // Display
  sheets.STATUS_PIPELINE.forEach(status => {
    const count = byStatus[status]?.length || 0;
    if (count > 0) {
      console.log(`\n${status} (${count}):`);
      byStatus[status].forEach(c => {
        console.log(`  - ${c.name} | ${c.role} | ${c.region} | ${c.priceRange}`);
      });
    }
  });
  
  console.log(`\n---\nTotal: ${candidates.length} candidates`);
  
  return { total: candidates.length, byStatus };
}

async function manageCandidate(action, args) {
  switch (action) {
    case 'add':
      // Parse: name, email, role, region, priceRange, source
      const [name, email, role, region, priceRange, source] = args;
      if (!name || !role) {
        console.log('Usage: pm-agent.js candidate add <name> <email> <role> [region] [priceRange] [source]');
        return;
      }
      const result = await sheets.addCandidate({
        name, email, role,
        region: region || 'Unknown',
        priceRange: priceRange || 'TBD',
        source: source || 'Direct'
      });
      console.log('✓ Added candidate:', name);
      return result;
      
    case 'find':
      const found = await sheets.findCandidate(args[0]);
      if (found.length === 0) {
        console.log('No candidates found');
      } else {
        found.forEach(c => {
          console.log(`\n${c.name}`);
          console.log(`  Email: ${c.email}`);
          console.log(`  Role: ${c.role}`);
          console.log(`  Region: ${c.region}`);
          console.log(`  Status: ${c.status}`);
          console.log(`  Price: ${c.priceRange}`);
          console.log(`  Last Contact: ${c.lastContact}`);
          console.log(`  Next Action: ${c.nextAction}`);
        });
      }
      return found;
      
    case 'status':
      const [candidateName, newStatus] = args;
      if (!candidateName || !newStatus) {
        console.log('Usage: pm-agent.js candidate status <name> <new_status>');
        console.log('Statuses:', sheets.STATUS_PIPELINE.join(', '));
        return;
      }
      const updated = await sheets.updateStatus(candidateName, newStatus);
      console.log(`✓ Updated ${updated.candidate}: ${updated.oldStatus} → ${updated.newStatus}`);
      return updated;
      
    default:
      console.log('Candidate actions: add, find, status');
  }
}

// CLI
async function main() {
  const [,, command, ...args] = process.argv;
  
  try {
    switch (command) {
      case 'hire':
        const [role, region, budget] = args;
        if (!role) {
          console.log('Usage: pm-agent.js hire <role> [region] [budget]');
          console.log('Example: pm-agent.js hire "Video Editor" "Philippines" "$10/hr"');
          return;
        }
        console.log(JSON.stringify(await startHiringPipeline(role, region, budget), null, 2));
        break;
        
      case 'pipeline':
        await showPipeline();
        break;
        
      case 'candidate':
        await manageCandidate(args[0], args.slice(1));
        break;
        
      default:
        console.log('PM Agent - AI Project Manager');
        console.log('\nCommands:');
        console.log('  hire <role> [region] [budget]  Start hiring pipeline');
        console.log('  pipeline                       Show hiring pipeline status');
        console.log('  candidate <action> [args]      Manage candidates');
        console.log('\nCandidate actions: add, find, status');
    }
  } catch (err) {
    console.error('Error:', err.message);
    process.exit(1);
  }
}

main();
