#!/usr/bin/env node
/**
 * ClickUp API wrapper for PM Agent
 * Usage: node clickup.js <command> [args...]
 * 
 * Commands:
 *   list-spaces                     List all spaces
 *   list-lists <space_id>           List all lists in a space
 *   create-task <list_id> <name>    Create a task
 *   update-task <task_id> <status>  Update task status
 *   add-comment <task_id> <comment> Add comment to task
 *   get-task <task_id>              Get task details
 */

const https = require('https');

const TOKEN = process.env.CLICKUP_TOKEN || 'pk_14746078_AJ3RDNFQPPZ837D1N64TN5NQ5M64Y3GH';
const TEAM_ID = '9011641154';
const SPACE_ID = '90113950468'; // Personal Assistant space

function apiCall(method, path, data = null) {
  return new Promise((resolve, reject) => {
    const options = {
      hostname: 'api.clickup.com',
      path: `/api/v2${path}`,
      method: method,
      headers: {
        'Authorization': TOKEN,
        'Content-Type': 'application/json'
      }
    };

    const req = https.request(options, (res) => {
      let body = '';
      res.on('data', chunk => body += chunk);
      res.on('end', () => {
        try {
          resolve(JSON.parse(body));
        } catch (e) {
          resolve(body);
        }
      });
    });

    req.on('error', reject);
    if (data) req.write(JSON.stringify(data));
    req.end();
  });
}

async function listSpaces() {
  const res = await apiCall('GET', `/team/${TEAM_ID}/space`);
  return res.spaces.map(s => ({ id: s.id, name: s.name }));
}

async function listLists(spaceId) {
  const res = await apiCall('GET', `/space/${spaceId}/folder`);
  const lists = [];
  
  // Folderless lists
  const folderless = await apiCall('GET', `/space/${spaceId}/list`);
  if (folderless.lists) {
    lists.push(...folderless.lists.map(l => ({ id: l.id, name: l.name, folder: null })));
  }
  
  // Lists in folders
  for (const folder of (res.folders || [])) {
    for (const list of (folder.lists || [])) {
      lists.push({ id: list.id, name: list.name, folder: folder.name });
    }
  }
  
  return lists;
}

async function createTask(listId, name, description = '', priority = 3) {
  const res = await apiCall('POST', `/list/${listId}/task`, {
    name,
    description,
    priority,
    status: 'to do'
  });
  return { id: res.id, name: res.name, url: res.url };
}

async function updateTask(taskId, updates) {
  const res = await apiCall('PUT', `/task/${taskId}`, updates);
  return { id: res.id, name: res.name, status: res.status?.status };
}

async function addComment(taskId, comment) {
  const res = await apiCall('POST', `/task/${taskId}/comment`, {
    comment_text: comment
  });
  return { id: res.id };
}

async function getTask(taskId) {
  const res = await apiCall('GET', `/task/${taskId}`);
  return {
    id: res.id,
    name: res.name,
    status: res.status?.status,
    description: res.description,
    url: res.url,
    assignees: res.assignees?.map(a => a.username),
    due_date: res.due_date
  };
}

// CLI
async function main() {
  const [,, command, ...args] = process.argv;
  
  try {
    switch (command) {
      case 'list-spaces':
        console.log(JSON.stringify(await listSpaces(), null, 2));
        break;
      case 'list-lists':
        console.log(JSON.stringify(await listLists(args[0] || SPACE_ID), null, 2));
        break;
      case 'create-task':
        console.log(JSON.stringify(await createTask(args[0], args[1], args[2] || ''), null, 2));
        break;
      case 'update-task':
        console.log(JSON.stringify(await updateTask(args[0], { status: args[1] }), null, 2));
        break;
      case 'add-comment':
        console.log(JSON.stringify(await addComment(args[0], args.slice(1).join(' ')), null, 2));
        break;
      case 'get-task':
        console.log(JSON.stringify(await getTask(args[0]), null, 2));
        break;
      default:
        console.log('Usage: node clickup.js <command> [args...]');
        console.log('Commands: list-spaces, list-lists, create-task, update-task, add-comment, get-task');
    }
  } catch (err) {
    console.error('Error:', err.message);
    process.exit(1);
  }
}

main();

module.exports = { listSpaces, listLists, createTask, updateTask, addComment, getTask, apiCall, SPACE_ID, TEAM_ID };
