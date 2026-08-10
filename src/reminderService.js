import { LocalNotifications } from '@capacitor/local-notifications';
import { Capacitor } from '@capacitor/core';

// In-app timer map: taskId -> timerId
const activeTimers = new Map();

// Service Worker registration reference for background system tray notifications
let swRegistration = null;

// Active alarm playing context
let audioCtx = null;
let alarmInterval = null;
let vibrateInterval = null;
let activeAlarmTaskId = null;
let activeAlarmAudioElement = null;

/**
 * Initialize Service Worker & Request Notification Permissions on App Launch
 */
async function initNotificationSystem() {
  await requestPermissions();

  if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
    try {
      swRegistration = await navigator.serviceWorker.register('sw.js');
      console.log('Service Worker registered for system tray notifications');

      navigator.serviceWorker.addEventListener('message', (event) => {
        const data = event.data;
        if (!data) return;

        if (data.type === 'STOP_ALARM') {
          handleStopAlarm(data.taskId);
        } else if (data.type === 'SNOOZE_ALARM') {
          handleSnoozeAlarm(data.taskId, data.text);
        } else if (data.type === 'OPEN_ALARM_UI') {
          startAlarmSound(data.taskId, data.text);
        }
      });
    } catch (err) {
      console.warn('Service Worker registration failed:', err);
    }
  }
}

/**
 * Format ISO datetime string for display in notifications
 * @param {string} isoString 
 * @returns {string}
 */
function formatReminderTime(isoString) {
  if (!isoString) return '';
  const date = new Date(isoString);
  if (isNaN(date.getTime())) return '';

  const now = new Date();
  const isToday = date.toDateString() === now.toDateString();

  const timeStr = date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit', hour12: true });
  if (isToday) {
    return `Today at ${timeStr}`;
  }
  const dateStr = date.toLocaleDateString([], { month: 'short', day: 'numeric' });
  return `${dateStr} at ${timeStr}`;
}

/**
 * Generate a unique 32-bit positive integer ID from taskId string
 * for Android LocalNotifications API.
 * @param {string|number} taskId 
 * @returns {number}
 */
function getNotificationId(taskId) {
  let hash = 0;
  const str = String(taskId);
  for (let i = 0; i < str.length; i++) {
    hash = (hash << 5) - hash + str.charCodeAt(i);
    hash |= 0;
  }
  return (Math.abs(hash) % 2147483647) || 1;
}

/**
 * Setup Android Notification Channel & Action Types for System Tray / Status Bar
 */
async function setupAlarmChannelAndActions() {
  try {
    if (Capacitor.isNativePlatform() || window.Capacitor?.Plugins?.LocalNotifications) {
      // Create high-priority alarm notification channel for system tray & heads-up alerts
      await LocalNotifications.createChannel({
        id: 'todo_alarm_channel',
        name: 'Todo Alarm Reminders',
        description: 'Loud alarm sound notifications for scheduled task reminders',
        importance: 5, // MAX importance (status bar & heads-up display)
        visibility: 1, // PUBLIC on lockscreen & status bar
        sound: 'alarm.wav',
        vibration: true,
        lights: true,
        lightColor: '#6366f1'
      });

      // Register Stop and Snooze action buttons in notification tray
      await LocalNotifications.registerActionTypes({
        types: [
          {
            id: 'ALARM_ACTIONS',
            actions: [
              {
                id: 'stop',
                title: '⏹️ Stop',
                foreground: false
              },
              {
                id: 'snooze',
                title: '💤 Snooze (5m)',
                foreground: false
              }
            ]
          }
        ]
      });

      // Listen for notification action clicks from status bar / notification shade
      LocalNotifications.removeAllListeners();
      await LocalNotifications.addListener('localNotificationActionPerformed', (event) => {
        const { actionId, notification } = event;
        const taskId = notification?.extra?.taskId || notification?.id;
        const taskText = notification?.extra?.text || notification?.body;

        if (actionId === 'stop') {
          handleStopAlarm(taskId);
        } else if (actionId === 'snooze') {
          handleSnoozeAlarm(taskId, taskText);
        } else {
          // User clicked notification body in status bar -> trigger alarm sound & UI
          startAlarmSound(taskId, taskText);
        }
      });
    }
  } catch (err) {
    console.warn('Error setting up alarm channel and actions:', err);
  }
}

/**
 * Request notification permissions on launch if required by platform.
 */
async function requestPermissions() {
  try {
    if (Capacitor.isNativePlatform() || window.Capacitor?.Plugins?.LocalNotifications) {
      const status = await LocalNotifications.checkPermissions();
      if (status.display !== 'granted') {
        await LocalNotifications.requestPermissions();
      }
    } else if (typeof Notification !== 'undefined' && Notification.permission === 'default') {
      await Notification.requestPermission();
    }
  } catch (err) {
    console.warn('Error requesting notification permissions:', err);
  }
}

/**
 * Start playing continuous repeating alarm sound & vibration until stopped by user.
 * @param {string|number} taskId 
 * @param {string} taskText 
 */
function startAlarmSound(taskId, taskText) {
  activeAlarmTaskId = taskId;
  stopAlarmSound(); // Stop any previously playing alarm

  activeAlarmTaskId = taskId;

  // 1. HTML5 Audio element with assets/alarm.wav looping
  try {
    activeAlarmAudioElement = new Audio('assets/alarm.wav');
    activeAlarmAudioElement.loop = true;
    activeAlarmAudioElement.play().catch(e => {
      console.warn('HTML5 Audio play fallback to Web Audio oscillator:', e);
    });
  } catch (e) {
    console.warn('HTML5 Audio error:', e);
  }

  // 2. Web Audio API synthesized repeating alarm tone loop
  try {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (AudioContextClass) {
      audioCtx = new AudioContextClass();
      function playAlarmPulse() {
        if (!audioCtx) return;
        try {
          const now = audioCtx.currentTime;
          
          // Beep 1
          const osc1 = audioCtx.createOscillator();
          const gain1 = audioCtx.createGain();
          osc1.type = 'square';
          osc1.frequency.setValueAtTime(880, now);
          gain1.gain.setValueAtTime(0.4, now);
          gain1.gain.exponentialRampToValueAtTime(0.01, now + 0.18);
          osc1.connect(gain1);
          gain1.connect(audioCtx.destination);
          osc1.start(now);
          osc1.stop(now + 0.18);

          // Beep 2
          const osc2 = audioCtx.createOscillator();
          const gain2 = audioCtx.createGain();
          osc2.type = 'square';
          osc2.frequency.setValueAtTime(1046.5, now + 0.22);
          gain2.gain.setValueAtTime(0.4, now + 0.22);
          gain2.gain.exponentialRampToValueAtTime(0.01, now + 0.4);
          osc2.connect(gain2);
          gain2.connect(audioCtx.destination);
          osc2.start(now + 0.22);
          osc2.stop(now + 0.4);
        } catch (err) {
          console.warn('Oscillator error:', err);
        }
      }

      playAlarmPulse();
      alarmInterval = setInterval(playAlarmPulse, 1000);
    }
  } catch (e) {
    console.warn('AudioContext alarm error:', e);
  }

  // 3. Continuous vibration loop
  if ('vibrate' in navigator) {
    try {
      navigator.vibrate([1000, 500, 1000, 500]);
      vibrateInterval = setInterval(() => {
        navigator.vibrate([1000, 500, 1000, 500]);
      }, 3000);
    } catch (e) {
      console.warn('Vibration error:', e);
    }
  }

  // 4. Render foreground Alarm modal overlay if app is open
  triggerAlarmUI(taskId, taskText);
}

/**
 * Stop alarm sound and vibration immediately.
 */
function stopAlarmSound() {
  if (activeAlarmAudioElement) {
    try {
      activeAlarmAudioElement.pause();
      activeAlarmAudioElement.currentTime = 0;
    } catch (e) {}
    activeAlarmAudioElement = null;
  }

  if (alarmInterval) {
    clearInterval(alarmInterval);
    alarmInterval = null;
  }

  if (audioCtx) {
    try {
      audioCtx.close();
    } catch (e) {}
    audioCtx = null;
  }

  if (vibrateInterval) {
    clearInterval(vibrateInterval);
    vibrateInterval = null;
  }

  if ('vibrate' in navigator) {
    try {
      navigator.vibrate(0);
    } catch (e) {}
  }

  activeAlarmTaskId = null;

  // Remove alarm UI overlay if present
  const modal = document.getElementById('todoAlarmModal');
  if (modal) {
    modal.remove();
  }
}

/**
 * Handle Stop action for an alarm
 * @param {string|number} taskId 
 */
async function handleStopAlarm(taskId) {
  stopAlarmSound();
  await cancelReminder(taskId);

  // Notify app to dismiss reminder in stored state & UI
  if (typeof window !== 'undefined' && typeof window.onTaskAlarmStopped === 'function') {
    window.onTaskAlarmStopped(taskId);
  }
}

/**
 * Handle Snooze action for an alarm (5 minutes later)
 * @param {string|number} taskId 
 * @param {string} taskText 
 */
async function handleSnoozeAlarm(taskId, taskText) {
  stopAlarmSound();
  await cancelReminder(taskId);

  // Snooze duration = 5 minutes
  const snoozeTime = new Date(Date.now() + 5 * 60 * 1000).toISOString();

  // Notify app to update task reminder time to 5 mins from now
  if (typeof window !== 'undefined' && typeof window.onTaskAlarmSnoozed === 'function') {
    window.onTaskAlarmSnoozed(taskId, snoozeTime);
  } else {
    // Schedule standalone snooze reminder
    await scheduleReminder({ id: taskId, text: taskText || 'Todo Reminder', reminderAt: snoozeTime });
  }

  // Display Snooze Confirmation Notification
  showSnoozeConfirmation(taskText);
}

/**
 * Display confirmation notification when a reminder is snoozed.
 * @param {string} taskText 
 */
async function showSnoozeConfirmation(taskText) {
  const title = 'To-Do List';
  const message = `Reminder for "${taskText || 'Task'}" snoozed for 5 minutes.`;

  if (Capacitor.isNativePlatform() || window.Capacitor?.Plugins?.LocalNotifications) {
    try {
      const confirmId = Math.floor(Math.random() * 900000) + 100000;
      await LocalNotifications.schedule({
        notifications: [
          {
            id: confirmId,
            title: title,
            body: message,
            schedule: { at: new Date(Date.now() + 200) },
            channelId: 'todo_alarm_channel'
          }
        ]
      });
    } catch (e) {
      console.warn('Failed to schedule snooze confirmation:', e);
    }
  } else if (swRegistration && swRegistration.showNotification) {
    try {
      swRegistration.showNotification(title, {
        body: message,
        icon: 'icons/icon.png',
        tag: `snooze-confirm-${Date.now()}`
      });
    } catch (e) {
      console.warn('SW notification error:', e);
    }
  } else if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
    try {
      new Notification(title, {
        body: message,
        icon: 'icons/icon.png'
      });
    } catch (e) {
      console.warn('Web notification error:', e);
    }
  }
}

/**
 * Render active alarm modal overlay in app
 * @param {string|number} taskId 
 * @param {string} taskText 
 */
function triggerAlarmUI(taskId, taskText) {
  if (typeof document === 'undefined') return;

  // Remove existing modal if any
  let modal = document.getElementById('todoAlarmModal');
  if (modal) modal.remove();

  modal = document.createElement('div');
  modal.id = 'todoAlarmModal';
  modal.className = 'alarm-modal-overlay';
  modal.innerHTML = `
    <div class="alarm-modal-card">
      <div class="alarm-modal-icon">⏰</div>
      <h2 class="alarm-modal-title">To-Do List • Todo Reminder</h2>
      <p class="alarm-modal-body">${escapeHtml(taskText || 'You have a scheduled reminder.')}</p>
      <div class="alarm-modal-actions">
        <button id="alarmBtnStop" class="alarm-btn alarm-btn-stop">⏹️ Stop</button>
        <button id="alarmBtnSnooze" class="alarm-btn alarm-btn-snooze">💤 Snooze (5m)</button>
      </div>
    </div>
  `;

  document.body.appendChild(modal);

  document.getElementById('alarmBtnStop')?.addEventListener('click', () => {
    handleStopAlarm(taskId);
  });

  document.getElementById('alarmBtnSnooze')?.addEventListener('click', () => {
    handleSnoozeAlarm(taskId, taskText);
  });
}

function escapeHtml(str) {
  if (!str) return '';
  return str.replace(/[&<>"']/g, m => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;'
  }[m]));
}

/**
 * Schedule a local device exact alarm notification for a task.
 * @param {Object} task 
 */
async function scheduleReminder(task) {
  if (!task || !task.id || !task.reminderAt || task.completed) {
    return;
  }

  const reminderDate = new Date(task.reminderAt);
  const now = new Date();
  const delay = reminderDate.getTime() - now.getTime();

  if (isNaN(reminderDate.getTime()) || delay <= 0) {
    await cancelReminder(task.id);
    return;
  }

  const notifId = getNotificationId(task.id);

  // Cancel prior reminder to prevent duplicates
  await cancelReminder(task.id);

  const formattedTime = formatReminderTime(task.reminderAt);
  const notifTitle = 'To-Do List • Todo Reminder';
  const notifBody = `${task.text}\n⏰ ${formattedTime}`;

  // 1. Android Native Exact Alarm via Capacitor LocalNotifications (System Notification Bar)
  if (Capacitor.isNativePlatform() || window.Capacitor?.Plugins?.LocalNotifications) {
    try {
      await setupAlarmChannelAndActions();
      await requestPermissions();

      await LocalNotifications.schedule({
        notifications: [
          {
            id: notifId,
            title: notifTitle,
            body: notifBody,
            schedule: {
              at: reminderDate,
              allowWhileIdle: true // Exact alarm execution in Doze mode
            },
            channelId: 'todo_alarm_channel',
            actionTypeId: 'ALARM_ACTIONS',
            sound: 'alarm.wav',
            ongoing: false,
            autoCancel: true,
            extra: {
              taskId: task.id,
              text: task.text,
              reminderAt: task.reminderAt
            }
          }
        ]
      });
    } catch (err) {
      console.warn('Failed to schedule native exact alarm:', err);
    }
  }

  // 2. Service Worker & JS In-App Alarm Timer for Web / Background PWA
  const timerId = setTimeout(() => {
    startAlarmSound(task.id, task.text);
    triggerWebNotification(task);
    activeTimers.delete(task.id);
  }, delay);

  activeTimers.set(task.id, timerId);
}

/**
 * Display Web / Desktop System Tray Notification with Stop / Snooze actions
 * @param {Object} task 
 */
function triggerWebNotification(task) {
  const formattedTime = formatReminderTime(task.reminderAt);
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

  try {
    if (swRegistration && swRegistration.showNotification) {
      swRegistration.showNotification(title, options);
    } else if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
      const notif = new Notification(title, options);
      notif.onclick = () => {
        startAlarmSound(task.id, task.text);
      };
    }
  } catch (e) {
    console.warn('Failed to display system tray notification:', e);
  }
}

/**
 * Cancel a scheduled reminder alarm for a task.
 * @param {string|number} taskId 
 */
async function cancelReminder(taskId) {
  if (!taskId) return;

  if (activeAlarmTaskId === taskId) {
    stopAlarmSound();
  }

  if (activeTimers.has(taskId)) {
    clearTimeout(activeTimers.get(taskId));
    activeTimers.delete(taskId);
  }

  const notifId = getNotificationId(taskId);
  if (Capacitor.isNativePlatform() || window.Capacitor?.Plugins?.LocalNotifications) {
    try {
      await LocalNotifications.cancel({
        notifications: [{ id: notifId }]
      });
    } catch (err) {
      console.warn('Failed to cancel native notification:', err);
    }
  }
}

/**
 * Restore and resynchronize scheduled alarms for all saved tasks on app start.
 * @param {Array} tasks 
 */
async function restoreReminders(tasks) {
  if (!Array.isArray(tasks)) return;

  await initNotificationSystem();
  await setupAlarmChannelAndActions();

  for (const task of tasks) {
    if (task && task.reminderAt && !task.completed) {
      const reminderTime = new Date(task.reminderAt).getTime();
      if (reminderTime > Date.now()) {
        await scheduleReminder(task);
      } else {
        await cancelReminder(task.id);
      }
    }
  }
}

const reminderService = {
  getNotificationId,
  initNotificationSystem,
  requestPermissions,
  setupAlarmChannelAndActions,
  scheduleReminder,
  cancelReminder,
  restoreReminders,
  startAlarmSound,
  stopAlarmSound,
  handleStopAlarm,
  handleSnoozeAlarm
};

if (typeof window !== 'undefined') {
  window.reminderService = reminderService;
}

export default reminderService;
