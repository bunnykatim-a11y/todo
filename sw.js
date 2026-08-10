// Service Worker for To-Do List System Tray Notifications & Background Alarms
const CACHE_NAME = 'todo-app-v1';

self.addEventListener('install', (event) => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

// Listen for messages from application context
self.addEventListener('message', (event) => {
  const data = event.data;
  if (!data) return;

  if (data.type === 'SHOW_NOTIFICATION') {
    const { title, options } = data;
    self.registration.showNotification(title || 'To-Do List • Todo Reminder', options);
  } else if (data.type === 'SCHEDULE_REMINDER') {
    const { task, delay } = data;
    if (delay > 0) {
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

// Handle notification actions (Stop / Snooze) clicked directly from System Notification Tray
self.addEventListener('notificationclick', (event) => {
  const notification = event.notification;
  const action = event.action;
  const taskData = notification.data || {};
  const taskId = taskData.taskId;
  const taskText = taskData.text || 'Task';

  notification.close();

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(async (clientList) => {
      let focused = false;
      for (const client of clientList) {
        if (action === 'stop') {
          client.postMessage({ type: 'STOP_ALARM', taskId });
        } else if (action === 'snooze') {
          client.postMessage({ type: 'SNOOZE_ALARM', taskId, text: taskText });
        } else {
          client.postMessage({ type: 'OPEN_ALARM_UI', taskId, text: taskText });
          if ('focus' in client) {
            client.focus();
            focused = true;
          }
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
