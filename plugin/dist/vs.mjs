#!/usr/bin/env node
import { createRequire as createRequireOfBundle } from "node:module";
const require = createRequireOfBundle(import.meta.url);
var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __require = /* @__PURE__ */ ((x) => typeof require !== "undefined" ? require : typeof Proxy !== "undefined" ? new Proxy(x, {
  get: (a, b) => (typeof require !== "undefined" ? require : a)[b]
}) : x)(function(x) {
  if (typeof require !== "undefined") return require.apply(this, arguments);
  throw Error('Dynamic require of "' + x + '" is not supported');
});
var __commonJS = (cb, mod) => function __require2() {
  try {
    return mod || (0, cb[__getOwnPropNames(cb)[0]])((mod = { exports: {} }).exports, mod), mod.exports;
  } catch (e) {
    throw mod = 0, e;
  }
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
  // If the importer is in node compatibility mode or this is not an ESM
  // file that has been converted to a CommonJS file using a Babel-
  // compatible transform (i.e. "__esModule" has not been set), then set
  // "default" to the CommonJS "module.exports" for node compatibility.
  isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
  mod
));

// node_modules/ws/lib/constants.js
var require_constants = __commonJS({
  "node_modules/ws/lib/constants.js"(exports, module) {
    "use strict";
    var BINARY_TYPES = ["nodebuffer", "arraybuffer", "fragments"];
    var hasBlob = typeof Blob !== "undefined";
    if (hasBlob) BINARY_TYPES.push("blob");
    module.exports = {
      BINARY_TYPES,
      CLOSE_TIMEOUT: 3e4,
      EMPTY_BUFFER: Buffer.alloc(0),
      GUID: "258EAFA5-E914-47DA-95CA-C5AB0DC85B11",
      hasBlob,
      kForOnEventAttribute: /* @__PURE__ */ Symbol("kIsForOnEventAttribute"),
      kListener: /* @__PURE__ */ Symbol("kListener"),
      kStatusCode: /* @__PURE__ */ Symbol("status-code"),
      kWebSocket: /* @__PURE__ */ Symbol("websocket"),
      NOOP: () => {
      }
    };
  }
});

// node_modules/ws/lib/buffer-util.js
var require_buffer_util = __commonJS({
  "node_modules/ws/lib/buffer-util.js"(exports, module) {
    "use strict";
    var { websocketMask, websocketUnmask } = __require("http");
    var {
      types: { isAnyArrayBuffer }
    } = __require("util");
    var { EMPTY_BUFFER } = require_constants();
    var FastBuffer = Buffer[Symbol.species];
    function concat(list2, totalLength) {
      if (list2.length === 0) return EMPTY_BUFFER;
      if (list2.length === 1) return list2[0];
      const target = Buffer.allocUnsafe(totalLength);
      let offset2 = 0;
      for (let i = 0; i < list2.length; i++) {
        const buf = list2[i];
        target.set(buf, offset2);
        offset2 += buf.length;
      }
      if (offset2 < totalLength) {
        return new FastBuffer(target.buffer, target.byteOffset, offset2);
      }
      return target;
    }
    function concatSlow(list2, totalLength) {
      if (list2.length === 0) return EMPTY_BUFFER;
      if (list2.length === 1) {
        const buf = list2[0];
        if (buf.length === buf.buffer.byteLength) return buf;
        const target2 = Buffer.allocUnsafeSlow(buf.length);
        target2.set(buf);
        return target2;
      }
      const target = Buffer.allocUnsafeSlow(totalLength);
      let offset2 = 0;
      for (let i = 0; i < list2.length; i++) {
        const buf = list2[i];
        target.set(buf, offset2);
        offset2 += buf.length;
      }
      if (offset2 < totalLength) {
        return new FastBuffer(target.buffer, target.byteOffset, offset2);
      }
      return target;
    }
    function _mask(source, mask, output, offset2, length) {
      for (let i = 0; i < length; i++) {
        output[offset2 + i] = source[i] ^ mask[i & 3];
      }
    }
    function _unmask(buffer, mask) {
      for (let i = 0; i < buffer.length; i++) {
        buffer[i] ^= mask[i & 3];
      }
    }
    function toArrayBuffer(buf) {
      if (buf.length === buf.buffer.byteLength) {
        return buf.buffer;
      }
      return buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.length);
    }
    function toBuffer(data) {
      toBuffer.readOnly = true;
      if (Buffer.isBuffer(data)) return data;
      let buf;
      if (isAnyArrayBuffer(data)) {
        buf = new FastBuffer(data);
      } else if (ArrayBuffer.isView(data)) {
        buf = new FastBuffer(data.buffer, data.byteOffset, data.byteLength);
      } else {
        buf = Buffer.from(data);
        toBuffer.readOnly = false;
      }
      return buf;
    }
    module.exports = {
      concat,
      concatSlow,
      mask: _mask,
      toArrayBuffer,
      toBuffer,
      unmask: _unmask
    };
    if (websocketMask) {
      module.exports.mask = function(source, mask, output, offset2, length) {
        if (length < 24) _mask(source, mask, output, offset2, length);
        else websocketMask(source, mask, output, offset2, length);
      };
      module.exports.unmask = function(buffer, mask) {
        if (buffer.length < 24) _unmask(buffer, mask);
        else websocketUnmask(buffer, mask);
      };
    } else if (false) {
      try {
        const bufferUtil = null;
        module.exports.mask = function(source, mask, output, offset2, length) {
          if (length < 48) _mask(source, mask, output, offset2, length);
          else bufferUtil.mask(source, mask, output, offset2, length);
        };
        module.exports.unmask = function(buffer, mask) {
          if (buffer.length < 32) _unmask(buffer, mask);
          else bufferUtil.unmask(buffer, mask);
        };
      } catch (e) {
      }
    }
  }
});

// node_modules/ws/lib/limiter.js
var require_limiter = __commonJS({
  "node_modules/ws/lib/limiter.js"(exports, module) {
    "use strict";
    var kDone = /* @__PURE__ */ Symbol("kDone");
    var kRun = /* @__PURE__ */ Symbol("kRun");
    var Limiter = class {
      /**
       * Creates a new `Limiter`.
       *
       * @param {Number} [concurrency=Infinity] The maximum number of jobs allowed
       *     to run concurrently
       */
      constructor(concurrency) {
        this[kDone] = () => {
          this.pending--;
          this[kRun]();
        };
        this.concurrency = concurrency || Infinity;
        this.jobs = [];
        this.pending = 0;
      }
      /**
       * Adds a job to the queue.
       *
       * @param {Function} job The job to run
       * @public
       */
      add(job) {
        this.jobs.push(job);
        this[kRun]();
      }
      /**
       * Removes a job from the queue and runs it if possible.
       *
       * @private
       */
      [kRun]() {
        if (this.pending === this.concurrency) return;
        if (this.jobs.length) {
          const job = this.jobs.shift();
          this.pending++;
          job(this[kDone]);
        }
      }
    };
    module.exports = Limiter;
  }
});

// node_modules/ws/lib/permessage-deflate.js
var require_permessage_deflate = __commonJS({
  "node_modules/ws/lib/permessage-deflate.js"(exports, module) {
    "use strict";
    var zlib = __require("zlib");
    var bufferUtil = require_buffer_util();
    var Limiter = require_limiter();
    var { kStatusCode, NOOP } = require_constants();
    var FastBuffer = Buffer[Symbol.species];
    var TRAILER = Buffer.from([0, 0, 255, 255]);
    var kPerMessageDeflate = /* @__PURE__ */ Symbol("permessage-deflate");
    var kTotalLength = /* @__PURE__ */ Symbol("total-length");
    var kCallback = /* @__PURE__ */ Symbol("callback");
    var kBuffers = /* @__PURE__ */ Symbol("buffers");
    var windowBitsRegex = /^(?:[89]|1[0-5])$/;
    var zlibLimiter;
    var PerMessageDeflate2 = class {
      /**
       * Creates a PerMessageDeflate instance.
       *
       * @param {Object} [options] Configuration options
       * @param {(Boolean|Number)} [options.clientMaxWindowBits] Advertise support
       *     for, or request, a custom client window size
       * @param {Boolean} [options.clientNoContextTakeover=false] Advertise/
       *     acknowledge disabling of client context takeover
       * @param {Number} [options.concurrencyLimit=10] The number of concurrent
       *     calls to zlib
       * @param {Boolean} [options.isServer=false] Create the instance in either
       *     server or client mode
       * @param {Number} [options.maxPayload=0] The maximum allowed message length
       * @param {(Boolean|Number)} [options.serverMaxWindowBits] Request/confirm the
       *     use of a custom server window size
       * @param {Boolean} [options.serverNoContextTakeover=false] Request/accept
       *     disabling of server context takeover
       * @param {Number} [options.threshold=1024] Size (in bytes) below which
       *     messages should not be compressed if context takeover is disabled
       * @param {Object} [options.zlibDeflateOptions] Options to pass to zlib on
       *     deflate
       * @param {Object} [options.zlibInflateOptions] Options to pass to zlib on
       *     inflate
       */
      constructor(options) {
        this._options = options || {};
        this._threshold = this._options.threshold !== void 0 ? this._options.threshold : 1024;
        this._maxPayload = this._options.maxPayload | 0;
        this._isServer = !!this._options.isServer;
        this._deflate = null;
        this._inflate = null;
        this.params = null;
        if (!zlibLimiter) {
          const concurrency = this._options.concurrencyLimit !== void 0 ? this._options.concurrencyLimit : 10;
          zlibLimiter = new Limiter(concurrency);
        }
      }
      /**
       * @type {String}
       */
      static get extensionName() {
        return "permessage-deflate";
      }
      /**
       * Create an extension negotiation offer.
       *
       * @return {Object} Extension parameters
       * @public
       */
      offer() {
        const params = {};
        if (this._options.serverNoContextTakeover) {
          params.server_no_context_takeover = true;
        }
        if (this._options.clientNoContextTakeover) {
          params.client_no_context_takeover = true;
        }
        if (this._options.serverMaxWindowBits) {
          params.server_max_window_bits = this._options.serverMaxWindowBits;
        }
        if (this._options.clientMaxWindowBits) {
          params.client_max_window_bits = this._options.clientMaxWindowBits;
        } else if (this._options.clientMaxWindowBits == null) {
          params.client_max_window_bits = true;
        }
        return params;
      }
      /**
       * Accept an extension negotiation offer/response.
       *
       * @param {Array} configurations The extension negotiation offers/response
       * @return {Object} Accepted configuration
       * @public
       */
      accept(configurations) {
        configurations = this.normalizeParams(configurations);
        this.params = this._isServer ? this.acceptAsServer(configurations) : this.acceptAsClient(configurations);
        return this.params;
      }
      /**
       * Releases all resources used by the extension.
       *
       * @public
       */
      cleanup() {
        if (this._inflate) {
          this._inflate.close();
          this._inflate = null;
        }
        if (this._deflate) {
          const callback = this._deflate[kCallback];
          this._deflate.close();
          this._deflate = null;
          if (callback) {
            callback(
              new Error(
                "The deflate stream was closed while data was being processed"
              )
            );
          }
        }
      }
      /**
       *  Accept an extension negotiation offer.
       *
       * @param {Array} offers The extension negotiation offers
       * @return {Object} Accepted configuration
       * @private
       */
      acceptAsServer(offers) {
        const opts = this._options;
        const accepted = offers.find((params) => {
          if (opts.serverNoContextTakeover === false && params.server_no_context_takeover || params.server_max_window_bits && (opts.serverMaxWindowBits === false || typeof opts.serverMaxWindowBits === "number" && opts.serverMaxWindowBits > params.server_max_window_bits) || typeof opts.clientMaxWindowBits === "number" && (typeof params.client_max_window_bits === "number" ? opts.clientMaxWindowBits > params.client_max_window_bits : !params.client_max_window_bits)) {
            return false;
          }
          return true;
        });
        if (!accepted) {
          throw new Error("None of the extension offers can be accepted");
        }
        if (opts.serverNoContextTakeover) {
          accepted.server_no_context_takeover = true;
        }
        if (opts.clientNoContextTakeover) {
          accepted.client_no_context_takeover = true;
        }
        if (typeof opts.serverMaxWindowBits === "number") {
          accepted.server_max_window_bits = opts.serverMaxWindowBits;
        }
        if (typeof opts.clientMaxWindowBits === "number") {
          accepted.client_max_window_bits = opts.clientMaxWindowBits;
        } else if (accepted.client_max_window_bits === true || opts.clientMaxWindowBits === false) {
          delete accepted.client_max_window_bits;
        }
        return accepted;
      }
      /**
       * Accept the extension negotiation response.
       *
       * @param {Array} response The extension negotiation response
       * @return {Object} Accepted configuration
       * @private
       */
      acceptAsClient(response) {
        if (response.length > 1) {
          throw new Error("Multiple extension negotiation responses");
        }
        const params = response[0];
        if (!params.client_no_context_takeover) {
          if (this._options.clientNoContextTakeover) {
            params.client_no_context_takeover = true;
          }
        } else if (this._options.clientNoContextTakeover === false) {
          throw new Error('Unexpected parameter "client_no_context_takeover"');
        }
        if (this._options.serverNoContextTakeover && !params.server_no_context_takeover) {
          throw new Error('Missing parameter "server_no_context_takeover"');
        }
        if (!params.client_max_window_bits) {
          if (typeof this._options.clientMaxWindowBits === "number") {
            params.client_max_window_bits = this._options.clientMaxWindowBits;
          }
        } else if (this._options.clientMaxWindowBits === false || typeof this._options.clientMaxWindowBits === "number" && params.client_max_window_bits > this._options.clientMaxWindowBits) {
          throw new Error(
            'Unexpected or invalid parameter "client_max_window_bits"'
          );
        }
        if (typeof this._options.serverMaxWindowBits === "number" && (!params.server_max_window_bits || params.server_max_window_bits > this._options.serverMaxWindowBits)) {
          throw new Error('Missing or invalid parameter "server_max_window_bits"');
        }
        return params;
      }
      /**
       * Normalize parameters.
       *
       * @param {Array} configurations The extension negotiation offers/response
       * @return {Array} The offers/response with normalized parameters
       * @private
       */
      normalizeParams(configurations) {
        configurations.forEach((params) => {
          Object.keys(params).forEach((key) => {
            let value2 = params[key];
            if (value2.length > 1) {
              throw new Error(`Parameter "${key}" must have only a single value`);
            }
            value2 = value2[0];
            if (key === "client_max_window_bits") {
              if (value2 !== true) {
                if (!windowBitsRegex.test(value2)) {
                  throw new TypeError(
                    `Invalid value for parameter "${key}": ${value2}`
                  );
                }
                value2 = +value2;
              } else if (!this._isServer) {
                throw new TypeError(
                  `Invalid value for parameter "${key}": ${value2}`
                );
              }
            } else if (key === "server_max_window_bits") {
              if (!windowBitsRegex.test(value2)) {
                throw new TypeError(
                  `Invalid value for parameter "${key}": ${value2}`
                );
              }
              value2 = +value2;
            } else if (key === "client_no_context_takeover" || key === "server_no_context_takeover") {
              if (value2 !== true) {
                throw new TypeError(
                  `Invalid value for parameter "${key}": ${value2}`
                );
              }
            } else {
              throw new Error(`Unknown parameter "${key}"`);
            }
            params[key] = value2;
          });
        });
        return configurations;
      }
      /**
       * Decompress data. Concurrency limited.
       *
       * @param {Buffer} data Compressed data
       * @param {Boolean} fin Specifies whether or not this is the last fragment
       * @param {Function} callback Callback
       * @public
       */
      decompress(data, fin, callback) {
        zlibLimiter.add((done) => {
          this._decompress(data, fin, (err, result) => {
            done();
            callback(err, result);
          });
        });
      }
      /**
       * Compress data. Concurrency limited.
       *
       * @param {(Buffer|String)} data Data to compress
       * @param {Boolean} fin Specifies whether or not this is the last fragment
       * @param {Function} callback Callback
       * @public
       */
      compress(data, fin, callback) {
        zlibLimiter.add((done) => {
          this._compress(data, fin, (err, result) => {
            done();
            callback(err, result);
          });
        });
      }
      /**
       * Decompress data.
       *
       * @param {Buffer} data Compressed data
       * @param {Boolean} fin Specifies whether or not this is the last fragment
       * @param {Function} callback Callback
       * @private
       */
      _decompress(data, fin, callback) {
        const endpoint = this._isServer ? "client" : "server";
        if (!this._inflate) {
          const key = `${endpoint}_max_window_bits`;
          const windowBits = typeof this.params[key] !== "number" ? zlib.Z_DEFAULT_WINDOWBITS : this.params[key];
          this._inflate = zlib.createInflateRaw({
            ...this._options.zlibInflateOptions,
            windowBits
          });
          this._inflate[kPerMessageDeflate] = this;
          this._inflate[kTotalLength] = 0;
          this._inflate[kBuffers] = [];
          this._inflate.on("error", inflateOnError);
          this._inflate.on("data", inflateOnData);
        }
        this._inflate[kCallback] = callback;
        this._inflate.write(data);
        if (fin) this._inflate.write(TRAILER);
        this._inflate.flush(() => {
          if (!this._inflate) {
            return;
          }
          const concat = fin ? bufferUtil.concat : bufferUtil.concatSlow;
          const data2 = concat(this._inflate[kBuffers], this._inflate[kTotalLength]);
          if (this._inflate._readableState.endEmitted) {
            this._inflate.close();
            this._inflate = null;
          } else {
            this._inflate[kTotalLength] = 0;
            this._inflate[kBuffers] = [];
            if (fin && this.params[`${endpoint}_no_context_takeover`]) {
              this._inflate.reset();
            }
          }
          callback(null, data2);
        });
      }
      /**
       * Compress data.
       *
       * @param {(Buffer|String)} data Data to compress
       * @param {Boolean} fin Specifies whether or not this is the last fragment
       * @param {Function} callback Callback
       * @private
       */
      _compress(data, fin, callback) {
        const endpoint = this._isServer ? "server" : "client";
        if (!this._deflate) {
          const key = `${endpoint}_max_window_bits`;
          const windowBits = typeof this.params[key] !== "number" ? zlib.Z_DEFAULT_WINDOWBITS : this.params[key];
          this._deflate = zlib.createDeflateRaw({
            ...this._options.zlibDeflateOptions,
            windowBits
          });
          this._deflate[kTotalLength] = 0;
          this._deflate[kBuffers] = [];
          this._deflate.on("data", deflateOnData);
        }
        this._deflate[kCallback] = callback;
        this._deflate.write(data);
        this._deflate.flush(zlib.Z_SYNC_FLUSH, () => {
          if (!this._deflate) {
            return;
          }
          let data2 = bufferUtil.concat(
            this._deflate[kBuffers],
            this._deflate[kTotalLength]
          );
          if (fin) {
            data2 = new FastBuffer(data2.buffer, data2.byteOffset, data2.length - 4);
          }
          this._deflate[kCallback] = null;
          this._deflate[kTotalLength] = 0;
          this._deflate[kBuffers] = [];
          if (fin && this.params[`${endpoint}_no_context_takeover`]) {
            this._deflate.reset();
          }
          callback(null, data2);
        });
      }
    };
    module.exports = PerMessageDeflate2;
    function deflateOnData(chunk) {
      this[kBuffers].push(chunk);
      this[kTotalLength] += chunk.length;
    }
    function inflateOnData(chunk) {
      this[kTotalLength] += chunk.length;
      if (this[kPerMessageDeflate]._maxPayload < 1 || this[kTotalLength] <= this[kPerMessageDeflate]._maxPayload) {
        this[kBuffers].push(chunk);
        return;
      }
      this.removeListener("data", inflateOnData);
      this.removeListener("error", inflateOnError);
      this.on("error", NOOP);
      this.close();
      this[kPerMessageDeflate]._inflate = null;
      const err = new RangeError("Max payload size exceeded");
      err.code = "WS_ERR_UNSUPPORTED_MESSAGE_LENGTH";
      err[kStatusCode] = 1009;
      this[kCallback](err);
    }
    function inflateOnError(err) {
      this[kPerMessageDeflate]._inflate = null;
      err[kStatusCode] = 1007;
      this[kCallback](err);
    }
  }
});

// node_modules/ws/lib/validation.js
var require_validation = __commonJS({
  "node_modules/ws/lib/validation.js"(exports, module) {
    "use strict";
    var { isUtf8 } = __require("buffer");
    var { hasBlob } = require_constants();
    var tokenChars = [
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      // 0 - 15
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      // 16 - 31
      0,
      1,
      0,
      1,
      1,
      1,
      1,
      1,
      0,
      0,
      1,
      1,
      0,
      1,
      1,
      0,
      // 32 - 47
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      0,
      0,
      0,
      0,
      0,
      0,
      // 48 - 63
      0,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      // 64 - 79
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      0,
      0,
      0,
      1,
      1,
      // 80 - 95
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      // 96 - 111
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      0,
      1,
      0,
      1,
      0
      // 112 - 127
    ];
    function isValidStatusCode(code) {
      return code >= 1e3 && code <= 1014 && code !== 1004 && code !== 1005 && code !== 1006 || code >= 3e3 && code <= 4999;
    }
    function _isValidUTF8(buf) {
      const len = buf.length;
      let i = 0;
      while (i < len) {
        if ((buf[i] & 128) === 0) {
          i++;
        } else if ((buf[i] & 224) === 192) {
          if (i + 1 === len || (buf[i + 1] & 192) !== 128 || (buf[i] & 254) === 192) {
            return false;
          }
          i += 2;
        } else if ((buf[i] & 240) === 224) {
          if (i + 2 >= len || (buf[i + 1] & 192) !== 128 || (buf[i + 2] & 192) !== 128 || buf[i] === 224 && (buf[i + 1] & 224) === 128 || // Overlong
          buf[i] === 237 && (buf[i + 1] & 224) === 160) {
            return false;
          }
          i += 3;
        } else if ((buf[i] & 248) === 240) {
          if (i + 3 >= len || (buf[i + 1] & 192) !== 128 || (buf[i + 2] & 192) !== 128 || (buf[i + 3] & 192) !== 128 || buf[i] === 240 && (buf[i + 1] & 240) === 128 || // Overlong
          buf[i] === 244 && buf[i + 1] > 143 || buf[i] > 244) {
            return false;
          }
          i += 4;
        } else {
          return false;
        }
      }
      return true;
    }
    function isBlob(value2) {
      return hasBlob && typeof value2 === "object" && typeof value2.arrayBuffer === "function" && typeof value2.type === "string" && typeof value2.stream === "function" && (value2[Symbol.toStringTag] === "Blob" || value2[Symbol.toStringTag] === "File");
    }
    module.exports = {
      isBlob,
      isValidStatusCode,
      isValidUTF8: _isValidUTF8,
      tokenChars
    };
    if (isUtf8) {
      module.exports.isValidUTF8 = function(buf) {
        return buf.length < 24 ? _isValidUTF8(buf) : isUtf8(buf);
      };
    } else if (false) {
      try {
        const isValidUTF8 = null;
        module.exports.isValidUTF8 = function(buf) {
          return buf.length < 32 ? _isValidUTF8(buf) : isValidUTF8(buf);
        };
      } catch (e) {
      }
    }
  }
});

// node_modules/ws/lib/receiver.js
var require_receiver = __commonJS({
  "node_modules/ws/lib/receiver.js"(exports, module) {
    "use strict";
    var { Writable } = __require("stream");
    var PerMessageDeflate2 = require_permessage_deflate();
    var {
      BINARY_TYPES,
      EMPTY_BUFFER,
      kStatusCode,
      kWebSocket
    } = require_constants();
    var { concat, toArrayBuffer, unmask } = require_buffer_util();
    var { isValidStatusCode, isValidUTF8 } = require_validation();
    var FastBuffer = Buffer[Symbol.species];
    var GET_INFO = 0;
    var GET_PAYLOAD_LENGTH_16 = 1;
    var GET_PAYLOAD_LENGTH_64 = 2;
    var GET_MASK = 3;
    var GET_DATA = 4;
    var INFLATING = 5;
    var DEFER_EVENT = 6;
    var Receiver2 = class extends Writable {
      /**
       * Creates a Receiver instance.
       *
       * @param {Object} [options] Options object
       * @param {Boolean} [options.allowSynchronousEvents=true] Specifies whether
       *     any of the `'message'`, `'ping'`, and `'pong'` events can be emitted
       *     multiple times in the same tick
       * @param {String} [options.binaryType=nodebuffer] The type for binary data
       * @param {Object} [options.extensions] An object containing the negotiated
       *     extensions
       * @param {Boolean} [options.isServer=false] Specifies whether to operate in
       *     client or server mode
       * @param {Number} [options.maxBufferedChunks=0] The maximum number of
       *     buffered data chunks
       * @param {Number} [options.maxFragments=0] The maximum number of message
       *     fragments
       * @param {Number} [options.maxPayload=0] The maximum allowed message length
       * @param {Boolean} [options.skipUTF8Validation=false] Specifies whether or
       *     not to skip UTF-8 validation for text and close messages
       */
      constructor(options = {}) {
        super();
        this._allowSynchronousEvents = options.allowSynchronousEvents !== void 0 ? options.allowSynchronousEvents : true;
        this._binaryType = options.binaryType || BINARY_TYPES[0];
        this._extensions = options.extensions || {};
        this._isServer = !!options.isServer;
        this._maxBufferedChunks = options.maxBufferedChunks | 0;
        this._maxFragments = options.maxFragments | 0;
        this._maxPayload = options.maxPayload | 0;
        this._skipUTF8Validation = !!options.skipUTF8Validation;
        this[kWebSocket] = void 0;
        this._bufferedBytes = 0;
        this._buffers = [];
        this._headIndex = 0;
        this._compressed = false;
        this._payloadLength = 0;
        this._mask = void 0;
        this._fragmented = 0;
        this._masked = false;
        this._fin = false;
        this._opcode = 0;
        this._totalPayloadLength = 0;
        this._messageLength = 0;
        this._numFragments = 0;
        this._fragments = [];
        this._errored = false;
        this._loop = false;
        this._state = GET_INFO;
      }
      /**
       * Implements `Writable.prototype._write()`.
       *
       * @param {Buffer} chunk The chunk of data to write
       * @param {String} encoding The character encoding of `chunk`
       * @param {Function} cb Callback
       * @private
       */
      _write(chunk, encoding2, cb) {
        if (this._errored || this._opcode === 8 && this._state === GET_INFO) {
          cb();
          return;
        }
        if (this._maxBufferedChunks > 0 && this._buffers.length >= this._maxBufferedChunks) {
          cb(
            this.createError(
              RangeError,
              "Too many buffered chunks",
              false,
              1008,
              "WS_ERR_TOO_MANY_BUFFERED_PARTS"
            )
          );
          return;
        }
        this._bufferedBytes += chunk.length;
        this._buffers.push(chunk);
        this.startLoop(cb);
      }
      /**
       * Consumes `n` bytes from the buffered data.
       *
       * @param {Number} n The number of bytes to consume
       * @return {Buffer} The consumed bytes
       * @private
       */
      consume(n) {
        this._bufferedBytes -= n;
        const head2 = this._buffers[this._headIndex];
        if (n === head2.length) {
          this._headIndex++;
          if (!this._fin && !this._compressed && this._state === GET_DATA && head2.length !== head2.buffer.byteLength) {
            const dst2 = Buffer.allocUnsafeSlow(n);
            dst2.set(head2);
            return dst2;
          }
          return head2;
        }
        if (n < head2.length) {
          this._buffers[this._headIndex] = new FastBuffer(
            head2.buffer,
            head2.byteOffset + n,
            head2.length - n
          );
          if (!this._fin && !this._compressed && this._state === GET_DATA) {
            const dst2 = Buffer.allocUnsafeSlow(n);
            dst2.set(new Uint8Array(head2.buffer, head2.byteOffset, n));
            return dst2;
          }
          return new FastBuffer(head2.buffer, head2.byteOffset, n);
        }
        let dst;
        if (!this._fin && !this._compressed && this._state === GET_DATA) {
          dst = Buffer.allocUnsafeSlow(n);
        } else {
          dst = Buffer.allocUnsafe(n);
        }
        do {
          const buf = this._buffers[this._headIndex];
          const offset2 = dst.length - n;
          if (n >= buf.length) {
            dst.set(buf, offset2);
            this._headIndex++;
          } else {
            dst.set(new Uint8Array(buf.buffer, buf.byteOffset, n), offset2);
            this._buffers[this._headIndex] = new FastBuffer(
              buf.buffer,
              buf.byteOffset + n,
              buf.length - n
            );
          }
          n -= buf.length;
        } while (n > 0);
        return dst;
      }
      /**
       * Flushes already consumed buffers.
       *
       * @private
       */
      flushConsumedBuffers() {
        if (this._headIndex === 0) return;
        this._buffers.splice(0, this._headIndex);
        this._headIndex = 0;
      }
      /**
       * Starts the parsing loop.
       *
       * @param {Function} cb Callback
       * @private
       */
      startLoop(cb) {
        this._loop = true;
        do {
          switch (this._state) {
            case GET_INFO:
              this.getInfo(cb);
              break;
            case GET_PAYLOAD_LENGTH_16:
              this.getPayloadLength16(cb);
              break;
            case GET_PAYLOAD_LENGTH_64:
              this.getPayloadLength64(cb);
              break;
            case GET_MASK:
              this.getMask();
              break;
            case GET_DATA:
              this.getData(cb);
              break;
            case INFLATING:
            case DEFER_EVENT:
              this.flushConsumedBuffers();
              this._loop = false;
              return;
          }
        } while (this._loop);
        this.flushConsumedBuffers();
        if (!this._errored) cb();
      }
      /**
       * Reads the first two bytes of a frame.
       *
       * @param {Function} cb Callback
       * @private
       */
      getInfo(cb) {
        if (this._bufferedBytes < 2) {
          this._loop = false;
          return;
        }
        let buf = this._buffers[this._headIndex];
        if (buf.length > 2) {
          this._bufferedBytes -= 2;
          this._buffers[this._headIndex] = new FastBuffer(
            buf.buffer,
            buf.byteOffset + 2,
            buf.length - 2
          );
        } else {
          buf = this.consume(2);
        }
        if ((buf[0] & 48) !== 0) {
          const error = this.createError(
            RangeError,
            "RSV2 and RSV3 must be clear",
            true,
            1002,
            "WS_ERR_UNEXPECTED_RSV_2_3"
          );
          cb(error);
          return;
        }
        const compressed = (buf[0] & 64) === 64;
        if (compressed && !this._extensions[PerMessageDeflate2.extensionName]) {
          const error = this.createError(
            RangeError,
            "RSV1 must be clear",
            true,
            1002,
            "WS_ERR_UNEXPECTED_RSV_1"
          );
          cb(error);
          return;
        }
        this._fin = (buf[0] & 128) === 128;
        this._opcode = buf[0] & 15;
        this._payloadLength = buf[1] & 127;
        if (this._opcode === 0) {
          if (compressed) {
            const error = this.createError(
              RangeError,
              "RSV1 must be clear",
              true,
              1002,
              "WS_ERR_UNEXPECTED_RSV_1"
            );
            cb(error);
            return;
          }
          if (!this._fragmented) {
            const error = this.createError(
              RangeError,
              "invalid opcode 0",
              true,
              1002,
              "WS_ERR_INVALID_OPCODE"
            );
            cb(error);
            return;
          }
          this._opcode = this._fragmented;
        } else if (this._opcode === 1 || this._opcode === 2) {
          if (this._fragmented) {
            const error = this.createError(
              RangeError,
              `invalid opcode ${this._opcode}`,
              true,
              1002,
              "WS_ERR_INVALID_OPCODE"
            );
            cb(error);
            return;
          }
          this._compressed = compressed;
        } else if (this._opcode > 7 && this._opcode < 11) {
          if (!this._fin) {
            const error = this.createError(
              RangeError,
              "FIN must be set",
              true,
              1002,
              "WS_ERR_EXPECTED_FIN"
            );
            cb(error);
            return;
          }
          if (compressed) {
            const error = this.createError(
              RangeError,
              "RSV1 must be clear",
              true,
              1002,
              "WS_ERR_UNEXPECTED_RSV_1"
            );
            cb(error);
            return;
          }
          if (this._payloadLength > 125 || this._opcode === 8 && this._payloadLength === 1) {
            const error = this.createError(
              RangeError,
              `invalid payload length ${this._payloadLength}`,
              true,
              1002,
              "WS_ERR_INVALID_CONTROL_PAYLOAD_LENGTH"
            );
            cb(error);
            return;
          }
        } else {
          const error = this.createError(
            RangeError,
            `invalid opcode ${this._opcode}`,
            true,
            1002,
            "WS_ERR_INVALID_OPCODE"
          );
          cb(error);
          return;
        }
        if (!this._fin && !this._fragmented) this._fragmented = this._opcode;
        this._masked = (buf[1] & 128) === 128;
        if (this._isServer) {
          if (!this._masked) {
            const error = this.createError(
              RangeError,
              "MASK must be set",
              true,
              1002,
              "WS_ERR_EXPECTED_MASK"
            );
            cb(error);
            return;
          }
        } else if (this._masked) {
          const error = this.createError(
            RangeError,
            "MASK must be clear",
            true,
            1002,
            "WS_ERR_UNEXPECTED_MASK"
          );
          cb(error);
          return;
        }
        if (this._payloadLength === 126) this._state = GET_PAYLOAD_LENGTH_16;
        else if (this._payloadLength === 127) this._state = GET_PAYLOAD_LENGTH_64;
        else this.haveLength(cb);
      }
      /**
       * Gets extended payload length (7+16).
       *
       * @param {Function} cb Callback
       * @private
       */
      getPayloadLength16(cb) {
        if (this._bufferedBytes < 2) {
          this._loop = false;
          return;
        }
        this._payloadLength = this.consume(2).readUInt16BE(0);
        this.haveLength(cb);
      }
      /**
       * Gets extended payload length (7+64).
       *
       * @param {Function} cb Callback
       * @private
       */
      getPayloadLength64(cb) {
        if (this._bufferedBytes < 8) {
          this._loop = false;
          return;
        }
        const buf = this.consume(8);
        const num3 = buf.readUInt32BE(0);
        if (num3 > Math.pow(2, 53 - 32) - 1) {
          const error = this.createError(
            RangeError,
            "Unsupported WebSocket frame: payload length > 2^53 - 1",
            false,
            1009,
            "WS_ERR_UNSUPPORTED_DATA_PAYLOAD_LENGTH"
          );
          cb(error);
          return;
        }
        this._payloadLength = num3 * Math.pow(2, 32) + buf.readUInt32BE(4);
        this.haveLength(cb);
      }
      /**
       * Payload length has been read.
       *
       * @param {Function} cb Callback
       * @private
       */
      haveLength(cb) {
        if (this._payloadLength && this._opcode < 8) {
          this._totalPayloadLength += this._payloadLength;
          if (this._totalPayloadLength > this._maxPayload && this._maxPayload > 0) {
            const error = this.createError(
              RangeError,
              "Max payload size exceeded",
              false,
              1009,
              "WS_ERR_UNSUPPORTED_MESSAGE_LENGTH"
            );
            cb(error);
            return;
          }
        }
        if (this._masked) this._state = GET_MASK;
        else this._state = GET_DATA;
      }
      /**
       * Reads mask bytes.
       *
       * @private
       */
      getMask() {
        if (this._bufferedBytes < 4) {
          this._loop = false;
          return;
        }
        this._mask = this.consume(4);
        this._state = GET_DATA;
      }
      /**
       * Reads data bytes.
       *
       * @param {Function} cb Callback
       * @private
       */
      getData(cb) {
        let data = EMPTY_BUFFER;
        if (this._payloadLength) {
          if (this._bufferedBytes < this._payloadLength) {
            this._loop = false;
            return;
          }
          data = this.consume(this._payloadLength);
          if (this._masked && (this._mask[0] | this._mask[1] | this._mask[2] | this._mask[3]) !== 0) {
            unmask(data, this._mask);
          }
        }
        this._mask = void 0;
        if (this._opcode > 7) {
          this.controlMessage(data, cb);
          return;
        }
        if (this._maxFragments > 0 && ++this._numFragments > this._maxFragments) {
          const error = this.createError(
            RangeError,
            "Too many message fragments",
            false,
            1008,
            "WS_ERR_TOO_MANY_BUFFERED_PARTS"
          );
          cb(error);
          return;
        }
        if (this._compressed) {
          this._state = INFLATING;
          this.decompress(data, cb);
          return;
        }
        if (data.length) {
          this._messageLength = this._totalPayloadLength;
          this._fragments.push(data);
        }
        this.dataMessage(cb);
      }
      /**
       * Decompresses data.
       *
       * @param {Buffer} data Compressed data
       * @param {Function} cb Callback
       * @private
       */
      decompress(data, cb) {
        const perMessageDeflate = this._extensions[PerMessageDeflate2.extensionName];
        perMessageDeflate.decompress(data, this._fin, (err, buf) => {
          if (err) return cb(err);
          if (buf.length) {
            this._messageLength += buf.length;
            if (this._messageLength > this._maxPayload && this._maxPayload > 0) {
              const error = this.createError(
                RangeError,
                "Max payload size exceeded",
                false,
                1009,
                "WS_ERR_UNSUPPORTED_MESSAGE_LENGTH"
              );
              cb(error);
              return;
            }
            this._fragments.push(buf);
          }
          this.dataMessage(cb);
          if (this._state === GET_INFO) this.startLoop(cb);
        });
      }
      /**
       * Handles a data message.
       *
       * @param {Function} cb Callback
       * @private
       */
      dataMessage(cb) {
        if (!this._fin) {
          this._state = GET_INFO;
          return;
        }
        const messageLength = this._messageLength;
        const fragments = this._fragments;
        this._totalPayloadLength = 0;
        this._messageLength = 0;
        this._fragmented = 0;
        this._numFragments = 0;
        this._fragments = [];
        if (this._opcode === 2) {
          let data;
          if (this._binaryType === "nodebuffer") {
            data = concat(fragments, messageLength);
          } else if (this._binaryType === "arraybuffer") {
            data = toArrayBuffer(concat(fragments, messageLength));
          } else if (this._binaryType === "blob") {
            data = new Blob(fragments);
          } else {
            data = fragments;
          }
          if (this._allowSynchronousEvents) {
            this.emit("message", data, true);
            this._state = GET_INFO;
          } else {
            this._state = DEFER_EVENT;
            setImmediate(() => {
              this.emit("message", data, true);
              this._state = GET_INFO;
              this.startLoop(cb);
            });
          }
        } else {
          const buf = concat(fragments, messageLength);
          if (!this._skipUTF8Validation && !isValidUTF8(buf)) {
            const error = this.createError(
              Error,
              "invalid UTF-8 sequence",
              true,
              1007,
              "WS_ERR_INVALID_UTF8"
            );
            cb(error);
            return;
          }
          if (this._state === INFLATING || this._allowSynchronousEvents) {
            this.emit("message", buf, false);
            this._state = GET_INFO;
          } else {
            this._state = DEFER_EVENT;
            setImmediate(() => {
              this.emit("message", buf, false);
              this._state = GET_INFO;
              this.startLoop(cb);
            });
          }
        }
      }
      /**
       * Handles a control message.
       *
       * @param {Buffer} data Data to handle
       * @return {(Error|RangeError|undefined)} A possible error
       * @private
       */
      controlMessage(data, cb) {
        if (this._opcode === 8) {
          if (data.length === 0) {
            this._loop = false;
            this.emit("conclude", 1005, EMPTY_BUFFER);
            this.end();
          } else {
            const code = data.readUInt16BE(0);
            if (!isValidStatusCode(code)) {
              const error = this.createError(
                RangeError,
                `invalid status code ${code}`,
                true,
                1002,
                "WS_ERR_INVALID_CLOSE_CODE"
              );
              cb(error);
              return;
            }
            const buf = new FastBuffer(
              data.buffer,
              data.byteOffset + 2,
              data.length - 2
            );
            if (!this._skipUTF8Validation && !isValidUTF8(buf)) {
              const error = this.createError(
                Error,
                "invalid UTF-8 sequence",
                true,
                1007,
                "WS_ERR_INVALID_UTF8"
              );
              cb(error);
              return;
            }
            this._loop = false;
            this.emit("conclude", code, buf);
            this.end();
          }
          this._state = GET_INFO;
          return;
        }
        if (this._allowSynchronousEvents) {
          this.emit(this._opcode === 9 ? "ping" : "pong", data);
          this._state = GET_INFO;
        } else {
          this._state = DEFER_EVENT;
          setImmediate(() => {
            this.emit(this._opcode === 9 ? "ping" : "pong", data);
            this._state = GET_INFO;
            this.startLoop(cb);
          });
        }
      }
      /**
       * Builds an error object.
       *
       * @param {function(new:Error|RangeError)} ErrorCtor The error constructor
       * @param {String} message The error message
       * @param {Boolean} prefix Specifies whether or not to add a default prefix to
       *     `message`
       * @param {Number} statusCode The status code
       * @param {String} errorCode The exposed error code
       * @return {(Error|RangeError)} The error
       * @private
       */
      createError(ErrorCtor, message, prefix, statusCode, errorCode) {
        this._loop = false;
        this._errored = true;
        const err = new ErrorCtor(
          prefix ? `Invalid WebSocket frame: ${message}` : message
        );
        Error.captureStackTrace(err, this.createError);
        err.code = errorCode;
        err[kStatusCode] = statusCode;
        return err;
      }
    };
    module.exports = Receiver2;
  }
});

// node_modules/ws/lib/sender.js
var require_sender = __commonJS({
  "node_modules/ws/lib/sender.js"(exports, module) {
    "use strict";
    var { Duplex } = __require("stream");
    var { randomFillSync } = __require("crypto");
    var {
      types: { isUint8Array }
    } = __require("util");
    var PerMessageDeflate2 = require_permessage_deflate();
    var { EMPTY_BUFFER, kWebSocket, NOOP } = require_constants();
    var { isBlob, isValidStatusCode } = require_validation();
    var { mask: applyMask, toBuffer } = require_buffer_util();
    var kByteLength = /* @__PURE__ */ Symbol("kByteLength");
    var maskBuffer = Buffer.alloc(4);
    var RANDOM_POOL_SIZE = 8 * 1024;
    var randomPool;
    var randomPoolPointer = RANDOM_POOL_SIZE;
    var DEFAULT = 0;
    var DEFLATING = 1;
    var GET_BLOB_DATA = 2;
    var Sender2 = class _Sender {
      /**
       * Creates a Sender instance.
       *
       * @param {Duplex} socket The connection socket
       * @param {Object} [extensions] An object containing the negotiated extensions
       * @param {Function} [generateMask] The function used to generate the masking
       *     key
       */
      constructor(socket, extensions, generateMask) {
        this._extensions = extensions || {};
        if (generateMask) {
          this._generateMask = generateMask;
          this._maskBuffer = Buffer.alloc(4);
        }
        this._socket = socket;
        this._firstFragment = true;
        this._compress = false;
        this._bufferedBytes = 0;
        this._queue = [];
        this._state = DEFAULT;
        this.onerror = NOOP;
        this[kWebSocket] = void 0;
      }
      /**
       * Frames a piece of data according to the HyBi WebSocket protocol.
       *
       * @param {(Buffer|String)} data The data to frame
       * @param {Object} options Options object
       * @param {Boolean} [options.fin=false] Specifies whether or not to set the
       *     FIN bit
       * @param {Function} [options.generateMask] The function used to generate the
       *     masking key
       * @param {Boolean} [options.mask=false] Specifies whether or not to mask
       *     `data`
       * @param {Buffer} [options.maskBuffer] The buffer used to store the masking
       *     key
       * @param {Number} options.opcode The opcode
       * @param {Boolean} [options.readOnly=false] Specifies whether `data` can be
       *     modified
       * @param {Boolean} [options.rsv1=false] Specifies whether or not to set the
       *     RSV1 bit
       * @return {(Buffer|String)[]} The framed data
       * @public
       */
      static frame(data, options) {
        let mask;
        let merge = false;
        let offset2 = 2;
        let skipMasking = false;
        if (options.mask) {
          mask = options.maskBuffer || maskBuffer;
          if (options.generateMask) {
            options.generateMask(mask);
          } else {
            if (randomPoolPointer === RANDOM_POOL_SIZE) {
              if (randomPool === void 0) {
                randomPool = Buffer.alloc(RANDOM_POOL_SIZE);
              }
              randomFillSync(randomPool, 0, RANDOM_POOL_SIZE);
              randomPoolPointer = 0;
            }
            mask[0] = randomPool[randomPoolPointer++];
            mask[1] = randomPool[randomPoolPointer++];
            mask[2] = randomPool[randomPoolPointer++];
            mask[3] = randomPool[randomPoolPointer++];
          }
          skipMasking = (mask[0] | mask[1] | mask[2] | mask[3]) === 0;
          offset2 = 6;
        }
        let dataLength;
        if (typeof data === "string") {
          if ((!options.mask || skipMasking) && options[kByteLength] !== void 0) {
            dataLength = options[kByteLength];
          } else {
            data = Buffer.from(data);
            dataLength = data.length;
          }
        } else {
          dataLength = data.length;
          merge = options.mask && options.readOnly && !skipMasking;
        }
        let payloadLength = dataLength;
        if (dataLength >= 65536) {
          offset2 += 8;
          payloadLength = 127;
        } else if (dataLength > 125) {
          offset2 += 2;
          payloadLength = 126;
        }
        const target = Buffer.allocUnsafe(merge ? dataLength + offset2 : offset2);
        target[0] = options.fin ? options.opcode | 128 : options.opcode;
        if (options.rsv1) target[0] |= 64;
        target[1] = payloadLength;
        if (payloadLength === 126) {
          target.writeUInt16BE(dataLength, 2);
        } else if (payloadLength === 127) {
          target[2] = target[3] = 0;
          target.writeUIntBE(dataLength, 4, 6);
        }
        if (!options.mask) {
          return dataLength ? [target, data] : [target];
        }
        target[1] |= 128;
        target[offset2 - 4] = mask[0];
        target[offset2 - 3] = mask[1];
        target[offset2 - 2] = mask[2];
        target[offset2 - 1] = mask[3];
        if (!dataLength) return [target];
        if (skipMasking) return [target, data];
        if (merge) {
          applyMask(data, mask, target, offset2, dataLength);
          return [target];
        }
        applyMask(data, mask, data, 0, dataLength);
        return [target, data];
      }
      /**
       * Sends a close message to the other peer.
       *
       * @param {Number} [code] The status code component of the body
       * @param {(String|Buffer)} [data] The message component of the body
       * @param {Boolean} [mask=false] Specifies whether or not to mask the message
       * @param {Function} [cb] Callback
       * @public
       */
      close(code, data, mask, cb) {
        let buf;
        if (code === void 0) {
          buf = EMPTY_BUFFER;
        } else if (typeof code !== "number" || !isValidStatusCode(code)) {
          throw new TypeError("First argument must be a valid error code number");
        } else if (data === void 0 || !data.length) {
          buf = Buffer.allocUnsafe(2);
          buf.writeUInt16BE(code, 0);
        } else {
          const length = Buffer.byteLength(data);
          if (length > 123) {
            throw new RangeError("The message must not be greater than 123 bytes");
          }
          buf = Buffer.allocUnsafe(2 + length);
          buf.writeUInt16BE(code, 0);
          if (typeof data === "string") {
            buf.write(data, 2);
          } else if (isUint8Array(data)) {
            buf.set(data, 2);
          } else {
            throw new TypeError("Second argument must be a string or a Uint8Array");
          }
        }
        const options = {
          [kByteLength]: buf.length,
          fin: true,
          generateMask: this._generateMask,
          mask,
          maskBuffer: this._maskBuffer,
          opcode: 8,
          readOnly: false,
          rsv1: false
        };
        if (this._state !== DEFAULT) {
          this.enqueue([this.dispatch, buf, false, options, cb]);
        } else {
          this.sendFrame(_Sender.frame(buf, options), cb);
        }
      }
      /**
       * Sends a ping message to the other peer.
       *
       * @param {*} data The message to send
       * @param {Boolean} [mask=false] Specifies whether or not to mask `data`
       * @param {Function} [cb] Callback
       * @public
       */
      ping(data, mask, cb) {
        let byteLength;
        let readOnly;
        if (typeof data === "string") {
          byteLength = Buffer.byteLength(data);
          readOnly = false;
        } else if (isBlob(data)) {
          byteLength = data.size;
          readOnly = false;
        } else {
          data = toBuffer(data);
          byteLength = data.length;
          readOnly = toBuffer.readOnly;
        }
        if (byteLength > 125) {
          throw new RangeError("The data size must not be greater than 125 bytes");
        }
        const options = {
          [kByteLength]: byteLength,
          fin: true,
          generateMask: this._generateMask,
          mask,
          maskBuffer: this._maskBuffer,
          opcode: 9,
          readOnly,
          rsv1: false
        };
        if (isBlob(data)) {
          if (this._state !== DEFAULT) {
            this.enqueue([this.getBlobData, data, false, options, cb]);
          } else {
            this.getBlobData(data, false, options, cb);
          }
        } else if (this._state !== DEFAULT) {
          this.enqueue([this.dispatch, data, false, options, cb]);
        } else {
          this.sendFrame(_Sender.frame(data, options), cb);
        }
      }
      /**
       * Sends a pong message to the other peer.
       *
       * @param {*} data The message to send
       * @param {Boolean} [mask=false] Specifies whether or not to mask `data`
       * @param {Function} [cb] Callback
       * @public
       */
      pong(data, mask, cb) {
        let byteLength;
        let readOnly;
        if (typeof data === "string") {
          byteLength = Buffer.byteLength(data);
          readOnly = false;
        } else if (isBlob(data)) {
          byteLength = data.size;
          readOnly = false;
        } else {
          data = toBuffer(data);
          byteLength = data.length;
          readOnly = toBuffer.readOnly;
        }
        if (byteLength > 125) {
          throw new RangeError("The data size must not be greater than 125 bytes");
        }
        const options = {
          [kByteLength]: byteLength,
          fin: true,
          generateMask: this._generateMask,
          mask,
          maskBuffer: this._maskBuffer,
          opcode: 10,
          readOnly,
          rsv1: false
        };
        if (isBlob(data)) {
          if (this._state !== DEFAULT) {
            this.enqueue([this.getBlobData, data, false, options, cb]);
          } else {
            this.getBlobData(data, false, options, cb);
          }
        } else if (this._state !== DEFAULT) {
          this.enqueue([this.dispatch, data, false, options, cb]);
        } else {
          this.sendFrame(_Sender.frame(data, options), cb);
        }
      }
      /**
       * Sends a data message to the other peer.
       *
       * @param {*} data The message to send
       * @param {Object} options Options object
       * @param {Boolean} [options.binary=false] Specifies whether `data` is binary
       *     or text
       * @param {Boolean} [options.compress=false] Specifies whether or not to
       *     compress `data`
       * @param {Boolean} [options.fin=false] Specifies whether the fragment is the
       *     last one
       * @param {Boolean} [options.mask=false] Specifies whether or not to mask
       *     `data`
       * @param {Function} [cb] Callback
       * @public
       */
      send(data, options, cb) {
        const perMessageDeflate = this._extensions[PerMessageDeflate2.extensionName];
        let opcode = options.binary ? 2 : 1;
        let rsv1 = options.compress;
        let byteLength;
        let readOnly;
        if (typeof data === "string") {
          byteLength = Buffer.byteLength(data);
          readOnly = false;
        } else if (isBlob(data)) {
          byteLength = data.size;
          readOnly = false;
        } else {
          data = toBuffer(data);
          byteLength = data.length;
          readOnly = toBuffer.readOnly;
        }
        if (this._firstFragment) {
          this._firstFragment = false;
          if (rsv1 && perMessageDeflate && perMessageDeflate.params[perMessageDeflate._isServer ? "server_no_context_takeover" : "client_no_context_takeover"]) {
            rsv1 = byteLength >= perMessageDeflate._threshold;
          }
          this._compress = rsv1;
        } else {
          rsv1 = false;
          opcode = 0;
        }
        if (options.fin) this._firstFragment = true;
        const opts = {
          [kByteLength]: byteLength,
          fin: options.fin,
          generateMask: this._generateMask,
          mask: options.mask,
          maskBuffer: this._maskBuffer,
          opcode,
          readOnly,
          rsv1
        };
        if (isBlob(data)) {
          if (this._state !== DEFAULT) {
            this.enqueue([this.getBlobData, data, this._compress, opts, cb]);
          } else {
            this.getBlobData(data, this._compress, opts, cb);
          }
        } else if (this._state !== DEFAULT) {
          this.enqueue([this.dispatch, data, this._compress, opts, cb]);
        } else {
          this.dispatch(data, this._compress, opts, cb);
        }
      }
      /**
       * Gets the contents of a blob as binary data.
       *
       * @param {Blob} blob The blob
       * @param {Boolean} [compress=false] Specifies whether or not to compress
       *     the data
       * @param {Object} options Options object
       * @param {Boolean} [options.fin=false] Specifies whether or not to set the
       *     FIN bit
       * @param {Function} [options.generateMask] The function used to generate the
       *     masking key
       * @param {Boolean} [options.mask=false] Specifies whether or not to mask
       *     `data`
       * @param {Buffer} [options.maskBuffer] The buffer used to store the masking
       *     key
       * @param {Number} options.opcode The opcode
       * @param {Boolean} [options.readOnly=false] Specifies whether `data` can be
       *     modified
       * @param {Boolean} [options.rsv1=false] Specifies whether or not to set the
       *     RSV1 bit
       * @param {Function} [cb] Callback
       * @private
       */
      getBlobData(blob, compress, options, cb) {
        this._bufferedBytes += options[kByteLength];
        this._state = GET_BLOB_DATA;
        blob.arrayBuffer().then((arrayBuffer) => {
          if (this._socket.destroyed) {
            const err = new Error(
              "The socket was closed while the blob was being read"
            );
            process.nextTick(callCallbacks, this, err, cb);
            return;
          }
          this._bufferedBytes -= options[kByteLength];
          const data = toBuffer(arrayBuffer);
          if (!compress) {
            this._state = DEFAULT;
            this.sendFrame(_Sender.frame(data, options), cb);
            this.dequeue();
          } else {
            this.dispatch(data, compress, options, cb);
          }
        }).catch((err) => {
          process.nextTick(onError, this, err, cb);
        });
      }
      /**
       * Dispatches a message.
       *
       * @param {(Buffer|String)} data The message to send
       * @param {Boolean} [compress=false] Specifies whether or not to compress
       *     `data`
       * @param {Object} options Options object
       * @param {Boolean} [options.fin=false] Specifies whether or not to set the
       *     FIN bit
       * @param {Function} [options.generateMask] The function used to generate the
       *     masking key
       * @param {Boolean} [options.mask=false] Specifies whether or not to mask
       *     `data`
       * @param {Buffer} [options.maskBuffer] The buffer used to store the masking
       *     key
       * @param {Number} options.opcode The opcode
       * @param {Boolean} [options.readOnly=false] Specifies whether `data` can be
       *     modified
       * @param {Boolean} [options.rsv1=false] Specifies whether or not to set the
       *     RSV1 bit
       * @param {Function} [cb] Callback
       * @private
       */
      dispatch(data, compress, options, cb) {
        if (!compress) {
          this.sendFrame(_Sender.frame(data, options), cb);
          return;
        }
        const perMessageDeflate = this._extensions[PerMessageDeflate2.extensionName];
        this._bufferedBytes += options[kByteLength];
        this._state = DEFLATING;
        perMessageDeflate.compress(data, options.fin, (_, buf) => {
          if (this._socket.destroyed) {
            const err = new Error(
              "The socket was closed while data was being compressed"
            );
            callCallbacks(this, err, cb);
            return;
          }
          this._bufferedBytes -= options[kByteLength];
          this._state = DEFAULT;
          options.readOnly = false;
          this.sendFrame(_Sender.frame(buf, options), cb);
          this.dequeue();
        });
      }
      /**
       * Executes queued send operations.
       *
       * @private
       */
      dequeue() {
        while (this._state === DEFAULT && this._queue.length) {
          const params = this._queue.shift();
          this._bufferedBytes -= params[3][kByteLength];
          Reflect.apply(params[0], this, params.slice(1));
        }
      }
      /**
       * Enqueues a send operation.
       *
       * @param {Array} params Send operation parameters.
       * @private
       */
      enqueue(params) {
        this._bufferedBytes += params[3][kByteLength];
        this._queue.push(params);
      }
      /**
       * Sends a frame.
       *
       * @param {(Buffer | String)[]} list The frame to send
       * @param {Function} [cb] Callback
       * @private
       */
      sendFrame(list2, cb) {
        if (list2.length === 2) {
          this._socket.cork();
          this._socket.write(list2[0]);
          this._socket.write(list2[1], cb);
          this._socket.uncork();
        } else {
          this._socket.write(list2[0], cb);
        }
      }
    };
    module.exports = Sender2;
    function callCallbacks(sender, err, cb) {
      if (typeof cb === "function") cb(err);
      for (let i = 0; i < sender._queue.length; i++) {
        const params = sender._queue[i];
        const callback = params[params.length - 1];
        if (typeof callback === "function") callback(err);
      }
    }
    function onError(sender, err, cb) {
      callCallbacks(sender, err, cb);
      sender.onerror(err);
    }
  }
});

// node_modules/ws/lib/event-target.js
var require_event_target = __commonJS({
  "node_modules/ws/lib/event-target.js"(exports, module) {
    "use strict";
    var { kForOnEventAttribute, kListener } = require_constants();
    var kCode = /* @__PURE__ */ Symbol("kCode");
    var kData = /* @__PURE__ */ Symbol("kData");
    var kError = /* @__PURE__ */ Symbol("kError");
    var kMessage = /* @__PURE__ */ Symbol("kMessage");
    var kReason = /* @__PURE__ */ Symbol("kReason");
    var kTarget = /* @__PURE__ */ Symbol("kTarget");
    var kType = /* @__PURE__ */ Symbol("kType");
    var kWasClean = /* @__PURE__ */ Symbol("kWasClean");
    var Event = class {
      /**
       * Create a new `Event`.
       *
       * @param {String} type The name of the event
       * @throws {TypeError} If the `type` argument is not specified
       */
      constructor(type) {
        this[kTarget] = null;
        this[kType] = type;
      }
      /**
       * @type {*}
       */
      get target() {
        return this[kTarget];
      }
      /**
       * @type {String}
       */
      get type() {
        return this[kType];
      }
    };
    Object.defineProperty(Event.prototype, "target", { enumerable: true });
    Object.defineProperty(Event.prototype, "type", { enumerable: true });
    var CloseEvent = class extends Event {
      /**
       * Create a new `CloseEvent`.
       *
       * @param {String} type The name of the event
       * @param {Object} [options] A dictionary object that allows for setting
       *     attributes via object members of the same name
       * @param {Number} [options.code=0] The status code explaining why the
       *     connection was closed
       * @param {String} [options.reason=''] A human-readable string explaining why
       *     the connection was closed
       * @param {Boolean} [options.wasClean=false] Indicates whether or not the
       *     connection was cleanly closed
       */
      constructor(type, options = {}) {
        super(type);
        this[kCode] = options.code === void 0 ? 0 : options.code;
        this[kReason] = options.reason === void 0 ? "" : options.reason;
        this[kWasClean] = options.wasClean === void 0 ? false : options.wasClean;
      }
      /**
       * @type {Number}
       */
      get code() {
        return this[kCode];
      }
      /**
       * @type {String}
       */
      get reason() {
        return this[kReason];
      }
      /**
       * @type {Boolean}
       */
      get wasClean() {
        return this[kWasClean];
      }
    };
    Object.defineProperty(CloseEvent.prototype, "code", { enumerable: true });
    Object.defineProperty(CloseEvent.prototype, "reason", { enumerable: true });
    Object.defineProperty(CloseEvent.prototype, "wasClean", { enumerable: true });
    var ErrorEvent = class extends Event {
      /**
       * Create a new `ErrorEvent`.
       *
       * @param {String} type The name of the event
       * @param {Object} [options] A dictionary object that allows for setting
       *     attributes via object members of the same name
       * @param {*} [options.error=null] The error that generated this event
       * @param {String} [options.message=''] The error message
       */
      constructor(type, options = {}) {
        super(type);
        this[kError] = options.error === void 0 ? null : options.error;
        this[kMessage] = options.message === void 0 ? "" : options.message;
      }
      /**
       * @type {*}
       */
      get error() {
        return this[kError];
      }
      /**
       * @type {String}
       */
      get message() {
        return this[kMessage];
      }
    };
    Object.defineProperty(ErrorEvent.prototype, "error", { enumerable: true });
    Object.defineProperty(ErrorEvent.prototype, "message", { enumerable: true });
    var MessageEvent = class extends Event {
      /**
       * Create a new `MessageEvent`.
       *
       * @param {String} type The name of the event
       * @param {Object} [options] A dictionary object that allows for setting
       *     attributes via object members of the same name
       * @param {*} [options.data=null] The message content
       */
      constructor(type, options = {}) {
        super(type);
        this[kData] = options.data === void 0 ? null : options.data;
      }
      /**
       * @type {*}
       */
      get data() {
        return this[kData];
      }
    };
    Object.defineProperty(MessageEvent.prototype, "data", { enumerable: true });
    var EventTarget = {
      /**
       * Register an event listener.
       *
       * @param {String} type A string representing the event type to listen for
       * @param {(Function|Object)} handler The listener to add
       * @param {Object} [options] An options object specifies characteristics about
       *     the event listener
       * @param {Boolean} [options.once=false] A `Boolean` indicating that the
       *     listener should be invoked at most once after being added. If `true`,
       *     the listener would be automatically removed when invoked.
       * @public
       */
      addEventListener(type, handler, options = {}) {
        for (const listener of this.listeners(type)) {
          if (!options[kForOnEventAttribute] && listener[kListener] === handler && !listener[kForOnEventAttribute]) {
            return;
          }
        }
        let wrapper;
        if (type === "message") {
          wrapper = function onMessage(data, isBinary) {
            const event = new MessageEvent("message", {
              data: isBinary ? data : data.toString()
            });
            event[kTarget] = this;
            callListener(handler, this, event);
          };
        } else if (type === "close") {
          wrapper = function onClose(code, message) {
            const event = new CloseEvent("close", {
              code,
              reason: message.toString(),
              wasClean: this._closeFrameReceived && this._closeFrameSent
            });
            event[kTarget] = this;
            callListener(handler, this, event);
          };
        } else if (type === "error") {
          wrapper = function onError(error) {
            const event = new ErrorEvent("error", {
              error,
              message: error.message
            });
            event[kTarget] = this;
            callListener(handler, this, event);
          };
        } else if (type === "open") {
          wrapper = function onOpen() {
            const event = new Event("open");
            event[kTarget] = this;
            callListener(handler, this, event);
          };
        } else {
          return;
        }
        wrapper[kForOnEventAttribute] = !!options[kForOnEventAttribute];
        wrapper[kListener] = handler;
        if (options.once) {
          this.once(type, wrapper);
        } else {
          this.on(type, wrapper);
        }
      },
      /**
       * Remove an event listener.
       *
       * @param {String} type A string representing the event type to remove
       * @param {(Function|Object)} handler The listener to remove
       * @public
       */
      removeEventListener(type, handler) {
        for (const listener of this.listeners(type)) {
          if (listener[kListener] === handler && !listener[kForOnEventAttribute]) {
            this.removeListener(type, listener);
            break;
          }
        }
      }
    };
    module.exports = {
      CloseEvent,
      ErrorEvent,
      Event,
      EventTarget,
      MessageEvent
    };
    function callListener(listener, thisArg, event) {
      if (typeof listener === "object" && listener.handleEvent) {
        listener.handleEvent.call(listener, event);
      } else {
        listener.call(thisArg, event);
      }
    }
  }
});

// node_modules/ws/lib/extension.js
var require_extension = __commonJS({
  "node_modules/ws/lib/extension.js"(exports, module) {
    "use strict";
    var { tokenChars } = require_validation();
    function push(dest, name2, elem) {
      if (dest[name2] === void 0) dest[name2] = [elem];
      else dest[name2].push(elem);
    }
    function parse2(header) {
      const offers = /* @__PURE__ */ Object.create(null);
      let params = /* @__PURE__ */ Object.create(null);
      let mustUnescape = false;
      let isEscaping = false;
      let inQuotes = false;
      let extensionName;
      let paramName;
      let start = -1;
      let code = -1;
      let end = -1;
      let i = 0;
      for (; i < header.length; i++) {
        code = header.charCodeAt(i);
        if (extensionName === void 0) {
          if (end === -1 && tokenChars[code] === 1) {
            if (start === -1) start = i;
          } else if (i !== 0 && (code === 32 || code === 9)) {
            if (end === -1 && start !== -1) end = i;
          } else if (code === 59 || code === 44) {
            if (start === -1) {
              throw new SyntaxError(`Unexpected character at index ${i}`);
            }
            if (end === -1) end = i;
            const name2 = header.slice(start, end);
            if (code === 44) {
              push(offers, name2, params);
              params = /* @__PURE__ */ Object.create(null);
            } else {
              extensionName = name2;
            }
            start = end = -1;
          } else {
            throw new SyntaxError(`Unexpected character at index ${i}`);
          }
        } else if (paramName === void 0) {
          if (end === -1 && tokenChars[code] === 1) {
            if (start === -1) start = i;
          } else if (code === 32 || code === 9) {
            if (end === -1 && start !== -1) end = i;
          } else if (code === 59 || code === 44) {
            if (start === -1) {
              throw new SyntaxError(`Unexpected character at index ${i}`);
            }
            if (end === -1) end = i;
            push(params, header.slice(start, end), true);
            if (code === 44) {
              push(offers, extensionName, params);
              params = /* @__PURE__ */ Object.create(null);
              extensionName = void 0;
            }
            start = end = -1;
          } else if (code === 61 && start !== -1 && end === -1) {
            paramName = header.slice(start, i);
            start = end = -1;
          } else {
            throw new SyntaxError(`Unexpected character at index ${i}`);
          }
        } else {
          if (isEscaping) {
            if (tokenChars[code] !== 1) {
              throw new SyntaxError(`Unexpected character at index ${i}`);
            }
            if (start === -1) start = i;
            else if (!mustUnescape) mustUnescape = true;
            isEscaping = false;
          } else if (inQuotes) {
            if (tokenChars[code] === 1) {
              if (start === -1) start = i;
            } else if (code === 34 && start !== -1) {
              inQuotes = false;
              end = i;
            } else if (code === 92) {
              isEscaping = true;
            } else {
              throw new SyntaxError(`Unexpected character at index ${i}`);
            }
          } else if (code === 34 && header.charCodeAt(i - 1) === 61) {
            inQuotes = true;
          } else if (end === -1 && tokenChars[code] === 1) {
            if (start === -1) start = i;
          } else if (start !== -1 && (code === 32 || code === 9)) {
            if (end === -1) end = i;
          } else if (code === 59 || code === 44) {
            if (start === -1) {
              throw new SyntaxError(`Unexpected character at index ${i}`);
            }
            if (end === -1) end = i;
            let value2 = header.slice(start, end);
            if (mustUnescape) {
              value2 = value2.replace(/\\/g, "");
              mustUnescape = false;
            }
            push(params, paramName, value2);
            if (code === 44) {
              push(offers, extensionName, params);
              params = /* @__PURE__ */ Object.create(null);
              extensionName = void 0;
            }
            paramName = void 0;
            start = end = -1;
          } else {
            throw new SyntaxError(`Unexpected character at index ${i}`);
          }
        }
      }
      if (start === -1 || inQuotes || code === 32 || code === 9) {
        throw new SyntaxError("Unexpected end of input");
      }
      if (end === -1) end = i;
      const token = header.slice(start, end);
      if (extensionName === void 0) {
        push(offers, token, params);
      } else {
        if (paramName === void 0) {
          push(params, token, true);
        } else if (mustUnescape) {
          push(params, paramName, token.replace(/\\/g, ""));
        } else {
          push(params, paramName, token);
        }
        push(offers, extensionName, params);
      }
      return offers;
    }
    function format2(extensions) {
      return Object.keys(extensions).map((extension2) => {
        let configurations = extensions[extension2];
        if (!Array.isArray(configurations)) configurations = [configurations];
        return configurations.map((params) => {
          return [extension2].concat(
            Object.keys(params).map((k) => {
              let values = params[k];
              if (!Array.isArray(values)) values = [values];
              return values.map((v) => v === true ? k : `${k}=${v}`).join("; ");
            })
          ).join("; ");
        }).join(", ");
      }).join(", ");
    }
    module.exports = { format: format2, parse: parse2 };
  }
});

// node_modules/ws/lib/websocket.js
var require_websocket = __commonJS({
  "node_modules/ws/lib/websocket.js"(exports, module) {
    "use strict";
    var EventEmitter = __require("events");
    var https = __require("https");
    var http = __require("http");
    var net = __require("net");
    var querystring = __require("querystring");
    var tls = __require("tls");
    var { randomBytes: randomBytes2, createHash: createHash3 } = __require("crypto");
    var { Duplex, Readable } = __require("stream");
    var { URL } = __require("url");
    var PerMessageDeflate2 = require_permessage_deflate();
    var Receiver2 = require_receiver();
    var Sender2 = require_sender();
    var { isBlob } = require_validation();
    var {
      BINARY_TYPES,
      CLOSE_TIMEOUT,
      EMPTY_BUFFER,
      GUID,
      kForOnEventAttribute,
      kListener,
      kStatusCode,
      kWebSocket,
      NOOP
    } = require_constants();
    var {
      EventTarget: { addEventListener, removeEventListener }
    } = require_event_target();
    var { format: format2, parse: parse2 } = require_extension();
    var { toBuffer } = require_buffer_util();
    var kAborted = /* @__PURE__ */ Symbol("kAborted");
    var protocolVersions = [8, 13];
    var readyStates = ["CONNECTING", "OPEN", "CLOSING", "CLOSED"];
    var subprotocolRegex = /^[!#$%&'*+\-.0-9A-Z^_`|a-z~]+$/;
    var WebSocket2 = class _WebSocket extends EventEmitter {
      /**
       * Create a new `WebSocket`.
       *
       * @param {(String|URL)} address The URL to which to connect
       * @param {(String|String[])} [protocols] The subprotocols
       * @param {Object} [options] Connection options
       */
      constructor(address, protocols, options) {
        super();
        this._binaryType = BINARY_TYPES[0];
        this._closeCode = 1006;
        this._closeFrameReceived = false;
        this._closeFrameSent = false;
        this._closeMessage = EMPTY_BUFFER;
        this._closeTimer = null;
        this._errorEmitted = false;
        this._extensions = {};
        this._paused = false;
        this._protocol = "";
        this._readyState = _WebSocket.CONNECTING;
        this._receiver = null;
        this._sender = null;
        this._socket = null;
        if (address !== null) {
          this._bufferedAmount = 0;
          this._isServer = false;
          this._redirects = 0;
          if (protocols === void 0) {
            if (!options || options.protocols === void 0) {
              protocols = [];
            } else if (Array.isArray(options.protocols)) {
              protocols = options.protocols;
            } else {
              protocols = [options.protocols];
            }
          } else if (!Array.isArray(protocols)) {
            if (typeof protocols === "object" && protocols !== null) {
              options = protocols;
              if (options.protocols === void 0) {
                protocols = [];
              } else if (Array.isArray(options.protocols)) {
                protocols = options.protocols;
              } else {
                protocols = [options.protocols];
              }
            } else {
              protocols = [protocols];
            }
          }
          options = initAsClient(this, address, protocols, options);
        } else {
          this._isServer = true;
        }
        if (options.autoPong) {
          this._autoPong = true;
          this._autoPongComplete = () => autoPongComplete(this);
          this._pendingAutoPongs = 0;
          this._maxPendingAutoPongs = options.maxPendingAutoPongs | 0;
        }
        this._closeTimeout = options.closeTimeout;
      }
      /**
       * For historical reasons, the custom "nodebuffer" type is used by the default
       * instead of "blob".
       *
       * @type {String}
       */
      get binaryType() {
        return this._binaryType;
      }
      set binaryType(type) {
        if (!BINARY_TYPES.includes(type)) return;
        this._binaryType = type;
        if (this._receiver) this._receiver._binaryType = type;
      }
      /**
       * @type {Number}
       */
      get bufferedAmount() {
        if (!this._socket) return this._bufferedAmount;
        return this._socket._writableState.length + this._sender._bufferedBytes;
      }
      /**
       * @type {String}
       */
      get extensions() {
        return Object.keys(this._extensions).join();
      }
      /**
       * @type {Boolean}
       */
      get isPaused() {
        return this._paused;
      }
      /**
       * @type {Function}
       */
      /* istanbul ignore next */
      get onclose() {
        return null;
      }
      /**
       * @type {Function}
       */
      /* istanbul ignore next */
      get onerror() {
        return null;
      }
      /**
       * @type {Function}
       */
      /* istanbul ignore next */
      get onopen() {
        return null;
      }
      /**
       * @type {Function}
       */
      /* istanbul ignore next */
      get onmessage() {
        return null;
      }
      /**
       * @type {String}
       */
      get protocol() {
        return this._protocol;
      }
      /**
       * @type {Number}
       */
      get readyState() {
        return this._readyState;
      }
      /**
       * @type {String}
       */
      get url() {
        return this._url;
      }
      /**
       * Set up the socket and the internal resources.
       *
       * @param {Duplex} socket The network socket between the server and client
       * @param {Buffer} head The first packet of the upgraded stream
       * @param {Object} options Options object
       * @param {Boolean} [options.allowSynchronousEvents=false] Specifies whether
       *     any of the `'message'`, `'ping'`, and `'pong'` events can be emitted
       *     multiple times in the same tick
       * @param {Function} [options.generateMask] The function used to generate the
       *     masking key
       * @param {Number} [options.maxBufferedChunks=0] The maximum number of
       *     buffered data chunks
       * @param {Number} [options.maxFragments=0] The maximum number of message
       *     fragments
       * @param {Number} [options.maxPayload=0] The maximum allowed message size
       * @param {Boolean} [options.skipUTF8Validation=false] Specifies whether or
       *     not to skip UTF-8 validation for text and close messages
       * @private
       */
      setSocket(socket, head2, options) {
        const receiver = new Receiver2({
          allowSynchronousEvents: options.allowSynchronousEvents,
          binaryType: this.binaryType,
          extensions: this._extensions,
          isServer: this._isServer,
          maxBufferedChunks: options.maxBufferedChunks,
          maxFragments: options.maxFragments,
          maxPayload: options.maxPayload,
          skipUTF8Validation: options.skipUTF8Validation
        });
        const sender = new Sender2(socket, this._extensions, options.generateMask);
        this._receiver = receiver;
        this._sender = sender;
        this._socket = socket;
        receiver[kWebSocket] = this;
        sender[kWebSocket] = this;
        socket[kWebSocket] = this;
        receiver.on("conclude", receiverOnConclude);
        receiver.on("drain", receiverOnDrain);
        receiver.on("error", receiverOnError);
        receiver.on("message", receiverOnMessage);
        receiver.on("ping", receiverOnPing);
        receiver.on("pong", receiverOnPong);
        sender.onerror = senderOnError;
        if (socket.setTimeout) socket.setTimeout(0);
        if (socket.setNoDelay) socket.setNoDelay();
        if (head2.length > 0) socket.unshift(head2);
        socket.on("close", socketOnClose);
        socket.on("data", socketOnData);
        socket.on("end", socketOnEnd);
        socket.on("error", socketOnError);
        this._readyState = _WebSocket.OPEN;
        this.emit("open");
      }
      /**
       * Emit the `'close'` event.
       *
       * @private
       */
      emitClose() {
        if (!this._socket) {
          this._readyState = _WebSocket.CLOSED;
          this.emit("close", this._closeCode, this._closeMessage);
          return;
        }
        if (this._extensions[PerMessageDeflate2.extensionName]) {
          this._extensions[PerMessageDeflate2.extensionName].cleanup();
        }
        this._receiver.removeAllListeners();
        this._readyState = _WebSocket.CLOSED;
        this.emit("close", this._closeCode, this._closeMessage);
      }
      /**
       * Start a closing handshake.
       *
       *          +----------+   +-----------+   +----------+
       *     - - -|ws.close()|-->|close frame|-->|ws.close()|- - -
       *    |     +----------+   +-----------+   +----------+     |
       *          +----------+   +-----------+         |
       * CLOSING  |ws.close()|<--|close frame|<--+-----+       CLOSING
       *          +----------+   +-----------+   |
       *    |           |                        |   +---+        |
       *                +------------------------+-->|fin| - - - -
       *    |         +---+                      |   +---+
       *     - - - - -|fin|<---------------------+
       *              +---+
       *
       * @param {Number} [code] Status code explaining why the connection is closing
       * @param {(String|Buffer)} [data] The reason why the connection is
       *     closing
       * @public
       */
      close(code, data) {
        if (this.readyState === _WebSocket.CLOSED) return;
        if (this.readyState === _WebSocket.CONNECTING) {
          const msg = "WebSocket was closed before the connection was established";
          abortHandshake(this, this._req, msg);
          return;
        }
        if (this.readyState === _WebSocket.CLOSING) {
          if (this._closeFrameSent && (this._closeFrameReceived || this._receiver._writableState.errorEmitted)) {
            this._socket.end();
          }
          return;
        }
        this._sender.close(code, data, !this._isServer, (err) => {
          if (err) return;
          this._closeFrameSent = true;
          if (this._closeFrameReceived || this._receiver._writableState.errorEmitted) {
            this._socket.end();
          }
        });
        this._readyState = _WebSocket.CLOSING;
        setCloseTimer(this);
      }
      /**
       * Pause the socket.
       *
       * @public
       */
      pause() {
        if (this.readyState === _WebSocket.CONNECTING || this.readyState === _WebSocket.CLOSED) {
          return;
        }
        this._paused = true;
        this._socket.pause();
      }
      /**
       * Send a ping.
       *
       * @param {*} [data] The data to send
       * @param {Boolean} [mask] Indicates whether or not to mask `data`
       * @param {Function} [cb] Callback which is executed when the ping is sent
       * @public
       */
      ping(data, mask, cb) {
        if (this.readyState === _WebSocket.CONNECTING) {
          throw new Error("WebSocket is not open: readyState 0 (CONNECTING)");
        }
        if (typeof data === "function") {
          cb = data;
          data = mask = void 0;
        } else if (typeof mask === "function") {
          cb = mask;
          mask = void 0;
        }
        if (typeof data === "number") data = data.toString();
        if (this.readyState !== _WebSocket.OPEN) {
          sendAfterClose(this, data, cb);
          return;
        }
        if (mask === void 0) mask = !this._isServer;
        this._sender.ping(data || EMPTY_BUFFER, mask, cb);
      }
      /**
       * Send a pong.
       *
       * @param {*} [data] The data to send
       * @param {Boolean} [mask] Indicates whether or not to mask `data`
       * @param {Function} [cb] Callback which is executed when the pong is sent
       * @public
       */
      pong(data, mask, cb) {
        if (this.readyState === _WebSocket.CONNECTING) {
          throw new Error("WebSocket is not open: readyState 0 (CONNECTING)");
        }
        if (typeof data === "function") {
          cb = data;
          data = mask = void 0;
        } else if (typeof mask === "function") {
          cb = mask;
          mask = void 0;
        }
        if (typeof data === "number") data = data.toString();
        if (this.readyState !== _WebSocket.OPEN) {
          sendAfterClose(this, data, cb);
          return;
        }
        if (mask === void 0) mask = !this._isServer;
        this._sender.pong(data || EMPTY_BUFFER, mask, cb);
      }
      /**
       * Resume the socket.
       *
       * @public
       */
      resume() {
        if (this.readyState === _WebSocket.CONNECTING || this.readyState === _WebSocket.CLOSED) {
          return;
        }
        this._paused = false;
        if (!this._receiver._writableState.needDrain) this._socket.resume();
      }
      /**
       * Send a data message.
       *
       * @param {*} data The message to send
       * @param {Object} [options] Options object
       * @param {Boolean} [options.binary] Specifies whether `data` is binary or
       *     text
       * @param {Boolean} [options.compress] Specifies whether or not to compress
       *     `data`
       * @param {Boolean} [options.fin=true] Specifies whether the fragment is the
       *     last one
       * @param {Boolean} [options.mask] Specifies whether or not to mask `data`
       * @param {Function} [cb] Callback which is executed when data is written out
       * @public
       */
      send(data, options, cb) {
        if (this.readyState === _WebSocket.CONNECTING) {
          throw new Error("WebSocket is not open: readyState 0 (CONNECTING)");
        }
        if (typeof options === "function") {
          cb = options;
          options = {};
        }
        if (typeof data === "number") data = data.toString();
        if (this.readyState !== _WebSocket.OPEN) {
          sendAfterClose(this, data, cb);
          return;
        }
        const opts = {
          binary: typeof data !== "string",
          mask: !this._isServer,
          compress: true,
          fin: true,
          ...options
        };
        if (!this._extensions[PerMessageDeflate2.extensionName]) {
          opts.compress = false;
        }
        this._sender.send(data || EMPTY_BUFFER, opts, cb);
      }
      /**
       * Forcibly close the connection.
       *
       * @public
       */
      terminate() {
        if (this.readyState === _WebSocket.CLOSED) return;
        if (this.readyState === _WebSocket.CONNECTING) {
          const msg = "WebSocket was closed before the connection was established";
          abortHandshake(this, this._req, msg);
          return;
        }
        if (this._socket) {
          this._readyState = _WebSocket.CLOSING;
          this._socket.destroy();
        }
      }
    };
    Object.defineProperty(WebSocket2, "CONNECTING", {
      enumerable: true,
      value: readyStates.indexOf("CONNECTING")
    });
    Object.defineProperty(WebSocket2.prototype, "CONNECTING", {
      enumerable: true,
      value: readyStates.indexOf("CONNECTING")
    });
    Object.defineProperty(WebSocket2, "OPEN", {
      enumerable: true,
      value: readyStates.indexOf("OPEN")
    });
    Object.defineProperty(WebSocket2.prototype, "OPEN", {
      enumerable: true,
      value: readyStates.indexOf("OPEN")
    });
    Object.defineProperty(WebSocket2, "CLOSING", {
      enumerable: true,
      value: readyStates.indexOf("CLOSING")
    });
    Object.defineProperty(WebSocket2.prototype, "CLOSING", {
      enumerable: true,
      value: readyStates.indexOf("CLOSING")
    });
    Object.defineProperty(WebSocket2, "CLOSED", {
      enumerable: true,
      value: readyStates.indexOf("CLOSED")
    });
    Object.defineProperty(WebSocket2.prototype, "CLOSED", {
      enumerable: true,
      value: readyStates.indexOf("CLOSED")
    });
    [
      "binaryType",
      "bufferedAmount",
      "extensions",
      "isPaused",
      "protocol",
      "readyState",
      "url"
    ].forEach((property) => {
      Object.defineProperty(WebSocket2.prototype, property, { enumerable: true });
    });
    ["open", "error", "close", "message"].forEach((method) => {
      Object.defineProperty(WebSocket2.prototype, `on${method}`, {
        enumerable: true,
        get() {
          for (const listener of this.listeners(method)) {
            if (listener[kForOnEventAttribute]) return listener[kListener];
          }
          return null;
        },
        set(handler) {
          for (const listener of this.listeners(method)) {
            if (listener[kForOnEventAttribute]) {
              this.removeListener(method, listener);
              break;
            }
          }
          if (typeof handler !== "function") return;
          this.addEventListener(method, handler, {
            [kForOnEventAttribute]: true
          });
        }
      });
    });
    WebSocket2.prototype.addEventListener = addEventListener;
    WebSocket2.prototype.removeEventListener = removeEventListener;
    module.exports = WebSocket2;
    function initAsClient(websocket, address, protocols, options) {
      const opts = {
        allowSynchronousEvents: true,
        autoPong: true,
        closeTimeout: CLOSE_TIMEOUT,
        protocolVersion: protocolVersions[1],
        maxBufferedChunks: 256 * 1024,
        maxFragments: 16 * 1024,
        maxPayload: 100 * 1024 * 1024,
        maxPendingAutoPongs: 60,
        skipUTF8Validation: false,
        perMessageDeflate: true,
        followRedirects: false,
        maxRedirects: 10,
        ...options,
        socketPath: void 0,
        hostname: void 0,
        protocol: void 0,
        protocols: void 0,
        timeout: void 0,
        method: "GET",
        host: void 0,
        path: void 0,
        port: void 0
      };
      if (!protocolVersions.includes(opts.protocolVersion)) {
        throw new RangeError(
          `Unsupported protocol version: ${opts.protocolVersion} (supported versions: ${protocolVersions.join(", ")})`
        );
      }
      let parsedUrl;
      if (address instanceof URL) {
        parsedUrl = address;
      } else {
        try {
          parsedUrl = new URL(address);
        } catch {
          throw new SyntaxError(`Invalid URL: ${address}`);
        }
      }
      if (parsedUrl.protocol === "http:" || parsedUrl.protocol === "https:") {
        parsedUrl = new URL(parsedUrl);
        parsedUrl.protocol = parsedUrl.protocol === "http:" ? "ws:" : "wss:";
      }
      websocket._url = parsedUrl.href;
      const isSecure = parsedUrl.protocol === "wss:";
      const isIpcUrl = parsedUrl.protocol === "ws+unix:";
      let invalidUrlMessage;
      if (parsedUrl.protocol !== "ws:" && !isSecure && !isIpcUrl) {
        invalidUrlMessage = `The URL's protocol must be one of "ws:", "wss:", "http:", "https:", or "ws+unix:"`;
      } else if (isIpcUrl && !parsedUrl.pathname) {
        invalidUrlMessage = "The URL's pathname is empty";
      } else if (parsedUrl.hash) {
        invalidUrlMessage = "The URL contains a fragment identifier";
      }
      if (invalidUrlMessage) {
        const err = new SyntaxError(invalidUrlMessage);
        if (websocket._redirects === 0) {
          throw err;
        } else {
          emitErrorAndClose(websocket, err);
          return;
        }
      }
      const defaultPort = isSecure ? 443 : 80;
      const key = randomBytes2(16).toString("base64");
      const request = isSecure ? https.request : http.request;
      const protocolSet = /* @__PURE__ */ new Set();
      let perMessageDeflate;
      opts.createConnection = opts.createConnection || (isSecure ? tlsConnect : netConnect);
      opts.defaultPort = opts.defaultPort || defaultPort;
      opts.port = parsedUrl.port || defaultPort;
      opts.host = parsedUrl.hostname.startsWith("[") ? parsedUrl.hostname.slice(1, -1) : parsedUrl.hostname;
      opts.headers = {
        ...opts.headers,
        "Sec-WebSocket-Version": opts.protocolVersion,
        "Sec-WebSocket-Key": key,
        Connection: "Upgrade",
        Upgrade: "websocket"
      };
      opts.path = parsedUrl.pathname + parsedUrl.search;
      opts.timeout = opts.handshakeTimeout;
      if (opts.perMessageDeflate) {
        perMessageDeflate = new PerMessageDeflate2({
          ...opts.perMessageDeflate,
          isServer: false,
          maxPayload: opts.maxPayload
        });
        opts.headers["Sec-WebSocket-Extensions"] = format2({
          [PerMessageDeflate2.extensionName]: perMessageDeflate.offer()
        });
      }
      if (protocols.length) {
        for (const protocol of protocols) {
          if (typeof protocol !== "string" || !subprotocolRegex.test(protocol) || protocolSet.has(protocol)) {
            throw new SyntaxError(
              "An invalid or duplicated subprotocol was specified"
            );
          }
          protocolSet.add(protocol);
        }
        opts.headers["Sec-WebSocket-Protocol"] = protocols.join(",");
      }
      if (opts.origin) {
        if (opts.protocolVersion < 13) {
          opts.headers["Sec-WebSocket-Origin"] = opts.origin;
        } else {
          opts.headers.Origin = opts.origin;
        }
      }
      if (parsedUrl.username || parsedUrl.password) {
        const username = querystring.unescape(parsedUrl.username);
        const password = querystring.unescape(parsedUrl.password);
        opts.auth = `${username}:${password}`;
      }
      if (isIpcUrl) {
        const i = opts.path.indexOf(":");
        if (i === -1) {
          opts.socketPath = opts.path;
          opts.path = "";
        } else {
          opts.socketPath = opts.path.slice(0, i);
          opts.path = opts.path.slice(i + 1);
        }
      }
      let req;
      if (opts.followRedirects) {
        if (websocket._redirects === 0) {
          websocket._originalIpc = isIpcUrl;
          websocket._originalSecure = isSecure;
          websocket._originalHostOrSocketPath = isIpcUrl ? opts.socketPath : parsedUrl.host;
          const headers = options && options.headers;
          options = { ...options, headers: {} };
          if (headers) {
            for (const [key2, value2] of Object.entries(headers)) {
              options.headers[key2.toLowerCase()] = value2;
            }
          }
        } else if (websocket.listenerCount("redirect") === 0) {
          const isSameHost = isIpcUrl ? websocket._originalIpc ? opts.socketPath === websocket._originalHostOrSocketPath : false : websocket._originalIpc ? false : parsedUrl.host === websocket._originalHostOrSocketPath;
          if (!isSameHost || websocket._originalSecure && !isSecure) {
            delete opts.headers.authorization;
            delete opts.headers.cookie;
            if (!isSameHost) delete opts.headers.host;
            opts.auth = void 0;
          }
        }
        if (opts.auth && !options.headers.authorization) {
          options.headers.authorization = "Basic " + Buffer.from(opts.auth).toString("base64");
        }
        try {
          req = websocket._req = request(opts);
        } catch (err) {
          if (websocket._redirects === 0) throw err;
          emitErrorAndClose(websocket, err);
          return;
        }
        if (websocket._redirects) {
          websocket.emit("redirect", websocket.url, req);
        }
      } else {
        req = websocket._req = request(opts);
      }
      if (opts.timeout) {
        req.on("timeout", () => {
          abortHandshake(websocket, req, "Opening handshake has timed out");
        });
      }
      req.on("error", (err) => {
        if (req === null || req[kAborted]) return;
        req = websocket._req = null;
        emitErrorAndClose(websocket, err);
      });
      req.on("information", (info) => {
        if (req[kAborted]) return;
        abortHandshake(
          websocket,
          req,
          `Unexpected server response: ${info.statusCode}`
        );
      });
      req.on("response", (res) => {
        if (req[kAborted]) return;
        const location = res.headers.location;
        const statusCode = res.statusCode;
        if (location && opts.followRedirects && statusCode >= 300 && statusCode < 400) {
          if (++websocket._redirects > opts.maxRedirects) {
            abortHandshake(websocket, req, "Maximum redirects exceeded");
            return;
          }
          req.abort();
          let addr;
          try {
            addr = new URL(location, address);
          } catch (e) {
            const err = new SyntaxError(`Invalid URL: ${location}`);
            emitErrorAndClose(websocket, err);
            return;
          }
          initAsClient(websocket, addr, protocols, options);
        } else if (!websocket.emit("unexpected-response", req, res)) {
          abortHandshake(
            websocket,
            req,
            `Unexpected server response: ${res.statusCode}`
          );
        }
      });
      req.on("upgrade", (res, socket, head2) => {
        if (req[kAborted]) return;
        websocket.emit("upgrade", res);
        if (websocket.readyState !== WebSocket2.CONNECTING) return;
        req = websocket._req = null;
        const upgrade = res.headers.upgrade;
        if (upgrade === void 0 || upgrade.toLowerCase() !== "websocket") {
          abortHandshake(websocket, socket, "Invalid Upgrade header");
          return;
        }
        const digest = createHash3("sha1").update(key + GUID).digest("base64");
        if (res.headers["sec-websocket-accept"] !== digest) {
          abortHandshake(websocket, socket, "Invalid Sec-WebSocket-Accept header");
          return;
        }
        const serverProt = res.headers["sec-websocket-protocol"];
        let protError;
        if (serverProt !== void 0) {
          if (!protocolSet.size) {
            protError = "Server sent a subprotocol but none was requested";
          } else if (!protocolSet.has(serverProt)) {
            protError = "Server sent an invalid subprotocol";
          }
        } else if (protocolSet.size) {
          protError = "Server sent no subprotocol";
        }
        if (protError) {
          abortHandshake(websocket, socket, protError);
          return;
        }
        if (serverProt) websocket._protocol = serverProt;
        const secWebSocketExtensions = res.headers["sec-websocket-extensions"];
        if (secWebSocketExtensions !== void 0) {
          if (!perMessageDeflate) {
            const message = "Server sent a Sec-WebSocket-Extensions header but no extension was requested";
            abortHandshake(websocket, socket, message);
            return;
          }
          let extensions;
          try {
            extensions = parse2(secWebSocketExtensions);
          } catch (err) {
            const message = "Invalid Sec-WebSocket-Extensions header";
            abortHandshake(websocket, socket, message);
            return;
          }
          const extensionNames = Object.keys(extensions);
          if (extensionNames.length !== 1 || extensionNames[0] !== PerMessageDeflate2.extensionName) {
            const message = "Server indicated an extension that was not requested";
            abortHandshake(websocket, socket, message);
            return;
          }
          try {
            perMessageDeflate.accept(extensions[PerMessageDeflate2.extensionName]);
          } catch (err) {
            const message = "Invalid Sec-WebSocket-Extensions header";
            abortHandshake(websocket, socket, message);
            return;
          }
          websocket._extensions[PerMessageDeflate2.extensionName] = perMessageDeflate;
        }
        websocket.setSocket(socket, head2, {
          allowSynchronousEvents: opts.allowSynchronousEvents,
          generateMask: opts.generateMask,
          maxBufferedChunks: opts.maxBufferedChunks,
          maxFragments: opts.maxFragments,
          maxPayload: opts.maxPayload,
          skipUTF8Validation: opts.skipUTF8Validation
        });
      });
      if (opts.finishRequest) {
        opts.finishRequest(req, websocket);
      } else {
        req.end();
      }
      return opts;
    }
    function emitErrorAndClose(websocket, err) {
      websocket._readyState = WebSocket2.CLOSING;
      websocket._errorEmitted = true;
      websocket.emit("error", err);
      websocket.emitClose();
    }
    function netConnect(options) {
      options.path = options.socketPath;
      return net.connect(options);
    }
    function tlsConnect(options) {
      options.path = void 0;
      if (!options.servername && options.servername !== "") {
        options.servername = net.isIP(options.host) ? "" : options.host;
      }
      return tls.connect(options);
    }
    function abortHandshake(websocket, stream, message) {
      websocket._readyState = WebSocket2.CLOSING;
      const err = new Error(message);
      Error.captureStackTrace(err, abortHandshake);
      if (stream.setHeader) {
        stream[kAborted] = true;
        stream.abort();
        if (stream.socket && !stream.socket.destroyed) {
          stream.socket.destroy();
        }
        process.nextTick(emitErrorAndClose, websocket, err);
      } else {
        stream.destroy(err);
        stream.once("error", websocket.emit.bind(websocket, "error"));
        stream.once("close", websocket.emitClose.bind(websocket));
      }
    }
    function sendAfterClose(websocket, data, cb) {
      if (data) {
        const length = isBlob(data) ? data.size : toBuffer(data).length;
        if (websocket._socket) websocket._sender._bufferedBytes += length;
        else websocket._bufferedAmount += length;
      }
      if (cb) {
        const err = new Error(
          `WebSocket is not open: readyState ${websocket.readyState} (${readyStates[websocket.readyState]})`
        );
        process.nextTick(cb, err);
      }
    }
    function receiverOnConclude(code, reason2) {
      const websocket = this[kWebSocket];
      websocket._closeFrameReceived = true;
      websocket._closeCode = code;
      if (reason2.length === 0) {
        websocket._closeMessage = EMPTY_BUFFER;
      } else {
        websocket._closeMessage = Buffer.allocUnsafeSlow(reason2.length);
        websocket._closeMessage.set(reason2);
      }
      if (websocket._socket[kWebSocket] === void 0) return;
      websocket._socket.removeListener("data", socketOnData);
      process.nextTick(resume, websocket._socket);
      if (code === 1005) websocket.close();
      else websocket.close(code, reason2);
    }
    function receiverOnDrain() {
      const websocket = this[kWebSocket];
      if (!websocket.isPaused) websocket._socket.resume();
    }
    function receiverOnError(err) {
      const websocket = this[kWebSocket];
      if (websocket._socket[kWebSocket] !== void 0) {
        websocket._socket.removeListener("data", socketOnData);
        process.nextTick(resume, websocket._socket);
        websocket.close(err[kStatusCode]);
      }
      if (!websocket._errorEmitted) {
        websocket._errorEmitted = true;
        websocket.emit("error", err);
      }
    }
    function receiverOnFinish() {
      this[kWebSocket].emitClose();
    }
    function receiverOnMessage(data, isBinary) {
      this[kWebSocket].emit("message", data, isBinary);
    }
    function receiverOnPing(data) {
      const websocket = this[kWebSocket];
      if (websocket._autoPong && websocket.readyState === WebSocket2.OPEN) {
        if (websocket._maxPendingAutoPongs > 0 && websocket._pendingAutoPongs >= websocket._maxPendingAutoPongs) {
          websocket.terminate();
        } else {
          websocket._pendingAutoPongs++;
          websocket.pong(data, !this._isServer, websocket._autoPongComplete);
        }
      }
      websocket.emit("ping", data);
    }
    function autoPongComplete(websocket) {
      websocket._pendingAutoPongs--;
    }
    function receiverOnPong(data) {
      this[kWebSocket].emit("pong", data);
    }
    function resume(stream) {
      stream.resume();
    }
    function senderOnError(err) {
      const websocket = this[kWebSocket];
      if (websocket.readyState === WebSocket2.CLOSED) return;
      if (websocket.readyState === WebSocket2.OPEN) {
        websocket._readyState = WebSocket2.CLOSING;
        setCloseTimer(websocket);
      }
      this._socket.end();
      if (!websocket._errorEmitted) {
        websocket._errorEmitted = true;
        websocket.emit("error", err);
      }
    }
    function setCloseTimer(websocket) {
      websocket._closeTimer = setTimeout(
        websocket._socket.destroy.bind(websocket._socket),
        websocket._closeTimeout
      );
    }
    function socketOnClose() {
      const websocket = this[kWebSocket];
      this.removeListener("close", socketOnClose);
      this.removeListener("data", socketOnData);
      this.removeListener("end", socketOnEnd);
      websocket._readyState = WebSocket2.CLOSING;
      if (!this._readableState.endEmitted && !websocket._closeFrameReceived && !websocket._receiver._writableState.errorEmitted && this._readableState.length !== 0) {
        const chunk = this.read(this._readableState.length);
        websocket._receiver.write(chunk);
      }
      websocket._receiver.end();
      this[kWebSocket] = void 0;
      clearTimeout(websocket._closeTimer);
      if (websocket._receiver._writableState.finished || websocket._receiver._writableState.errorEmitted) {
        websocket.emitClose();
      } else {
        websocket._receiver.on("error", receiverOnFinish);
        websocket._receiver.on("finish", receiverOnFinish);
      }
    }
    function socketOnData(chunk) {
      if (!this[kWebSocket]._receiver.write(chunk)) {
        this.pause();
      }
    }
    function socketOnEnd() {
      const websocket = this[kWebSocket];
      websocket._readyState = WebSocket2.CLOSING;
      websocket._receiver.end();
      this.end();
    }
    function socketOnError() {
      const websocket = this[kWebSocket];
      this.removeListener("error", socketOnError);
      this.on("error", NOOP);
      if (websocket) {
        websocket._readyState = WebSocket2.CLOSING;
        this.destroy();
      }
    }
  }
});

// node_modules/ws/lib/stream.js
var require_stream = __commonJS({
  "node_modules/ws/lib/stream.js"(exports, module) {
    "use strict";
    var WebSocket2 = require_websocket();
    var { Duplex } = __require("stream");
    function emitClose(stream) {
      stream.emit("close");
    }
    function duplexOnEnd() {
      if (!this.destroyed && this._writableState.finished) {
        this.destroy();
      }
    }
    function duplexOnError(err) {
      this.removeListener("error", duplexOnError);
      this.destroy();
      if (this.listenerCount("error") === 0) {
        this.emit("error", err);
      }
    }
    function createWebSocketStream2(ws, options) {
      let terminateOnDestroy = true;
      const duplex = new Duplex({
        ...options,
        autoDestroy: false,
        emitClose: false,
        objectMode: false,
        writableObjectMode: false
      });
      ws.on("message", function message(msg, isBinary) {
        const data = !isBinary && duplex._readableState.objectMode ? msg.toString() : msg;
        if (!duplex.push(data)) ws.pause();
      });
      ws.once("error", function error(err) {
        if (duplex.destroyed) return;
        terminateOnDestroy = false;
        duplex.destroy(err);
      });
      ws.once("close", function close() {
        if (duplex.destroyed) return;
        duplex.push(null);
      });
      duplex._destroy = function(err, callback) {
        if (ws.readyState === ws.CLOSED) {
          callback(err);
          process.nextTick(emitClose, duplex);
          return;
        }
        let called = false;
        ws.once("error", function error(err2) {
          called = true;
          callback(err2);
        });
        ws.once("close", function close() {
          if (!called) callback(err);
          process.nextTick(emitClose, duplex);
        });
        if (terminateOnDestroy) ws.terminate();
      };
      duplex._final = function(callback) {
        if (ws.readyState === ws.CONNECTING) {
          ws.once("open", function open5() {
            duplex._final(callback);
          });
          return;
        }
        if (ws._socket === null) return;
        if (ws._socket._writableState.finished) {
          callback();
          if (duplex._readableState.endEmitted) duplex.destroy();
        } else {
          ws._socket.once("finish", function finish() {
            callback();
          });
          ws.close();
        }
      };
      duplex._read = function() {
        if (ws.isPaused) ws.resume();
      };
      duplex._write = function(chunk, encoding2, callback) {
        if (ws.readyState === ws.CONNECTING) {
          ws.once("open", function open5() {
            duplex._write(chunk, encoding2, callback);
          });
          return;
        }
        ws.send(chunk, callback);
      };
      duplex.on("end", duplexOnEnd);
      duplex.on("error", duplexOnError);
      return duplex;
    }
    module.exports = createWebSocketStream2;
  }
});

// node_modules/ws/lib/subprotocol.js
var require_subprotocol = __commonJS({
  "node_modules/ws/lib/subprotocol.js"(exports, module) {
    "use strict";
    var { tokenChars } = require_validation();
    function parse2(header) {
      const protocols = /* @__PURE__ */ new Set();
      let start = -1;
      let end = -1;
      let i = 0;
      for (i; i < header.length; i++) {
        const code = header.charCodeAt(i);
        if (end === -1 && tokenChars[code] === 1) {
          if (start === -1) start = i;
        } else if (i !== 0 && (code === 32 || code === 9)) {
          if (end === -1 && start !== -1) end = i;
        } else if (code === 44) {
          if (start === -1) {
            throw new SyntaxError(`Unexpected character at index ${i}`);
          }
          if (end === -1) end = i;
          const protocol2 = header.slice(start, end);
          if (protocols.has(protocol2)) {
            throw new SyntaxError(`The "${protocol2}" subprotocol is duplicated`);
          }
          protocols.add(protocol2);
          start = end = -1;
        } else {
          throw new SyntaxError(`Unexpected character at index ${i}`);
        }
      }
      if (start === -1 || end !== -1) {
        throw new SyntaxError("Unexpected end of input");
      }
      const protocol = header.slice(start, i);
      if (protocols.has(protocol)) {
        throw new SyntaxError(`The "${protocol}" subprotocol is duplicated`);
      }
      protocols.add(protocol);
      return protocols;
    }
    module.exports = { parse: parse2 };
  }
});

// node_modules/ws/lib/websocket-server.js
var require_websocket_server = __commonJS({
  "node_modules/ws/lib/websocket-server.js"(exports, module) {
    "use strict";
    var EventEmitter = __require("events");
    var http = __require("http");
    var { Duplex } = __require("stream");
    var { createHash: createHash3 } = __require("crypto");
    var extension2 = require_extension();
    var PerMessageDeflate2 = require_permessage_deflate();
    var subprotocol2 = require_subprotocol();
    var WebSocket2 = require_websocket();
    var { CLOSE_TIMEOUT, GUID, kWebSocket } = require_constants();
    var keyRegex = /^[+/0-9A-Za-z]{22}==$/;
    var RUNNING = 0;
    var CLOSING = 1;
    var CLOSED = 2;
    var WebSocketServer2 = class extends EventEmitter {
      /**
       * Create a `WebSocketServer` instance.
       *
       * @param {Object} options Configuration options
       * @param {Boolean} [options.allowSynchronousEvents=true] Specifies whether
       *     any of the `'message'`, `'ping'`, and `'pong'` events can be emitted
       *     multiple times in the same tick
       * @param {Boolean} [options.autoPong=true] Specifies whether or not to
       *     automatically send a pong in response to a ping
       * @param {Number} [options.backlog=511] The maximum length of the queue of
       *     pending connections
       * @param {Boolean} [options.clientTracking=true] Specifies whether or not to
       *     track clients
       * @param {Number} [options.closeTimeout=30000] Duration in milliseconds to
       *     wait for the closing handshake to finish after `websocket.close()` is
       *     called
       * @param {Function} [options.handleProtocols] A hook to handle protocols
       * @param {String} [options.host] The hostname where to bind the server
       * @param {Number} [options.maxBufferedChunks=262144] The maximum number of
       *     buffered data chunks
       * @param {Number} [options.maxFragments=16384] The maximum number of message
       *     fragments
       * @param {Number} [options.maxPayload=104857600] The maximum allowed message
       *     size
       * @param {Number} [options.maxPendingAutoPongs=60] The maximum number of
       *     pending automatic pongs
       * @param {Boolean} [options.noServer=false] Enable no server mode
       * @param {String} [options.path] Accept only connections matching this path
       * @param {(Boolean|Object)} [options.perMessageDeflate=false] Enable/disable
       *     permessage-deflate
       * @param {Number} [options.port] The port where to bind the server
       * @param {(http.Server|https.Server)} [options.server] A pre-created HTTP/S
       *     server to use
       * @param {Boolean} [options.skipUTF8Validation=false] Specifies whether or
       *     not to skip UTF-8 validation for text and close messages
       * @param {Function} [options.verifyClient] A hook to reject connections
       * @param {Function} [options.WebSocket=WebSocket] Specifies the `WebSocket`
       *     class to use. It must be the `WebSocket` class or class that extends it
       * @param {Function} [callback] A listener for the `listening` event
       */
      constructor(options, callback) {
        super();
        options = {
          allowSynchronousEvents: true,
          autoPong: true,
          maxBufferedChunks: 256 * 1024,
          maxFragments: 16 * 1024,
          maxPayload: 100 * 1024 * 1024,
          maxPendingAutoPongs: 60,
          skipUTF8Validation: false,
          perMessageDeflate: false,
          handleProtocols: null,
          clientTracking: true,
          closeTimeout: CLOSE_TIMEOUT,
          verifyClient: null,
          noServer: false,
          backlog: null,
          // use default (511 as implemented in net.js)
          server: null,
          host: null,
          path: null,
          port: null,
          WebSocket: WebSocket2,
          ...options
        };
        if (options.port == null && !options.server && !options.noServer || options.port != null && (options.server || options.noServer) || options.server && options.noServer) {
          throw new TypeError(
            'One and only one of the "port", "server", or "noServer" options must be specified'
          );
        }
        if (options.port != null) {
          this._server = http.createServer((req, res) => {
            const body = http.STATUS_CODES[426];
            res.writeHead(426, {
              Connection: "Upgrade",
              "Content-Length": body.length,
              "Content-Type": "text/plain",
              Upgrade: "websocket"
            });
            res.end(body);
          });
          this._server.listen(
            options.port,
            options.host,
            options.backlog,
            callback
          );
        } else if (options.server) {
          this._server = options.server;
        }
        if (this._server) {
          const emitConnection = this.emit.bind(this, "connection");
          this._removeListeners = addListeners(this._server, {
            listening: this.emit.bind(this, "listening"),
            error: this.emit.bind(this, "error"),
            upgrade: (req, socket, head2) => {
              this.handleUpgrade(req, socket, head2, emitConnection);
            }
          });
        }
        if (options.perMessageDeflate === true) options.perMessageDeflate = {};
        if (options.clientTracking) {
          this.clients = /* @__PURE__ */ new Set();
          this._shouldEmitClose = false;
        }
        this.options = options;
        this._state = RUNNING;
      }
      /**
       * Returns the bound address, the address family name, and port of the server
       * as reported by the operating system if listening on an IP socket.
       * If the server is listening on a pipe or UNIX domain socket, the name is
       * returned as a string.
       *
       * @return {(Object|String|null)} The address of the server
       * @public
       */
      address() {
        if (this.options.noServer) {
          throw new Error('The server is operating in "noServer" mode');
        }
        if (!this._server) return null;
        return this._server.address();
      }
      /**
       * Stop the server from accepting new connections and emit the `'close'` event
       * when all existing connections are closed.
       *
       * @param {Function} [cb] A one-time listener for the `'close'` event
       * @public
       */
      close(cb) {
        if (this._state === CLOSED) {
          if (cb) {
            this.once("close", () => {
              cb(new Error("The server is not running"));
            });
          }
          process.nextTick(emitClose, this);
          return;
        }
        if (cb) this.once("close", cb);
        if (this._state === CLOSING) return;
        this._state = CLOSING;
        if (this.options.noServer || this.options.server) {
          if (this._server) {
            this._removeListeners();
            this._removeListeners = this._server = null;
          }
          if (this.clients) {
            if (!this.clients.size) {
              process.nextTick(emitClose, this);
            } else {
              this._shouldEmitClose = true;
            }
          } else {
            process.nextTick(emitClose, this);
          }
        } else {
          const server = this._server;
          this._removeListeners();
          this._removeListeners = this._server = null;
          server.close(() => {
            emitClose(this);
          });
        }
      }
      /**
       * See if a given request should be handled by this server instance.
       *
       * @param {http.IncomingMessage} req Request object to inspect
       * @return {Boolean} `true` if the request is valid, else `false`
       * @public
       */
      shouldHandle(req) {
        if (this.options.path) {
          const index = req.url.indexOf("?");
          const pathname = index !== -1 ? req.url.slice(0, index) : req.url;
          if (pathname !== this.options.path) return false;
        }
        return true;
      }
      /**
       * Handle a HTTP Upgrade request.
       *
       * @param {http.IncomingMessage} req The request object
       * @param {Duplex} socket The network socket between the server and client
       * @param {Buffer} head The first packet of the upgraded stream
       * @param {Function} cb Callback
       * @public
       */
      handleUpgrade(req, socket, head2, cb) {
        socket.on("error", socketOnError);
        const key = req.headers["sec-websocket-key"];
        const upgrade = req.headers.upgrade;
        const version = req.headers["sec-websocket-version"];
        if (req.method !== "GET") {
          const message = "Invalid HTTP method";
          abortHandshakeOrEmitwsClientError(this, req, socket, 405, message, {
            Allow: "GET"
          });
          return;
        }
        if (upgrade === void 0 || upgrade.toLowerCase() !== "websocket") {
          const message = "Invalid Upgrade header";
          abortHandshakeOrEmitwsClientError(this, req, socket, 400, message);
          return;
        }
        if (key === void 0 || !keyRegex.test(key)) {
          const message = "Missing or invalid Sec-WebSocket-Key header";
          abortHandshakeOrEmitwsClientError(this, req, socket, 400, message);
          return;
        }
        if (version !== "13" && version !== "8") {
          const message = "Missing or invalid Sec-WebSocket-Version header";
          abortHandshakeOrEmitwsClientError(this, req, socket, 400, message, {
            "Sec-WebSocket-Version": "13, 8"
          });
          return;
        }
        if (!this.shouldHandle(req)) {
          abortHandshake(socket, 400);
          return;
        }
        const secWebSocketProtocol = req.headers["sec-websocket-protocol"];
        let protocols = /* @__PURE__ */ new Set();
        if (secWebSocketProtocol !== void 0) {
          try {
            protocols = subprotocol2.parse(secWebSocketProtocol);
          } catch (err) {
            const message = "Invalid Sec-WebSocket-Protocol header";
            abortHandshakeOrEmitwsClientError(this, req, socket, 400, message);
            return;
          }
        }
        const secWebSocketExtensions = req.headers["sec-websocket-extensions"];
        const extensions = {};
        if (this.options.perMessageDeflate && secWebSocketExtensions !== void 0) {
          const perMessageDeflate = new PerMessageDeflate2({
            ...this.options.perMessageDeflate,
            isServer: true,
            maxPayload: this.options.maxPayload
          });
          try {
            const offers = extension2.parse(secWebSocketExtensions);
            if (offers[PerMessageDeflate2.extensionName]) {
              perMessageDeflate.accept(offers[PerMessageDeflate2.extensionName]);
              extensions[PerMessageDeflate2.extensionName] = perMessageDeflate;
            }
          } catch (err) {
            const message = "Invalid or unacceptable Sec-WebSocket-Extensions header";
            abortHandshakeOrEmitwsClientError(this, req, socket, 400, message);
            return;
          }
        }
        if (this.options.verifyClient) {
          const info = {
            origin: req.headers[`${version === "8" ? "sec-websocket-origin" : "origin"}`],
            secure: !!(req.socket.authorized || req.socket.encrypted),
            req
          };
          if (this.options.verifyClient.length === 2) {
            this.options.verifyClient(info, (verified, code, message, headers) => {
              if (!verified) {
                return abortHandshake(socket, code || 401, message, headers);
              }
              this.completeUpgrade(
                extensions,
                key,
                protocols,
                req,
                socket,
                head2,
                cb
              );
            });
            return;
          }
          if (!this.options.verifyClient(info)) return abortHandshake(socket, 401);
        }
        this.completeUpgrade(extensions, key, protocols, req, socket, head2, cb);
      }
      /**
       * Upgrade the connection to WebSocket.
       *
       * @param {Object} extensions The accepted extensions
       * @param {String} key The value of the `Sec-WebSocket-Key` header
       * @param {Set} protocols The subprotocols
       * @param {http.IncomingMessage} req The request object
       * @param {Duplex} socket The network socket between the server and client
       * @param {Buffer} head The first packet of the upgraded stream
       * @param {Function} cb Callback
       * @throws {Error} If called more than once with the same socket
       * @private
       */
      completeUpgrade(extensions, key, protocols, req, socket, head2, cb) {
        if (!socket.readable || !socket.writable) return socket.destroy();
        if (socket[kWebSocket]) {
          throw new Error(
            "server.handleUpgrade() was called more than once with the same socket, possibly due to a misconfiguration"
          );
        }
        if (this._state > RUNNING) return abortHandshake(socket, 503);
        const digest = createHash3("sha1").update(key + GUID).digest("base64");
        const headers = [
          "HTTP/1.1 101 Switching Protocols",
          "Upgrade: websocket",
          "Connection: Upgrade",
          `Sec-WebSocket-Accept: ${digest}`
        ];
        const ws = new this.options.WebSocket(null, void 0, this.options);
        if (protocols.size) {
          const protocol = this.options.handleProtocols ? this.options.handleProtocols(protocols, req) : protocols.values().next().value;
          if (protocol) {
            headers.push(`Sec-WebSocket-Protocol: ${protocol}`);
            ws._protocol = protocol;
          }
        }
        if (extensions[PerMessageDeflate2.extensionName]) {
          const params = extensions[PerMessageDeflate2.extensionName].params;
          const value2 = extension2.format({
            [PerMessageDeflate2.extensionName]: [params]
          });
          headers.push(`Sec-WebSocket-Extensions: ${value2}`);
          ws._extensions = extensions;
        }
        this.emit("headers", headers, req);
        socket.write(headers.concat("\r\n").join("\r\n"));
        socket.removeListener("error", socketOnError);
        ws.setSocket(socket, head2, {
          allowSynchronousEvents: this.options.allowSynchronousEvents,
          maxBufferedChunks: this.options.maxBufferedChunks,
          maxFragments: this.options.maxFragments,
          maxPayload: this.options.maxPayload,
          skipUTF8Validation: this.options.skipUTF8Validation
        });
        if (this.clients) {
          this.clients.add(ws);
          ws.on("close", () => {
            this.clients.delete(ws);
            if (this._shouldEmitClose && !this.clients.size) {
              process.nextTick(emitClose, this);
            }
          });
        }
        cb(ws, req);
      }
    };
    module.exports = WebSocketServer2;
    function addListeners(server, map) {
      for (const event of Object.keys(map)) server.on(event, map[event]);
      return function removeListeners() {
        for (const event of Object.keys(map)) {
          server.removeListener(event, map[event]);
        }
      };
    }
    function emitClose(server) {
      server._state = CLOSED;
      server.emit("close");
    }
    function socketOnError() {
      this.destroy();
    }
    function abortHandshake(socket, code, message, headers) {
      message = message || http.STATUS_CODES[code];
      headers = {
        Connection: "close",
        "Content-Type": "text/html",
        "Content-Length": Buffer.byteLength(message),
        ...headers
      };
      socket.once("finish", socket.destroy);
      socket.end(
        `HTTP/1.1 ${code} ${http.STATUS_CODES[code]}\r
` + Object.keys(headers).map((h) => `${h}: ${headers[h]}`).join("\r\n") + "\r\n\r\n" + message
      );
    }
    function abortHandshakeOrEmitwsClientError(server, req, socket, code, message, headers) {
      if (server.listenerCount("wsClientError")) {
        const err = new Error(message);
        Error.captureStackTrace(err, abortHandshakeOrEmitwsClientError);
        server.emit("wsClientError", err, socket, req);
      } else {
        abortHandshake(socket, code, message, headers);
      }
    }
  }
});

// packages/media/dist/cli.js
import { constants, existsSync as existsSync5, realpathSync } from "node:fs";
import { access, chmod, mkdir as mkdir5, readFile as readFile5, realpath as realpath2, rename as rename5, stat as stat8 } from "node:fs/promises";
import { basename as basename6, dirname as dirname9, extname as extname4, join as join13, resolve as resolve9 } from "node:path";
import { fileURLToPath as fileURLToPath2 } from "node:url";
import { parseArgs } from "node:util";

// packages/engine/dist/version.js
var ENGINE_VERSION = "0.0.4";

// packages/lang/dist/timeline/easing.js
var bezier = (x1, y1, x2, y2) => ({ kind: "bezier", p: [x1, y1, x2, y2] });
var spring = (mass, stiffness, damping) => ({ kind: "spring", mass, stiffness, damping });
var DEFAULT_EASE = "pro";
var EASINGS = {
  linear: bezier(0, 0, 1, 1),
  soft: bezier(0.37, 0, 0.63, 1),
  smooth: bezier(0.65, 0, 0.35, 1),
  pro: bezier(0.76, 0, 0.24, 1),
  snap: bezier(0.87, 0, 0.13, 1),
  slam: bezier(0.85, 0, 0.15, 1),
  arrive: bezier(0.16, 1, 0.3, 1),
  arriveSoft: bezier(0.22, 1, 0.36, 1),
  depart: bezier(0.7, 0, 0.84, 0),
  departSoft: bezier(0.64, 0, 0.78, 0),
  pop: bezier(0.34, 1.56, 0.64, 1),
  anticipate: bezier(0.36, 0, 0.66, -0.56),
  swing: bezier(0.68, -0.6, 0.32, 1.6),
  m3Emph: bezier(0.05, 0.7, 0.1, 1),
  m3Exit: bezier(0.3, 0, 0.8, 0.15),
  velRamp: bezier(0.9, 0, 0.1, 1),
  "spring.default": spring(1, 170, 26),
  "spring.wobbly": spring(1, 180, 12),
  "spring.stiff": spring(1, 210, 20),
  "spring.remotion": spring(1, 100, 10),
  bounce: { kind: "fn", name: "bounce" },
  shakeDecay: { kind: "fn", name: "shakeDecay" }
};
function evalBezier(x1, y1, x2, y2, x) {
  const cx = 3 * x1;
  const bx = 3 * (x2 - x1) - cx;
  const ax = 1 - cx - bx;
  const cy = 3 * y1;
  const by = 3 * (y2 - y1) - cy;
  const ay = 1 - cy - by;
  const sampleX = (t2) => ((ax * t2 + bx) * t2 + cx) * t2;
  const sampleY = (t2) => ((ay * t2 + by) * t2 + cy) * t2;
  const slopeX = (t2) => (3 * ax * t2 + 2 * bx) * t2 + cx;
  let t = x;
  for (let i = 0; i < 8; i++) {
    const err = sampleX(t) - x;
    if (Math.abs(err) < 1e-7)
      return sampleY(t);
    const d = slopeX(t);
    if (Math.abs(d) < 1e-6)
      break;
    t -= err / d;
  }
  let lo = 0;
  let hi = 1;
  t = x;
  for (let i = 0; i < 40; i++) {
    const err = sampleX(t) - x;
    if (Math.abs(err) < 1e-7)
      break;
    if (err > 0)
      hi = t;
    else
      lo = t;
    t = (lo + hi) / 2;
  }
  return sampleY(t);
}
function evalSpring(mass, stiffness, damping, u) {
  const w0 = Math.sqrt(stiffness / mass);
  const zeta = damping / (2 * Math.sqrt(stiffness * mass));
  if (zeta < 1) {
    const settle2 = Math.log(1e3) / (zeta * w0);
    const t2 = u * settle2;
    const wd = w0 * Math.sqrt(1 - zeta * zeta);
    return 1 - Math.exp(-zeta * w0 * t2) * (Math.cos(wd * t2) + zeta * w0 / wd * Math.sin(wd * t2));
  }
  const t = u * (9.23 / w0);
  return 1 - Math.exp(-w0 * t) * (1 + w0 * t);
}
function evalBounce(u) {
  const n1 = 7.5625;
  const d1 = 2.75;
  if (u < 1 / d1)
    return n1 * u * u;
  if (u < 2 / d1) {
    const v2 = u - 1.5 / d1;
    return n1 * v2 * v2 + 0.75;
  }
  if (u < 2.5 / d1) {
    const v2 = u - 2.25 / d1;
    return n1 * v2 * v2 + 0.9375;
  }
  const v = u - 2.625 / d1;
  return n1 * v * v + 0.984375;
}
function evalEase(spec, u) {
  if (!(u > 0))
    return 0;
  if (u >= 1)
    return 1;
  switch (spec.kind) {
    case "hold":
      return 0;
    case "bezier":
      return evalBezier(spec.p[0], spec.p[1], spec.p[2], spec.p[3], u);
    case "spring":
      return evalSpring(spec.mass, spec.stiffness, spec.damping, u);
    case "fn":
      return spec.name === "bounce" ? evalBounce(u) : (1 - Math.exp(-5 * u)) / (1 - Math.exp(-5));
  }
}

// packages/lang/dist/timeline/noise.js
function chance(seed, place) {
  let h = Math.imul(seed ^ 1540483477, 2654435761) ^ Math.imul(place ^ 625341585, 2246822519);
  h = Math.imul(h ^ h >>> 16, 569420461);
  h = Math.imul(h ^ h >>> 15, 1935289751);
  return ((h ^ h >>> 15) >>> 0) / 4294967296;
}
var beat = (seed, i) => i === 0 ? 0 : 2 * chance(seed, Math.abs(i)) - 1;
function wander(seed, t) {
  const i = Math.floor(t);
  const u = t - i;
  const [a, b, c, d] = [beat(seed, i - 1), beat(seed, i), beat(seed, i + 1), beat(seed, i + 2)];
  const line = b + 0.5 * u * (c - a + u * (2 * a - 5 * b + 4 * c - d + u * (3 * (b - c) + d - a)));
  return 0.8 * line;
}

// packages/lang/dist/timeline/tracks.js
function evalTrack(track, f, fallback) {
  if (track === void 0)
    return fallback;
  return finished(track, track.keys.length === 0 ? fallback : valueOf(track.keys, f), f);
}
function finished(track, value2, f) {
  const { keys, curve, moves } = track;
  if (curve === void 0 && moves === void 0)
    return value2;
  let v = curve === void 0 || keys.length === 0 ? value2 : along(curve.at, curve.v, value2);
  if (moves !== void 0)
    for (const move of moves)
      v += offset(move, f);
  return v;
}
function offset({ kind, amount, period, from, seed }, f) {
  const turns = Math.max(0, f - from) / period;
  return amount * (kind === "sway" ? Math.sin(2 * Math.PI * turns) : wander(seed, turns));
}
function along(at, v, p) {
  const last = at.length - 1;
  if (last < 1)
    return v[0] ?? p;
  const width = (i2) => at[i2 + 1] - at[i2];
  const steep = (i2) => width(i2) > 0 ? (v[i2 + 1] - v[i2]) / width(i2) : 0;
  const slope = (i2) => {
    if (last === 1)
      return steep(0);
    const left = Math.min(Math.max(i2 - 1, 0), last - 2);
    const [w0, w1] = [width(left), width(left + 1)];
    if (!(w0 + w1 > 0))
      return 0;
    const bend = (steep(left + 1) - steep(left)) / (w0 + w1);
    return steep(left) + bend * (2 * at[i2] - at[left] - at[left + 1]);
  };
  if (p <= at[0])
    return v[0] + slope(0) * (p - at[0]);
  if (p >= at[last])
    return v[last] + slope(last) * (p - at[last]);
  let i = 0;
  let end = last;
  while (end - i > 1) {
    const mid = i + end >> 1;
    if (at[mid] <= p)
      i = mid;
    else
      end = mid;
  }
  const w = width(i);
  const u = (p - at[i]) / w;
  const [a, b] = [slope(i) * w, slope(i + 1) * w];
  const rise = v[i + 1] - v[i];
  return v[i] + u * (a + u * (3 * rise - 2 * a - b + u * (a + b - 2 * rise)));
}
function valueOf(keys, f) {
  const first2 = keys[0];
  const last = keys[keys.length - 1];
  if (f <= first2.f)
    return first2.v;
  if (f >= last.f)
    return last.v;
  let lo = 0;
  let hi = keys.length - 1;
  while (hi - lo > 1) {
    const mid = lo + hi >> 1;
    if (keys[mid].f <= f)
      lo = mid;
    else
      hi = mid;
  }
  const a = keys[lo];
  const b = keys[hi];
  const span = b.f - a.f;
  if (span <= 0)
    return b.v;
  if (b.ease?.kind === "hold")
    return a.v;
  const u = (f - a.f) / span;
  const p = b.ease ? evalEase(b.ease, u) : u;
  return a.v + (b.v - a.v) * p;
}
function evalTrackFrom(track, t, frame, fallback) {
  const keys = track?.keys;
  if (!keys || keys.length < 2 || !(t !== frame))
    return evalTrack(track, t, fallback);
  const isStep = (i) => {
    const k = keys[i];
    const before = keys[i - 1];
    return k.f === before.f || k.ease?.kind === "hold" && k.v !== before.v;
  };
  if (t < frame) {
    for (let i = keys.length - 1; i >= 1; i--) {
      const f = keys[i].f;
      if (f <= t)
        break;
      if (f <= frame && isStep(i))
        return evalTrack(track, f, fallback);
    }
    return evalTrack(track, t, fallback);
  }
  for (let i = 1; i < keys.length; i++) {
    const f = keys[i].f;
    if (f > t)
      break;
    if (f > frame && isStep(i))
      return finished(track, keys[i - 1].v, f);
  }
  return evalTrack(track, t, fallback);
}

// packages/lang/dist/timeline/fonts.js
var BUNDLED_FONTS = ["Inter", "Anton", "Instrument Serif", "JetBrains Mono"];

// packages/lang/dist/timeline/mat.js
var RAD = Math.PI / 180;
function identity() {
  return [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
}
function multiply(a, b) {
  const out = new Array(16);
  for (let col = 0; col < 4; col++) {
    for (let row = 0; row < 4; row++) {
      let sum = 0;
      for (let k = 0; k < 4; k++)
        sum += a[k * 4 + row] * b[col * 4 + k];
      out[col * 4 + row] = sum;
    }
  }
  return out;
}
function translation(x, y, z) {
  return [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1];
}
function scaling(x, y, z) {
  return [x, 0, 0, 0, 0, y, 0, 0, 0, 0, z, 0, 0, 0, 0, 1];
}
function rotationX(deg2) {
  const c = Math.cos(deg2 * RAD);
  const s = Math.sin(deg2 * RAD);
  return [1, 0, 0, 0, 0, c, -s, 0, 0, s, c, 0, 0, 0, 0, 1];
}
function rotationY(deg2) {
  const c = Math.cos(deg2 * RAD);
  const s = Math.sin(deg2 * RAD);
  return [c, 0, s, 0, 0, 1, 0, 0, -s, 0, c, 0, 0, 0, 0, 1];
}
function rotationZ(deg2) {
  const c = Math.cos(deg2 * RAD);
  const s = Math.sin(deg2 * RAD);
  return [c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
}
function transformPoint(m, p) {
  const [x, y, z] = p;
  return [
    m[0] * x + m[4] * y + m[8] * z + m[12],
    m[1] * x + m[5] * y + m[9] * z + m[13],
    m[2] * x + m[6] * y + m[10] * z + m[14]
  ];
}
var sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
var dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
var cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
var normalize = (a, fallback) => {
  const len = Math.hypot(a[0], a[1], a[2]);
  return len < 1e-9 ? fallback : [a[0] / len, a[1] / len, a[2] / len];
};
function lookAt(eye, target, up) {
  const forward = normalize(sub(target, eye), [0, 0, 1]);
  const right = normalize(cross(forward, up), [1, 0, 0]);
  const down = cross(forward, right);
  return [
    right[0],
    down[0],
    forward[0],
    0,
    right[1],
    down[1],
    forward[1],
    0,
    right[2],
    down[2],
    forward[2],
    0,
    -dot(right, eye),
    -dot(down, eye),
    -dot(forward, eye),
    1
  ];
}
function perspective(f, width, height, near, far) {
  const a = (far + near) / (far - near);
  const b = -2 * far * near / (far - near);
  return [2 * f / width, 0, 0, 0, 0, -2 * f / height, 0, 0, 0, 0, a, 1, 0, 0, b, 0];
}

// packages/lang/dist/timeline/path.js
var NUMBER = /[-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?/y;
var SEPARATOR = /\s*,?\s*/y;
var ARGS = /* @__PURE__ */ new Map([["M", 2], ["L", 2], ["H", 1], ["V", 1], ["C", 6], ["S", 4], ["Q", 4], ["T", 2], ["A", 7], ["Z", 0]]);
var MAX_NUMBER = 1e9;
function arcToCubics(x0, y0, rxIn, ryIn, rotDeg, large, sweep, x, y) {
  let rx = Math.abs(rxIn);
  let ry = Math.abs(ryIn);
  if (rx === 0 || ry === 0 || x0 === x && y0 === y)
    return [{ kind: "L", x, y }];
  const phi = rotDeg * Math.PI / 180;
  const cos = Math.cos(phi);
  const sin = Math.sin(phi);
  const dx = (x0 - x) / 2;
  const dy = (y0 - y) / 2;
  const x1p = cos * dx + sin * dy;
  const y1p = -sin * dx + cos * dy;
  const lambda = Math.hypot(x1p / rx, y1p / ry);
  if (lambda > 1) {
    rx *= lambda;
    ry *= lambda;
  }
  const num3 = rx * rx * ry * ry - rx * rx * y1p * y1p - ry * ry * x1p * x1p;
  const den = rx * rx * y1p * y1p + ry * ry * x1p * x1p;
  const coef = (large === sweep ? -1 : 1) * Math.sqrt(Math.max(0, num3 / den));
  const cxp = coef * rx * y1p / ry;
  const cyp = -coef * ry * x1p / rx;
  const cx = cos * cxp - sin * cyp + (x0 + x) / 2;
  const cy = sin * cxp + cos * cyp + (y0 + y) / 2;
  const angle = (ux, uy, vx, vy) => {
    const a = Math.atan2(ux * vy - uy * vx, ux * vx + uy * vy);
    return a;
  };
  const theta1 = angle(1, 0, (x1p - cxp) / rx, (y1p - cyp) / ry);
  let delta = angle((x1p - cxp) / rx, (y1p - cyp) / ry, (-x1p - cxp) / rx, (-y1p - cyp) / ry);
  if (!sweep && delta > 0)
    delta -= 2 * Math.PI;
  if (sweep && delta < 0)
    delta += 2 * Math.PI;
  const pieces = Math.max(1, Math.ceil(Math.abs(delta) / (Math.PI / 2) - 1e-9));
  const step = delta / pieces;
  const k = 4 / 3 * Math.tan(step / 4);
  const out = [];
  const point = (t) => {
    const ct = Math.cos(t);
    const st = Math.sin(t);
    return [cx + rx * ct * cos - ry * st * sin, cy + rx * ct * sin + ry * st * cos, -rx * st * cos - ry * ct * sin, -rx * st * sin + ry * ct * cos];
  };
  for (let i = 0; i < pieces; i++) {
    const a = theta1 + i * step;
    const b = a + step;
    const [ax, ay, adx, ady] = point(a);
    const [bx, by, bdx, bdy] = point(b);
    const seg = { x1: ax + k * adx, y1: ay + k * ady, x2: bx - k * bdx, y2: by - k * bdy, x: bx, y: by };
    if (!Object.values(seg).every(Number.isFinite))
      return [{ kind: "L", x, y }];
    out.push({ kind: "C", ...seg });
  }
  return out;
}
function readPath(d) {
  const out = [];
  let pos = 0;
  const stop = (at, why) => ({ segs: out, problem: { at, why } });
  const take2 = (pattern) => {
    pattern.lastIndex = pos;
    const text2 = pattern.exec(d)?.[0] ?? "";
    pos += text2.length;
    return text2;
  };
  let cmd = "";
  let written = "";
  let cx = 0;
  let cy = 0;
  let startX = 0;
  let startY = 0;
  let lastCtrlX = 0;
  let lastCtrlY = 0;
  let lastKind = "";
  if (d.trim() === "")
    return stop(0, "there is no path data");
  take2(/\s*/y);
  if (d[pos] !== "M" && d[pos] !== "m")
    return stop(pos, 'path data starts with "M"');
  for (; ; ) {
    take2(SEPARATOR);
    if (pos === d.length)
      return { segs: out, problem: null };
    const next = String.fromCodePoint(d.codePointAt(pos));
    if (ARGS.has(next.toUpperCase())) {
      cmd = written = next;
      pos++;
    } else if (!/[-+.\d]/.test(next))
      return stop(pos, `"${next}" is not a command`);
    else if (cmd === "")
      return stop(pos, "a command is missing before this number");
    const upper = cmd.toUpperCase();
    const count2 = ARGS.get(upper);
    const rel = cmd !== upper;
    if (count2 === 0) {
      out.push({ kind: "Z" });
      cx = startX;
      cy = startY;
      lastKind = "Z";
      cmd = "";
      continue;
    }
    const a = [];
    while (a.length < count2) {
      take2(SEPARATOR);
      const at = pos;
      const flag = upper === "A" && (a.length === 3 || a.length === 4);
      const text2 = take2(flag ? /[01]/y : NUMBER);
      if (text2 === "") {
        if (flag && at < d.length)
          return stop(at, `an arc's fourth and fifth values are flags, "0" or "1"`);
        return stop(at, count2 === 1 ? `"${written}" takes a number, and it is missing here` : `"${written}" takes ${count2} numbers at a time, and one is missing here`);
      }
      const n = Number(text2);
      if (Math.abs(n) > MAX_NUMBER)
        return stop(at, "this number is too large");
      a.push(n);
    }
    const ox = rel ? cx : 0;
    const oy = rel ? cy : 0;
    switch (upper) {
      case "M":
        cx = a[0] + ox;
        cy = a[1] + oy;
        startX = cx;
        startY = cy;
        out.push({ kind: "M", x: cx, y: cy });
        cmd = rel ? "l" : "L";
        break;
      case "L":
        cx = a[0] + ox;
        cy = a[1] + oy;
        out.push({ kind: "L", x: cx, y: cy });
        break;
      case "H":
        cx = a[0] + ox;
        out.push({ kind: "L", x: cx, y: cy });
        break;
      case "V":
        cy = a[0] + oy;
        out.push({ kind: "L", x: cx, y: cy });
        break;
      case "C":
        lastCtrlX = a[2] + ox;
        lastCtrlY = a[3] + oy;
        out.push({ kind: "C", x1: a[0] + ox, y1: a[1] + oy, x2: lastCtrlX, y2: lastCtrlY, x: a[4] + ox, y: a[5] + oy });
        cx = a[4] + ox;
        cy = a[5] + oy;
        break;
      case "S": {
        const x1 = lastKind === "C" ? 2 * cx - lastCtrlX : cx;
        const y1 = lastKind === "C" ? 2 * cy - lastCtrlY : cy;
        lastCtrlX = a[0] + ox;
        lastCtrlY = a[1] + oy;
        out.push({ kind: "C", x1, y1, x2: lastCtrlX, y2: lastCtrlY, x: a[2] + ox, y: a[3] + oy });
        cx = a[2] + ox;
        cy = a[3] + oy;
        break;
      }
      case "Q":
      case "T": {
        let qx;
        let qy;
        let ex;
        let ey;
        if (upper === "Q") {
          qx = a[0] + ox;
          qy = a[1] + oy;
          ex = a[2] + ox;
          ey = a[3] + oy;
        } else {
          qx = lastKind === "Q" ? 2 * cx - lastCtrlX : cx;
          qy = lastKind === "Q" ? 2 * cy - lastCtrlY : cy;
          ex = a[0] + ox;
          ey = a[1] + oy;
        }
        out.push({
          kind: "C",
          x1: cx + 2 / 3 * (qx - cx),
          y1: cy + 2 / 3 * (qy - cy),
          x2: ex + 2 / 3 * (qx - ex),
          y2: ey + 2 / 3 * (qy - ey),
          x: ex,
          y: ey
        });
        lastCtrlX = qx;
        lastCtrlY = qy;
        cx = ex;
        cy = ey;
        break;
      }
      case "A": {
        const ex = a[5] + ox;
        const ey = a[6] + oy;
        out.push(...arcToCubics(cx, cy, a[0], a[1], a[2], a[3] !== 0, a[4] !== 0, ex, ey));
        cx = ex;
        cy = ey;
        break;
      }
    }
    lastKind = upper === "S" ? "C" : upper === "T" ? "Q" : upper;
  }
}
var parsePath = (d) => readPath(d).segs;
function cubicExtent(p0, p1, p2, p3) {
  let lo = Math.min(p0, p3);
  let hi = Math.max(p0, p3);
  const a = -p0 + 3 * p1 - 3 * p2 + p3;
  const b = 2 * (p0 - 2 * p1 + p2);
  const c = p1 - p0;
  const at = (t) => {
    const m = 1 - t;
    return m * m * m * p0 + 3 * m * m * t * p1 + 3 * m * t * t * p2 + t * t * t * p3;
  };
  const s = Math.sqrt(b * b - 4 * a * c);
  const q = -(b + (b < 0 ? -s : s)) / 2;
  for (const t of [q / a, c / q]) {
    if (t > 0 && t < 1) {
      const v = at(t);
      lo = Math.min(lo, v);
      hi = Math.max(hi, v);
    }
  }
  return [lo, hi];
}
function pathBounds(d) {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  let cx = 0;
  let cy = 0;
  let sx = 0;
  let sy = 0;
  const add = (x, y) => {
    minX = Math.min(minX, x);
    minY = Math.min(minY, y);
    maxX = Math.max(maxX, x);
    maxY = Math.max(maxY, y);
  };
  for (const s of parsePath(d)) {
    if (s.kind === "M") {
      add(s.x, s.y);
      cx = sx = s.x;
      cy = sy = s.y;
    } else if (s.kind === "L") {
      add(s.x, s.y);
      cx = s.x;
      cy = s.y;
    } else if (s.kind === "C") {
      const [x0, x1] = cubicExtent(cx, s.x1, s.x2, s.x);
      const [y0, y1] = cubicExtent(cy, s.y1, s.y2, s.y);
      add(x0, y0);
      add(x1, y1);
      cx = s.x;
      cy = s.y;
    } else {
      cx = sx;
      cy = sy;
    }
  }
  if (![minX, minY, maxX, maxY].every(Number.isFinite))
    return { x: 0, y: 0, w: 0, h: 0 };
  const r = (n) => Math.round(n * 1e6) / 1e6;
  return { x: r(minX), y: r(minY), w: r(maxX - minX), h: r(maxY - minY) };
}

// packages/lang/dist/timeline/camera.js
var RAD2 = Math.PI / 180;
var MIN_ZOOM = 1e-3;
var MAX_ZOOM = 1e3;
var MAX_PITCH = 89;
var NEAR = 1;
var FAR = 1e6;
var sceneAt = (tl, frame) => tl.scenes.find((s) => frame >= s.start && frame < s.end) ?? null;
var cameraTracks = (tl, scene) => scene === null ? tl.camera.tracks : { ...tl.camera.tracks, ...scene.camera };
var finishTracks = (tl, scene) => scene === null ? tl.finish : { ...tl.finish, ...scene.finish };
var clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
function poseOf(tl, t, at, from) {
  const value2 = (track, fallback) => evalTrackFrom(track, at, from, fallback);
  const look2 = [value2(t.lookX, tl.width / 2), value2(t.lookY, tl.height / 2), value2(t.lookZ, 0)];
  const zoom = clamp(value2(t.zoom, 1), MIN_ZOOM, MAX_ZOOM);
  const yaw = value2(t.yaw, 0) * RAD2;
  const pitch = clamp(value2(t.pitch, 0), -MAX_PITCH, MAX_PITCH) * RAD2;
  const roll = value2(t.roll, 0) * RAD2;
  const f = tl.camera.lens * tl.width / 36;
  const d = f / zoom;
  const eye = [
    look2[0] + d * Math.sin(yaw) * Math.cos(pitch),
    look2[1] - d * Math.sin(pitch),
    look2[2] - d * Math.cos(yaw) * Math.cos(pitch)
  ];
  const base = lookAt(eye, look2, [0, -1, 0]);
  const right0 = [base[0], base[4], base[8]];
  const down0 = [base[1], base[5], base[9]];
  const s = Math.sin(roll);
  const c = Math.cos(roll);
  const up = [-(right0[0] * s + down0[0] * c), -(right0[1] * s + down0[1] * c), -(right0[2] * s + down0[2] * c)];
  const view = lookAt(eye, look2, up);
  return { eye, look: look2, distance: d, yaw: yaw / RAD2, pitch: pitch / RAD2, roll: roll / RAD2, view, viewProj: multiply(perspective(f, tl.width, tl.height, NEAR, FAR), view) };
}
function cameraPose(tl, at, from = at, scene = sceneAt(tl, from)) {
  return poseOf(tl, cameraTracks(tl, scene), at, from);
}
var cameraAtRest = (tl) => poseOf(tl, {}, 0, 0);

// packages/lang/dist/timeline/placement.js
var RAD3 = Math.PI / 180;
var MAX_PARENT_DEPTH = 64;
var clamp2 = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
function shapeBox(shape) {
  switch (shape.kind) {
    case "rect":
    case "ellipse":
      return { w: shape.w, h: shape.h };
    case "poly":
    case "star":
      return { w: 2 * shape.r, h: 2 * shape.r };
    case "line":
      return { w: Math.abs(shape.x2 - shape.x1), h: Math.abs(shape.y2 - shape.y1) };
    case "path": {
      const b = pathBounds(shape.d);
      return { w: b.w, h: b.h };
    }
  }
}
function textExtent(text2) {
  const lines = text2.text.split("\n");
  const longest = lines.reduce((m, l) => Math.max(m, l.length), 0);
  const width = longest * (0.55 * text2.size + text2.tracking);
  const height = lines.length * 1.2 * text2.size;
  return width > 0 && height > 0 && Number.isFinite(width) && Number.isFinite(height) ? { width, height } : { width: 0, height: 0 };
}
function resolveBox(tl, layer, at, from) {
  const value2 = (track, fallback) => evalTrackFrom(track, at, from, fallback);
  if (layer.kind === "shape" && layer.shape) {
    let shape = layer.shape;
    if (shape.kind === "rect") {
      shape = {
        kind: "rect",
        w: value2(layer.tracks.w, shape.w),
        h: value2(layer.tracks.h, shape.h),
        radius: value2(layer.tracks.radius, shape.radius)
      };
    } else if (shape.kind === "ellipse") {
      shape = { kind: "ellipse", w: value2(layer.tracks.w, shape.w), h: value2(layer.tracks.h, shape.h) };
    }
    const box = shapeBox(shape);
    return { shape, width: box.w, height: box.h };
  }
  if (layer.kind === "image") {
    const src = layer.source ? tl.sources[layer.source] : void 0;
    return {
      shape: null,
      width: value2(layer.tracks.w, src?.width ?? 0),
      height: value2(layer.tracks.h, src?.height ?? 0)
    };
  }
  return { shape: null, width: 0, height: 0 };
}
function restPosition(layer, width, height) {
  if (layer.slot !== null)
    return [0, 0];
  const { shape } = layer;
  if (shape?.kind === "line") {
    const between2 = (a, b, anchor) => Math.min(a, b) + anchor * Math.abs(b - a);
    return [between2(shape.x1, shape.x2, layer.anchorX), between2(shape.y1, shape.y2, layer.anchorY)];
  }
  return layer.parent === null ? [width / 2, height / 2] : [0, 0];
}
function placement(tl, layer, at, from) {
  const t = layer.tracks;
  const rest = restPosition(layer, tl.width, tl.height);
  const value2 = (track, fallback) => track === void 0 ? fallback : evalTrackFrom(track, at, from, fallback);
  let m = translation(value2(t.posX, rest[0]) + value2(t.dx, 0), value2(t.posY, rest[1]) + value2(t.dy, 0), value2(t.posZ, 0) + value2(t.dz, 0));
  const rotate = value2(t.rotate, 0) + value2(t.dRotate, 0);
  const tiltY = value2(t.tiltY, 0) + value2(t.dTiltY, 0);
  const tiltX = value2(t.tiltX, 0) + value2(t.dTiltX, 0);
  if (rotate !== 0)
    m = multiply(m, rotationZ(rotate));
  if (tiltY !== 0)
    m = multiply(m, rotationY(tiltY));
  if (tiltX !== 0)
    m = multiply(m, rotationX(tiltX));
  const scale = value2(t.dScale, 1);
  const sx = value2(t.scaleX, 1) * scale;
  const sy = value2(t.scaleY, 1) * scale;
  return sx !== 1 || sy !== 1 ? multiply(m, scaling(sx, sy, 1)) : m;
}
var layerIndex = (tl) => ({
  byId: new Map(tl.layers.map((l) => [l.id, l])),
  origins: new Map(tl.scenes.map((s) => [s.name, s.origin])),
  steps: tl.layers.some((l) => l.step !== null)
});
function layersAt(tl, frame, { byId, origins, steps } = layerIndex(tl), scene = sceneAt(tl, frame)) {
  const parentOf = (layer) => layer.parent === null ? void 0 : byId.get(layer.parent);
  const alive = (layer) => {
    let cur = layer;
    for (let i = 0; cur && i < MAX_PARENT_DEPTH; i++) {
      if (!(frame >= cur.start && frame < cur.end))
        return false;
      cur = parentOf(cur);
    }
    return true;
  };
  const beatOf = (layer) => {
    let cur = steps ? layer : void 0;
    for (let i = 0; cur && i < MAX_PARENT_DEPTH; i++) {
      if (cur.step !== null && cur.step > 0)
        return cur;
      cur = parentOf(cur);
    }
    return void 0;
  };
  const clock = (layer, t) => {
    const beat2 = beatOf(layer);
    return beat2 === void 0 ? t : beat2.start + Math.floor((frame - beat2.start) / beat2.step + 1e-9) * beat2.step;
  };
  const own = (layer, t) => placement(tl, layer, clock(layer, t), clock(layer, frame));
  const spotOf = (slot, parent, t) => {
    if (!("ring" in slot))
      return { point: [slot.x, slot.y, slot.z], turned: slot.rotate };
    const ring = (name2) => parent === void 0 ? 0 : evalTrackFrom(parent.tracks[name2], clock(parent, t), clock(parent, frame), 0);
    const angle = slot.ring + ring("turn");
    const radius = ring("radius");
    return { point: [radius * Math.cos(angle * RAD3), radius * Math.sin(angle * RAD3), 0], turned: slot.face === "out" ? angle + 90 : 0 };
  };
  const local = (layer, t) => {
    if (layer.slot === null)
      return own(layer, t);
    const { point, turned } = spotOf(layer.slot, parentOf(layer), t);
    const slot = translation(...point);
    return multiply(turned === 0 ? slot : multiply(slot, rotationZ(turned)), own(layer, t));
  };
  const cameras = /* @__PURE__ */ new Map();
  const facing = (layer, slot, parent, around2, t) => {
    let camera = cameras.get(layer.fixed ? Number.NaN : t);
    if (camera === void 0)
      cameras.set(layer.fixed ? Number.NaN : t, camera = layer.fixed ? cameraAtRest(tl) : cameraPose(tl, t, frame, scene));
    const v = camera.view;
    const size2 = Math.hypot(around2[0], around2[1], around2[2]);
    const [x, y, z] = transformPoint(around2, spotOf(slot, parent, t).point);
    return [
      v[0] * size2,
      v[4] * size2,
      v[8] * size2,
      0,
      v[1] * size2,
      v[5] * size2,
      v[9] * size2,
      0,
      v[2] * size2,
      v[6] * size2,
      v[10] * size2,
      0,
      x,
      y,
      z,
      1
    ];
  };
  const placed = /* @__PURE__ */ new Map();
  const inScene = (layer, t, depth = 0) => {
    let known = placed.get(t);
    if (known === void 0)
      placed.set(t, known = /* @__PURE__ */ new Map());
    let m = known.get(layer);
    if (m !== void 0)
      return m;
    const parent = depth < MAX_PARENT_DEPTH ? parentOf(layer) : void 0;
    if (parent === void 0)
      m = local(layer, t);
    else {
      const around2 = inScene(parent, t, depth + 1);
      const { slot } = layer;
      m = slot !== null && "ring" in slot && slot.face === "camera" ? multiply(facing(layer, slot, parent, around2, t), own(layer, t)) : multiply(around2, local(layer, t));
    }
    known.set(layer, m);
    return m;
  };
  const world = (layer, t) => {
    const m = inScene(layer, t);
    const o = layer.scene === null || layer.fixed ? void 0 : origins.get(layer.scene);
    return o && (o[0] !== 0 || o[1] !== 0 || o[2] !== 0) ? multiply(translation(o[0], o[1], o[2]), m) : m;
  };
  const opacity = (layer) => {
    let o = 1;
    let cur = layer;
    for (let i = 0; cur && i < MAX_PARENT_DEPTH; i++) {
      const now = clock(cur, frame);
      o *= clamp2(evalTrack(cur.tracks.opacity, now, 1), 0, 1);
      if (cur.tracks.dOpacity !== void 0)
        o *= clamp2(evalTrack(cur.tracks.dOpacity, now, 1), 0, 1);
      cur = parentOf(cur);
    }
    return o;
  };
  return {
    alive,
    opacity,
    clock,
    local,
    world,
    stepped: (layer) => beatOf(layer) !== void 0,
    box: (layer, t = frame) => resolveBox(tl, layer, clock(layer, t), clock(layer, frame))
  };
}

// packages/lang/dist/timeline/order.js
var ON = 1e-4;
var SAME_DEPTH = 1e-6;
var NEAR2 = 1;
var FRONT = 1;
var BEHIND = 2;
var ON_PLANE = 3;
var ACROSS = 4;
function describe(item, view) {
  const vm = multiply(view, item.model);
  const { width: w, height: h, depth, order } = item;
  const corners = [transformPoint(vm, [0, 0, 0]), transformPoint(vm, [w, 0, 0]), transformPoint(vm, [w, h, 0]), transformPoint(vm, [0, h, 0])];
  const pos = transformPoint(vm, [item.ax * w, item.ay * h, 0]);
  const x = [vm[0], vm[1], vm[2]];
  const y = [vm[4], vm[5], vm[6]];
  let n = [x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]];
  const length = Math.hypot(n[0], n[1], n[2]);
  let normal = null;
  if (Number.isFinite(length) && length > 1e-12) {
    n = [n[0] / length, n[1] / length, n[2] / length];
    const eye = -(n[0] * corners[0][0] + n[1] * corners[0][1] + n[2] * corners[0][2]);
    if (eye > ON)
      normal = n;
    else if (eye < -ON)
      normal = [-n[0], -n[1], -n[2]];
  }
  let bounds = null;
  const r = item.reach;
  if (Number.isFinite(r) && Number.isFinite(w) && Number.isFinite(h)) {
    const reach = r > 0 ? [transformPoint(vm, [-r, -r, 0]), transformPoint(vm, [w + r, -r, 0]), transformPoint(vm, [w + r, h + r, 0]), transformPoint(vm, [-r, h + r, 0])] : corners;
    let left = Infinity;
    let top = Infinity;
    let right = -Infinity;
    let bottom = -Infinity;
    let seen = true;
    for (const c of reach) {
      if (!(c[2] >= NEAR2)) {
        seen = false;
        break;
      }
      const u = c[0] / c[2];
      const v = c[1] / c[2];
      if (u < left)
        left = u;
      if (u > right)
        right = u;
      if (v < top)
        top = v;
      if (v > bottom)
        bottom = v;
    }
    if (seen && Number.isFinite(left + top + right + bottom))
      bounds = [left, top, right, bottom];
  }
  return { corners, pos, normal, bounds, depth, order };
}
function side(plane, normal, q) {
  const p = plane.corners[0];
  return normal[0] * (q[0] - p[0]) + normal[1] * (q[1] - p[1]) + normal[2] * (q[2] - p[2]);
}
function classify(plane, other) {
  const normal = plane.normal;
  if (!normal)
    return ACROSS;
  let front = false;
  let behind = false;
  for (const c of other.corners) {
    const s = side(plane, normal, c);
    if (s > ON)
      front = true;
    else if (s < -ON)
      behind = true;
    else if (!(s >= -ON))
      return ACROSS;
  }
  if (front && behind)
    return ACROSS;
  if (front)
    return FRONT;
  if (behind)
    return BEHIND;
  return ON_PLANE;
}
function onPlane(plane, q) {
  return plane.normal !== null && Math.abs(side(plane, plane.normal, q)) <= ON;
}
function overlap(a, b) {
  if (!a.bounds || !b.bounds)
    return true;
  return a.bounds[0] < b.bounds[2] && b.bounds[0] < a.bounds[2] && a.bounds[1] < b.bounds[3] && b.bounds[1] < a.bounds[3];
}
function relation(a, b) {
  const bFromA = classify(a, b);
  const aFromB = classify(b, a);
  const aFirst = bFromA === FRONT || aFromB === BEHIND;
  const bFirst = bFromA === BEHIND || aFromB === FRONT;
  if (aFirst && !bFirst)
    return 1;
  if (bFirst && !aFirst)
    return -1;
  if (bFromA === ON_PLANE || aFromB === ON_PLANE)
    return 1;
  if (onPlane(a, b.pos) || onPlane(b, a.pos))
    return 1;
  return 0;
}
function farToNear(a, b) {
  const da = Number.isFinite(a.depth) ? a.depth : 0;
  const db = Number.isFinite(b.depth) ? b.depth : 0;
  return Math.abs(da - db) <= SAME_DEPTH ? a.order - b.order : db - da;
}
function asOne(flats) {
  const mean = (of) => flats.reduce((sum, f) => sum + of(f), 0) / flats.length;
  const first2 = flats[0];
  let bounds = first2.bounds;
  for (const { bounds: b } of flats) {
    bounds = bounds && b && [Math.min(bounds[0], b[0]), Math.min(bounds[1], b[1]), Math.max(bounds[2], b[2]), Math.max(bounds[3], b[3])];
  }
  return {
    corners: flats.flatMap((f) => f.corners),
    pos: [mean((f) => f.pos[0]), mean((f) => f.pos[1]), mean((f) => f.pos[2])],
    normal: first2.normal,
    bounds,
    depth: mean((f) => f.depth),
    order: first2.order
  };
}
function byPlanes(flats) {
  const n = flats.length;
  const bySource = flats.map((_, i) => i).sort((i, j) => flats[i].order - flats[j].order);
  if (n < 2)
    return bySource;
  const first2 = flats[bySource[0]];
  if (first2.normal && bySource.every((i) => classify(first2, flats[i]) === ON_PLANE))
    return bySource;
  const base = flats.map((_, i) => i).sort((i, j) => farToNear(flats[i], flats[j]));
  const after = Array.from({ length: n }, () => []);
  const waiting = new Int32Array(n);
  for (let x = 0; x < n; x++) {
    for (let y = x + 1; y < n; y++) {
      const i = bySource[x];
      const j = bySource[y];
      if (!overlap(flats[i], flats[j]))
        continue;
      const rel = relation(flats[i], flats[j]);
      if (rel > 0) {
        after[i].push(j);
        waiting[j] = waiting[j] + 1;
      } else if (rel < 0) {
        after[j].push(i);
        waiting[i] = waiting[i] + 1;
      }
    }
  }
  const out = [];
  const done = new Uint8Array(n);
  let from = 0;
  while (out.length < n) {
    while (done[base[from]])
      from++;
    let pick = -1;
    for (let k = from; k < n; k++) {
      const i = base[k];
      if (!done[i] && waiting[i] === 0) {
        pick = i;
        break;
      }
    }
    if (pick < 0)
      pick = base[from];
    done[pick] = 1;
    out.push(pick);
    for (const j of after[pick])
      waiting[j] = waiting[j] - 1;
  }
  return out;
}
function onOneLevel(items, indices, view) {
  const flats = new Map(indices.map((i) => [i, describe(items[i], view)]));
  const things = /* @__PURE__ */ new Map();
  for (const i of indices) {
    const { of } = items[i];
    if (of !== null)
      things.set(of, [...things.get(of) ?? [], i]);
  }
  const units = [];
  for (const i of indices) {
    const { of } = items[i];
    const pieces = of === null ? void 0 : things.get(of);
    const first2 = pieces && flats.get(pieces[0]);
    if (!pieces || !first2?.normal || pieces.length === 1 || !pieces.every((k) => classify(first2, flats.get(k)) === ON_PLANE))
      units.push([i]);
    else if (i === pieces[0])
      units.push(pieces);
  }
  return byPlanes(units.map((unit) => unit.length === 1 ? flats.get(unit[0]) : asOne(unit.map((i) => flats.get(i))))).flatMap((u) => units[u]);
}
function drawOrder(items, view, rest = view) {
  const bySource = items.map((_, i) => i).sort((i, j) => items[i].order - items[j].order);
  const level = (i, j) => items[i].z - items[j].z || Number(items[i].fixed) - Number(items[j].fixed);
  const out = [];
  const all = [...bySource].sort(level);
  for (let from = 0; from < all.length; ) {
    let to = from + 1;
    while (to < all.length && level(all[from], all[to]) === 0)
      to++;
    out.push(...onOneLevel(items, all.slice(from, to), items[all[from]].fixed ? rest : view));
    from = to;
  }
  return out;
}

// packages/lang/dist/timeline/recipe.js
var SHUTTER = 0.25;
var BACKDROP_DEPTH = 1e9;
var THIN = 1e-6;
var clamp3 = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
function reachOf(layer) {
  let reach = 0;
  const stroke = layer.kind === "text" ? layer.text?.stroke : layer.stroke;
  if (stroke)
    reach += 2 * Math.abs(stroke.width);
  if (layer.shadow)
    reach += 1.5 * Math.abs(layer.shadow.blur) + Math.max(Math.abs(layer.shadow.x), Math.abs(layer.shadow.y));
  if (layer.kind === "text" && layer.text) {
    const lines = layer.text.text.split("\n");
    const longest = lines.reduce((m, l) => Math.max(m, l.length), 0);
    reach += Math.max(longest * (1.2 * Math.abs(layer.text.size) + Math.abs(layer.text.tracking)), lines.length * 1.2 * Math.abs(layer.text.size));
  }
  return reach;
}
function frameRecipe(tl, frame, index = layerIndex(tl)) {
  const scene = sceneAt(tl, frame);
  const { alive, opacity: opacityOf, stepped, clock, box: boxOf2, world } = layersAt(tl, frame, index, scene);
  const cam = cameraPose(tl, frame, frame, scene);
  const rest = cameraAtRest(tl);
  const backdrops = [];
  const placed = [];
  tl.layers.forEach((layer, order) => {
    if (layer.kind === "group" || !alive(layer))
      return;
    const tr = layer.tracks;
    const now = clock(layer, frame);
    let fill = layer.fill;
    if (tr.fillR || tr.fillG || tr.fillB || tr.fillA) {
      const base = layer.fill?.kind === "solid" ? layer.fill.color : [0, 0, 0, 1];
      fill = {
        kind: "solid",
        color: [evalTrack(tr.fillR, now, base[0]), evalTrack(tr.fillG, now, base[1]), evalTrack(tr.fillB, now, base[2]), evalTrack(tr.fillA, now, base[3])]
      };
    }
    if (layer.kind === "backdrop") {
      const m = identity();
      backdrops.push({
        id: layer.id,
        kind: "backdrop",
        opacity: opacityOf(layer),
        blend: layer.blend,
        shape: null,
        fill,
        stroke: null,
        shadow: null,
        trim: null,
        text: null,
        source: null,
        width: tl.width,
        height: tl.height,
        ax: 0,
        ay: 0,
        model: m,
        open: m,
        close: m,
        fixed: false,
        depth: BACKDROP_DEPTH
      });
      return;
    }
    const box = boxOf2(layer);
    const withAnchor = (t) => {
      const b = t === frame ? box : boxOf2(layer, t);
      const dx = -layer.anchorX * b.width;
      const dy = -layer.anchorY * b.height;
      const w = world(layer, t);
      let m = dx === 0 && dy === 0 ? w : multiply(w, translation(dx, dy, 0));
      const sx = box.width > THIN && b.width !== box.width ? b.width / box.width : 1;
      const sy = box.height > THIN && b.height !== box.height ? b.height / box.height : 1;
      if (sx !== 1 || sy !== 1)
        m = multiply(m, scaling(sx, sy, 1));
      return m;
    };
    const model = withAnchor(frame);
    const { width, height } = box;
    const { anchorX: ax, anchorY: ay, fixed, z, of } = layer;
    const depth = transformPoint(multiply(fixed ? rest.view : cam.view, world(layer, frame)), [0, 0, 0])[2];
    const blurred = layer.motionBlur && !stepped(layer);
    const item = { model, width, height, ax, ay, reach: reachOf(layer), depth, order, z, fixed, of };
    if (layer.text) {
      const extent = textExtent(layer.text);
      Object.assign(item, extent, { model: multiply(model, translation(-ax * extent.width, -ay * extent.height, 0)) });
    }
    placed.push({
      item,
      draw: {
        id: layer.id,
        kind: layer.kind,
        opacity: opacityOf(layer),
        blend: layer.blend,
        shape: box.shape,
        fill,
        stroke: layer.stroke,
        shadow: layer.shadow,
        trim: tr.trimStart || tr.trimEnd ? [clamp3(evalTrack(tr.trimStart, now, 0), 0, 1), clamp3(evalTrack(tr.trimEnd, now, 1), 0, 1)] : null,
        text: layer.text,
        source: layer.source,
        width,
        height,
        ax,
        ay,
        model,
        open: blurred ? withAnchor(frame - SHUTTER) : model,
        close: blurred ? withAnchor(frame + SHUTTER) : model,
        fixed,
        depth
      }
    });
  });
  const ordered = drawOrder(placed.map(({ item }) => item), cam.view, rest.view).map((i) => placed[i].draw);
  const f = finishTracks(tl, scene);
  const flash = evalTrack(f.flash, frame, 0);
  return {
    frame,
    width: tl.width,
    height: tl.height,
    layers: [...backdrops, ...ordered],
    camera: {
      viewProj: cam.viewProj,
      open: cameraPose(tl, frame - SHUTTER, frame, scene).viewProj,
      close: cameraPose(tl, frame + SHUTTER, frame, scene).viewProj,
      rest: rest.viewProj
    },
    finish: {
      exposure: evalTrack(f.exposure, frame, 0),
      contrast: evalTrack(f.contrast, frame, 1),
      saturation: evalTrack(f.saturation, frame, 1),
      temperature: evalTrack(f.temperature, frame, 0),
      vignette: evalTrack(f.vignette, frame, 0),
      grain: evalTrack(f.grain, frame, 0),
      rgbsplit: evalTrack(f.rgbsplit, frame, 0),
      flash,
      flashColor: flash === 0 ? [1, 1, 1] : [evalTrack(f.flashR, frame, 1), evalTrack(f.flashG, frame, 1), evalTrack(f.flashB, frame, 1)],
      seed: frame
    }
  };
}

// packages/lang/dist/timeline/canonical.js
function canonicalJson(value2) {
  if (value2 === null)
    return "null";
  switch (typeof value2) {
    case "number": {
      if (!Number.isFinite(value2))
        throw new Error(`canonicalJson: number is not finite (${value2})`);
      const r = Math.round(value2 * 1e6) / 1e6;
      return String(r === 0 ? 0 : r);
    }
    case "string":
      return JSON.stringify(value2);
    case "boolean":
      return value2 ? "true" : "false";
    case "object": {
      if (Array.isArray(value2))
        return "[" + value2.map((v) => v === void 0 ? "null" : canonicalJson(v)).join(",") + "]";
      const obj = value2;
      const parts = [];
      for (const key of Object.keys(obj).sort()) {
        const v = obj[key];
        if (v === void 0)
          continue;
        parts.push(JSON.stringify(key) + ":" + canonicalJson(v));
      }
      return "{" + parts.join(",") + "}";
    }
    default:
      throw new Error(`canonicalJson: cannot serialize a ${typeof value2}`);
  }
}

// packages/lang/dist/timeline/segments.js
var SEGMENT_SECONDS = 2;
function segmentRanges(tl) {
  const size2 = Math.max(1, Math.round(SEGMENT_SECONDS * tl.fps));
  const out = [];
  for (let start = 0, index = 0; start < tl.duration; start += size2, index++) {
    out.push({ index, start, end: Math.min(tl.duration, start + size2) });
  }
  return out;
}
var picture = (recipe) => ({ ...recipe, layers: recipe.layers.map((layer) => ({ ...layer, id: void 0 })) });
function segmentKey(tl, start, end, settings) {
  const frames2 = [];
  const index = layerIndex(tl);
  for (let f = start; f < end; f++)
    frames2.push(canonicalJson(picture(frameRecipe(tl, f, index))));
  return canonicalJson({ settings, width: tl.width, height: tl.height, fps: tl.fps }) + "[" + frames2.join(",") + "]";
}
function dirtySegments(prev, next) {
  const dirty = [];
  for (const seg of next) {
    const old = prev[seg.index];
    if (!old || old.hash !== seg.hash || old.start !== seg.start || old.end !== seg.end)
      dirty.push(seg.index);
  }
  return dirty;
}

// packages/lang/dist/diagnostics.js
var ALL_CODES = [
  "E101",
  // unexpected character
  "E102",
  // bad indentation
  "E103",
  // unterminated string
  "E110",
  // unexpected token
  "E111",
  // unknown statement
  "E201",
  // unknown name (image, palette colour, let)
  "E202",
  // unknown property
  "E203",
  // unknown easing
  "E204",
  // wrong unit
  "E205",
  // unknown mark or scene
  "E206",
  // duplicate name or ID
  "E208",
  // unknown font
  "E209",
  // value out of range
  "E210",
  // beats used without tempo
  "E211",
  // project needs a size and a frame rate
  "E212",
  // property does not apply to this element
  "E213",
  // path on the network
  "E301",
  // scene needs a duration
  "E302",
  // element extends past its scene
  "E303",
  // zero or negative duration
  "E304",
  // time before the start
  "E305",
  // overlapping animations of one property
  "W401",
  // unused let, image or palette colour
  "W404",
  // no scenes
  "W405"
  // file not found
];
function severityOf(code) {
  if (code.startsWith("E"))
    return "error";
  if (code.startsWith("W"))
    return "warning";
  return "info";
}
function diagnostic(code, file, span, message, extra = {}) {
  const d = {
    code,
    severity: severityOf(code),
    file,
    line: span.line,
    col: span.col,
    endLine: span.endLine,
    endCol: span.endCol,
    message
  };
  if (extra.suggestion !== void 0)
    d.suggestion = extra.suggestion;
  if (extra.fix !== void 0)
    d.fix = extra.fix;
  return d;
}
function correction(span, found, text2 = found?.suggestion ?? "") {
  if (found === void 0)
    return void 0;
  const { line, col, endLine, endCol } = span;
  return found.safe ? { suggestion: found.suggestion, fix: { line, col, endLine, endCol, text: text2 } } : { suggestion: found.suggestion };
}
function formatDiagnostic(d) {
  let out = `${d.code} ${d.file}:${d.line}:${d.col} ${d.message}`;
  if (d.suggestion !== void 0)
    out += ` \u2192 did you mean "${d.suggestion}"?`;
  if (d.fix !== void 0)
    out += ` fix: ${d.fix.line}:${d.fix.col}-${d.fix.endLine}:${d.fix.endCol}=${JSON.stringify(d.fix.text)}`;
  return out;
}

// packages/lang/dist/syntax/lexer.js
var MAX_NUMBER2 = 1e9;
var tooLarge = (n) => Math.abs(n) > MAX_NUMBER2;
var UNITS = /* @__PURE__ */ new Set(["%", "px", "deg", "db", "s", "ms", "f", "b", "bar"]);
var PUNCT = ":,=()+-";
var isDigit = (c) => c !== void 0 && c >= "0" && c <= "9";
var isLetter = (c) => c !== void 0 && (c >= "a" && c <= "z" || c >= "A" && c <= "Z");
var isNameStart = (c) => isLetter(c) || c === "_";
var isNameChar = (c) => isNameStart(c) || isDigit(c);
var isSpace = (c) => c === " " || c === "	";
function commentText(line, hash) {
  const rest = line.slice(hash + 1);
  return (rest.startsWith(" ") ? rest.slice(1) : rest).trimEnd();
}
function showChar(ch) {
  const code = ch.codePointAt(0) ?? 0;
  if (code < 32 || code >= 127 && code <= 160 || code === 65279 || code >= 55296 && code <= 57343) {
    return `U+${code.toString(16).toUpperCase().padStart(4, "0")}`;
  }
  return `"${ch}"`;
}
function quoteString(value2) {
  return `"${value2.replace(/\\/g, "\\\\").replace(/"/g, '\\"').replace(/\n/g, "\\n")}"`;
}
function lexLine(line, from, lineNo, report, out) {
  const len = line.length;
  let i = from;
  while (i < len) {
    const c = line[i];
    if (isSpace(c)) {
      i++;
      continue;
    }
    const start = i;
    const span = (end) => ({ line: lineNo, col: start + 1, endLine: lineNo, endCol: end + 1 });
    const stop = (code, end, message) => {
      report(code, span(end), message);
      out.push({ kind: "error", text: line.slice(start, end), span: span(end) });
    };
    if (c === "#") {
      if (isNameChar(line[i + 1])) {
        let j = i + 1;
        while (isNameChar(line[j]))
          j++;
        out.push({ kind: "hash", name: line.slice(i + 1, j), text: line.slice(i, j), span: span(j) });
        i = j;
        continue;
      }
      let end = len;
      while (isSpace(line[end - 1]))
        end--;
      out.push({ kind: "comment", comment: commentText(line, i), text: line.slice(i, end), span: span(end) });
      return;
    }
    if (c === '"') {
      let j = i + 1;
      let value2 = "";
      for (; ; ) {
        const ch2 = line[j];
        if (ch2 === void 0)
          return stop("E103", len, "unterminated string: the closing quote is missing");
        if (ch2 === '"')
          break;
        if (ch2 === "\\") {
          const escaped = line[j + 1];
          if (escaped === void 0)
            return stop("E103", len, "unterminated string: the closing quote is missing");
          if (escaped === '"' || escaped === "\\")
            value2 += escaped;
          else if (escaped === "n")
            value2 += "\n";
          else {
            report("E101", { line: lineNo, col: j + 1, endLine: lineNo, endCol: j + 3 }, `unknown escape "\\${escaped}" in a string: write "\\\\" for a backslash (the escapes are \\" \\\\ \\n)`);
            out.push({ kind: "error", text: line.slice(start, j + 2), span: span(j + 2) });
            return;
          }
          j += 2;
          continue;
        }
        value2 += ch2;
        j++;
      }
      out.push({ kind: "str", value: value2, text: line.slice(i, j + 1), span: span(j + 1) });
      i = j + 1;
      continue;
    }
    if (isNameStart(c)) {
      let j = i + 1;
      while (isNameChar(line[j]))
        j++;
      while (line[j] === "." && isNameStart(line[j + 1])) {
        j += 2;
        while (isNameChar(line[j]))
          j++;
      }
      const name2 = line.slice(i, j);
      out.push({ kind: "ident", name: name2, text: name2, span: span(j) });
      i = j;
      continue;
    }
    if (c === "-" && line[i + 1] === ">") {
      out.push({ kind: "punct", text: "->", span: span(i + 2) });
      i += 2;
      continue;
    }
    const signed = c === "+" || c === "-";
    const digitsAt = signed ? i + 1 : i;
    if (isDigit(line[digitsAt]) || line[digitsAt] === "." && isDigit(line[digitsAt + 1])) {
      let j = digitsAt;
      while (isDigit(line[j]))
        j++;
      let whole = true;
      if (line[j] === "." && isDigit(line[j + 1])) {
        whole = false;
        j++;
        while (isDigit(line[j]))
          j++;
      }
      if (!signed && whole && line[j] === "x" && isDigit(line[j + 1])) {
        let k2 = j + 1;
        while (isDigit(line[k2]))
          k2++;
        const w = Number(line.slice(i, j));
        const h = Number(line.slice(j + 1, k2));
        if (tooLarge(w) || tooLarge(h))
          return stop("E209", k2, "this size is too large");
        out.push({ kind: "size", w, h, text: line.slice(i, k2), span: span(k2) });
        i = k2;
        continue;
      }
      let k = j;
      if (line[k] === "%")
        k++;
      else
        while (isLetter(line[k]))
          k++;
      const unit = line.slice(j, k);
      if (unit !== "" && !UNITS.has(unit))
        return stop("E204", k, `unknown unit "${unit}" (the units are % px deg db s ms f b bar)`);
      const value2 = Number(line.slice(i, j)) || 0;
      if (tooLarge(value2))
        return stop("E209", k, `this number is too large: a number goes up to ${MAX_NUMBER2}`);
      out.push({ kind: "num", value: value2, unit, sign: signed ? c : "", text: line.slice(i, k), span: span(k) });
      i = k;
      continue;
    }
    if (c === "@" && isDigit(line[i + 1])) {
      let j = i + 1;
      while (isDigit(line[j]))
        j++;
      if (line[j] === ":") {
        let k = j + 1;
        while (isDigit(line[k]))
          k++;
        if (k === j + 1)
          return stop("E110", k, `"${line.slice(i, k)}" is not a position: write @BAR:BEAT or @BAR:BEAT.SIXTEENTH`);
        const token = { kind: "mpos", bar: Number(line.slice(i + 1, j)), beat: Number(line.slice(j + 1, k)), text: "", span: span(k) };
        if (line[k] === "." && isDigit(line[k + 1])) {
          let m = k + 1;
          while (isDigit(line[m]))
            m++;
          token.sixteenth = Number(line.slice(k + 1, m));
          k = m;
        }
        token.text = line.slice(i, k);
        token.span = span(k);
        if (tooLarge(token.bar) || tooLarge(token.beat) || tooLarge(token.sixteenth ?? 0))
          return stop("E209", k, "this position is too large");
        out.push(token);
        i = k;
        continue;
      }
      if (line[j] === "." && isDigit(line[j + 1])) {
        j++;
        while (isDigit(line[j]))
          j++;
      }
      const value2 = Number(line.slice(i + 1, j));
      if (tooLarge(value2))
        return stop("E209", j, "this frame rate is too large");
      out.push({ kind: "fps", value: value2, text: line.slice(i, j), span: span(j) });
      i = j;
      continue;
    }
    if (PUNCT.includes(c)) {
      out.push({ kind: "punct", text: c, span: span(i + 1) });
      i++;
      continue;
    }
    const ch = String.fromCodePoint(line.codePointAt(i) ?? 0);
    let hint = "";
    if (c === "'")
      hint = ": strings are written in double quotes";
    else if ("\u2018\u2019\u201C\u201D".includes(c))
      hint = ": use straight double quotes";
    return stop("E101", i + ch.length, `unexpected character ${showChar(ch)}${hint}`);
  }
}
function lex(text2, report) {
  const out = [];
  const lines = text2.split("\n");
  if (lines[lines.length - 1] === "")
    lines.pop();
  const widths = [0];
  const depth = () => widths[widths.length - 1];
  let waiting = [];
  const append = (tokens) => {
    for (const t of tokens)
      out.push(t);
  };
  const closeTo = (width, lineNo) => {
    while (depth() > width) {
      widths.pop();
      out.push({ kind: "dedent", text: "", span: { line: lineNo, col: 1, endLine: lineNo, endCol: 1 } });
    }
  };
  const flush = (width, lineNo) => {
    let blanks = [];
    for (const w of waiting) {
      if (w.width === null) {
        for (const t of w.tokens)
          blanks.push(t);
        continue;
      }
      closeTo(Math.max(w.width, width), w.line);
      append(blanks);
      append(w.tokens);
      blanks = [];
    }
    closeTo(width, lineNo);
    append(blanks);
    waiting = [];
  };
  let lastEnd = 0;
  for (let lineNo = 1; lineNo <= lines.length; lineNo++) {
    let line = lines[lineNo - 1];
    if (line.endsWith("\r"))
      line = line.slice(0, -1);
    const bom = lineNo === 1 && line.charCodeAt(0) === 65279 ? 1 : 0;
    let i = bom;
    let tab = -1;
    while (isSpace(line[i])) {
      if (line[i] === "	" && tab < 0)
        tab = i;
      i++;
    }
    const width = i - bom;
    let end = line.length;
    while (end > i && isSpace(line[end - 1]))
      end--;
    lastEnd = end;
    const at = (from, to) => ({ line: lineNo, col: from + 1, endLine: lineNo, endCol: to + 1 });
    const newline = { kind: "newline", text: "", span: at(end, end + 1) };
    if (i === line.length) {
      waiting.push({ width: null, line: lineNo, tokens: [{ kind: "blank", text: "", span: at(0, line.length) }, newline] });
      continue;
    }
    if (tab >= 0)
      report("E102", at(tab, tab + 1), "a tab in the indentation: indent with spaces");
    if (line[i] === "#") {
      const comment2 = { kind: "comment", comment: commentText(line, i), text: line.slice(i, end), span: at(i, end) };
      waiting.push({ width, line: lineNo, tokens: [comment2, newline] });
      continue;
    }
    if (width > depth()) {
      widths.push(width);
      out.push({ kind: "indent", text: "", span: at(bom, i) });
      for (const w of waiting)
        append(w.tokens);
      waiting = [];
    } else {
      flush(width, lineNo);
      if (depth() < width)
        out.push({ kind: "misdent", text: "", span: at(bom, i) });
    }
    lexLine(line, i, lineNo, report, out);
    out.push(newline);
  }
  const lastLine = Math.max(1, lines.length);
  flush(0, lastLine);
  out.push({ kind: "eof", text: "", span: { line: lastLine, col: lastEnd + 1, endLine: lastLine, endCol: lastEnd + 1 } });
  return out;
}

// packages/lang/dist/syntax/parse/cursor.js
var ABANDON_LINE = /* @__PURE__ */ Symbol("abandon line");
var isWord = (t, word) => t.kind === "ident" && t.name === word;
var isPunct = (t, text2) => t.kind === "punct" && t.text === text2;
var join = (a, b) => ({ line: a.line, col: a.col, endLine: b.endLine, endCol: b.endCol });
function describe2(t) {
  switch (t.kind) {
    case "newline":
    case "eof":
    case "comment":
    case "blank":
    case "indent":
    case "dedent":
      return "the end of the line";
    case "error":
      return "text that cannot be read";
    case "str":
      return t.text;
    default:
      return `"${t.text}"`;
  }
}
var Cursor = class {
  diagnostics = [];
  fileName;
  tokens;
  pos = 0;
  /** The colon that ended the header being parsed, if the line opens a block. */
  colon = null;
  /** Lines that already have a diagnostic. */
  flagged = /* @__PURE__ */ new Set();
  /** Records a problem, unless its line already has one. */
  report = (code, span, message, extra) => {
    if (this.flagged.has(span.line))
      return;
    this.flagged.add(span.line);
    this.diagnostics.push(diagnostic(code, this.fileName, span, message, extra));
  };
  constructor(text2, fileName) {
    this.fileName = fileName;
    this.tokens = lex(text2, this.report);
  }
  // ---- tokens ----
  get tok() {
    return this.tokens[this.pos];
  }
  /** The token `n` places ahead; the last token (eof) when that is past the end. */
  peek(n) {
    return this.tokens[Math.min(this.pos + n, this.tokens.length - 1)];
  }
  /** The span of the token just consumed. */
  prevSpan() {
    return this.tokens[this.pos - 1].span;
  }
  /** True when the token `n` places ahead is the last thing on the line that is not a comment. */
  endsLine(n) {
    const k = this.peek(n).kind;
    return k === "comment" || k === "newline" || k === "eof";
  }
  // ---- errors ----
  /** Reports a problem and abandons the line. */
  fail(span, message, code = "E110", extra) {
    this.report(code, span, message, extra);
    throw ABANDON_LINE;
  }
  expected(what2) {
    const t = this.tok;
    return this.fail(t.span, `expected ${what2}, found ${describe2(t)}`);
  }
  /**
   * Reports `#my-card` where an ID could stand: a hyphen ends a name in this
   * language, so it reads as the ID `#my` and something after it. Does nothing
   * when that is not what the line has.
   */
  hyphenatedId(t, blockHeader) {
    let text2 = t.text;
    let end = t.span.endCol;
    let n = 1;
    for (let next = this.peek(n); next.span.line === t.span.line && next.span.col === end && "text" in next && /^[\w-]+$/.test(next.text); next = this.peek(++n)) {
      text2 += next.text;
      end = next.span.endCol;
    }
    const colon = blockHeader && isPunct(this.peek(n), ":") && this.endsLine(n + 1) ? this.peek(n) : null;
    if (n === 1 || colon === null && !this.endsLine(n))
      return;
    const id = text2.replace(/-+/g, "_").replace(/_$/, "");
    this.fail({ ...t.span, endCol: end }, `an ID has letters, digits and "_" only: "${text2}" has a hyphen`, "E110", {
      suggestion: id,
      fix: { line: t.span.line, col: t.span.col, endLine: t.span.line, endCol: colon === null ? end : colon.span.endCol, text: colon === null ? id : `:  ${id}` }
    });
  }
  /**
   * A `#word` where the statement could have ended, with more text after it.
   * Either it is an ID written before the colon of a block header, or it is a
   * comment that lacks its space; both have a fix that cannot change what the
   * line means.
   */
  strayHash(t, blockHeader) {
    this.hyphenatedId(t, blockHeader);
    const colon = this.peek(1);
    if (blockHeader && isPunct(colon, ":") && this.endsLine(2)) {
      return this.fail(t.span, `the ID goes after the colon: write ":  ${t.text}"`, "E110", {
        fix: { line: t.span.line, col: t.span.col, endLine: t.span.line, endCol: colon.span.endCol, text: `:  ${t.text}` }
      });
    }
    const at = t.span.col + 1;
    return this.fail(t.span, `unexpected "${t.text}": an ID goes at the very end of a line, and a comment needs a space after "#"`, "E110", {
      fix: { line: t.span.line, col: at, endLine: t.span.line, endCol: at, text: " " }
    });
  }
  once(t, existing) {
    if (existing !== void 0)
      this.fail(t.span, `"${t.text}" is given twice`);
  }
  only(t, allowed, where2) {
    if (!allowed)
      this.fail(t.span, `"${t.name}" is only allowed ${where2}`);
  }
  // ---- the end of a statement ----
  /**
   * Ends a statement: an optional `#id`, an optional comment, then the end of
   * the line. Anything else is a token the grammar had no place for.
   */
  finish(stmt, first2) {
    let last = this.prevSpan();
    let t = this.tok;
    if (t.kind === "hash") {
      if (!this.endsLine(1))
        this.strayHash(t, stmt.kind === "scene" || stmt.kind === "element");
      stmt.id = t.name;
      stmt.idSpan = t.span;
      last = t.span;
      this.pos++;
      t = this.tok;
    }
    if (t.kind === "comment") {
      stmt.comment = t.comment;
      this.pos++;
      t = this.tok;
    }
    if (t.kind !== "newline" && t.kind !== "eof")
      this.fail(t.span, `unexpected ${describe2(t)}`);
    if (t.kind === "newline")
      this.pos++;
    stmt.span = join(first2.span, last);
    return stmt;
  }
  /** Takes the colon of a block header, if there is one. */
  blockColon() {
    if (isPunct(this.tok, ":")) {
      this.colon = this.tok;
      this.pos++;
    }
  }
};

// packages/lang/dist/compile/names.js
function editDistance(a, b) {
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++) {
      row.push(Math.min(prev[j] + 1, row[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)));
    }
    prev = row;
  }
  return prev[b.length];
}
function nearest(word, candidates) {
  let best;
  let bestDistance = Math.min(word.length <= 4 ? 1 : 2, word.length - 1) + 1;
  for (const candidate of candidates) {
    if (Math.abs(candidate.length - word.length) > bestDistance)
      continue;
    const d = editDistance(word, candidate);
    if (d < bestDistance || d === bestDistance && best !== void 0 && candidate.startsWith(word) && !best.startsWith(word)) {
      best = candidate;
      bestDistance = d;
    }
  }
  return best;
}
function swapped(a, b) {
  if (a.length !== b.length)
    return false;
  let i = 0;
  while (i < a.length && a[i] === b[i])
    i++;
  return i + 1 < a.length && a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2);
}
function differInKind(word, candidate) {
  const digits = (s) => s.replace(/\D/g, "");
  if (digits(word) !== digits(candidate))
    return true;
  return (/[xyz]$/i.test(word) || /[XYZ]$/.test(candidate)) && word.at(-1) !== candidate.at(-1);
}
function suggest(word, candidates) {
  const names = [...new Set(candidates)];
  const lower = word.toLowerCase();
  const same2 = names.filter((name2) => name2.toLowerCase() === lower);
  if (same2.length > 0)
    return { suggestion: same2[0], safe: same2.length === 1 };
  const suggestion = nearest(word, names);
  if (suggestion === void 0)
    return void 0;
  const slips = names.filter((name2) => Math.abs(name2.length - word.length) <= 1 && (swapped(word, name2) || editDistance(word, name2) === 1));
  return { suggestion, safe: slips.length === 1 && slips[0] === suggestion && !differInKind(word, suggestion) };
}

// packages/lang/dist/syntax/parse/values.js
var RESERVED = /* @__PURE__ */ new Set(["at", "for", "over", "ease"]);
var isHexColor = (digits) => /^[0-9a-fA-F]+$/.test(digits) && (digits.length === 3 || digits.length === 6 || digits.length === 8);
var num = (t) => ({ kind: "num", value: t.value, unit: t.unit, span: t.span });
var ident = (t) => ({ kind: "ident", name: t.name, span: t.span });
var Values = class extends Cursor {
  /** One or more values in a row: `50% 42%`. Stops at the first token that cannot be a value. */
  tuple(what2) {
    const values = [];
    for (; ; ) {
      const t = this.tok;
      if (t.kind === "hash" && values.length > 0) {
        if (this.endsLine(1))
          break;
        if (!isHexColor(t.name))
          this.strayHash(t, false);
      }
      if (!this.startsValue(t))
        break;
      values.push(this.value(what2));
    }
    if (values.length === 0)
      this.expected(what2);
    return values;
  }
  startsValue(t) {
    switch (t.kind) {
      case "num":
      case "str":
      case "size":
      case "fps":
      case "mpos":
      case "hash":
        return true;
      case "ident":
        return !RESERVED.has(t.name);
      default:
        return false;
    }
  }
  value(what2) {
    const t = this.tok;
    switch (t.kind) {
      case "num":
        this.pos++;
        return num(t);
      case "str":
        this.pos++;
        return { kind: "str", value: t.value, span: t.span };
      case "size":
        this.pos++;
        return { kind: "size", w: t.w, h: t.h, span: t.span };
      case "fps":
        this.pos++;
        return { kind: "fps", value: t.value, span: t.span };
      case "mpos": {
        this.pos++;
        const value2 = { kind: "mpos", bar: t.bar, beat: t.beat, span: t.span };
        if (t.sixteenth !== void 0)
          value2.sixteenth = t.sixteenth;
        return value2;
      }
      case "hash":
        return this.hexColor(t);
      case "ident":
        if (RESERVED.has(t.name))
          break;
        if ((t.name === "linear" || t.name === "radial") && isPunct(this.peek(1), "("))
          return this.gradient(t, t.name);
        this.pos++;
        return ident(t);
    }
    return this.expected(what2);
  }
  /** A `#word` read as a colour. */
  hexColor(t) {
    if (!isHexColor(t.name))
      this.fail(t.span, `"${t.text}" is not a colour: write #rgb, #rrggbb or #rrggbbaa`);
    this.pos++;
    return { kind: "color", hex: t.name, span: t.span };
  }
  /** A solid colour: hex or a name. */
  color(what2) {
    const t = this.tok;
    if (t.kind === "hash")
      return this.hexColor(t);
    if (t.kind === "ident" && !RESERVED.has(t.name)) {
      this.pos++;
      return ident(t);
    }
    return this.expected(what2);
  }
  /** `linear(C1, C2, …, ANGLE)` or `radial(C1, C2, …)`, from the function name on. */
  gradient(fn, paint2) {
    this.pos += 2;
    const value2 = { kind: "paint", paint: paint2, stops: [], span: fn.span };
    for (; ; ) {
      const t = this.tok;
      if (t.kind === "num") {
        if (paint2 === "radial")
          this.fail(t.span, "radial() takes colours only");
        if (!isPunct(this.peek(1), ")"))
          this.fail(t.span, "the angle of linear() goes last, after the colours");
        if (t.unit !== "" && t.unit !== "deg")
          this.fail(t.span, `the angle of linear() is in degrees, not "${t.unit}"`, "E204");
        value2.angle = t.value;
        this.pos++;
      } else {
        value2.stops.push(this.color("a colour"));
      }
      if (isPunct(this.tok, ")")) {
        this.pos++;
        break;
      }
      if (!isPunct(this.tok, ","))
        this.expected('"," or ")"');
      this.pos++;
    }
    value2.span = join(fn.span, this.prevSpan());
    if (value2.stops.length < 2)
      this.fail(value2.span, `${paint2}() needs at least two colours`);
    return value2;
  }
  /** A number, or a name that stands for one. */
  scalar(what2) {
    const t = this.tok;
    if (t.kind === "num") {
      this.pos++;
      return num(t);
    }
    if (t.kind === "ident" && !RESERVED.has(t.name)) {
      this.pos++;
      return ident(t);
    }
    return this.expected(what2);
  }
  string(what2) {
    const t = this.tok;
    if (t.kind !== "str")
      return this.expected(what2);
    this.pos++;
    return { kind: "str", value: t.value, span: t.span };
  }
  /** A name being declared: one word, no dots (a dot reads as `scene.start`), not a clause keyword. */
  name(what2) {
    const t = this.tok;
    if (t.kind !== "ident")
      return this.expected(what2);
    if (RESERVED.has(t.name))
      this.fail(t.span, `"${t.name}" is a keyword and cannot be used as a name`);
    if (t.name.includes("."))
      this.fail(t.span, `a name cannot contain a dot: "${t.name}"`);
    this.pos++;
    return { name: t.name, span: t.span };
  }
  /** A name being used where only a name will do. */
  nameValue(what2) {
    const t = this.tok;
    if (t.kind !== "ident" || RESERVED.has(t.name))
      return this.expected(what2);
    this.pos++;
    return ident(t);
  }
  /** A point in time: a time, a position or a name, then an optional `+DUR` or `-DUR`. */
  time(what2) {
    const t = this.tok;
    let base;
    if (t.kind === "num")
      base = num(t);
    else if (t.kind === "mpos")
      base = t.sixteenth === void 0 ? { kind: "mpos", bar: t.bar, beat: t.beat, span: t.span } : { kind: "mpos", bar: t.bar, beat: t.beat, sixteenth: t.sixteenth, span: t.span };
    else if (t.kind === "ident" && !RESERVED.has(t.name))
      base = ident(t);
    else
      return this.expected(what2);
    this.pos++;
    const expr = { base, span: t.span };
    const op = this.tok;
    if (op.kind === "num" && op.sign !== "") {
      this.pos++;
      expr.offset = { sign: op.sign, value: { kind: "num", value: Math.abs(op.value), unit: op.unit, span: { ...op.span, col: op.span.col + 1 } } };
    } else if (op.kind === "punct" && (op.text === "+" || op.text === "-")) {
      this.pos++;
      expr.offset = { sign: op.text, value: this.scalar(`a duration after "${op.text}"`) };
    }
    expr.span = join(t.span, this.prevSpan());
    return expr;
  }
};

// packages/lang/dist/syntax/parse/elements.js
var ELEMENTS = new Map([
  ["group", []],
  ["rect", ["a width", "a height"]],
  ["ellipse", ["a width", "a height"]],
  ["poly", ["a number of sides", "a radius"]],
  ["star", ["a number of points", "an outer radius", "an inner radius"]],
  ["line", ["x1", "y1", "x2", "y2"]],
  ["path", ["the path data in quotes"]],
  ["text", ["the text in quotes"]],
  ["image", ["the name of an image"]]
].map(([kind, args]) => [kind, { kind, args }]));
var PROPERTIES = /* @__PURE__ */ new Set([
  "pos",
  "scale",
  "rotate",
  "tilt",
  "opacity",
  "anchor",
  "blend",
  "blur",
  "fill",
  "stroke",
  "dash",
  "trim",
  "size",
  "radius",
  "shadow",
  "font",
  "weight",
  "color",
  "align",
  "tracking",
  "look",
  "zoom",
  "orbit",
  "roll",
  "exposure",
  "contrast",
  "saturation",
  "temperature",
  "vignette",
  "grain",
  "rgbsplit"
]);
var Elements = class extends Values {
  element(first2, kind, args) {
    this.pos++;
    const stmt = { kind: "element", element: kind, args: [], body: [], span: first2.span };
    if (kind === "text" || kind === "path") {
      const t = this.tok;
      if (t.kind === "str") {
        stmt.args.push({ kind: "str", value: t.value, span: t.span });
        this.pos++;
      } else
        stmt.args.push(this.nameValue(args[0]));
    } else if (kind === "image") {
      stmt.args.push(this.nameValue(args[0]));
    } else {
      for (const what2 of args)
        stmt.args.push(this.scalar(what2));
    }
    for (; ; ) {
      const t = this.tok;
      if (kind === "rect" && isWord(t, "radius")) {
        this.once(t, stmt.radius);
        this.pos++;
        stmt.radius = this.scalar('a corner radius after "radius"');
      } else if (isWord(t, "at")) {
        this.once(t, stmt.at);
        this.pos++;
        stmt.at = this.time('a time after "at"');
      } else if (isWord(t, "for")) {
        this.once(t, stmt.duration);
        this.pos++;
        stmt.duration = this.scalar('a duration after "for"');
      } else
        break;
    }
    this.blockColon();
    return this.finish(stmt, first2);
  }
  prop(first2) {
    this.pos++;
    const chain = { start: this.tuple(`a value for "${first2.name}"`), steps: [] };
    for (; ; ) {
      const arrow = this.tok;
      if (!isPunct(arrow, "->"))
        break;
      this.pos++;
      const step = { values: this.tuple('a value after "->"'), span: arrow.span };
      for (; ; ) {
        const t2 = this.tok;
        if (isWord(t2, "ease")) {
          this.once(t2, step.ease);
          this.pos++;
          const name2 = this.tok;
          if (name2.kind !== "ident" || RESERVED.has(name2.name))
            return this.expected('the name of an easing after "ease"');
          step.ease = name2.name;
          step.easeSpan = name2.span;
          this.pos++;
        } else if (isWord(t2, "over")) {
          this.once(t2, step.over);
          this.pos++;
          step.over = this.scalar('a duration after "over"');
        } else
          break;
      }
      step.span = join(arrow.span, this.prevSpan());
      chain.steps.push(step);
    }
    const t = this.tok;
    if (isWord(t, "at")) {
      this.pos++;
      chain.at = this.time('a time after "at"');
    } else if (isWord(t, "ease") || isWord(t, "over")) {
      this.fail(t.span, `"${t.text}" shapes a "->" step, and there is none before it`);
    }
    return this.finish({ kind: "prop", name: first2.name, nameSpan: first2.span, chain, span: first2.span }, first2);
  }
  flash(first2) {
    this.pos++;
    const stmt = { kind: "flash", color: this.color("a colour"), duration: this.scalar("a duration"), span: first2.span };
    if (isWord(this.tok, "at")) {
      this.pos++;
      stmt.at = this.time('a time after "at"');
    }
    return this.finish(stmt, first2);
  }
};

// packages/lang/dist/syntax/parse/statements.js
var KEYWORDS = [
  "project",
  "palette",
  "tempo",
  "music",
  "image",
  "let",
  "mark",
  "lens",
  "bg",
  "scene",
  "note",
  "flash",
  ...[...ELEMENTS.keys()].filter((k) => k !== "image"),
  ...PROPERTIES
];
var Statements = class extends Elements {
  statement(context) {
    const t = this.tok;
    if (t.kind === "blank") {
      this.pos += 2;
      return { kind: "blank", span: t.span };
    }
    if (t.kind === "comment") {
      this.pos += 2;
      return { kind: "comment", text: t.comment, span: t.span };
    }
    if (t.kind !== "ident")
      return this.fail(t.span, `unexpected ${describe2(t)}: a statement starts with a word`);
    const lost = context === "lost";
    const atTop = context === "top" || lost;
    const inSceneOrTop = context !== "group" && context !== "leaf";
    switch (t.name) {
      case "project":
        this.only(t, atTop, "at the top level");
        return this.project(t);
      case "palette":
        this.only(t, atTop, "at the top level");
        return this.palette(t);
      case "tempo":
        this.only(t, atTop, "at the top level");
        return this.tempo(t);
      case "music":
        this.only(t, atTop, "at the top level");
        return this.music(t);
      case "let":
        this.only(t, atTop, "at the top level");
        return this.letDecl(t);
      case "mark":
        this.only(t, atTop, "at the top level");
        return this.mark(t);
      case "lens":
        this.only(t, atTop, "at the top level");
        return this.lens(t);
      case "scene":
        this.only(t, atTop, "at the top level: a scene cannot be inside a block");
        return this.scene(t);
      case "note":
        this.only(t, context === "scene" || lost, "directly inside a scene");
        return this.note(t);
      case "bg":
        this.only(t, inSceneOrTop, "at the top level or directly inside a scene");
        return this.bg(t);
      case "flash":
        this.only(t, inSceneOrTop, "at the top level or directly inside a scene");
        return this.flash(t);
      case "image":
        if (isPunct(this.peek(2), "=")) {
          if (!atTop)
            this.fail(t.span, "an image is declared at the top level, not inside a block");
          return this.imageDecl(t);
        }
        break;
    }
    const element2 = ELEMENTS.get(t.name);
    if (element2 !== void 0) {
      if (context === "leaf")
        this.fail(t.span, "only a group can contain other elements");
      return this.element(t, element2.kind, element2.args);
    }
    if (!PROPERTIES.has(t.name) && (context === "top" || this.opensBlock())) {
      return this.fail(t.span, `unknown statement "${t.name}"`, "E111", correction(t.span, suggest(t.name, KEYWORDS)));
    }
    return this.prop(t);
  }
  /** True when the rest of the line ends with a colon, before any ID and comment. */
  opensBlock() {
    let last;
    for (let i = this.pos; i < this.tokens.length; i++) {
      const t = this.tokens[i];
      if (t.kind === "comment" || t.kind === "newline" || t.kind === "eof")
        break;
      if (t.kind === "hash" && this.endsLine(i + 1 - this.pos))
        break;
      last = t;
    }
    return last !== void 0 && isPunct(last, ":");
  }
  project(first2) {
    this.pos++;
    const stmt = { kind: "project", name: this.string("the project name in quotes"), span: first2.span };
    for (; ; ) {
      const t = this.tok;
      if (t.kind === "size") {
        if (stmt.size !== void 0)
          this.fail(t.span, "the size is given twice");
        stmt.size = { kind: "size", w: t.w, h: t.h, span: t.span };
      } else if (t.kind === "fps") {
        if (stmt.fps !== void 0)
          this.fail(t.span, "the frame rate is given twice");
        stmt.fps = { kind: "fps", value: t.value, span: t.span };
      } else
        break;
      this.pos++;
    }
    return this.finish(stmt, first2);
  }
  palette(first2) {
    this.pos++;
    const stmt = { kind: "palette", entries: [], span: first2.span };
    for (; ; ) {
      const name2 = this.name("a colour name");
      stmt.entries.push({ name: name2.name, nameSpan: name2.span, color: this.color(`a colour for "${name2.name}"`) });
      if (!isPunct(this.tok, ","))
        break;
      this.pos++;
    }
    return this.finish(stmt, first2);
  }
  tempo(first2) {
    this.pos++;
    const stmt = { kind: "tempo", bpm: this.scalar("a tempo in beats per minute"), span: first2.span };
    if (isWord(this.tok, "offset")) {
      this.pos++;
      stmt.offset = this.time('a time after "offset"');
    }
    return this.finish(stmt, first2);
  }
  music(first2) {
    this.pos++;
    const stmt = { kind: "music", path: this.string("the path of the music file in quotes"), span: first2.span };
    for (; ; ) {
      const t = this.tok;
      if (isWord(t, "from")) {
        this.once(t, stmt.from);
        this.pos++;
        stmt.from = this.time('a time after "from"');
      } else if (isWord(t, "gain")) {
        this.once(t, stmt.gain);
        this.pos++;
        stmt.gain = this.scalar('a gain after "gain"');
      } else
        break;
    }
    return this.finish(stmt, first2);
  }
  imageDecl(first2) {
    this.pos++;
    const name2 = this.name("a name for the image");
    this.pos++;
    return this.finish({ kind: "imageDecl", name: name2.name, nameSpan: name2.span, path: this.string("the path of the image in quotes"), span: first2.span }, first2);
  }
  letDecl(first2) {
    this.pos++;
    const name2 = this.name('a name after "let"');
    if (!isPunct(this.tok, "="))
      this.expected(`"=" after "${name2.name}"`);
    this.pos++;
    return this.finish({ kind: "let", name: name2.name, nameSpan: name2.span, value: this.value(`a value for "${name2.name}"`), span: first2.span }, first2);
  }
  mark(first2) {
    this.pos++;
    const name2 = this.name("a name for the mark");
    if (!isWord(this.tok, "at"))
      this.expected(`"at" after "${name2.name}"`);
    this.pos++;
    return this.finish({ kind: "mark", name: name2.name, nameSpan: name2.span, at: this.time('a time after "at"'), span: first2.span }, first2);
  }
  lens(first2) {
    this.pos++;
    return this.finish({ kind: "lens", value: this.scalar("a focal length"), span: first2.span }, first2);
  }
  bg(first2) {
    this.pos++;
    const paint2 = this.value("a colour or a gradient");
    if (paint2.kind !== "color" && paint2.kind !== "ident" && paint2.kind !== "paint")
      this.fail(paint2.span, "expected a colour or a gradient");
    return this.finish({ kind: "bg", paint: paint2, span: first2.span }, first2);
  }
  scene(first2) {
    this.pos++;
    const name2 = this.name("a scene name");
    const stmt = { kind: "scene", name: name2.name, nameSpan: name2.span, body: [], span: first2.span };
    for (; ; ) {
      const t = this.tok;
      if (isWord(t, "for")) {
        this.once(t, stmt.duration);
        this.pos++;
        stmt.duration = this.scalar('a duration after "for"');
      } else if (isWord(t, "origin")) {
        this.once(t, stmt.origin);
        this.pos++;
        stmt.origin = [this.scalar('the X of the origin ("origin X Y Z")'), this.scalar('the Y of the origin ("origin X Y Z")'), this.scalar('the Z of the origin ("origin X Y Z")')];
      } else if (isWord(t, "intent")) {
        this.once(t, stmt.intent);
        this.pos++;
        stmt.intent = this.string("the intent in quotes");
      } else
        break;
    }
    this.blockColon();
    return this.finish(stmt, first2);
  }
  note(first2) {
    this.pos++;
    return this.finish({ kind: "note", text: this.string("the note in quotes"), span: first2.span }, first2);
  }
};

// packages/lang/dist/syntax/parser.js
var MAX_DEPTH = 32;
var Parser = class extends Statements {
  file() {
    const file = { kind: "file", body: [] };
    const stack = [{ body: file.body, context: "top" }];
    let prev = null;
    let troubled = false;
    let misdented = false;
    let emptyBlock = null;
    for (; ; ) {
      const t = this.tok;
      if (t.kind === "eof")
        break;
      if (t.kind === "indent") {
        this.pos++;
        let frame2 = this.open(prev, t, troubled);
        if (frame2.context === "group" && stack.filter((f) => f.context === "group").length >= MAX_DEPTH) {
          if (!troubled)
            this.report("E209", prev.stmt.span, `groups can be nested ${MAX_DEPTH} deep at most`);
          troubled = true;
          frame2 = { body: [], context: "lost" };
        }
        stack.push(frame2);
        prev = null;
        continue;
      }
      if (t.kind === "dedent") {
        this.pos++;
        if (stack.length > 1)
          stack.pop();
        prev = null;
        continue;
      }
      if (t.kind === "misdent") {
        this.pos++;
        if (!troubled)
          this.report("E102", t.span, "this indentation matches no enclosing block");
        misdented = true;
        continue;
      }
      const frame = stack[stack.length - 1];
      const statement = t.kind !== "blank" && t.kind !== "comment";
      if (statement && stack.length === 1 && !misdented)
        troubled = false;
      misdented = false;
      prev = this.line(frame.context);
      if (prev.stmt !== null)
        frame.body.push(prev.stmt);
      const flagged = this.flagged.has(t.span.line);
      if (statement && emptyBlock !== null) {
        if (!flagged) {
          this.report("E102", emptyBlock.span, 'nothing is indented under this ":"');
          troubled = true;
        }
        emptyBlock = null;
      }
      if (flagged)
        troubled = true;
      if (prev.colon !== null && this.tok.kind !== "indent")
        emptyBlock = prev.colon;
    }
    if (emptyBlock !== null)
      this.report("E102", emptyBlock.span, 'nothing is indented under this ":"');
    this.diagnostics.sort((a, b) => a.line - b.line || a.col - b.col);
    return file;
  }
  /** Decides where the lines of a block that is opening go. `quiet` holds back the complaint about an indent nothing asked for. */
  open(prev, indent, quiet) {
    const lost = { body: [], context: "lost" };
    if (prev === null) {
      if (!quiet)
        this.report("E102", indent.span, "unexpected indent: the first line of a file is not indented");
      return lost;
    }
    const stmt = prev.stmt;
    if (stmt === null)
      return lost;
    if (prev.colon === null) {
      if (quiet)
        return lost;
      this.report("E102", indent.span, 'unexpected indent: the line above does not end with ":"');
    }
    if (stmt.kind === "scene")
      return { body: stmt.body, context: "scene" };
    if (stmt.kind === "element")
      return { body: stmt.body, context: stmt.element === "group" ? "group" : "leaf" };
    return lost;
  }
  /** Parses one line. A line that cannot be parsed has been reported and is skipped. */
  line(context) {
    this.colon = null;
    try {
      const stmt = this.statement(context);
      return { stmt, colon: this.colon };
    } catch (err) {
      if (err !== ABANDON_LINE)
        throw err;
      while (this.tok.kind !== "newline" && this.tok.kind !== "eof")
        this.pos++;
      if (this.tok.kind === "newline")
        this.pos++;
      return { stmt: null, colon: null };
    }
  }
};
function parse(text2, file) {
  const parser = new Parser(text2, file);
  const ast = parser.file();
  return { ast, diagnostics: parser.diagnostics };
}

// packages/lang/dist/compile/units.js
var BEATS_PER_BAR = 4;
var SIXTEENTHS_PER_BEAT = 4;
function tidy(n) {
  const scaled = n * 1e6;
  if (!Number.isFinite(scaled))
    return n;
  const rounded2 = Math.round(scaled) / 1e6;
  return rounded2 === 0 ? 0 : rounded2;
}
function durationFrames(value2, unit, base) {
  switch (unit) {
    case "s":
      return value2 * base.fps;
    case "ms":
      return value2 * base.fps / 1e3;
    case "f":
      return value2;
    case "b":
    case "bar": {
      if (base.tempo === null)
        return "tempo";
      const beats = unit === "bar" ? value2 * BEATS_PER_BAR : value2;
      return beats * 60 * base.fps / base.tempo.bpm;
    }
    case "":
      return value2 === 0 ? 0 : "unit";
    default:
      return "unit";
  }
}
function positionFrames(pos, base) {
  const sixteenth = pos.sixteenth ?? 1;
  if (!(pos.bar >= 1) || !(pos.beat >= 1 && pos.beat <= BEATS_PER_BAR) || !(sixteenth >= 1 && sixteenth <= SIXTEENTHS_PER_BEAT))
    return "range";
  if (base.tempo === null)
    return "tempo";
  const beats = (pos.bar - 1) * BEATS_PER_BAR + (pos.beat - 1) + (sixteenth - 1) / SIXTEENTHS_PER_BEAT;
  return base.tempo.offset * base.fps + beats * 60 * base.fps / base.tempo.bpm;
}
function hundredth(value2) {
  if (!Number.isFinite(value2))
    return value2 / 100;
  const text2 = String(value2);
  const exp = /^(.*)e([+-]\d+)$/.exec(text2);
  const shifted = Number(exp ? `${exp[1]}e${Number(exp[2]) - 2}` : `${text2}e-2`);
  return Number.isFinite(shifted) ? shifted : value2 / 100;
}
function convert(value2, unit, kind, frame) {
  switch (kind) {
    case "percent":
      return unit === "%" ? hundredth(value2) : unit === "" ? value2 : void 0;
    case "length":
      return unit === "px" || unit === "" ? value2 : void 0;
    case "lengthX":
    case "lengthY":
      if (unit === "px" || unit === "")
        return value2;
      return unit === "%" ? tidy(value2 * (kind === "lengthX" ? frame.width : frame.height) / 100) : void 0;
    case "angle":
      return unit === "deg" || unit === "" ? value2 : void 0;
    case "number":
      return unit === "" ? value2 : void 0;
    case "gain":
      return unit === "db" || unit === "" ? value2 : void 0;
  }
}
function describeKind(kind) {
  switch (kind) {
    case "percent":
      return 'a percent ("50%") or a ratio ("0.5")';
    case "length":
      return "pixels";
    case "lengthX":
      return "pixels or a percent of the frame's width";
    case "lengthY":
      return "pixels or a percent of the frame's height";
    case "angle":
      return "degrees";
    case "number":
      return "a plain number";
    case "gain":
      return "decibels";
  }
}
var COLOR_NAMES = {
  white: [1, 1, 1, 1],
  black: [0, 0, 0, 1],
  red: [1, 0, 0, 1],
  green: [0, 1, 0, 1],
  blue: [0, 0, 1, 1],
  yellow: [1, 1, 0, 1],
  cyan: [0, 1, 1, 1],
  magenta: [1, 0, 1, 1]
};
function namedColor(name2) {
  const color = Object.hasOwn(COLOR_NAMES, name2) ? COLOR_NAMES[name2] : void 0;
  return color === void 0 ? void 0 : [color[0], color[1], color[2], color[3]];
}
function hexColor(hex2) {
  if (!/^[0-9a-fA-F]+$/.test(hex2))
    return void 0;
  const byte = (i) => parseInt(hex2.slice(i, i + 2), 16) / 255;
  const nibble = (i) => parseInt(hex2[i], 16) * 17 / 255;
  if (hex2.length === 3)
    return [nibble(0), nibble(1), nibble(2), 1];
  if (hex2.length === 6)
    return [byte(0), byte(2), byte(4), 1];
  if (hex2.length === 8)
    return [byte(0), byte(2), byte(4), byte(6)];
  return void 0;
}

// packages/lang/dist/compile/properties.js
var SHAPE_KINDS = ["rect", "ellipse", "poly", "star", "line", "path"];
var DRAWN = [...SHAPE_KINDS, "text", "image"];
var EVERY = ["group", ...DRAWN];
var BLEND_MODES = ["normal", "add", "screen", "multiply"];
var ALIGNMENTS = ["left", "center", "right"];
var NOT_NEGATIVE = { range: [0, Infinity], rangeText: "zero or more" };
var WHOLE = { range: [0, 1], rangeText: "between 0% and 100%" };
var SCALE = { range: [-1e6, 1e6], rangeText: "between -100000000% and 100000000%" };
function element(name2, elements, usage, slots, extra = {}) {
  return { name: name2, scope: "element", elements, usage, slots, min: slots.length, tracks: null, ...extra };
}
function piece(scope, name2, usage, slots, tracks, extra = {}) {
  return { name: name2, scope, elements: [], usage, slots, min: slots.length, tracks, ...extra };
}
var PROPERTIES2 = [
  element("pos", EVERY, "X Y [Z]", ["lengthX", "lengthY", "length"], { min: 2, tracks: ["posX", "posY", "posZ"] }),
  element("scale", EVERY, "S or SX SY", ["percent", "percent"], { min: 1, tracks: ["scaleX", "scaleY"], defaults: [1, 1], ...SCALE }),
  element("rotate", EVERY, "DEGREES", ["angle"], { tracks: ["rotate"], defaults: [0] }),
  element("tilt", EVERY, "X Y", ["angle", "angle"], { tracks: ["tiltX", "tiltY"], defaults: [0, 0] }),
  element("opacity", EVERY, "PERCENT", ["percent"], { tracks: ["opacity"], defaults: [1], ...WHOLE }),
  element("anchor", DRAWN, "X Y", ["percent", "percent"]),
  element("blend", DRAWN, "normal, add, screen or multiply", ["word"], { words: BLEND_MODES }),
  element("blur", DRAWN, "on or off", ["word"], { words: ["on", "off"] }),
  element("fill", SHAPE_KINDS, "PAINT", ["paint"], { tracks: ["fillR", "fillG", "fillB", "fillA"], defaults: [1, 1, 1, 1] }),
  element("stroke", [...SHAPE_KINDS, "text"], "COLOR WIDTH", ["color", "length"], NOT_NEGATIVE),
  element("dash", SHAPE_KINDS, "ON OFF", ["length", "length"], NOT_NEGATIVE),
  element("trim", SHAPE_KINDS, "START END", ["percent", "percent"], { tracks: ["trimStart", "trimEnd"], defaults: [0, 1], ...WHOLE }),
  element("size", ["rect", "ellipse", "image"], "W H", ["length", "length"], { tracks: ["w", "h"], ...NOT_NEGATIVE }),
  element("size", ["text"], "SIZE", ["lengthY"], { range: [Number.MIN_VALUE, Infinity], rangeText: "more than zero" }),
  element("radius", ["rect"], "R", ["length"], { tracks: ["radius"], ...NOT_NEGATIVE }),
  element("shadow", DRAWN, "COLOR BLUR X Y", ["color", "length", "length", "length"]),
  element("font", ["text"], '"FAMILY"', ["string"]),
  element("weight", ["text"], "WEIGHT", ["number"], { range: [1, 1e3], rangeText: "a whole number from 1 to 1000" }),
  element("color", ["text"], "COLOR", ["color"]),
  element("align", ["text"], "left, center or right", ["word"], { words: ALIGNMENTS }),
  element("tracking", ["text"], "PIXELS", ["length"]),
  piece("camera", "look", "X Y [Z]", ["lengthX", "lengthY", "length"], ["lookX", "lookY", "lookZ"], { min: 2 }),
  piece("camera", "zoom", "PERCENT", ["percent"], ["zoom"], { defaults: [1], ...NOT_NEGATIVE }),
  piece("camera", "orbit", "YAW PITCH", ["angle", "angle"], ["yaw", "pitch"], { defaults: [0, 0] }),
  piece("camera", "roll", "DEGREES", ["angle"], ["roll"], { defaults: [0] }),
  piece("finish", "exposure", "STOPS", ["number"], ["exposure"], { defaults: [0] }),
  piece("finish", "contrast", "PERCENT", ["percent"], ["contrast"], { defaults: [1], ...NOT_NEGATIVE }),
  piece("finish", "saturation", "PERCENT", ["percent"], ["saturation"], { defaults: [1], ...NOT_NEGATIVE }),
  piece("finish", "temperature", "a number from -1 to 1", ["number"], ["temperature"], { defaults: [0], range: [-1, 1], rangeText: "between -1 and 1" }),
  piece("finish", "vignette", "PERCENT", ["percent"], ["vignette"], { defaults: [0], ...WHOLE }),
  piece("finish", "grain", "PERCENT", ["percent"], ["grain"], { defaults: [0], ...WHOLE }),
  piece("finish", "rgbsplit", "PIXELS", ["length"], ["rgbsplit"], { defaults: [0] })
];
var PROPERTY_NAMES = [...new Set(PROPERTIES2.map((p) => p.name))];
function findProperty(name2, place) {
  let known = false;
  for (const spec of PROPERTIES2) {
    if (spec.name !== name2)
      continue;
    known = true;
    if (place === "scene" ? spec.scope !== "element" : spec.scope === "element" && spec.elements.includes(place))
      return spec;
  }
  return known ? "misplaced" : "unknown";
}
function propertiesOf(place) {
  return PROPERTY_NAMES.filter((name2) => typeof findProperty(name2, place) !== "string");
}
var LAYER_TRACKS = [
  "posX",
  "posY",
  "posZ",
  "scaleX",
  "scaleY",
  "rotate",
  "tiltX",
  "tiltY",
  "opacity",
  "w",
  "h",
  "radius",
  "trimStart",
  "trimEnd",
  "fillR",
  "fillG",
  "fillB",
  "fillA"
];
var CAMERA_TRACKS = ["lookX", "lookY", "lookZ", "zoom", "yaw", "pitch", "roll"];
var FINISH_TRACKS = ["exposure", "contrast", "saturation", "temperature", "vignette", "grain", "rgbsplit", "flash", "flashR", "flashG", "flashB"];

// packages/lang/dist/compile/paths.js
function isNetworkPath(written) {
  return /^(?:[\\/]{2}|file:[\\/]{2}[^\\/])/i.test(written);
}
function isFontFile(name2) {
  return /\.(?:ttf|otf|ttc|woff2?)$/i.test(name2);
}

// packages/lang/dist/compile/scope.js
var MAX_SIDE = 16384;
var MAX_AREA = 2 ** 28;
var MAX_FPS = 240;
var PLACEHOLDER_SIDE = 400;
var STAND_IN = { width: 1080, height: 1920, fps: 30 };
var FIRST = { line: 1, col: 1, endLine: 1, endCol: 1 };
var TAKEN = new Map([
  ...Object.keys(COLOR_NAMES).map((name2) => [name2, "a built-in colour"]),
  ["none", "no paint"],
  ["end", "the end of a block"]
]);
function put(record, key, value2) {
  Object.defineProperty(record, key, { value: value2, enumerable: true, writable: true, configurable: true });
}
function* everyStatement(body) {
  const stack = [{ list: body, next: 0 }];
  while (stack.length > 0) {
    const top = stack[stack.length - 1];
    const stmt = top.list[top.next++];
    if (stmt === void 0) {
      stack.pop();
      continue;
    }
    yield stmt;
    if (stmt.kind === "scene" || stmt.kind === "element")
      stack.push({ list: stmt.body, next: 0 });
  }
}
var Declarations = class {
  input;
  diagnostics = [];
  name = "";
  width = STAND_IN.width;
  height = STAND_IN.height;
  fps = STAND_IN.fps;
  project;
  tempoStmt;
  musicStmt;
  lensStmt;
  /** The names of lets, palette colours and marks: they can stand in the same places, so they share one set of names. */
  names = /* @__PURE__ */ new Map();
  lets = /* @__PURE__ */ new Map();
  palette = /* @__PURE__ */ new Map();
  marks = /* @__PURE__ */ new Map();
  images = /* @__PURE__ */ new Map();
  /** Statement IDs, with the line each was first written on. */
  ids = /* @__PURE__ */ new Map();
  sources = {};
  statements = {};
  constructor(input) {
    this.input = input;
  }
  // ---- reporting ----
  report(code, span, message, extra) {
    this.diagnostics.push(diagnostic(code, this.input.file, span, message, extra));
  }
  /** Reports a word that names nothing, with the nearest candidate, and with a fix that puts it in when that is safe. */
  misspelt(code, span, message, word, candidates) {
    this.report(code, span, message, correction(span, suggest(word, candidates)));
  }
  /**
   * The same for a colour or a mark, and never with a fix. These are the
   * author's own names, often close to each other on purpose, and a wrong one
   * that a tool put in would show as a wrong picture and nothing else.
   */
  unknownName(code, span, message, word, candidates) {
    const found = suggest(word, candidates);
    this.report(code, span, message, found && { suggestion: found.suggestion });
  }
  /** Records where a statement is and which frames it affects, under a layer's ID or the ID written on the statement. */
  statement(key, stmt, start, end) {
    const from = Math.max(0, Math.floor(tidy(start)));
    put(this.statements, key, { file: this.input.file, line: stmt.span.line, start: from, end: Math.max(from, Math.ceil(tidy(end))) });
  }
  // ---- declarations ----
  registerIds(body) {
    for (const s of everyStatement(body)) {
      if (s.id === void 0)
        continue;
      const first2 = this.ids.get(s.id);
      if (first2 === void 0)
        this.ids.set(s.id, s.span.line);
      else
        this.report("E206", s.idSpan ?? s.span, `the ID "#${s.id}" is already used on line ${first2}`);
    }
  }
  /** Takes a name for a let, a palette colour or a mark. False, with a report, when it is not free. */
  claim(name2, span, what2) {
    const meaning = TAKEN.get(name2);
    if (meaning !== void 0) {
      this.report("E206", span, `"${name2}" already means ${meaning}: choose another name`);
      return false;
    }
    const first2 = this.names.get(name2);
    if (first2 !== void 0) {
      this.report("E206", span, `"${name2}" is already ${first2.what}, defined on line ${first2.line}`);
      return false;
    }
    this.names.set(name2, { what: what2, line: span.line });
    return true;
  }
  declare(body) {
    const again = (stmt, word, first2) => {
      this.report("E206", stmt.span, `"${word}" is already written on line ${first2.span.line}: a file has one`);
    };
    for (const s of body) {
      switch (s.kind) {
        case "project":
          if (this.project === void 0)
            this.project = s;
          else
            again(s, "project", this.project);
          break;
        case "tempo":
          if (this.tempoStmt === void 0)
            this.tempoStmt = s;
          else
            again(s, "tempo", this.tempoStmt);
          break;
        case "music":
          if (this.musicStmt === void 0)
            this.musicStmt = s;
          else
            again(s, "music", this.musicStmt);
          break;
        case "lens":
          if (this.lensStmt === void 0)
            this.lensStmt = s;
          else
            again(s, "lens", this.lensStmt);
          break;
        case "palette":
          for (const entry2 of s.entries) {
            if (this.claim(entry2.name, entry2.nameSpan, "a palette colour"))
              this.palette.set(entry2.name, { entry: entry2, color: void 0, state: "new", used: false });
          }
          break;
        case "let":
          if (this.claim(s.name, s.nameSpan, "a let"))
            this.lets.set(s.name, { stmt: s, used: false });
          break;
        case "mark":
          if (this.claim(s.name, s.nameSpan, "a mark"))
            this.marks.set(s.name, { stmt: s, frame: void 0, state: "new" });
          break;
        case "imageDecl": {
          const first2 = this.images.get(s.name);
          if (first2 !== void 0)
            this.report("E206", s.nameSpan, `the image "${s.name}" is already defined on line ${first2.stmt.span.line}`);
          else
            this.images.set(s.name, { stmt: s, source: this.imageSource(s), used: false });
          break;
        }
        default:
          break;
      }
    }
  }
  /** What is known about a file, or `null` when it was not found. A path is looked up as a key of its own, so `constructor` is just a path. */
  lookUp(path) {
    const sources = this.input.sources;
    return sources != null && Object.hasOwn(sources, path) ? sources[path] ?? null : null;
  }
  /** Whether a path leads to another machine, which is reported here. No file and no font is taken from there. */
  elsewhere(path, span) {
    if (!isNetworkPath(path))
      return false;
    this.report("E213", span, `${quoteString(path)} is on the network, and a script names files on this machine only: copy the file into the project`);
    return true;
  }
  /** The source an image name stands for. A file that is missing, or is not an image, becomes a placeholder: a storyboard can be made before the assets exist. */
  imageSource(stmt) {
    const path = stmt.path.value;
    const meta = this.lookUp(path);
    if (!this.elsewhere(path, stmt.path.span)) {
      if (meta !== null && "kind" in meta && meta.kind === "image") {
        return { id: meta.id, kind: "image", path: meta.path, duration: meta.duration, width: meta.width, height: meta.height };
      }
      this.report("W405", stmt.path.span, meta === null ? `the file ${quoteString(path)} was not found: the image "${stmt.name}" is drawn as a placeholder` : "problem" in meta ? `${quoteString(path)} cannot be used: ${meta.problem}; the image "${stmt.name}" is drawn as a placeholder` : `${quoteString(path)} is not an image: "${stmt.name}" is drawn as a placeholder`);
    }
    return { id: `missing:${stmt.name}`, kind: "image", path, duration: 0, width: PLACEHOLDER_SIDE, height: PLACEHOLDER_SIDE };
  }
  readProject() {
    const p = this.project;
    if (p === void 0) {
      this.report("E211", FIRST, 'the file needs a project line with a size and a frame rate, such as: project "name" 1080x1920 @60');
      return;
    }
    this.name = p.name.value;
    if (p.size === void 0 || p.fps === void 0) {
      const missing = p.size === void 0 && p.fps === void 0 ? "a size and a frame rate" : p.size === void 0 ? "a size" : "a frame rate";
      this.report("E211", p.span, `project needs ${missing}: write it as project ${quoteString(p.name.value)} 1080x1920 @60`);
    }
    if (p.size !== void 0) {
      const { w, h } = p.size;
      const fits = (n) => Number.isInteger(n) && n >= 1 && n <= MAX_SIDE;
      const even = (n) => Math.max(2, n - n % 2);
      if (!fits(w) || !fits(h))
        this.report("E209", p.size.span, `the frame is from 2 to ${MAX_SIDE} pixels on each side`);
      else if (even(w) !== w || even(h) !== h) {
        const text2 = `${even(w)}x${even(h)}`;
        this.report("E209", p.size.span, "each side of the frame has to be an even number of pixels: an H.264 video has no other sizes", { suggestion: text2, fix: { ...p.size.span, text: text2 } });
      } else if ((w + 128) * (h + 128) >= MAX_AREA)
        this.report("E209", p.size.span, `a frame of ${w}x${h} has more pixels than a video can have`);
      else {
        this.width = w;
        this.height = h;
      }
    }
    if (p.fps !== void 0) {
      if (p.fps.value > 0 && p.fps.value <= MAX_FPS)
        this.fps = p.fps.value;
      else
        this.report("E209", p.fps.span, `the frame rate is more than 0 and at most ${MAX_FPS}`);
    }
  }
  warnUnused() {
    for (const [name2, rec] of this.lets)
      if (!rec.used)
        this.report("W401", rec.stmt.nameSpan, `"${name2}" is never used`);
    for (const [name2, rec] of this.palette)
      if (!rec.used)
        this.report("W401", rec.entry.nameSpan, `"${name2}" is never used`);
    for (const [name2, rec] of this.images)
      if (!rec.used)
        this.report("W401", rec.stmt.nameSpan, `"${name2}" is never used`);
  }
};

// packages/lang/dist/compile/values.js
var TURNS = /* @__PURE__ */ new Map([
  ["rotatex", { suggestion: "tilt", message: 'a turn about the X axis is the first angle of "tilt X Y"' }],
  ["rotatey", { suggestion: "tilt", message: 'a turn about the Y axis is the second angle of "tilt X Y"' }],
  ["rotatez", { suggestion: "rotate", message: 'a turn about the Z axis is "rotate"' }]
]);
var isNone = (v) => v !== void 0 && v.kind === "ident" && v.name === "none";
var copyColor = (c) => [c[0], c[1], c[2], c[3]];
function describeValue(v) {
  switch (v.kind) {
    case "num":
      return `"${v.value}${v.unit}"`;
    case "color":
      return `the colour "#${v.hex}"`;
    case "str":
      return "a string";
    case "ident":
      return `"${v.name}"`;
    case "size":
      return "a frame size";
    case "fps":
      return "a frame rate";
    case "mpos":
      return "a musical position";
    case "paint":
      return "a gradient";
  }
}
var Values2 = class extends Declarations {
  /** Lets already reported as defined in terms of themselves. */
  circular = /* @__PURE__ */ new Set();
  // ---- values ----
  /**
   * Follows a name through the lets to the value it stands for. A name that is
   * not a let comes back as it is, for the caller to read as a colour, a mark
   * or a word. `undefined`, with a report, for a let defined in terms of itself.
   * The value keeps the span of where it is written, which is where a wrong
   * name inside it is reported; a value of the wrong kind is reported where it
   * is used.
   */
  deref(value2) {
    let v = value2;
    for (let hops = 0; v.kind === "ident"; hops++) {
      const rec = this.lets.get(v.name);
      if (rec === void 0)
        return v;
      if (hops > this.lets.size) {
        if (!this.circular.has(v.name))
          this.report("E201", rec.stmt.nameSpan, `"${v.name}" is defined in terms of itself`);
        for (let name2 = v.name; name2 !== void 0 && !this.circular.has(name2); ) {
          this.circular.add(name2);
          const next = this.lets.get(name2)?.stmt.value;
          name2 = next !== void 0 && next.kind === "ident" ? next.name : void 0;
        }
        return void 0;
      }
      rec.used = true;
      v = rec.stmt.value;
    }
    return v;
  }
  /** The names of the lets that hold a value of this kind, as candidates for a suggestion. */
  letsOf(kind) {
    return [...this.lets].filter(([, rec]) => rec.stmt.value.kind === kind).map(([name2]) => name2);
  }
  /** A number written where a `kind` is expected: a ratio for a percent, output pixels for a length. */
  number(value2, kind, what2) {
    const v = this.deref(value2);
    if (v === void 0)
      return void 0;
    if (v.kind === "ident") {
      if (this.palette.has(v.name) || namedColor(v.name) !== void 0 || v.name === "none" || this.marks.has(v.name)) {
        this.report("E204", value2.span, `${what2} takes ${describeKind(kind)}, and "${v.name}" is not a number`);
      } else
        this.misspelt("E201", v.span, `unknown name "${v.name}"`, v.name, this.letsOf("num"));
      return void 0;
    }
    if (v.kind !== "num") {
      this.report("E204", value2.span, `${what2} takes ${describeKind(kind)}, not ${describeValue(v)}`);
      return void 0;
    }
    const n = convert(v.value, v.unit, kind, { width: this.width, height: this.height });
    if (n === void 0) {
      this.report("E204", value2.span, `${what2} takes ${describeKind(kind)}, not "${v.unit}"`);
      return void 0;
    }
    return n;
  }
  string(value2, what2) {
    const v = this.deref(value2);
    if (v === void 0)
      return void 0;
    if (v.kind === "str")
      return v.value;
    if (v.kind === "ident")
      this.misspelt("E201", v.span, `unknown name "${v.name}"`, v.name, this.letsOf("str"));
    else
      this.report("E204", value2.span, `${what2} is a string in quotes, not ${describeValue(v)}`);
    return void 0;
  }
  /** The data of a path, read here to its end: what cannot be read would not be drawn, and nothing would say so. */
  pathData(value2) {
    const d = this.string(value2, "the data of a path");
    if (d === void 0)
      return void 0;
    const { problem } = readPath(d);
    if (problem === null)
      return d;
    const { span } = this.deref(value2);
    const exact = d.trim() !== "" && span.endCol - span.col - 2 === d.length;
    const col = span.col + 1 + problem.at;
    this.report("E209", exact ? { ...span, col, endCol: col + 1 } : span, `this path data cannot be read from here on: ${problem.why}`);
    return void 0;
  }
  color(value2, what2) {
    const v = this.deref(value2);
    return v === void 0 ? void 0 : this.colorOf(v, value2.span, what2);
  }
  /** A solid colour from a value the lets have already been followed through. `at` is where the value is used. */
  colorOf(v, at, what2) {
    if (v.kind === "color") {
      const color = hexColor(v.hex);
      if (color !== void 0)
        return color;
    } else if (v.kind === "ident") {
      const rec = this.palette.get(v.name);
      if (rec !== void 0) {
        rec.used = true;
        const color = this.paletteColor(rec);
        return color === void 0 ? void 0 : copyColor(color);
      }
      const named = namedColor(v.name);
      if (named !== void 0)
        return named;
      if (v.name === "none")
        this.report("E204", at, `${what2} takes a colour, and "none" is not one`);
      else
        this.unknownName("E201", v.span, `unknown colour "${v.name}"`, v.name, [...this.palette.keys(), ...this.letsOf("color"), ...Object.keys(COLOR_NAMES)]);
      return void 0;
    }
    this.report("E204", at, `${what2} takes a colour, not ${describeValue(v)}`);
    return void 0;
  }
  /** The colour of a palette entry, worked out the first time it is asked for, so that entries can name each other in any order. */
  paletteColor(rec) {
    if (rec.state === "busy") {
      this.report("E201", rec.entry.color.span, `the palette colour "${rec.entry.name}" is defined in terms of itself`);
      return void 0;
    }
    if (rec.state === "new") {
      rec.state = "busy";
      rec.color = this.color(rec.entry.color, `the palette colour "${rec.entry.name}"`);
      rec.state = "done";
    }
    return rec.color;
  }
  /** A paint: a solid colour, a gradient, or `null` for `none`. */
  paint(value2, what2) {
    if (isNone(value2))
      return null;
    const v = this.deref(value2);
    if (v === void 0)
      return void 0;
    if (isNone(v))
      return null;
    if (v.kind !== "paint") {
      const color = this.colorOf(v, value2.span, what2);
      return color === void 0 ? void 0 : { kind: "solid", color };
    }
    const stops = [];
    for (let i = 0; i < v.stops.length; i++) {
      const color = this.color(v.stops[i], `a stop of ${v.paint}()`);
      if (color === void 0)
        return void 0;
      stops.push({ at: i / (v.stops.length - 1), color });
    }
    return v.paint === "linear" ? { kind: "linear", stops, angle: v.angle ?? 0 } : { kind: "radial", stops };
  }
  /** One of a few words, such as a blend mode. A word written directly wins over a let of the same name. */
  word(value2, options, name2) {
    const pick = (v2) => v2.kind === "ident" ? options.find((o) => o === v2.name) : void 0;
    const direct = pick(value2);
    if (direct !== void 0)
      return direct;
    const v = this.deref(value2);
    if (v === void 0)
      return void 0;
    const found = pick(v);
    if (found !== void 0)
      return found;
    const choices = `"${name2}" is one of: ${options.join(", ")}`;
    if (v.kind === "ident")
      this.misspelt("E209", v.span, `${choices}; "${v.name}" is not`, v.name, options);
    else
      this.report("E204", value2.span, `${choices}, not ${describeValue(v)}`);
    return void 0;
  }
  // ---- properties ----
  /** The property a statement names, as it applies in `place`. `undefined`, with a report, when there is none. */
  property(p, place) {
    const found = findProperty(p.name, place);
    if (typeof found !== "string")
      return found;
    if (found === "unknown") {
      const turn = TURNS.get(p.name.toLowerCase());
      if (turn !== void 0)
        this.report("E202", p.nameSpan, `unknown property "${p.name}": ${turn.message}`, { suggestion: turn.suggestion });
      else
        this.misspelt("E202", p.nameSpan, `unknown property "${p.name}"`, p.name, [...propertiesOf(place), ...PROPERTY_NAMES]);
      return void 0;
    }
    const spec = PROPERTIES2.find((s) => s.name === p.name);
    let message;
    if (spec.scope !== "element") {
      message = `"${p.name}" belongs to the ${spec.scope}, not to an element: write it in the scene or at the top level`;
    } else if (place === "scene") {
      message = `"${p.name}" is a property of an element: write it indented under the element it belongs to`;
    } else {
      const takers = [...new Set(PROPERTIES2.filter((s) => s.name === p.name).flatMap((s) => s.elements))];
      message = `"${p.name}" does not apply to ${place === "image" || place === "ellipse" ? "an" : "a"} ${place}: it applies to ${takers.join(", ")}`;
      if (p.name === "fill" && place === "text")
        message += '; the colour of a text is "color"';
      if (p.name === "color" && place !== "group" && place !== "image")
        message += '; the colour of a shape is "fill"';
    }
    this.report("E212", p.nameSpan, message);
    return void 0;
  }
  /** Checks how many values a property was given. */
  count(spec, values) {
    const most = spec.slots.length;
    if (values.length >= spec.min && values.length <= most)
      return true;
    const takes = `"${spec.name}" takes ${spec.usage}`;
    if (values.length > most)
      this.report("E110", values[most].span, `${takes}: this value is one too many`);
    else
      this.report("E110", values[values.length - 1].span, `${takes}: ${values.length === 1 ? "one value is" : `${values.length} values are`} not enough`);
    return false;
  }
  /** The numbers of a property whose values are all numbers, converted and checked against its range. */
  numbers(spec, values) {
    if (!this.count(spec, values))
      return void 0;
    const out = [];
    for (let i = 0; i < values.length; i++) {
      const n = this.number(values[i], spec.slots[i], `"${spec.name}"`);
      if (n === void 0)
        return void 0;
      if (spec.range !== void 0 && (n < spec.range[0] || n > spec.range[1])) {
        this.report("E209", values[i].span, `"${spec.name}" is ${spec.rangeText ?? "out of range"}`);
        return void 0;
      }
      out.push(n);
    }
    return out;
  }
};

// packages/lang/dist/compile/times.js
var EPS = 1e-4;
var SLACK = 1 - EPS;
var MAX_FRAMES = 1e9;
var STAND_IN_TEMPO = { bpm: 120, offset: 0 };
var round = (frames2) => Math.floor(frames2 + 0.5 + EPS);
var Times = class extends Values2 {
  tempo = null;
  /** When the last scene ends, exactly, and the frame that is on: the length of the piece. */
  t1 = 0;
  end = 0;
  sceneByName = /* @__PURE__ */ new Map();
  tempoMissing = false;
  /** True while the tempo's offset is read: marks and scenes are not known yet, and may depend on it. */
  plain = false;
  readTempo() {
    const s = this.tempoStmt;
    if (s === void 0)
      return;
    const bpm = this.number(s.bpm, "number", "the tempo");
    if (bpm === void 0)
      return;
    if (!(bpm > 0)) {
      this.report("E209", s.bpm.span, "the tempo is more than zero beats per minute");
      return;
    }
    this.tempo = { bpm, offset: 0 };
    if (s.offset === void 0)
      return;
    this.plain = true;
    const frames2 = this.time(s.offset, { t0: 0, t1: 0, start: 0, end: 0, scene: null, kind: "piece", sound: false }, "the tempo's offset");
    this.plain = false;
    if (frames2 !== void 0)
      this.tempo.offset = tidy(frames2 / this.fps);
  }
  piece() {
    return { t0: 0, t1: this.t1, start: 0, end: this.end, scene: null, kind: "piece", sound: this.end > 0 };
  }
  /** How a block is named in a message about a statement written in it. */
  where(block) {
    if (block.kind === "element")
      return "its element";
    return block.scene !== null ? `the scene "${block.scene.info.name}"` : "the piece";
  }
  /**
   * Reports a statement that starts when its block is over: it could never be
   * seen, and is nearly always a time counted from the wrong start. It is
   * measured in frames, like what is drawn. Says whether it did.
   */
  startsTooLate(what2, t, block, at) {
    const f = round(t);
    if (!block.sound || f < block.end)
      return false;
    const frames2 = (n) => `${n} frame${n === 1 ? "" : "s"}`;
    this.report("E302", at, block.kind === "element" ? `${what2} starts ${frames2(f - block.start)} into its element, which is ${frames2(block.end - block.start)} long: a bare time counts from the start of the element, not of the scene` : `${what2} starts when ${this.where(block)} is over (on frame ${f}, and it ends on frame ${block.end})`);
    return true;
  }
  /** Beats were written and there is no tempo. Said once, with a stand-in tempo from then on: one missing line is one diagnostic. */
  needTempo(at) {
    if (!this.tempoMissing)
      this.report("E210", at, 'beats and bars need a tempo: add a line such as "tempo 120" at the top level');
    this.tempoMissing = true;
    this.tempo = { ...STAND_IN_TEMPO };
  }
  /** The length of a written time, in frames. `at` is where it is used. */
  frames(v, what2, at) {
    let d = durationFrames(v.value, v.unit, { fps: this.fps, tempo: this.tempo });
    if (d === "tempo") {
      this.needTempo(at);
      d = durationFrames(v.value, v.unit, { fps: this.fps, tempo: this.tempo });
    }
    if (typeof d !== "number") {
      this.report("E204", at, `${what2} is a time: write it in s, ms, f, b or bar${v.unit === "" ? "" : `, not "${v.unit}"`}`);
      return void 0;
    }
    if (!Number.isFinite(d) || Math.abs(d) > MAX_FRAMES) {
      this.report("E209", at, "this time is too long");
      return void 0;
    }
    return d;
  }
  /** A duration: a length of time, in frames, which may be fractional. */
  duration(value2, what2) {
    const v = this.deref(value2);
    if (v === void 0)
      return void 0;
    if (v.kind === "num")
      return this.frames(v, what2, value2.span);
    if (v.kind !== "ident")
      this.report("E204", value2.span, `${what2} is a time, not ${describeValue(v)}`);
    else if (this.marks.has(v.name))
      this.report("E204", value2.span, `${what2} is a length of time, and the mark "${v.name}" is a point in time`);
    else if (this.palette.has(v.name) || namedColor(v.name) !== void 0)
      this.report("E204", value2.span, `${what2} is a time, and "${v.name}" is a colour`);
    else
      this.misspelt("E201", v.span, `unknown name "${v.name}"`, v.name, this.letsOf("num"));
    return void 0;
  }
  /** The frame a musical position falls on. */
  position(pos, at) {
    let f = positionFrames(pos, { fps: this.fps, tempo: this.tempo });
    if (f === "tempo") {
      this.needTempo(at);
      f = positionFrames(pos, { fps: this.fps, tempo: this.tempo });
    }
    if (typeof f !== "number") {
      this.report("E209", at, "there is no such position: it is BAR:BEAT or BAR:BEAT.SIXTEENTH, each counted from 1, with 4 beats to a bar and 4 sixteenths to a beat");
      return void 0;
    }
    if (!Number.isFinite(f) || Math.abs(f) > MAX_FRAMES) {
      this.report("E209", at, "this position is too late");
      return void 0;
    }
    return f;
  }
  /** The absolute frame of a point in time written in `block`. May be fractional, and may lie outside the block: the caller decides what that means. */
  time(expr, block, what2) {
    let t = this.timeBase(expr.base, block, what2, expr.base.span);
    if (t === void 0)
      return void 0;
    if (expr.offset !== void 0) {
      const d = this.duration(expr.offset.value, "the amount a time is moved by");
      if (d === void 0)
        return void 0;
      t += expr.offset.sign === "-" ? -d : d;
    }
    return t;
  }
  timeBase(base, block, what2, at) {
    if (base.kind === "mpos")
      return this.position(base, at);
    if (base.kind === "num") {
      const d = this.frames(base, what2, at);
      return d === void 0 ? void 0 : block.t0 + d;
    }
    const name2 = base.name;
    if (name2 === "end")
      return block.t1;
    if (name2.includes("."))
      return this.sceneEdge(base.name, base.span, block);
    if (this.lets.has(name2)) {
      const v = this.deref(base);
      if (v === void 0)
        return void 0;
      if (v.kind === "num" || v.kind === "mpos" || v.kind === "ident")
        return this.timeBase(v, block, what2, at);
      this.report("E204", at, `${what2} is a time, and "${name2}" is ${describeValue(v)}`);
      return void 0;
    }
    const mark = this.marks.get(name2);
    if (mark !== void 0 && !this.plain)
      return this.markFrame(mark, at);
    if (this.plain)
      this.report("E205", base.span, `${what2} is a plain time: marks and scenes are placed after it, and may depend on it`);
    else
      this.unknownName("E205", base.span, `unknown mark "${name2}"`, name2, [...this.marks.keys(), ...this.letsOf("num")]);
    return void 0;
  }
  /** `NAME.start` or `NAME.end`: an edge of a scene. `scene` names the enclosing one. */
  sceneEdge(name2, span, block) {
    const parts = name2.split(".");
    const sceneName = parts[0];
    const edge = parts[1];
    if (parts.length !== 2 || edge !== "start" && edge !== "end") {
      const near = parts.length === 2 ? suggest(edge ?? "", ["start", "end"]) : void 0;
      this.report("E205", span, `"${name2}" is not a time: an edge of a scene is written SCENE.start or SCENE.end`, correction(span, near && { suggestion: `${sceneName}.${near.suggestion}`, safe: near.safe }));
      return void 0;
    }
    const rec = sceneName === "scene" && block.scene !== null ? block.scene : this.sceneByName.get(sceneName);
    if (rec !== void 0 && !this.plain)
      return edge === "start" ? rec.t0 : rec.t1;
    if (this.plain) {
      this.report("E205", span, "the tempo's offset is a plain time: scenes are placed after it, and may depend on it");
      return void 0;
    }
    const message = sceneName === "scene" ? '"scene" means the enclosing scene, and there is none here' : `unknown scene "${sceneName}"`;
    const found = suggest(sceneName, [...this.sceneByName.keys()]);
    this.report("E205", span, message, found && { suggestion: `${found.suggestion}.${edge}` });
    return void 0;
  }
  /** The frame of a mark, worked out the first time it is asked for, so that marks can be built on each other in any order. */
  markFrame(rec, at) {
    if (rec.state === "busy") {
      this.report("E205", at, `the mark "${rec.stmt.name}" is defined in terms of itself`);
      return void 0;
    }
    if (rec.state === "new") {
      rec.state = "busy";
      const t = this.time(rec.stmt.at, this.piece(), `the time of the mark "${rec.stmt.name}"`);
      rec.state = "done";
      if (t !== void 0) {
        if (t < -EPS)
          this.report("E304", rec.stmt.at.span, `the mark "${rec.stmt.name}" is before the start of the piece`);
        else
          rec.frame = tidy(t);
      }
    }
    return rec.frame;
  }
};

// packages/lang/dist/compile/motion.js
function copyEase(e) {
  switch (e.kind) {
    case "bezier":
      return { kind: "bezier", p: [e.p[0], e.p[1], e.p[2], e.p[3]] };
    case "spring":
      return { kind: "spring", mass: e.mass, stiffness: e.stiffness, damping: e.damping };
    case "fn":
      return { kind: "fn", name: e.name };
    case "hold":
      return { kind: "hold" };
  }
}
var hold = () => ({ kind: "hold" });
function jump(keys, f, v) {
  for (let i = keys.length - 1; i >= 0 && keys[i].f > f; i--)
    keys[i].f = f;
  for (let last = keys[keys.length - 1]; last !== void 0 && last.f === f; last = keys[keys.length - 1]) {
    const before = keys[keys.length - 2];
    const endsMove = before !== void 0 && before.f < f && last.ease?.kind !== "hold";
    if (endsMove)
      break;
    keys.pop();
  }
  keys.push({ f, v, ease: hold() });
}
function write(keys, m, i) {
  const t0 = m.keys[0].f;
  const v = m.keys[0].v[i];
  const steps = m.keys.slice(1);
  const last = keys[keys.length - 1];
  const start = steps.length === 0 ? round(t0) : t0;
  if (last !== void 0 && last.v !== v) {
    const f = Math.min(round(t0), start);
    jump(keys, f, v);
    if (f < start)
      keys.push({ f: start, v, ease: hold() });
  } else if (last === void 0 || start > last.f + EPS)
    keys.push({ f: start, v, ease: hold() });
  for (const k of steps)
    keys.push({ f: Math.max(k.f, keys[keys.length - 1].f), v: k.v[i], ease: copyEase(k.ease) });
}
var Motions = class extends Times {
  ease(step) {
    const name2 = step.ease ?? DEFAULT_EASE;
    const spec = Object.hasOwn(EASINGS, name2) ? EASINGS[name2] : void 0;
    if (spec !== void 0)
      return spec;
    const span = step.easeSpan ?? step.span;
    const message = `unknown easing "${name2}"`;
    if (name2 === "spring")
      this.report("E203", span, message, correction(span, { suggestion: "spring.default", safe: true }));
    else
      this.misspelt("E203", span, message, name2, Object.keys(EASINGS));
    return void 0;
  }
  /** One tuple of a property that can change over time, as the numbers its tracks take. `origin` is added to a scene's `look`. */
  tuple(spec, values, origin) {
    if (spec.name === "fill") {
      if (!this.count(spec, values))
        return void 0;
      const v = this.deref(values[0]);
      if (v === void 0)
        return void 0;
      if (v.kind === "paint" || isNone(v)) {
        this.report("E212", values[0].span, `a fill that changes over time is a solid colour throughout, not ${v.kind === "paint" ? "a gradient" : '"none"'}`);
        return void 0;
      }
      return this.colorOf(v, values[0].span, '"fill"');
    }
    const out = this.numbers(spec, values);
    if (out === void 0)
      return void 0;
    if (spec.name === "scale" && out.length === 1)
      out.push(out[0]);
    if (origin !== void 0) {
      for (let i = 0; i < out.length; i++)
        out[i] = tidy(out[i] + origin[i]);
    }
    return out;
  }
  /** Resolves one statement of a property that can change over time: its values, its easings, and when each key falls. */
  motion(p, spec, block, origin) {
    const { chain } = p;
    const tuples = [];
    for (const values of [chain.start, ...chain.steps.map((s) => s.values)]) {
      const t2 = this.tuple(spec, values, origin);
      if (t2 === void 0)
        return void 0;
      tuples.push(t2);
    }
    const parts = tuples[0].length;
    const odd = tuples.findIndex((t2) => t2.length !== parts);
    if (odd > 0) {
      this.report("E110", chain.steps[odd - 1].span, `"${p.name}" starts with ${parts} values, so every step needs ${parts} too`);
      return void 0;
    }
    const eases = [];
    for (const step of chain.steps) {
      const ease = this.ease(step);
      if (ease === void 0)
        return void 0;
      eases.push(ease);
    }
    let t = block.t0;
    if (chain.at !== void 0) {
      const at = this.time(chain.at, block, '"at"');
      if (at === void 0)
        return void 0;
      if (block.sound && at <= block.t0 - SLACK) {
        this.report("E304", chain.at.span, `"${p.name}" cannot start before ${this.where(block)} does`);
        return void 0;
      }
      if (this.startsTooLate(`"${p.name}"`, at, block, chain.at.span))
        return void 0;
      t = block.sound ? Math.max(at, block.t0) : at;
    }
    const keys = [{ f: tidy(t), v: tuples[0] }];
    for (let i = 0; i < chain.steps.length; i++) {
      const step = chain.steps[i];
      let length;
      if (step.over !== void 0) {
        const over = this.duration(step.over, '"over"');
        if (over === void 0)
          return void 0;
        if (over <= 0) {
          this.report("E303", step.over.span, "a step takes longer than zero");
          return void 0;
        }
        length = over;
      } else if (i < chain.steps.length - 1) {
        this.report("E303", step.span, 'this step needs "over": without it, it takes all the time that is left and the next step has none');
        return void 0;
      } else {
        length = block.sound ? block.t1 - t : 1;
        if (length <= EPS) {
          this.report("E303", step.span, `no time is left in ${this.where(block)} for this step: give it "over", or start it earlier`);
          return void 0;
        }
      }
      t += length;
      keys.push({ f: tidy(t), v: tuples[i + 1], ease: eases[i] });
    }
    return {
      stmt: p,
      name: spec.name,
      tracks: spec.tracks.slice(0, parts),
      keys,
      t0: keys[0].f,
      t1: keys[keys.length - 1].f,
      step: chain.steps.length === 0 && chain.at !== void 0
    };
  }
  /**
   * The statements on one property of one block, in time order, with any that
   * overlap an earlier one reported and left out. Two may meet end to start;
   * two may not cover the same time, or start at the same time.
   */
  inOrder(motions) {
    const sorted = [...motions].sort((a, b) => a.t0 - b.t0 || a.stmt.span.line - b.stmt.span.line);
    const kept = [];
    for (const m of sorted) {
      const prev = kept[kept.length - 1];
      if (prev !== void 0 && (m.t0 < prev.t1 - EPS || m.t0 <= prev.t0 + EPS)) {
        const [first2, second] = prev.stmt.span.line <= m.stmt.span.line ? [prev, m] : [m, prev];
        this.report("E305", second.stmt.span, `"${m.name}" is already set for this time, on line ${first2.stmt.span.line}: two statements on one property cannot overlap`);
        continue;
      }
      kept.push(m);
    }
    return kept;
  }
  /**
   * The tracks of `names` that the statements of a block make, in that order.
   * On each track the first statement's start value holds from before its first
   * key, as `evalTrack` has it; every later statement holds the value before it
   * until its own start (see `write`). A step (a still value with `at`) that
   * opens a track starts from the value at rest, and so does a track that the
   * first statement leaves out: the Z that only a later `pos` has must not show
   * before that one starts.
   */
  tracksOf(motions, names, block, atRest) {
    const built = /* @__PURE__ */ new Map();
    const own = motions.filter((m) => names.includes(m.tracks[0]));
    for (const name2 of new Set(own.map((m) => m.name))) {
      this.inOrder(own.filter((other) => other.name === name2)).forEach((m, nth) => {
        m.tracks.forEach((track, i) => {
          let keys = built.get(track);
          if (keys === void 0)
            built.set(track, keys = []);
          if (keys.length === 0 && (m.step || nth > 0) && round(m.t0) > block.start)
            keys.push({ f: block.start, v: atRest(track) });
          write(keys, m, i);
        });
      });
    }
    for (const keys of built.values())
      delete keys[0].ease;
    const tracks = {};
    for (const name2 of names) {
      const keys = built.get(name2);
      if (keys !== void 0)
        tracks[name2] = { keys };
    }
    return tracks;
  }
};

// packages/lang/dist/compile/elements.js
var DEFAULT_FONT = "Inter";
var DEFAULT_TEXT_PERCENT = 8;
var DEFAULT_WEIGHT = 700;
var TOP = "top";
var Elements2 = class extends Motions {
  counter = { elements: 0, backdrops: 0 };
  /** Top-level backdrops come first in the timeline, so that a scene's own backdrop is always drawn over them. */
  globalBackdrops = [];
  layers = [];
  newLayer(id, block, parent) {
    return {
      id,
      kind: "group",
      parent,
      scene: block.scene?.info.name ?? null,
      of: null,
      words: null,
      start: block.start,
      end: block.end,
      shape: null,
      text: null,
      source: null,
      fill: null,
      stroke: null,
      shadow: null,
      tracks: {},
      slot: null,
      anchorX: 0.5,
      anchorY: 0.5,
      blend: "normal",
      motionBlur: true,
      step: null,
      fixed: false,
      z: 0,
      clip: false,
      flat: false,
      mask: null,
      effects: []
    };
  }
  /** `bg PAINT`: a layer that fills the frame for as long as its block lasts. */
  backdrop(stmt, block) {
    const counter = block.scene?.counter ?? this.counter;
    const number = ++counter.backdrops;
    const id = stmt.id ?? `${block.scene?.info.name ?? TOP}/bg${number}`;
    this.statement(id, stmt, block.start, block.end);
    const fill = this.paint(stmt.paint, '"bg"');
    if (fill === void 0 || fill === null)
      return;
    const layer = this.newLayer(id, block, null);
    layer.kind = "backdrop";
    layer.fill = fill;
    (block.scene === null ? this.globalBackdrops : this.layers).push(layer);
  }
  element(stmt, parent, parentId) {
    const counter = parent.scene?.counter ?? this.counter;
    const number = ++counter.elements;
    const id = stmt.id ?? `${parent.scene?.info.name ?? TOP}/${number}`;
    const block = this.bounds(stmt, parent);
    const layer = this.newLayer(id, block, parentId);
    this.header(stmt, layer);
    this.layers.push(layer);
    this.statement(id, stmt, block.start, block.end);
    this.properties(stmt, layer, block);
    if (stmt.element !== "group")
      return;
    for (const child of stmt.body) {
      if (child.kind === "element")
        this.element(child, block, id);
    }
  }
  /** When an element starts and ends: its parent's bounds, unless `at` and `for` say otherwise. */
  bounds(stmt, parent) {
    let { t0, t1, sound } = parent;
    const home = parent.kind === "element" ? "the group it is in" : this.where(parent);
    if (stmt.at !== void 0) {
      const t = this.time(stmt.at, parent, '"at"');
      if (t === void 0)
        sound = false;
      else if (t <= parent.t0 - SLACK) {
        if (parent.sound)
          this.report("E304", stmt.at.span, `this element starts before ${home} does`);
        sound = false;
      } else
        t0 = Math.max(t, parent.t0);
    }
    if (stmt.duration !== void 0) {
      const d = this.duration(stmt.duration, '"for"');
      if (d === void 0)
        sound = false;
      else if (d <= 0) {
        this.report("E303", stmt.duration.span, "an element lasts longer than zero");
        sound = false;
      } else {
        t1 = t0 + d;
        if (t1 > parent.t1 && t1 < parent.t1 + SLACK)
          t1 = parent.t1;
      }
    }
    const start = round(t0);
    const end = round(t1);
    if (sound && (start > parent.end || end > parent.end)) {
      const over = start > parent.end ? "starts" : "ends";
      this.report("E302", stmt.span, `this element ${over} after ${home} ends (frame ${over === "starts" ? start : end}, and the end is frame ${parent.end})`);
      sound = false;
    } else if (sound && start >= end) {
      this.report("E303", (stmt.duration ?? stmt.at ?? stmt).span, "this element lasts no frames at all");
      sound = false;
    }
    return { t0, t1: Math.max(t0, t1), start, end: Math.max(start, end), scene: parent.scene, kind: "element", sound };
  }
  /** What the header of an element says it is: a shape with its numbers, a text, or an image. */
  header(stmt, layer) {
    const args = stmt.args;
    let failed = false;
    const num3 = (value2, kind, what2) => {
      if (failed || value2 === void 0)
        return 0;
      const n = this.number(value2, kind, what2);
      if (n === void 0)
        failed = true;
      return n ?? 0;
    };
    const size2 = (value2, what2) => {
      const n = num3(value2, "length", what2);
      if (n >= 0)
        return n;
      this.report("E209", value2.span, `${what2} cannot be negative`);
      failed = true;
      return 0;
    };
    const count2 = (value2, parts, of) => {
      const n = num3(value2, "number", `the number of ${parts}`);
      if (failed || Number.isInteger(n) && n >= 3)
        return n;
      this.report("E209", value2.span, `${of} has a whole number of ${parts}, 3 or more`);
      failed = true;
      return 3;
    };
    switch (stmt.element) {
      case "group":
        return;
      case "rect": {
        const w = size2(args[0], "the width of a rect");
        const h = size2(args[1], "the height of a rect");
        layer.shape = { kind: "rect", w, h, radius: stmt.radius === void 0 ? 0 : size2(stmt.radius, "the radius of a rect") };
        break;
      }
      case "ellipse": {
        const w = size2(args[0], "the width of an ellipse");
        layer.shape = { kind: "ellipse", w, h: size2(args[1], "the height of an ellipse") };
        break;
      }
      case "poly": {
        const sides = count2(args[0], "sides", "a polygon");
        layer.shape = { kind: "poly", sides, r: size2(args[1], "the radius of a polygon") };
        break;
      }
      case "star": {
        const points = count2(args[0], "points", "a star");
        const r = size2(args[1], "the outer radius of a star");
        layer.shape = { kind: "star", points, r, inner: size2(args[2], "the inner radius of a star") };
        break;
      }
      case "line": {
        const x1 = num3(args[0], "length", "x1");
        const y1 = num3(args[1], "length", "y1");
        const x2 = num3(args[2], "length", "x2");
        layer.shape = { kind: "line", x1, y1, x2, y2: num3(args[3], "length", "y2") };
        break;
      }
      case "path":
        layer.shape = { kind: "path", d: (args[0] === void 0 ? void 0 : this.pathData(args[0])) ?? "" };
        break;
      case "text":
        layer.kind = "text";
        layer.text = {
          text: (args[0] === void 0 ? void 0 : this.string(args[0], "a text")) ?? "",
          font: DEFAULT_FONT,
          size: tidy(DEFAULT_TEXT_PERCENT * this.height / 100),
          weight: DEFAULT_WEIGHT,
          color: [1, 1, 1, 1],
          align: "center",
          tracking: 0,
          stroke: null
        };
        layer.words = layer.text.text;
        return;
      case "image": {
        layer.kind = "image";
        const arg2 = args[0];
        if (arg2 === void 0 || arg2.kind !== "ident")
          return;
        const rec = this.images.get(arg2.name);
        if (rec === void 0) {
          this.misspelt("E201", arg2.span, `unknown image "${arg2.name}": an image is declared at the top level, as image ${arg2.name} = "path"`, arg2.name, [...this.images.keys()]);
          return;
        }
        rec.used = true;
        if (!Object.hasOwn(this.sources, rec.source.id))
          put(this.sources, rec.source.id, { ...rec.source });
        layer.source = rec.source.id;
        return;
      }
    }
    layer.kind = "shape";
    layer.fill = { kind: "solid", color: [1, 1, 1, 1] };
  }
  /** The properties written under an element: the fixed ones go on the layer, the rest become tracks. */
  properties(stmt, layer, block) {
    const props = stmt.body.filter((s) => s.kind === "prop");
    const movingFill = props.some((p) => p.name === "fill" && (p.chain.steps.length > 0 || p.chain.at !== void 0));
    const motions = [];
    const fixed = /* @__PURE__ */ new Map();
    let stroke = null;
    let dash = null;
    for (const p of props) {
      const spec = this.property(p, stmt.element);
      if (spec !== void 0 && spec.tracks !== null && (spec.name !== "fill" || movingFill)) {
        const m = this.motion(p, spec, block);
        if (m !== void 0)
          motions.push(m);
        if (p.id !== void 0)
          this.statement(p.id, p, m === void 0 ? block.start : round(m.t0), block.end);
        continue;
      }
      if (p.id !== void 0)
        this.statement(p.id, p, block.start, block.end);
      if (spec === void 0)
        continue;
      if (p.chain.steps.length > 0 || p.chain.at !== void 0) {
        this.report("E212", p.nameSpan, `"${p.name}" is fixed for the whole element: it cannot change over time`);
        continue;
      }
      const first2 = fixed.get(p.name);
      if (first2 !== void 0) {
        this.report("E305", p.span, `"${p.name}" is already set on line ${first2.span.line}`);
        continue;
      }
      fixed.set(p.name, p);
      const values = p.chain.start;
      switch (spec.name) {
        case "anchor": {
          const v = this.numbers(spec, values);
          if (v !== void 0)
            [layer.anchorX, layer.anchorY] = [v[0], v[1]];
          break;
        }
        case "blend": {
          const mode = this.count(spec, values) ? this.word(values[0], BLEND_MODES, "blend") : void 0;
          if (mode !== void 0)
            layer.blend = mode;
          break;
        }
        case "blur": {
          const on = this.count(spec, values) ? this.word(values[0], ["on", "off"], "blur") : void 0;
          if (on !== void 0)
            layer.motionBlur = on === "on";
          break;
        }
        case "fill": {
          const paint2 = this.count(spec, values) ? this.paint(values[0], '"fill"') : void 0;
          if (paint2 !== void 0)
            layer.fill = paint2;
          break;
        }
        case "stroke": {
          if (values.length === 1 && isNone(values[0]))
            break;
          if (!this.count(spec, values))
            break;
          const color = this.color(values[0], 'the colour of "stroke"');
          const width = color === void 0 ? void 0 : this.number(values[1], "length", 'the width of "stroke"');
          if (color === void 0 || width === void 0)
            break;
          if (width < 0)
            this.report("E209", values[1].span, "the width of a stroke cannot be negative");
          else
            stroke = { color, width };
          break;
        }
        case "dash":
          dash = this.numbers(spec, values) ?? null;
          break;
        case "shadow": {
          if (values.length === 1 && isNone(values[0]))
            break;
          if (!this.count(spec, values))
            break;
          const color = this.color(values[0], 'the colour of "shadow"');
          const blur = color === void 0 ? void 0 : this.number(values[1], "length", 'the blur of "shadow"');
          if (blur !== void 0 && blur < 0) {
            this.report("E209", values[1].span, "the blur of a shadow cannot be negative");
            break;
          }
          const x = blur === void 0 ? void 0 : this.number(values[2], "length", 'the X of "shadow"');
          const y = x === void 0 ? void 0 : this.number(values[3], "length", 'the Y of "shadow"');
          if (color !== void 0 && blur !== void 0 && x !== void 0 && y !== void 0)
            layer.shadow = { color, blur, x, y };
          break;
        }
        case "font": {
          const font = this.count(spec, values) ? this.font(values[0]) : void 0;
          if (font !== void 0 && layer.text !== null)
            layer.text.font = font;
          break;
        }
        case "size": {
          const v = this.numbers(spec, values);
          if (v !== void 0 && layer.text !== null)
            layer.text.size = v[0];
          break;
        }
        case "weight": {
          const v = this.numbers(spec, values);
          if (v === void 0 || layer.text === null)
            break;
          if (Number.isInteger(v[0]))
            layer.text.weight = v[0];
          else
            this.report("E209", values[0].span, `"weight" is ${spec.rangeText}`);
          break;
        }
        case "color": {
          const color = this.count(spec, values) ? this.color(values[0], '"color"') : void 0;
          if (color !== void 0 && layer.text !== null)
            layer.text.color = color;
          break;
        }
        case "align": {
          const align = this.count(spec, values) ? this.word(values[0], ALIGNMENTS, "align") : void 0;
          if (align !== void 0 && layer.text !== null)
            layer.text.align = align;
          break;
        }
        case "tracking": {
          const v = this.numbers(spec, values);
          if (v !== void 0 && layer.text !== null)
            layer.text.tracking = v[0];
          break;
        }
      }
    }
    if (stroke !== null && layer.text !== null)
      layer.text.stroke = stroke;
    else if (stroke !== null)
      layer.stroke = { color: stroke.color, width: stroke.width, dash };
    layer.tracks = this.tracksOf(motions, LAYER_TRACKS, block, (track) => this.atRest(layer, track));
    const { fillR, fillG, fillB, fillA } = layer.tracks;
    if (fillR !== void 0 && fillG !== void 0 && fillB !== void 0 && fillA !== void 0) {
      layer.fill = { kind: "solid", color: [fillR.keys[0].v, fillG.keys[0].v, fillB.keys[0].v, fillA.keys[0].v] };
    }
  }
  /** A font family, which has to be one the caller offers. */
  font(value2) {
    const v = this.deref(value2);
    if (v === void 0)
      return void 0;
    if (v.kind !== "str") {
      if (v.kind === "ident")
        this.misspelt("E201", v.span, `unknown name "${v.name}"`, v.name, this.letsOf("str"));
      else
        this.report("E204", value2.span, `"font" is the name of a font in quotes, not ${describeValue(v)}`);
      return void 0;
    }
    if (this.elsewhere(v.value, v.span))
      return void 0;
    const fonts = this.input.fonts ?? [];
    if (isFontFile(v.value)) {
      this.report("E208", v.span, `${quoteString(v.value)} is a font file, and font files cannot be used yet: the fonts are ${fonts.join(", ")}`);
      return void 0;
    }
    if (fonts.includes(v.value))
      return v.value;
    const found = suggest(v.value, fonts);
    this.report("E208", v.span, `unknown font ${quoteString(v.value)}: the fonts are ${fonts.join(", ")}`, correction(v.span, found, found && quoteString(found.suggestion)));
    return void 0;
  }
  /** The value a track has when nothing is written on it: what a step starts from. These are the defaults `placement.ts` and `recipe.ts` use. */
  atRest(layer, track) {
    const shape = layer.shape;
    switch (track) {
      case "posX":
        return restPosition(layer, this.width, this.height)[0];
      case "posY":
        return restPosition(layer, this.width, this.height)[1];
      case "scaleX":
      case "scaleY":
      case "opacity":
      case "trimEnd":
        return 1;
      case "w":
        if (shape !== null)
          return shape.kind === "rect" || shape.kind === "ellipse" ? shape.w : 0;
        return layer.source !== null ? this.sources[layer.source]?.width ?? 0 : 0;
      case "h":
        if (shape !== null)
          return shape.kind === "rect" || shape.kind === "ellipse" ? shape.h : 0;
        return layer.source !== null ? this.sources[layer.source]?.height ?? 0 : 0;
      case "radius":
        return shape !== null && shape.kind === "rect" ? shape.radius : 0;
      case "fillR":
      case "fillG":
      case "fillB":
      case "fillA": {
        const color = layer.fill !== null && layer.fill.kind === "solid" ? layer.fill.color : [1, 1, 1, 1];
        return color["RGBA".indexOf(track[4])];
      }
      default:
        return 0;
    }
  }
};

// packages/lang/dist/compile/piece.js
var MAX_PIECE = 5e5;
var DEFAULT_LENS = 50;
var AT_REST = new Map(PROPERTIES2.flatMap(({ scope, tracks, defaults }) => scope === "element" || tracks === null ? [] : tracks.map((track, i) => [track, defaults?.[i] ?? 0])));
var LOOK = ["lookX", "lookY", "lookZ"];
var Piece = class extends Elements2 {
  lens = DEFAULT_LENS;
  scenes = [];
  sceneOf = /* @__PURE__ */ new Map();
  audio = [];
  /** The camera and finish statements written at the top level. */
  pieceMotions = [];
  flashes = [];
  /** Whether the piece animates its camera's `look`. */
  pieceLooksAround = false;
  // ---- settings ----
  readLens() {
    const s = this.lensStmt;
    if (s === void 0)
      return;
    const lens = this.number(s.value, "number", "the lens");
    if (lens === void 0)
      return;
    if (lens > 0)
      this.lens = lens;
    else
      this.report("E209", s.value.span, "the lens is a focal length of more than zero");
  }
  readMusic() {
    const s = this.musicStmt;
    if (s === void 0)
      return;
    let sourceIn = 0;
    let gainDb = 0;
    let failed = false;
    if (s.from !== void 0) {
      const frames2 = this.time(s.from, this.piece(), '"from"');
      if (frames2 === void 0)
        failed = true;
      else if (frames2 < -EPS) {
        this.report("E304", s.from.span, "the music cannot start from before the beginning of its file");
        failed = true;
      } else
        sourceIn = tidy(frames2 / this.fps);
    }
    if (s.gain !== void 0 && !failed) {
      const gain = this.number(s.gain, "gain", '"gain"');
      if (gain === void 0)
        failed = true;
      else
        gainDb = gain;
    }
    const path = s.path.value;
    if (this.elsewhere(path, s.path.span))
      return;
    const meta = this.lookUp(path);
    if (meta === null || !("kind" in meta) || meta.kind !== "audio") {
      this.report("W405", s.path.span, meta === null ? `the file ${quoteString(path)} was not found: the piece has no music` : "problem" in meta ? `${quoteString(path)} cannot be used: ${meta.problem}; the piece has no music` : `${quoteString(path)} is not a sound file: the piece has no music`);
      return;
    }
    if (failed)
      return;
    if (s.from !== void 0 && meta.duration > 0 && sourceIn >= meta.duration - EPS / this.fps) {
      this.report("E302", s.from.span, `the music starts ${sourceIn}s into ${quoteString(path)}, which is ${tidy(meta.duration)}s long: there is nothing left of it to hear`);
      return;
    }
    put(this.sources, meta.id, { id: meta.id, kind: "audio", path: meta.path, duration: meta.duration, width: meta.width, height: meta.height });
    this.audio.push({ source: meta.id, start: 0, sourceIn, gainDb });
  }
  /** Lays the scenes end to end, on an exact running total, so that rounding never adds up. */
  readScenes(body) {
    let cursor = 0;
    for (const s of body) {
      if (s.kind !== "scene")
        continue;
      const first2 = this.sceneByName.get(s.name);
      if (s.name === TOP)
        this.report("E206", s.nameSpan, `a scene cannot be named "${TOP}": that name numbers the elements outside every scene`);
      else if (first2 !== void 0)
        this.report("E206", s.nameSpan, `the scene "${s.name}" is already defined on line ${first2.stmt.span.line}`);
      let frames2;
      if (s.duration === void 0)
        this.report("E301", s.span, `the scene "${s.name}" needs a duration: write it as "scene ${s.name} for 2s"`);
      else {
        const d = this.duration(s.duration, "the duration of a scene");
        if (d !== void 0 && d <= 0)
          this.report("E303", s.duration.span, "a scene lasts longer than zero");
        else
          frames2 = d;
      }
      const t0 = cursor;
      const start = round(t0);
      if (frames2 !== void 0 && cursor + frames2 > MAX_PIECE) {
        const count2 = (n) => String(n).replace(/\B(?=(\d{3})+$)/g, ",");
        this.report("E209", s.duration?.span ?? s.span, `the piece is too long: it can have ${count2(MAX_PIECE)} frames, which is ${Math.floor(MAX_PIECE / this.fps / 60)} minutes at ${this.fps} fps, and this scene ends at frame ${count2(Math.ceil(cursor + frames2))}`);
        frames2 = void 0;
      }
      cursor += frames2 ?? 0;
      const end = round(cursor);
      if (frames2 !== void 0 && end <= start) {
        this.report("E303", s.duration?.span ?? s.span, `the scene "${s.name}" is shorter than one frame`);
        frames2 = void 0;
      }
      const info = { name: s.name, start, end, intent: s.intent?.value ?? null, notes: [], origin: this.origin(s), camera: {}, finish: {}, effects: [], transition: null };
      const rec = { stmt: s, info, t0, t1: cursor, sound: frames2 !== void 0, counter: { elements: 0, backdrops: 0 }, motions: [] };
      this.scenes.push(rec);
      this.sceneOf.set(s, rec);
      if (first2 === void 0)
        this.sceneByName.set(s.name, rec);
    }
    this.t1 = cursor;
    this.end = round(cursor);
  }
  origin(s) {
    if (s.origin === void 0)
      return [0, 0, 0];
    const x = this.number(s.origin[0], "lengthX", "the X of an origin");
    const y = x === void 0 ? void 0 : this.number(s.origin[1], "lengthY", "the Y of an origin");
    const z = y === void 0 ? void 0 : this.number(s.origin[2], "length", "the Z of an origin");
    return x === void 0 || y === void 0 || z === void 0 ? [0, 0, 0] : [x, y, z];
  }
  // ---- the body ----
  walk(body) {
    const piece2 = this.piece();
    for (const s of body) {
      switch (s.kind) {
        case "scene":
          this.scene(this.sceneOf.get(s));
          break;
        case "element":
          this.element(s, piece2, null);
          break;
        case "bg":
          this.backdrop(s, piece2);
          break;
        case "prop":
          this.pieceProperty(s, piece2);
          break;
        case "flash":
          this.flash(s, piece2);
          break;
        case "blank":
        case "comment":
          break;
        default:
          if (s.id !== void 0)
            this.statement(s.id, s, 0, this.end);
      }
    }
  }
  sceneBlock(rec) {
    return { t0: rec.t0, t1: rec.t1, start: rec.info.start, end: rec.info.end, scene: rec, kind: "scene", sound: rec.sound };
  }
  scene(rec) {
    const { stmt, info } = rec;
    const block = this.sceneBlock(rec);
    if (stmt.id !== void 0)
      this.statement(stmt.id, stmt, info.start, info.end);
    for (const s of stmt.body) {
      switch (s.kind) {
        case "note":
          info.notes.push(s.text.value);
          if (s.id !== void 0)
            this.statement(s.id, s, info.start, info.end);
          break;
        case "bg":
          this.backdrop(s, block);
          break;
        case "element":
          this.element(s, block, null);
          break;
        case "prop":
          this.pieceProperty(s, block);
          break;
        case "flash":
          this.flash(s, block);
          break;
        default:
          break;
      }
    }
  }
  // ---- camera and finish ----
  /** A camera or finish statement, in a scene or at the top level. */
  pieceProperty(p, block) {
    const spec = this.property(p, "scene");
    let m;
    if (spec !== void 0) {
      m = this.motion(p, spec, block, spec.name === "look" ? block.scene?.info.origin : void 0);
      if (m !== void 0 && block.scene !== null && block.sound && m.t1 >= block.t1 + SLACK) {
        const moved = p.chain.at !== void 0 && p.chain.steps.length > 1 ? ' (its "at" moves every step, not the last one alone)' : "";
        this.report("E302", p.span, `this animation runs past the end of the scene "${block.scene.info.name}", where "${p.name}" reverts${moved}: shorten it, or write it at the top level`);
        m = void 0;
      }
      if (m !== void 0)
        (block.scene?.motions ?? this.pieceMotions).push(m);
    }
    if (p.id !== void 0)
      this.statement(p.id, p, m === void 0 ? block.start : round(m.t0), block.end);
  }
  flash(stmt, block) {
    const color = this.color(stmt.color, '"flash"');
    let t0 = block.t0;
    let length;
    let failed = color === void 0;
    if (!failed) {
      length = this.duration(stmt.duration, "the length of a flash");
      if (length === void 0)
        failed = true;
      else if (length <= 0) {
        this.report("E303", stmt.duration.span, "a flash lasts longer than zero");
        failed = true;
      }
    }
    if (!failed && stmt.at !== void 0) {
      const at = this.time(stmt.at, block, '"at"');
      if (at === void 0)
        failed = true;
      else if (block.sound && at <= block.t0 - SLACK) {
        this.report("E304", stmt.at.span, `a flash cannot start before ${this.where(block)} does`);
        failed = true;
      } else if (this.startsTooLate("a flash", at, block, stmt.at.span))
        failed = true;
      else
        t0 = block.sound ? Math.max(at, block.t0) : at;
    }
    if (!failed && color !== void 0 && length !== void 0)
      this.flashes.push({ stmt, t0, t1: t0 + length, color });
    if (stmt.id !== void 0)
      this.statement(stmt.id, stmt, round(t0), round(t0) + (length ?? 0));
  }
  /** The value of a camera or finish track when nothing is written on it. */
  untouched(track) {
    return track === "lookX" ? this.width / 2 : track === "lookY" ? this.height / 2 : AT_REST.get(track);
  }
  /**
   * What a scene sets of the camera and the finish, and only that: what it
   * leaves out is the piece's (camera.ts in the timeline puts the two
   * together). So a step in a scene starts from what the piece has on its
   * first frame.
   *
   * `look` has one more rule, because the scene may be elsewhere in the world.
   * Where it says nothing of where it looks, its camera goes along to its
   * origin, by as much as that is away; and what it leaves out of a `look` of
   * its own is there too. A `look` that the piece animates is a way through
   * the world: a scene either leaves the camera on it or looks by itself.
   */
  sceneTracks(rec, camera, finish) {
    const { info, motions } = rec;
    const block = this.sceneBlock(rec);
    const home = (axis) => {
      const name2 = LOOK[axis];
      const still = this.pieceLooksAround ? void 0 : camera[name2];
      return tidy(info.origin[axis] + evalTrack(still, 0, this.untouched(name2)));
    };
    const atRest = (track) => {
      const axis = LOOK.indexOf(track);
      return axis < 0 ? evalTrack(camera[track] ?? finish[track], info.start, this.untouched(track)) : home(axis);
    };
    const own = this.tracksOf(motions, CAMERA_TRACKS, block, atRest);
    info.finish = this.tracksOf(motions, FINISH_TRACKS, block, atRest);
    const look2 = {};
    const alongOrigin = !this.pieceLooksAround || motions.some((m) => m.name === "look");
    LOOK.forEach((name2, axis) => {
      const written = own[name2];
      if (written !== void 0)
        look2[name2] = written;
      else if (alongOrigin && (this.pieceLooksAround || info.origin[axis] !== 0))
        look2[name2] = { keys: [{ f: info.start, v: home(axis) }] };
    });
    info.camera = { ...look2, ...own };
  }
  /**
   * A flash is a one-shot: full on the frame it starts on, gone its length
   * later, eased with `arrive`. The curve falls so steeply that a start
   * between two frames would have the first of them drawn at a tenth of the
   * flash or less, so the whole of it moves to the frame. Its colour is held
   * from its start.
   */
  flashTracks() {
    const sorted = [...this.flashes].sort((a, b) => a.t0 - b.t0 || a.stmt.span.line - b.stmt.span.line);
    const kept = [];
    for (const fl of sorted) {
      const prev = kept[kept.length - 1];
      if (prev !== void 0 && (fl.t0 < prev.t1 - EPS || fl.t0 <= prev.t0 + EPS)) {
        const [first2, second] = prev.stmt.span.line <= fl.stmt.span.line ? [prev, fl] : [fl, prev];
        this.report("E305", second.stmt.span, `this flash overlaps the one on line ${first2.stmt.span.line}`);
        continue;
      }
      kept.push(fl);
    }
    if (kept.length === 0)
      return {};
    const flash = [];
    const channels = [[], [], []];
    if (round(kept[0].t0) > 0)
      flash.push({ f: 0, v: 0, ease: hold() });
    for (const fl of kept) {
      const start = round(fl.t0);
      jump(flash, start, fl.color[3]);
      flash.push({ f: tidy(start + fl.t1 - fl.t0), v: 0, ease: copyEase(EASINGS.arrive) });
      channels.forEach((keys, i) => jump(keys, start, fl.color[i]));
    }
    const track = (keys) => ({ keys });
    return { flash: track(flash), flashR: track(channels[0]), flashG: track(channels[1]), flashB: track(channels[2]) };
  }
  /** The camera and the finish: of each scene, which goes with the scene, and of the piece. */
  pieceTracks() {
    const atRest = (track) => this.untouched(track);
    const camera = this.tracksOf(this.pieceMotions, CAMERA_TRACKS, this.piece(), atRest);
    const finish = this.tracksOf(this.pieceMotions, FINISH_TRACKS, this.piece(), atRest);
    this.pieceLooksAround = LOOK.some((name2) => (camera[name2]?.keys.length ?? 0) > 1);
    for (const rec of this.scenes)
      this.sceneTracks(rec, camera, finish);
    return { camera, finish: { ...finish, ...this.flashTracks() } };
  }
};

// packages/lang/dist/compile/compile.js
function collectRefs(ast) {
  const sources = [];
  const fonts = [];
  const lets = /* @__PURE__ */ new Map();
  for (const s of ast.body)
    if (s.kind === "let" && !lets.has(s.name))
      lets.set(s.name, s.value);
  const add = (list2, item) => {
    if (!list2.includes(item))
      list2.push(item);
  };
  for (const s of everyStatement(ast.body)) {
    if (s.kind === "music" || s.kind === "imageDecl")
      add(sources, s.path.value);
    else if (s.kind === "prop" && s.name === "font") {
      let v = s.chain.start[0];
      for (let hops = 0; v !== void 0 && v.kind === "ident" && hops <= lets.size; hops++)
        v = lets.get(v.name);
      if (v !== void 0 && v.kind === "str")
        add(fonts, v.value);
    }
  }
  return { sources, fonts };
}
var Compiler = class extends Piece {
  ast;
  constructor(input, ast) {
    super(input);
    this.ast = ast;
  }
  run() {
    const body = this.ast.body;
    this.registerIds(body);
    this.declare(body);
    this.readProject();
    this.readTempo();
    this.readLens();
    for (const rec of this.palette.values())
      this.paletteColor(rec);
    this.readScenes(body);
    for (const rec of this.marks.values())
      this.markFrame(rec, rec.stmt.nameSpan);
    this.walk(body);
    this.readMusic();
    const { camera, finish } = this.pieceTracks();
    if (this.scenes.length === 0) {
      this.report("W404", this.project?.span ?? FIRST, 'the piece has no scenes, so it has no length: add one, such as "scene one for 2s:"');
    }
    this.warnUnused();
    const palette = {};
    for (const [name2, rec] of this.palette)
      if (rec.color !== void 0)
        put(palette, name2, copyColor(rec.color));
    const marks = {};
    for (const [name2, rec] of this.marks)
      if (rec.frame !== void 0)
        put(marks, name2, rec.frame);
    return {
      version: 3,
      name: this.name,
      width: this.width,
      height: this.height,
      fps: this.fps,
      duration: this.end,
      tempo: this.tempoStmt !== void 0 && this.tempo !== null ? { bpm: this.tempo.bpm, offset: this.tempo.offset } : null,
      palette,
      sources: this.sources,
      layers: [...this.globalBackdrops, ...this.layers],
      camera: { lens: this.lens, tracks: camera },
      finish,
      audio: this.audio,
      marks,
      scenes: this.scenes.map((s) => s.info),
      statements: this.statements
    };
  }
};
function compileParsed(parsed, input) {
  if (parsed.diagnostics.some((d) => d.severity === "error"))
    return { timeline: null, diagnostics: parsed.diagnostics };
  const compiler = new Compiler(input, parsed.ast);
  const timeline = compiler.run();
  const diagnostics = [...parsed.diagnostics, ...compiler.diagnostics].sort((a, b) => a.line - b.line || a.col - b.col);
  return { timeline: diagnostics.some((d) => d.severity === "error") ? null : timeline, diagnostics };
}

// packages/lang/dist/fmt.js
function plainNumber(n) {
  const text2 = String(n);
  const e = text2.indexOf("e");
  if (e < 0)
    return text2;
  const negative = text2.startsWith("-");
  const [whole = "", fraction = ""] = text2.slice(negative ? 1 : 0, e).split(".");
  const digits = whole + fraction;
  const point = whole.length + Number(text2.slice(e + 1));
  let out;
  if (point <= 0)
    out = `0.${"0".repeat(-point)}${digits}`;
  else if (point >= digits.length)
    out = digits + "0".repeat(point - digits.length);
  else
    out = `${digits.slice(0, point)}.${digits.slice(point)}`;
  return negative ? `-${out}` : out;
}
function timesHundred(n) {
  const text2 = plainNumber(n);
  const negative = text2.startsWith("-");
  const [whole = "", fraction = ""] = (negative ? text2.slice(1) : text2).split(".");
  const padded = fraction.padEnd(2, "0");
  const moved = `${whole}${padded.slice(0, 2)}.${padded.slice(2)}0`;
  return Number(negative ? `-${moved}` : moved);
}
function unitFor(kind) {
  switch (kind) {
    case "percent":
      return "%";
    case "length":
    case "lengthX":
    case "lengthY":
      return "px";
    case "angle":
      return "deg";
    case "gain":
      return "db";
    default:
      return void 0;
  }
}
var ANY_FRAME = { width: 1, height: 1 };
function settle(v, kind) {
  if (v === void 0 || v.kind !== "num" || v.unit !== "")
    return;
  const unit = unitFor(kind);
  if (unit === void 0)
    return;
  const value2 = unit === "%" ? timesHundred(v.value) : v.value;
  if (Math.abs(value2) > MAX_NUMBER2)
    return;
  if (convert(value2, unit, kind, ANY_FRAME) !== convert(v.value, "", kind, ANY_FRAME))
    return;
  v.value = value2;
  v.unit = unit;
}
function slotsOf(name2, place) {
  const found = findProperty(name2, place);
  if (typeof found !== "string")
    return found.slots;
  const slots = [];
  if (found === "unknown")
    return slots;
  for (const spec of PROPERTIES2) {
    if (spec.name !== name2)
      continue;
    spec.slots.forEach((kind, i) => {
      if (i >= slots.length)
        slots.push(kind);
      else if (unitFor(slots[i]) !== unitFor(kind))
        slots[i] = void 0;
    });
  }
  return slots;
}
function settleUnits(file) {
  const stack = [{ body: file.body, place: "scene" }];
  for (let block = stack.pop(); block !== void 0; block = stack.pop()) {
    for (const s of block.body) {
      switch (s.kind) {
        case "prop": {
          const slots = slotsOf(s.name, block.place);
          for (const tuple2 of [s.chain.start, ...s.chain.steps.map((step) => step.values)])
            tuple2.forEach((v, i) => settle(v, slots[i]));
          break;
        }
        case "music":
          settle(s.gain, "gain");
          break;
        case "scene":
          if (s.origin !== void 0)
            ["lengthX", "lengthY", "length"].forEach((kind, i) => settle(s.origin[i], kind));
          stack.push({ body: s.body, place: "scene" });
          break;
        case "element":
          stack.push({ body: s.body, place: s.element });
          break;
        default:
          break;
      }
    }
  }
}
var num2 = (v) => plainNumber(v.value) + v.unit;
var scalar = (v) => v.kind === "num" ? num2(v) : v.name;
var arg = (v) => v.kind === "str" ? quoteString(v.value) : scalar(v);
var mpos = (v) => `@${plainNumber(v.bar)}:${plainNumber(v.beat)}${v.sixteenth === void 0 ? "" : `.${plainNumber(v.sixteenth)}`}`;
function value(v) {
  switch (v.kind) {
    case "num":
      return num2(v);
    case "color":
      return `#${v.hex}`;
    case "str":
      return quoteString(v.value);
    case "ident":
      return v.name;
    case "size":
      return `${plainNumber(v.w)}x${plainNumber(v.h)}`;
    case "fps":
      return `@${plainNumber(v.value)}`;
    case "mpos":
      return mpos(v);
    case "paint": {
      const parts = v.stops.map(value);
      if (v.angle !== void 0)
        parts.push(`${plainNumber(v.angle)}deg`);
      return `${v.paint}(${parts.join(", ")})`;
    }
  }
}
var tuple = (values) => values.map(value).join(" ");
function time(t) {
  const base = t.base.kind === "num" ? num2(t.base) : t.base.kind === "mpos" ? mpos(t.base) : t.base.name;
  return t.offset === void 0 ? base : base + t.offset.sign + scalar(t.offset.value);
}
function comment(text2) {
  if (text2 === "")
    return "#";
  return text2.startsWith("#") ? `#${text2}` : `# ${text2}`;
}
function head(s) {
  switch (s.kind) {
    case "project":
      return `project ${quoteString(s.name.value)}${s.size === void 0 ? "" : ` ${value(s.size)}`}${s.fps === void 0 ? "" : ` ${value(s.fps)}`}`;
    case "palette":
      return `palette ${s.entries.map((e) => `${e.name} ${value(e.color)}`).join(", ")}`;
    case "tempo":
      return `tempo ${scalar(s.bpm)}${s.offset === void 0 ? "" : ` offset ${time(s.offset)}`}`;
    case "music":
      return `music ${quoteString(s.path.value)}${s.from === void 0 ? "" : ` from ${time(s.from)}`}${s.gain === void 0 ? "" : ` gain ${scalar(s.gain)}`}`;
    case "imageDecl":
      return `image ${s.name} = ${quoteString(s.path.value)}`;
    case "let":
      return `let ${s.name} = ${value(s.value)}`;
    case "mark":
      return `mark ${s.name} at ${time(s.at)}`;
    case "lens":
      return `lens ${scalar(s.value)}`;
    case "bg":
      return `bg ${value(s.paint)}`;
    case "scene": {
      let out = `scene ${s.name}`;
      if (s.duration !== void 0)
        out += ` for ${scalar(s.duration)}`;
      if (s.origin !== void 0)
        out += ` origin ${s.origin.map(scalar).join(" ")}`;
      if (s.intent !== void 0)
        out += ` intent ${quoteString(s.intent.value)}`;
      return out;
    }
    case "note":
      return `note ${quoteString(s.text.value)}`;
    case "element": {
      let out = s.element;
      for (const a of s.args)
        out += ` ${arg(a)}`;
      if (s.radius !== void 0)
        out += ` radius ${scalar(s.radius)}`;
      if (s.at !== void 0)
        out += ` at ${time(s.at)}`;
      if (s.duration !== void 0)
        out += ` for ${scalar(s.duration)}`;
      return out;
    }
    case "prop": {
      let out = `${s.name} ${tuple(s.chain.start)}`;
      for (const step of s.chain.steps) {
        out += ` -> ${tuple(step.values)}`;
        if (step.ease !== void 0)
          out += ` ease ${step.ease}`;
        if (step.over !== void 0)
          out += ` over ${scalar(step.over)}`;
      }
      if (s.chain.at !== void 0)
        out += ` at ${time(s.chain.at)}`;
      return out;
    }
    case "flash":
      return `flash ${value(s.color)} ${scalar(s.duration)}${s.at === void 0 ? "" : ` at ${time(s.at)}`}`;
  }
}
var hasBlock = (s) => (s.kind === "scene" || s.kind === "element") && s.body.length > 0;
function print(file) {
  const lines = [];
  const stack = [{ body: file.body, next: 0, depth: 0 }];
  while (stack.length > 0) {
    const top = stack[stack.length - 1];
    const s = top.body[top.next++];
    if (s === void 0) {
      stack.pop();
      continue;
    }
    if (s.kind === "blank") {
      if (lines.length > 0 && lines[lines.length - 1] !== "")
        lines.push("");
      continue;
    }
    let text2;
    if (s.kind === "comment")
      text2 = comment(s.text);
    else {
      text2 = head(s);
      if (hasBlock(s))
        text2 += ":";
      if (s.id !== void 0)
        text2 += `  #${s.id}`;
      if (s.comment !== void 0)
        text2 += `  ${comment(s.comment)}`;
    }
    lines.push("  ".repeat(top.depth) + text2);
    if (hasBlock(s))
      stack.push({ body: s.body, next: 0, depth: top.depth + 1 });
  }
  while (lines.length > 0 && lines[lines.length - 1] === "")
    lines.pop();
  return lines;
}
var POSITIONS = /* @__PURE__ */ new Set(["span", "idSpan", "nameSpan", "easeSpan"]);
function same(a, b) {
  if (a === b)
    return true;
  if (typeof a !== "object" || typeof b !== "object" || a === null || b === null)
    return false;
  if (Array.isArray(a) || Array.isArray(b)) {
    return Array.isArray(a) && Array.isArray(b) && a.length === b.length && a.every((item, i) => same(item, b[i]));
  }
  const x = a;
  const y = b;
  const said = (o) => Object.keys(o).filter((k) => !POSITIONS.has(k) && k !== "body" && o[k] !== void 0);
  const keys = said(x);
  return keys.length === said(y).length && keys.every((k) => Object.hasOwn(y, k) && same(x[k], y[k]));
}
function sameTree(a, b) {
  const lines = (body) => body.filter((s) => s.kind !== "blank");
  const stack = [[lines(a.body), lines(b.body)]];
  for (let pair = stack.pop(); pair !== void 0; pair = stack.pop()) {
    const [x, y] = pair;
    if (x.length !== y.length)
      return false;
    for (let i = 0; i < x.length; i++) {
      const s = x[i];
      const t = y[i];
      if (!same(s, t))
        return false;
      if ((s.kind === "scene" || s.kind === "element") && (t.kind === "scene" || t.kind === "element"))
        stack.push([lines(s.body), lines(t.body)]);
    }
  }
  return true;
}
function reprint(text2, file) {
  const { ast, diagnostics } = parse(text2, file);
  if (diagnostics.some((d) => d.severity === "error"))
    return null;
  settleUnits(ast);
  const firstBreak = text2.indexOf("\n");
  const eol = firstBreak > 0 && text2[firstBreak - 1] === "\r" ? "\r\n" : "\n";
  const bom = text2.charCodeAt(0) === 65279 ? "\uFEFF" : "";
  return { text: bom + print(ast).map((line) => line + eol).join(""), tree: ast };
}
function format(text2, file) {
  const printed = reprint(text2, file);
  if (printed === null)
    return text2;
  const again = parse(printed.text, file);
  if (again.diagnostics.length > 0 || !sameTree(printed.tree, again.ast))
    return text2;
  return printed.text;
}

// packages/lang/dist/fix.js
function applyFixes(text2, diagnostics) {
  const starts = [0];
  for (let i = 0; i < text2.length; i++)
    if (text2.charCodeAt(i) === 10)
      starts.push(i + 1);
  const offset2 = (line, col) => {
    if (!Number.isInteger(line) || !Number.isInteger(col) || line < 1 || line > starts.length || col < 1)
      return void 0;
    const start = starts[line - 1];
    let end = line < starts.length ? starts[line] - 1 : text2.length;
    if (end > start && text2.charCodeAt(end - 1) === 13)
      end--;
    const at = start + col - 1;
    return at <= end ? at : void 0;
  };
  const edits = [];
  for (const d of diagnostics) {
    const fix = d.fix;
    if (fix === void 0 || typeof fix.text !== "string")
      continue;
    const start = offset2(fix.line, fix.col);
    const end = offset2(fix.endLine, fix.endCol);
    if (start === void 0 || end === void 0 || end < start)
      continue;
    edits.push({ start, end, text: fix.text });
  }
  if (edits.length === 0)
    return text2;
  edits.sort((a, b) => a.start - b.start || a.end - b.end);
  const kept = [];
  for (const edit of edits) {
    const last = kept[kept.length - 1];
    if (last !== void 0) {
      if (edit.start < last.end)
        continue;
      if (edit.start === edit.end && last.start === last.end && edit.start === last.start)
        continue;
    }
    kept.push(edit);
  }
  let out = text2;
  for (let i = kept.length - 1; i >= 0; i--) {
    const edit = kept[i];
    out = out.slice(0, edit.start) + edit.text + out.slice(edit.end);
  }
  return out;
}

// packages/lang/dist/explain.js
function list(items) {
  return items.length < 2 ? items.join("") : `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`;
}
var propertiesOf2 = (scope) => [...new Set(PROPERTIES2.filter((p) => p.scope === scope).map((p) => p.name))];
var EXPLANATIONS = new Map([
  [
    "E101",
    "unexpected character",
    'The line holds a character that is not part of the language, and a line with one cannot be read at all. The usual causes are a string in single or curly quotes (strings take straight double quotes), a stray symbol such as "?" or ";", and a backslash inside a string that is not one of the escapes \\" \\\\ and \\n, which is how a Windows path goes wrong: write "assets/badge.png" or "assets\\\\badge.png". Delete or replace the character the diagnostic points at.'
  ],
  [
    "E102",
    "bad indentation",
    'The indentation of the file does not describe blocks. Blocks are indented with spaces, so a tab at the start of a line is reported; so are a line whose indentation matches no block that is open, a line indented under a statement that does not end with a colon, a first line that is indented, and a colon with nothing indented under it. Give every line of a block the same indentation, deeper than its header, and end the header of a scene or an element that has a body with ":". Any consistent width will do, and "vs fmt" rewrites it to two spaces.'
  ],
  [
    "E103",
    "unterminated string",
    'A string was opened with a double quote and the line ended before it was closed. A string cannot run over several lines: write \\n inside it for a line break, \\" for a quote that is part of the text and \\\\ for a backslash. Add the closing quote; if the string was meant to end earlier, look for a quote that was typed twice or left out.'
  ],
  [
    "E110",
    "unexpected token",
    'Every word on the line can be read, but together they do not make a statement. The message says what was expected and what was found instead. The usual cases are a value that is missing (a "scale" with nothing after it), a clause given twice (two "for" in one header), a statement in a place it cannot be (a "project" inside a scene, an element under an element that is not a group), an ID that is not the last thing on its line, a comment with no space after its "#", and a property given more or fewer values than it takes. When the diagnostic carries a fix, "vs check --fix" applies it.'
  ],
  [
    "E111",
    "unknown statement",
    'A line at the top level, or a line that ends with a colon, starts with a word that is neither a statement nor a property. The statements are project, palette, tempo, music, image, let, mark, lens, bg, scene, note and flash; the elements are group, rect, ellipse, poly, star, line, path, text and image. It is nearly always a misspelling: the diagnostic then suggests the nearest word, and "vs check --fix" puts it in when it is one slip away and no other word is.'
  ],
  [
    "E201",
    "unknown name",
    `A word stands where a value should be, and nothing by that name is defined. An image has to be declared at the top level, as image NAME = "path", before an element can draw it; a colour is a name from the palette line or one of ${list(Object.keys(COLOR_NAMES))}; any other name has to be defined with let NAME = VALUE. The code is also given to a let or a palette colour that is defined in terms of itself. Correct the spelling (the diagnostic suggests the nearest name that exists, and never puts in a colour by itself) or add the definition.`
  ],
  [
    "E202",
    "unknown property",
    `A line inside a block starts with a word that is not a property. An element takes ${list(propertiesOf2("element"))}, each on the kinds of element it applies to; a scene and the top level take the camera properties ${list(propertiesOf2("camera"))} and the finish properties ${list(propertiesOf2("finish"))}. The diagnostic suggests the nearest property that can be written in that place, and "vs check --fix" puts it in when it is one slip away and no other is.`
  ],
  [
    "E203",
    "unknown easing",
    `The name after "ease" is not an easing. The easings are ${list(Object.keys(EASINGS))}. A step with no "ease" uses ${DEFAULT_EASE}. The diagnostic suggests the nearest name, and "vs check --fix" puts it in when it is one slip away and no other is.`
  ],
  [
    "E204",
    "wrong unit",
    'A value has a unit, or is a kind of value, that its place cannot take. Times and durations are written in s, ms, f, b or bar; a length in px, or as a percent of the frame for the X and Y of "pos" and "look"; a percent in %, or as a bare ratio, so that "scale 1.05" is 105%; an angle in deg; a gain in db. The code is also given to a unit the language does not have ("40pt"), to a string or a colour where a number is needed, and to "none" where a colour is required. Rewrite the value in a unit the message names.'
  ],
  [
    "E205",
    "unknown mark or scene",
    'A point in time is given by a name that is not defined. A time can be a mark (declared with mark NAME at TIME), an edge of a scene written NAME.start or NAME.end, "scene.start" or "scene.end" for the scene the line is in, or "end" for the end of the block the line is in. The code is also given to a mark defined in terms of itself and to "scene.start" outside every scene. Check the spelling against the marks and the scenes of the file; the diagnostic suggests the nearest one, and leaves it to you to put it in.'
  ],
  [
    "E206",
    "duplicate name or ID",
    'Something that has to be unique is defined twice. Statement IDs (the "#name" at the end of a line) are unique in a file; lets, palette colours and marks share one set of names, which cannot include the names of the built-in colours, "none" or "end"; images have a set of their own, and so have scenes, none of which can be called "top"; and a file has one project, one tempo, one music and one lens line. Rename or remove the second definition: the message gives the line of the first.'
  ],
  [
    "E208",
    "unknown font",
    `The family named by "font" is not one that can be used. The fonts that come with Videoscript are ${list(BUNDLED_FONTS)}, and the message lists every family the project can use. The name is written in quotes, and upper and lower case matter. The diagnostic suggests the nearest family, and "vs check --fix" puts it in when it is one slip away and no other is. A font given as a file, such as "fonts/Mine.ttf", cannot be used yet, and nothing is suggested for it.`
  ],
  [
    "E209",
    "value out of range",
    'The value is the right kind of thing and outside what its place allows. Examples are a frame size or a frame rate beyond the limits, a frame with an odd number of pixels on a side, which no H.264 video can have, a piece of more than 500,000 frames, an opacity, trim, vignette or grain outside 0% to 100%, a negative size, radius or stroke width, a polygon or a star with fewer than three sides or points, a weight that is not a whole number from 1 to 1000, a temperature outside -1 to 1, a musical position that does not exist (bars, beats and sixteenths count from 1, with four beats to a bar), a word that is not one of the choices of "blend", "blur" or "align", groups nested too deep, path data that cannot be read to its end, and a number or a time too large to use. The message gives the range that is allowed, or says what is wrong at the place it points to.'
  ],
  [
    "E210",
    "beats used without tempo",
    'A time is written in beats ("2b"), in bars ("1bar") or as a musical position ("@17:3"), and the file has no tempo line to turn beats into seconds. Add a line such as "tempo 120" at the top level, with "offset TIME" when the first beat of the music is not at the very start, or write the time in seconds or frames. The code is given once in a file, at the first such time.'
  ],
  [
    "E211",
    "project needs a size and a frame rate",
    'A file starts with a project line that names the piece and gives the size of the frame and the frame rate, as in project "halo" 1080x1920 @60. The code is given when the line is missing, and when it is there without its size, its rate or both. Nothing else in the file can be placed in space or in time without them.'
  ],
  [
    "E212",
    "property does not apply to this element",
    'The property exists, and the place it is written in cannot take it. Some properties belong to certain elements: "radius" to a rect; "font", "weight", "color", "align" and "tracking" to a text; "fill", "dash" and "trim" to shapes; and a group takes only "pos", "scale", "rotate", "tilt" and "opacity". A property of an element cannot be written directly in a scene, and a camera or finish property cannot be written under an element. The code is also given when a property that is fixed for the whole element, such as "blend" or "font", is animated, and when a fill that changes over time is a gradient or "none". Move the line to where it belongs; the colour of a text is "color", and of a shape "fill".'
  ],
  [
    "E213",
    "path on the network",
    'An image, a music line or a font names a file on another machine: a path that starts with two slashes or two backslashes, or with "file://" and the name of a host. Only looking for such a file connects to that machine and tells it who you are, so nothing is looked for and the file does not compile. Copy the file into the folder of the .vs file and name it from there. A project that is on a network drive or a share as a whole works: a path relative to the .vs file is never refused.'
  ],
  [
    "E301",
    "scene needs a duration",
    'A scene header has no "for". Scenes play one after another and the piece ends when the last one does, so each has to say how long it lasts, as in "scene logo for 2s:". The duration can be in seconds, milliseconds, frames, beats or bars.'
  ],
  [
    "E302",
    "element extends past its scene",
    'The "at" and "for" of an element put its start or its end after the end of the scene, the group or the piece it is in, where it could never be drawn. The same code is given to a camera or finish animation written in a scene that would still be running when the scene ends, since the value goes back there; to a property or a flash that starts when its block is already over; and to music that starts "from" a point past the end of its file. A bare time on a property of an element counts from the start of that element and not of its scene, which is the usual cause. Another is an "at" after several steps: it moves all of them, and not the last one alone. Shorten the "for" or the "over", start earlier, make the scene longer, or write a camera move that should run across scenes at the top level.'
  ],
  [
    "E303",
    "zero or negative duration",
    'Something that takes time was given none. A scene, an element, a flash and each step of an animation last longer than zero, and a scene or an element lasts at least one frame. The code is also given to a step with no "over" that is not the last of its chain, because it would take all the time that is left, and to a last step that finds none left. Give the duration a positive value, or add the "over" that is missing.'
  ],
  [
    "E304",
    "time before the start",
    'A time works out to be earlier than the start of the block it is written in. A bare time counts from the start of the enclosing element, scene or piece, so the cause is usually a subtraction that reaches back too far ("at hit-2s", "at end-3s"), or a mark or a scene edge that lies before the block. The code is given to the "at" of an element, an animation or a flash, to a mark before the start of the piece, and to music that starts "from" a negative time.'
  ],
  [
    "E305",
    "overlapping animations of one property",
    'Two statements set the same property over the same time. Several statements may animate one property of an element one after another, each with its own "at", as long as no two cover the same time or start together. A property that is fixed for the whole element can be set once; and two flashes cannot overlap. A scene may set what the top level sets or animates: for the length of the scene its own value counts. Join the statements into one chain with several steps, or move one with "at" so that it starts when the other has ended.'
  ],
  [
    "W401",
    "unused let, image or palette colour",
    "A let, an image or a palette colour is defined and never used. It is often the trace of a misspelling at the place where the name was meant to be used, and otherwise it is clutter. It is a warning: the file still compiles and renders. Use the name or delete its definition."
  ],
  [
    "W404",
    "no scenes",
    'The file has no scene, so the piece has no length and there is nothing to render. The length of a piece is the total of its scenes; an element at the top level lasts for the whole piece, which here is no time at all. Add at least one scene, such as "scene one for 2s:", and put the elements under it.'
  ],
  [
    "W405",
    "file not found",
    "A file named by an image or a music line is not where the path says, or is there and cannot be used; the message says which. A picture is a PNG, a JPEG, a WebP, an AVIF, a GIF, a BMP or an ICO, and one that moves is drawn as its first frame. Paths are relative to the folder of the .vs file. It is a warning, so that a storyboard can be made before the assets exist: an image that is missing is drawn as a crossed box with its name, and music that is missing is silence. Check the path, its spelling and its upper and lower case."
  ]
].map(([code, title, body]) => [code, `${code} ${title}. ${body}`]));
function explainCode(code) {
  return EXPLANATIONS.get(String(code).trim().toUpperCase()) ?? null;
}
function show(n) {
  if (!Number.isFinite(n))
    return String(n);
  return plainNumber(Math.round(n * 1e3) / 1e3);
}
var px = (n) => `${show(n)}px`;
var deg = (n) => `${show(n)}deg`;
var percent = (ratio) => `${show(ratio * 100)}%`;
function hex(color) {
  const byte = (v) => Math.round(Math.min(1, Math.max(0, Number.isFinite(v) ? v : 0)) * 255).toString(16).padStart(2, "0");
  const alpha = byte(color[3]);
  return `#${byte(color[0])}${byte(color[1])}${byte(color[2])}${alpha === "ff" ? "" : alpha}`;
}
function paint(p) {
  if (p === null)
    return "none";
  if (p.kind === "solid")
    return hex(p.color);
  const stops = p.stops.map((s) => hex(s.color));
  return p.kind === "linear" ? `linear(${[...stops, deg(p.angle)].join(", ")})` : `radial(${stops.join(", ")})`;
}
function quoted(text2) {
  const MOST2 = 40;
  return quoteString(text2.length > MOST2 ? `${text2.slice(0, MOST2 - 3)}...` : text2);
}
var name = (id) => id.includes("/") ? id : `#${id}`;
var frames = (start, end) => `frames ${show(start)} to ${show(end - 1)}`;
function movingUntil(track, frame) {
  const keys = track?.keys;
  if (keys === void 0)
    return null;
  for (let i = 1; i < keys.length; i++) {
    const a = keys[i - 1];
    const b = keys[i];
    if (a.f <= frame && frame < b.f)
      return b.ease?.kind !== "hold" && a.v !== b.v ? b.f : null;
  }
  return null;
}
function entry(text2, tracks, frame) {
  let until = null;
  for (const track of tracks) {
    const end = movingUntil(track, frame);
    if (end !== null && (until === null || end > until))
      until = end;
  }
  return until === null ? text2 : `${text2} (moving until frame ${show(until)})`;
}
function where(tl, id) {
  const s = Object.hasOwn(tl.statements, id) ? tl.statements[id] : void 0;
  return s === void 0 ? "" : `${s.file}:${s.line}`;
}
function what(tl, layer, draw) {
  if (draw.kind === "backdrop")
    return "bg";
  if (draw.kind === "text")
    return draw.text === null ? "text" : `text ${quoted(draw.text.text)}`;
  if (draw.kind === "image") {
    const source = layer.source !== null && Object.hasOwn(tl.sources, layer.source) ? tl.sources[layer.source] : void 0;
    return source === void 0 ? "image" : `image ${source.path} ${show(draw.width)}x${show(draw.height)}`;
  }
  const shape = draw.shape;
  if (shape === null)
    return "shape";
  switch (shape.kind) {
    case "rect":
      return `rect ${show(shape.w)}x${show(shape.h)}${shape.radius === 0 ? "" : ` radius ${show(shape.radius)}`}`;
    case "ellipse":
      return `ellipse ${show(shape.w)}x${show(shape.h)}`;
    case "poly":
      return `poly ${show(shape.sides)} ${show(shape.r)}`;
    case "star":
      return `star ${show(shape.points)} ${show(shape.r)} ${show(shape.inner)}`;
    case "line":
      return `line ${show(shape.x1)} ${show(shape.y1)} ${show(shape.x2)} ${show(shape.y2)}`;
    case "path":
      return `path ${quoted(shape.d)}`;
  }
}
function placement2(tl, layer, frame, drawnOpacity) {
  const t = layer.tracks;
  const at = (track, fallback) => evalTrack(track, frame, fallback);
  const out = [];
  if (t.posX || t.posY || t.posZ) {
    const rest = restPosition(layer, tl.width, tl.height);
    const z = t.posZ ? ` ${px(at(t.posZ, 0))}` : "";
    out.push(entry(`pos ${px(at(t.posX, rest[0]))} ${px(at(t.posY, rest[1]))}${z}`, [t.posX, t.posY, t.posZ], frame));
  }
  if (t.scaleX || t.scaleY) {
    const x = at(t.scaleX, 1);
    const y = at(t.scaleY, 1);
    out.push(entry(`scale ${percent(x)}${x === y ? "" : ` ${percent(y)}`}`, [t.scaleX, t.scaleY], frame));
  }
  if (t.rotate)
    out.push(entry(`rotate ${deg(at(t.rotate, 0))}`, [t.rotate], frame));
  if (t.tiltX || t.tiltY)
    out.push(entry(`tilt ${deg(at(t.tiltX, 0))} ${deg(at(t.tiltY, 0))}`, [t.tiltX, t.tiltY], frame));
  const own = Math.min(1, Math.max(0, at(t.opacity, 1)));
  const faded = drawnOpacity !== null && Math.abs(drawnOpacity - own) > 1e-9;
  if (t.opacity || faded)
    out.push(entry(`opacity ${percent(own)}${faded ? ` (${percent(drawnOpacity)} with its groups)` : ""}`, [t.opacity], frame));
  return out;
}
function appearance(layer, draw, frame) {
  const t = layer.tracks;
  const out = [];
  if (t.w || t.h)
    out.push(entry(`size ${px(draw.width)} ${px(draw.height)}`, [t.w, t.h], frame));
  if (t.radius && draw.shape?.kind === "rect")
    out.push(entry(`radius ${px(draw.shape.radius)}`, [t.radius], frame));
  if (draw.trim !== null)
    out.push(entry(`trim ${percent(draw.trim[0])} ${percent(draw.trim[1])}`, [t.trimStart, t.trimEnd], frame));
  if (draw.kind === "shape" || draw.kind === "backdrop")
    out.push(entry(`fill ${paint(draw.fill)}`, [t.fillR, t.fillG, t.fillB, t.fillA], frame));
  if (draw.stroke !== null) {
    const dash = draw.stroke.dash === null ? "" : ` dash ${draw.stroke.dash.map(px).join(" ")}`;
    out.push(`stroke ${hex(draw.stroke.color)} ${px(draw.stroke.width)}${dash}`);
  }
  if (draw.shadow !== null)
    out.push(`shadow ${hex(draw.shadow.color)} ${px(draw.shadow.blur)} ${px(draw.shadow.x)} ${px(draw.shadow.y)}`);
  const text2 = draw.text;
  if (text2 !== null) {
    out.push(`font ${quoteString(text2.font)}`, `size ${px(text2.size)}`, `weight ${show(text2.weight)}`, `color ${hex(text2.color)}`);
    if (text2.align !== "center")
      out.push(`align ${text2.align}`);
    if (text2.tracking !== 0)
      out.push(`tracking ${px(text2.tracking)}`);
    if (text2.stroke !== null)
      out.push(`stroke ${hex(text2.stroke.color)} ${px(text2.stroke.width)}`);
  }
  if (draw.kind !== "backdrop") {
    if (draw.ax !== 0.5 || draw.ay !== 0.5)
      out.push(`anchor ${percent(draw.ax)} ${percent(draw.ay)}`);
    if (draw.blend !== "normal")
      out.push(`blend ${draw.blend}`);
    if (!layer.motionBlur)
      out.push("blur off");
  }
  return out;
}
function explainAt(tl, frame) {
  const lines = [];
  const done = () => lines.map((l) => `${l}
`).join("");
  const seconds2 = (f) => `${show(f / tl.fps)}s`;
  if (!(tl.duration > 0)) {
    lines.push(tl.scenes.length === 0 ? "the piece has no frames: it has no scenes" : "the piece has no frames");
    return done();
  }
  if (!Number.isFinite(frame)) {
    lines.push(`${String(frame)} is not a frame number`);
    return done();
  }
  if (frame < 0 || frame >= tl.duration) {
    const runs = `the piece runs from frame 0 to frame ${show(tl.duration - 1)} (${seconds2(tl.duration)} at ${show(tl.fps)} fps)`;
    lines.push(`frame ${show(frame)} is ${frame < 0 ? "before the start" : "past the end"}: ${runs}`);
    return done();
  }
  lines.push(`frame ${show(frame)} of ${show(tl.duration)} (${seconds2(frame)} of ${seconds2(tl.duration)}), ${show(tl.width)}x${show(tl.height)} at ${show(tl.fps)} fps`);
  const scene = sceneAt(tl, frame);
  if (scene === null)
    lines.push("no scene covers this frame");
  else {
    lines.push(`scene ${scene.name}, ${frames(scene.start, scene.end)}`);
    if (scene.intent !== null)
      lines.push(`  intent: ${scene.intent}`);
    for (const note of scene.notes)
      lines.push(`  note: ${note}`);
  }
  const marks = Object.keys(tl.marks).filter((m) => Math.floor(tl.marks[m]) === Math.floor(frame));
  if (marks.length > 0)
    lines.push(`marks on this frame: ${marks.join(", ")}`);
  const cam = cameraTracks(tl, scene);
  const at = (track, fallback) => evalTrack(track, frame, fallback);
  lines.push(`camera: ${[
    entry(`look ${px(at(cam.lookX, tl.width / 2))} ${px(at(cam.lookY, tl.height / 2))} ${px(at(cam.lookZ, 0))}`, [cam.lookX, cam.lookY, cam.lookZ], frame),
    entry(`zoom ${percent(at(cam.zoom, 1))}`, [cam.zoom], frame),
    entry(`orbit ${deg(at(cam.yaw, 0))} ${deg(at(cam.pitch, 0))}`, [cam.yaw, cam.pitch], frame),
    entry(`roll ${deg(at(cam.roll, 0))}`, [cam.roll], frame)
  ].join(", ")}`);
  const recipe = frameRecipe(tl, frame);
  const fin = recipe.finish;
  const ft = finishTracks(tl, scene);
  const finish = [];
  if (fin.exposure !== 0)
    finish.push(entry(`exposure ${show(fin.exposure)}`, [ft.exposure], frame));
  if (fin.contrast !== 1)
    finish.push(entry(`contrast ${percent(fin.contrast)}`, [ft.contrast], frame));
  if (fin.saturation !== 1)
    finish.push(entry(`saturation ${percent(fin.saturation)}`, [ft.saturation], frame));
  if (fin.temperature !== 0)
    finish.push(entry(`temperature ${show(fin.temperature)}`, [ft.temperature], frame));
  if (fin.vignette !== 0)
    finish.push(entry(`vignette ${percent(fin.vignette)}`, [ft.vignette], frame));
  if (fin.grain !== 0)
    finish.push(entry(`grain ${percent(fin.grain)}`, [ft.grain], frame));
  if (fin.rgbsplit !== 0)
    finish.push(entry(`rgbsplit ${px(fin.rgbsplit)}`, [ft.rgbsplit], frame));
  if (fin.flash !== 0)
    finish.push(`flash ${percent(fin.flash)} ${hex([fin.flashColor[0], fin.flashColor[1], fin.flashColor[2], 1])}`);
  lines.push(`finish: ${finish.length === 0 ? "nothing set" : finish.join(", ")}`);
  const byId = new Map(tl.layers.map((l) => [l.id, l]));
  const shown = /* @__PURE__ */ new Set();
  const describe3 = (layer, kind, values) => {
    shown.add(layer.id);
    const parts = [name(layer.id), kind, layer.parent === null ? "" : `in ${name(layer.parent)}`, where(tl, layer.id)];
    lines.push(`  ${parts.filter((p) => p !== "").join("  ")}`);
    if (values.length > 0)
      lines.push(`    ${values.join(", ")}`);
  };
  if (recipe.layers.length === 0)
    lines.push("drawn: nothing");
  else
    lines.push("drawn, back to front:");
  for (const draw of recipe.layers) {
    const layer = byId.get(draw.id);
    if (layer === void 0)
      continue;
    const placed = draw.kind === "backdrop" ? [] : placement2(tl, layer, frame, draw.opacity);
    describe3(layer, what(tl, layer, draw), [...placed, ...appearance(layer, draw, frame)]);
  }
  const alive = (layer) => {
    let cur = layer;
    for (let i = 0; cur !== void 0 && i < 64; i++) {
      if (!(frame >= cur.start && frame < cur.end))
        return false;
      cur = cur.parent === null ? void 0 : byId.get(cur.parent);
    }
    return true;
  };
  const groups = tl.layers.filter((l) => l.kind === "group" && alive(l));
  if (groups.length > 0)
    lines.push("groups:");
  for (const group of groups)
    describe3(group, "", placement2(tl, group, frame, null));
  const named = Object.keys(tl.statements).filter((id) => {
    const s = tl.statements[id];
    return !byId.has(id) && frame >= s.start && frame < s.end;
  });
  if (named.length > 0)
    lines.push("named statements in effect:");
  for (const id of named) {
    const s = tl.statements[id];
    lines.push(`  ${name(id)}  ${s.file}:${s.line}  ${frames(s.start, s.end)}`);
  }
  return done();
}

// packages/lang/dist/pipeline.js
function exactText(value2) {
  switch (typeof value2) {
    case "string":
      return JSON.stringify(value2);
    case "number":
      return Object.is(value2, -0) ? "-0" : String(value2);
    case "boolean":
      return value2 ? "true" : "false";
    case "object": {
      if (value2 === null)
        return "null";
      if (Array.isArray(value2))
        return "[" + value2.map((v) => exactText(v)).join(",") + "]";
      const record = value2;
      const parts = [];
      for (const key of Object.keys(record).sort()) {
        const v = record[key];
        if (v !== void 0)
          parts.push(JSON.stringify(key) + ":" + exactText(v));
      }
      return "{" + parts.join(",") + "}";
    }
    default:
      return "null";
  }
}
function sameSegments(a, b) {
  if (a.length !== b.length)
    return false;
  return a.every((s, i) => {
    const t = b[i];
    return s.index === t.index && s.start === t.start && s.end === t.end && s.hash === t.hash;
  });
}
function frameRanges(dirty, segments) {
  const out = [];
  for (const index of dirty) {
    const segment = segments[index];
    if (segment === void 0)
      continue;
    const last = out[out.length - 1];
    if (last !== void 0 && last[1] === segment.start)
      last[1] = segment.end;
    else
      out.push([segment.start, segment.end]);
  }
  return out;
}
var Project = class {
  settings;
  hash;
  parsed = null;
  compiled = null;
  good = null;
  revision = 0;
  /**
   * `settings` go into every segment's hash and are fixed for the project's
   * life: they are copied here, and a project for other settings is another
   * `Project`. `hash` must give the same string for the same text, every time,
   * and different strings for different texts as surely as SHA-256 does:
   * everything the project takes for unchanged, it takes on the word of this
   * function.
   */
  constructor(settings, hash) {
    this.settings = { ...settings };
    this.hash = hash;
  }
  /**
   * Takes the file as it is now and returns the project's new state. `input`
   * is not changed and not kept.
   *
   * Never throws because of what the text says: an empty file, a half-written
   * one and one full of errors are all states. If something does throw (the
   * hash function, or a stage on a timeline it cannot handle), the project is
   * left exactly as it was before the call, and can be updated again.
   */
  update(input) {
    const steps = this.steps(input);
    for (; ; ) {
      const step = steps.next();
      if (step.done === true)
        return step.value;
    }
  }
  /**
   * The same, for a caller that has others waiting: `pause` is called after
   * each segment that is hashed, which is where the time goes in a long piece,
   * and the work goes on when what it returns has resolved. The project is as
   * it was until the end, and must not be updated by anyone else before that.
   */
  async updateWithPauses(input, pause) {
    const steps = this.steps(input);
    for (; ; ) {
      const step = steps.next();
      if (step.done === true)
        return step.value;
      await pause();
    }
  }
  *steps(input) {
    const parsed = this.parseStage(input);
    const compiled2 = this.compileStage(parsed, input);
    const before = this.good;
    const timeline = compiled2.out.timeline;
    let good = before;
    let revision = this.revision;
    let dirty = [];
    if (timeline !== null && compiled2.print !== null && (before === null || timeline !== before.timeline)) {
      const segments2 = before !== null && before.print.picture === compiled2.print.picture ? before.segments : yield* this.cut(timeline, before);
      dirty = dirtySegments(before === null ? [] : before.segments, segments2);
      good = { timeline, print: compiled2.print, segments: segments2 };
      revision++;
    }
    const segments = good === null ? [] : good.segments;
    const dirtyRanges = frameRanges(dirty, segments);
    this.parsed = parsed;
    this.compiled = compiled2;
    this.good = good;
    this.revision = revision;
    return { revision, timeline: good === null ? null : good.timeline, diagnostics: compiled2.out.diagnostics, segments, dirty, dirtyRanges };
  }
  /** Text → tree. */
  parseStage(input) {
    const last = this.parsed;
    const key = this.hash(exactText([input.file, input.text]));
    if (last !== null && last.key === key)
      return last;
    const out = parse(input.text, input.file);
    const hash = this.hash(exactText([out.ast, out.diagnostics]));
    return last !== null && last.hash === hash ? { key, out: last.out, hash } : { key, out, hash };
  }
  /** Tree → timeline. */
  compileStage(parsed, input) {
    const last = this.compiled;
    const key = this.hash(exactText([parsed.hash, input.file, input.sources, input.fonts]));
    if (last !== null && last.key === key)
      return last;
    const out = compileParsed(parsed.out, input);
    if (out.timeline === null)
      return { key, out, print: null };
    const { statements, ...picture2 } = out.timeline;
    const print3 = { picture: this.hash(exactText(picture2)), lines: this.hash(exactText(statements)) };
    const good = this.good;
    if (good !== null && good.print.picture === print3.picture && good.print.lines === print3.lines) {
      return { key, out: { timeline: good.timeline, diagnostics: out.diagnostics }, print: good.print };
    }
    return { key, out, print: print3 };
  }
  /** Timeline → segments. Run only when the picture's hash has changed; `before` is what it was last cut into. */
  *cut(timeline, before) {
    const segments = [];
    for (const { index, start, end } of segmentRanges(timeline)) {
      segments.push({ index, start, end, hash: this.hash(segmentKey(timeline, start, end, this.settings)) });
      yield;
    }
    return before !== null && sameSegments(before.segments, segments) ? before.segments : segments;
  }
};

// packages/lang/dist/board/camera.js
var NOTICED = 0.018;
var MOST_WORDS = 2;
var RAD4 = Math.PI / 180;
var dot2 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
var between = (a, b) => [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
function axes(a, b) {
  const row = (i) => {
    const sum = [a.view[i] + b.view[i], a.view[4 + i] + b.view[4 + i], a.view[8 + i] + b.view[8 + i]];
    const length = Math.hypot(...sum);
    return length < 1e-6 ? [a.view[i], a.view[4 + i], a.view[8 + i]] : [sum[0] / length, sum[1] / length, sum[2] / length];
  };
  return [row(0), row(1), row(2)];
}
function cameraWords(a, b, focal, width, height) {
  const [right, down, ahead] = axes(a, b);
  const look2 = between(a.look, b.look);
  const eye = between(a.eye, b.eye);
  const distance = Math.sqrt(a.distance * b.distance);
  const pan = dot2(look2, right) * focal / distance / width;
  const tilt = dot2(look2, down) * focal / distance / height;
  const push = Math.log(a.distance / Math.max(a.distance - dot2(eye, ahead), a.distance / 100)) / 2;
  const round2 = (angle, way) => {
    const arc = Math.abs(angle) * RAD4;
    const gone = arc > Math.PI ? arc : angle * way > 0 ? Math.min(arc, Math.abs(way) / distance) : 0;
    return Math.sign(angle) * gone / 2;
  };
  const orbit = round2(b.yaw - a.yaw, dot2(eye, right));
  const rise = round2(b.pitch - a.pitch, -dot2(eye, down));
  const roll = (b.roll - a.roll) * RAD4 / 2;
  const moves = [
    [push, push > 0 ? "pushes in" : "pulls back"],
    [pan, pan > 0 ? "pans right" : "pans left"],
    [tilt, tilt > 0 ? "tilts down" : "tilts up"],
    [orbit, orbit > 0 ? "orbits right" : "orbits left"],
    [rise, rise > 0 ? "rises" : "sinks"],
    [roll, "rolls"]
  ];
  return moves.filter(([by]) => Math.abs(by) > NOTICED).sort(([x], [y]) => Math.abs(y) - Math.abs(x)).slice(0, MOST_WORDS).map(([, words]) => words);
}

// packages/lang/dist/board/stage.js
var MAX_PARENT_DEPTH2 = 64;
function wholeFrames(start, end) {
  const first2 = Math.ceil(start);
  const last = Math.ceil(end) - 1;
  return first2 <= last ? { first: first2, last } : null;
}
function once(make) {
  const made = /* @__PURE__ */ new Map();
  return (key) => {
    let value2 = made.get(key);
    if (value2 === void 0)
      made.set(key, value2 = make(key));
    return value2;
  };
}
function stageOf(tl, byId, scene, { first: first2, last }) {
  const life = /* @__PURE__ */ new Map();
  const layers = tl.layers.filter((layer) => {
    const span = { first: first2, last };
    let cur = layer;
    for (let i = 0; cur !== void 0 && i < MAX_PARENT_DEPTH2; i++) {
      span.first = Math.max(span.first, Math.ceil(cur.start));
      span.last = Math.min(span.last, Math.ceil(cur.end) - 1);
      cur = cur.parent === null ? void 0 : byId.get(cur.parent);
    }
    if (!(span.first <= span.last))
      return false;
    life.set(layer.id, span);
    return true;
  });
  const own = { ...tl, layers };
  const index = layerIndex(own);
  return {
    tl: own,
    first: first2,
    last,
    life,
    parentOf: (layer) => layer.parent === null ? void 0 : index.byId.get(layer.parent),
    at: once((frame) => layersAt(own, frame, index, scene)),
    camera: once((frame) => cameraPose(own, frame, frame, scene)),
    cameraTracks: cameraTracks(tl, scene),
    finishTracks: finishTracks(tl, scene)
  };
}
function boxOf(stage, layer, frame) {
  const { width, height } = layer.kind === "text" && layer.text !== null ? textExtent(layer.text) : stage.at(frame).box(layer);
  return { x0: -layer.anchorX * width, y0: -layer.anchorY * height, x1: (1 - layer.anchorX) * width, y1: (1 - layer.anchorY) * height };
}
var AHEAD = (p) => p[2] - 1;
var SIDES = [AHEAD, (p) => p[2] + p[0], (p) => p[2] - p[0], (p) => p[2] + p[1], (p) => p[2] - p[1]];
function outlineIn(tl, viewProj, model, box, whole = false) {
  const raw = (u, v) => {
    const x = model[0] * u + model[4] * v + model[12];
    const y = model[1] * u + model[5] * v + model[13];
    const z = model[2] * u + model[6] * v + model[14];
    return [
      viewProj[0] * x + viewProj[4] * y + viewProj[8] * z + viewProj[12],
      viewProj[1] * x + viewProj[5] * y + viewProj[9] * z + viewProj[13],
      viewProj[3] * x + viewProj[7] * y + viewProj[11] * z + viewProj[15],
      u,
      v
    ];
  };
  let rest = [raw(box.x0, box.y0), raw(box.x1, box.y0), raw(box.x1, box.y1), raw(box.x0, box.y1)];
  if (!rest.every((p) => Number.isFinite(p[0] + p[1] + p[2] + p[3] + p[4])))
    return [];
  for (const inside of whole ? [AHEAD] : SIDES) {
    if (rest.every((p) => inside(p) >= 0))
      continue;
    rest = rest.flatMap((b, i) => {
      const a = rest[(i + rest.length - 1) % rest.length];
      const [da, db] = [inside(a), inside(b)];
      const cut = da >= 0 !== db >= 0 ? [a.map((n, k) => n + (b[k] - n) * da / (da - db))] : [];
      return db >= 0 ? [...cut, b] : cut;
    });
  }
  return rest.map(([cx, cy, w, u, v]) => ({ u, v, x: (cx / w + 1) / 2 * tl.width, y: (1 - cy / w) / 2 * tl.height }));
}
var areaOf = (outline) => Math.abs(outline.reduce((sum, b, i) => {
  const a = outline[(i + outline.length - 1) % outline.length];
  return sum + a.x * b.y - b.x * a.y;
}, 0)) / 2;
var NOWHERE = 1e6;
function seenAt(tl, viewProj, [x, y, z]) {
  const row = (i) => viewProj[i] * x + viewProj[4 + i] * y + viewProj[8 + i] * z + viewProj[12 + i];
  const w = row(3);
  if (!(w > 1e-6))
    return null;
  const p = [(row(0) / w + 1) / 2 * tl.width, (1 - row(1) / w) / 2 * tl.height];
  return p.every((n) => Math.abs(n) < NOWHERE) ? p : null;
}
var inFrame = (tl, [x, y]) => x >= 0 && x <= tl.width && y >= 0 && y <= tl.height;

// packages/lang/dist/board/frames.js
var SECONDS_A_POSE = 2.5;
var MOST_POSES = 5;
var POSE = 0.6;
var MIDDLE = [0.25, 0.85];
var RESTS = 0.02;
function onTheWay(ease) {
  if (ease === void 0)
    return [RESTS, 1 - RESTS];
  const steps = 100;
  let leaves = 0;
  while (leaves < steps && Math.abs(evalEase(ease, (leaves + 1) / steps)) <= RESTS)
    leaves++;
  let arrives = steps;
  while (arrives > leaves && Math.abs(1 - evalEase(ease, (arrives - 1) / steps)) <= RESTS)
    arrives--;
  return [leaves / steps, arrives / steps];
}
var GRADE = ["exposure", "contrast", "saturation", "temperature"];
function busyFrames(stage) {
  const { tl, first: first2, last } = stage;
  const busy = new Array(last - first2 + 1).fill(0);
  const counted = new Array(busy.length).fill(-1);
  const ways = /* @__PURE__ */ new Map();
  const wayOf = (ease) => {
    const name2 = JSON.stringify(ease) ?? "";
    let way = ways.get(name2);
    if (way === void 0)
      ways.set(name2, way = onTheWay(ease));
    return way;
  };
  const step = (a, b) => a !== void 0 && b !== void 0 && b.f > a.f && b.ease?.kind !== "hold" ? b.v - a.v : 0;
  let thing = 0;
  const count2 = (tracks, from, to) => {
    thing++;
    for (const track of tracks) {
      const keys = track?.keys ?? [];
      for (let i = 1; i < keys.length; i++) {
        const [a, b] = [keys[i - 1], keys[i]];
        if (b.f <= from || a.f >= to || step(a, b) === 0)
          continue;
        const [leaves, arrives] = wayOf(b.ease);
        let start = a.f + leaves * (b.f - a.f);
        let end = a.f + arrives * (b.f - a.f);
        if (b.ease === void 0 || b.ease.kind === "bezier" && b.ease.p[0] === b.ease.p[1] && b.ease.p[2] === b.ease.p[3]) {
          if (step(keys[i - 2], a) * step(a, b) > 0)
            start = a.f - 0.5;
          if (step(b, keys[i + 1]) * step(a, b) > 0)
            end = b.f + 0.5;
        }
        for (let f = Math.max(from, Math.floor(start) + 1); f <= to && f < end; f++) {
          if (counted[f - first2] === thing)
            continue;
          counted[f - first2] = thing;
          busy[f - first2]++;
        }
      }
    }
  };
  for (const layer of tl.layers) {
    const life = stage.life.get(layer.id);
    count2(Object.values(layer.tracks), life.first, life.last);
  }
  count2(Object.values(stage.cameraTracks), first2, last);
  count2(GRADE.map((name2) => stage.finishTracks[name2]), first2, last);
  return busy;
}
function poseFrames(stage) {
  const { tl, first: first2, last } = stage;
  const length = last + 1 - first2;
  const count2 = Math.min(MOST_POSES, Math.max(1, Math.round(length / tl.fps / SECONDS_A_POSE)));
  const stretch = length / count2;
  const busy = busyFrames(stage);
  const poses = [];
  for (let i = 0; i < count2; i++) {
    const start = first2 + i * stretch;
    const middle = Math.min(last, Math.round(start + POSE * stretch));
    let pose = middle;
    const better = (f) => {
      const [now, then] = [busy[f - first2], busy[pose - first2]];
      if (now !== then)
        return now < then;
      const [near, far] = [Math.abs(f - middle), Math.abs(pose - middle)];
      return near !== far ? near < far : f > pose;
    };
    const to = Math.min(last, Math.floor(start + MIDDLE[1] * stretch));
    for (let f = Math.ceil(start + MIDDLE[0] * stretch); f <= to; f++)
      if (better(f))
        pose = f;
    if (poses.length === 0 || pose > poses[poses.length - 1])
      poses.push(pose);
  }
  return poses;
}
var SAME_PLACE = 2e-3;
var SAME_SHADE = 0.03;
var SAME_TRIM = 0.01;
function looksTheSame(stage, a, b) {
  const { tl } = stage;
  const differs = (x, y, by) => Math.abs(x - y) > by;
  if (GRADE.some((name2) => differs(a.finish[name2], b.finish[name2], SAME_SHADE)))
    return false;
  const least = SAME_PLACE * Math.hypot(tl.width, tl.height);
  const byId = new Map(tl.layers.map((l) => [l.id, l]));
  const seen = (recipe, draw) => {
    if (!(draw.opacity > SAME_SHADE))
      return null;
    if (draw.kind === "backdrop")
      return [];
    const box = draw.kind === "text" ? boxOf(stage, byId.get(draw.id), recipe.frame) : { x0: 0, y0: 0, x1: draw.width, y1: draw.height };
    const outline = outlineIn(tl, recipe.camera.viewProj, draw.model, box);
    return outline.length === 0 ? null : outline;
  };
  const shown = (recipe) => recipe.layers.flatMap((draw) => {
    const outline = seen(recipe, draw);
    return outline === null ? [] : [{ draw, outline }];
  });
  const [inA, inB] = [shown(a), shown(b)];
  const [allA, allB] = [new Map(a.layers.map((l) => [l.id, l])), new Map(b.layers.map((l) => [l.id, l]))];
  const keeps = (from, to, others) => from.every(({ draw, outline }) => {
    const other = others.get(draw.id);
    if (other === void 0 || differs(draw.opacity, other.opacity, SAME_SHADE))
      return false;
    if (draw.fill?.kind === "solid" && other.fill?.kind === "solid" && draw.fill.color.some((c, i) => differs(c, other.fill.color[i], SAME_SHADE)))
      return false;
    if ((draw.trim ?? [0, 1]).some((t, i) => differs(t, (other.trim ?? [0, 1])[i], SAME_TRIM)))
      return false;
    if (draw.shape?.kind === "rect" && other.shape?.kind === "rect" && differs(draw.shape.radius, other.shape.radius, least))
      return false;
    const [sx, sy] = [draw.width > 0 ? other.width / draw.width : 1, draw.height > 0 ? other.height / draw.height : 1];
    return outline.every(({ u, v, x, y }) => {
      const at = seenAt(tl, to.camera.viewProj, transformPoint(other.model, [u * sx, v * sy, 0]));
      return at !== null && Math.hypot(at[0] - x, at[1] - y) <= least;
    });
  });
  if (!keeps(inA, b, allB) || !keeps(inB, a, allA))
    return false;
  const [idsA, idsB] = [inA.map((s) => s.draw.id), inB.map((s) => s.draw.id)];
  const [inBoth, there] = [new Set(idsB), new Set(idsA)];
  const order = idsB.filter((id) => there.has(id));
  return idsA.filter((id) => inBoth.has(id)).every((id, i) => id === order[i]);
}
var recipeAt = (stage, frame) => frameRecipe(stage.tl, frame);

// packages/lang/dist/board/moves.js
var MIN_TRAVEL = 0.04;
var MIN_TURN = 45;
var NEARLY = 0.25;
var NEARLY_TURNED = 0.1;
var MOST = 6;
var SAME_PLACE2 = 0.02;
var VISIBLE = 0.1;
var WORDS = 24;
var EMPTY = [[Infinity, Infinity, Infinity], [-Infinity, -Infinity, -Infinity]];
var around = (points) => points.reduce(([lo, hi], p) => [[Math.min(lo[0], p[0]), Math.min(lo[1], p[1]), Math.min(lo[2], p[2])], [Math.max(hi[0], p[0]), Math.max(hi[1], p[1]), Math.max(hi[2], p[2])]], EMPTY);
var middleOf = ([lo, hi]) => [(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, (lo[2] + hi[2]) / 2];
var plus = (a, b) => a.map((n, i) => n + b[i]);
var minus = (a, b) => a.map((n, i) => n - b[i]);
var size = (a) => Math.hypot(...a);
var hundredth2 = (v) => Math.round(v * 100) / 100 + 0;
var rounded = ([x, y]) => [hundredth2(x), hundredth2(y)];
var givenName = (layer) => layer.id.includes("/") ? null : layer.id;
function nameOf(tl, part) {
  const { layer } = part;
  const given = givenName(layer);
  if (given !== null)
    return given;
  if (part.kids.length > 0) {
    const names = new Set(part.kids.map((kid) => nameOf(tl, kid)).filter((name2) => name2 !== null));
    return names.size === 1 ? [...names][0] : null;
  }
  if (layer.words !== null) {
    const words = [...layer.words.trim().replace(/\s+/g, " ")];
    if (words.length === 0)
      return null;
    return `"${words.length + 2 > WORDS ? `${words.slice(0, WORDS - 3).join("").trimEnd()}\u2026` : words.join("")}"`;
  }
  if (layer.kind === "image" && layer.source !== null)
    return tl.sources[layer.source]?.path.split(/[\\/]/).pop() ?? null;
  return null;
}
function partsBetween(stage, from, to) {
  const inside = /* @__PURE__ */ new Map();
  for (const layer of stage.tl.layers) {
    if (layer.kind === "backdrop")
      continue;
    const parent = stage.parentOf(layer)?.id ?? null;
    const kids = inside.get(parent);
    if (kids === void 0)
      inside.set(parent, [layer]);
    else
      kids.push(layer);
  }
  const make = (layer, parent) => {
    const part = { layer, first: Infinity, last: -Infinity, parent, kids: [], leaves: [] };
    if (layer.kind === "group") {
      part.kids = (inside.get(layer.id) ?? []).flatMap((kid) => make(kid, part) ?? []);
      part.leaves = part.kids.flatMap((kid) => kid.leaves);
      part.first = Math.min(...part.kids.map((kid) => kid.first));
      part.last = Math.max(...part.kids.map((kid) => kid.last));
      return part.kids.length > 0 ? part : null;
    }
    const life = stage.life.get(layer.id);
    let [first2, last] = [Math.max(from, life.first), Math.min(to, life.last)];
    const seen = (frame) => stage.at(frame).opacity(layer) >= VISIBLE;
    while (first2 <= last && !seen(first2))
      first2++;
    while (first2 <= last && !seen(last))
      last--;
    part.leaves = [part];
    [part.first, part.last] = [first2, last];
    return first2 <= last ? part : null;
  };
  return (inside.get(null) ?? []).flatMap((layer) => make(layer, null) ?? []);
}
function inAll(kind, part, { first: first2, last } = part) {
  let sum = kind.own(part, first2, last);
  for (let p = part.parent; p !== null; p = p.parent)
    sum = plus(sum, kind.own(p, first2, last));
  return sum;
}
function movesIn(tl, kind, part, taken = /* @__PURE__ */ new Set()) {
  const leaves = part.leaves.filter((leaf) => !taken.has(leaf) && kind.shows(leaf, part));
  if (leaves.length === 0)
    return [];
  const alike = (a, b, way2) => size(minus(a, b)) <= Math.max(kind.nearly * size(way2), kind.least / 2);
  const all = inAll(kind, part);
  const inside = leaves.map((leaf) => {
    let sum = all.map(() => 0);
    for (let p = leaf; p !== part && p !== null; p = p.parent)
      sum = plus(sum, kind.own(p, leaf.first, leaf.last));
    return sum;
  });
  const mean = inside.reduce(plus).map((n) => n / inside.length);
  const way = plus(all, mean);
  if (inside.every((one) => alike(one, mean, way))) {
    return size(way) >= kind.least ? [{ part, leaves, name: nameOf(tl, part), given: givenName(part.layer) !== null, way }] : [];
  }
  const still = all.map(() => 0);
  const along2 = size(all) >= kind.least ? leaves.filter((_, i) => alike(inside[i], still, all)) : [];
  const rest = /* @__PURE__ */ new Set([...taken, ...along2]);
  const found = along2.length > 0 ? [{ part, leaves: along2, name: givenName(part.layer), given: givenName(part.layer) !== null, way: all }] : [];
  for (const move of part.kids.flatMap((kid) => movesIn(tl, kind, kid, rest))) {
    const same2 = move.given ? void 0 : found.find((f) => !f.given && f.leaves !== along2 && alike(f.way, move.way, f.way));
    if (same2 === void 0) {
      found.push(move);
      continue;
    }
    same2.way = plus(same2.way.map((n) => n * same2.leaves.length), move.way.map((n) => n * move.leaves.length)).map((n) => n / (same2.leaves.length + move.leaves.length));
    same2.name = same2.name === move.name ? same2.name : null;
    same2.part = part;
    same2.leaves = [...same2.leaves, ...move.leaves];
  }
  return found;
}
function crosses(tl, from, to) {
  let [enters, leaves] = [0, 1];
  for (const [i, end] of [[0, tl.width], [1, tl.height]]) {
    const by = to[i] - from[i];
    if (by === 0) {
      if (from[i] < 0 || from[i] > end)
        return false;
      continue;
    }
    const [a, b] = [-from[i] / by, (end - from[i]) / by];
    enters = Math.max(enters, Math.min(a, b));
    leaves = Math.min(leaves, Math.max(a, b));
  }
  return enters < leaves;
}
function movesBetween(stage, from, to) {
  const { tl } = stage;
  const diagonal = Math.hypot(tl.width, tl.height);
  const { viewProj } = stage.camera(from);
  const see = (p) => seenAt(tl, viewProj, p);
  const boxMiddle = (layer, frame) => {
    const box = boxOf(stage, layer, frame);
    return [(box.x0 + box.x1) / 2, (box.y0 + box.y1) / 2, 0];
  };
  const contentOf = (part, leaves) => around(part.kids.flatMap((kid) => {
    const local = stage.at(kid.first).local(kid.layer, kid.first);
    if (kid.kids.length === 0) {
      if (leaves !== null && !leaves.has(kid))
        return [];
      const { x0, y0, x1, y1 } = boxOf(stage, kid.layer, kid.first);
      return [[x0, y0, 0], [x1, y0, 0], [x1, y1, 0], [x0, y1, 0]].map((p) => transformPoint(local, p));
    }
    const [lo, hi] = contentOf(kid, leaves);
    if (!(lo[0] <= hi[0]))
      return [];
    return [lo[0], hi[0]].flatMap((x) => [lo[1], hi[1]].flatMap((y) => [lo[2], hi[2]].map((z) => transformPoint(local, [x, y, z]))));
  }));
  const contents = /* @__PURE__ */ new Map();
  const content = (part) => {
    let bounds = contents.get(part);
    if (bounds === void 0)
      contents.set(part, bounds = contentOf(part, null));
    return bounds;
  };
  const pivotOf = (part, frame) => {
    const { layer } = part;
    if (part.kids.length === 0) {
      return layer.anchorX >= 0 && layer.anchorX <= 1 && layer.anchorY >= 0 && layer.anchorY <= 1 ? [0, 0, 0] : boxMiddle(layer, frame);
    }
    const [lo, hi] = content(part);
    return lo[0] <= 0 && hi[0] >= 0 && lo[1] <= 0 && hi[1] >= 0 ? [0, 0, 0] : middleOf([lo, hi]);
  };
  const scaleOf = (m) => Math.hypot(m[0], m[1], m[2]) * Math.hypot(m[4], m[5], m[6]);
  const groundOf = (part, first2, last) => {
    if (part.parent === null) {
      const origin = tl.scenes.find((s) => s.name === part.layer.scene)?.origin;
      return origin === void 0 ? identity() : translation(...origin);
    }
    const [a, b] = [first2, last].map((f) => stage.at(f).world(part.parent.layer, f));
    return scaleOf(b) > 4 * scaleOf(a) ? b : a;
  };
  const known = /* @__PURE__ */ new Map();
  const travel = {
    least: MIN_TRAVEL * diagonal,
    nearly: NEARLY,
    shows: () => true,
    own: (part, first2, last) => {
      let ways = known.get(part);
      if (ways === void 0)
        known.set(part, ways = /* @__PURE__ */ new Map());
      const key = first2 * 1e6 + last;
      let way = ways.get(key);
      if (way !== void 0)
        return way;
      const [a, b] = [first2, last].map((f) => transformPoint(stage.at(f).local(part.layer, f), pivotOf(part, f)));
      way = [0, 0];
      if (a.some((n, i) => n !== b[i])) {
        const ground = groundOf(part, first2, last);
        const [p, q] = [see(transformPoint(ground, a)), see(transformPoint(ground, b))];
        if (p !== null && q !== null)
          way = minus(q, p);
        else if (part.kids.length === 0)
          way = [NaN, NaN];
      }
      ways.set(key, way);
      return way;
    }
  };
  const isDisc = ({ layer, first: first2 }) => {
    const box = stage.at(first2).box(layer);
    return layer.shape?.kind === "ellipse" && Math.abs(box.width - box.height) < 0.01 * box.width && layer.fill?.kind !== "linear" && (layer.stroke?.dash ?? null) === null && layer.tracks.trimStart === void 0 && layer.tracks.trimEnd === void 0;
  };
  const turn = {
    least: MIN_TURN,
    nearly: NEARLY_TURNED,
    own: ({ layer }, first2, last) => {
      const by = evalTrack(layer.tracks.rotate, last, 0) - evalTrack(layer.tracks.rotate, first2, 0);
      return [Number.isFinite(by) ? by : 0];
    },
    shows: (leaf, part) => {
      if (!isDisc(leaf))
        return true;
      if (leaf === part)
        return false;
      const [lo, hi] = content(part);
      const [x, y] = middleOf(contentOf(part, /* @__PURE__ */ new Set([leaf])));
      return lo[0] <= 0 && hi[0] >= 0 && lo[1] <= 0 && hi[1] >= 0 && Math.hypot(x, y) > 0.1 * Math.hypot(hi[0] - lo[0], hi[1] - lo[1]);
    }
  };
  const placeOf = ({ part, leaves }) => {
    const world = stage.at(part.first).world(part.layer, part.first);
    let bounds;
    if (part.kids.length === 0) {
      const { x0, y0, x1, y1 } = boxOf(stage, part.layer, part.first);
      bounds = [[x0, y0, 0], [x1, y1, 0]];
    } else
      bounds = contentOf(part, new Set(leaves));
    const middle = middleOf(bounds);
    const at = see(transformPoint(world, middle));
    const edge = see(transformPoint(world, [bounds[1][0], bounds[1][1], middle[2]]));
    return at === null ? null : { at, reach: edge === null ? 0 : Math.hypot(edge[0] - at[0], edge[1] - at[1]) };
  };
  const isSeen2 = ({ part, leaves }) => [part.first, part.last].some((frame) => leaves.some(({ layer }) => {
    const at = seenAt(tl, stage.camera(frame).viewProj, transformPoint(stage.at(frame).world(layer, frame), boxMiddle(layer, frame)));
    return at !== null && inFrame(tl, at);
  }));
  const marks = [];
  const mark = (move, { at, reach }, to2, degrees, weight, inPicture) => {
    const close = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]) <= SAME_PLACE2 * diagonal;
    const same2 = marks.find((m) => close(m.from, at) && (to2 === null ? m.to === null && Math.abs(m.degrees - degrees) <= NEARLY_TURNED * Math.abs(degrees) : m.to !== null && close(m.to, to2)));
    const names = move.given ? [move.name] : [];
    if (same2 === void 0) {
      if (inPicture || isSeen2(move))
        marks.push({ names, label: move.name, part: move.part, weight, order: marks.length, shown: inPicture, from: at, to: to2, degrees, reach });
      return;
    }
    if (same2.names.length === 0 && (names.length > 0 || same2.label === null))
      Object.assign(same2, { label: move.name, part: move.part, from: at, to: to2 });
    same2.reach = Math.max(same2.reach, reach);
    same2.names = [.../* @__PURE__ */ new Set([...same2.names, ...names])];
    same2.weight = Math.max(same2.weight, weight);
  };
  const parts = partsBetween(stage, from, to);
  const lost = new Set(parts.flatMap((part) => part.leaves).filter((leaf) => !inAll(travel, leaf).every(Number.isFinite)));
  for (const move of parts.flatMap((part) => movesIn(tl, travel, part, lost))) {
    const place = placeOf(move);
    const end = place && [place.at[0] + move.way[0], place.at[1] + move.way[1]];
    if (place === null || end === null || ![...place.at, ...end].every(Number.isFinite))
      continue;
    mark(move, place, end, 0, size(move.way), crosses(tl, place.at, end));
  }
  for (const move of parts.flatMap((part) => movesIn(tl, turn, part))) {
    const place = placeOf(move);
    if (place === null)
      continue;
    const ground = groundOf(move.part, move.part.first, move.part.last);
    const centre = transformPoint(stage.at(move.part.first).local(move.part.layer, move.part.first), pivotOf(move.part, move.part.first));
    const [p, x, y] = [[0, 0], [1, 0], [0, 1]].map(([dx, dy]) => see(transformPoint(ground, [centre[0] + dx, centre[1] + dy, centre[2]])));
    const mirrored = p && x && y ? (x[0] - p[0]) * (y[1] - p[1]) - (x[1] - p[1]) * (y[0] - p[0]) < 0 : false;
    const degrees = move.way[0] * (mirrored ? -1 : 1);
    mark(move, place, null, degrees, Math.abs(degrees) * Math.PI * place.reach / 180, inFrame(tl, place.at));
  }
  const ranked = [...marks].sort((a, b) => Number(b.names.length > 0) - Number(a.names.length > 0) || b.weight - a.weight);
  const kept = ranked.filter((m) => m.shown).slice(0, MOST);
  const others = ranked.filter((m) => !kept.includes(m));
  kept.sort((a, b) => a.order - b.order);
  const labelOf = (m) => m.names.length > 0 ? m.names.slice(0, 2).join(", ") : m.label;
  const said = new Set(kept.flatMap((m) => m.names.slice(0, 2)));
  const drawn2 = new Set(kept.map((m) => m.part));
  return {
    arrows: kept.flatMap((m) => m.to === null ? [] : [{ name: labelOf(m), from: rounded(m.from), to: rounded(m.to) }]),
    turns: kept.flatMap((m) => m.to !== null ? [] : [{ name: kept.some((k) => k.to !== null && k.part === m.part) ? null : labelOf(m), at: rounded(m.from), degrees: Math.round(m.degrees) + 0, reach: hundredth2(m.reach) }]),
    also: {
      names: [.../* @__PURE__ */ new Set([...kept.flatMap((m) => m.names.slice(2)), ...others.flatMap((m) => m.names)])].filter((name2) => !said.has(name2)),
      more: new Set(others.filter((m) => m.names.length === 0 && !drawn2.has(m.part)).map((m) => m.part)).size
    }
  };
}

// packages/lang/dist/board.js
var LOOKS = 24;
var PART_OF_TEXT = 0.25;
var PART_OF_FRAME = 0.1;
var SPECK = 2e-5;
var MANY = 3;
function isSeen(stage, layer, frame) {
  if (!(stage.at(frame).opacity(layer) >= VISIBLE))
    return false;
  const { tl } = stage;
  const { viewProj } = stage.camera(frame);
  const model = stage.at(frame).world(layer, frame);
  const box = boxOf(stage, layer, frame);
  const [inside, all] = [false, true].map((whole) => areaOf(outlineIn(tl, viewProj, model, box, whole)));
  const picture2 = tl.width * tl.height;
  return inside > SPECK * picture2 && (inside >= PART_OF_TEXT * all || inside >= PART_OF_FRAME * picture2);
}
function textsDuring(stage) {
  const cameraKeys = keyFrames(Object.values(stage.cameraTracks));
  const seen = stage.tl.layers.filter((layer) => {
    if (layer.words === null || layer.words.trim() === "")
      return false;
    const { first: first2, last } = stage.life.get(layer.id);
    const keys = [first2, last, ...cameraKeys];
    for (let cur = layer, i = 0; cur !== void 0 && i < 64; i++, cur = stage.parentOf(cur))
      keys.push(...keyFrames(Object.values(cur.tracks)));
    const stops = [...new Set(keys.map(Math.round))].filter((f) => f >= first2 && f <= last).sort((a, b) => a - b);
    const frames2 = stops.flatMap((f, i) => i === 0 ? [f] : [Math.round((stops[i - 1] + f) / 2), f]);
    const every = Math.max(1, frames2.length / LOOKS);
    return Array.from({ length: Math.ceil(frames2.length / every) }, (_, i) => frames2[Math.floor(i * every)]).some((f) => isSeen(stage, layer, f));
  }).map((layer) => layer.words);
  const texts = [];
  for (let i = 0; i < seen.length; ) {
    let end = i;
    while (end < seen.length && [...seen[end].trim()].length <= 2)
      end++;
    if (end - i >= MANY)
      texts.push(seen.slice(i, end).map((words) => words.trim()).join(", "));
    else
      texts.push(...seen.slice(i, end = Math.max(end, i + 1)));
    i = end;
  }
  return [...new Set(texts)];
}
var keyFrames = (tracks) => tracks.flatMap((track) => track.keys.length > 1 ? track.keys.map((k) => k.f) : []);
var seconds = (tl, frame) => `${(frame / tl.fps).toFixed(2)}s`;
var captionOf = (tl, scene, texts) => ({ title: scene.name, time: `${seconds(tl, scene.start)} \u2013 ${seconds(tl, scene.end)}`, intent: scene.intent, notes: [...scene.notes], texts: [...texts] });
function shotsOf(stage) {
  const { first: first2, last } = stage;
  const poses = poseFrames(stage).map((frame) => ({ label: "pose", frame }));
  const start = { label: "start", frame: first2, recipe: recipeAt(stage, first2) };
  const shots = poses[0].frame > first2 ? [start] : [];
  for (const shot of [...poses, ...poses[poses.length - 1].frame < last ? [{ label: "end", frame: last }] : []]) {
    const recipe = recipeAt(stage, shot.frame);
    const before = shots[shots.length - 1];
    if (before !== void 0 && looksTheSame(stage, before.recipe, recipe)) {
      const { arrows, turns } = movesBetween(stage, before.frame, shot.frame);
      if (before.label !== "start" || arrows.length + turns.length > 0)
        continue;
      shots.pop();
    }
    shots.push({ ...shot, recipe });
  }
  return shots.map(({ label, frame }) => ({ label, frame }));
}
function boardPanels(tl) {
  if (![tl.width, tl.height, tl.fps].every((n) => Number.isFinite(n) && n > 0))
    return [];
  const byId = new Map(tl.layers.map((l) => [l.id, l]));
  const focal = tl.camera.lens * tl.width / 36;
  const panels = [];
  for (const scene of tl.scenes) {
    const span = Number.isFinite(scene.start) && Number.isFinite(scene.end) ? wholeFrames(scene.start, scene.end) : null;
    if (span === null)
      continue;
    const stage = stageOf(tl, byId, scene, span);
    const texts = textsDuring(stage);
    const shots = shotsOf(stage);
    shots.forEach(({ label, frame }, i) => {
      const next = shots[i + 1]?.frame ?? span.last;
      panels.push({
        scene: scene.name,
        index: panels.length,
        frame,
        time: seconds(tl, frame),
        label,
        caption: captionOf(tl, scene, texts),
        camera: cameraWords(stage.camera(frame), stage.camera(next), focal, tl.width, tl.height),
        ...movesBetween(stage, frame, next)
      });
    });
  }
  return panels;
}

// packages/media/dist/board.js
import { existsSync as existsSync3 } from "node:fs";
import { mkdir as mkdir3, readdir as readdir3, realpath, rename as rename3 } from "node:fs/promises";
import { dirname as dirname7, join as join10, relative as relative4, resolve as resolve8 } from "node:path";

// packages/media/dist/browser.js
import { createRequire } from "node:module";

// packages/media/dist/folders.js
import { existsSync, readFileSync } from "node:fs";
import { dirname, join as join2, resolve } from "node:path";
import { fileURLToPath } from "node:url";
var here = dirname(fileURLToPath(import.meta.url));
var PLACES = [["packages", "media", "src"], ["packages", "media", "dist"], ["plugin", "dist"]];
function repository(from = here) {
  for (const place of PLACES) {
    const root = join2(from, ...place.map(() => ".."));
    if (join2(root, ...place) !== resolve(from))
      continue;
    try {
      const { name: name2 } = JSON.parse(readFileSync(join2(root, "package.json"), "utf8"));
      if (name2 === "videoscript-monorepo")
        return root;
    } catch {
    }
  }
  return null;
}
var first = (paths) => paths.find((path) => existsSync(path)) ?? paths[0];
function assetFolders() {
  return {
    editorDir: first([join2(here, "editor"), join2(here, "..", "..", "editor", "dist")]),
    fontsDir: first([join2(here, "fonts"), join2(here, "..", "..", "engine", "assets", "fonts")])
  };
}
function setupCommand(dataDir) {
  const script = first([join2(here, "..", "scripts", "setup.mjs"), join2(here, "..", "..", "..", "plugin", "scripts", "setup.mjs")]);
  return `node "${script}" --data "${dataDir}" --only ffmpeg,playwright`;
}

// packages/media/dist/toolchain.js
import { existsSync as existsSync2, readFileSync as readFileSync2 } from "node:fs";
import { isAbsolute, join as join3, relative, resolve as resolve2, sep } from "node:path";
var VsError = class extends Error {
  code;
  constructor(code, message) {
    super(`${code} ${message}`);
    this.name = "VsError";
    this.code = code;
  }
};
function resolveDataDir(flag) {
  const chosen = [flag, process.env.VIDEOSCRIPT_DATA, process.env.CLAUDE_PLUGIN_DATA].find((dir) => dir !== void 0 && dir !== "");
  if (chosen !== void 0)
    return resolve2(chosen);
  const root = repository();
  if (root !== null)
    return join3(root, ".vsdata");
  throw new VsError("X001", `no data folder: name the one that setup has filled with --data DIR, or set VIDEOSCRIPT_DATA; to fill one, run ${setupCommand("DIR")}`);
}
function isInside(folder, path) {
  const way = relative(folder, path);
  return way !== "" && way !== ".." && !way.startsWith(`..${sep}`) && !isAbsolute(way);
}
function asRecord(value2) {
  return typeof value2 === "object" && value2 !== null && !Array.isArray(value2) ? value2 : null;
}
function findToolchain(dataDir) {
  const dir = resolve2(dataDir);
  const manifestPath = join3(dir, "toolchain.json");
  const missing = (why) => new VsError("X001", `toolchain missing: run setup (${setupCommand(dir)}): ${why}`);
  let text2;
  try {
    text2 = readFileSync2(manifestPath, "utf8");
  } catch {
    throw missing(`no readable toolchain.json in ${dir}`);
  }
  let manifest;
  try {
    manifest = asRecord(JSON.parse(text2));
  } catch {
    manifest = null;
  }
  if (!manifest)
    throw missing(`${manifestPath} is not a toolchain description`);
  const ff = asRecord(manifest.ffmpeg);
  if (!ff)
    throw missing("setup has not installed ffmpeg");
  if (ff.ok !== true)
    throw missing(`the ffmpeg install failed${typeof ff.reason === "string" ? ` (${ff.reason})` : ""}`);
  const binary = (name2) => {
    const written = ff[name2];
    if (typeof written !== "string" || written === "")
      throw missing(`toolchain.json names no ${name2}`);
    const path = resolve2(dir, written);
    if (!isInside(dir, path))
      throw missing(`toolchain.json names an ${name2} outside the data folder, which is not run: ${path}`);
    if (!existsSync2(path))
      throw missing(`${name2} is not at ${path}`);
    return path;
  };
  const ffmpeg = binary("ffmpeg");
  const ffprobe = binary("ffprobe");
  const encoders = {};
  for (const [name2, has] of Object.entries(asRecord(ff.encoders) ?? {})) {
    if (typeof has === "boolean")
      encoders[name2] = has;
  }
  const pw = asRecord(manifest.playwright);
  const module = pw?.ok === true && typeof pw.module === "string" ? resolve2(dir, pw.module) : null;
  const playwright = module !== null && isInside(dir, module) && existsSync2(join3(module, "package.json")) ? module : null;
  return { dataDir: dir, ffmpeg, ffprobe, encoders, playwright };
}

// packages/media/dist/browser.js
var BROWSERS = ["msedge", "chrome"];
var TITLES = { msedge: "Microsoft Edge", chrome: "Google Chrome" };
var ARGS2 = [
  "--ignore-gpu-blocklist",
  "--enable-gpu-rasterization",
  "--disable-background-timer-throttling",
  "--disable-renderer-backgrounding",
  "--disable-backgrounding-occluded-windows"
];
var START_MS = 6e4;
function reason(error) {
  const text2 = error instanceof Error ? error.message : String(error);
  const lines = text2.replace(/\u001b\[[0-9;]*m/g, "").split("\n").map((line) => line.trim());
  return (lines.find((line) => line !== "") ?? "no reason was given").replace(/^[A-Za-z]+\.[A-Za-z]+: /, "");
}
function loadDriver(places, dataDir) {
  const require2 = createRequire(import.meta.url);
  for (const place of places) {
    try {
      const { chromium } = require2(place);
      if (chromium)
        return chromium;
    } catch {
    }
  }
  throw new VsError("X001", `toolchain missing: run setup (${setupCommand(dataDir)}): playwright-core, which drives the browser, is not installed`);
}
async function openPage(tc, url, opts = {}) {
  const name2 = opts.browser ?? "msedge";
  opts.signal?.throwIfAborted();
  const driver = loadDriver([...tc.playwright === null ? [] : [tc.playwright], "playwright-core"], tc.dataDir);
  let browser;
  try {
    const interrupts = opts.signal === void 0 ? {} : { handleSIGINT: false, handleSIGTERM: false, handleSIGHUP: false };
    browser = await driver.launch({ channel: name2, headless: opts.headed !== true, chromiumSandbox: true, args: [...ARGS2, ...opts.extraArgs ?? []], timeout: START_MS, ...interrupts });
  } catch (error) {
    opts.signal?.throwIfAborted();
    const why = reason(error);
    if (/is not found|is not supported on|executable doesn't exist|ENOENT/i.test(why)) {
      const other = BROWSERS.find((b) => b !== name2);
      throw new VsError("X202", `browser not found: ${TITLES[name2]} is not installed on this machine; if ${TITLES[other]} is, use it with --browser ${other}`);
    }
    throw new VsError("X203", `${TITLES[name2]} could not be started: ${why}`);
  }
  let closing = null;
  const close = () => closing ??= browser.close().catch(() => void 0);
  try {
    opts.signal?.throwIfAborted();
    const page = await browser.newPage();
    const response = await page.goto(url, { waitUntil: "commit", timeout: START_MS });
    if (response !== null && !response.ok())
      throw new Error(`the page answered with status ${response.status()}`);
    opts.signal?.throwIfAborted();
    return { page, close };
  } catch (error) {
    await close();
    opts.signal?.throwIfAborted();
    throw new VsError("X203", `${TITLES[name2]} could not open the page that draws: ${reason(error)}`);
  }
}
var inSeconds = (ms) => `${Math.round(ms / 100) / 10} seconds`;
async function pageDone(page, work, timeoutMs) {
  let gone;
  const lost = new Promise((resolve10) => {
    gone = () => resolve10("lost");
  });
  page.once("crash", gone);
  page.once("close", gone);
  try {
    const said = page.waitForFunction(() => /^vs:(done|error)/.test(document.title) ? document.title : false, void 0, { timeout: timeoutMs, polling: 100 }).then((title2) => title2.jsonValue());
    said.catch(() => void 0);
    const title = await Promise.race([said, lost]).catch((error) => {
      if (error?.name === "TimeoutError")
        throw new VsError("X204", `${work}: the page that draws it was not done after ${inSeconds(timeoutMs)}`);
      return "lost";
    });
    if (title === "lost")
      throw new VsError("X203", `${work}: the browser stopped before it was done`);
    if (title !== "vs:done")
      throw new VsError("X204", `${work}: ${title.replace(/^vs:error\s*/, "") || "the page gave no reason"}`);
  } finally {
    page.off("crash", gone);
    page.off("close", gone);
  }
}

// packages/media/dist/disk.js
import { randomBytes } from "node:crypto";
import { open, readdir, stat, unlink } from "node:fs/promises";
import { join as join4 } from "node:path";
var RENAME_WAITS_MS = [20, 50, 100, 200, 400, 800];
var TEMPORARY = /^\.vs-(\d+)-[0-9a-f]{12}\.part$/;
var ABANDONED_MS = 24 * 3600 * 1e3;
var sleep = (ms) => new Promise((done) => setTimeout(done, ms));
function inUse(error) {
  const code = error?.code;
  return code === "EPERM" || code === "EACCES" || code === "EBUSY";
}
async function patiently(change, signal) {
  for (const wait of RENAME_WAITS_MS) {
    try {
      return await change();
    } catch (error) {
      if (!inUse(error))
        throw error;
    }
    await sleep(wait);
    signal?.throwIfAborted();
  }
  return change();
}
async function remove(file) {
  try {
    await patiently(() => unlink(file));
  } catch (error) {
    if (error.code !== "ENOENT")
      throw error;
  }
}
var discard = (file) => remove(file).catch(() => void 0);
var temporaryIn = (folder) => join4(folder, `.vs-${process.pid}-${randomBytes(6).toString("hex")}.part`);
async function writeThrough(file, data) {
  const handle = await open(file, "wx");
  try {
    await handle.writeFile(data);
    await handle.sync();
  } finally {
    await handle.close();
  }
}
async function sameFile(a, b) {
  const [one, other] = await Promise.all([a, b].map((path) => stat(path, { bigint: true }).catch(() => null)));
  return one != null && other != null && one.dev === other.dev && one.ino === other.ino;
}
function isAlive(pid) {
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    return error.code === "EPERM";
  }
}
async function clearAway(folder) {
  const entries = await readdir(folder).catch(() => []);
  for (const name2 of entries) {
    const pid = TEMPORARY.exec(name2)?.[1];
    if (pid === void 0)
      continue;
    const file = join4(folder, name2);
    const info = await stat(file).catch(() => null);
    if (info === null || isAlive(Number(pid)) && Date.now() - info.mtimeMs < ABANDONED_MS)
      continue;
    await discard(file);
  }
}

// packages/media/dist/server.js
import { watch } from "node:fs";
import { open as open3, readdir as readdir2, stat as stat6 } from "node:fs/promises";
import { createServer } from "node:http";
import { basename as basename4, dirname as dirname6, extname as extname2, isAbsolute as isAbsolute5, join as join9 } from "node:path";
import { pipeline } from "node:stream/promises";

// node_modules/ws/wrapper.mjs
var import_stream = __toESM(require_stream(), 1);
var import_extension = __toESM(require_extension(), 1);
var import_permessage_deflate = __toESM(require_permessage_deflate(), 1);
var import_receiver = __toESM(require_receiver(), 1);
var import_sender = __toESM(require_sender(), 1);
var import_subprotocol = __toESM(require_subprotocol(), 1);
var import_websocket = __toESM(require_websocket(), 1);
var import_websocket_server = __toESM(require_websocket_server(), 1);

// packages/media/dist/export.js
import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import { statSync } from "node:fs";
import { mkdir as mkdir2, rename as rename2, stat as stat5, writeFile as writeFile2 } from "node:fs/promises";
import { basename as basename3, dirname as dirname5, extname, isAbsolute as isAbsolute4, join as join8, relative as relative3, resolve as resolve7, sep as sep3, toNamespacedPath as toNamespacedPath2 } from "node:path";

// packages/lang/dist/node/hash.js
import { createHash } from "node:crypto";
function sha256(text2) {
  return createHash("sha256").update(text2, "utf8").digest("hex");
}

// packages/lang/dist/node/load.js
import { basename, dirname as dirname2, isAbsolute as isAbsolute2, join as join5, normalize as normalize2 } from "node:path";
function put2(record, key, value2) {
  Object.defineProperty(record, key, { value: value2, enumerable: true, writable: true, configurable: true });
}
async function loadProject(entry2, io) {
  const text2 = await io.readFile(entry2);
  const file = basename(entry2);
  const folder = dirname2(entry2);
  const sources = {};
  const known = /* @__PURE__ */ new Map();
  for (const written of collectRefs(parse(text2, file).ast).sources) {
    let meta = null;
    if (written !== "" && !isNetworkPath(written)) {
      const path = isAbsolute2(written) ? normalize2(written) : join5(folder, written);
      const seen = known.get(path);
      if (seen !== void 0)
        meta = seen;
      else {
        meta = await io.probe(path) ?? null;
        known.set(path, meta);
      }
    }
    put2(sources, written, meta);
  }
  return { file, text: text2, sources, fonts: [...io.fonts] };
}

// packages/media/dist/ffpath.js
import { resolve as resolve3, toNamespacedPath } from "node:path";
var ffFile = (path) => `file:${toNamespacedPath(resolve3(path))}`;

// packages/media/dist/session.js
import { readFile as readFile2, stat as stat4 } from "node:fs/promises";
import { basename as basename2, dirname as dirname4, isAbsolute as isAbsolute3, join as join7, relative as relative2, resolve as resolve6, sep as sep2 } from "node:path";

// packages/media/dist/hashes.js
import { createHash as createHash2 } from "node:crypto";
import { createReadStream } from "node:fs";
import { mkdir, readFile, rename, rm, stat as stat2, writeFile } from "node:fs/promises";
import { dirname as dirname3, join as join6, resolve as resolve4 } from "node:path";
var FORMAT_VERSION = 1;
var MAX_READS = 3;
async function sha256File(path) {
  const hash = createHash2("sha256");
  for await (const chunk of createReadStream(path))
    hash.update(chunk);
  return hash.digest("hex");
}
function parseEntries(text2) {
  const entries = /* @__PURE__ */ new Map();
  let data;
  try {
    data = JSON.parse(text2);
  } catch {
    return entries;
  }
  if (typeof data !== "object" || data === null)
    return entries;
  const { version, files } = data;
  if (version !== FORMAT_VERSION || typeof files !== "object" || files === null)
    return entries;
  for (const [path, value2] of Object.entries(files)) {
    if (typeof value2 !== "object" || value2 === null)
      continue;
    const { size: size2, mtimeMs, hash } = value2;
    if (typeof size2 === "number" && typeof mtimeMs === "number" && typeof hash === "string" && /^[0-9a-f]{64}$/.test(hash)) {
      entries.set(path, { size: size2, mtimeMs, hash });
    }
  }
  return entries;
}
var sameStamp = (a, b) => a.size === b.size && a.mtimeMs === b.mtimeMs;
var HashCache = class {
  file;
  entries = null;
  /** The tail of the queue of writes, so two saves never interleave. */
  saved = Promise.resolve();
  /** `cacheDir` is created when the first hash is saved. */
  constructor(cacheDir) {
    this.file = join6(resolve4(cacheDir), "hashes.json");
  }
  /**
   * SHA-256 of the file's bytes, as lowercase hex. The file is read only when it
   * is new to the cache or its size or modification time changed; entries are
   * keyed by absolute path, so every spelling of a path shares one.
   *
   * Rejects with the file system's error (`ENOENT`, …) when the file cannot be read.
   */
  async hashFile(path) {
    const absolute = resolve4(path);
    const entries = await this.load();
    let hash = "";
    for (let read = 0; read < MAX_READS; read++) {
      const before = await stat2(absolute);
      const known = entries.get(absolute);
      if (known && sameStamp(known, before))
        return known.hash;
      hash = await sha256File(absolute);
      if (sameStamp(before, await stat2(absolute))) {
        entries.set(absolute, { size: before.size, mtimeMs: before.mtimeMs, hash });
        await this.save(entries);
        return hash;
      }
    }
    return hash;
  }
  load() {
    this.entries ??= readFile(this.file, "utf8").then(parseEntries, () => /* @__PURE__ */ new Map());
    return this.entries;
  }
  save(entries) {
    this.saved = this.saved.then(() => this.write(entries));
    return this.saved;
  }
  /**
   * Writes the whole cache under a temporary name and renames it into place, so
   * a reader (or a crash) never sees half a file. Failing to save is not an
   * error: a read-only project still hashes, it just hashes again next time.
   */
  async write(entries) {
    const files = {};
    for (const path of [...entries.keys()].sort())
      files[path] = entries.get(path);
    const temporary = `${this.file}.${process.pid}.tmp`;
    try {
      await mkdir(dirname3(this.file), { recursive: true });
      await writeFile(temporary, JSON.stringify({ version: FORMAT_VERSION, files }, null, 2) + "\n");
      await rename(temporary, this.file);
    } catch {
      await rm(temporary, { force: true }).catch(() => {
      });
    }
  }
};
function sourceId(hash) {
  return hash.slice(0, 16);
}

// packages/media/dist/probe.js
import { execFile } from "node:child_process";
import { open as open2, stat as stat3 } from "node:fs/promises";
import { resolve as resolve5 } from "node:path";

// packages/media/dist/picture.js
var HEAD_BYTES = 256 * 1024;
var HEIC_BRANDS = ["heic", "heix", "hevc", "hevx", "heim", "heis", "mif1", "msf1"];
var text = (head2, from, to) => head2.toString("latin1", from, to);
function pictureKind(head2) {
  if (text(head2, 0, 8) === "\x89PNG\r\n\n")
    return "png";
  if (text(head2, 0, 3) === "\xFF\xD8\xFF")
    return head2[3] === 247 ? null : "jpeg";
  if (/^GIF8[79]a/.test(text(head2, 0, 6)))
    return "gif";
  if (text(head2, 0, 2) === "BM")
    return "bmp";
  if (text(head2, 0, 4) === "\0\0\0")
    return "ico";
  if (text(head2, 0, 4) === "RIFF" && text(head2, 8, 12) === "WEBP")
    return "webp";
  if (text(head2, 4, 8) === "ftyp") {
    const brands = text(head2, 8, Math.min(head2.length, 256, head2.readUInt32BE(0))).match(/.{4}/gs) ?? [];
    if (brands.includes("avif") || brands.includes("avis"))
      return "avif";
    return HEIC_BRANDS.includes(brands[0] ?? "") ? "heic" : null;
  }
  const markup = head2.toString("utf8", 0, 8192).replace(/^\uFEFF?\s*(?:<\?.*?\?>\s*|<!--.*?-->\s*|<!DOCTYPE\s+svg[^>]*>\s*)*/s, "");
  return /^<(?:\w+:)?svg[\s>/]/.test(markup) ? "svg" : null;
}
function webpSize(head2, bytes) {
  if (head2.length < 30 || head2.readUInt32LE(4) + 8 > bytes)
    return null;
  switch (text(head2, 12, 16)) {
    case "VP8X":
      return { width: head2.readUIntLE(24, 3) + 1, height: head2.readUIntLE(27, 3) + 1 };
    case "VP8L": {
      const bits = head2.readUInt32LE(21);
      return { width: (bits & 16383) + 1, height: (bits >>> 14 & 16383) + 1 };
    }
    case "VP8 ":
      return some({ width: head2.readUInt16LE(26) & 16383, height: head2.readUInt16LE(28) & 16383 });
    default:
      return null;
  }
}
var some = (size2) => size2.width > 0 && size2.height > 0 ? size2 : null;
function boxes(head2, from, to) {
  const found = [];
  let at = from;
  while (at < to && at + 16 <= head2.length) {
    let size2 = head2.readUInt32BE(at);
    let header = 8;
    if (size2 === 1) {
      size2 = Number(head2.readBigUInt64BE(at + 8));
      header = 16;
    } else if (size2 === 0)
      size2 = to - at;
    if (size2 < header || at + size2 > to)
      return null;
    found.push({ type: text(head2, at + 4, at + 8), from: at + header, to: at + size2 });
    at += size2;
  }
  return found;
}
function avifSize(head2, bytes) {
  try {
    const inside = (parent, skip = 0) => parent === void 0 ? [] : boxes(head2, parent.from + skip, parent.to) ?? [];
    const named = (list2, type) => list2.find((box) => box.type === type);
    const meta = inside(named(boxes(head2, 0, bytes) ?? [], "meta"), 4);
    const primary = named(meta, "pitm");
    const table = inside(named(meta, "iprp"));
    const owners = named(table, "ipma");
    if (primary === void 0 || owners === void 0)
      return null;
    const item = head2[primary.from] === 0 ? head2.readUInt16BE(primary.from + 4) : head2.readUInt32BE(primary.from + 4);
    const properties = inside(named(table, "ipco"));
    const longIds = head2[owners.from] > 0;
    const longIndexes = (head2[owners.from + 3] & 1) === 1;
    let at = owners.from + 8;
    for (let left = head2.readUInt32BE(owners.from + 4); left > 0 && at < owners.to; left--) {
      const id = longIds ? head2.readUInt32BE(at) : head2.readUInt16BE(at);
      at += longIds ? 4 : 2;
      const count2 = head2[at++];
      const own = [];
      for (let i = 0; i < count2; i++, at += longIndexes ? 2 : 1) {
        const place = longIndexes ? head2.readUInt16BE(at) & 32767 : head2[at] & 127;
        if (place > 0 && properties[place - 1] !== void 0)
          own.push(properties[place - 1]);
      }
      if (id !== item)
        continue;
      const size2 = named(own, "ispe");
      if (size2 === void 0)
        return null;
      const turn = named(own, "irot");
      const [width, height] = [head2.readUInt32BE(size2.from + 4), head2.readUInt32BE(size2.from + 8)];
      return some(turn !== void 0 && (head2[turn.from] & 1) === 1 ? { width: height, height: width } : { width, height });
    }
    return null;
  } catch (error) {
    if (error instanceof RangeError)
      return null;
    throw error;
  }
}
function isOnItsSide(kind, head2) {
  const orientation = kind === "jpeg" ? jpegOrientation(head2) : kind === "png" ? pngOrientation(head2) : 1;
  return orientation >= 5;
}
function jpegOrientation(head2) {
  let at = 2;
  while (at + 4 <= head2.length && head2[at] === 255) {
    const marker = head2[at + 1];
    if (marker === 255) {
      at += 1;
      continue;
    }
    if (marker === 218 || marker === 217)
      break;
    const size2 = head2.readUInt16BE(at + 2);
    if (size2 < 2)
      break;
    if (marker === 225 && text(head2, at + 4, at + 10) === "Exif\0\0")
      return tiffOrientation(head2.subarray(at + 10, at + 2 + size2));
    at += 2 + size2;
  }
  return 1;
}
function pngOrientation(head2) {
  for (let at = 8; at + 8 <= head2.length; ) {
    const size2 = head2.readUInt32BE(at);
    const type = text(head2, at + 4, at + 8);
    if (type === "IDAT")
      break;
    if (type === "eXIf")
      return tiffOrientation(head2.subarray(at + 8, at + 8 + size2));
    at += size2 + 12;
  }
  return 1;
}
function tiffOrientation(tiff) {
  if (tiff.length < 8)
    return 1;
  const order = text(tiff, 0, 2);
  if (order !== "II" && order !== "MM")
    return 1;
  const u16 = (at) => order === "II" ? tiff.readUInt16LE(at) : tiff.readUInt16BE(at);
  const u32 = (at) => order === "II" ? tiff.readUInt32LE(at) : tiff.readUInt32BE(at);
  if (u16(2) !== 42)
    return 1;
  const directory = u32(4);
  if (directory + 2 > tiff.length)
    return 1;
  const count2 = u16(directory);
  for (let i = 0; i < count2; i++) {
    const entry2 = directory + 2 + i * 12;
    if (entry2 + 12 > tiff.length)
      break;
    if (u16(entry2) !== 274)
      continue;
    const value2 = u16(entry2 + 8);
    return value2 >= 1 && value2 <= 8 ? value2 : 1;
  }
  return 1;
}

// packages/media/dist/probe.js
var PROBE_TIMEOUT_MS = 6e4;
var REPORT_ARGS = [
  "-v",
  "error",
  "-print_format",
  "json",
  "-show_entries",
  "stream=codec_type,codec_name,width,height,duration:stream_disposition=attached_pic:format=format_name,duration"
];
function ffprobeReport({ ffprobe, dataDir }, args) {
  return new Promise((done, fail) => {
    const unstarted2 = (error) => fail(new VsError("X001", `toolchain missing: run setup again (${setupCommand(dataDir)}): ffprobe cannot be started at ${ffprobe} (${String(error.code)})`));
    try {
      execFile(ffprobe, args, { encoding: "utf8", shell: false, windowsHide: true, timeout: PROBE_TIMEOUT_MS, maxBuffer: 16 * 1024 * 1024 }, (error, stdout) => {
        if (error) {
          if (typeof error.syscall === "string")
            unstarted2(error);
          else
            done(null);
          return;
        }
        try {
          const report = JSON.parse(stdout);
          done(typeof report === "object" && report !== null ? report : null);
        } catch {
          done(null);
        }
      });
    } catch (error) {
      unstarted2(error);
    }
  });
}
function toNumber(value2) {
  if (typeof value2 === "number")
    return value2;
  return typeof value2 === "string" && value2.trim() !== "" ? Number(value2) : NaN;
}
function isPictureContainer(formatName) {
  if (typeof formatName !== "string")
    return false;
  return formatName.split(",").some((name2) => ["image2", "gif", "apng", "ico"].includes(name2) || name2.endsWith("_pipe"));
}
var READERS = { png: "png_pipe", jpeg: "jpeg_pipe", gif: "gif", bmp: "bmp_pipe", ico: "ico" };
var NAMES = { targa: "TGA", jpeg2000: "JPEG 2000", jpegls: "JPEG-LS", photocd: "Photo CD" };
var SVG = { problem: "SVG is not supported yet: export it as a PNG, or paste its path data into a path" };
var neither = (path) => /\.svgz?$/i.test(path) ? SVG : { problem: "it is neither a picture nor a sound" };
var DAMAGED = { problem: "it is damaged, or only part of it is there" };
var undecodable = (codec) => ({ problem: `it is a ${NAMES[codec] ?? codec.toUpperCase()}, which a browser cannot decode: save it as a PNG or a JPEG` });
function classify2(report, path, kind) {
  const streams = Array.isArray(report.streams) ? report.streams : [];
  const first2 = streams[0];
  if (first2?.codec_type === "video" && isPictureContainer(report.format?.format_name)) {
    const sizes = (kind === "ico" ? streams : [first2]).map((s) => ({ width: toNumber(s.width), height: toNumber(s.height) }));
    const { width, height } = sizes.reduce((a, b) => b.width * b.height > a.width * a.height ? b : a);
    if (!(width > 0 && height > 0))
      return kind === null ? neither(path) : DAMAGED;
    if (kind === null)
      return undecodable(String(first2.codec_name));
    return { kind: "image", path, duration: 0, width, height };
  }
  const audio = streams.filter((s) => s.codec_type === "audio");
  const moving = streams.some((s) => s.codec_type === "video" && toNumber(s.disposition?.attached_pic) !== 1);
  if (moving && report.format?.format_name !== "tty")
    return { problem: "it is a video, and video is not supported yet" };
  if (moving || audio.length === 0)
    return kind === null ? neither(path) : DAMAGED;
  const duration = [report.format?.duration, ...audio.map((s) => s.duration)].map(toNumber).find((d) => Number.isFinite(d) && d > 0);
  return duration === void 0 ? { problem: "nothing in it says how long its sound is" } : { kind: "audio", path, duration, width: 0, height: 0 };
}
async function headOf(path) {
  const file = await open2(path, "r");
  try {
    const { buffer, bytesRead } = await file.read(Buffer.alloc(HEAD_BYTES), 0, HEAD_BYTES, 0);
    return buffer.subarray(0, bytesRead);
  } finally {
    await file.close();
  }
}
function unread(error) {
  const code = String(error.code);
  return code === "ENOENT" || code === "ENOTDIR" ? null : { problem: `it cannot be read (${code})`, passing: true };
}
async function probe(tc, path) {
  if (path === "")
    return null;
  const absolute = resolve5(path);
  let bytes;
  let head2;
  try {
    const info = await stat3(absolute);
    if (!info.isFile())
      return info.isDirectory() ? { problem: "it is a folder" } : neither(path);
    bytes = info.size;
    head2 = await headOf(absolute);
  } catch (error) {
    return unread(error);
  }
  const kind = pictureKind(head2);
  if (kind === "svg")
    return SVG;
  if (bytes === 0)
    return { problem: "it is empty" };
  if (kind === "heic")
    return undecodable(kind);
  if (kind === "webp" || kind === "avif") {
    const size2 = kind === "webp" ? webpSize(head2, bytes) : avifSize(head2, bytes);
    return size2 === null ? DAMAGED : { kind: "image", path, duration: 0, ...size2 };
  }
  const reader = kind === null ? void 0 : READERS[kind];
  const report = await ffprobeReport(tc, [...REPORT_ARGS, ...reader === void 0 ? [] : ["-f", reader], ffFile(absolute)]);
  if (!report)
    return kind === null ? neither(path) : DAMAGED;
  const meta = classify2(report, path, kind);
  return "kind" in meta && isOnItsSide(kind, head2) ? { ...meta, width: meta.height, height: meta.width } : meta;
}

// packages/media/dist/session.js
var DEFAULT_EXPORT_SETTINGS = Object.freeze({ codec: "avc", bitrate: 12e6, engine: "unversioned" });
var LONGEST_TURN_MS = 20;
var EntryUnreadable = class extends Error {
  reason;
  constructor(reason2) {
    super("the entry file cannot be read");
    this.reason = reason2;
  }
};
function fileProblem(error) {
  const code = typeof error === "object" && error !== null ? error.code : void 0;
  switch (code) {
    case "ENOENT":
      return "the file does not exist";
    case "EISDIR":
      return "it is a folder";
    case "ENOTDIR":
    case "EEXIST":
      return "a file is where a folder has to be";
    case "EACCES":
    case "EPERM":
      return "permission was denied";
    case "EBUSY":
      return "the file is in use";
    case "EROFS":
      return "the disk is read-only";
    case "ENOSPC":
      return "the disk is full";
    default:
      return typeof code === "string" ? code : error instanceof Error ? error.message : String(error);
  }
}
function unreadable(entry2, error) {
  return new VsError("X002", `cannot read "${entry2}": ${fileProblem(error)}`);
}
function compiled(session) {
  const { timeline, diagnostics } = session.state();
  if (timeline !== null)
    return timeline;
  const errors = diagnostics.filter((d) => d.severity === "error");
  const more = errors.length > 1 ? ` (and ${errors.length - 1} more)` : "";
  throw new VsError("X006", `the file has errors: ${errors[0] === void 0 ? "it has never compiled" : formatDiagnostic(errors[0])}${more}`);
}
var Session = class _Session {
  /** Absolute path of the `.vs` file. */
  entry;
  /** Absolute path of `.videoscript/cache` beside the entry. It is created when there is something to keep in it. */
  cacheDir;
  /** The tools the project is read with; the export uses the same ones. */
  toolchain;
  /** What the hashes of the state's segments are for. */
  settings;
  folder;
  project;
  hashes;
  /** Absolute path to what was last learnt about the file there. */
  probes = /* @__PURE__ */ new Map();
  /** Source id to the absolute path of a file with that content. */
  paths = /* @__PURE__ */ new Map();
  current;
  source = "";
  unread = null;
  /** The refresh that is running or was last asked for, so that two never overlap. */
  tail = Promise.resolve();
  constructor(entry2, tc, settings) {
    this.entry = entry2;
    this.folder = dirname4(entry2);
    this.cacheDir = join7(this.folder, ".videoscript", "cache");
    this.toolchain = tc;
    this.settings = Object.freeze({ ...settings });
    this.project = new Project(settings, sha256);
    this.hashes = new HashCache(this.cacheDir);
  }
  /**
   * Opens a project and compiles it once. A file full of errors opens like
   * any other: its state has diagnostics and no timeline.
   *
   * `settings` fill in for `DEFAULT_EXPORT_SETTINGS` and are fixed for the
   * session's life; they are part of every segment's hash.
   *
   * @throws VsError `X002` when the entry cannot be read, and `X001` when a
   *   file it names has to be probed and ffprobe cannot be started.
   */
  static async open(entry2, tc, settings = {}) {
    const full = { ...DEFAULT_EXPORT_SETTINGS };
    if (settings.codec !== void 0)
      full.codec = settings.codec;
    if (settings.bitrate !== void 0)
      full.bitrate = settings.bitrate;
    if (settings.engine !== void 0)
      full.engine = settings.engine;
    const session = new _Session(resolve6(entry2), tc, full);
    try {
      await session.load();
    } catch (error) {
      throw error instanceof EntryUnreadable ? unreadable(entry2, error.reason) : error;
    }
    return session;
  }
  /**
   * Reads the entry again, probes and hashes what is new or has changed on
   * disk, and returns the project's new state.
   *
   * A save that does not compile is a state like any other: it carries the
   * new diagnostics and the last timeline that did compile. An entry that
   * cannot be read at all (it is being replaced, it is locked by the program
   * saving it, it has been deleted) changes nothing: the state before stands,
   * with nothing dirty, and the next refresh tries again.
   *
   * Refreshes asked for while one is running wait their turn, so the states
   * come back in the order the calls were made.
   *
   * Rejects, leaving the state as it was, only when the machinery fails:
   * `X001` when ffprobe cannot be started.
   */
  refresh() {
    const run2 = this.tail.then(() => this.reload());
    this.tail = run2.catch(() => void 0);
    return run2;
  }
  /** The state after the last refresh. `dirty` and `dirtyRanges` describe that refresh only. */
  state() {
    return this.current;
  }
  /** The entry's text as it was last read: the text the state's diagnostics are about. */
  text() {
    return this.source;
  }
  /**
   * Why the last refresh could not read the entry, in a few words; `null` when
   * it did read it. While this is set, the state is older than the disk.
   */
  problem() {
    return this.unread;
  }
  /**
   * Where the file behind a source id is, as an absolute path; `null` for
   * anything that is not the id of a real file in the current timeline. A
   * placeholder (`missing:NAME`) has no file.
   */
  sourcePath(id) {
    return this.sourceFile(id)?.path ?? null;
  }
  /**
   * The same file with what it is known by. A caller that will read it later
   * (an export, minutes from now) can tell from these whether it still holds
   * the bytes the id stands for.
   */
  sourceFile(id) {
    const timeline = this.current.timeline;
    if (timeline === null || !Object.hasOwn(timeline.sources, id))
      return null;
    const path = this.paths.get(id);
    const known = path === void 0 ? void 0 : this.probes.get(path);
    return path !== void 0 && known !== void 0 && "id" in known.meta && known.meta.id === id ? { path, size: known.size, mtimeMs: known.mtimeMs } : null;
  }
  async reload() {
    try {
      return await this.load();
    } catch (error) {
      if (!(error instanceof EntryUnreadable))
        throw error;
      this.unread = fileProblem(error.reason);
      this.current = { ...this.current, dirty: [], dirtyRanges: [] };
      return this.current;
    }
  }
  async load() {
    const io = {
      fonts: [...BUNDLED_FONTS],
      readFile: async (path) => {
        try {
          return await readFile2(path, "utf8");
        } catch (error) {
          throw new EntryUnreadable(error);
        }
      },
      probe: (path) => this.probeSource(path)
    };
    const input = await loadProject(this.entry, io);
    let since = performance.now();
    const next = await this.project.updateWithPauses(input, () => {
      if (performance.now() - since < LONGEST_TURN_MS)
        return void 0;
      return new Promise((resume) => setImmediate(() => {
        since = performance.now();
        resume();
      }));
    });
    this.source = input.text;
    this.unread = null;
    this.current = next;
    return next;
  }
  /**
   * How a file is named in a timeline: its path from the entry's folder, with
   * forward slashes, whatever way the script spelt it. A file that cannot be
   * reached that way (it is on another drive) goes by its name alone.
   */
  shownPath(absolute) {
    const fromFolder = relative2(this.folder, absolute);
    if (fromFolder === "" || isAbsolute3(fromFolder))
      return basename2(absolute);
    return fromFolder.split(sep2).join("/");
  }
  /**
   * The loader's probe: what a file is and the id of its content, why it
   * cannot be used, or `null` when it is missing. ffprobe and the hash are
   * asked only when the file is new here or its size or modification time
   * has changed.
   */
  async probeSource(path) {
    const absolute = resolve6(path);
    let stamp;
    try {
      const info = await stat4(absolute);
      stamp = { size: info.size, mtimeMs: info.mtimeMs };
    } catch {
      this.probes.delete(absolute);
      return null;
    }
    const known = this.probes.get(absolute);
    if (known !== void 0 && known.size === stamp.size && known.mtimeMs === stamp.mtimeMs)
      return this.remember(absolute, known.meta);
    const found = await probe(this.toolchain, absolute);
    const gone = () => {
      this.probes.delete(absolute);
      return null;
    };
    if (found === null)
      return gone();
    let meta;
    if ("problem" in found) {
      meta = { problem: found.problem };
      if (found.passing === true) {
        this.probes.delete(absolute);
        return meta;
      }
    } else {
      let hash;
      try {
        hash = await this.hashes.hashFile(absolute);
      } catch {
        return gone();
      }
      meta = { id: sourceId(hash), path: this.shownPath(absolute), kind: found.kind, duration: found.duration, width: found.width, height: found.height };
    }
    this.probes.set(absolute, { ...stamp, meta });
    return this.remember(absolute, meta);
  }
  remember(absolute, meta) {
    if ("id" in meta)
      this.paths.set(meta.id, absolute);
    return meta;
  }
};

// packages/media/dist/export.js
var MIN_BITRATE = 1e5;
var MAX_BITRATE = 2e8;
var HASH = /^[0-9a-f]{64}$/;
var MAX_JOBS = 8;
var SAMPLE_RATE = 48e3;
var AUDIO_BITRATE = "192k";
var PIXELS = ["yuv420p", "yuvj420p"];
var RELABELLED = [void 0, "unknown", "bt709"];
var LOOKS_AT_ONCE = 4;
var DECODE_THREADS = 4;
var FFPROBE_TIMEOUT_MS = 2 * 6e4;
var FFMPEG_TIMEOUT_MS = 30 * 6e4;
var STDERR_KEPT = 16 * 1024;
function segmentFile(cacheDir, hash) {
  return join8(cacheDir, "segments", `${hash}.mp4`);
}
var UnknownExport = class extends VsError {
  constructor() {
    super("X103", "nothing to export: no such export is open here (the server was started again since, or many others were begun): begin it again");
    this.name = "UnknownExport";
  }
};
var DEVICE = /^(?:con|prn|aux|nul|conin\$|conout\$|(?:com|lpt)[0-9¹²³])(?:\.|$)/i;
var MAX_NAME_BYTES = 200;
function exportFileName(name2) {
  const tidy3 = name2.replace(new RegExp('[<>:"/\\\\|?*]|\\p{Cc}|\\p{Cs}', "gu"), "_").replace(/^[. ]+/, "");
  let stem = "";
  let bytes = Buffer.byteLength("_.mp4");
  for (const letter of tidy3) {
    bytes += Buffer.byteLength(letter);
    if (bytes > MAX_NAME_BYTES)
      break;
    stem += letter;
  }
  stem = stem.replace(/[. ]+$/, "");
  if (stem === "")
    stem = "video";
  return `${DEVICE.test(stem) ? "_" : ""}${stem}.mp4`;
}
var isUnchanged = (file, now) => now !== null && now.size === file.size && now.mtimeMs === file.mtimeMs;
function look(file) {
  try {
    return statSync(file);
  } catch {
    return null;
  }
}
function run(name2, program, args, options) {
  const { signal, timeout, input = "", cwd } = options;
  return new Promise((done, fail) => {
    signal.throwIfAborted();
    const unstarted2 = (error) => fail(new VsError("X001", `toolchain missing: run setup again: ${name2} cannot be started (${error.code ?? "unknown error"})`));
    let child;
    try {
      child = spawn(program, args, { cwd, shell: false, windowsHide: true, stdio: ["pipe", "pipe", "pipe"] });
    } catch (error) {
      return unstarted2(error);
    }
    let stdout = "";
    let stderr = "";
    let late = false;
    const stop = () => void child.kill("SIGKILL");
    const timer = setTimeout(() => {
      late = true;
      stop();
    }, timeout);
    signal.addEventListener("abort", stop, { once: true });
    const over = () => {
      clearTimeout(timer);
      signal.removeEventListener("abort", stop);
    };
    child.stdout.setEncoding("utf8").on("data", (text2) => stdout += text2);
    child.stderr.setEncoding("utf8").on("data", (text2) => stderr = (stderr + text2).slice(-STDERR_KEPT));
    child.once("error", (error) => {
      if (child.pid !== void 0)
        return;
      over();
      unstarted2(error);
    });
    child.once("close", (code) => {
      over();
      if (signal.aborted)
        fail(signal.reason);
      else
        done({ code: late ? null : code, stdout, stderr });
    });
    child.stdin.on("error", () => void 0);
    child.stdin.end(input);
  });
}
var STREAM_FIELDS = [
  "codec_type",
  "codec_name",
  "profile",
  "level",
  "width",
  "height",
  "pix_fmt",
  "time_base",
  "duration",
  "color_range",
  "color_space",
  "color_transfer",
  "color_primaries",
  "nb_frames",
  "nb_read_frames",
  "nb_read_packets"
];
var wayEncoded = (s) => JSON.stringify([s.time_base, s.profile, s.level, s.pix_fmt, s.color_range, s.color_space, s.color_transfer, s.color_primaries]);
var frameCount = (n) => `${n} frame${n === 1 ? "" : "s"}`;
var secondsOf = (n) => `${Math.round(n * 1e3) / 1e3} s`;
function unfit(seen, segment, timeline, decoded) {
  const stream = seen?.streams[0];
  if (seen === null || stream === void 0)
    return "it cannot be read as a video";
  if (seen.streams.length !== 1)
    return `it has ${seen.streams.length} streams, and a segment is one stream of pictures`;
  if (stream.codec_type !== "video" || stream.codec_name !== "h264")
    return `it is ${stream.codec_name ?? "of an unknown kind"}, not h264`;
  if (stream.width !== timeline.width || stream.height !== timeline.height)
    return `it is ${stream.width}x${stream.height}, not ${timeline.width}x${timeline.height}`;
  if (stream.pix_fmt === void 0 || !PIXELS.includes(stream.pix_fmt))
    return `its pixels are ${stream.pix_fmt ?? "unknown"}, not yuv420p`;
  const wanted = segment.end - segment.start;
  const counts = [...stream.nb_frames === void 0 ? [] : [stream.nb_frames], ...decoded ? [stream.nb_read_packets, stream.nb_read_frames] : []].map(Number);
  const wrong = counts.find((n) => n !== wanted);
  if (wrong !== void 0)
    return Number.isNaN(wrong) ? "its frames cannot be counted" : `it has ${frameCount(wrong)}, not ${wanted}`;
  if (!seen.clean)
    return "it does not decode without errors";
  const lasts = Number(stream.duration);
  const should = wanted / timeline.fps;
  if (!(Math.abs(lasts - should) <= 0.5 / timeline.fps))
    return `it lasts ${secondsOf(lasts)}, not ${secondsOf(should)}`;
  return null;
}
function incomplete(data) {
  if (data.length < 8 || data.toString("latin1", 4, 8) !== "ftyp")
    return "it cannot be read as an MP4 file";
  let at = 0;
  while (at < data.length) {
    if (at + 8 > data.length)
      return "it has been cut short";
    let size2 = data.readUInt32BE(at);
    if (size2 === 0)
      return null;
    if (size2 === 1)
      size2 = at + 16 > data.length ? Infinity : Number(data.readBigUInt64BE(at + 8));
    if (size2 < 8)
      return "it cannot be read as an MP4 file";
    at += size2;
  }
  return at === data.length ? null : "it has been cut short";
}
var quoted2 = (path) => `'${path.replaceAll("'", "'\\''")}'`;
function concatList(files, segments, fps) {
  const at = (frame) => Math.round(frame * 1e6 / fps);
  const lines = segments.map((s, i) => `file ${quoted2(ffFile(files[i]))}
duration ${((at(s.end) - at(s.start)) / 1e6).toFixed(6)}
`);
  return `ffconcat version 1.0
${lines.join("")}`;
}
function musicGraph(timeline) {
  const samples = (frames2) => Math.round(frames2 * SAMPLE_RATE / timeline.fps);
  const clips = timeline.audio.map((clip, i) => {
    const delay = samples(clip.start) > 0 ? `,adelay=delays=${samples(clip.start)}S:all=1` : "";
    return `[${i + 1}:a:0]atrim=start=${clip.sourceIn.toFixed(6)},asetpts=PTS-STARTPTS,volume=${clip.gainDb.toFixed(6)}dB,aresample=${SAMPLE_RATE},aformat=sample_fmts=fltp:channel_layouts=stereo${delay}[clip${i}]`;
  });
  const all = timeline.audio.map((_, i) => `[clip${i}]`).join("");
  const mixed = timeline.audio.length > 1 ? `amix=inputs=${timeline.audio.length}:duration=longest:normalize=0,` : "";
  const length = samples(timeline.duration);
  return [...clips, `${all}${mixed}apad=whole_len=${length},atrim=end_sample=${length}[music]`].join(";");
}
function complaint(stderr, given) {
  let line = stderr.split(/\r?\n/).filter((text2) => text2.trim() !== "").at(-1) ?? "";
  line = line.replace(/^\[[^\]]*\] /, "").trim();
  for (const path of given) {
    for (const spelt of [toNamespacedPath2(path), path, path.replaceAll("\\", "/")])
      line = line.replaceAll(`file:${spelt}`, basename3(path)).replaceAll(spelt, basename3(path));
  }
  if (line === "" || /[A-Za-z]:[\\/]|\\\\|(?:^|[\s'"(=:])\/\w/.test(line))
    return "";
  return `: ${line.slice(0, 200)}`;
}
async function each(items, atOnce, work) {
  const results = [];
  let next = 0;
  const worker = async () => {
    while (next < items.length) {
      const i = next++;
      results[i] = await work(items[i], i);
    }
  };
  const ended = await Promise.allSettled(Array.from({ length: Math.min(atOnce, items.length) }, worker));
  for (const end of ended)
    if (end.status === "rejected")
      throw end.reason;
  return results;
}
var ExportStore = class {
  /** Where an output goes that is given no place: `.videoscript/out` beside the entry. */
  outDir;
  session;
  tc;
  /** The project's folder. */
  folder;
  segmentsDir;
  /** By id, the oldest first. */
  jobs = /* @__PURE__ */ new Map();
  /** What is known of files in the cache, by hash, for as long as each has the size and time it had. */
  known = /* @__PURE__ */ new Map();
  /** The folders that have been cleared of what dead programs left in them. */
  cleared = /* @__PURE__ */ new Map();
  /** The calls that have not settled yet. */
  running = /* @__PURE__ */ new Set();
  stopping = new AbortController();
  constructor(session, tc) {
    this.session = session;
    this.tc = tc;
    this.folder = dirname5(session.entry);
    this.segmentsDir = dirname5(segmentFile(session.cacheDir, ""));
    this.outDir = join8(dirname5(session.cacheDir), "out");
  }
  /**
   * Begins an export of the project as the session has it now: the last
   * timeline that compiled. `missing` are the segments of `all` that have to
   * be drawn, from that same timeline, and handed to `putSegment` before
   * `finish` is called with the job's id.
   *
   * The hashes are for `bitrate`, in bits per second. When it is the session's
   * own they are those of the session's state; for another they are what a
   * session opened with that bitrate would have.
   *
   * @throws VsError `X103` when there is no timeline or it has no length;
   *   `X002` when the music is no longer the file the timeline was made with.
   * @throws RangeError when the bitrate is not a whole number from
   *   `MIN_BITRATE` to `MAX_BITRATE`.
   */
  begin(bitrate) {
    this.stopping.signal.throwIfAborted();
    if (!Number.isInteger(bitrate) || bitrate < MIN_BITRATE || bitrate > MAX_BITRATE) {
      throw new RangeError(`the bitrate is a whole number of bits per second from ${MIN_BITRATE} to ${MAX_BITRATE}, not ${String(bitrate)}`);
    }
    const { timeline, segments: own } = this.session.state();
    if (timeline === null)
      throw new VsError("X103", "nothing to export: the project has errors and has not compiled yet");
    if (!(timeline.duration > 0) || own.length === 0)
      throw new VsError("X103", "nothing to export: the piece has no length, because it has no scenes");
    const { settings } = this.session;
    const segments = own.map((s) => bitrate === settings.bitrate ? { ...s } : { ...s, hash: sha256(segmentKey(timeline, s.start, s.end, { ...settings, bitrate })) });
    const sources = /* @__PURE__ */ new Map();
    for (const id of Object.keys(timeline.sources)) {
      const file = this.session.sourceFile(id);
      if (file !== null)
        sources.set(id, file);
    }
    for (const clip of timeline.audio) {
      const file = sources.get(clip.source);
      if (file === void 0 || !isUnchanged(file, look(file.path)))
        throw this.musicChanged(timeline, clip.source);
    }
    const jobId = randomUUID();
    this.jobs.set(jobId, { timeline, segments, bitrate, sources });
    for (const oldest of this.jobs.keys()) {
      if (this.jobs.size <= MAX_JOBS)
        break;
      this.jobs.delete(oldest);
    }
    const isCached = (s) => look(segmentFile(this.session.cacheDir, s.hash))?.isFile() === true;
    return { jobId, all: segments.map((s) => ({ ...s })), missing: segments.filter((s) => !isCached(s)).map((s) => ({ ...s })) };
  }
  /**
   * Takes the encoded file of one segment: an MP4 with one H.264 stream of the
   * project's frame size and rate, 8-bit 4:2:0, and exactly the segment's
   * frames, the first of them a key frame. It is decoded in full to see that
   * it is. Only then does it get the name under which it is trusted; whatever
   * happens before that, nothing of it is left.
   *
   * @throws VsError `X102` when no open job has a segment of that hash, or the
   *   file is not that segment; `X003` when the cache cannot be written.
   */
  putSegment(hash, data) {
    return this.track(async (signal) => {
      const { segment, timeline } = this.awaited(hash);
      const invalid = (why) => new VsError("X102", `invalid segment (frames ${segment.start} to ${segment.end - 1}): ${why}`);
      const broken = incomplete(data);
      if (broken !== null)
        throw invalid(broken);
      const file = segmentFile(this.session.cacheDir, hash);
      const temporary = temporaryIn(this.segmentsDir);
      try {
        await this.writing(this.segmentsDir, async () => {
          await mkdir2(this.segmentsDir, { recursive: true });
          await this.clear(this.segmentsDir);
          await writeThrough(temporary, data);
        });
        const seen = await this.probe(temporary, "frames", signal);
        const why = unfit(seen, segment, timeline, true);
        if (why !== null)
          throw invalid(why);
        const { size: size2, mtimeMs } = await stat5(temporary);
        try {
          await rename2(temporary, file);
        } catch (error) {
          if (!inUse(error))
            throw error;
          if (unfit(await this.probe(file, "frames", signal), segment, timeline, true) === null)
            return;
          await this.writing(this.segmentsDir, () => patiently(() => rename2(temporary, file), signal));
        }
        this.known.set(hash, { size: size2, mtimeMs, stream: seen.streams[0] });
      } finally {
        await discard(temporary);
      }
    });
  }
  /**
   * The segment a hash stands for in the jobs that are open.
   *
   * @throws VsError `X102` when none of them has a segment of that hash.
   */
  awaited(hash) {
    if (HASH.test(hash)) {
      for (const { segments, timeline, bitrate } of this.jobs.values()) {
        const segment = segments.find((s) => s.hash === hash);
        if (segment !== void 0)
          return { segment, timeline, bitrate };
      }
    }
    throw new VsError("X102", "invalid segment: no export that is open here is waiting for a segment of this name");
  }
  /**
   * A path for a segment that is still being encoded: a temporary name in the
   * folder of segments, which is there when this resolves. Whoever asked for it
   * deletes it (`discard`); were the program to die first, a later one does.
   */
  async workFile() {
    await this.writing(this.segmentsDir, async () => {
      await mkdir2(this.segmentsDir, { recursive: true });
      await this.clear(this.segmentsDir);
    });
    return temporaryIn(this.segmentsDir);
  }
  /**
   * Makes sure, as far as that can be told before the work, that `finish` will
   * be able to write to `out`: said now, and not after minutes of drawing. The
   * folders it needs are made. A file that is open in a player is not looked
   * for, since it may be closed by the time the new one is there.
   *
   * @throws VsError `X003` when it cannot, `X103` for a job that is not open.
   */
  async checkOutput(jobId, out) {
    const job = this.jobs.get(jobId);
    if (job === void 0)
      throw new UnknownExport();
    await this.prepare(this.outputOf(job, out), job);
  }
  /**
   * Writes the video of a job: its segments joined in order, with the picture
   * copied as it was encoded and tagged BT.709, and the music of the timeline
   * encoded to AAC and made exactly as long as the picture. A timeline without
   * music gives a file without sound.
   *
   * `out` is where to, a path that ends in `.mp4`;
   * `.videoscript/out/<project name>.mp4` when left out. A file that is there
   * is replaced once the new one is complete and has been checked, and not
   * before. The job stays open: it can be finished again.
   *
   * Resolves with the absolute path of the file, and the frames and seconds
   * counted in it.
   *
   * @throws VsError `X101` while segments are missing; begin again to learn
   *   which. That includes files in the cache that turn out not to be usable,
   *   which are deleted: damaged ones, and those encoded another way than the
   *   newest, which cannot be joined to it.
   * @throws VsError `X103` for a job that is not open, `X002` when the music is
   *   no longer the file the job began with, `X003` when the output cannot be
   *   written.
   */
  finish(jobId, out) {
    return this.track(async (signal) => {
      const job = this.jobs.get(jobId);
      if (job === void 0)
        throw new UnknownExport();
      const { timeline } = job;
      const output = this.outputOf(job, out);
      const picture2 = await this.ready(job, signal);
      for (const clip of timeline.audio) {
        const file = job.sources.get(clip.source);
        if (!isUnchanged(file, look(file.path)))
          throw this.musicChanged(timeline, clip.source);
      }
      const temporary = temporaryIn(dirname5(output));
      try {
        await this.prepare(output, job);
        const problem = await this.join(job, picture2, temporary, signal);
        const seen = problem === null ? await this.probe(temporary, "packets", signal) : null;
        const made = { frames: Number(seen?.streams[0]?.nb_read_packets), seconds: Number(seen?.streams[0]?.duration) };
        if (problem !== null || !isWhole(seen, made, timeline)) {
          const damaged = await this.weed(job, signal);
          if (damaged > 0)
            throw this.missing(damaged, job, "damaged in the cache");
          throw new VsError("X003", `cannot write "${this.shown(output)}": ${problem ?? "the segments did not join into the whole piece"}`);
        }
        await this.writing(output, () => patiently(() => rename2(temporary, output), signal), "it is open in another program: close it there and export again");
        return { output, ...made };
      } finally {
        await discard(temporary);
      }
    });
  }
  /**
   * Where the file behind a source id of an open job is, as an absolute path;
   * null for any other id, and when the file no longer holds the bytes the id
   * stands for. The session answers for the project as it is now; a page that
   * is drawing an export needs the sources the export began with.
   */
  sourcePath(id) {
    for (const job of this.jobs.values()) {
      const file = job.sources.get(id);
      if (file !== void 0 && isUnchanged(file, look(file.path)))
        return file.path;
    }
    return null;
  }
  /**
   * Stops everything that is under way and resolves when it has stopped: no
   * process and no temporary file is left. The calls that were stopped reject.
   * After it nothing can be begun.
   */
  async close() {
    this.stopping.abort(new Error("the export was stopped: the project has been closed"));
    await Promise.allSettled([...this.running]);
  }
  // -------------------------------------------------------------------------
  track(work) {
    const { signal } = this.stopping;
    if (signal.aborted)
      return Promise.reject(signal.reason);
    const call = work(signal);
    this.running.add(call);
    const settled = () => void this.running.delete(call);
    call.then(settled, settled);
    return call;
  }
  /** Where the video of a job goes, in full. */
  outputOf({ timeline }, out) {
    return out === void 0 ? join8(this.outDir, exportFileName(timeline.name)) : resolve7(out);
  }
  /** Makes the folders of an output, and makes sure that a file can be written there under its name. */
  async prepare(output, job) {
    const refused2 = (why) => new VsError("X003", `cannot write "${this.shown(output)}": ${why}`);
    if (extname(output).toLowerCase() !== ".mp4")
      throw refused2("the video is an MP4 file, and its name has to end in .mp4");
    for (const { path } of job.sources.values())
      if (await sameFile(path, output))
        throw refused2("the piece uses this file");
    const folder = dirname5(output);
    const trial = temporaryIn(folder);
    try {
      await this.writing(output, async () => {
        await mkdir2(folder, { recursive: true });
        await this.clear(folder);
        const there = await stat5(output).catch(() => null);
        if (there?.isDirectory())
          throw Object.assign(new Error("a folder"), { code: "EISDIR" });
        if (there !== null && (there.mode & 128) === 0)
          throw refused2("the file that is there is read-only");
        await writeFile2(trial, "", { flag: "wx" });
      });
    } finally {
      await discard(trial);
    }
  }
  /** Clears a folder of what dead programs left in it, the first time this store writes there. */
  clear(folder) {
    let done = this.cleared.get(folder);
    if (done === void 0)
      this.cleared.set(folder, done = clearAway(folder));
    return done;
  }
  /** A path as a message may show it: from the project's folder when it is in it, else as it is, since then the caller gave it. */
  shown(path) {
    const inside = relative3(this.folder, path);
    return inside === "" || inside === ".." || inside.startsWith(`..${sep3}`) || isAbsolute4(inside) ? path : inside.split(sep3).join("/");
  }
  /** Runs what writes to `target`, and turns a refusal of the system into `X003`. */
  async writing(target, work, whenInUse) {
    try {
      return await work();
    } catch (error) {
      if (typeof error?.code !== "string" || error instanceof VsError)
        throw error;
      const why = whenInUse !== void 0 && inUse(error) ? whenInUse : fileProblem(error);
      throw new VsError("X003", `cannot write "${this.shown(target)}": ${why}`);
    }
  }
  musicChanged(timeline, id) {
    return new VsError("X002", `cannot read "${timeline.sources[id]?.path ?? "the music"}": the file is gone, or is not the one the project was read with: begin the export again`);
  }
  missing(count2, job, why) {
    return new VsError("X101", `${count2} of ${job.segments.length} segments ${count2 === 1 ? "is" : "are"} missing${why === void 0 ? "" : ` (${why})`}: begin the export again and draw what it lists`);
  }
  /**
   * Looks at a file with ffprobe; null when it cannot read it. With `count`
   * "packets" the frames are read through, with "frames" they are decoded too.
   */
  async probe(file, count2, signal) {
    const counting = count2 === "nothing" ? [] : count2 === "packets" ? ["-count_packets"] : ["-threads", String(DECODE_THREADS), "-count_packets", "-count_frames"];
    const args = ["-v", "error", ...counting, "-show_entries", `stream=${STREAM_FIELDS.join(",")}`, "-print_format", "json", ffFile(file)];
    const { code, stdout, stderr } = await run("ffprobe", this.tc.ffprobe, args, { signal, timeout: FFPROBE_TIMEOUT_MS });
    if (code !== 0)
      return null;
    try {
      const { streams } = JSON.parse(stdout);
      return Array.isArray(streams) ? { streams, clean: stderr.trim() === "" } : null;
    } catch {
      return null;
    }
  }
  /**
   * Makes sure that every segment of a job is in the cache and that they can
   * be joined, and returns what they have in common. Files that are not what
   * their name says are deleted.
   *
   * @throws VsError `X101` when any is missing after that.
   */
  async ready(job, signal) {
    const found = await each(job.segments, LOOKS_AT_ONCE, async (segment) => {
      const file = segmentFile(this.session.cacheDir, segment.hash);
      const info = look(file);
      if (info === null || !info.isFile())
        return null;
      const { size: size2, mtimeMs } = info;
      const known = this.known.get(segment.hash);
      if (known !== void 0 && known.size === size2 && known.mtimeMs === mtimeMs)
        return { file, mtimeMs, stream: known.stream };
      const seen = await this.probe(file, "nothing", signal);
      if (unfit(seen, segment, job.timeline, false) !== null) {
        await this.drop(file);
        return null;
      }
      const stream = seen.streams[0];
      this.known.set(segment.hash, { size: size2, mtimeMs, stream });
      return { file, mtimeMs, stream };
    });
    const there = found.filter((f) => f !== null);
    let count2 = found.length - there.length;
    const newest = there.reduce((a, b) => a === null || b.mtimeMs > a.mtimeMs ? b : a, null);
    const others = there.filter((f) => wayEncoded(f.stream) !== wayEncoded(newest.stream));
    for (const { file } of others)
      await this.drop(file);
    count2 += others.length;
    if (count2 > 0 || newest === null)
      throw this.missing(count2, job, others.length > 0 ? `${others.length} of them encoded another way than the newest, which cannot be joined` : void 0);
    return newest.stream;
  }
  /** Decodes every segment of a job again and deletes those that are damaged. Returns how many were. */
  async weed(job, signal) {
    const damaged = await each(job.segments, LOOKS_AT_ONCE, async (segment) => {
      const file = segmentFile(this.session.cacheDir, segment.hash);
      if (unfit(await this.probe(file, "frames", signal), segment, job.timeline, true) === null)
        return false;
      await this.drop(file);
      this.known.delete(segment.hash);
      return true;
    });
    return damaged.filter(Boolean).length;
  }
  /** Takes a file out of the cache. One that stays would be listed as cached and refused, over and over. */
  drop(file) {
    return this.writing(this.segmentsDir, () => remove(file));
  }
  /** Runs FFmpeg on the segments and the music of a job. Returns why it failed, or null. */
  async join(job, picture2, target, signal) {
    const { timeline, segments } = job;
    const files = segments.map((s) => segmentFile(this.session.cacheDir, s.hash));
    const music = timeline.audio.map((clip) => job.sources.get(clip.source).path);
    const colour = RELABELLED.includes(picture2.color_space) ? ["-bsf:v", "h264_metadata=colour_primaries=1:transfer_characteristics=1:matrix_coefficients=1", "-color_primaries", "bt709", "-color_trc", "bt709", "-colorspace", "bt709"] : [];
    const sound = music.length > 0 ? ["-filter_complex", musicGraph(timeline), "-map", "[music]", "-c:a", "aac", "-b:a", AUDIO_BITRATE] : [];
    const args = [
      "-hide_banner",
      "-nostdin",
      "-v",
      "error",
      "-y",
      // The list comes in on standard input: there is no file of it to write, to name or to leave behind.
      "-f",
      "concat",
      "-safe",
      "0",
      "-protocol_whitelist",
      "file,pipe",
      "-i",
      "pipe:0",
      ...music.flatMap((path) => ["-i", ffFile(path)]),
      "-map",
      "0:v:0",
      "-c:v",
      "copy",
      ...colour,
      ...sound,
      // Nothing of the song's own notes (its title, its chapters, its cover) goes into the video.
      "-map_metadata",
      "-1",
      "-map_chapters",
      "-1",
      "-movflags",
      "+faststart",
      "-f",
      "mp4",
      ffFile(target)
    ];
    const { code, stderr } = await run("ffmpeg", this.tc.ffmpeg, args, { signal, timeout: FFMPEG_TIMEOUT_MS, input: concatList(files, segments, timeline.fps) });
    if (code === 0)
      return null;
    return code === null ? "ffmpeg took too long and was stopped" : `ffmpeg failed${complaint(stderr, [target, ...files, ...music])}`;
  }
};
function isWhole(seen, made, timeline) {
  if (seen === null || seen.streams[0]?.codec_type !== "video")
    return false;
  const { fps, duration, audio } = timeline;
  if (made.frames !== duration || !(Math.abs(made.seconds - duration / fps) <= 0.5 / fps))
    return false;
  const sound = seen.streams.slice(1);
  if (sound.length !== (audio.length > 0 ? 1 : 0))
    return false;
  return sound.every((s) => s.codec_type === "audio" && Number(s.duration) <= made.seconds + 1e-3);
}

// packages/media/dist/rawpipe.js
import { spawn as spawn2 } from "node:child_process";
import { readFile as readFile3 } from "node:fs/promises";
var rawEngine = (encoder) => `${ENGINE_VERSION}+raw.${encoder}`;
var isRawEngine = (engine) => engine.includes("+raw.");
var TRIAL_MS = 2e4;
var GPU_PIXELS = 16e4;
var FINISHING_AT_ONCE = 2;
var HASH_BYTES = 32;
var HEADER_BYTES = HASH_BYTES + 4;
var BT709 = ["-color_range", "tv", "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709"];
function encoding(encoder, bitrate, frames2) {
  const own = encoder === "libx264" ? ["-preset", "veryfast", "-pix_fmt", "yuv420p"] : ["-preset", "medium"];
  const rate = (times) => String(Math.round(bitrate * times));
  return ["-c:v", encoder, ...own, "-profile:v", "high", "-b:v", rate(1), "-maxrate", rate(1.5), "-bufsize", rate(2), "-bf", "0", "-g", String(frames2), ...BT709];
}
async function chooseRawEncoder(tc, piece2, bitrate, signal = new AbortController().signal) {
  if (tc.encoders.h264_qsv === true && piece2.width * piece2.height >= GPU_PIXELS) {
    const black = `color=c=black:s=${piece2.width}x${piece2.height}:r=${piece2.fps},format=nv12`;
    const args = ["-hide_banner", "-nostdin", "-v", "error", "-f", "lavfi", "-i", black, "-frames:v", "5", ...encoding("h264_qsv", bitrate, 5), "-f", "null", "-"];
    if ((await run("ffmpeg", tc.ffmpeg, args, { signal, timeout: TRIAL_MS })).code === 0)
      return "h264_qsv";
  }
  if (tc.encoders.libx264 === false) {
    throw new VsError("X001", `toolchain missing: run setup again (${setupCommand(tc.dataDir)}): this ffmpeg has no libx264, which encodes the video when the browser does not`);
  }
  return "libx264";
}
var frameSize = ({ width, height }) => width * height * 1.5;
var refused = (why) => new VsError("X102", `invalid segment: ${why}`);
var unstarted = (code = "unknown error") => new VsError("X001", `toolchain missing: run setup again: ffmpeg cannot be started (${code})`);
var Encoding = class {
  place;
  file;
  /** The number of the frame that is due. */
  next;
  child;
  stderr = "";
  unstarted = null;
  /** Resolves when the process is gone, with its exit code; null when it was killed, or never was. */
  over;
  /**
   * `file` is where FFmpeg writes. It is this object's to delete.
   *
   * @throws VsError `X001` when FFmpeg is no program at all. One that cannot be
   *   started for another reason is noticed by the first frame.
   */
  constructor(tc, encoder, place, file) {
    this.place = place;
    this.file = file;
    const { segment, timeline, bitrate } = place;
    this.next = segment.start;
    const args = [
      "-hide_banner",
      "-nostdin",
      "-v",
      "error",
      "-y",
      "-f",
      "rawvideo",
      "-pix_fmt",
      "nv12",
      "-video_size",
      `${timeline.width}x${timeline.height}`,
      "-framerate",
      String(timeline.fps),
      ...BT709,
      "-i",
      "pipe:0",
      ...encoding(encoder, bitrate, segment.end - segment.start),
      "-f",
      "mp4",
      ffFile(file)
    ];
    try {
      this.child = spawn2(tc.ffmpeg, args, { shell: false, windowsHide: true, stdio: ["pipe", "pipe", "pipe"] });
    } catch (error) {
      throw unstarted(error.code);
    }
    const { child } = this;
    child.stdout.resume();
    child.stderr.setEncoding("utf8").on("data", (text2) => this.stderr = (this.stderr + text2).slice(-STDERR_KEPT));
    child.stdin.on("error", () => void 0);
    this.over = new Promise((resolve10) => {
      child.on("error", (error) => {
        if (child.pid !== void 0)
          return;
        this.unstarted = error.code ?? "unknown error";
        resolve10(null);
      });
      child.once("close", (code) => resolve10(code));
    });
  }
  /** Hands FFmpeg the frame that is due, and resolves when it has gone into the pipe: the bytes are not needed after. */
  async write(bytes) {
    try {
      await new Promise((resolve10, reject) => this.child.stdin.write(bytes, (error) => error ? reject(error) : resolve10()));
    } catch {
      this.child.kill("SIGKILL");
      await this.over;
      throw this.failure();
    }
    this.next++;
  }
  /** Has FFmpeg finish, and returns the file it has made. */
  async finish() {
    this.child.stdin.end();
    if (await this.over !== 0)
      throw this.failure();
    return readFile3(this.file).catch(() => {
      throw this.failure();
    });
  }
  /** Ends the process if it is still there, waits until it is gone, and deletes what it wrote. */
  async discard() {
    this.child.kill("SIGKILL");
    await this.over;
    await discard(this.file);
  }
  failure() {
    if (this.unstarted !== null)
      return unstarted(this.unstarted);
    const { start, end } = this.place.segment;
    return new VsError("X205", `ffmpeg could not encode frames ${start} to ${end - 1}${complaint(this.stderr, [this.file])}`);
  }
};
var Conversation = class {
  around;
  socket;
  /** The segment whose frames are coming in. */
  current = null;
  /** Every segment whose FFmpeg or file is still there. */
  encodings = /* @__PURE__ */ new Set();
  /** The segments that have all their frames and are not in the cache yet. */
  finishing = /* @__PURE__ */ new Set();
  /** The messages, one after another. */
  tail = Promise.resolve();
  waiting = 0;
  /** Set when nothing more is to be done for the client. */
  over = false;
  constructor(around2, socket) {
    this.around = around2;
    this.socket = socket;
    socket.on("message", (data, binary) => this.next(() => this.take(data, binary)));
    socket.once("close", () => {
      this.over = true;
      if (this.current !== null)
        void this.drop(this.current);
      this.current = null;
    });
  }
  /** Ends everything that is under way, and resolves when no process and no file of it is left. */
  async stop() {
    this.over = true;
    await Promise.all([...this.encodings].map((each2) => this.drop(each2)));
    await this.ended();
  }
  /** Resolves when what was under way at the client's last word is over. */
  async ended() {
    await this.tail;
    await Promise.all([...this.finishing]);
    await Promise.all([...this.encodings].map((each2) => this.drop(each2)));
  }
  /** Sees to a message after those before it. Until it has, nothing more is read from the socket: this is what holds a client back. */
  next(work) {
    this.waiting++;
    this.socket.pause();
    this.tail = this.tail.then(async () => {
      try {
        if (!this.over)
          await work();
      } catch (error) {
        this.fail(error);
      }
      if (--this.waiting === 0)
        this.socket.resume();
    });
  }
  /** Takes a frame: starts an FFmpeg for the first of a segment, and has it finish after the last. */
  async take(message, binary) {
    if (!binary || message.length < HEADER_BYTES)
      throw refused("what came is not a frame");
    const hash = message.toString("hex", 0, HASH_BYTES);
    const frame = message.readUInt32LE(HASH_BYTES);
    const pixels = message.subarray(HEADER_BYTES);
    if (pixels.length !== this.around.frameBytes)
      throw refused(`frame ${frame} is ${pixels.length} bytes, not ${this.around.frameBytes}`);
    const place = this.current?.place ?? this.around.store.awaited(hash);
    const due = this.current?.next ?? place.segment.start;
    if (frame !== due || hash !== place.segment.hash)
      throw refused(`frame ${frame} came where frame ${due} was due`);
    const current = this.current ??= await this.start(place);
    if (current === null)
      return;
    await current.write(pixels);
    this.say({ type: "taken", frame });
    if (current.next < place.segment.end || this.over)
      return;
    this.current = null;
    const work = this.keep(current).catch((error) => this.fail(error)).then(() => this.drop(current));
    this.finishing.add(work);
    void work.then(() => this.finishing.delete(work));
  }
  /** An FFmpeg for a segment; null when the client has gone by the time there would be one. */
  async start(place) {
    const { store, tc, encoder } = this.around;
    while (this.finishing.size >= FINISHING_AT_ONCE)
      await Promise.race(this.finishing);
    const file = await store.workFile();
    if (this.over)
      return null;
    const begun = new Encoding(tc, encoder, place, file);
    this.encodings.add(begun);
    return begun;
  }
  /** Puts a segment that has all its frames into the cache. */
  async keep(encoded) {
    const { store, stored } = this.around;
    const { hash } = encoded.place.segment;
    await store.putSegment(hash, await encoded.finish());
    this.say({ type: "stored", hash });
    stored(hash);
  }
  async drop(encoded) {
    await encoded.discard();
    this.encodings.delete(encoded);
  }
  say(message) {
    if (this.socket.readyState === import_websocket.default.OPEN)
      this.socket.send(JSON.stringify(message));
  }
  /** Tells the client what went wrong and ends the conversation. What comes of ending it is not told as well. */
  fail(error) {
    if (this.over)
      return;
    this.say({ type: "failed", ...error instanceof VsError ? { code: error.code, message: error.message } : { code: "internal", message: "internal error" } });
    this.over = true;
    this.socket.close(1011, "failed");
    this.socket.resume();
    for (const each2 of this.encodings)
      void this.drop(each2);
    this.current = null;
  }
};
var RawPipe = class {
  /** The length of a message, in bytes: there are no others than frames, and all are of one size. */
  longest;
  around;
  conversations = /* @__PURE__ */ new Set();
  /** The client whose turn it is. */
  talking = null;
  closed = false;
  constructor(store, tc, encoder, timeline, stored) {
    const frameBytes = frameSize(timeline);
    this.longest = HEADER_BYTES + frameBytes;
    this.around = { store, tc, encoder, frameBytes, stored };
  }
  connect(socket) {
    socket.on("error", () => void 0);
    if (this.closed)
      return socket.close(1001, "the server is closing");
    if (this.talking !== null)
      return socket.close(1013, "another page is sending frames");
    this.talking = socket;
    const conversation = new Conversation(this.around, socket);
    this.conversations.add(conversation);
    socket.once("close", () => {
      this.talking = null;
      void conversation.ended().then(() => this.conversations.delete(conversation));
    });
  }
  /** Kills every FFmpeg and resolves when nothing of theirs is left. What is already in the cache stays. */
  async close() {
    this.closed = true;
    await Promise.all([...this.conversations].map((each2) => each2.stop()));
  }
};

// packages/media/dist/server.js
var DEFAULT_PORT = 4717;
var HOST = "127.0.0.1";
var PORT_TRIES = 20;
var DEBOUNCE_MS = 80;
var MAX_WAIT_MS = 500;
var RETRY_MS = [100, 200, 400, 800, 1600];
var REWATCH_MS = 500;
var CLOSE_GRACE_MS = 500;
var MAX_INCOMING_BYTES = 64 * 1024;
var MAX_JSON_BYTES = 16 * 1024;
var MAX_SEGMENT_BYTES = 128 * 1024 * 1024;
var MAX_SHEET_BYTES = 32 * 1024 * 1024;
var MAX_SHEETS = 99;
var DRAIN_MS = 1e4;
var SOURCE_ID = /^[0-9a-f]{16}$/;
var OWN_FOLDER = /^\.videoscript(?:[\\/]|$)/i;
var SOURCE_TYPES = {
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".avif": "image/avif",
  ".gif": "image/gif",
  ".bmp": "image/bmp",
  ".ico": "image/x-icon",
  ".wav": "audio/wav",
  ".mp3": "audio/mpeg",
  ".m4a": "audio/mp4",
  ".aac": "audio/aac",
  ".flac": "audio/flac",
  ".ogg": "audio/ogg",
  ".opus": "audio/ogg"
};
var PAGE_TYPES = {
  ...SOURCE_TYPES,
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".map": "application/json; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
  ".wasm": "application/wasm",
  ".ttf": "font/ttf",
  ".otf": "font/otf",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".mp4": "video/mp4",
  ".webm": "video/webm"
};
var typeOf = (path, types) => types[extname2(path).toLowerCase()] ?? "application/octet-stream";
var SOURCE_POLICY = "default-src 'none'; sandbox";
var REASONS = {
  400: "bad request",
  403: "forbidden",
  404: "not found",
  405: "method not allowed",
  416: "range not satisfiable",
  426: "upgrade required",
  500: "internal error"
};
var STATUS = { X002: 409, X101: 409, X102: 422, X103: 409 };
var Refusal = class extends Error {
  status;
  code;
  constructor(status, code, message) {
    super(message);
    this.status = status;
    this.code = code;
  }
};
var ClientGone = class extends Error {
};
function failure(error) {
  if (error instanceof Refusal)
    return { status: error.status, code: error.code, message: error.message };
  if (error instanceof UnknownExport)
    return { status: 404, code: error.code, message: error.message };
  if (error instanceof VsError)
    return { status: STATUS[error.code] ?? 500, code: error.code, message: error.message };
  return { status: 500, code: "internal", message: "internal error" };
}
function readBody(req, limit) {
  return new Promise((resolve10, reject) => {
    let chunks = [];
    let size2 = 0;
    const take2 = (chunk) => {
      size2 += chunk.length;
      if (size2 > limit)
        refuse();
      else
        chunks.push(chunk);
    };
    const refuse = () => {
      chunks = [];
      req.off("data", take2);
      req.resume();
      const cut = setTimeout(() => req.destroy(), DRAIN_MS);
      req.once("close", () => clearTimeout(cut));
      reject(new Refusal(413, "too-large", `the body is larger than ${limit} bytes`));
    };
    req.on("error", () => reject(new ClientGone()));
    req.once("close", () => reject(new ClientGone()));
    req.once("end", () => req.complete ? resolve10(Buffer.concat(chunks, size2)) : reject(new ClientGone()));
    if (req.destroyed)
      return reject(new ClientGone());
    if (Number(req.headers["content-length"]) > limit)
      return refuse();
    req.on("data", take2);
  });
}
var PNG_START = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
var PNG_END = Buffer.from([0, 0, 0, 0, 73, 69, 78, 68, 174, 66, 96, 130]);
var isPng = (bytes) => bytes.subarray(0, PNG_START.length).equals(PNG_START) && bytes.subarray(-PNG_END.length).equals(PNG_END);
async function readJson(req) {
  const text2 = (await readBody(req, MAX_JSON_BYTES)).toString("utf8");
  if (text2.trim() === "")
    return {};
  let value2;
  try {
    value2 = JSON.parse(text2);
  } catch {
    value2 = null;
  }
  if (typeof value2 !== "object" || value2 === null || Array.isArray(value2))
    throw new Refusal(400, "bad-request", "the body is not a JSON object");
  return value2;
}
function pathParts(target) {
  if (target === void 0 || !target.startsWith("/"))
    return null;
  const query = target.indexOf("?");
  const parts = [];
  for (const raw of (query < 0 ? target : target.slice(0, query)).slice(1).split("/")) {
    try {
      parts.push(decodeURIComponent(raw));
    } catch {
      return null;
    }
  }
  return parts;
}
function match(pattern, parts) {
  const wanted = pattern.slice(1).split("/");
  if (wanted.length !== parts.length)
    return null;
  const params = [];
  for (const [i, want] of wanted.entries()) {
    if (want.startsWith(":"))
      params.push(parts[i]);
    else if (want !== parts[i])
      return null;
  }
  return params;
}
function plainName(name2) {
  return name2 !== "" && !name2.startsWith(".") && !/[\\/:\0]/.test(name2);
}
async function fileWithin(root, names) {
  if (names.length === 0)
    return null;
  let path = root;
  for (const [i, name2] of names.entries()) {
    if (!plainName(name2))
      return null;
    let entries;
    try {
      entries = await readdir2(path, { withFileTypes: true });
    } catch {
      return null;
    }
    const entry2 = entries.find((e) => e.name === name2);
    if (entry2 === void 0 || !(i === names.length - 1 ? entry2.isFile() : entry2.isDirectory()))
      return null;
    path = join9(path, entry2.name);
  }
  return path;
}
function byteRange(header, size2) {
  if (header === void 0)
    return null;
  const m = /^bytes=(\d*)-(\d*)$/i.exec(header.trim());
  if (m === null || m[1] === "" && m[2] === "")
    return null;
  if (m[1] === "") {
    const last = Number(m[2]);
    return last === 0 || size2 === 0 ? "none" : { start: Math.max(0, size2 - last), end: size2 - 1 };
  }
  const start = Number(m[1]);
  const end = m[2] === "" ? size2 - 1 : Number(m[2]);
  if (m[2] !== "" && end < start)
    return null;
  return start >= size2 ? "none" : { start, end: Math.min(end, size2 - 1) };
}
async function isFile(path) {
  try {
    return (await stat6(path)).isFile();
  } catch {
    return false;
  }
}
async function isFolder(path) {
  try {
    return (await stat6(path)).isDirectory();
  } catch {
    return false;
  }
}
function standing(file, code, message) {
  return { code, severity: "error", file, line: 1, col: 1, endLine: 1, endCol: 1, message };
}
var fingerprint = (payload) => JSON.stringify([payload.revision, payload.diagnostics, payload.segments]);
function farewell(client) {
  return new Promise((resolve10) => {
    if (client.readyState === import_websocket.default.CLOSED)
      return resolve10();
    const cut = setTimeout(() => client.terminate(), CLOSE_GRACE_MS);
    client.once("close", () => {
      clearTimeout(cut);
      resolve10();
    });
    client.close(1001, "the server is closing");
  });
}
var LocalServer = class {
  session;
  /** The entry's own name: all a client is told of where the project is. */
  file;
  /** The project's folder: what is watched. */
  folder;
  editorDir;
  fontsDir;
  watching;
  firstPort;
  exports;
  board;
  /** The end of the raw frames; null when the browser encodes. */
  raw;
  http;
  live;
  /** The sockets, by path. */
  sockets;
  routes;
  /** The route of everything that no other route's first part claims. */
  pages;
  /** First parts of paths that belong to the routes, whatever the editor's folder holds. */
  reserved;
  port = 0;
  /** The Host values answered to. Anything else is a name some other site pointed at this machine. */
  hosts = /* @__PURE__ */ new Set();
  watcher = null;
  /** The pending look for a folder to watch, while there is none. */
  rewatch = null;
  /** The pending look at the project, set by a change or by a retry. */
  timer = null;
  /** When the first change not yet looked at came in. */
  waitingSince = null;
  /** How many retries the entry has had since it last could not be read. */
  retries = 0;
  /** Why the last refresh failed outright; null when it did not. */
  fault = null;
  /** The refreshes, one after another. */
  refreshing = Promise.resolve();
  /** Everything sent to the sockets, one after another, so that states arrive in the order they came to be. */
  sending = Promise.resolve();
  /** The fingerprint of the state the sockets have. */
  pushed = "";
  /** The session's state that push was made from: a refresh since then gives another object. */
  pushedFrom = null;
  /** Set the moment `close` is called: from then on nothing new is started. */
  closed = false;
  closing = null;
  constructor(opts) {
    this.session = opts.session;
    this.file = basename4(opts.session.entry);
    this.folder = dirname6(opts.session.entry);
    this.editorDir = opts.editorDir;
    this.fontsDir = opts.fontsDir;
    this.watching = opts.watch !== false;
    this.firstPort = opts.port ?? DEFAULT_PORT;
    this.exports = new ExportStore(opts.session, opts.session.toolchain);
    this.board = opts.board ?? null;
    this.raw = this.pipeFor(opts.render?.raw);
    this.routes = [
      { methods: ["GET"], path: "/api/state", handle: (call) => this.sendState(call) },
      { methods: ["GET"], path: "/api/live", handle: (call) => this.sendUpgradeRequired(call) },
      { methods: ["GET"], path: "/media/source/:id", handle: (call) => this.sendSource(call) },
      { methods: ["GET"], path: "/fonts/:file", handle: (call) => this.sendFont(call) },
      { methods: ["POST"], path: "/api/export/begin", handle: (call) => this.replyJson(call, () => this.beginExport(call)) },
      ...this.raw === null ? [{ methods: ["PUT"], path: "/api/export/segment/:hash", handle: (call) => this.replyJson(call, () => this.storeSegment(call)) }] : [{ methods: ["GET"], path: "/api/export/raw", handle: (call) => this.sendUpgradeRequired(call) }],
      { methods: ["POST"], path: "/api/export/finish", handle: (call) => this.replyJson(call, () => this.finishExport(call)) },
      { methods: ["PUT"], path: "/api/board/sheet/:n", handle: (call) => this.replyJson(call, () => this.storeSheet(call)) },
      ...opts.render === void 0 ? [] : [{ methods: ["GET"], path: "/api/render", handle: (call) => this.replyJson(call, async () => ({ mode: this.raw === null ? "encode" : "raw" })) }]
    ];
    this.pages = { methods: ["GET"], path: "/*", handle: (call) => this.sendPage(call) };
    this.reserved = new Set(this.routes.map((route) => route.path.split("/")[1]));
    this.live = new import_websocket_server.default({ noServer: true, maxPayload: MAX_INCOMING_BYTES });
    this.live.on("connection", (client) => this.greet(client));
    this.sockets = /* @__PURE__ */ new Map([["/api/live", this.live]]);
    if (this.raw !== null) {
      const { raw } = this;
      const frames2 = new import_websocket_server.default({ noServer: true, maxPayload: raw.longest });
      frames2.on("connection", (client) => raw.connect(client));
      this.sockets.set("/api/export/raw", frames2);
    }
    const wantsSocket = (req) => req.headers.upgrade?.toLowerCase() === "websocket";
    this.http = createServer({ shouldUpgradeCallback: wantsSocket }, (req, res) => {
      void this.answer(req, res).catch(() => {
        if (res.headersSent)
          res.destroy();
        else
          this.sendReason({ req, res, head: req.method === "HEAD", params: [] }, 500);
      });
    });
    this.http.on("upgrade", (req, socket, head2) => this.upgrade(req, socket, head2));
  }
  /**
   * What takes the raw frames of the project as it is now; null when the
   * browser encodes. A session that is opened for the other kind of segment is
   * a fault in the program, and is not worked with: what is stored under its
   * names would be taken for what it is not.
   */
  pipeFor(encoder) {
    const { session } = this;
    const { engine } = session.settings;
    if (encoder === void 0 ? isRawEngine(engine) : engine !== rawEngine(encoder)) {
      throw new Error(`the session was opened with the engine "${engine}", which is not for segments ${encoder === void 0 ? "a browser has encoded" : `made from raw frames by ${encoder}`}`);
    }
    if (encoder === void 0)
      return null;
    const { timeline } = session.state();
    if (timeline === null)
      throw new Error("raw frames need a project that compiles");
    return new RawPipe(this.exports, session.toolchain, encoder, timeline, (hash) => this.segmentStored(hash));
  }
  // -------------------------------------------------------------------------
  // Starting and stopping
  // -------------------------------------------------------------------------
  async start() {
    const first2 = this.firstPort;
    if (!Number.isInteger(first2) || first2 < 0 || first2 > 65535)
      throw new VsError("X004", `cannot listen on ${HOST}: ${String(first2)} is not a port`);
    for (let port = first2; ; port++) {
      try {
        this.port = await this.listen(port);
        break;
      } catch (error) {
        const code = error.code;
        if (code !== "EADDRINUSE" && code !== "EACCES") {
          throw new VsError("X004", `cannot listen on ${HOST}:${port}: ${error instanceof Error ? error.message : String(error)}`);
        }
        if (first2 === 0 || port >= 65535 || port - first2 + 1 >= PORT_TRIES) {
          throw new VsError("X004", `cannot listen on ${HOST}: ${port === first2 ? `port ${first2} is` : `ports ${first2} to ${port} are`} taken`);
        }
      }
    }
    this.hosts = /* @__PURE__ */ new Set([`${HOST}:${this.port}`, `localhost:${this.port}`, ...this.port === 80 ? [HOST, "localhost"] : []]);
    const { state, payload } = await this.snapshot();
    this.pushed = fingerprint(payload);
    this.pushedFrom = state;
    if (this.watching)
      this.watchFolder();
    return { url: `http://${HOST}:${this.port}`, port: this.port, exports: this.exports, close: () => this.close() };
  }
  /** Listens on one port of the loopback address. Rejects with the system's error when it cannot. */
  listen(port) {
    return new Promise((resolve10, reject) => {
      const failed = (error) => {
        this.http.off("listening", listening);
        reject(error);
      };
      const listening = () => {
        this.http.off("error", failed);
        resolve10(this.http.address().port);
      };
      this.http.once("error", failed);
      this.http.once("listening", listening);
      this.http.listen(port, HOST);
    });
  }
  close() {
    this.closed = true;
    this.closing ??= this.shutDown();
    return this.closing;
  }
  async shutDown() {
    if (this.timer !== null)
      clearTimeout(this.timer);
    if (this.rewatch !== null)
      clearTimeout(this.rewatch);
    this.timer = this.rewatch = null;
    this.watcher?.close();
    this.watcher = null;
    const stopped = new Promise((resolve10) => this.http.close(() => resolve10()));
    const gone = [...this.sockets.values()].flatMap((hub) => [...hub.clients].map(farewell));
    for (const hub of this.sockets.values())
      hub.close();
    this.http.closeAllConnections();
    await Promise.all([this.exports.close(), this.raw?.close(), ...gone]);
    await stopped;
    await this.refreshing;
    await this.sending;
  }
  // -------------------------------------------------------------------------
  // Who is answered
  // -------------------------------------------------------------------------
  /**
   * True when a request comes from this server's own page, or from no page at
   * all (a program, an address typed into the browser).
   *
   *   - `Host` has to be one of the two names of this address with this port.
   *     A site that points its own name at 127.0.0.1 (DNS rebinding) still
   *     sends its own name here.
   *   - `Origin`, when a browser sends it, has to be this server under the
   *     same name. Browsers send it with every request another site can make
   *     that could change something, and with every socket.
   *   - `Sec-Fetch-Site`, when a browser sends it, has to say the request is
   *     the page's own or the user's. That closes what `Origin` leaves open:
   *     another site's `<img>`, `<script>` or `<audio>` aimed here carries no
   *     `Origin`. A link followed from another site to a page here is the
   *     user opening the editor, and is let through as the plain GET it is. A
   *     link to anything else here, the project's state or one of its files,
   *     is nobody opening the editor, and is not.
   */
  trusts(req) {
    const host = req.headers.host;
    if (host === void 0 || !this.hosts.has(host))
      return false;
    const origin = req.headers.origin;
    if (origin !== void 0 && origin !== `http://${host}`)
      return false;
    const site = req.headers["sec-fetch-site"];
    if (site === void 0 || site === "same-origin" || site === "none")
      return true;
    const reading = req.method === "GET" || req.method === "HEAD";
    if (!reading || req.headers.upgrade !== void 0 || req.headers["sec-fetch-mode"] !== "navigate" || req.headers["sec-fetch-dest"] !== "document")
      return false;
    const parts = pathParts(req.url);
    return parts === null || !this.reserved.has(parts[0]);
  }
  // -------------------------------------------------------------------------
  // Requests
  // -------------------------------------------------------------------------
  async answer(req, res) {
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("Cross-Origin-Resource-Policy", "same-origin");
    const call = { req, res, head: req.method === "HEAD", params: [] };
    if (!this.trusts(req))
      return this.sendReason(call, 403);
    const parts = pathParts(req.url);
    if (parts === null)
      return this.sendReason(call, 400);
    let route;
    for (const candidate of this.routes) {
      const params = match(candidate.path, parts);
      if (params === null)
        continue;
      route = candidate;
      call.params = params;
      break;
    }
    if (route === void 0) {
      if (this.reserved.has(parts[0]))
        return this.sendReason(call, 404);
      route = this.pages;
      call.params = parts;
    }
    const method = req.method === "HEAD" ? "GET" : req.method ?? "";
    if (!route.methods.includes(method)) {
      res.setHeader("Allow", route.methods.flatMap((m) => m === "GET" ? ["GET", "HEAD"] : [m]).join(", "));
      return this.sendReason(call, 405);
    }
    await route.handle(call);
  }
  send(call, status, type, body) {
    const bytes = typeof body === "string" ? Buffer.from(body, "utf8") : body;
    call.res.writeHead(status, { "Content-Type": type, "Content-Length": bytes.length });
    call.res.end(call.head ? void 0 : bytes);
  }
  /** An answer that is only its status, in a few words. It never says what was looked for or why it was refused. */
  sendReason(call, status) {
    this.send(call, status, "text/plain; charset=utf-8", `${REASONS[status] ?? "error"}
`);
  }
  async sendState(call) {
    const { payload } = await this.snapshot();
    this.send(call, 200, "application/json; charset=utf-8", JSON.stringify(payload));
  }
  /** A socket asked for as a page. */
  sendUpgradeRequired(call) {
    call.res.setHeader("Upgrade", "websocket");
    this.sendReason(call, 426);
  }
  async sendSource(call) {
    call.res.setHeader("Content-Security-Policy", SOURCE_POLICY);
    const id = call.params[0];
    const path = SOURCE_ID.test(id) ? this.session.sourcePath(id) ?? this.exports.sourcePath(id) : null;
    if (path === null)
      return this.sendReason(call, 404);
    await this.sendFile(call, path, typeOf(path, SOURCE_TYPES), true);
  }
  async sendFont(call) {
    const path = await fileWithin(this.fontsDir, call.params);
    if (path === null)
      return this.sendReason(call, 404);
    await this.sendFile(call, path, typeOf(path, PAGE_TYPES), false);
  }
  async sendPage(call) {
    const names = call.params.length === 1 && call.params[0] === "" ? ["index.html"] : call.params;
    const path = await fileWithin(this.editorDir, names);
    if (path === null)
      return this.sendReason(call, 404);
    await this.sendFile(call, path, typeOf(path, PAGE_TYPES), false);
  }
  /**
   * Sends a file this server chose, as the content type the caller says. With
   * `ranges` it answers a `Range` header with that part (206), or with 416 when
   * the file has no such part.
   *
   * The file is opened once and both sized and read through that one handle,
   * so the length sent is the length of what is sent even if the file is
   * replaced meanwhile.
   */
  async sendFile(call, path, type, ranges) {
    const { req, res } = call;
    let file;
    try {
      file = await open3(path, "r");
    } catch {
      return this.sendReason(call, 404);
    }
    try {
      const info = await file.stat();
      if (!info.isFile())
        return this.sendReason(call, 404);
      const size2 = info.size;
      if (ranges)
        res.setHeader("Accept-Ranges", "bytes");
      const range = ranges && req.headers["if-range"] === void 0 ? byteRange(req.headers.range, size2) : null;
      if (range === "none") {
        res.setHeader("Content-Range", `bytes */${size2}`);
        return this.sendReason(call, 416);
      }
      const start = range?.start ?? 0;
      const end = range?.end ?? size2 - 1;
      if (range !== null)
        res.setHeader("Content-Range", `bytes ${start}-${end}/${size2}`);
      res.writeHead(range === null ? 200 : 206, { "Content-Type": type, "Content-Length": end - start + 1 });
      if (call.head || end < start) {
        res.end();
        return;
      }
      await pipeline(file.createReadStream({ start, end, autoClose: false }), res).catch(() => res.destroy());
    } finally {
      await file.close().catch(() => void 0);
    }
  }
  // -------------------------------------------------------------------------
  // Exports
  // -------------------------------------------------------------------------
  /** Answers a request with what `work` gives, as JSON; when it fails, with `{ code, message }` and a status that goes with it. */
  async replyJson(call, work) {
    let status = 200;
    let body;
    try {
      body = await work();
    } catch (error) {
      if (error instanceof ClientGone || this.closed) {
        call.res.destroy();
        return;
      }
      const { status: refused2, code, message } = failure(error);
      status = refused2;
      body = { code, message };
    }
    this.send(call, status, "application/json; charset=utf-8", JSON.stringify(body));
  }
  /**
   * `{ bitrate? }` → the job, with the timeline its segments are cut from. The
   * page has to draw that one: its own copy may be of an earlier save, and a
   * picture drawn from it would be kept under the name of another.
   */
  async beginExport(call) {
    const { bitrate = this.session.settings.bitrate } = await readJson(call.req);
    if (typeof bitrate !== "number" || !Number.isInteger(bitrate) || bitrate < MIN_BITRATE || bitrate > MAX_BITRATE) {
      throw new Refusal(400, "bad-request", `"bitrate" is a whole number of bits per second from ${MIN_BITRATE} to ${MAX_BITRATE}`);
    }
    const { jobId, all, missing } = this.exports.begin(bitrate);
    const { revision, timeline } = this.session.state();
    this.announce({ type: "export", phase: "begun", jobId, total: all.length, missing: missing.length });
    return { jobId, bitrate, revision, timeline, all, missing };
  }
  /** The bytes of one encoded segment → `{ hash }`, once they have been checked and stored. */
  async storeSegment(call) {
    const hash = call.params[0];
    await this.exports.putSegment(hash, await readBody(call.req, MAX_SEGMENT_BYTES));
    await this.segmentStored(hash);
    return { hash };
  }
  /** Tells the clients of the live socket of a segment that is new in the cache. */
  async segmentStored(hash) {
    this.announce({ type: "export", phase: "segment", hash });
    if (!this.closed)
      await this.publish();
  }
  /**
   * `{ jobId, out? }` → `{ output, frames, seconds }`. `out` is a file name and
   * never a path, and the file goes to the folder of outputs: a page has no
   * say in where on the disk anything is written.
   */
  async finishExport(call) {
    const { jobId, out } = await readJson(call.req);
    if (typeof jobId !== "string")
      throw new Refusal(400, "bad-request", '"jobId" is the id that begin answered with');
    if (out !== void 0 && (typeof out !== "string" || !out.endsWith(".mp4") || exportFileName(out.slice(0, -".mp4".length)) !== out)) {
      throw new Refusal(400, "bad-request", '"out" is a plain file name that ends in .mp4, with no folder: the file goes to .videoscript/out');
    }
    this.announce({ type: "export", phase: "finishing", jobId });
    try {
      const { output, frames: frames2, seconds: seconds2 } = await this.exports.finish(jobId, out === void 0 ? void 0 : join9(this.exports.outDir, out));
      const made = { output: `.videoscript/out/${basename4(output)}`, frames: frames2, seconds: seconds2 };
      this.announce({ type: "export", phase: "done", jobId, ...made });
      return made;
    } catch (error) {
      const { code, message } = failure(error);
      this.announce({ type: "export", phase: "failed", jobId, code, message });
      if (!this.closed)
        await this.publish();
      throw error;
    }
  }
  /** Tells the clients of the live socket how an export is going, in its turn among the states. */
  announce(message) {
    if (!this.closed)
      void this.queue(async () => this.broadcast(message));
  }
  // -------------------------------------------------------------------------
  // The storyboard
  // -------------------------------------------------------------------------
  /**
   * A PNG → `{ sheet }`, once it is kept. The page has no say in where: the run
   * that started this server chose the folder, and names the file by the number.
   */
  async storeSheet(call) {
    const expected = () => {
      if (this.board === null || !this.board.open)
        throw new Refusal(409, "no-board", "no storyboard is being drawn on this server");
      return this.board;
    };
    expected();
    const n = call.params[0];
    const sheet2 = /^[1-9]\d?$/.test(n) ? Number(n) : Number.NaN;
    if (!(sheet2 <= MAX_SHEETS))
      throw new Refusal(400, "bad-request", `the sheets of a storyboard are numbered from 1 to ${MAX_SHEETS}`);
    const bytes = await readBody(call.req, MAX_SHEET_BYTES);
    if (!isPng(bytes))
      throw new Refusal(422, "not-png", "the sheet is not a whole PNG");
    await expected().put(sheet2, bytes);
    return { sheet: sheet2 };
  }
  // -------------------------------------------------------------------------
  // Sockets
  // -------------------------------------------------------------------------
  /** A request to open a socket. It is refused in plain HTTP, before any upgrade, unless it is trusted and names a socket. */
  upgrade(req, socket, head2) {
    socket.on("error", () => void 0);
    const refuse = (status, text2) => {
      socket.once("finish", () => socket.destroy());
      socket.end(`HTTP/1.1 ${status} ${text2}\r
Connection: close\r
Content-Length: 0\r
X-Content-Type-Options: nosniff\r
\r
`);
    };
    if (this.closed)
      return refuse(503, "Service Unavailable");
    if (!this.trusts(req))
      return refuse(403, "Forbidden");
    const parts = pathParts(req.url);
    const hub = parts === null ? void 0 : this.sockets.get(`/${parts.join("/")}`);
    if (hub === void 0)
      return refuse(parts === null ? 400 : 404, parts === null ? "Bad Request" : "Not Found");
    hub.handleUpgrade(req, socket, head2, (client) => hub.emit("connection", client, req));
  }
  /** A new client of the live socket is sent the state as it is now, in its turn among the pushes. */
  greet(client) {
    client.on("error", () => void 0);
    void this.queue(async () => {
      const { payload } = await this.snapshot();
      if (client.readyState === import_websocket.default.OPEN)
        client.send(JSON.stringify({ type: "state", ...payload }));
    });
  }
  /** Sends one message to every client of the live socket. */
  broadcast(message) {
    const text2 = JSON.stringify(message);
    for (const client of this.live.clients) {
      if (client.readyState === import_websocket.default.OPEN)
        client.send(text2);
    }
  }
  /** Runs `job` after everything queued before it, whether or not that failed. */
  queue(job) {
    const run2 = this.sending.then(job);
    this.sending = run2.catch(() => void 0);
    return this.sending;
  }
  // -------------------------------------------------------------------------
  // The state
  // -------------------------------------------------------------------------
  /** The session's state now, and what a client is told of it. */
  async snapshot() {
    const state = this.session.state();
    const unread2 = this.session.problem();
    const fault = this.fault;
    const cached = await Promise.all(state.segments.map((segment) => isFile(segmentFile(this.session.cacheDir, segment.hash))));
    const diagnostics = [...state.diagnostics];
    if (fault !== null)
      diagnostics.unshift(fault);
    if (unread2 !== null)
      diagnostics.unshift(standing(this.file, "X002", `cannot read "${this.file}": ${unread2}`));
    const payload = {
      revision: state.revision,
      file: this.file,
      timeline: state.timeline,
      diagnostics,
      segments: state.segments.map((segment, i) => ({ ...segment, cached: cached[i] })),
      dirtyRanges: state.dirtyRanges
    };
    return { state, payload };
  }
  /**
   * Pushes the state to every socket if it differs, in anything a client
   * shows, from the one they were last sent: the revision (and so the
   * timeline), the diagnostics, or a segment's hash or whether it is cached.
   * Call it after anything that may have changed one of those.
   */
  publish() {
    return this.queue(async () => {
      const { state, payload } = await this.snapshot();
      const print3 = fingerprint(payload);
      if (print3 === this.pushed)
        return;
      if (state === this.pushedFrom)
        payload.dirtyRanges = [];
      this.pushed = print3;
      this.pushedFrom = state;
      this.broadcast({ type: "state", ...payload });
    });
  }
  // -------------------------------------------------------------------------
  // Watching
  // -------------------------------------------------------------------------
  /**
   * Watches the project's folder and everything under it. The whole folder,
   * not the entry alone: the files the script names change too, and a program
   * that saves by writing a new file and moving it into place never touches
   * the old one. The `.videoscript` folder is left out, or the cache this
   * server's own refresh writes there would start the next refresh.
   *
   * When there is no folder to watch, one is looked for until there is.
   */
  watchFolder() {
    if (this.closed || this.watcher !== null)
      return;
    try {
      const watcher = watch(this.folder, { recursive: true }, (_event, name2) => {
        if (this.watcher !== watcher)
          return;
        if (typeof name2 === "string") {
          if (OWN_FOLDER.test(name2))
            return;
          if (isAbsolute5(name2))
            this.unwatch();
        }
        this.changed();
      });
      watcher.on("error", () => {
        if (this.watcher !== watcher)
          return;
        this.unwatch();
        this.changed();
      });
      this.watcher = watcher;
    } catch {
      this.watchLater();
    }
  }
  /** Lets go of a watcher that has nothing more to say, and starts looking for a folder to watch. */
  unwatch() {
    this.watcher?.close();
    this.watcher = null;
    this.watchLater();
  }
  watchLater() {
    if (this.closed || this.rewatch !== null)
      return;
    this.rewatch = setTimeout(() => {
      this.rewatch = null;
      this.watchFolder();
      if (this.watcher !== null)
        this.changed();
    }, REWATCH_MS);
  }
  /** Something in the folder changed: look at the project once the folder has been quiet for a moment. */
  changed() {
    if (this.closed)
      return;
    const now = performance.now();
    this.waitingSince ??= now;
    this.retries = 0;
    this.lookIn(Math.min(DEBOUNCE_MS, Math.max(0, this.waitingSince + MAX_WAIT_MS - now)));
  }
  lookIn(ms) {
    if (this.timer !== null)
      clearTimeout(this.timer);
    this.timer = setTimeout(() => {
      this.timer = null;
      this.waitingSince = null;
      this.refreshing = this.refreshing.then(() => this.refresh()).catch(() => void 0);
    }, ms);
  }
  /** Asks the session to look at the disk again, and tells the clients what came of it. Never rejects. */
  async refresh() {
    if (this.closed)
      return;
    try {
      await this.session.refresh();
      this.fault = null;
    } catch (error) {
      const why = !(error instanceof VsError) ? "a fault in the program" : error.code === "X001" ? "the toolchain is missing or cannot be started" : "a tool it needs failed";
      this.fault = standing(this.file, error instanceof VsError ? error.code : "X005", `the project could not be read again: ${why} ("vs check ${this.file}" says more)`);
    }
    if (this.closed)
      return;
    if (this.session.problem() === null)
      this.retries = 0;
    else {
      if (this.timer === null && this.retries < RETRY_MS.length)
        this.lookIn(RETRY_MS[this.retries++]);
      if (this.watcher !== null && !await isFolder(this.folder) && !this.closed)
        this.unwatch();
    }
    await this.publish().catch(() => void 0);
  }
};
function startServer(opts) {
  return new LocalServer(opts).start();
}

// packages/media/dist/sheets.js
import { open as open4 } from "node:fs/promises";
import { crc32 } from "node:zlib";
var FIRST_CHUNK_ENDS = 33;
var MARK = (() => {
  const body = Buffer.from("tEXtSoftware\0Videoscript", "latin1");
  const chunk = Buffer.alloc(body.length + 8);
  chunk.writeUInt32BE(body.length - 4, 0);
  body.copy(chunk, 4);
  chunk.writeUInt32BE(crc32(body), body.length + 4);
  return chunk;
})();
var marked = (png) => Buffer.concat([png.subarray(0, FIRST_CHUNK_ENDS), MARK, png.subarray(FIRST_CHUNK_ENDS)]);
async function madeBy(path) {
  try {
    const file = await open4(path, "r");
    try {
      const { buffer, bytesRead } = await file.read(Buffer.alloc(FIRST_CHUNK_ENDS + MARK.length), 0, FIRST_CHUNK_ENDS + MARK.length, 0);
      return buffer.subarray(FIRST_CHUNK_ENDS, bytesRead).equals(MARK) ? "ours" : "theirs";
    } finally {
      await file.close();
    }
  } catch (error) {
    return error.code === "ENOENT" ? "nobody" : "theirs";
  }
}
async function refuseTheirs(path, command) {
  if (await madeBy(path) !== "theirs")
    return;
  throw new VsError("X003", `cannot write "${path}": a picture that "${command}" did not make has this name: move it, or name another ${command === "vs board" ? "folder" : "file"} with -o`);
}

// packages/media/dist/board.js
var TIMEOUT_MS = 6e4;
var TIMEOUT_PER_PANEL_MS = 5e3;
var FAILED = "the storyboard could not be drawn";
var sheetName = (sheet2) => `board-${String(sheet2).padStart(2, "0")}.png`;
var SHEET_NAME = /^board-(0[1-9]|[1-9]\d)\.png$/;
var SheetStore = class {
  dir;
  own;
  /** The temporary file of each sheet that has come in, by its number. */
  parts = /* @__PURE__ */ new Map();
  /** The writes under way. */
  writing = /* @__PURE__ */ new Set();
  taking = true;
  /** Why a sheet could not be written, for the run to report: the page that sent it is told less. */
  problem = null;
  /** `own` for a folder that is the project's own and nobody else's: what has a sheet's name there may be replaced, whoever made it. */
  constructor(dir, own = false) {
    this.dir = dir;
    this.own = own;
  }
  /** Whether sheets are still taken. */
  get open() {
    return this.taking;
  }
  /** The first sheet that could not be written, as an error; null while there is none. */
  get failure() {
    return this.problem;
  }
  /** Keeps the bytes of a sheet. A sheet that comes again takes the place of the one before. */
  put(sheet2, png) {
    if (!this.taking)
      return Promise.reject(new VsError("X204", `${FAILED}: a sheet came in after the end`));
    const write2 = this.write(sheet2, png);
    this.writing.add(write2);
    const done = () => void this.writing.delete(write2);
    write2.then(done, done);
    return write2;
  }
  async write(sheet2, png) {
    const temporary = temporaryIn(this.dir);
    try {
      await mkdir3(this.dir, { recursive: true });
      await writeThrough(temporary, marked(png));
    } catch (error) {
      await discard(temporary);
      const why = fileProblem(error);
      this.problem ??= new VsError("X003", `cannot write "${join10(this.dir, sheetName(sheet2))}": ${why}`);
      throw new VsError("X003", `cannot write ${sheetName(sheet2)}: ${why}`);
    }
    const before = this.parts.get(sheet2);
    this.parts.set(sheet2, temporary);
    if (before !== void 0)
      await discard(before);
  }
  /**
   * Gives every sheet its name, over the sheet of the run before, and deletes
   * the sheets that run had beyond these. Resolves with their paths, in order.
   *
   * @throws VsError `X204` when a sheet is missing, `X003` when a file cannot
   *   be replaced or is someone else's. What was not renamed is deleted.
   */
  async commit() {
    this.taking = false;
    await Promise.allSettled([...this.writing]);
    try {
      const sheets = [...this.parts.keys()].sort((a, b) => a - b);
      for (let i = 0; i < Math.max(1, sheets.length); i++) {
        if (sheets[i] !== i + 1)
          throw new VsError("X204", `${FAILED}: the page said it was done, and sheet ${i + 1} is missing`);
      }
      for (const sheet2 of sheets)
        await this.free(sheet2);
      const paths = [];
      for (const sheet2 of sheets) {
        const path = join10(this.dir, sheetName(sheet2));
        await this.change(path, () => patiently(() => rename3(this.parts.get(sheet2), path)));
        this.parts.delete(sheet2);
        paths.push(path);
      }
      await this.clear(sheets.length);
      return paths;
    } finally {
      await this.discard();
    }
  }
  /**
   * Makes sure that a sheet can have its name.
   *
   * @throws VsError `X003` when a picture has it that is no sheet of ours.
   */
  async free(sheet2) {
    if (!this.own)
      await refuseTheirs(join10(this.dir, sheetName(sheet2)), "vs board");
  }
  /** Deletes the sheets of an earlier run whose number is above `last`: files with the names this tool gives, and its mark. */
  async clear(last) {
    const entries = await readdir3(this.dir, { withFileTypes: true }).catch(() => []);
    for (const entry2 of entries) {
      const number = Number(SHEET_NAME.exec(entry2.name)?.[1] ?? 0);
      if (number <= last || !entry2.isFile())
        continue;
      const path = join10(this.dir, entry2.name);
      if (await madeBy(path) === "ours")
        await this.change(path, () => remove(path));
    }
    await clearAway(this.dir);
  }
  /** Takes no more sheets and deletes what has not been given a name. */
  async discard() {
    this.taking = false;
    await Promise.allSettled([...this.writing]);
    for (const temporary of this.parts.values())
      await discard(temporary);
    this.parts.clear();
  }
  async change(path, work) {
    try {
      await work();
    } catch (error) {
      throw new VsError("X003", `cannot write "${path}": ${inUse(error) ? "it is open in another program: close it there and try again" : fileProblem(error)}`);
    }
  }
};
async function leadsAway(project2, folder) {
  const [top, real] = await Promise.all([realpath(project2), realpath(folder).catch(() => null)]);
  return real !== null && real !== join10(top, relative4(project2, folder));
}
async function boardProject(session, opts = {}) {
  const timeline = compiled(session);
  const folder = join10(dirname7(session.entry), ".videoscript", "out");
  const own = opts.outDir === void 0 && !await leadsAway(dirname7(session.entry), folder);
  const store = new SheetStore(resolve8(opts.outDir ?? folder), own);
  const panels = boardPanels(timeline).length;
  if (panels === 0) {
    await store.clear(0);
    return [];
  }
  await store.free(1);
  const { fontsDir, editorDir } = { ...assetFolders(), ...opts.editorDir === void 0 ? {} : { editorDir: opts.editorDir } };
  if (!existsSync3(join10(editorDir, "board.html"))) {
    throw new VsError("X204", `${FAILED}: the page that draws it is not built (in the repository, "npm run build" builds it)`);
  }
  let server = null;
  let opened = null;
  try {
    server = await startServer({ session, port: 0, watch: false, editorDir, fontsDir, board: store });
    opened = await openPage(session.toolchain, `${server.url}/board.html?auto=1`, opts);
    await pageDone(opened.page, FAILED, opts.timeoutMs ?? TIMEOUT_MS + TIMEOUT_PER_PANEL_MS * panels);
  } catch (error) {
    await store.discard();
    throw store.failure ?? error;
  } finally {
    await opened?.close();
    await server?.close();
  }
  return store.commit();
}

// packages/media/dist/render.js
import { existsSync as existsSync4 } from "node:fs";
import { join as join11 } from "node:path";
var FAILED2 = "the video could not be rendered";
var STALL_MS = 2 * 6e4;
var LOOK_MS = 200;
var ATTEMPTS = 3;
var EncoderFailure = class extends VsError {
  reason;
  constructor(reason2) {
    super("X204", `${FAILED2}: ${reason2}`);
    this.reason = reason2;
  }
};
var OF_THE_PIECE = /^The image .* cannot be decoded by this browser\b|^This GPU cannot draw a picture of /s;
var stateOf = (page) => page.evaluate(() => window.vsRender ?? null).catch(() => null);
function failureOf({ message, code, encoder }) {
  if (encoder)
    return new EncoderFailure(message);
  if (OF_THE_PIECE.test(message))
    return new VsError("X206", `the piece cannot be rendered: ${message}`);
  if (code !== null && /^X\d{3}$/.test(code))
    return new VsError(code, message.replace(`${code} `, ""));
  return new VsError("X204", `${FAILED2}: ${message}`);
}
async function drawn(page, look2, stallMs, signal) {
  const stop = new AbortController();
  let quiet = 0;
  let last = "";
  let looking = false;
  const watched = new Promise((_, reject) => {
    const timer = setInterval(() => {
      quiet += LOOK_MS;
      if (quiet >= stallMs)
        reject(new VsError("X204", `${FAILED2}: the page that draws it got nowhere for ${inSeconds(stallMs)}`));
      if (looking)
        return;
      looking = true;
      void stateOf(page).then((state) => {
        looking = false;
        const now = JSON.stringify(state);
        if (state === null || now === last || stop.signal.aborted)
          return;
        last = now;
        quiet = 0;
        look2(state);
      });
    }, LOOK_MS);
    const onAbort = () => reject(signal.reason);
    signal?.addEventListener("abort", onAbort, { once: true });
    stop.signal.addEventListener("abort", () => {
      clearInterval(timer);
      signal?.removeEventListener("abort", onAbort);
    });
    if (signal?.aborted)
      onAbort();
  });
  const done = pageDone(page, FAILED2, 0);
  done.catch(() => void 0);
  try {
    await Promise.race([done, watched]);
  } finally {
    stop.abort();
  }
}
async function renderAs(session, encoder, opts) {
  const { signal, onProgress } = opts;
  const { fontsDir, editorDir } = { ...assetFolders(), ...opts.editorDir === void 0 ? {} : { editorDir: opts.editorDir } };
  const bitrate = opts.bitrate ?? session.settings.bitrate;
  const mode = encoder === null ? "encode" : "raw";
  const server = await startServer({ session, port: 0, watch: false, editorDir, fontsDir, render: encoder === null ? {} : { raw: encoder } });
  const stop = () => void server.close();
  signal?.addEventListener("abort", stop, { once: true });
  try {
    const lacking = /* @__PURE__ */ new Set();
    let renderer = "";
    for (let attempt = 1; ; attempt++) {
      signal?.throwIfAborted();
      const { jobId, all, missing } = server.exports.begin(bitrate);
      if (missing.length > 0) {
        for (const { hash } of missing)
          lacking.add(hash);
        if (!existsSync4(join11(editorDir, "export.html"))) {
          throw new VsError("X204", `${FAILED2}: the page that draws it is not built (in the repository, "npm run build" builds it)`);
        }
        const frames2 = missing.reduce((sum, { start, end }) => sum + end - start, 0);
        const address = `${server.url}/export.html?auto=1&mode=${mode}&bitrate=${bitrate}${opts.allowSoftware === true ? "&software=1" : ""}`;
        const { page, close } = await openPage(session.toolchain, address, opts);
        try {
          let begun = false;
          const look2 = ({ gpu, drawing, fraction }) => {
            if (gpu === null || !drawing)
              return;
            renderer = gpu.renderer;
            if (!begun)
              onProgress?.({ phase: "drawing", segments: missing.length, total: all.length, frames: frames2, renderer });
            begun = true;
            if (fraction > 0)
              onProgress?.({ phase: "drawn", frames: Math.round(fraction * frames2), of: frames2 });
          };
          try {
            await drawn(page, look2, opts.stallMs ?? STALL_MS, signal);
          } catch (error) {
            signal?.throwIfAborted();
            const failure2 = (await stateOf(page))?.failure ?? null;
            throw failure2 === null ? error : failureOf(failure2);
          }
          const last = await stateOf(page);
          if (last !== null)
            look2(last);
        } finally {
          await close();
        }
      }
      onProgress?.({ phase: "joining", total: all.length });
      try {
        const { output, frames: frames2, seconds: seconds2 } = await server.exports.finish(jobId, opts.out);
        return { output, frames: frames2, seconds: seconds2, renderer, rendered: lacking.size, reused: all.length - lacking.size, mode, encoder };
      } catch (error) {
        if (!(error instanceof VsError) || error.code !== "X101" || attempt === ATTEMPTS)
          throw error;
      }
    }
  } catch (error) {
    signal?.throwIfAborted();
    throw error;
  } finally {
    signal?.removeEventListener("abort", stop);
    await server.close();
  }
}
async function renderProject(session, opts = {}) {
  opts.signal?.throwIfAborted();
  const { toolchain: toolchain2, settings, entry: entry2 } = session;
  const timeline = compiled(session);
  const bitrate = opts.bitrate ?? settings.bitrate;
  const store = new ExportStore(session, toolchain2);
  await store.checkOutput(store.begin(bitrate).jobId, opts.out);
  if (opts.mode !== "raw") {
    try {
      return await renderAs(session, null, opts);
    } catch (error) {
      if (opts.mode === "encode" || !(error instanceof EncoderFailure))
        throw error;
      opts.onProgress?.({ phase: "fallback", reason: error.reason });
    }
  }
  const encoder = await chooseRawEncoder(toolchain2, timeline, bitrate, opts.signal);
  const raw = await Session.open(entry2, toolchain2, { ...settings, engine: rawEngine(encoder) });
  compiled(raw);
  return renderAs(raw, encoder, opts);
}

// packages/media/dist/sheet.js
import { mkdir as mkdir4, readFile as readFile4, readdir as readdir4, rename as rename4, stat as stat7 } from "node:fs/promises";
import { basename as basename5, dirname as dirname8, extname as extname3, join as join12 } from "node:path";
var MAX_TILES = 60;
var MAX_SHEETS2 = 99;
var MAX_SHOWN = MAX_TILES * MAX_SHEETS2;
var MAX_SIDE2 = 2e3;
var GAP = 6;
var GAP_COLOUR = "0x24262c";
var MIN_TILE = 160;
var PROBE_TIMEOUT_MS2 = 6e4;
var DECODE_TIMEOUT_MS = 30 * 6e4;
var none = (why) => new VsError("X301", `no video to take frames from: ${why}`);
async function lookAt2(tc, path, signal) {
  const info = await stat7(path).catch((error) => {
    throw unreadable(path, error);
  });
  if (!info.isFile())
    throw none(`"${basename5(path)}" is not a file`);
  const ask = async (timeout, ...more) => {
    const { code, stdout } = await run("ffprobe", tc.ffprobe, [
      "-v",
      "error",
      "-select_streams",
      "v:0",
      ...more,
      "-show_entries",
      "stream=width,height,avg_frame_rate,nb_frames,nb_read_frames",
      "-print_format",
      "json",
      ffFile(path)
    ], { signal, timeout });
    if (code !== 0)
      return void 0;
    return JSON.parse(stdout).streams?.[0];
  };
  const stream = await ask(PROBE_TIMEOUT_MS2);
  const frames2 = Number(stream?.nb_frames ?? (stream === void 0 ? 0 : (await ask(DECODE_TIMEOUT_MS, "-count_frames"))?.nb_read_frames));
  const [over, under] = String(stream?.avg_frame_rate).split("/").map(Number);
  const video = { path, width: Number(stream?.width), height: Number(stream?.height), frames: frames2, fps: over / under };
  if (!(video.width > 0 && video.height > 0 && frames2 > 0 && video.fps > 0 && Number.isFinite(video.fps)))
    throw none(`"${basename5(path)}" has no picture that FFmpeg can read`);
  return video;
}
var countOf = ({ from, to, every }) => Math.floor((to - from) / every) + 1;
function layout(tiles, { width, height }) {
  const enlarged = Math.max(1, MIN_TILE / width);
  let best = { columns: 1, rows: tiles, width: 0, height: 0 };
  for (let columns = 1; columns <= tiles; columns++) {
    const rows = Math.ceil(tiles / columns);
    const room = (n) => (MAX_SIDE2 - GAP * (n + 1)) / n;
    const scale = Math.min(enlarged, room(columns) / width, room(rows) / height);
    const size2 = { columns, rows, width: Math.max(1, Math.floor(width * scale)), height: Math.max(1, Math.floor(height * scale)) };
    if (size2.width >= best.width)
      best = size2;
  }
  return best;
}
var SIGNATURE_LENGTH = 8;
function pictures(bytes) {
  const found = [];
  let start = 0;
  for (let at = SIGNATURE_LENGTH; at + 8 <= bytes.length; ) {
    const type = bytes.toString("latin1", at + 4, at + 8);
    at += bytes.readUInt32BE(at) + 12;
    if (type !== "IEND" || at > bytes.length)
      continue;
    found.push(bytes.subarray(start, at));
    start = at;
    at += SIGNATURE_LENGTH;
  }
  return found;
}
async function take(tc, video, filters, targets, signal) {
  const folder = dirname8(targets[0]);
  const writing = async (path, change) => {
    try {
      return await change();
    } catch (error) {
      if (error instanceof VsError || signal.aborted)
        throw error;
      throw new VsError("X003", `cannot write "${path}": ${fileProblem(error)}`);
    }
  };
  await writing(targets[0], () => mkdir4(folder, { recursive: true }));
  for (const target of targets)
    await refuseTheirs(target, "vs sheet");
  const parts = targets.map(() => temporaryIn(folder));
  const together = temporaryIn(folder);
  try {
    const { code, stderr } = await run("ffmpeg", tc.ffmpeg, [
      "-hide_banner",
      "-nostdin",
      "-v",
      "error",
      "-i",
      ffFile(video.path),
      "-map",
      "0:v:0",
      "-vf",
      filters,
      // One after another into one file: a pattern for the names of several would read a "%" in a folder's name as part of it.
      "-fps_mode",
      "passthrough",
      "-frames:v",
      String(targets.length),
      "-c:v",
      "png",
      "-f",
      "image2pipe",
      "-y",
      ffFile(together)
    ], {
      signal,
      timeout: DECODE_TIMEOUT_MS,
      // The font is named without its folder, whose path would have to be escaped twice, and which FreeType cannot open in every script.
      cwd: assetFolders().fontsDir
    });
    if (code === null)
      throw none(`FFmpeg was not done with "${basename5(video.path)}" after ${DECODE_TIMEOUT_MS / 6e4} minutes`);
    const made = code === 0 ? pictures(await writing(targets[0], () => readFile4(together))) : [];
    if (made.length !== targets.length)
      throw none(`FFmpeg cannot read "${basename5(video.path)}" to its end${complaint(stderr, [video.path, together])}`);
    for (const [i, target] of targets.entries())
      await writing(target, () => writeThrough(parts[i], marked(made[i])));
    for (const [i, target] of targets.entries())
      await writing(target, () => patiently(() => rename4(parts[i], target), signal));
  } finally {
    for (const part of [...parts, together])
      await discard(part);
    await clearAway(folder);
  }
}
function pictureFolder(video) {
  const folder = dirname8(video);
  return basename5(folder) === "out" && basename5(dirname8(folder)) === ".videoscript" ? folder : join12(folder, ".videoscript", "out");
}
var stemOf = (path) => basename5(path, extname3(path));
async function drawSheets(tc, video, shown, out, signal) {
  const { from, to, every } = shown;
  const count2 = countOf(shown);
  const sheets = Math.ceil(count2 / MAX_TILES);
  const tiles = Math.ceil(count2 / sheets);
  const { columns, rows, width, height } = layout(tiles, video);
  const target = out ?? join12(pictureFolder(video.path), `${stemOf(video.path)}-sheet.png`);
  const stem = stemOf(target);
  const numbered = (sheet2) => join12(dirname8(target), `${stem}-${String(sheet2).padStart(2, "0")}${extname3(target)}`);
  const targets = sheets === 1 ? [target] : Array.from({ length: sheets }, (_, i) => numbered(i + 1));
  const size2 = Math.min(28, Math.max(18, Math.round(Math.min(width, height) / 12)));
  const edge = Math.round(size2 / 4);
  await take(tc, video, [
    // Ends the video there, so that FFmpeg does not read the rest of it.
    `trim=end_frame=${to + 1}`,
    `select='gte(n,${from})*not(mod(n-${from},${every}))'`,
    // The careful arithmetic: the quick one shifts every colour a little, and it is colours that are looked at.
    `scale=${width}:${height}:flags=bicubic+accurate_rnd+full_chroma_int`,
    "format=rgb24",
    `drawtext=fontfile=${LABEL_FONT}:text='%{eif\\:${from}+n*${every}\\:d}':x=${edge}:y=${edge}:fontsize=${size2}:fontcolor=white:box=1:boxborderw=${edge}:boxcolor=black@0.7`,
    `tile=${columns}x${rows}:nb_frames=${tiles}:margin=${GAP}:padding=${GAP}:color=${GAP_COLOUR}`
  ].join(), targets, signal);
  if (out === void 0) {
    for (const name2 of await readdir4(dirname8(target)).catch(() => [])) {
      const path = join12(dirname8(target), name2);
      const isSheet = name2 === basename5(target) || name2.startsWith(`${stem}-`) && /^-\d\d\.png$/.test(name2.slice(stem.length));
      if (isSheet && !targets.includes(path) && await madeBy(path) === "ours")
        await remove(path).catch(() => void 0);
    }
  }
  return targets;
}
var LABEL_FONT = "JetBrainsMono-Variable.ttf";
async function drawFrame(tc, video, frame, out, signal) {
  const target = out ?? join12(pictureFolder(video.path), `${stemOf(video.path)}-frame-${frame}.png`);
  await take(tc, video, `trim=end_frame=${frame + 1},select='eq(n,${frame})'`, [target], signal);
  return target;
}

// packages/media/dist/cli.js
var USAGE = [
  "usage: vs COMMAND [options]",
  "",
  "  vs check FILE [--fix] [--json]     list the problems of a file, one to a line; --fix applies the fixes they carry",
  "  vs fmt FILE [--write] [--check]    print the canonical form; --write rewrites the file, --check only says if it would",
  "  vs explain CODE                    what a diagnostic code means",
  "  vs explain FILE @TIME              what is on screen at a time (@1s, @45f, @hit, @two.start) and which line put it there;",
  "                                     the @ may be left out, and in PowerShell has to be, or be quoted",
  "  vs compile FILE [-o PATH]          the timeline as JSON, to PATH, which ends in .json, or to standard output",
  "  vs board FILE [-o DIR] [--headed] [--browser NAME]",
  "                                     draw the storyboard: the scenes as sketched panels with captions and arrows, on sheets",
  "                                     board-01.png, board-02.png, \u2026 in .videoscript/out beside the file, or in DIR, and print",
  "                                     their paths; NAME is msedge (the default) or chrome, and --headed shows its window",
  "  vs render FILE [-o OUT] [--headed] [--allow-software] [--browser NAME] [--raw]",
  "                                     make the video: an MP4 with the music, in .videoscript/out beside the file, or at OUT, a",
  "                                     path that ends in .mp4; its path is the last line printed. Parts that an earlier render or",
  "                                     the editor has drawn are used again. A CPU instead of a GPU is refused unless",
  "                                     --allow-software; --raw has FFmpeg encode in place of the browser; Ctrl+C stops it",
  "  vs sheet FILE [--every N] [--from TIME] [--to TIME] [--at TIME] [-o PNG]",
  "                                     look at a video: FILE is an .mp4, or a .vs file whose video was rendered to its usual",
  "                                     place. About 40 frames spread over all of it, each with its number, on one picture:",
  "                                     NAME-sheet.png in .videoscript/out beside the file, or PNG. --every N takes every Nth",
  "                                     frame, --from and --to a part, --at one frame at full size. More than 60 frames go on more",
  "                                     sheets, -01, -02, \u2026; their paths are the last lines printed. A TIME is written as for",
  "                                     vs explain, and for an .mp4 as 12f or 1.5s",
  "  vs serve FILE [--port N] [--no-watch]",
  "                                     keep the project open for the editor, on this machine only, and print the address:",
  "                                     http://127.0.0.1:4717, or the next free port (N is tried first when given);",
  "                                     the project is read again whenever a file changes, unless --no-watch; Ctrl+C stops it",
  "",
  "  --data DIR    the data directory with the toolchain; else the one in VIDEOSCRIPT_DATA, else in CLAUDE_PLUGIN_DATA",
  "  -h, --help    this text",
  "",
  "exit codes: 0 done, 1 the file needs work, 2 the command could not be run, 3 no usable browser or GPU"
];
var OPTIONS = {
  fix: { type: "boolean" },
  json: { type: "boolean" },
  write: { type: "boolean" },
  check: { type: "boolean" },
  out: { type: "string", short: "o" },
  headed: { type: "boolean" },
  browser: { type: "string" },
  "allow-software": { type: "boolean" },
  raw: { type: "boolean" },
  every: { type: "string" },
  from: { type: "string" },
  to: { type: "string" },
  at: { type: "string" },
  port: { type: "string" },
  "no-watch": { type: "boolean" },
  data: { type: "string" },
  help: { type: "boolean", short: "h" }
};
var UsageError = class extends Error {
};
function toolchain(flags) {
  return findToolchain(resolveDataDir(flags.data));
}
async function readEntry(file) {
  try {
    return await readFile5(resolve9(file), "utf8");
  } catch (error) {
    throw unreadable(file, error);
  }
}
async function writeText(path, shown, text2, expected) {
  let temporary = null;
  try {
    await mkdir5(dirname9(path), { recursive: true });
    const file = await realpath2(path).catch(() => path);
    const there = await stat8(file).catch(() => null);
    const unchanged = async () => expected === void 0 || await readFile5(file, "utf8") === expected;
    if (!await unchanged())
      return false;
    if (there !== null)
      await access(file, constants.W_OK);
    temporary = temporaryIn(dirname9(file));
    await writeThrough(temporary, Buffer.from(text2, "utf8"));
    if (there !== null)
      await chmod(temporary, there.mode);
    let done = false;
    await patiently(async () => {
      done = await unchanged();
      if (done)
        await rename5(temporary, file);
    });
    return done;
  } catch (error) {
    throw new VsError("X003", `cannot write "${shown}": ${fileProblem(error)}`);
  } finally {
    if (temporary !== null)
      await discard(temporary);
  }
}
var REWRITE_TRIES = 5;
var neverStill = (shown) => new VsError("X003", `cannot write "${shown}": it is being changed by another program all the time, and was left as it is`);
function printText(text2, out) {
  const lines = text2.split("\n");
  if (lines[lines.length - 1] === "")
    lines.pop();
  for (const line of lines)
    out(line);
}
function printDiagnostics(diagnostics, out) {
  for (const d of diagnostics)
    out(formatDiagnostic(d));
}
var hasErrors = (diagnostics) => diagnostics.some((d) => d.severity === "error");
var FIX_PASSES = 10;
async function check(args, flags, out) {
  const session = await Session.open(args[0], toolchain(flags));
  let state = session.state();
  if (flags.fix) {
    let rewritten = false;
    let overtaken = 0;
    for (let pass = 0; pass < FIX_PASSES; ) {
      const text2 = session.text();
      const fixed = applyFixes(text2, state.diagnostics);
      if (fixed === text2)
        break;
      if (await writeText(session.entry, args[0], fixed, text2)) {
        rewritten = true;
        pass++;
      } else if (++overtaken === REWRITE_TRIES)
        throw neverStill(args[0]);
      state = await session.refresh();
    }
    if (rewritten && !flags.json)
      out(`fixed ${basename6(session.entry)}`);
  }
  if (flags.json)
    out(JSON.stringify(state.diagnostics));
  else
    printDiagnostics(state.diagnostics, out);
  return hasErrors(state.diagnostics) ? 1 : 0;
}
async function fmt(args, flags, out) {
  if (flags.check && flags.write)
    throw new UsageError('"--check" and "--write" cannot be used together');
  for (let tries = 0; tries < REWRITE_TRIES; tries++) {
    const code = await formatOnce(args[0], flags, out);
    if (code !== null)
      return code;
  }
  throw neverStill(args[0]);
}
async function formatOnce(file, flags, out) {
  const name2 = basename6(file);
  const text2 = await readEntry(file);
  const errors = parse(text2, name2).diagnostics.filter((d) => d.severity === "error");
  if (errors.length > 0) {
    printDiagnostics(errors, out);
    return 1;
  }
  const formatted = format(text2, name2);
  if (flags.check) {
    if (formatted === text2)
      return 0;
    out(`${name2} is not in canonical form: "vs fmt --write" rewrites it`);
    return 1;
  }
  if (flags.write) {
    if (formatted === text2)
      return 0;
    if (!await writeText(resolve9(file), file, formatted, text2))
      return null;
    out(`formatted ${name2}`);
    return 0;
  }
  printText(formatted, out);
  return 0;
}
var TOOL_CODES = /* @__PURE__ */ new Map([
  [
    "X001",
    'X001 toolchain missing. The command needs FFmpeg and ffprobe, which are not part of the package: the setup script installs them into the data directory and describes them in toolchain.json there. The code is given when no data directory is named, when that file is missing or cannot be trusted, when it names a program that is no longer there, and when ffprobe cannot be started. "vs board" also needs playwright-core, which drives the browser and is installed the same way. The data directory is the one given with --data, else the one in the VIDEOSCRIPT_DATA variable, else the one in CLAUDE_PLUGIN_DATA, else, in a checkout of the repository, .vsdata there. The working directory is never looked in, and a program that toolchain.json names outside the data directory is not run. Run the setup command the message gives, or point --data at a directory that has been set up.'
  ],
  [
    "X002",
    "X002 file cannot be read. The .vs file named on the command line does not exist, is a folder, or cannot be opened. A path that is not written in full is taken from the working directory. Check the spelling of the path and where the command is run from."
  ],
  [
    "X003",
    'X003 file cannot be written. The file "vs check --fix" or "vs fmt --write" was to rewrite, the output of "vs compile -o", a sheet of "vs board" or "vs sheet" or the video of "vs render" cannot be written: the file is read-only or in use (a video that is open in a player is), the folder cannot be created, a file is where a folder would have to be, or the name of a video does not end in .mp4. It is also refused when something would be lost by it: when the output is the script or a file the script uses, when a sheet would replace a picture that this tool did not make, and when a script that was to be rewritten is being changed by another program all the time. Free the file or choose another path. A video that was drawn and could not be written is not lost: its parts are kept, and the next render only joins them.'
  ],
  [
    "X004",
    'X004 the server cannot listen. "vs serve" listens on 127.0.0.1 only, on port 4717 or the one given with --port; when that port is taken it tries the next, up to twenty in all. The code is given when every one of them is taken or set aside by the system, when the number is not a port, and when the system refuses for a reason of its own, which the message then gives. Stop the program that holds the port, or give another with --port; --port 0 takes any free port.'
  ],
  [
    "X005",
    `X005 the project could not be read again. A running server looked at the project after a change on disk and failed, for a reason that is a fault in the program and not in the file. It appears in the editor's list of problems, at the top of the file since it has no place in the text; what is shown is the project as it was before the change. Saving the file again makes the server look again. If the code comes back, run "vs check" on the file in a terminal: it reads the project the same way and prints the failure itself.`
  ],
  [
    "X006",
    'X006 the file has errors. What was asked for is made from what the file compiles to, and the file does not compile. The message has the first problem; "vs check" lists them all, and "vs check --fix" applies the fixes they carry. On the command line the problems are printed themselves, as "vs check" prints them.'
  ],
  [
    "X101",
    "X101 segments missing. A video is exported in pieces of two seconds, which are drawn and encoded one by one, kept in .videoscript/cache/segments, and joined at the end. The code is given when the pieces are to be joined and some are not there: not all of them were drawn, the cache was emptied meanwhile, or files in it turned out to be damaged or to come from another encoder than the newest, and were deleted because they cannot be joined. Export again: only the missing pieces are drawn."
  ],
  [
    "X102",
    "X102 invalid segment. An encoded piece of the video was handed in and is not what it should be: it was cut short on the way, it is not H.264 with 8-bit 4:2:0 colour, its frame size, frame rate or number of frames is not the project's, or no export that is under way is waiting for it. Nothing of it is kept. Export again; if the code comes back with the same reason, the encoder of this browser or graphics driver is at fault, and another browser may do better."
  ],
  [
    "X103",
    'X103 nothing to export. The file has never compiled since it was opened, or it has no scenes and so no length: "vs check" lists what is wrong. The code is also given when an export is to be finished that the server does not know, because it was started again since the export began, or because many others were begun after it. Export again: the pieces that were already drawn are kept and used.'
  ],
  [
    "X201",
    'X201 no GPU to render with. Every frame is drawn with WebGL2 in a browser. The browser that was started draws with the CPU, because it finds no graphics driver it can use, and that takes many times as long as a GPU; or it has no WebGL2 at all. Nothing has been drawn. Update the graphics driver, see that the browser may use the GPU (in a remote session or a virtual machine there is often none), or try the other browser with --browser. "vs render --allow-software" renders with the CPU all the same, and the picture is as good; "vs board" does so without being asked, since a storyboard is a few pictures.'
  ],
  [
    "X202",
    "X202 browser not found. The pictures are drawn by a browser that is installed on the machine, started without a window and with a profile of its own: Microsoft Edge, unless --browser names another. The code is given when that browser is not installed where Windows installs it. Use the other one with --browser chrome or --browser msedge, or install it."
  ],
  [
    "X203",
    "X203 the browser failed. It is installed, and it could not be started, could not open the page that draws, or stopped before the page was done: it was closed or killed, it crashed, or the graphics driver took it down. Run the command again. If the code comes back, try the other browser with --browser, or --headed, which shows the window, to see what happens in it."
  ],
  [
    "X204",
    `X204 the page that draws failed. The browser runs and the page in it did not do its work: it said what went wrong, and the message has its words; or it had not finished after a time that is ample even on a machine without a graphics card; or the page was never built, which "npm run build" does in the repository. What an earlier run has made is left as it was. If it took too long, close other programs that use the graphics card and run the command again. If it was the browser's video encoder, "vs render --raw" does without it.`
  ],
  [
    "X205",
    "X205 FFmpeg could not encode. With --raw, or when the browser's own encoder is of no use, the frames of a video are encoded by FFmpeg, two seconds at a time. It ended before a part was done; the message has the frames of that part and the last thing FFmpeg said. The parts before it are kept. Render again; if the code comes back, the disk may be full, or the FFmpeg in the data directory damaged, which the setup script puts right."
  ],
  [
    "X206",
    "X206 the piece cannot be rendered. Something in it cannot be drawn into a video, however often it is tried: a picture that is damaged or of a kind the browser cannot decode, which shows only when it is decoded and not when the file is checked, or a frame larger than this graphics card can draw. The message names it. Change it in the project and render again; the parts that were already drawn are kept."
  ],
  [
    "X301",
    'X301 no video to take frames from. "vs sheet" shows the frames of a finished video. Given a .vs file it uses the one that "vs render" and the editor write to .videoscript/out beside it, named after the project: render the piece first, or name the .mp4 if it was rendered to another place with -o. The code is also given when the file is no video, when it has sound and no picture, and when FFmpeg cannot read it to its end, which is what a damaged file or a copy that was cut short looks like.'
  ]
]);
var NUMBER2 = String.raw`(?:\d+(?:\.\d+)?|\.\d+)`;
var NAME = "[A-Za-z_][A-Za-z0-9_]*";
var TIME = new RegExp(`^(?:(\\d+):(\\d+)(?:\\.(\\d+))?|([+-]?${NUMBER2})([A-Za-z%]*)|(${NAME})(?:\\.(${NAME}))?)(?:([+-])(${NUMBER2})([A-Za-z%]*))?$`);
var BEATS_PER_BAR2 = 4;
var SIXTEENTHS_PER_BEAT2 = 4;
var TimeProblem = class extends Error {
};
function tidy2(n) {
  const scaled = n * 1e6;
  return Number.isFinite(scaled) ? Math.round(scaled) / 1e6 : n;
}
function frameAt(tl, written) {
  const text2 = written.replace(/\s+/g, "").replace(/^@/, "");
  const shown = `"${written}"`;
  const m = TIME.exec(text2);
  if (m === null)
    throw new TimeProblem(`${shown} is not a time: write @1.5s, @45f, @2b, @17:3, a mark, @SCENE.start or @SCENE.end, with +DUR or -DUR after it if need be`);
  const length = (digits, unit, lead) => {
    const part = `"${lead}${digits}${unit}"`;
    const value2 = Number(digits);
    switch (unit) {
      case "s":
        return value2 * tl.fps;
      case "ms":
        return value2 * tl.fps / 1e3;
      case "f":
        return value2;
      case "b":
      case "bar":
        if (tl.tempo === null)
          throw new TimeProblem(`${shown} is in beats, and the file has no tempo line`);
        return (unit === "bar" ? value2 * BEATS_PER_BAR2 : value2) * 60 * tl.fps / tl.tempo.bpm;
      case "":
        if (value2 === 0)
          return 0;
        throw new TimeProblem(`${part} needs a unit: write ${lead}${digits}f for frames or ${lead}${digits}s for seconds`);
      case "%":
      case "px":
      case "deg":
      case "db":
        throw new TimeProblem(`${part} is not a time: a time is written in s, ms, f, b or bar`);
      default:
        throw new TimeProblem(`unknown unit "${unit}" (the units of time are s ms f b bar)`);
    }
  };
  let at;
  if (m[1] !== void 0) {
    const bar = Number(m[1]);
    const beat2 = Number(m[2]);
    const sixteenth = m[3] === void 0 ? 1 : Number(m[3]);
    if (!(bar >= 1) || !(beat2 >= 1 && beat2 <= BEATS_PER_BAR2) || !(sixteenth >= 1 && sixteenth <= SIXTEENTHS_PER_BEAT2)) {
      throw new TimeProblem(`${shown} is not a position: bars, beats and sixteenths count from 1, with four beats to a bar and four sixteenths to a beat`);
    }
    if (tl.tempo === null)
      throw new TimeProblem(`${shown} is a musical position, and the file has no tempo line`);
    const beats = (bar - 1) * BEATS_PER_BAR2 + (beat2 - 1) + (sixteenth - 1) / SIXTEENTHS_PER_BEAT2;
    at = tl.tempo.offset * tl.fps + beats * 60 * tl.fps / tl.tempo.bpm;
  } else if (m[4] !== void 0) {
    at = length(m[4], m[5] ?? "", "@");
  } else {
    const name2 = m[6];
    const edge = m[7];
    const scenes = tl.scenes.map((s) => s.name);
    const scene = tl.scenes.find((s) => s.name === name2);
    if (edge !== void 0) {
      if (edge !== "start" && edge !== "end")
        throw new TimeProblem(`"${name2}.${edge}" is not a time: an edge of a scene is written SCENE.start or SCENE.end`);
      if (scene === void 0) {
        if (name2 === "scene")
          throw new TimeProblem(`"scene" means the enclosing scene, and a time on the command line is in none: name the scene, as in @${scenes[0] ?? "NAME"}.${edge}`);
        const near = nearest(name2, scenes);
        const known = scenes.length === 0 ? "the file has no scenes" : `the scenes are ${scenes.join(", ")}`;
        throw new TimeProblem(`unknown scene "${name2}"${near === void 0 ? "" : ` \u2192 did you mean "${near}.${edge}"?`}: ${known}`);
      }
      at = edge === "start" ? scene.start : scene.end;
    } else if (name2 === "end")
      at = tl.duration;
    else if (Object.hasOwn(tl.marks, name2))
      at = tl.marks[name2];
    else if (scene !== void 0)
      throw new TimeProblem(`"${name2}" is a scene: write @${name2}.start or @${name2}.end`);
    else {
      const marks = Object.keys(tl.marks);
      const near = nearest(name2, marks);
      const known = marks.length === 0 ? "the file has no marks" : `the marks are ${marks.join(", ")}`;
      throw new TimeProblem(`unknown mark "${name2}"${near === void 0 ? "" : ` \u2192 did you mean "${near}"?`}: ${known}`);
    }
  }
  if (m[8] !== void 0) {
    const moved = length(m[9], m[10] ?? "", m[8]);
    at += m[8] === "-" ? -moved : moved;
  }
  return Math.floor(tidy2(at));
}
async function explain(args, flags, out) {
  if (args.length === 1) {
    const asked = args[0];
    const paragraph = explainCode(asked) ?? TOOL_CODES.get(asked.trim().toUpperCase());
    if (paragraph !== void 0) {
      out(paragraph);
      return 0;
    }
    if (/\.vs$/i.test(asked) || /[\\/]/.test(asked) || existsSync5(asked)) {
      throw new UsageError('a file is explained at a time: vs explain FILE @TIME, as in @1s, @45f or @hit (PowerShell drops an unquoted @1s: write 1s or "@1s")');
    }
    out(`unknown code "${asked}": the codes are ${[...ALL_CODES, ...TOOL_CODES.keys()].join(", ")}`);
    return 2;
  }
  const session = await Session.open(args[0], toolchain(flags));
  const { timeline, diagnostics } = session.state();
  if (timeline === null) {
    printDiagnostics(diagnostics, out);
    return 1;
  }
  let frame;
  try {
    frame = frameAt(timeline, args[1]);
  } catch (error) {
    if (!(error instanceof TimeProblem))
      throw error;
    out(error.message);
    return 2;
  }
  printText(explainAt(timeline, frame), out);
  return 0;
}
function stableJson(value2, indent = "") {
  if (value2 === null || typeof value2 !== "object")
    return JSON.stringify(value2) ?? "null";
  const inner = `${indent}  `;
  if (Array.isArray(value2)) {
    if (value2.length === 0)
      return "[]";
    if (value2.every((v) => v === null || typeof v !== "object"))
      return `[${value2.map((v) => stableJson(v)).join(", ")}]`;
    return `[
${value2.map((v) => inner + stableJson(v, inner)).join(",\n")}
${indent}]`;
  }
  const record = value2;
  const keys = Object.keys(record).filter((key) => record[key] !== void 0).sort();
  if (keys.length === 0)
    return "{}";
  return `{
${keys.map((key) => `${inner}${JSON.stringify(key)}: ${stableJson(record[key], inner)}`).join(",\n")}
${indent}}`;
}
async function compileFile(args, flags, out) {
  if (flags.out !== void 0 && extname4(flags.out).toLowerCase() !== ".json") {
    throw new UsageError(`the timeline is written as JSON: "-o" takes a path that ends in .json, not "${flags.out}"`);
  }
  const session = await Session.open(args[0], toolchain(flags));
  const { timeline, diagnostics } = session.state();
  if (timeline === null) {
    printDiagnostics(diagnostics, out);
    return 1;
  }
  const json = stableJson(timeline);
  if (flags.out === void 0) {
    printText(json, out);
    return 0;
  }
  printDiagnostics(diagnostics, out);
  const own = [session.entry, ...collectRefs(parse(session.text(), basename6(session.entry)).ast).sources.map((path) => resolve9(dirname9(session.entry), path))];
  for (const [i, path] of own.entries()) {
    if (await sameFile(path, flags.out))
      throw new VsError("X003", `cannot write "${flags.out}": it is ${i === 0 ? "the script itself" : "a file the script uses"}`);
  }
  await writeText(resolve9(flags.out), flags.out, `${json}
`);
  out(`wrote ${flags.out} (${timeline.duration} frames)`);
  return 0;
}
function browserOf(flags) {
  if (flags.browser === void 0 || BROWSERS.includes(flags.browser))
    return flags.browser;
  throw new UsageError(`"--browser" takes ${BROWSERS.join(" or ")}, not "${flags.browser}"`);
}
async function board(args, flags, out) {
  const browser = browserOf(flags);
  const session = await Session.open(args[0], toolchain(flags), { engine: ENGINE_VERSION });
  const { timeline, diagnostics } = session.state();
  if (timeline === null) {
    printDiagnostics(diagnostics, out);
    return 1;
  }
  const paths = await boardProject(session, { outDir: flags.out, headed: flags.headed, browser });
  for (const path of paths)
    out(path);
  if (paths.length === 0)
    out("no scenes: nothing to board");
  return 0;
}
var INTERRUPTS = ["SIGINT", "SIGTERM", "SIGHUP"];
async function interruptible(given, work) {
  if (given !== void 0)
    return work(given);
  const stop = new AbortController();
  const deaf = () => {
    for (const name2 of INTERRUPTS)
      process.off(name2, interrupted);
  };
  const interrupted = () => {
    deaf();
    stop.abort();
  };
  for (const name2 of INTERRUPTS)
    process.on(name2, interrupted);
  try {
    return await work(stop.signal);
  } finally {
    deaf();
  }
}
var TOLD_MS = 2e3;
var count = (n, thing) => `${n} ${thing}${n === 1 ? "" : "s"}`;
var oneDecimal = (n) => String(Number(n.toFixed(1)));
function teller(out) {
  let tenth = 0;
  let last = 0;
  let drew = false;
  return (progress) => {
    switch (progress.phase) {
      case "drawing": {
        const { segments, total, frames: frames2, renderer } = progress;
        out(`drawing ${segments} of ${count(total, "segment")} (${count(frames2, "frame")}) on ${renderer}`);
        drew = true;
        tenth = 0;
        last = performance.now();
        break;
      }
      case "drawn": {
        const now = Math.floor(progress.frames * 10 / progress.of);
        if (now <= tenth || now >= 10 || performance.now() - last < TOLD_MS)
          break;
        tenth = now;
        last = performance.now();
        out(`drawn ${progress.frames} of ${count(progress.of, "frame")}`);
        break;
      }
      case "fallback":
        out(`encoding with FFmpeg in place of the browser, as --raw does, for which every segment is drawn anew. The reason: ${progress.reason}`);
        break;
      case "joining":
        if (!drew)
          out(`nothing to draw: ${progress.total === 1 ? "the one segment is" : `all ${progress.total} segments are`} in the cache`);
        break;
    }
  };
}
function render(args, flags, out, run2) {
  const browser = browserOf(flags);
  return interruptible(run2.signal, async (signal) => {
    const began = performance.now();
    try {
      const session = await Session.open(args[0], toolchain(flags), { engine: ENGINE_VERSION });
      const { timeline, diagnostics } = session.state();
      printDiagnostics(diagnostics, out);
      if (timeline === null)
        return 1;
      const made = await renderProject(session, {
        out: flags.out,
        headed: flags.headed,
        browser,
        allowSoftware: flags["allow-software"],
        mode: flags.raw ? "raw" : void 0,
        signal,
        onProgress: teller(out)
      });
      const by = made.rendered === 0 ? "" : `, encoded by ${made.encoder === null ? "the browser" : `FFmpeg (${made.encoder})`}`;
      out(`rendered ${count(made.frames, "frame")} (${oneDecimal(made.seconds)} s) in ${oneDecimal((performance.now() - began) / 1e3)} s: ${count(made.rendered, "segment")} drawn, ${made.reused} reused${by}`);
      out(made.output);
      return 0;
    } catch (error) {
      if (!signal.aborted)
        throw error;
      out("stopped: there is no new video; the segments that were done are kept, and the next render goes on from them");
      return 2;
    }
  });
}
function aborted(signal) {
  return new Promise((done) => {
    if (signal.aborted)
      done();
    else
      signal.addEventListener("abort", () => done(), { once: true });
  });
}
var VIDEO_TIME = new RegExp(`^@?(${NUMBER2})(f|s|ms)$`);
function frameIn(video, written) {
  const m = VIDEO_TIME.exec(written.replace(/\s+/g, ""));
  if (m === null)
    throw new TimeProblem(`"${written}" is not a time of a video: write 12f or 1.5s (the marks, scenes and beats of a piece are in its .vs file: name that)`);
  const value2 = Number(m[1]);
  return Math.floor(tidy2(m[2] === "f" ? value2 : value2 * video.fps / (m[2] === "s" ? 1 : 1e3)));
}
async function videoOf(session, timeline, out) {
  const path = join13(dirname9(session.cacheDir), "out", exportFileName(timeline.name));
  const made = await stat8(path).catch(() => null);
  if (made === null)
    throw new VsError("X301", `no video to take frames from: "${basename6(session.entry)}" has not been rendered to .videoscript/out/${basename6(path)}: run "vs render" first, or name the .mp4`);
  const script = await stat8(session.entry).catch(() => null);
  const newer = script !== null && script.mtimeMs > made.mtimeMs ? "the script" : Object.entries(timeline.sources).find(([id]) => (session.sourceFile(id)?.mtimeMs ?? 0) > made.mtimeMs)?.[1].path;
  if (newer !== void 0)
    out(`the video is older than ${newer}: "vs render" makes it anew`);
  return path;
}
var ordinal = (n) => `${n}${n % 100 >= 11 && n % 100 <= 13 ? "th" : ["th", "st", "nd", "rd"][n % 10] ?? "th"}`;
var USUAL_TILES = 40;
async function sheet(args, flags, out, run2) {
  const { every, from, to, at } = flags;
  if (at !== void 0 && (every ?? from ?? to) !== void 0)
    throw new UsageError('"--at" is one frame: it cannot be used with "--every", "--from" or "--to"');
  if (every !== void 0 && !/^0*[1-9]\d{0,8}$/.test(every))
    throw new UsageError(`"--every" takes a whole number from 1, not "${every}"`);
  if (flags.out !== void 0 && extname4(flags.out).toLowerCase() !== ".png")
    throw new UsageError(`a sheet is a PNG: "-o" takes a path that ends in .png, not "${flags.out}"`);
  const target = flags.out === void 0 ? void 0 : resolve9(flags.out);
  const file = args[0];
  const tc = toolchain(flags);
  return interruptible(run2.signal, async (signal) => {
    let path = resolve9(file);
    let timeline = null;
    if (extname4(file).toLowerCase() !== ".mp4") {
      const session = await Session.open(file, tc);
      const state = session.state();
      timeline = state.timeline;
      if (timeline === null) {
        printDiagnostics(state.diagnostics, out);
        return 1;
      }
      path = await videoOf(session, timeline, out);
    }
    const video = await lookAt2(tc, path, signal);
    const last = video.frames - 1;
    const frameOf = (written) => {
      const frame = timeline === null ? frameIn(video, written) : frameAt(timeline, written);
      if (frame === video.frames)
        return last;
      if (frame < 0 || frame > last)
        throw new TimeProblem(`"${written}" is frame ${frame}, and the video has the frames 0 to ${last}`);
      return frame;
    };
    try {
      if (at !== void 0) {
        const frame = frameOf(at);
        const picture2 = await drawFrame(tc, video, frame, target, signal);
        out(`frame ${frame}`);
        out(picture2);
        return 0;
      }
      const shown = { from: from === void 0 ? 0 : frameOf(from), to: to === void 0 ? last : frameOf(to), every: 1 };
      if (shown.to < shown.from)
        throw new TimeProblem(`"--from" is frame ${shown.from} and "--to" frame ${shown.to}: the part has to begin before it ends`);
      shown.every = every === void 0 ? Math.ceil((shown.to - shown.from + 1) / USUAL_TILES) : Number(every);
      const count2 = countOf(shown);
      if (count2 > MAX_SHOWN)
        throw new TimeProblem(`that is ${count2} frames, and ${MAX_SHEETS2} sheets have room for ${MAX_SHOWN}: take fewer with --every, --from or --to`);
      const sheets = await drawSheets(tc, video, shown, target, signal);
      out(`every ${shown.every === 1 ? "" : `${ordinal(shown.every)} `}frame, ${shown.from} to ${shown.to}`);
      for (const path2 of sheets)
        out(path2);
      return 0;
    } catch (error) {
      if (!(error instanceof TimeProblem) && !signal.aborted)
        throw error;
      out(error instanceof TimeProblem ? error.message : "stopped: no sheet was written");
      return 2;
    }
  });
}
async function serve(args, flags, out, run2) {
  let port;
  if (flags.port !== void 0) {
    port = /^\d{1,5}$/.test(flags.port) ? Number(flags.port) : Number.NaN;
    if (!(port <= 65535))
      throw new UsageError(`"--port" takes a number from 0 to 65535, not "${flags.port}"`);
  }
  const session = await Session.open(args[0], toolchain(flags), { engine: ENGINE_VERSION });
  const folders = assetFolders();
  const server = await startServer({ session, port, watch: flags["no-watch"] !== true, ...folders });
  try {
    out(`serving ${basename6(session.entry)} at ${server.url}`);
    if (!existsSync5(join13(folders.editorDir, "index.html")))
      out("the editor is not built: this address serves the project's state and media, and no page");
    await interruptible(run2.signal, aborted);
  } finally {
    await server.close();
  }
  return 0;
}
var COMMANDS = {
  check: { options: ["fix", "json"], args: [1, 1], takes: "one file", run: check },
  fmt: { options: ["write", "check"], args: [1, 1], takes: "one file", run: fmt },
  explain: { options: [], args: [1, 2], takes: "a code, or a file and a time", run: explain },
  compile: { options: ["out"], args: [1, 1], takes: "one file", run: compileFile },
  board: { options: ["out", "headed", "browser"], args: [1, 1], takes: "one file", run: board },
  render: { options: ["out", "headed", "allow-software", "browser", "raw"], args: [1, 1], takes: "one file", run: render },
  sheet: { options: ["every", "from", "to", "at", "out"], args: [1, 1], takes: "one file", run: sheet },
  serve: { options: ["port", "no-watch"], args: [1, 1], takes: "one file", run: serve }
};
var takesValue = (name2) => OPTIONS[name2].type === "string";
function readArgs(argv) {
  const { tokens } = parseArgs({ args: argv, options: OPTIONS, allowPositionals: true, strict: false, tokens: true });
  const args = [];
  const flags = {};
  const typed = /* @__PURE__ */ new Map();
  for (const token of tokens) {
    if (token.kind === "positional")
      args.push(token.value);
    if (token.kind !== "option")
      continue;
    if (!Object.hasOwn(OPTIONS, token.name))
      throw new UsageError(`unknown option "${token.rawName}"`);
    const name2 = token.name;
    typed.set(name2, token.rawName);
    if (takesValue(name2)) {
      if (typeof token.value !== "string" || !token.inlineValue && token.value.startsWith("-"))
        throw new UsageError(`"${token.rawName}" needs a value`);
      flags[name2] = token.value;
    } else {
      if (token.value !== void 0)
        throw new UsageError(`"${token.rawName}" takes no value`);
      flags[name2] = true;
    }
  }
  return { args, flags, typed };
}
async function dispatch(argv, out, run2) {
  const { args, flags, typed } = readArgs(argv);
  const name2 = args[0];
  if (flags.help || name2 === "help") {
    for (const line of USAGE)
      out(line);
    return 0;
  }
  if (name2 === void 0)
    throw new UsageError("");
  const command = Object.hasOwn(COMMANDS, name2) ? COMMANDS[name2] : void 0;
  if (command === void 0)
    throw new UsageError(`unknown command "${name2}"`);
  for (const [option, raw] of typed) {
    if (option !== "data" && !command.options.includes(option))
      throw new UsageError(`"${raw}" is not an option of "vs ${name2}"`);
  }
  const rest = args.slice(1);
  if (rest.length < command.args[0] || rest.length > command.args[1])
    throw new UsageError(`"vs ${name2}" takes ${command.takes}`);
  return command.run(rest, flags, out, run2);
}
var EXITS = { X006: 1, X103: 1, X201: 3, X202: 3, X203: 3, X206: 1 };
function print2(line) {
  process.stdout.write(`${line}
`);
}
async function main(argv, out = print2, run2 = {}) {
  try {
    return await dispatch(argv, out, run2);
  } catch (error) {
    if (error instanceof UsageError) {
      if (error.message !== "")
        out(error.message);
      for (const line of USAGE)
        out(line);
      return 2;
    }
    out(error instanceof VsError ? error.message : `vs: ${error instanceof Error ? error.message : String(error)}`);
    return error instanceof VsError ? EXITS[error.code] ?? 2 : 2;
  }
}
function isProgram() {
  const script = process.argv[1];
  if (script === void 0)
    return false;
  try {
    const run2 = realpathSync.native(script);
    const self = realpathSync.native(fileURLToPath2(import.meta.url));
    if (!/^(cli|vs)(\.[cm]?[jt]s)?$/.test(basename6(self)))
      return false;
    return process.platform === "win32" ? run2.toLowerCase() === self.toLowerCase() : run2 === self;
  } catch {
    return false;
  }
}
if (isProgram()) {
  process.stdout.on("error", (error) => {
    if (error.code !== "EPIPE")
      throw error;
  });
  void main(process.argv.slice(2)).then((code) => {
    process.exitCode = code;
  });
}
export {
  main
};
