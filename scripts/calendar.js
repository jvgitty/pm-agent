#!/usr/bin/env node
/**
 * Google Calendar wrapper for PM Agent
 * Usage: node calendar.js <command> [args...]
 * 
 * Commands:
 *   list [days]                    List events for next N days (default: 7)
 *   available [date]               Find available slots on a date
 *   create <title> <start> <end>   Create event (ISO datetime)
 *   delete <event_id>              Delete event
 */

const { google } = require('googleapis');
const fs = require('fs');
const path = require('path');

const CREDS_PATH = path.join(__dirname, '../../..', 'credentials/google-pm-agent.json');
// Note: Service account calendar - for user's calendar, they need to share it with the service account
const CALENDAR_ID = 'primary';

async function getClient() {
  const keyFile = JSON.parse(fs.readFileSync(CREDS_PATH, 'utf8'));
  const auth = new google.auth.GoogleAuth({
    credentials: keyFile,
    scopes: ['https://www.googleapis.com/auth/calendar']
  });
  return auth.getClient();
}

async function getCalendar() {
  const client = await getClient();
  return google.calendar({ version: 'v3', auth: client });
}

async function listEvents(days = 7, calendarId = CALENDAR_ID) {
  const calendar = await getCalendar();
  const now = new Date();
  const future = new Date(now.getTime() + days * 24 * 60 * 60 * 1000);
  
  try {
    const res = await calendar.events.list({
      calendarId,
      timeMin: now.toISOString(),
      timeMax: future.toISOString(),
      singleEvents: true,
      orderBy: 'startTime'
    });
    
    return (res.data.items || []).map(event => ({
      id: event.id,
      title: event.summary,
      start: event.start.dateTime || event.start.date,
      end: event.end.dateTime || event.end.date,
      location: event.location,
      description: event.description
    }));
  } catch (err) {
    if (err.code === 404) {
      return { error: 'Calendar not found or not shared with service account' };
    }
    throw err;
  }
}

async function findAvailableSlots(date, calendarId = CALENDAR_ID) {
  const calendar = await getCalendar();
  const dayStart = new Date(date);
  dayStart.setHours(9, 0, 0, 0); // Start at 9 AM
  const dayEnd = new Date(date);
  dayEnd.setHours(18, 0, 0, 0); // End at 6 PM
  
  try {
    const res = await calendar.events.list({
      calendarId,
      timeMin: dayStart.toISOString(),
      timeMax: dayEnd.toISOString(),
      singleEvents: true,
      orderBy: 'startTime'
    });
    
    const events = res.data.items || [];
    const busySlots = events.map(e => ({
      start: new Date(e.start.dateTime || e.start.date),
      end: new Date(e.end.dateTime || e.end.date)
    }));
    
    // Find 1-hour free slots
    const slots = [];
    let current = new Date(dayStart);
    
    while (current < dayEnd) {
      const slotEnd = new Date(current.getTime() + 60 * 60 * 1000);
      const isFree = !busySlots.some(busy => 
        (current >= busy.start && current < busy.end) ||
        (slotEnd > busy.start && slotEnd <= busy.end)
      );
      
      if (isFree) {
        slots.push({
          start: current.toISOString(),
          end: slotEnd.toISOString(),
          display: `${current.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })} - ${slotEnd.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}`
        });
      }
      
      current = new Date(current.getTime() + 30 * 60 * 1000); // 30 min increments
    }
    
    return slots;
  } catch (err) {
    if (err.code === 404) {
      return { error: 'Calendar not found or not shared with service account' };
    }
    throw err;
  }
}

async function createEvent(title, startTime, endTime, calendarId = CALENDAR_ID, description = '') {
  const calendar = await getCalendar();
  
  const event = {
    summary: title,
    description,
    start: { dateTime: startTime, timeZone: 'UTC' },
    end: { dateTime: endTime, timeZone: 'UTC' }
  };
  
  const res = await calendar.events.insert({
    calendarId,
    requestBody: event
  });
  
  return {
    id: res.data.id,
    title: res.data.summary,
    start: res.data.start.dateTime,
    end: res.data.end.dateTime,
    link: res.data.htmlLink
  };
}

async function deleteEvent(eventId, calendarId = CALENDAR_ID) {
  const calendar = await getCalendar();
  await calendar.events.delete({ calendarId, eventId });
  return { deleted: true, eventId };
}

// CLI
async function main() {
  const [,, command, ...args] = process.argv;
  
  try {
    switch (command) {
      case 'list':
        console.log(JSON.stringify(await listEvents(parseInt(args[0]) || 7), null, 2));
        break;
        
      case 'available':
        console.log(JSON.stringify(await findAvailableSlots(args[0] || new Date().toISOString().split('T')[0]), null, 2));
        break;
        
      case 'create':
        console.log(JSON.stringify(await createEvent(args[0], args[1], args[2], CALENDAR_ID, args[3] || ''), null, 2));
        break;
        
      case 'delete':
        console.log(JSON.stringify(await deleteEvent(args[0]), null, 2));
        break;
        
      default:
        console.log('Usage: node calendar.js <command> [args...]');
        console.log('Commands: list, available, create, delete');
        console.log('\nNote: For user calendar access, share calendar with:');
        console.log('pm-agent@ai-personal-agent-472021.iam.gserviceaccount.com');
    }
  } catch (err) {
    console.error('Error:', err.message);
    process.exit(1);
  }
}

main();

module.exports = { listEvents, findAvailableSlots, createEvent, deleteEvent };
