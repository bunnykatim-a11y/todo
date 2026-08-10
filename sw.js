// Service Worker for To-Do List System Tray Notifications & Background Alarms
const CACHE_NAME = 'todo-app-v1';

self.addEventListener('install', (event) => {
  console.log('[SW] Installing Service Worker...');
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  console.log('[SW] Activating Service Worker...');
  event.waitUntil(self.clients.claim());
});

// Listen for messages from application context
self.addEventListener('message', (event) => {
  const data = event.data;
  if (!data) return;

  console.log('[SW] Service Worker received message:', data.type, data);

  if (data.type === 'SHOW_NOTIFICATION') {
    const { title, options } = data;
    self.registration.showNotification(title || 'To-Do List • Todo Reminder', options);
  } else if (data.type === 'SCHEDULE_REMINDER') {
    const { task, delay } = data;
    if (delay > 0) {
      console.log(`[SW] Background reminder scheduled for task "${task.text}" (ID: ${task.id}) in ${delay}ms`);
      setTimeout(() => {
        const formattedTime = task.reminderAt ? new Date(task.reminderAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit', hour12: true }) : '';
        const title = 'To-Do List • Todo Reminder';
        const options = {
          body: `${task.text}\n⏰ ${formattedTime}`,
          icon: 'icons/icon.png',
          badge: 'icons/icon.png',
          tag: `reminder-${task.id}`,
          requireInteraction: true,
          actions: [
            { action: 'stop', title: '⏹️ Stop' },
            { action: 'snooze', title: '💤 Snooze (5m)' }
          ],
          data: { taskId: task.id, text: task.text }
        };

        self.registration.showNotification(title, options);
      }, delay);
    }
  }
});

// Handle notification actions (Stop / Snooze / Click) clicked directly from System Notification Tray
self.addEventListener('notificationclick', (event) => {
  const notification = event.notification;
  const action = event.action;
  const taskData = notification.data || {};
  const taskId = taskData.taskId;
  const taskText = taskData.text || 'Task';

  console.log(`[SW] Notification clicked. Action: "${action || 'default'}", Task ID: ${taskId}`);
  notification.close();

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(async (clientList) => {
      let focusedClient = null;

      for (const client of clientList) {
        if ('focus' in client) {
          try {
            await client.focus();
            focusedClient = client;
            break;
          } catch (e) {
            console.warn('[SW] Failed to focus client window:', e);
          }
        }
      }

      // If no window was open or focused, open a new window to the app root
      if (!focusedClient && self.clients.openWindow) {
        try {
          console.log('[SW] No existing app window focused. Opening new app window...');
          focusedClient = await self.clients.openWindow('./');
        } catch (e) {
          console.warn('[SW] Failed to open new app window:', e);
        }
      }

      // Deliver action message to client window
      const targetClients = focusedClient ? [focusedClient] : clientList;
      for (const client of targetClients) {
        if (action === 'stop') {
          client.postMessage({ type: 'STOP_ALARM', taskId });
        } else if (action === 'snooze') {
          client.postMessage({ type: 'SNOOZE_ALARM', taskId, text: taskText });
        } else {
          client.postMessage({ type: 'OPEN_ALARM_UI', taskId, text: taskText });
        }
      }

      // If Snooze action pressed directly from notification bar
      if (action === 'snooze') {
        const snoozeMsg = `Reminder for "${taskText}" snoozed for 5 minutes.`;
        self.registration.showNotification('To-Do List', {
          body: snoozeMsg,
          icon: 'icons/icon.png',
          tag: `snooze-confirm-${Date.now()}`
        });
      }
    })
  );
});
