var ReminderServiceModule = (() => {
  var __defProp = Object.defineProperty;
  var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
  var __getOwnPropNames = Object.getOwnPropertyNames;
  var __hasOwnProp = Object.prototype.hasOwnProperty;
  var __esm = (fn, res, err) => function __init() {
    if (err) throw err[0];
    try {
      return fn && (res = (0, fn[__getOwnPropNames(fn)[0]])(fn = 0)), res;
    } catch (e) {
      throw err = [e], e;
    }
  };
  var __export = (target, all) => {
    for (var name in all)
      __defProp(target, name, { get: all[name], enumerable: true });
  };
  var __copyProps = (to, from, except, desc) => {
    if (from && typeof from === "object" || typeof from === "function") {
      for (let key of __getOwnPropNames(from))
        if (!__hasOwnProp.call(to, key) && key !== except)
          __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
    }
    return to;
  };
  var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

  // node_modules/@capacitor/core/dist/index.js
  var ExceptionCode, CapacitorException, getPlatformId, createCapacitor, initCapacitorGlobal, Capacitor, registerPlugin, WebPlugin, encode, decode, CapacitorCookiesPluginWeb, CapacitorCookies, readBlobAsBase64, normalizeHttpHeaders, buildUrlParams, buildRequestInit, CapacitorHttpPluginWeb, CapacitorHttp, SystemBarsStyle, SystemBarType, SystemBarsPluginWeb, SystemBars;
  var init_dist = __esm({
    "node_modules/@capacitor/core/dist/index.js"() {
      (function(ExceptionCode2) {
        ExceptionCode2["Unimplemented"] = "UNIMPLEMENTED";
        ExceptionCode2["Unavailable"] = "UNAVAILABLE";
      })(ExceptionCode || (ExceptionCode = {}));
      CapacitorException = class extends Error {
        constructor(message, code, data) {
          super(message);
          this.message = message;
          this.code = code;
          this.data = data;
        }
      };
      getPlatformId = (win) => {
        var _a, _b;
        if (win === null || win === void 0 ? void 0 : win.androidBridge) {
          return "android";
        } else if ((_b = (_a = win === null || win === void 0 ? void 0 : win.webkit) === null || _a === void 0 ? void 0 : _a.messageHandlers) === null || _b === void 0 ? void 0 : _b.bridge) {
          return "ios";
        } else {
          return "web";
        }
      };
      createCapacitor = (win) => {
        const capCustomPlatform = win.CapacitorCustomPlatform || null;
        const cap = win.Capacitor || {};
        const Plugins = cap.Plugins = cap.Plugins || {};
        const getPlatform = () => {
          return capCustomPlatform !== null ? capCustomPlatform.name : getPlatformId(win);
        };
        const isNativePlatform2 = () => getPlatform() !== "web";
        const isPluginAvailable = (pluginName) => {
          const plugin = registeredPlugins.get(pluginName);
          if (plugin === null || plugin === void 0 ? void 0 : plugin.platforms.has(getPlatform())) {
            return true;
          }
          if (getPluginHeader(pluginName)) {
            return true;
          }
          return false;
        };
        const getPluginHeader = (pluginName) => {
          var _a;
          return (_a = cap.PluginHeaders) === null || _a === void 0 ? void 0 : _a.find((h) => h.name === pluginName);
        };
        const handleError = (err) => win.console.error(err);
        const registeredPlugins = /* @__PURE__ */ new Map();
        const registerPlugin2 = (pluginName, jsImplementations = {}) => {
          const registeredPlugin = registeredPlugins.get(pluginName);
          if (registeredPlugin) {
            console.warn(`Capacitor plugin "${pluginName}" already registered. Cannot register plugins twice.`);
            return registeredPlugin.proxy;
          }
          const platform = getPlatform();
          const pluginHeader = getPluginHeader(pluginName);
          let jsImplementation;
          const loadPluginImplementation = async () => {
            if (!jsImplementation && platform in jsImplementations) {
              jsImplementation = typeof jsImplementations[platform] === "function" ? jsImplementation = await jsImplementations[platform]() : jsImplementation = jsImplementations[platform];
            } else if (capCustomPlatform !== null && !jsImplementation && "web" in jsImplementations) {
              jsImplementation = typeof jsImplementations["web"] === "function" ? jsImplementation = await jsImplementations["web"]() : jsImplementation = jsImplementations["web"];
            }
            return jsImplementation;
          };
          const createPluginMethod = (impl, prop) => {
            var _a, _b;
            if (pluginHeader) {
              const methodHeader = pluginHeader === null || pluginHeader === void 0 ? void 0 : pluginHeader.methods.find((m) => prop === m.name);
              if (methodHeader) {
                if (methodHeader.rtype === "promise") {
                  return (options) => cap.nativePromise(pluginName, prop.toString(), options);
                } else {
                  return (options, callback) => cap.nativeCallback(pluginName, prop.toString(), options, callback);
                }
              } else if (impl) {
                return (_a = impl[prop]) === null || _a === void 0 ? void 0 : _a.bind(impl);
              }
            } else if (impl) {
              return (_b = impl[prop]) === null || _b === void 0 ? void 0 : _b.bind(impl);
            } else {
              throw new CapacitorException(`"${pluginName}" plugin is not implemented on ${platform}`, ExceptionCode.Unimplemented);
            }
          };
          const createPluginMethodWrapper = (prop) => {
            let remove;
            const wrapper = (...args) => {
              const p = loadPluginImplementation().then((impl) => {
                const fn = createPluginMethod(impl, prop);
                if (fn) {
                  const p2 = fn(...args);
                  remove = p2 === null || p2 === void 0 ? void 0 : p2.remove;
                  return p2;
                } else {
                  throw new CapacitorException(`"${pluginName}.${prop}()" is not implemented on ${platform}`, ExceptionCode.Unimplemented);
                }
              });
              if (prop === "addListener") {
                p.remove = async () => remove();
              }
              return p;
            };
            wrapper.toString = () => `${prop.toString()}() { [capacitor code] }`;
            Object.defineProperty(wrapper, "name", {
              value: prop,
              writable: false,
              configurable: false
            });
            return wrapper;
          };
          const addListener = createPluginMethodWrapper("addListener");
          const removeListener = createPluginMethodWrapper("removeListener");
          const addListenerNative = (eventName, callback) => {
            const call = addListener({ eventName }, callback);
            const remove = async () => {
              const callbackId = await call;
              removeListener({
                eventName,
                callbackId
              }, callback);
            };
            const p = new Promise((resolve) => call.then(() => resolve({ remove })));
            p.remove = async () => {
              console.warn(`Using addListener() without 'await' is deprecated.`);
              await remove();
            };
            return p;
          };
          const proxy = new Proxy({}, {
            get(_, prop) {
              switch (prop) {
                // https://github.com/facebook/react/issues/20030
                case "$$typeof":
                  return void 0;
                case "toJSON":
                  return () => ({});
                case "addListener":
                  return pluginHeader ? addListenerNative : addListener;
                case "removeListener":
                  return removeListener;
                default:
                  return createPluginMethodWrapper(prop);
              }
            }
          });
          Plugins[pluginName] = proxy;
          registeredPlugins.set(pluginName, {
            name: pluginName,
            proxy,
            platforms: /* @__PURE__ */ new Set([...Object.keys(jsImplementations), ...pluginHeader ? [platform] : []])
          });
          return proxy;
        };
        if (!cap.convertFileSrc) {
          cap.convertFileSrc = (filePath) => filePath;
        }
        cap.getPlatform = getPlatform;
        cap.handleError = handleError;
        cap.isNativePlatform = isNativePlatform2;
        cap.isPluginAvailable = isPluginAvailable;
        cap.registerPlugin = registerPlugin2;
        cap.Exception = CapacitorException;
        cap.DEBUG = !!cap.DEBUG;
        cap.isLoggingEnabled = !!cap.isLoggingEnabled;
        return cap;
      };
      initCapacitorGlobal = (win) => win.Capacitor = createCapacitor(win);
      Capacitor = /* @__PURE__ */ initCapacitorGlobal(typeof globalThis !== "undefined" ? globalThis : typeof self !== "undefined" ? self : typeof window !== "undefined" ? window : typeof global !== "undefined" ? global : {});
      registerPlugin = Capacitor.registerPlugin;
      WebPlugin = class {
        constructor() {
          this.listeners = {};
          this.retainedEventArguments = {};
          this.windowListeners = {};
        }
        addListener(eventName, listenerFunc) {
          let firstListener = false;
          const listeners = this.listeners[eventName];
          if (!listeners) {
            this.listeners[eventName] = [];
            firstListener = true;
          }
          this.listeners[eventName].push(listenerFunc);
          const windowListener = this.windowListeners[eventName];
          if (windowListener && !windowListener.registered) {
            this.addWindowListener(windowListener);
          }
          if (firstListener) {
            this.sendRetainedArgumentsForEvent(eventName);
          }
          const remove = async () => this.removeListener(eventName, listenerFunc);
          const p = Promise.resolve({ remove });
          return p;
        }
        async removeAllListeners() {
          this.listeners = {};
          for (const listener in this.windowListeners) {
            this.removeWindowListener(this.windowListeners[listener]);
          }
          this.windowListeners = {};
        }
        notifyListeners(eventName, data, retainUntilConsumed) {
          const listeners = this.listeners[eventName];
          if (!listeners) {
            if (retainUntilConsumed) {
              let args = this.retainedEventArguments[eventName];
              if (!args) {
                args = [];
              }
              args.push(data);
              this.retainedEventArguments[eventName] = args;
            }
            return;
          }
          listeners.forEach((listener) => listener(data));
        }
        hasListeners(eventName) {
          var _a;
          return !!((_a = this.listeners[eventName]) === null || _a === void 0 ? void 0 : _a.length);
        }
        registerWindowListener(windowEventName, pluginEventName) {
          this.windowListeners[pluginEventName] = {
            registered: false,
            windowEventName,
            pluginEventName,
            handler: (event) => {
              this.notifyListeners(pluginEventName, event);
            }
          };
        }
        unimplemented(msg = "not implemented") {
          return new Capacitor.Exception(msg, ExceptionCode.Unimplemented);
        }
        unavailable(msg = "not available") {
          return new Capacitor.Exception(msg, ExceptionCode.Unavailable);
        }
        async removeListener(eventName, listenerFunc) {
          const listeners = this.listeners[eventName];
          if (!listeners) {
            return;
          }
          const index = listeners.indexOf(listenerFunc);
          this.listeners[eventName].splice(index, 1);
          if (!this.listeners[eventName].length) {
            this.removeWindowListener(this.windowListeners[eventName]);
          }
        }
        addWindowListener(handle) {
          window.addEventListener(handle.windowEventName, handle.handler);
          handle.registered = true;
        }
        removeWindowListener(handle) {
          if (!handle) {
            return;
          }
          window.removeEventListener(handle.windowEventName, handle.handler);
          handle.registered = false;
        }
        sendRetainedArgumentsForEvent(eventName) {
          const args = this.retainedEventArguments[eventName];
          if (!args) {
            return;
          }
          delete this.retainedEventArguments[eventName];
          args.forEach((arg) => {
            this.notifyListeners(eventName, arg);
          });
        }
      };
      encode = (str) => encodeURIComponent(str).replace(/%(2[346B]|5E|60|7C)/g, decodeURIComponent).replace(/[()]/g, escape);
      decode = (str) => str.replace(/(%[\dA-F]{2})+/gi, decodeURIComponent);
      CapacitorCookiesPluginWeb = class extends WebPlugin {
        async getCookies() {
          const cookies = document.cookie;
          const cookieMap = {};
          cookies.split(";").forEach((cookie) => {
            if (cookie.length <= 0)
              return;
            let [key, value] = cookie.replace(/=/, "CAP_COOKIE").split("CAP_COOKIE");
            key = decode(key).trim();
            value = decode(value).trim();
            cookieMap[key] = value;
          });
          return cookieMap;
        }
        async setCookie(options) {
          try {
            const encodedKey = encode(options.key);
            const encodedValue = encode(options.value);
            const expires = options.expires ? `; expires=${options.expires.replace("expires=", "")}` : "";
            const path = (options.path || "/").replace("path=", "");
            const domain = options.url != null && options.url.length > 0 ? `domain=${options.url}` : "";
            document.cookie = `${encodedKey}=${encodedValue || ""}${expires}; path=${path}; ${domain};`;
          } catch (error) {
            return Promise.reject(error);
          }
        }
        async deleteCookie(options) {
          try {
            document.cookie = `${options.key}=; Max-Age=0`;
          } catch (error) {
            return Promise.reject(error);
          }
        }
        async clearCookies() {
          try {
            const cookies = document.cookie.split(";") || [];
            for (const cookie of cookies) {
              document.cookie = cookie.replace(/^ +/, "").replace(/=.*/, `=;expires=${(/* @__PURE__ */ new Date()).toUTCString()};path=/`);
            }
          } catch (error) {
            return Promise.reject(error);
          }
        }
        async clearAllCookies() {
          try {
            await this.clearCookies();
          } catch (error) {
            return Promise.reject(error);
          }
        }
      };
      CapacitorCookies = registerPlugin("CapacitorCookies", {
        web: () => new CapacitorCookiesPluginWeb()
      });
      readBlobAsBase64 = async (blob) => new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => {
          const base64String = reader.result;
          resolve(base64String.indexOf(",") >= 0 ? base64String.split(",")[1] : base64String);
        };
        reader.onerror = (error) => reject(error);
        reader.readAsDataURL(blob);
      });
      normalizeHttpHeaders = (headers = {}) => {
        const originalKeys = Object.keys(headers);
        const loweredKeys = Object.keys(headers).map((k) => k.toLocaleLowerCase());
        const normalized = loweredKeys.reduce((acc, key, index) => {
          acc[key] = headers[originalKeys[index]];
          return acc;
        }, {});
        return normalized;
      };
      buildUrlParams = (params, shouldEncode = true) => {
        if (!params)
          return null;
        const output = Object.entries(params).reduce((accumulator, entry) => {
          const [key, value] = entry;
          let encodedValue;
          let item;
          if (Array.isArray(value)) {
            item = "";
            value.forEach((str) => {
              encodedValue = shouldEncode ? encodeURIComponent(str) : str;
              item += `${key}=${encodedValue}&`;
            });
            item.slice(0, -1);
          } else {
            encodedValue = shouldEncode ? encodeURIComponent(value) : value;
            item = `${key}=${encodedValue}`;
          }
          return `${accumulator}&${item}`;
        }, "");
        return output.substr(1);
      };
      buildRequestInit = (options, extra = {}) => {
        const output = Object.assign({ method: options.method || "GET", headers: options.headers }, extra);
        const headers = normalizeHttpHeaders(options.headers);
        const type = headers["content-type"] || "";
        if (typeof options.data === "string") {
          output.body = options.data;
        } else if (type.includes("application/x-www-form-urlencoded")) {
          const params = new URLSearchParams();
          for (const [key, value] of Object.entries(options.data || {})) {
            params.set(key, value);
          }
          output.body = params.toString();
        } else if (type.includes("multipart/form-data") || options.data instanceof FormData) {
          const form = new FormData();
          if (options.data instanceof FormData) {
            options.data.forEach((value, key) => {
              form.append(key, value);
            });
          } else {
            for (const key of Object.keys(options.data)) {
              form.append(key, options.data[key]);
            }
          }
          output.body = form;
          const headers2 = new Headers(output.headers);
          headers2.delete("content-type");
          output.headers = headers2;
        } else if (type.includes("application/json") || typeof options.data === "object") {
          output.body = JSON.stringify(options.data);
        }
        return output;
      };
      CapacitorHttpPluginWeb = class extends WebPlugin {
        /**
         * Perform an Http request given a set of options
         * @param options Options to build the HTTP request
         */
        async request(options) {
          const requestInit = buildRequestInit(options, options.webFetchExtra);
          const urlParams = buildUrlParams(options.params, options.shouldEncodeUrlParams);
          const url = urlParams ? `${options.url}?${urlParams}` : options.url;
          const response = await fetch(url, requestInit);
          const contentType = response.headers.get("content-type") || "";
          let { responseType = "text" } = response.ok ? options : {};
          if (contentType.includes("application/json")) {
            responseType = "json";
          }
          let data;
          let blob;
          switch (responseType) {
            case "arraybuffer":
            case "blob":
              blob = await response.blob();
              data = await readBlobAsBase64(blob);
              break;
            case "json":
              data = await response.json();
              break;
            case "document":
            case "text":
            default:
              data = await response.text();
          }
          const headers = {};
          response.headers.forEach((value, key) => {
            headers[key] = value;
          });
          return {
            data,
            headers,
            status: response.status,
            url: response.url
          };
        }
        /**
         * Perform an Http GET request given a set of options
         * @param options Options to build the HTTP request
         */
        async get(options) {
          return this.request(Object.assign(Object.assign({}, options), { method: "GET" }));
        }
        /**
         * Perform an Http POST request given a set of options
         * @param options Options to build the HTTP request
         */
        async post(options) {
          return this.request(Object.assign(Object.assign({}, options), { method: "POST" }));
        }
        /**
         * Perform an Http PUT request given a set of options
         * @param options Options to build the HTTP request
         */
        async put(options) {
          return this.request(Object.assign(Object.assign({}, options), { method: "PUT" }));
        }
        /**
         * Perform an Http PATCH request given a set of options
         * @param options Options to build the HTTP request
         */
        async patch(options) {
          return this.request(Object.assign(Object.assign({}, options), { method: "PATCH" }));
        }
        /**
         * Perform an Http DELETE request given a set of options
         * @param options Options to build the HTTP request
         */
        async delete(options) {
          return this.request(Object.assign(Object.assign({}, options), { method: "DELETE" }));
        }
      };
      CapacitorHttp = registerPlugin("CapacitorHttp", {
        web: () => new CapacitorHttpPluginWeb()
      });
      (function(SystemBarsStyle2) {
        SystemBarsStyle2["Dark"] = "DARK";
        SystemBarsStyle2["Light"] = "LIGHT";
        SystemBarsStyle2["Default"] = "DEFAULT";
      })(SystemBarsStyle || (SystemBarsStyle = {}));
      (function(SystemBarType2) {
        SystemBarType2["StatusBar"] = "StatusBar";
        SystemBarType2["NavigationBar"] = "NavigationBar";
      })(SystemBarType || (SystemBarType = {}));
      SystemBarsPluginWeb = class extends WebPlugin {
        async setStyle() {
          this.unavailable("not available for web");
        }
        async setAnimation() {
          this.unavailable("not available for web");
        }
        async show() {
          this.unavailable("not available for web");
        }
        async hide() {
          this.unavailable("not available for web");
        }
      };
      SystemBars = registerPlugin("SystemBars", {
        web: () => new SystemBarsPluginWeb()
      });
    }
  });

  // node_modules/@capacitor/local-notifications/dist/esm/web.js
  var web_exports = {};
  __export(web_exports, {
    LocalNotificationsWeb: () => LocalNotificationsWeb
  });
  var LocalNotificationsWeb;
  var init_web = __esm({
    "node_modules/@capacitor/local-notifications/dist/esm/web.js"() {
      init_dist();
      LocalNotificationsWeb = class extends WebPlugin {
        constructor() {
          super(...arguments);
          this.pending = [];
          this.deliveredNotifications = [];
          this.hasNotificationSupport = () => {
            if (!("Notification" in window) || !Notification.requestPermission) {
              return false;
            }
            if (Notification.permission !== "granted") {
              try {
                new Notification("");
              } catch (e) {
                if (e instanceof Error && e.name === "TypeError") {
                  return false;
                }
              }
            }
            return true;
          };
        }
        async getDeliveredNotifications() {
          const deliveredSchemas = [];
          for (const notification of this.deliveredNotifications) {
            const deliveredSchema = {
              title: notification.title,
              id: parseInt(notification.tag),
              body: notification.body
            };
            deliveredSchemas.push(deliveredSchema);
          }
          return {
            notifications: deliveredSchemas
          };
        }
        async removeDeliveredNotifications(delivered) {
          for (const toRemove of delivered.notifications) {
            const found = this.deliveredNotifications.find((n) => n.tag === String(toRemove.id));
            found === null || found === void 0 ? void 0 : found.close();
            this.deliveredNotifications = this.deliveredNotifications.filter(() => !found);
          }
        }
        async removeAllDeliveredNotifications() {
          for (const notification of this.deliveredNotifications) {
            notification.close();
          }
          this.deliveredNotifications = [];
        }
        async createChannel() {
          throw this.unimplemented("Not implemented on web.");
        }
        async deleteChannel() {
          throw this.unimplemented("Not implemented on web.");
        }
        async listChannels() {
          throw this.unimplemented("Not implemented on web.");
        }
        async schedule(options) {
          if (!this.hasNotificationSupport()) {
            throw this.unavailable("Notifications not supported in this browser.");
          }
          for (const notification of options.notifications) {
            this.sendNotification(notification);
          }
          return {
            notifications: options.notifications.map((notification) => ({
              id: notification.id
            }))
          };
        }
        async getPending() {
          return {
            notifications: this.pending
          };
        }
        async registerActionTypes() {
          throw this.unimplemented("Not implemented on web.");
        }
        async cancel(pending) {
          this.pending = this.pending.filter((notification) => !pending.notifications.find((n) => n.id === notification.id));
        }
        async areEnabled() {
          const { display } = await this.checkPermissions();
          return {
            value: display === "granted"
          };
        }
        async changeExactNotificationSetting() {
          throw this.unimplemented("Not implemented on web.");
        }
        async checkExactNotificationSetting() {
          throw this.unimplemented("Not implemented on web.");
        }
        async requestPermissions() {
          if (!this.hasNotificationSupport()) {
            throw this.unavailable("Notifications not supported in this browser.");
          }
          const display = this.transformNotificationPermission(await Notification.requestPermission());
          return { display };
        }
        async checkPermissions() {
          if (!this.hasNotificationSupport()) {
            throw this.unavailable("Notifications not supported in this browser.");
          }
          const display = this.transformNotificationPermission(Notification.permission);
          return { display };
        }
        transformNotificationPermission(permission) {
          switch (permission) {
            case "granted":
              return "granted";
            case "denied":
              return "denied";
            default:
              return "prompt";
          }
        }
        sendPending() {
          var _a;
          const toRemove = [];
          const now = (/* @__PURE__ */ new Date()).getTime();
          for (const notification of this.pending) {
            if (((_a = notification.schedule) === null || _a === void 0 ? void 0 : _a.at) && notification.schedule.at.getTime() <= now) {
              this.buildNotification(notification);
              toRemove.push(notification);
            }
          }
          this.pending = this.pending.filter((notification) => !toRemove.find((n) => n === notification));
        }
        sendNotification(notification) {
          var _a;
          if ((_a = notification.schedule) === null || _a === void 0 ? void 0 : _a.at) {
            const diff = notification.schedule.at.getTime() - (/* @__PURE__ */ new Date()).getTime();
            this.pending.push(notification);
            setTimeout(() => {
              this.sendPending();
            }, diff);
            return;
          }
          this.buildNotification(notification);
        }
        buildNotification(notification) {
          const localNotification = new Notification(notification.title, {
            body: notification.body,
            tag: String(notification.id)
          });
          localNotification.addEventListener("click", this.onClick.bind(this, notification), false);
          localNotification.addEventListener("show", this.onShow.bind(this, notification), false);
          localNotification.addEventListener("close", () => {
            this.deliveredNotifications = this.deliveredNotifications.filter(() => !this);
          }, false);
          this.deliveredNotifications.push(localNotification);
          return localNotification;
        }
        onClick(notification) {
          const data = {
            actionId: "tap",
            notification
          };
          this.notifyListeners("localNotificationActionPerformed", data);
        }
        onShow(notification) {
          this.notifyListeners("localNotificationReceived", notification);
        }
      };
    }
  });

  // src/reminderService.js
  var reminderService_exports = {};
  __export(reminderService_exports, {
    default: () => reminderService_default
  });

  // node_modules/@capacitor/local-notifications/dist/esm/index.js
  init_dist();

  // node_modules/@capacitor/local-notifications/dist/esm/definitions.js
  var Weekday;
  (function(Weekday2) {
    Weekday2[Weekday2["Sunday"] = 1] = "Sunday";
    Weekday2[Weekday2["Monday"] = 2] = "Monday";
    Weekday2[Weekday2["Tuesday"] = 3] = "Tuesday";
    Weekday2[Weekday2["Wednesday"] = 4] = "Wednesday";
    Weekday2[Weekday2["Thursday"] = 5] = "Thursday";
    Weekday2[Weekday2["Friday"] = 6] = "Friday";
    Weekday2[Weekday2["Saturday"] = 7] = "Saturday";
  })(Weekday || (Weekday = {}));

  // node_modules/@capacitor/local-notifications/dist/esm/index.js
  var LocalNotifications = registerPlugin("LocalNotifications", {
    web: () => Promise.resolve().then(() => (init_web(), web_exports)).then((m) => new m.LocalNotificationsWeb())
  });

  // src/reminderService.js
  init_dist();
  var activeTimers = /* @__PURE__ */ new Map();
  var scheduledTasksMap = /* @__PURE__ */ new Map();
  var swRegistration = null;
  var audioCtx = null;
  var alarmInterval = null;
  var vibrateInterval = null;
  var activeAlarmTaskId = null;
  var activeAlarmAudioElement = null;
  var preloadedAudio = null;
  var isAudioPreloaded = false;
  var userInteracted = false;
  function isNativePlatform() {
    if (typeof window === "undefined") return false;
    const isCapNative = Capacitor.isNativePlatform();
    const capPlatform = window.Capacitor?.platform;
    const hasPlugin = window.Capacitor && window.Capacitor.isPluginAvailable && window.Capacitor.isPluginAvailable("LocalNotifications");
    return isCapNative || capPlatform === "android" || Boolean(hasPlugin);
  }
  function setupAudioPreloading() {
    if (typeof window === "undefined") return;
    const handleUserInteraction = async () => {
      if (userInteracted) return;
      userInteracted = true;
      console.log("[User Interaction] First user interaction detected. Initializing audio preloading & permissions.");
      await requestPermissions();
      preloadAlarmSound();
    };
    ["click", "keydown", "touchstart", "pointerdown"].forEach((eventType) => {
      window.addEventListener(eventType, handleUserInteraction, { once: true });
    });
  }
  function preloadAlarmSound() {
    if (isAudioPreloaded) return;
    console.log("[Audio] Preloading alarm sound file: assets/alarm.wav");
    try {
      preloadedAudio = new Audio("assets/alarm.wav");
      preloadedAudio.preload = "auto";
      preloadedAudio.addEventListener("canplaythrough", () => {
        isAudioPreloaded = true;
        console.log("[Audio] Alarm sound file (assets/alarm.wav) preloaded and verified successfully.");
      }, { once: true });
      preloadedAudio.addEventListener("error", (err) => {
        console.error("[Audio] Failed to load sound file from assets/alarm.wav:", err);
        console.warn("[Audio] Web Audio API synthesized oscillator tone will be used as secondary fallback.");
      }, { once: true });
      preloadedAudio.load();
    } catch (err) {
      console.error("[Audio] Exception occurred during alarm sound preloading:", err);
    }
  }
  async function initNotificationSystem() {
    console.log("[Notification System] Initializing reminder and notification system...");
    setupAudioPreloading();
    const permStatus = await requestPermissions();
    console.log("[Notification System] Initial permission status:", permStatus);
    await setupAlarmChannelAndActions();
    if (isNativePlatform()) {
      console.log("[Notification System] Native platform detected. Triggering 10s startup test notification timer...");
      setTimeout(() => {
        scheduleStartupTestNotification();
      }, 1e3);
    }
    if (typeof navigator !== "undefined" && "serviceWorker" in navigator) {
      try {
        console.log("[Service Worker] Registering Service Worker (sw.js)...");
        swRegistration = await navigator.serviceWorker.register("sw.js");
        console.log("[Service Worker] Service Worker registered successfully with scope:", swRegistration.scope);
        navigator.serviceWorker.addEventListener("message", (event) => {
          const data = event.data;
          if (!data) return;
          console.log("[Service Worker] Message received from Service Worker:", data.type, data);
          if (data.type === "STOP_ALARM") {
            handleStopAlarm(data.taskId);
          } else if (data.type === "SNOOZE_ALARM") {
            handleSnoozeAlarm(data.taskId, data.text);
          } else if (data.type === "OPEN_ALARM_UI") {
            startAlarmSound(data.taskId, data.text);
          }
        });
      } catch (err) {
        console.warn("[Service Worker] Service Worker registration failed:", err);
      }
    } else {
      console.warn("[Service Worker] Service Worker API not supported in this browser environment.");
    }
  }
  async function scheduleStartupTestNotification() {
    if (!isNativePlatform()) {
      console.log("[Test Notification] Skipped startup test notification (Not running on native Android platform).");
      return;
    }
    console.log("[Test Notification] Scheduling 10-second startup test notification for Android device...");
    try {
      await setupAlarmChannelAndActions();
      const permStatus = await requestPermissions();
      console.log(`[Test Notification] Native permission status for test notification: ${permStatus}`);
      const testNotifId = 999999;
      const triggerTime = new Date(Date.now() + 1e4);
      const testPayload = {
        notifications: [
          {
            id: testNotifId,
            title: "Test Notification",
            body: "Android notification test",
            smallIcon: "ic_stat_icon_config_sample",
            iconColor: "#6366f1",
            schedule: {
              at: triggerTime,
              allowWhileIdle: true
            },
            channelId: "reminders_channel",
            actionTypeId: "ALARM_ACTIONS",
            sound: "alarm",
            extra: {
              taskId: "test_startup_id",
              text: "Android notification test"
            }
          }
        ]
      };
      console.log("[Test Notification] Scheduling test payload via LocalNotifications.schedule:", JSON.stringify(testPayload));
      const res = await LocalNotifications.schedule(testPayload);
      console.log("[Test Notification] LocalNotifications.schedule SUCCESS:", JSON.stringify(res));
    } catch (err) {
      console.error("[Test Notification] ERROR scheduling 10-second startup test notification:", err);
      try {
        const testNotifId = 999999;
        const triggerTime = new Date(Date.now() + 1e4);
        const fallbackPayload = {
          notifications: [
            {
              id: testNotifId,
              title: "Test Notification",
              body: "Android notification test",
              smallIcon: "ic_stat_icon_config_sample",
              iconColor: "#6366f1",
              schedule: {
                at: triggerTime
              },
              channelId: "reminders_channel",
              actionTypeId: "ALARM_ACTIONS",
              sound: "alarm",
              extra: {
                taskId: "test_startup_id",
                text: "Android notification test"
              }
            }
          ]
        };
        console.log("[Test Notification] Retrying test notification without allowWhileIdle...");
        const fallbackRes = await LocalNotifications.schedule(fallbackPayload);
        console.log("[Test Notification] Fallback test notification SUCCESS:", JSON.stringify(fallbackRes));
      } catch (fbErr) {
        console.error("[Test Notification] Fallback test notification ALSO FAILED:", fbErr);
      }
    }
  }
  function formatReminderTime(isoString) {
    if (!isoString) return "";
    const date = new Date(isoString);
    if (isNaN(date.getTime())) return "";
    const now = /* @__PURE__ */ new Date();
    const isToday = date.toDateString() === now.toDateString();
    const timeStr = date.toLocaleTimeString([], { hour: "numeric", minute: "2-digit", hour12: true });
    if (isToday) {
      return `Today at ${timeStr}`;
    }
    const dateStr = date.toLocaleDateString([], { month: "short", day: "numeric" });
    return `${dateStr} at ${timeStr}`;
  }
  function getNotificationId(taskId) {
    let hash = 0;
    const str = String(taskId);
    for (let i = 0; i < str.length; i++) {
      hash = (hash << 5) - hash + str.charCodeAt(i);
      hash |= 0;
    }
    return Math.abs(hash) % 2147483647 || 1;
  }
  async function setupAlarmChannelAndActions() {
    try {
      if (isNativePlatform()) {
        console.log("[Native Channel] Setting up Capacitor LocalNotification channels and actions.");
        try {
          try {
            await LocalNotifications.deleteChannel({ id: "reminders_channel" });
          } catch (delErr) {
          }
          await LocalNotifications.createChannel({
            id: "reminders_channel",
            name: "Reminders",
            description: "High priority scheduled task reminders and alarm notifications",
            importance: 5,
            // MAX importance (status bar & heads-up display)
            visibility: 1,
            // PUBLIC on lockscreen & status bar
            sound: "alarm",
            vibration: true,
            lights: true,
            lightColor: "#6366f1"
          });
          console.log('[Native Channel] Notification channel "reminders_channel" configured successfully.');
        } catch (chErr) {
          console.warn('[Native Channel] Error creating "reminders_channel":', chErr);
        }
        try {
          await LocalNotifications.registerActionTypes({
            types: [
              {
                id: "ALARM_ACTIONS",
                actions: [
                  {
                    id: "stop",
                    title: "Stop",
                    foreground: false
                  },
                  {
                    id: "snooze",
                    title: "Snooze",
                    foreground: false
                  }
                ]
              }
            ]
          });
          console.log("[Native Channel] Registered ALARM_ACTIONS (Stop & Snooze) successfully.");
        } catch (actErr) {
          console.warn("[Native Channel] Error registering ALARM_ACTIONS:", actErr);
        }
        try {
          await LocalNotifications.removeAllListeners();
        } catch (e) {
        }
        await LocalNotifications.addListener("localNotificationReceived", (notification) => {
          console.log("[Native Notification Received]", JSON.stringify(notification));
          const taskId = notification?.extra?.taskId || notification?.id;
          const taskText = notification?.extra?.text || notification?.body;
          startAlarmSound(taskId, taskText);
        });
        await LocalNotifications.addListener("localNotificationActionPerformed", (event) => {
          console.log("[Native Action Performed]", JSON.stringify(event));
          const { actionId, notification } = event;
          const taskId = notification?.extra?.taskId || notification?.id;
          const taskText = notification?.extra?.text || notification?.body;
          console.log(`[Native Action] Triggered actionId="${actionId}" for task ${taskId}`);
          if (actionId === "stop") {
            handleStopAlarm(taskId);
          } else if (actionId === "snooze") {
            handleSnoozeAlarm(taskId, taskText);
          } else {
            startAlarmSound(taskId, taskText);
          }
        });
      }
    } catch (err) {
      console.warn("[Native Channel] Error setting up alarm channel and actions:", err);
    }
  }
  async function requestPermissions() {
    console.log("[Notification Permissions] Checking notification permission status...");
    try {
      if (isNativePlatform()) {
        const status = await LocalNotifications.checkPermissions();
        console.log(`[Notification Permissions] Capacitor native permission status: ${JSON.stringify(status)}`);
        if (status.display !== "granted") {
          console.log("[Notification Permissions] Prompting user for native notification permissions...");
          const req = await LocalNotifications.requestPermissions();
          console.log(`[Notification Permissions] Capacitor permission request result: ${JSON.stringify(req)}`);
          return req.display;
        }
        return status.display;
      } else if (typeof Notification !== "undefined") {
        console.log(`[Notification Permissions] Web Notification API status: ${Notification.permission}`);
        if (Notification.permission === "default") {
          const perm = await Notification.requestPermission();
          console.log(`[Notification Permissions] Web Notification request result: ${perm}`);
          return perm;
        }
        return Notification.permission;
      } else {
        console.warn("[Notification Permissions] Notification API not supported in this environment.");
        return "unsupported";
      }
    } catch (err) {
      console.error("[Notification Permissions] Exception requesting notification permissions:", err);
      return "error";
    }
  }
  function triggerAutoplayBlockedNotification(taskId, taskText) {
    console.warn(`[Audio] Autoplay blocked by browser policy for task ${taskId}. Displaying fallback notification.`);
    const title = "To-Do List \u2022 Reminder Alert (Audio Restricted)";
    const message = `\u23F0 ${taskText || "Task Reminder"}
(Audio playback blocked by browser. Click to view task)`;
    if (swRegistration && swRegistration.showNotification) {
      try {
        swRegistration.showNotification(title, {
          body: message,
          icon: "icons/icon.png",
          tag: `reminder-fallback-${taskId}`,
          requireInteraction: true,
          data: { taskId, text: taskText }
        });
      } catch (e) {
        console.warn("[Notification] Failed to show SW autoplay fallback notification:", e);
      }
    } else if (typeof Notification !== "undefined" && Notification.permission === "granted") {
      try {
        const notif = new Notification(title, {
          body: message,
          icon: "icons/icon.png",
          requireInteraction: true
        });
        notif.onclick = () => {
          window.focus();
          startAlarmSound(taskId, taskText);
        };
      } catch (e) {
        console.warn("[Notification] Failed to show Web autoplay fallback notification:", e);
      }
    }
  }
  function startAlarmSound(taskId, taskText) {
    console.log(`[Audio] Starting alarm sound for task ${taskId}: "${taskText || "Todo Task"}"`);
    activeAlarmTaskId = taskId;
    stopAlarmSound();
    activeAlarmTaskId = taskId;
    try {
      let audioToPlay = preloadedAudio;
      if (!audioToPlay) {
        console.log('[Audio] Preloaded audio unavailable. Instantiating new Audio("assets/alarm.wav")');
        audioToPlay = new Audio("assets/alarm.wav");
      }
      activeAlarmAudioElement = audioToPlay;
      activeAlarmAudioElement.loop = true;
      activeAlarmAudioElement.currentTime = 0;
      const playPromise = activeAlarmAudioElement.play();
      if (playPromise !== void 0) {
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
      console.error("[Audio] Exception during HTML5 Audio playback:", e);
      triggerAutoplayBlockedNotification(taskId, taskText);
    }
    try {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (AudioContextClass) {
        let playAlarmPulse = function() {
          if (!audioCtx) return;
          try {
            const now = audioCtx.currentTime;
            const osc1 = audioCtx.createOscillator();
            const gain1 = audioCtx.createGain();
            osc1.type = "square";
            osc1.frequency.setValueAtTime(880, now);
            gain1.gain.setValueAtTime(0.3, now);
            gain1.gain.exponentialRampToValueAtTime(0.01, now + 0.18);
            osc1.connect(gain1);
            gain1.connect(audioCtx.destination);
            osc1.start(now);
            osc1.stop(now + 0.18);
            const osc2 = audioCtx.createOscillator();
            const gain2 = audioCtx.createGain();
            osc2.type = "square";
            osc2.frequency.setValueAtTime(1046.5, now + 0.22);
            gain2.gain.setValueAtTime(0.3, now + 0.22);
            gain2.gain.exponentialRampToValueAtTime(0.01, now + 0.4);
            osc2.connect(gain2);
            gain2.connect(audioCtx.destination);
            osc2.start(now + 0.22);
            osc2.stop(now + 0.4);
          } catch (err) {
            console.warn("[Audio] Web Audio oscillator pulse error:", err);
          }
        };
        audioCtx = new AudioContextClass();
        if (audioCtx.state === "suspended") {
          audioCtx.resume().catch((e) => console.warn("[Audio] AudioContext resume error:", e));
        }
        playAlarmPulse();
        alarmInterval = setInterval(playAlarmPulse, 1e3);
        console.log("[Audio] Web Audio API synthesized tone loop started.");
      }
    } catch (e) {
      console.warn("[Audio] Web Audio API context initialization failed:", e);
    }
    if ("vibrate" in navigator) {
      try {
        navigator.vibrate([1e3, 500, 1e3, 500]);
        vibrateInterval = setInterval(() => {
          navigator.vibrate([1e3, 500, 1e3, 500]);
        }, 3e3);
      } catch (e) {
        console.warn("[Audio] Vibration API error:", e);
      }
    }
    triggerAlarmUI(taskId, taskText);
  }
  function stopAlarmSound() {
    console.log("[Audio] Stopping alarm sound and vibration.");
    if (activeAlarmAudioElement) {
      try {
        activeAlarmAudioElement.pause();
        activeAlarmAudioElement.currentTime = 0;
      } catch (e) {
        console.warn("[Audio] Error pausing active alarm audio element:", e);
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
      } catch (e) {
      }
      audioCtx = null;
    }
    if (vibrateInterval) {
      clearInterval(vibrateInterval);
      vibrateInterval = null;
    }
    if ("vibrate" in navigator) {
      try {
        navigator.vibrate(0);
      } catch (e) {
      }
    }
    activeAlarmTaskId = null;
    const modal = document.getElementById("todoAlarmModal");
    if (modal) {
      modal.remove();
    }
  }
  async function handleStopAlarm(taskId) {
    console.log(`[Alarm Action] Stop requested for task ${taskId}`);
    stopAlarmSound();
    await cancelReminder(taskId);
    try {
      const saved = localStorage.getItem("todo_tasks");
      if (saved) {
        const tasks = JSON.parse(saved);
        const task = tasks.find((t) => String(t.id) === String(taskId));
        if (task) {
          task.reminderAt = null;
          localStorage.setItem("todo_tasks", JSON.stringify(tasks));
        }
      }
    } catch (e) {
      console.warn("[Alarm Action] Error updating localStorage on stop:", e);
    }
    if (typeof window !== "undefined" && typeof window.onTaskAlarmStopped === "function") {
      window.onTaskAlarmStopped(taskId);
    }
  }
  async function handleSnoozeAlarm(taskId, taskText) {
    console.log(`[Alarm Action] Snooze (5 min) requested for task ${taskId}`);
    stopAlarmSound();
    await cancelReminder(taskId);
    const snoozeTime = new Date(Date.now() + 5 * 60 * 1e3).toISOString();
    console.log(`[Alarm Action] Rescheduling reminder for task ${taskId} at snoozed timestamp: ${snoozeTime}`);
    let snoozedTask = null;
    try {
      const saved = localStorage.getItem("todo_tasks");
      if (saved) {
        const tasks = JSON.parse(saved);
        const task = tasks.find((t) => String(t.id) === String(taskId));
        if (task) {
          task.reminderAt = snoozeTime;
          localStorage.setItem("todo_tasks", JSON.stringify(tasks));
          snoozedTask = task;
        }
      }
    } catch (e) {
      console.warn("[Alarm Action] Error updating localStorage on snooze:", e);
    }
    if (!snoozedTask) {
      snoozedTask = { id: taskId, text: taskText || "Todo Reminder", reminderAt: snoozeTime };
    }
    await scheduleReminder(snoozedTask);
    if (typeof window !== "undefined" && typeof window.onTaskAlarmSnoozed === "function") {
      window.onTaskAlarmSnoozed(taskId, snoozeTime);
    }
    showSnoozeConfirmation(taskText);
  }
  async function showSnoozeConfirmation(taskText) {
    const title = "To-Do List";
    const message = `Reminder for "${taskText || "Task"}" snoozed for 5 minutes.`;
    console.log(`[Snooze Confirmation] Displaying confirmation for "${taskText}"`);
    if (isNativePlatform()) {
      try {
        const confirmId = Math.floor(Math.random() * 9e5) + 1e5;
        await LocalNotifications.schedule({
          notifications: [
            {
              id: confirmId,
              title,
              body: message,
              smallIcon: "ic_stat_icon_config_sample",
              iconColor: "#6366f1",
              schedule: { at: new Date(Date.now() + 200) },
              channelId: "reminders_channel"
            }
          ]
        });
      } catch (e) {
        console.warn("[Snooze Confirmation] Failed to schedule native snooze confirmation:", e);
      }
    } else if (swRegistration && swRegistration.showNotification) {
      try {
        swRegistration.showNotification(title, {
          body: message,
          icon: "icons/icon.png",
          tag: `snooze-confirm-${Date.now()}`
        });
      } catch (e) {
        console.warn("[Snooze Confirmation] SW notification error:", e);
      }
    } else if (typeof Notification !== "undefined" && Notification.permission === "granted") {
      try {
        new Notification(title, {
          body: message,
          icon: "icons/icon.png"
        });
      } catch (e) {
        console.warn("[Snooze Confirmation] Web notification error:", e);
      }
    }
  }
  function triggerAlarmUI(taskId, taskText) {
    if (typeof document === "undefined") return;
    console.log(`[Alarm UI] Rendering foreground alarm modal overlay for task ${taskId}`);
    let modal = document.getElementById("todoAlarmModal");
    if (modal) modal.remove();
    modal = document.createElement("div");
    modal.id = "todoAlarmModal";
    modal.className = "alarm-modal-overlay";
    modal.innerHTML = `
    <div class="alarm-modal-card">
      <div class="alarm-modal-icon">\u23F0</div>
      <h2 class="alarm-modal-title">To-Do List \u2022 Todo Reminder</h2>
      <p class="alarm-modal-body">${escapeHtml(taskText || "You have a scheduled reminder.")}</p>
      <div class="alarm-modal-actions">
        <button id="alarmBtnStop" class="alarm-btn alarm-btn-stop">\u23F9\uFE0F Stop</button>
        <button id="alarmBtnSnooze" class="alarm-btn alarm-btn-snooze">\u{1F4A4} Snooze (5m)</button>
      </div>
    </div>
  `;
    document.body.appendChild(modal);
    document.getElementById("alarmBtnStop")?.addEventListener("click", () => {
      handleStopAlarm(taskId);
    });
    document.getElementById("alarmBtnSnooze")?.addEventListener("click", () => {
      handleSnoozeAlarm(taskId, taskText);
    });
  }
  function escapeHtml(str) {
    if (!str) return "";
    return str.replace(/[&<>"']/g, (m) => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#039;"
    })[m]);
  }
  function executeReminder(task) {
    if (!task || !task.id) return;
    const taskIdStr = String(task.id);
    scheduledTasksMap.delete(taskIdStr);
    activeTimers.delete(taskIdStr);
    const isHidden = typeof document !== "undefined" && (document.hidden || document.visibilityState === "hidden");
    console.log(`[Reminder Execution] Triggering reminder for task ${task.id} ("${task.text}"). Display Mode: ${isHidden ? "BACKGROUND (Minimized)" : "FOREGROUND (Active)"}`);
    startAlarmSound(task.id, task.text);
    triggerWebNotification(task);
  }
  async function scheduleReminder(task) {
    if (!task || !task.id) {
      console.warn("[Reminder Scheduling] Invalid task object provided.");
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
    const now = /* @__PURE__ */ new Date();
    let delay = reminderDate.getTime() - now.getTime();
    if (isNaN(reminderDate.getTime())) {
      console.warn(`[Reminder Scheduling] Invalid reminder date format for task ${task.id}: "${task.reminderAt}"`);
      await cancelReminder(task.id);
      return;
    }
    let targetScheduleDate = reminderDate;
    if (delay <= 0) {
      if (delay > -6e4) {
        console.log(`[Reminder Scheduling] Reminder time for task ${task.id} is slightly in the past (${delay}ms). Scheduling for immediate trigger (in 500ms).`);
        targetScheduleDate = new Date(Date.now() + 500);
        delay = 500;
      } else {
        console.log(`[Reminder Scheduling] Reminder time for task ${task.id} (${task.reminderAt}) is in the past. Skipping timer creation.`);
        await cancelReminder(task.id);
        return;
      }
    }
    await cancelReminder(task.id);
    const formattedTime = formatReminderTime(task.reminderAt);
    console.log(`[Reminder Scheduling] Scheduled reminder for task "${task.text}" (ID: ${task.id}) at ${targetScheduleDate.toISOString()} (${formattedTime}). Triggers in ${(delay / 1e3).toFixed(1)}s.`);
    scheduledTasksMap.set(taskIdStr, task);
    if (isNativePlatform()) {
      try {
        await setupAlarmChannelAndActions();
        const permStatus = await requestPermissions();
        console.log(`[Reminder Scheduling] Native permission status before schedule: ${permStatus}`);
        const notifId = getNotificationId(task.id);
        const notifTitle = "To-Do List \u2022 Reminders";
        const notifBody = `${task.text}
\u23F0 ${formattedTime}`;
        const schedulePayload = {
          notifications: [
            {
              id: notifId,
              title: notifTitle,
              body: notifBody,
              smallIcon: "ic_stat_icon_config_sample",
              iconColor: "#6366f1",
              schedule: {
                at: targetScheduleDate,
                allowWhileIdle: true
                // Exact alarm execution in Doze mode
              },
              channelId: "reminders_channel",
              actionTypeId: "ALARM_ACTIONS",
              sound: "alarm",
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
        try {
          const notifId = getNotificationId(task.id);
          const fallbackPayload = {
            notifications: [
              {
                id: notifId,
                title: "To-Do List \u2022 Reminders",
                body: `${task.text}
\u23F0 ${formattedTime}`,
                smallIcon: "ic_stat_icon_config_sample",
                iconColor: "#6366f1",
                schedule: {
                  at: targetScheduleDate
                },
                channelId: "reminders_channel",
                actionTypeId: "ALARM_ACTIONS",
                sound: "alarm",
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
    const timerId = setTimeout(() => {
      executeReminder(task);
    }, delay);
    activeTimers.set(taskIdStr, timerId);
  }
  function triggerWebNotification(task) {
    const formattedTime = formatReminderTime(task.reminderAt);
    const title = "To-Do List \u2022 Todo Reminder";
    const options = {
      body: `${task.text}
\u23F0 ${formattedTime}`,
      icon: "icons/icon.png",
      badge: "icons/icon.png",
      tag: `reminder-${task.id}`,
      requireInteraction: true,
      actions: [
        { action: "stop", title: "\u23F9\uFE0F Stop" },
        { action: "snooze", title: "\u{1F4A4} Snooze (5m)" }
      ],
      data: { taskId: task.id, text: task.text }
    };
    console.log(`[Notification] Triggering desktop system tray notification for task ${task.id}`);
    try {
      if (swRegistration && swRegistration.showNotification) {
        swRegistration.showNotification(title, options);
      } else if (typeof Notification !== "undefined" && Notification.permission === "granted") {
        const notif = new Notification(title, options);
        notif.onclick = () => {
          window.focus();
          startAlarmSound(task.id, task.text);
        };
      } else {
        console.warn("[Notification] System tray notification cannot be shown (SW not ready or Permission not granted). Permission status:", typeof Notification !== "undefined" ? Notification.permission : "unsupported");
      }
    } catch (e) {
      console.warn("[Notification] Failed to display system tray notification:", e);
    }
  }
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
        console.warn("[Reminder Service] Failed to cancel native notification:", err);
      }
    }
  }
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
  if (typeof window !== "undefined") {
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible") {
        console.log("[Reminder Service] App tab became visible. Synchronizing reminders...");
        checkOverdueReminders();
      }
    });
    setInterval(checkOverdueReminders, 5e3);
  }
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
  var reminderService = {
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
  if (typeof window !== "undefined") {
    window.reminderService = reminderService;
  }
  var reminderService_default = reminderService;
  return __toCommonJS(reminderService_exports);
})();
/*! Bundled license information:

@capacitor/core/dist/index.js:
  (*! Capacitor: https://capacitorjs.com/ - MIT License *)
*/
