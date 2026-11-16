import {
  __commonJS
} from "./chunk-ZC22LKFR.js";

// node_modules/time-loom/dist/utils/debounce.js
var require_debounce = __commonJS({
  "node_modules/time-loom/dist/utils/debounce.js"(exports) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    exports.debounce = void 0;
    function debounce(func, delay, options) {
      var _a, _b;
      let timeoutId;
      let lastArgs;
      let lastCallTime;
      const leading = (_a = options === null || options === void 0 ? void 0 : options.leading) !== null && _a !== void 0 ? _a : false;
      const trailing = (_b = options === null || options === void 0 ? void 0 : options.trailing) !== null && _b !== void 0 ? _b : true;
      const maxWait = options === null || options === void 0 ? void 0 : options.maxWait;
      function invokeFunc() {
        if (lastArgs) {
          lastCallTime = Date.now();
          func(...lastArgs);
          lastArgs = null;
        }
      }
      const debounced = function(...args) {
        const currentTime = Date.now();
        if (!lastCallTime && !leading) {
          lastCallTime = currentTime;
        }
        const remainingDelay = delay - (currentTime - lastCallTime);
        if (remainingDelay <= 0 || remainingDelay > delay) {
          if (timeoutId) {
            clearTimeout(timeoutId);
            timeoutId = null;
          }
          lastCallTime = currentTime;
          return func(...args);
        } else if (!timeoutId && trailing) {
          lastArgs = args;
          timeoutId = setTimeout(invokeFunc, remainingDelay);
        }
      };
      debounced.cancel = () => {
        if (timeoutId) {
          clearTimeout(timeoutId);
          timeoutId = null;
          lastArgs = null;
          lastCallTime = 0;
        }
      };
      debounced.flush = () => {
        if (timeoutId) {
          clearTimeout(timeoutId);
          invokeFunc();
        }
      };
      if (maxWait !== void 0) {
        const maxWaitHandler = () => {
          if (timeoutId) {
            clearTimeout(timeoutId);
            invokeFunc();
          }
        };
        setInterval(maxWaitHandler, maxWait);
      }
      return debounced;
    }
    exports.debounce = debounce;
  }
});

// node_modules/time-loom/dist/utils/throttle.js
var require_throttle = __commonJS({
  "node_modules/time-loom/dist/utils/throttle.js"(exports) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    exports.throttle = void 0;
    function throttle(func, wait, options = {}) {
      let timeout = null;
      let previous = 0;
      const throttled = function(...args) {
        const now = Date.now();
        if (!previous && options.leading === false)
          previous = now;
        const remaining = wait - (now - previous);
        if (remaining <= 0 || remaining > wait) {
          if (timeout) {
            clearTimeout(timeout);
            timeout = null;
          }
          previous = now;
          func.apply(this, args);
        } else if (!timeout && options.trailing !== false) {
          timeout = setTimeout(() => {
            previous = options.leading === false ? 0 : Date.now();
            timeout = null;
            func.apply(this, args);
          }, remaining);
        }
      };
      throttled.cancel = () => {
        if (timeout) {
          clearTimeout(timeout);
          timeout = null;
        }
        previous = 0;
      };
      return throttled;
    }
    exports.throttle = throttle;
  }
});

// node_modules/time-loom/dist/index.js
var require_dist = __commonJS({
  "node_modules/time-loom/dist/index.js"(exports) {
    var __createBinding = exports && exports.__createBinding || (Object.create ? function(o, m, k, k2) {
      if (k2 === void 0)
        k2 = k;
      var desc = Object.getOwnPropertyDescriptor(m, k);
      if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
        desc = { enumerable: true, get: function() {
          return m[k];
        } };
      }
      Object.defineProperty(o, k2, desc);
    } : function(o, m, k, k2) {
      if (k2 === void 0)
        k2 = k;
      o[k2] = m[k];
    });
    var __exportStar = exports && exports.__exportStar || function(m, exports2) {
      for (var p in m)
        if (p !== "default" && !Object.prototype.hasOwnProperty.call(exports2, p))
          __createBinding(exports2, m, p);
    };
    Object.defineProperty(exports, "__esModule", { value: true });
    __exportStar(require_debounce(), exports);
    __exportStar(require_throttle(), exports);
  }
});
export default require_dist();
//# sourceMappingURL=time-loom.js.map
