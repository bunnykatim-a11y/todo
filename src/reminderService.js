import { LocalNotifications } from '@capacitor/local-notifications';
import { Capacitor } from '@capacitor/core';

// In-app timer map: taskId -> timerId
const activeTimers = new Map();

// Map of actively scheduled tasks: taskId -> task object
const scheduledTasksMap = new Map();

// Service Worker registration reference for background system tray notifications
let swRegistration = null;

// Active alarm playing context
let audioCtx = null;
let alarmInterval = null;
let vibrateInterval = null;
let activeAlarmTaskId = null;
let activeAlarmAudioElement = null;

// Audio preloading state
let preloadedAudio = null;
let isAudioPreloaded = false;
let userInteracted = false;

/**
 * Check if running on native Capacitor platform or with LocalNotifications plugin available
 */
function isNativePlatform() {
  if (typeof window === 'undefined') return false;
  const isCapNative = Capacitor.isNativePlatform();
  const capPlatform = window.Capacitor?.platform;
  const hasPlugin = window.Capacitor && window.Capacitor.isPluginAvailable && window.Capacitor.isPluginAvailable('LocalNotifications');
  return isCapNative || capPlatform === 'android' || Boolean(hasPlugin);
}

/**
 * Setup Audio Preloading & Interaction Listeners
 */
function setupAudioPreloading() {
  if (typeof window === 'undefined') return;

  const handleUserInteraction = async () => {
    if (userInteracted) return;
    userInteracted = true;
    console.log('[User Interaction] First user interaction detected. Initializing audio preloading & permissions.');

    // Automatically request permissions if permission status is default
    await requestPermissions();

    // Preload alarm audio file
    preloadAlarmSound();
  };

  ['click', 'keydown', 'touchstart', 'pointerdown'].forEach((eventType) => {
    window.addEventListener(eventType, handleUserInteraction, { once: true });
  });
}

/**
 * Preload and verify alarm sound file (assets/alarm.wav)
 */
function preloadAlarmSound() {
  if (isAudioPreloaded) return;
  console.log('[Audio] Preloading alarm sound file: assets/alarm.wav');

  try {
    preloadedAudio = new Audio('assets/alarm.wav');
    preloadedAudio.preload = 'auto';

    preloadedAudio.addEventListener('canplaythrough', () => {
      isAudioPreloaded = true;
      console.log('[Audio] Alarm sound file (assets/alarm.wav) preloaded and verified successfully.');
    }, { once: true });

    preloadedAudio.addEventListener('error', (err) => {
      console.error('[Audio] Failed to load sound file from assets/alarm.wav:', err);
      console.warn('[Audio] Web Audio API synthesized oscillator tone will be used as secondary fallback.');
    }, { once: true });

    preloadedAudio.load();
  } catch (err) {
    console.error('[Audio] Exception occurred during alarm sound preloading:', err);
  }
}

/**
 * Initialize Service Worker & Request Notification Permissions on App Launch
 */
async function initNotificationSystem() {
  console.log('[Notification System] Initializing reminder and notification system...');

  setupAudioPreloading();
  const permStatus = await requestPermissions();
  console.log('[Notification System] Initial permission status:', permStatus);
  await setupAlarmChannelAndActions();

  if (isNativePlatform()) {
    console.log('[Notification System] Native platform detected. Triggering 10s startup test notification timer...');
    setTimeout(() => {
      scheduleStartupTestNotification();
    }, 1000);
  }

  if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
    try {
      console.log('[Service Worker] Registering Service Worker (sw.js)...');
      swRegistration = await navigator.serviceWorker.register('sw.js');
      console.log('[Service Worker] Service Worker registered successfully with scope:', swRegistration.scope);

      navigator.serviceWorker.addEventListener('message', (event) => {
        const data = event.data;
        if (!data) return;

        console.log('[Service Worker] Message received from Service Worker:', data.type, data);

        if (data.type === 'STOP_ALARM') {
          handleStopAlarm(data.taskId);
        } else if (data.type === 'SNOOZE_ALARM') {
          handleSnoozeAlarm(data.taskId, data.text);
        } else if (data.type === 'OPEN_ALARM_UI') {
          startAlarmSound(data.taskId, data.text);
        }
      });
    } catch (err) {
      console.warn('[Service Worker] Service Worker registration failed:', err);
    }
  } else {
    console.warn('[Service Worker] Service Worker API not supported in this browser environment.');
  }
}

/**
 * Create a test Android notification 10 seconds after app startup
 */
async function scheduleStartupTestNotification() {
  if (!isNativePlatform()) {
    console.log('[Test Notification] Skipped startup test notification (Not running on native Android platform).');
    return;
  }

  console.log('[Test Notification] Scheduling 10-second startup test notification for Android device...');
  try {
    await setupAlarmChannelAndActions();
    const permStatus = await requestPermissions();
    console.log(`[Test Notification] Native permission status for test notification: ${permStatus}`);

    const testNotifId = 999999;
    const triggerTime = new Date(Date.now() + 10000); // 10 seconds from startup

    const testPayload = {
      notifications: [
        {
          id: testNotifId,
          title: 'Test Notification',
          body: 'Android notification test',
          smallIcon: 'ic_stat_icon_config_sample',
          iconColor: '#6366f1',
          schedule: {
            at: triggerTime,
            allowWhileIdle: true
          },
          channelId: 'reminders_channel',
          actionTypeId: 'ALARM_ACTIONS',
          sound: 'alarm',
          extra: {
            taskId: 'test_startup_id',
            text: 'Android notification test'
          }
        }
      ]
    };

    console.log('[Test Notification] Scheduling test payload via LocalNotifications.schedule:', JSON.stringify(testPayload));
    const res = await LocalNotifications.schedule(testPayload);
    console.log('[Test Notification] LocalNotifications.schedule SUCCESS:', JSON.stringify(res));
  } catch (err) {
    console.error('[Test Notification] ERROR scheduling 10-second startup test notification:', err);
    try {
      const testNotifId = 999999;
      const triggerTime = new Date(Date.now() + 10000);
      const fallbackPayload = {
        notifications: [
          {
            id: testNotifId,
            title: 'Test Notification',
            body: 'Android notification test',
            smallIcon: 'ic_stat_icon_config_sample',
            iconColor: '#6366f1',
            schedule: {
              at: triggerTime
            },
            channelId: 'reminders_channel',
            actionTypeId: 'ALARM_ACTIONS',
            sound: 'alarm',
            extra: {
              taskId: 'test_startup_id',
              text: 'Android notification test'
            }
          }
        ]
      };
      console.log('[Test Notification] Retrying test notification without allowWhileIdle...');
      const fallbackRes = await LocalNotifications.schedule(fallbackPayload);
      console.log('[Test Notification] Fallback test notification SUCCESS:', JSON.stringify(fallbackRes));
    } catch (fbErr) {
      console.error('[Test Notification] Fallback test notification ALSO FAILED:', fbErr);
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
    if (isNativePlatform()) {
      console.log('[Native Channel] Setting up Capacitor LocalNotification channels and actions.');
      
      // Dedicated high-priority notification channel named "Reminders"
      try {
        try {
          await LocalNotifications.deleteChannel({ id: 'reminders_channel' });
        } catch (delErr) {}

        await LocalNotifications.createChannel({
          id: 'reminders_channel',
          name: 'Reminders',
          description: 'High priority scheduled task reminders and alarm notifications',
          importance: 5, // MAX importance (status bar & heads-up display)
          visibility: 1, // PUBLIC on lockscreen & status bar
          sound: 'alarm',
          vibration: true,
          lights: true,
          lightColor: '#6366f1'
        });
        console.log('[Native Channel] Notification channel "reminders_channel" configured successfully.');
      } catch (chErr) {
        console.warn('[Native Channel] Error creating "reminders_channel":', chErr);
      }

      try {
        await LocalNotifications.registerActionTypes({
          types: [
            {
              id: 'ALARM_ACTIONS',
              actions: [
                {
                  id: 'stop',
                  title: 'Stop',
                  foreground: false
                },
                {
                  id: 'snooze',
                  title: 'Snooze',
                  foreground: false
                }
              ]
            }
          ]
        });
        console.log('[Native Channel] Registered ALARM_ACTIONS (Stop & Snooze) successfully.');
      } catch (actErr) {
        console.warn('[Native Channel] Error registering ALARM_ACTIONS:', actErr);
      }

      try {
        await LocalNotifications.removeAllListeners();
      } catch (e) {}

      await LocalNotifications.addListener('localNotificationReceived', (notification) => {
        console.log('[Native Notification Received]', JSON.stringify(notification));
        const taskId = notification?.extra?.taskId || notification?.id;
        const taskText = notification?.extra?.text || notification?.body;
        startAlarmSound(taskId, taskText);
      });

      await LocalNotifications.addListener('localNotificationActionPerformed', (event) => {
        console.log('[Native Action Performed]', JSON.stringify(event));
        const { actionId, notification } = event;
        const taskId = notification?.extra?.taskId || notification?.id;
        const taskText = notification?.extra?.text || notification?.body;

        console.log(`[Native Action] Triggered actionId="${actionId}" for task ${taskId}`);

        if (actionId === 'stop') {
          handleStopAlarm(taskId);
        } else if (actionId === 'snooze') {
          handleSnoozeAlarm(taskId, taskText);
        } else {
          startAlarmSound(taskId, taskText);
        }
      });
    }
  } catch (err) {
    console.warn('[Native Channel] Error setting up alarm channel and actions:', err);
  }
}

/**
 * Request notification permissions on launch or user action.
 */
async function requestPermissions() {
  console.log('[Notification Permissions] Checking notification permission status...');
  try {
    if (isNativePlatform()) {
      const status = await LocalNotifications.checkPermissions();
      console.log(`[Notification Permissions] Capacitor native permission status: ${JSON.stringify(status)}`);
      if (status.display !== 'granted') {
        console.log('[Notification Permissions] Prompting user for native notification permissions...');
        const req = await LocalNotifications.requestPermissions();
        console.log(`[Notification Permissions] Capacitor permission request result: ${JSON.stringify(req)}`);
        return req.display;
      }
      return status.display;
    } else if (typeof Notification !== 'undefined') {
      console.log(`[Notification Permissions] Web Notification API status: ${Notification.permission}`);
      if (Notification.permission === 'default') {
        const perm = await Notification.requestPermission();
        console.log(`[Notification Permissions] Web Notification request result: ${perm}`);
        return perm;
      }
      return Notification.permission;
    } else {
      console.warn('[Notification Permissions] Notification API not supported in this environment.');
      return 'unsupported';
    }
  } catch (err) {
    console.error('[Notification Permissions] Exception requesting notification permissions:', err);
    return 'error';
  }
}

/**
 * Handle browser autoplay blocking with fallback notification
 */
function triggerAutoplayBlockedNotification(taskId, taskText) {
  console.warn(`[Audio] Autoplay blocked by browser policy for task ${taskId}. Displaying fallback notification.`);
  const title = 'To-Do List • Reminder Alert (Audio Restricted)';
  const message = `⏰ ${taskText || 'Task Reminder'}\n(Audio playback blocked by browser. Click to view task)`;

  if (swRegistration && swRegistration.showNotification) {
    try {
      swRegistration.showNotification(title, {
        body: message,
        icon: 'icons/icon.png',
        tag: `reminder-fallback-${taskId}`,
        requireInteraction: true,
        data: { taskId, text: taskText }
      });
    } catch (e) {
      console.warn('[Notification] Failed to show SW autoplay fallback notification:', e);
    }
  } else if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
    try {
      const notif = new Notification(title, {
        body: message,
        icon: 'icons/icon.png',
        requireInteraction: true
      });
      notif.onclick = () => {
        window.focus();
        startAlarmSound(taskId, taskText);
      };
    } catch (e) {
      console.warn('[Notification] Failed to show Web autoplay fallback notification:', e);
    }
  }
}

/**
 * Start playing continuous repeating alarm sound & vibration until stopped by user.
 * @param {string|number} taskId 
 * @param {string} taskText 
 */
function startAlarmSound(taskId, taskText) {
  console.log(`[Audio] Starting alarm sound for task ${taskId}: "${taskText || 'Todo Task'}"`);
  activeAlarmTaskId = taskId;

  stopAlarmSound(); // Stop any previously playing alarm
  activeAlarmTaskId = taskId;

  // 1. HTML5 Audio element with assets/alarm.wav looping
  try {
    let audioToPlay = preloadedAudio;
    if (!audioToPlay) {
      console.log('[Audio] Preloaded audio unavailable. Instantiating new Audio("assets/alarm.wav")');
      audioToPlay = new Audio('assets/alarm.wav');
    }
    activeAlarmAudioElement = audioToPlay;
    activeAlarmAudioElement.loop = true;
    activeAlarmAudioElement.currentTime = 0;

    const playPromise = activeAlarmAudioElement.play();
    if (playPromise !== undefined) {
      playPromise.then(() => {
        console.log(`[Audio] Alarm sound (assets/alarm.wav) playing successfully for task ${taskId}.`);
      }).catch((e) => {
        console.warn(`[Audio] HTML5 Audio play blocked or failed for task ${taskId}:`, e.message || e);
        triggerAutoplayBlockedNotification(taskId, taskText);
      });
    } else {
      console.log(`[Audio] HTML5 Audio playback initiated for task ${taskId}.`);
    }
  } catch (e) {
    console.error('[Audio] Exception during HTML5 Audio playback:', e);
    triggerAutoplayBlockedNotification(taskId, taskText);
  }

  // 2. Web Audio API synthesized repeating alarm tone loop
  try {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (AudioContextClass) {
      audioCtx = new AudioContextClass();
      if (audioCtx.state === 'suspended') {
        audioCtx.resume().catch(e => console.warn('[Audio] AudioContext resume error:', e));
      }

      function playAlarmPulse() {
        if (!audioCtx) return;
        try {
          const now = audioCtx.currentTime;
          
          // Beep 1
          const osc1 = audioCtx.createOscillator();
          const gain1 = audioCtx.createGain();
          osc1.type = 'square';
          osc1.frequency.setValueAtTime(880, now);
          gain1.gain.setValueAtTime(0.3, now);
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
          gain2.gain.setValueAtTime(0.3, now + 0.22);
          gain2.gain.exponentialRampToValueAtTime(0.01, now + 0.4);
          osc2.connect(gain2);
          gain2.connect(audioCtx.destination);
          osc2.start(now + 0.22);
          osc2.stop(now + 0.4);
        } catch (err) {
          console.warn('[Audio] Web Audio oscillator pulse error:', err);
        }
      }

      playAlarmPulse();
      alarmInterval = setInterval(playAlarmPulse, 1000);
      console.log('[Audio] Web Audio API synthesized tone loop started.');
    }
  } catch (e) {
    console.warn('[Audio] Web Audio API context initialization failed:', e);
  }

  // 3. Continuous vibration loop
  if ('vibrate' in navigator) {
    try {
      navigator.vibrate([1000, 500, 1000, 500]);
      vibrateInterval = setInterval(() => {
        navigator.vibrate([1000, 500, 1000, 500]);
      }, 3000);
    } catch (e) {
      console.warn('[Audio] Vibration API error:', e);
    }
  }

  // 4. Render foreground Alarm modal overlay if app is open
  triggerAlarmUI(taskId, taskText);
}

/**
 * Stop alarm sound and vibration immediately.
 */
function stopAlarmSound() {
  console.log('[Audio] Stopping alarm sound and vibration.');

  if (activeAlarmAudioElement) {
    try {
      activeAlarmAudioElement.pause();
      activeAlarmAudioElement.currentTime = 0;
    } catch (e) {
      console.warn('[Audio] Error pausing active alarm audio element:', e);
    }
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
  console.log(`[Alarm Action] Stop requested for task ${taskId}`);
  stopAlarmSound();
  await cancelReminder(taskId);

  try {
    const saved = localStorage.getItem('todo_tasks');
    if (saved) {
      const tasks = JSON.parse(saved);
      const task = tasks.find(t => String(t.id) === String(taskId));
      if (task) {
        task.reminderAt = null;
        localStorage.setItem('todo_tasks', JSON.stringify(tasks));
      }
    }
  } catch (e) {
    console.warn('[Alarm Action] Error updating localStorage on stop:', e);
  }

  // Notify app to dismiss reminder in stored state & UI if window callback registered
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
  console.log(`[Alarm Action] Snooze (5 min) requested for task ${taskId}`);
  stopAlarmSound();
  await cancelReminder(taskId);

  // Snooze duration = 5 minutes
  const snoozeTime = new Date(Date.now() + 5 * 60 * 1000).toISOString();
  console.log(`[Alarm Action] Rescheduling reminder for task ${taskId} at snoozed timestamp: ${snoozeTime}`);

  let snoozedTask = null;
  try {
    const saved = localStorage.getItem('todo_tasks');
    if (saved) {
      const tasks = JSON.parse(saved);
      const task = tasks.find(t => String(t.id) === String(taskId));
      if (task) {
        task.reminderAt = snoozeTime;
        localStorage.setItem('todo_tasks', JSON.stringify(tasks));
        snoozedTask = task;
      }
    }
  } catch (e) {
    console.warn('[Alarm Action] Error updating localStorage on snooze:', e);
  }

  if (!snoozedTask) {
    snoozedTask = { id: taskId, text: taskText || 'Todo Reminder', reminderAt: snoozeTime };
  }

  await scheduleReminder(snoozedTask);

  // Notify app UI if running
  if (typeof window !== 'undefined' && typeof window.onTaskAlarmSnoozed === 'function') {
    window.onTaskAlarmSnoozed(taskId, snoozeTime);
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

  console.log(`[Snooze Confirmation] Displaying confirmation for "${taskText}"`);

  if (isNativePlatform()) {
    try {
      const confirmId = Math.floor(Math.random() * 900000) + 100000;
      await LocalNotifications.schedule({
        notifications: [
          {
            id: confirmId,
            title: title,
            body: message,
            smallIcon: 'ic_stat_icon_config_sample',
            iconColor: '#6366f1',
            schedule: { at: new Date(Date.now() + 200) },
            channelId: 'reminders_channel'
          }
        ]
      });
    } catch (e) {
      console.warn('[Snooze Confirmation] Failed to schedule native snooze confirmation:', e);
    }
  } else if (swRegistration && swRegistration.showNotification) {
    try {
      swRegistration.showNotification(title, {
        body: message,
        icon: 'icons/icon.png',
        tag: `snooze-confirm-${Date.now()}`
      });
    } catch (e) {
      console.warn('[Snooze Confirmation] SW notification error:', e);
    }
  } else if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
    try {
      new Notification(title, {
        body: message,
        icon: 'icons/icon.png'
      });
    } catch (e) {
      console.warn('[Snooze Confirmation] Web notification error:', e);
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

  console.log(`[Alarm UI] Rendering foreground alarm modal overlay for task ${taskId}`);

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
 * Trigger execution of a scheduled reminder when its time arrives
 * @param {Object} task 
 */
function executeReminder(task) {
  if (!task || !task.id) return;
  const taskIdStr = String(task.id);
  scheduledTasksMap.delete(taskIdStr);
  activeTimers.delete(taskIdStr);

  const isHidden = typeof document !== 'undefined' && (document.hidden || document.visibilityState === 'hidden');
  console.log(`[Reminder Execution] Triggering reminder for task ${task.id} ("${task.text}"). Display Mode: ${isHidden ? 'BACKGROUND (Minimized)' : 'FOREGROUND (Active)'}`);

  // Trigger sound, modal UI, and tray notification
  startAlarmSound(task.id, task.text);
  triggerWebNotification(task);
}

/**
 * Schedule a local device exact alarm notification for a task.
 * @param {Object} task 
 */
async function scheduleReminder(task) {
  if (!task || !task.id) {
    console.warn('[Reminder Scheduling] Invalid task object provided.');
    return;
  }

  const taskIdStr = String(task.id);

  if (task.completed) {
    console.log(`[Reminder Scheduling] Task ${task.id} ("${task.text}") is completed. Cancelling existing reminders.`);
    await cancelReminder(task.id);
    return;
  }

  if (!task.reminderAt) {
    console.log(`[Reminder Scheduling] Task ${task.id} ("${task.text}") has no reminder date set. Cancelling existing reminders.`);
    await cancelReminder(task.id);
    return;
  }

  const reminderDate = new Date(task.reminderAt);
  const now = new Date();
  let delay = reminderDate.getTime() - now.getTime();

  if (isNaN(reminderDate.getTime())) {
    console.warn(`[Reminder Scheduling] Invalid reminder date format for task ${task.id}: "${task.reminderAt}"`);
    await cancelReminder(task.id);
    return;
  }

  let targetScheduleDate = reminderDate;

  if (delay <= 0) {
    if (delay > -60000) {
      console.log(`[Reminder Scheduling] Reminder time for task ${task.id} is slightly in the past (${delay}ms). Scheduling for immediate trigger (in 500ms).`);
      targetScheduleDate = new Date(Date.now() + 500);
      delay = 500;
    } else {
      console.log(`[Reminder Scheduling] Reminder time for task ${task.id} (${task.reminderAt}) is in the past. Skipping timer creation.`);
      await cancelReminder(task.id);
      return;
    }
  }

  // Cancel prior reminder to prevent duplicates
  await cancelReminder(task.id);

  const formattedTime = formatReminderTime(task.reminderAt);
  console.log(`[Reminder Scheduling] Scheduled reminder for task "${task.text}" (ID: ${task.id}) at ${targetScheduleDate.toISOString()} (${formattedTime}). Triggers in ${(delay / 1000).toFixed(1)}s.`);

  // Save to scheduled tasks registry
  scheduledTasksMap.set(taskIdStr, task);

  // 1. Android Native Exact Alarm via Capacitor LocalNotifications (System Notification Bar)
  if (isNativePlatform()) {
    try {
      await setupAlarmChannelAndActions();
      const permStatus = await requestPermissions();
      console.log(`[Reminder Scheduling] Native permission status before schedule: ${permStatus}`);

      const notifId = getNotificationId(task.id);
      const notifTitle = 'To-Do List • Reminders';
      const notifBody = `${task.text}\n⏰ ${formattedTime}`;

      const schedulePayload = {
        notifications: [
          {
            id: notifId,
            title: notifTitle,
            body: notifBody,
            smallIcon: 'ic_stat_icon_config_sample',
            iconColor: '#6366f1',
            schedule: {
              at: targetScheduleDate,
              allowWhileIdle: true // Exact alarm execution in Doze mode
            },
            channelId: 'reminders_channel',
            actionTypeId: 'ALARM_ACTIONS',
            sound: 'alarm',
            ongoing: false,
            autoCancel: true,
            extra: {
              taskId: task.id,
              text: task.text,
              reminderAt: task.reminderAt
            }
          }
        ]
      };

      console.log(`[Reminder Scheduling] Calling LocalNotifications.schedule with payload:`, JSON.stringify(schedulePayload));
      const res = await LocalNotifications.schedule(schedulePayload);
      console.log(`[Reminder Scheduling] LocalNotifications.schedule SUCCESS:`, JSON.stringify(res));
    } catch (err) {
      console.error(`[Reminder Scheduling] Native LocalNotifications.schedule ERROR for task ${task.id}:`, err);
      // Fallback schedule without allowWhileIdle
      try {
        const notifId = getNotificationId(task.id);
        const fallbackPayload = {
          notifications: [
            {
              id: notifId,
              title: 'To-Do List • Reminders',
              body: `${task.text}\n⏰ ${formattedTime}`,
              smallIcon: 'ic_stat_icon_config_sample',
              iconColor: '#6366f1',
              schedule: {
                at: targetScheduleDate
              },
              channelId: 'reminders_channel',
              actionTypeId: 'ALARM_ACTIONS',
              sound: 'alarm',
              ongoing: false,
              autoCancel: true,
              extra: {
                taskId: task.id,
                text: task.text,
                reminderAt: task.reminderAt
              }
            }
          ]
        };
        console.log(`[Reminder Scheduling] Retrying with fallback schedule payload...`);
        const fallbackRes = await LocalNotifications.schedule(fallbackPayload);
        console.log(`[Reminder Scheduling] Fallback schedule SUCCESS:`, JSON.stringify(fallbackRes));
      } catch (fallbackErr) {
        console.error(`[Reminder Scheduling] Fallback schedule ALSO failed:`, fallbackErr);
      }
    }
  }

  // 2. Service Worker & JS In-App Alarm Timer for Web / Background PWA
  const timerId = setTimeout(() => {
    executeReminder(task);
  }, delay);

  activeTimers.set(taskIdStr, timerId);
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

  console.log(`[Notification] Triggering desktop system tray notification for task ${task.id}`);

  try {
    if (swRegistration && swRegistration.showNotification) {
      swRegistration.showNotification(title, options);
    } else if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
      const notif = new Notification(title, options);
      notif.onclick = () => {
        window.focus();
        startAlarmSound(task.id, task.text);
      };
    } else {
      console.warn('[Notification] System tray notification cannot be shown (SW not ready or Permission not granted). Permission status:', typeof Notification !== 'undefined' ? Notification.permission : 'unsupported');
    }
  } catch (e) {
    console.warn('[Notification] Failed to display system tray notification:', e);
  }
}

/**
 * Cancel a scheduled reminder alarm for a task.
 * @param {string|number} taskId 
 */
async function cancelReminder(taskId) {
  if (!taskId) return;
  const taskIdStr = String(taskId);

  console.log(`[Reminder Service] Cancelling scheduled reminder for task ID: ${taskId}`);

  if (activeAlarmTaskId === taskIdStr || activeAlarmTaskId === taskId) {
    stopAlarmSound();
  }

  if (activeTimers.has(taskIdStr)) {
    clearTimeout(activeTimers.get(taskIdStr));
    activeTimers.delete(taskIdStr);
  }

  scheduledTasksMap.delete(taskIdStr);

  const notifId = getNotificationId(taskId);
  if (Capacitor.isNativePlatform() || window.Capacitor?.Plugins?.LocalNotifications) {
    try {
      await LocalNotifications.cancel({
        notifications: [{ id: notifId }]
      });
    } catch (err) {
      console.warn('[Reminder Service] Failed to cancel native notification:', err);
    }
  }
}

/**
 * Check for overdue or due reminders (throttling recovery)
 */
function checkOverdueReminders() {
  if (scheduledTasksMap.size === 0) return;
  const now = Date.now();
  scheduledTasksMap.forEach((task, taskIdStr) => {
    const reminderTime = new Date(task.reminderAt).getTime();
    if (!isNaN(reminderTime) && reminderTime <= now) {
      console.log(`[Reminder Service] Overdue reminder detected for task "${task.text}" (ID: ${taskIdStr}). Executing immediately.`);
      cancelReminder(taskIdStr);
      executeReminder(task);
    }
  });
}

// Background sync interval & visibility change listener
if (typeof window !== 'undefined') {
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
      console.log('[Reminder Service] App tab became visible. Synchronizing reminders...');
      checkOverdueReminders();
    }
  });
  setInterval(checkOverdueReminders, 5000);
}

/**
 * Restore and resynchronize scheduled alarms for all saved tasks on app start.
 * @param {Array} tasks 
 */
async function restoreReminders(tasks) {
  if (!Array.isArray(tasks)) return;

  console.log(`[Reminder Service] Restoring reminders for ${tasks.length} task(s)...`);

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
  scheduleStartupTestNotification,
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
