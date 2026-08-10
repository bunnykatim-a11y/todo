/**
 * Minimal Clean To-Do List Application Logic
 */

(function () {
  'use strict';

  // Seed tasks if empty
  const defaultTasks = [
    { id: '1', text: 'Buy fresh groceries', completed: false },
    { id: '2', text: 'Read 20 pages of a book', completed: true }
  ];

  let tasks = [];
  let currentFilter = 'all';
  let currentTheme = localStorage.getItem('todo_theme') || 'dark';

  // DOM Elements
  const addTaskForm = document.getElementById('addTaskForm');
  const taskInput = document.getElementById('taskInput');
  const reminderInput = document.getElementById('reminderInput');
  const taskList = document.getElementById('taskList');
  const emptyState = document.getElementById('emptyState');
  const taskCounter = document.getElementById('taskCounter');
  const filterTabs = document.getElementById('filterTabs');
  const clearCompletedBtn = document.getElementById('clearCompletedBtn');
  const themeToggleBtn = document.getElementById('themeToggleBtn');

  function getReminderService() {
    return window.reminderService || (window.ReminderServiceModule && window.ReminderServiceModule.default);
  }

  function init() {
    loadState();
    applyTheme(currentTheme);
    setupEventListeners();
    render();

    // Register alarm action callbacks for Stop and Snooze
    window.onTaskAlarmStopped = function (taskId) {
      const task = tasks.find(t => String(t.id) === String(taskId));
      if (task) {
        task.reminderAt = null;
        saveState();
        render();
      }
    };

    window.onTaskAlarmSnoozed = function (taskId, snoozeTime) {
      const task = tasks.find(t => String(t.id) === String(taskId));
      if (task) {
        task.reminderAt = snoozeTime;
        saveState();
        render();

        const service = getReminderService();
        if (service && typeof service.scheduleReminder === 'function') {
          service.scheduleReminder(task);
        }
      }
    };

    const service = getReminderService();
    if (service) {
      if (typeof service.initNotificationSystem === 'function') {
        service.initNotificationSystem();
      }
      if (typeof service.restoreReminders === 'function') {
        service.restoreReminders(tasks);
      }
    }
  }

  function loadState() {
    const saved = localStorage.getItem('todo_tasks');
    if (saved) {
      try {
        tasks = JSON.parse(saved);
      } catch (e) {
        tasks = defaultTasks;
      }
    } else {
      tasks = defaultTasks;
      saveState();
    }
  }

  function saveState() {
    localStorage.setItem('todo_tasks', JSON.stringify(tasks));
  }

  function applyTheme(theme) {
    currentTheme = theme;
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('todo_theme', theme);
    themeToggleBtn.textContent = theme === 'dark' ? '☀️ Light Mode' : '🌙 Dark Mode';
  }

  function addTask(text, reminderAt) {
    const newTask = {
      id: Date.now().toString(),
      text: text.trim(),
      completed: false,
      reminderAt: reminderAt || null
    };
    tasks.unshift(newTask);
    saveState();
    render();

    if (newTask.reminderAt) {
      const service = getReminderService();
      if (service && typeof service.scheduleReminder === 'function') {
        service.scheduleReminder(newTask);
      }
    }
  }

  function toggleTask(id) {
    const task = tasks.find(t => t.id === id);
    if (task) {
      task.completed = !task.completed;
      saveState();
      render();

      const service = getReminderService();
      if (service) {
        if (task.completed) {
          service.cancelReminder(task.id);
        } else if (task.reminderAt) {
          service.scheduleReminder(task);
        }
      }
    }
  }

  function updateTaskReminder(id, reminderAt) {
    const task = tasks.find(t => t.id === id);
    if (task) {
      task.reminderAt = reminderAt || null;
      saveState();
      render();

      const service = getReminderService();
      if (service) {
        if (task.reminderAt && !task.completed) {
          service.scheduleReminder(task);
        } else {
          service.cancelReminder(task.id);
        }
      }
    }
  }

  function deleteTask(id) {
    const service = getReminderService();
    if (service) service.cancelReminder(id);

    tasks = tasks.filter(t => t.id !== id);
    saveState();
    render();
  }

  function clearCompleted() {
    const service = getReminderService();
    tasks.forEach(t => {
      if (t.completed && service) {
        service.cancelReminder(t.id);
      }
    });

    tasks = tasks.filter(t => !t.completed);
    saveState();
    render();
  }

  function getFilteredTasks() {
    if (currentFilter === 'active') return tasks.filter(t => !t.completed);
    if (currentFilter === 'completed') return tasks.filter(t => t.completed);
    return tasks;
  }

  function formatReminderTime(isoString) {
    if (!isoString) return '';
    const date = new Date(isoString);
    if (isNaN(date.getTime())) return '';

    const now = new Date();
    const isToday = date.toDateString() === now.toDateString();

    const timeStr = date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit', hour12: true });
    if (isToday) {
      return `Today ${timeStr}`;
    }
    const dateStr = date.toLocaleDateString([], { month: 'short', day: 'numeric' });
    return `${dateStr} ${timeStr}`;
  }

  function render() {
    const filtered = getFilteredTasks();

    // Update Counter
    const activeCount = tasks.filter(t => !t.completed).length;
    taskCounter.textContent = `${activeCount} item${activeCount === 1 ? '' : 's'} left`;

    // Render List
    if (filtered.length === 0) {
      taskList.style.display = 'none';
      emptyState.style.display = 'block';
    } else {
      emptyState.style.display = 'none';
      taskList.style.display = 'flex';
      taskList.innerHTML = '';

      filtered.forEach(task => {
        const item = document.createElement('div');
        item.className = `task-item ${task.completed ? 'completed' : ''}`;
        const reminderDisplay = task.reminderAt ? formatReminderTime(task.reminderAt) : '';

        item.innerHTML = `
          <div class="checkbox-custom" data-action="toggle">
            <span>✓</span>
          </div>
          <div class="task-content">
            <span class="task-text">${escapeHtml(task.text)}</span>
            ${reminderDisplay ? `<span class="reminder-badge" title="Reminder set">⏰ ${escapeHtml(reminderDisplay)}</span>` : ''}
          </div>
          <div class="task-actions">
            <label class="reminder-btn" title="${task.reminderAt ? 'Edit reminder' : 'Set reminder'}">
              ⏰
              <input type="datetime-local" class="task-reminder-picker" value="${task.reminderAt || ''}" data-action="picker">
            </label>
            <button class="delete-btn" data-action="delete" title="Delete task">🗑️</button>
          </div>
        `;

        item.addEventListener('click', (e) => {
          const actionEl = e.target.closest('[data-action]');
          if (!actionEl) return;
          const action = actionEl.dataset.action;
          if (action === 'toggle') toggleTask(task.id);
          if (action === 'delete') deleteTask(task.id);
        });

        const picker = item.querySelector('.task-reminder-picker');
        if (picker) {
          picker.addEventListener('change', (e) => {
            const val = e.target.value;
            updateTaskReminder(task.id, val);
          });
        }

        taskList.appendChild(item);
      });
    }
  }

  function escapeHtml(str) {
    return str.replace(/[&<>"']/g, m => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;'
    }[m]));
  }

  function setupEventListeners() {
    addTaskForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const text = taskInput.value.trim();
      const reminderAt = reminderInput ? reminderInput.value : null;
      if (text) {
        addTask(text, reminderAt);
        taskInput.value = '';
        if (reminderInput) reminderInput.value = '';
      }
    });

    filterTabs.addEventListener('click', (e) => {
      const btn = e.target.closest('.tab-btn');
      if (!btn) return;
      filterTabs.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      currentFilter = btn.dataset.filter;
      render();
    });

    clearCompletedBtn.addEventListener('click', clearCompleted);

    themeToggleBtn.addEventListener('click', () => {
      applyTheme(currentTheme === 'dark' ? 'light' : 'dark');
    });
  }

  document.addEventListener('DOMContentLoaded', init);
})();
