import { createRequire as createRequireOfBundle } from "node:module";
const require = createRequireOfBundle(import.meta.url);
import {
  BUNDLED_FONTS
} from "./chunk-YA3WLFMC.mjs";
import {
  __commonJS,
  __require,
  __toESM
} from "./chunk-K43TCBV3.mjs";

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

// packages/engine/dist/version.js
var ENGINE_VERSION = "0.0.7";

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

// packages/lang/dist/timeline/easing.js
var bezier = (x1, y1, x2, y2) => ({ kind: "bezier", p: [x1, y1, x2, y2] });
var spring = (mass, stiffness, damping) => ({ kind: "spring", mass, stiffness, damping });
var DEFAULT_EASE = "pro";
var EASE_FUNCTIONS = {
  spring: "spring(DAMPING)",
  bezier: "bezier(X1, Y1, X2, Y2)",
  steps: "steps(N)"
};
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
    const settle3 = Math.log(1e3) / (zeta * w0);
    const t2 = u * settle3;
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
    case "steps":
      return Math.floor(u * spec.n + 1e-9) / spec.n;
    case "fn":
      return spec.name === "bounce" ? evalBounce(u) : (1 - Math.exp(-5 * u)) / (1 - Math.exp(-5));
  }
}

// packages/lang/dist/timeline/noise.js
function chance(seed, place3) {
  let h = Math.imul(seed ^ 1540483477, 2654435761) ^ Math.imul(place3 ^ 625341585, 2246822519);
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
function restValue(track, from, to, fallback) {
  const { keys = [], curve } = track ?? {};
  const last = keys[keys.length - 1];
  if (last === void 0)
    return fallback;
  const stands = /* @__PURE__ */ new Map();
  const stand = (v, start, end) => {
    const time2 = Math.min(end, to) - Math.max(start, from);
    if (time2 > 0)
      stands.set(v, (stands.get(v) ?? 0) + time2);
  };
  stand(keys[0].v, -Infinity, keys[0].f);
  for (let i = 1; i < keys.length; i++) {
    const [a, b] = [keys[i - 1], keys[i]];
    if (a.v === b.v || b.ease?.kind === "hold")
      stand(a.v, a.f, b.f);
  }
  stand(last.v, last.f, Infinity);
  let [rest, longest] = [last.v, 0];
  for (const [v, time2] of stands)
    if (time2 >= longest)
      [rest, longest] = [v, time2];
  return curve === void 0 ? rest : along(curve.at, curve.v, rest);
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
  const hi = nextKey(keys, f);
  const a = keys[hi - 1];
  const b = keys[hi];
  return a.v + (b.v - a.v) * wayBetween(a, b, f);
}
function nextKey(keys, f) {
  let lo = 0;
  let hi = keys.length - 1;
  while (hi - lo > 1) {
    const mid = lo + hi >> 1;
    if (keys[mid].f <= f)
      lo = mid;
    else
      hi = mid;
  }
  return hi;
}
function wayBetween(a, b, f) {
  if (b.ease?.kind === "hold")
    return 0;
  const u = (f - a.f) / (b.f - a.f);
  return b.ease ? evalEase(b.ease, u) : u;
}
function evalTrackFrom(track, t, frame, fallback) {
  const keys = track?.keys;
  if (!keys || keys.length < 2 || !(t !== frame))
    return evalTrack(track, t, fallback);
  const isStep = (i) => {
    const k = keys[i];
    const before2 = keys[i - 1];
    return k.f === before2.f || k.ease?.kind === "hold" && k.v !== before2.v;
  };
  const inSteps = (i) => keys[i].ease?.kind === "steps";
  if (t < frame) {
    for (let i = keys.length - 1; i >= 1; i--) {
      const f = keys[i].f;
      if (f <= t)
        break;
      if (f > frame) {
        const from = keys[i - 1];
        if (inSteps(i) && from.f <= frame) {
          const here2 = valueOf(keys, frame);
          if (from.f <= t || here2 !== from.v)
            return finished(track, here2, t);
        }
      } else if (isStep(i) || inSteps(i))
        return evalTrack(track, f, fallback);
    }
    return evalTrack(track, t, fallback);
  }
  for (let i = 1; i < keys.length; i++) {
    const f = keys[i].f;
    const from = keys[i - 1];
    if (inSteps(i) && f > frame && from.f < t)
      return finished(track, from.f <= frame ? valueOf(keys, frame) : from.v, t);
    if (f > t)
      break;
    if (f > frame && isStep(i))
      return finished(track, keys[i - 1].v, f);
  }
  return evalTrack(track, t, fallback);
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
var focalOf = (tl) => tl.camera.lens * tl.width / 36;
function poseOf(tl, t, at, from) {
  const value2 = (track, fallback) => evalTrackFrom(track, at, from, fallback);
  const look2 = [value2(t.lookX, tl.width / 2), value2(t.lookY, tl.height / 2), value2(t.lookZ, 0)];
  const zoom = clamp(value2(t.zoom, 1), MIN_ZOOM, MAX_ZOOM);
  const yaw = value2(t.yaw, 0) * RAD2;
  const pitch = clamp(value2(t.pitch, 0), -MAX_PITCH, MAX_PITCH) * RAD2;
  const roll = value2(t.roll, 0) * RAD2;
  const f = focalOf(tl);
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

// packages/lang/dist/timeline/picture.js
var isPanel = (layer) => layer.kind === "group" && layer.shape !== null;
function pictureKind(layer, masks) {
  if (layer.kind !== "group")
    return null;
  if (isPanel(layer) || layer.flat || layer.mask !== null)
    return "flat";
  const { effects, blend, tracks } = layer;
  return effects.length > 0 || tracks.blur !== void 0 || tracks.dBlur !== void 0 || blend !== "normal" || masks.has(layer.id) ? "seen" : null;
}
var MAX_PARENT_DEPTH = 64;
function around(layer, byId, is) {
  let cur = layer.parent === null ? void 0 : byId.get(layer.parent);
  for (let i = 0; cur && i < MAX_PARENT_DEPTH; i++) {
    if (is(cur))
      return cur;
    cur = cur.parent === null ? void 0 : byId.get(cur.parent);
  }
  return null;
}
var masksOf = (layers) => new Set(layers.flatMap((layer) => layer.mask === null ? [] : [layer.mask.layer]));
var NEAR2 = 1;
var FAR2 = 1e6;
var viewBefore = ({ x, y, distance }) => translation(-x, -y, distance);
function cameraBefore({ x, y, distance: f }, width, height) {
  const a = (FAR2 + NEAR2) / (FAR2 - NEAR2);
  const b = -2 * FAR2 * NEAR2 / (FAR2 - NEAR2);
  return [2 * f / width, 0, 0, 0, 0, -2 * f / height, 0, 0, 2 * x / width - 1, 1 - 2 * y / height, a, 1, -f, f, a * f + b, f];
}
var clean = (v) => Math.round(v * 1e9) / 1e9 + 0;
function planeSeen(world, view, turn3, focal) {
  const at = [world[12], world[13], world[14]];
  const long = Math.max(Math.hypot(world[0], world[1], world[2]), Math.hypot(world[4], world[5], world[6]));
  const size2 = long > 0 && Number.isFinite(long) ? long : 1;
  const distance = view[2] * at[0] + view[6] * at[1] + view[10] * at[2] + view[14];
  const deep = distance > NEAR2 && Number.isFinite(distance) ? distance / focal : 1;
  const axes2 = [view[0], view[4], view[8], 0, view[1], view[5], view[9], 0, view[2], view[6], view[10], 0, 0, 0, 0, 1];
  const facing = turn3 === 0 ? axes2 : multiply(axes2, rotationZ(turn3));
  const plane = multiply(translation(...at), multiply(facing, scaling(size2, size2, deep)));
  const turnedBack = [
    facing[0] / size2,
    facing[4] / size2,
    facing[8] / deep,
    0,
    facing[1] / size2,
    facing[5] / size2,
    facing[9] / deep,
    0,
    facing[2] / size2,
    facing[6] / size2,
    facing[10] / deep,
    0,
    0,
    0,
    0,
    1
  ];
  const turned2 = [...world];
  turned2[12] = turned2[13] = turned2[14] = 0;
  const back = multiply(turnedBack, translation(-at[0], -at[1], -at[2]));
  const from = (i) => -(view[4 * i] * view[12] + view[4 * i + 1] * view[13] + view[4 * i + 2] * view[14]);
  const eye = transformPoint(back, [from(0), from(1), from(2)]);
  return { plane, back, eye: [eye[0], eye[1]], inside: multiply(turnedBack, turned2).map(clean) };
}
var THIN = 1e-6;
var isThin = (b) => !(b.w > THIN && b.h > THIN);
function pictureWith(group, { fill, stroke }, size2, cameras, box) {
  const width = Math.max(1, size2.width);
  const height = Math.max(1, size2.height);
  const seen = (camera) => cameraBefore(camera, width, height);
  const viewProj = seen(cameras.at);
  const picture = {
    width,
    height,
    layers: [],
    clip: null,
    edge: null,
    effects: [],
    holdsMotion: false,
    camera: { viewProj, open: seen(cameras.open), close: seen(cameras.close), rest: viewProj }
  };
  if (box === null)
    return picture;
  if (group.clip)
    picture.clip = box;
  if (stroke !== null && stroke.width > 0)
    picture.edge = { ...box, stroke };
  if (fill === null)
    return picture;
  const { at } = box;
  const stretched = (b) => {
    const m = translation(b.x, b.y, 0);
    return !isThin(at) && (b.w !== at.w || b.h !== at.h) ? multiply(m, scaling(b.w / at.w, b.h / at.h, 1)) : m;
  };
  picture.layers.push({
    // One that is cut to the box is filled to all sides, for an edge that is cut twice shows what is behind it.
    id: group.id,
    kind: group.clip ? "backdrop" : "shape",
    opacity: 1,
    blend: "normal",
    shape: group.clip ? null : { kind: "rect", w: at.w, h: at.h, radius: at.radius },
    fill,
    paintBox: null,
    stroke: null,
    trim: null,
    source: null,
    picture: null,
    effects: [],
    blur: 0,
    defocus: null,
    mask: null,
    width: at.w,
    height: at.h,
    ax: group.anchorX,
    ay: group.anchorY,
    model: stretched(at),
    open: stretched(box.open),
    close: stretched(box.close),
    fixed: false,
    depth: 1e9
  });
  return picture;
}
var STILL = 1e-4;
var isStill = (a, b) => a.every((v, i) => Math.abs(v - b[i]) <= STILL);
function allOf({ layers }) {
  const all = /* @__PURE__ */ new Set();
  const add2 = (layer) => {
    if (all.has(layer))
      return;
    all.add(layer);
    if (layer.mask !== null)
      add2(layer.mask.layer);
  };
  layers.forEach(add2);
  return all;
}
function onto(viewProj, plane, { width, height, camera }) {
  const m = multiply(viewProj, plane);
  const [a, b, c, d, e, f, g, h, i] = [m[0], m[4], m[12], m[1], m[5], m[13], m[3], m[7], m[15]];
  const det = a * (e * i - f * h) - b * (d * i - f * g) + c * (d * h - e * g);
  const u = [(e * i - f * h) / det, (c * h - b * i) / det, (b * f - c * e) / det];
  const v = [(f * g - d * i) / det, (a * i - c * g) / det, (c * d - a * f) / det];
  const far = [(d * h - e * g) / det, (b * g - a * h) / det, (a * e - b * d) / det];
  const distance = camera.viewProj[15];
  const column = (k) => [distance * (2 * u[k] / width - far[k]), distance * (far[k] - 2 * v[k] / height), 0, distance * far[k]];
  const out = [...column(0), ...column(1), 0, 0, distance / i, 0, ...column(2)];
  return i > 0 && out.every(Number.isFinite) ? out : null;
}
var liesInPlane = ({ model, open: open5, close }) => [model, open5, close].every((m) => [m[2], m[6], m[14]].every((z) => Math.abs(z) < 1e-9));
var flattened = (m) => [...m.slice(0, 8), 0, 0, 1, 0, ...m.slice(12)];
function settle(picture, asSeen) {
  for (const layer of allOf(picture)) {
    const inner = layer.picture;
    if (inner === null)
      continue;
    if (asSeen.has(inner)) {
      const things = [...allOf(inner)];
      if (things.every(liesInPlane)) {
        const { width, height } = inner;
        const still = cameraBefore({ x: width / 2, y: height / 2, distance: inner.camera.viewProj[15] }, width, height);
        inner.camera = { viewProj: still, open: still, close: still, rest: still };
        for (const thing of things)
          [thing.model, thing.open, thing.close] = [flattened(thing.model), flattened(thing.open), flattened(thing.close)];
      }
      holdMotion(picture, layer, inner, things);
    }
    settle(inner, asSeen);
  }
}
function holdMotion({ camera }, group, inner, things) {
  const { viewProj, open: open5, close } = group.fixed ? { viewProj: camera.rest, open: camera.rest, close: camera.rest } : camera;
  if (isStill(group.open, group.close) && isStill(open5, close))
    return;
  if (isStill(inner.camera.open, inner.camera.close) && things.every((thing) => isStill(thing.open, thing.close)))
    return;
  const way = onto(viewProj, group.model, inner);
  if (way === null)
    return;
  const at = multiply(way, viewProj);
  inner.camera = { viewProj: at, open: multiply(way, open5), close: multiply(way, close), rest: at };
  for (const thing of things) {
    thing.model = multiply(group.model, thing.model);
    thing.open = multiply(group.open, thing.open);
    thing.close = multiply(group.close, thing.close);
  }
  inner.holdsMotion = true;
}
function coveredBy(items, { x, y, distance }, whole) {
  if (items.length === 0)
    return null;
  let [left, top, right, bottom] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const { model, width, height, reach } of items) {
    for (const [u, v] of [[-reach, -reach], [width + reach, -reach], [width + reach, height + reach], [-reach, height + reach]]) {
      const p = transformPoint(model, [u, v, 0]);
      const ahead = distance + p[2];
      const near = distance / ahead;
      const px2 = x + (p[0] - x) * near;
      const py = y + (p[1] - y) * near;
      if (!(ahead >= NEAR2) || !Number.isFinite(px2 + py))
        return whole;
      left = Math.min(left, px2);
      right = Math.max(right, px2);
      top = Math.min(top, py);
      bottom = Math.max(bottom, py);
    }
  }
  return { x: left, y: top, w: right - left, h: bottom - top, radius: 0 };
}

// packages/lang/dist/compile/effects.js
var NOT_NEGATIVE = [0, Infinity];
var DEVIATIONS = 1.5;
var EFFECTS = {
  shadow: {
    usage: "COLOR BLUR X Y",
    nothing: "alpha(black, 0%) 0px 0px 0px",
    slots: [
      { kind: "color", what: "the colour of a shadow" },
      { kind: "length", what: "the blur of a shadow", range: NOT_NEGATIVE, rangeText: "cannot be negative" },
      { kind: "length", what: "the X of a shadow" },
      { kind: "length", what: "the Y of a shadow" }
    ],
    reach: ([blur = 0, x = 0, y = 0]) => {
      const soft = DEVIATIONS * blur;
      return { left: Math.max(0, soft - x), top: Math.max(0, soft - y), right: Math.max(0, soft + x), bottom: Math.max(0, soft + y) };
    },
    idle: (_, [color]) => color === void 0 || !(color[3] > 0)
  },
  glow: {
    usage: "R [STRENGTH] [COLOR]",
    nothing: "0px",
    slots: [
      { kind: "length", what: "the radius of a glow", range: [0, 500], rangeText: "is between 0px and 500px" },
      { kind: "percent", what: "the strength of a glow", rest: 1, range: [0, 10], rangeText: "is between 0% and 1000%" },
      { kind: "color", what: "the colour of a glow", free: true }
    ],
    reach: ([radius = 0]) => DEVIATIONS * radius,
    idle: ([radius = 0, strength2 = 0], [color]) => !(radius > 0 && strength2 > 0) || color !== void 0 && !(color[3] > 0)
  }
};
var EFFECT_KINDS = Object.keys(EFFECTS);
var isEffect = (name2) => Object.hasOwn(EFFECTS, name2);
var numbersOf = (kind) => EFFECTS[kind].slots.filter((slot) => slot.kind !== "color");
var effectTracks = (kind) => numbersOf(kind).map((_, i) => `${kind}.${i}`);
function sidesOf(reach) {
  return typeof reach === "number" ? [reach, reach, reach, reach] : [reach.left, reach.top, reach.right, reach.bottom];
}
function reachOfEffects(effects) {
  const out = [0, 0, 0, 0];
  for (const { kind, values } of effects)
    sidesOf(EFFECTS[kind].reach(values)).forEach((side2, i) => out[i] += side2);
  return out;
}

// packages/lang/dist/timeline/color.js
var toLight = (v) => v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
var fromLight = (v) => v <= 31308e-7 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055;
var clamp2 = (v) => Math.min(1, Math.max(0, v));
function toLab([r3, g, b]) {
  const l = Math.cbrt(0.4122214708 * r3 + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r3 + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r3 + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s
  ];
}
function fromLab([L, a, b]) {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s
  ];
}
function mixColor(a, b, t) {
  if (t === 0)
    return a;
  if (t === 1)
    return b;
  if (a.every((v, i) => v === b[i]))
    return a;
  const alpha2 = clamp2(a[3] + (b[3] - a[3]) * t);
  const [from, to] = [(1 - t) * a[3], t * b[3]];
  const sum = from + to;
  const share = sum > 1e-6 && from >= 0 && to >= 0 ? to / sum : t;
  const [x, y] = [a, b].map((c) => toLab([toLight(c[0]), toLight(c[1]), toLight(c[2])]));
  const [red, green, blue] = fromLab([0, 1, 2].map((i) => x[i] + (y[i] - x[i]) * share)).map((v) => clamp2(fromLight(Math.max(0, v))));
  return [red, green, blue, alpha2];
}
function meaningAt(tl, scene, frame) {
  const known = /* @__PURE__ */ new Map();
  const named2 = (name2) => {
    let c = known.get(name2);
    if (c === void 0) {
      const own2 = scene !== null && Object.hasOwn(scene.colors, name2) ? scene.colors[name2] : void 0;
      c = own2 === void 0 ? tl.palette[name2] : colorAlong(own2, frame, UNSEEN, meaning);
      known.set(name2, c);
    }
    return c;
  };
  const meaning = (color) => {
    if (Array.isArray(color))
      return color;
    const c = "name" in color ? named2(color.name) : mixColor(meaning(color.mix[0]), meaning(color.mix[1]), color.t);
    return color.alpha === 1 ? c : [c[0], c[1], c[2], c[3] * color.alpha];
  };
  return meaning;
}
function sameColor(a, b) {
  if (Array.isArray(a) || Array.isArray(b))
    return Array.isArray(a) && Array.isArray(b) && a.every((v, i) => v === b[i]);
  if (a.alpha !== b.alpha)
    return false;
  if ("name" in a || "name" in b)
    return "name" in a && "name" in b && a.name === b.name;
  return a.t === b.t && sameColor(a.mix[0], b.mix[0]) && sameColor(a.mix[1], b.mix[1]);
}
function isMove(from, to) {
  if (from === void 0 || !(to.f > from.f) || to.ease?.kind === "hold")
    return false;
  if ("c" in to)
    return "c" in from && !sameColor(from.c, to.c);
  return "v" in from && from.v !== to.v && !Object.is(from.v, to.v);
}
var UNSEEN = [0, 0, 0, 0];
function colorAlong(track, frame, fallback, meaning) {
  const keys = track?.keys;
  if (keys === void 0 || keys.length === 0)
    return meaning(fallback);
  const [first2, last] = [keys[0], keys[keys.length - 1]];
  if (frame <= first2.f)
    return meaning(first2.c);
  if (frame >= last.f)
    return meaning(last.c);
  const next = nextKey(keys, frame);
  const [a, b] = [keys[next - 1], keys[next]];
  const t = wayBetween(a, b, frame);
  return t === 0 ? meaning(a.c) : mixColor(meaning(a.c), meaning(b.c), t);
}
function resolveColor(tl, scene, color, frame) {
  return meaningAt(tl, scene, frame)(color);
}

// packages/lang/dist/timeline/look.js
function lookOf(layer, now, meaning) {
  const { tracks, colors, fill, stroke } = layer;
  const color = (name2, still) => colorAlong(colors[name2], now, still, meaning);
  const number2 = (name2, still) => evalTrack(tracks[name2], now, still);
  const paint3 = (p) => {
    if (p.kind === "solid")
      return { kind: "solid", color: color("fill", p.color) };
    const values = {};
    for (const name2 in p.values)
      values[name2] = number2(`fill.${name2}`, p.values[name2]);
    return { kind: p.kind, stops: p.stops.map((s, i) => ({ at: number2(`fill.at.${i}`, s.at), color: color(`fill.${i}`, s.color) })), values };
  };
  return {
    fill: fill && paint3(fill),
    stroke: stroke && { ...stroke, color: color("stroke", stroke.color), width: number2("strokeWidth", stroke.width) }
  };
}

// packages/lang/dist/timeline/order.js
var ON = 1e-4;
var SAME_DEPTH = 1e-6;
var NEAR3 = 1;
var FRONT = 1;
var BEHIND = 2;
var ON_PLANE = 3;
var ACROSS = 4;
function describe(item, view) {
  const vm = multiply(view, item.model);
  const { width: w, height: h, depth, order: order2 } = item;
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
  const r3 = item.reach;
  if (Number.isFinite(r3) && Number.isFinite(w) && Number.isFinite(h)) {
    const reach = r3 > 0 ? [transformPoint(vm, [-r3, -r3, 0]), transformPoint(vm, [w + r3, -r3, 0]), transformPoint(vm, [w + r3, h + r3, 0]), transformPoint(vm, [-r3, h + r3, 0])] : corners;
    let left = Infinity;
    let top = Infinity;
    let right = -Infinity;
    let bottom = -Infinity;
    let seen = true;
    for (const c of reach) {
      if (!(c[2] >= NEAR3)) {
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
  return { corners, pos, normal, bounds, depth, order: order2 };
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
  const take = (pattern) => {
    pattern.lastIndex = pos;
    const text2 = pattern.exec(d)?.[0] ?? "";
    pos += text2.length;
    return text2;
  };
  let cmd = "";
  let written2 = "";
  let cx = 0;
  let cy = 0;
  let startX = 0;
  let startY = 0;
  let lastCtrlX = 0;
  let lastCtrlY = 0;
  let lastKind = "";
  if (d.trim() === "")
    return stop(0, "there is no path data");
  take(/\s*/y);
  if (d[pos] !== "M" && d[pos] !== "m")
    return stop(pos, 'path data starts with "M"');
  for (; ; ) {
    take(SEPARATOR);
    if (pos === d.length)
      return { segs: out, problem: null };
    const next = String.fromCodePoint(d.codePointAt(pos));
    if (ARGS.has(next.toUpperCase())) {
      cmd = written2 = next;
      pos++;
    } else if (!/[-+.\d]/.test(next))
      return stop(pos, `"${next}" is not a command`);
    else if (cmd === "")
      return stop(pos, "a command is missing before this number");
    const upper = cmd.toUpperCase();
    const count = ARGS.get(upper);
    const rel = cmd !== upper;
    if (count === 0) {
      out.push({ kind: "Z" });
      cx = startX;
      cy = startY;
      lastKind = "Z";
      cmd = "";
      continue;
    }
    const a = [];
    while (a.length < count) {
      take(SEPARATOR);
      const at = pos;
      const flag = upper === "A" && (a.length === 3 || a.length === 4);
      const text2 = take(flag ? /[01]/y : NUMBER);
      if (text2 === "") {
        if (flag && at < d.length)
          return stop(at, `an arc's fourth and fifth values are flags, "0" or "1"`);
        return stop(at, count === 1 ? `"${written2}" takes a number, and it is missing here` : `"${written2}" takes ${count} numbers at a time, and one is missing here`);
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
  const add2 = (x, y) => {
    minX = Math.min(minX, x);
    minY = Math.min(minY, y);
    maxX = Math.max(maxX, x);
    maxY = Math.max(maxY, y);
  };
  for (const s of parsePath(d)) {
    if (s.kind === "M") {
      add2(s.x, s.y);
      cx = sx = s.x;
      cy = sy = s.y;
    } else if (s.kind === "L") {
      add2(s.x, s.y);
      cx = s.x;
      cy = s.y;
    } else if (s.kind === "C") {
      const [x0, x1] = cubicExtent(cx, s.x1, s.x2, s.x);
      const [y0, y1] = cubicExtent(cy, s.y1, s.y2, s.y);
      add2(x0, y0);
      add2(x1, y1);
      cx = s.x;
      cy = s.y;
    } else {
      cx = sx;
      cy = sy;
    }
  }
  if (![minX, minY, maxX, maxY].every(Number.isFinite))
    return { x: 0, y: 0, w: 0, h: 0 };
  const r3 = (n) => Math.round(n * 1e6) / 1e6;
  return { x: r3(minX), y: r3(minY), w: r3(maxX - minX), h: r3(maxY - minY) };
}

// packages/lang/dist/timeline/placement.js
var RAD3 = Math.PI / 180;
var MAX_PARENT_DEPTH2 = 64;
var clamp3 = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
function shapeBox(shape) {
  switch (shape.kind) {
    case "rect":
    case "ellipse":
    case "glyphs":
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
var NO_PANEL = { width: 0, height: 0 };
function resolveBox(tl, layer, at, from, panel) {
  const value2 = (track, fallback) => evalTrackFrom(track, at, from, fallback);
  const { w, h, wShare, hShare } = layer.tracks;
  const wide = (fallback) => value2(w, fallback) + (wShare === void 0 ? 0 : value2(wShare, 0) * panel.width);
  const high = (fallback) => value2(h, fallback) + (hShare === void 0 ? 0 : value2(hShare, 0) * panel.height);
  if ((layer.kind === "shape" || layer.kind === "text" || layer.kind === "group") && layer.shape) {
    let shape = layer.shape;
    if (shape.kind === "rect") {
      shape = {
        kind: "rect",
        w: wide(shape.w),
        h: high(shape.h),
        radius: value2(layer.tracks.radius, shape.radius)
      };
    } else if (shape.kind === "ellipse") {
      shape = { kind: "ellipse", w: wide(shape.w), h: high(shape.h) };
    }
    const box = shapeBox(shape);
    return { shape, width: box.w, height: box.h };
  }
  if (layer.kind === "image") {
    const src = layer.source ? tl.sources[layer.source] : void 0;
    return {
      shape: null,
      width: wide(src?.width ?? 0),
      height: high(src?.height ?? 0)
    };
  }
  return { shape: null, width: 0, height: 0 };
}
function restPosition(layer, width, height) {
  if (layer.slot !== null)
    return [0, 0];
  const { shape } = layer;
  if (shape?.kind === "line") {
    const between4 = (a, b, anchor) => Math.min(a, b) + anchor * Math.abs(b - a);
    return [between4(shape.x1, shape.x2, layer.anchorX), between4(shape.y1, shape.y2, layer.anchorY)];
  }
  return layer.parent === null ? [width / 2, height / 2] : [0, 0];
}
function placement(layer, rest, value2, panel = NO_PANEL) {
  const t = layer.tracks;
  const x = value2(t.posX, rest[0]) + value2(t.dx, 0) + (t.posXShare === void 0 ? 0 : value2(t.posXShare, 0) * panel.width);
  const y = value2(t.posY, rest[1]) + value2(t.dy, 0) + (t.posYShare === void 0 ? 0 : value2(t.posYShare, 0) * panel.height);
  let m = translation(x, y, value2(t.posZ, 0) + value2(t.dz, 0));
  const rotate = value2(t.rotate, 0) + value2(t.dRotate, 0);
  const tiltY = value2(t.tiltY, 0) + value2(t.dTiltY, 0);
  const tiltX = value2(t.tiltX, 0) + value2(t.dTiltX, 0);
  if (rotate !== 0)
    m = multiply(m, rotationZ(rotate));
  if (tiltY !== 0)
    m = multiply(m, rotationY(tiltY));
  if (tiltX !== 0)
    m = multiply(m, rotationX(tiltX));
  const scale2 = value2(t.dScale, 1);
  const sx = value2(t.scaleX, 1) * scale2;
  const sy = value2(t.scaleY, 1) * scale2;
  return sx !== 1 || sy !== 1 ? multiply(m, scaling(sx, sy, 1)) : m;
}
var isGiven = (id) => !/[/:]/.test(id);
function layerIndex(tl) {
  const byId = new Map(tl.layers.map((l) => [l.id, l]));
  const masks = masksOf(tl.layers);
  const homes = /* @__PURE__ */ new Map();
  return {
    byId,
    masks,
    origins: new Map(tl.scenes.map((s) => [s.name, s.origin])),
    steps: tl.layers.some((l) => l.step !== null),
    home: (layer) => {
      if (layer.parent === null)
        return null;
      let home = homes.get(layer);
      if (home === void 0)
        homes.set(layer, home = around(layer, byId, (group) => pictureKind(group, masks) !== null));
      return home;
    }
  };
}
function layersAt(tl, frame, { byId, origins, steps, masks, home } = layerIndex(tl), scene = sceneAt(tl, frame)) {
  const focal = focalOf(tl);
  const parentOf = (layer) => layer.parent === null ? void 0 : byId.get(layer.parent);
  const alive = (layer) => {
    let cur = layer;
    for (let i = 0; cur && i < MAX_PARENT_DEPTH2; i++) {
      if (!(frame >= cur.start && frame < cur.end))
        return false;
      cur = parentOf(cur);
    }
    return true;
  };
  const beatOf = (layer) => {
    let cur = steps ? layer : void 0;
    for (let i = 0; cur && i < MAX_PARENT_DEPTH2; i++) {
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
  const box = (layer, t, depth = 0) => resolveBox(tl, layer, clock(layer, t), clock(layer, frame), panel(layer, t, depth));
  const panel = (layer, t, depth = 0) => {
    const { posXShare, posYShare, wShare, hShare } = layer.tracks;
    if (posXShare === void 0 && posYShare === void 0 && wShare === void 0 && hShare === void 0)
      return NO_PANEL;
    const whole = depth < MAX_PARENT_DEPTH2 ? around(layer, byId, isPanel) : null;
    return whole === null ? NO_PANEL : box(whole, t, depth + 1);
  };
  const own2 = (layer, t) => {
    const [at, from] = [clock(layer, t), clock(layer, frame)];
    const value2 = (track, fallback) => track === void 0 ? fallback : evalTrackFrom(track, at, from, fallback);
    return placement(layer, restPosition(layer, tl.width, tl.height), value2, panel(layer, t));
  };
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
      return own2(layer, t);
    const { point, turned: turned2 } = spotOf(layer.slot, parentOf(layer), t);
    const slot = translation(...point);
    return multiply(turned2 === 0 ? slot : multiply(slot, rotationZ(turned2)), own2(layer, t));
  };
  const cameras = /* @__PURE__ */ new Map();
  const sceneView = (layer, t) => {
    const key = layer.fixed ? Number.NaN : t;
    let camera = cameras.get(key);
    if (camera === void 0)
      cameras.set(key, camera = layer.fixed ? cameraAtRest(tl) : cameraPose(tl, t, frame, scene));
    return camera.view;
  };
  const pointOf = (picture) => {
    if (!isPanel(picture))
      return [tl.width / 2, tl.height / 2];
    const { width, height } = box(picture, frame);
    return [picture.anchorX * width, picture.anchorY * height];
  };
  const middleOf2 = (group, t) => {
    if (!isPanel(group) || group.anchorX === 0.5 && group.anchorY === 0.5)
      return [0, 0];
    const { width, height } = box(group, t);
    return [(0.5 - group.anchorX) * width, (0.5 - group.anchorY) * height];
  };
  const before2 = (picture, t) => {
    const [px2, py] = pointOf(picture);
    const [dx, dy] = pictureKind(picture, masks) === "seen" ? seen(picture, t).eye : middleOf2(picture, t);
    return { x: px2 + dx, y: py + dy, distance: focal };
  };
  const viewIn = (picture, layer, t) => picture === null ? sceneView(layer, t) : viewBefore(before2(picture, t));
  const facing = (slot, parent, around5, view, t) => {
    const size2 = Math.hypot(around5[0], around5[1], around5[2]);
    const [x, y, z] = transformPoint(around5, spotOf(slot, parent, t).point);
    return [
      view[0] * size2,
      view[4] * size2,
      view[8] * size2,
      0,
      view[1] * size2,
      view[5] * size2,
      view[9] * size2,
      0,
      view[2] * size2,
      view[6] * size2,
      view[10] * size2,
      0,
      x,
      y,
      z,
      1
    ];
  };
  const known = /* @__PURE__ */ new Map();
  const within2 = (picture, layer, t, depth = 0) => {
    let times = known.get(picture);
    if (times === void 0)
      known.set(picture, times = /* @__PURE__ */ new Map());
    let placed2 = times.get(t);
    if (placed2 === void 0)
      times.set(t, placed2 = /* @__PURE__ */ new Map());
    let m = placed2.get(layer);
    if (m !== void 0)
      return m;
    const parent = depth < MAX_PARENT_DEPTH2 ? parentOf(layer) : void 0;
    if (parent === void 0)
      m = local(layer, t);
    else {
      const [dx, dy] = middleOf2(parent, t);
      let around5;
      if (parent !== picture)
        around5 = within2(picture, parent, t, depth + 1);
      else {
        const [px2, py] = pointOf(parent);
        around5 = translation(px2, py, 0);
        if (pictureKind(parent, masks) === "seen")
          around5 = multiply(around5, seen(parent, t).inside);
      }
      if (dx !== 0 || dy !== 0)
        around5 = multiply(around5, translation(dx, dy, 0));
      const { slot } = layer;
      if (slot === null || !("ring" in slot) || slot.face !== "camera")
        m = multiply(around5, local(layer, t));
      else if (picture !== null && pictureKind(picture, masks) === "seen") {
        const [px2, py] = pointOf(picture);
        m = multiply(translation(px2, py, 0), multiply(seen(picture, t).back, placedIn(home(picture), layer, t)));
      } else
        m = multiply(facing(slot, parent, around5, viewIn(picture, layer, t), t), own2(layer, t));
    }
    placed2.set(layer, m);
    return m;
  };
  const placedIn = (picture, layer, t) => {
    const m = within2(picture, layer, t);
    const o = picture !== null || layer.scene === null || layer.fixed ? void 0 : origins.get(layer.scene);
    return o && (o[0] !== 0 || o[1] !== 0 || o[2] !== 0) ? multiply(translation(o[0], o[1], o[2]), m) : m;
  };
  const planes = /* @__PURE__ */ new Map();
  const seen = (group, t) => {
    let times = planes.get(group);
    if (times === void 0)
      planes.set(group, times = /* @__PURE__ */ new Map());
    let plane = times.get(t);
    if (plane !== void 0)
      return plane;
    const outside = home(group);
    const { rotate, dRotate } = group.tracks;
    const turn3 = (track) => evalTrackFrom(track, clock(group, t), clock(group, frame), 0);
    const turned2 = group.slot === null ? 0 : spotOf(group.slot, parentOf(group), t).turned;
    plane = planeSeen(placedIn(outside, group, t), viewIn(outside, group, t), turn3(rotate) + turn3(dRotate) + turned2, focal);
    times.set(t, plane);
    return plane;
  };
  const world = (layer, t) => placedIn(null, layer, t);
  const inPicture = (layer, t) => pictureKind(layer, masks) === "seen" ? seen(layer, t).plane : placedIn(home(layer), layer, t);
  const opacity = (layer, inPicture2 = false) => {
    let o = 1;
    const end = inPicture2 ? home(layer) : null;
    let cur = layer;
    for (let i = 0; cur && cur !== end && i < MAX_PARENT_DEPTH2; i++) {
      const now = clock(cur, frame);
      o *= clamp3(evalTrack(cur.tracks.opacity, now, 1), 0, 1);
      if (cur.tracks.dOpacity !== void 0)
        o *= clamp3(evalTrack(cur.tracks.dOpacity, now, 1), 0, 1);
      cur = parentOf(cur);
    }
    return o;
  };
  return {
    alive,
    opacity,
    clock,
    panel,
    local,
    world,
    inPicture,
    pointOf,
    before: before2,
    stepped: (layer) => beatOf(layer) !== void 0,
    box: (layer, t = frame) => box(layer, t)
  };
}

// packages/lang/dist/timeline/soft.js
var MAX_BLUR = 200;
var BLUR_REACH = 2;
var clamp4 = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
function effectsAt(layer, now, meaning) {
  const out = [];
  for (const { kind, values, tracks, colors: written2, colorTracks, every, seed, from } of layer.effects) {
    if (now < from)
      continue;
    const slots = numbersOf(kind);
    const numbers = values.map((v, i) => clamp4(evalTrack(tracks[i], now, v), ...slots[i]?.range ?? [-Infinity, Infinity]));
    const colors = written2.map((color, i) => colorAlong(colorTracks[i], now, color, meaning));
    if (EFFECTS[kind].idle(numbers, colors))
      continue;
    out.push({ kind, values: numbers, colors, seed: every > 0 ? Math.floor(chance(seed, Math.floor(now / every + 1e-9)) * 4294967296) : seed });
  }
  return out;
}
var blurAt = ({ tracks: { blur, dBlur } }, now) => clamp4(evalTrack(blur, now, 0) + evalTrack(dBlur, now, 0), 0, MAX_BLUR);
var focusOf = (tl, scene) => (scene?.camera.dof === void 0 ? tl.camera.focus : scene.focus) ?? [];
function defocusAt(tl, frame, scene, camera, { byId }, { world, box }) {
  const strength2 = clamp4(evalTrack(cameraTracks(tl, scene).dof, frame, 0), 0, MAX_BLUR);
  if (!(strength2 > 0))
    return null;
  const distance = (of) => {
    const layer = of === null ? void 0 : byId.get(of);
    if (layer === void 0)
      return camera.distance;
    const { width, height } = box(layer);
    const d = transformPoint(camera.view, transformPoint(world(layer, frame), [(0.5 - layer.anchorX) * width, (0.5 - layer.anchorY) * height, 0]))[2];
    return Number.isFinite(d) ? d : camera.distance;
  };
  let sum = 0;
  let total = 0;
  for (const { of, weight } of focusOf(tl, scene)) {
    const w = evalTrack(weight, frame, 0);
    if (w === 0)
      continue;
    sum += w * distance(of);
    total += w;
  }
  const focus = Math.abs(total) > 1e-6 ? sum / total : camera.distance;
  return { strength: strength2, focus: Math.max(1, focus) };
}
function defocusInside({ strength: strength2, focus }, plane) {
  const deep = Math.hypot(plane[8], plane[9], plane[10]);
  const size2 = Math.hypot(plane[0], plane[1], plane[2]);
  return { strength: strength2 * deep / size2, focus: focus / deep };
}

// packages/lang/dist/timeline/recipe.js
var SHUTTER = 0.25;
var BACKDROP_DEPTH = 1e9;
var clamp5 = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
function reachOf({ shape }, { stroke }, { effects, blur }) {
  let reach = Math.max(...reachOfEffects(effects)) + BLUR_REACH * blur;
  if (stroke)
    reach += 2 * Math.abs(stroke.width);
  if (shape?.kind === "glyphs")
    reach += shape.size;
  return reach;
}
function frameRecipe(tl, frame, index = layerIndex(tl)) {
  const scene = sceneAt(tl, frame);
  const places = layersAt(tl, frame, index, scene);
  const { alive, opacity, stepped, clock, box: boxOf2, inPicture, pointOf, before: before2 } = places;
  const opacityOf = (layer) => opacity(layer, true);
  const cam = cameraPose(tl, frame, frame, scene);
  const rest = cameraAtRest(tl);
  const backdrops = [];
  const meanings = /* @__PURE__ */ new Map();
  const meaningIn = (name2) => {
    let meaning = meanings.get(name2);
    if (meaning === void 0)
      meanings.set(name2, meaning = meaningAt(tl, tl.scenes.find((s) => s.name === name2) ?? scene, frame));
    return meaning;
  };
  const byId = /* @__PURE__ */ new Map();
  const inside = /* @__PURE__ */ new Map();
  const asSeen = /* @__PURE__ */ new Set();
  const boxOn = (panel, t) => {
    const [px2, py] = pointOf(panel);
    const { shape, width, height } = boxOf2(panel, t);
    const [w, h] = [Math.max(0, width), Math.max(0, height)];
    const radius = shape?.kind === "rect" ? clamp5(shape.radius, 0, Math.min(w, h) / 2) : 0;
    return { x: px2 - panel.anchorX * w, y: py - panel.anchorY * h, w, h, radius };
  };
  tl.layers.forEach((layer, order2) => {
    if (layer.kind === "group" && pictureKind(layer, index.masks) === null || !alive(layer))
      return;
    const home = index.home(layer);
    const tr = layer.tracks;
    const now = clock(layer, frame);
    const meaning = meaningIn(layer.scene);
    const look2 = lookOf(layer, now, meaning);
    if (layer.kind === "backdrop") {
      const m = identity();
      backdrops.push({
        id: layer.id,
        kind: "backdrop",
        opacity: opacityOf(layer),
        blend: layer.blend,
        shape: null,
        fill: look2.fill,
        paintBox: null,
        stroke: null,
        trim: null,
        source: null,
        picture: null,
        effects: [],
        blur: 0,
        defocus: null,
        mask: null,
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
    const isPicture = layer.kind === "group";
    const box = isPicture && !isPanel(layer) ? { shape: null, width: tl.width, height: tl.height } : boxOf2(layer);
    const withAnchor = (t) => {
      if (isPicture) {
        const [px2, py] = pointOf(layer);
        return multiply(inPicture(layer, t), translation(-px2, -py, 0));
      }
      const b = t === frame ? box : boxOf2(layer, t);
      const dx = -layer.anchorX * b.width;
      const dy = -layer.anchorY * b.height;
      const w = inPicture(layer, t);
      let m = dx === 0 && dy === 0 ? w : multiply(w, translation(dx, dy, 0));
      const sx = box.width > THIN && b.width !== box.width ? b.width / box.width : 1;
      const sy = box.height > THIN && b.height !== box.height ? b.height / box.height : 1;
      if (sx !== 1 || sy !== 1)
        m = multiply(m, scaling(sx, sy, 1));
      return m;
    };
    const model = withAnchor(frame);
    const { width, height } = box;
    const { z, of } = layer;
    const [ax, ay] = isPicture && !isPanel(layer) ? [0.5, 0.5] : [layer.anchorX, layer.anchorY];
    const fixed = layer.fixed && home === null;
    const view = home === null ? fixed ? rest.view : cam.view : viewBefore(before2(home, frame));
    const depth = transformPoint(multiply(view, inPicture(layer, frame)), [0, 0, 0])[2];
    const blurred = layer.motionBlur && !stepped(layer);
    const draw = {
      id: layer.id,
      kind: isPicture ? "picture" : layer.kind,
      opacity: opacityOf(layer),
      blend: layer.blend,
      // A panel's shape, fill and line are in its picture.
      shape: isPicture ? null : box.shape,
      fill: isPicture ? null : look2.fill,
      paintBox: isPicture ? null : layer.paintBox,
      stroke: isPicture ? null : look2.stroke,
      trim: tr.trimStart || tr.trimEnd ? [clamp5(evalTrack(tr.trimStart, now, 0), 0, 1), clamp5(evalTrack(tr.trimEnd, now, 1), 0, 1)] : null,
      source: layer.source,
      picture: null,
      effects: effectsAt(layer, now, meaning),
      blur: blurAt(layer, now),
      defocus: null,
      mask: null,
      width,
      height,
      ax,
      ay,
      model,
      open: blurred ? withAnchor(frame - SHUTTER) : model,
      close: blurred ? withAnchor(frame + SHUTTER) : model,
      fixed,
      depth
    };
    const item = { model, width, height, ax, ay, reach: reachOf(layer, look2, draw), depth, order: order2, z, fixed, of };
    const placed2 = { layer, item, draw };
    if (isPicture) {
      const over = (of2) => {
        const at = of2(frame);
        return { at, open: blurred ? of2(frame - SHUTTER) : at, close: blurred ? of2(frame + SHUTTER) : at };
      };
      draw.picture = pictureWith(layer, look2, box, over((t) => before2(layer, t)), isPanel(layer) ? over((t) => boxOn(layer, t)) : null);
      if (pictureKind(layer, index.masks) === "seen")
        asSeen.add(draw.picture);
    }
    byId.set(layer.id, placed2);
    if (index.masks.has(layer.id))
      return;
    const others = inside.get(home);
    if (others === void 0)
      inside.set(home, [placed2]);
    else
      others.push(placed2);
  });
  const soft = defocusAt(tl, frame, scene, cam, index, places);
  const softIn = (picture2) => {
    if (picture2 === null || soft === null)
      return soft;
    if (picture2.fixed || pictureKind(picture2, index.masks) === "flat")
      return null;
    const around5 = softIn(index.home(picture2));
    return around5 && defocusInside(around5, inPicture(picture2, frame));
  };
  const finished2 = /* @__PURE__ */ new Set();
  const finish = (placed2, masked = []) => {
    const { layer, draw, item } = placed2;
    const { picture: picture2 } = draw;
    const keepsDepth = picture2 !== null && pictureKind(layer, index.masks) === "seen";
    if (soft !== null && !draw.fixed && !keepsDepth)
      draw.defocus = softIn(index.home(layer));
    if (picture2 !== null) {
      if (!finished2.has(placed2)) {
        finished2.add(placed2);
        const here2 = before2(layer, frame);
        picture2.layers.push(...inOrder(layer, viewBefore(here2)));
        if (picture2.clip === null) {
          const whole = { x: 0, y: 0, w: draw.width, h: draw.height, radius: 0 };
          const items = (inside.get(layer) ?? []).map((p) => p.item);
          const all = coveredBy(isPanel(layer) ? [...items, { ...item, model: identity(), reach: 0 }] : items, here2, whole) ?? whole;
          const [px2, py] = pointOf(layer);
          item.model = multiply(draw.model, translation(all.x, all.y, 0));
          [item.width, item.height, item.ax, item.ay] = [all.w, all.h, all.w > 0 ? (px2 - all.x) / all.w : 0, all.h > 0 ? (py - all.y) / all.h : 0];
        }
      }
      if (picture2.layers.length === 0 && picture2.edge === null)
        return false;
      const { clip } = picture2;
      if (clip !== null && [clip.at, clip.open, clip.close].every(isThin))
        return false;
    }
    const { mask } = layer;
    if (mask === null)
      return true;
    const other = byId.get(mask.layer);
    const there = other !== void 0 && other.layer !== layer && index.home(other.layer) === index.home(layer) && !masked.includes(other.layer) && finish(other, [...masked, layer]);
    if (!there)
      return mask.invert;
    draw.mask = { layer: other.draw, invert: mask.invert };
    return true;
  };
  const inOrder = (picture2, view, still = view) => {
    const placed2 = (inside.get(picture2) ?? []).filter((p) => finish(p));
    return drawOrder(placed2.map(({ item }) => item), view, still).map((i) => placed2[i].draw);
  };
  const picture = {
    width: tl.width,
    height: tl.height,
    layers: [...backdrops, ...inOrder(null, cam.view, rest.view)],
    camera: {
      viewProj: cam.viewProj,
      open: cameraPose(tl, frame - SHUTTER, frame, scene).viewProj,
      close: cameraPose(tl, frame + SHUTTER, frame, scene).viewProj,
      rest: rest.viewProj
    },
    clip: null,
    edge: null,
    effects: [],
    holdsMotion: false
  };
  settle(picture, asSeen);
  const f = finishTracks(tl, scene);
  const flash = evalTrack(f.flash, frame, 0);
  return {
    frame,
    width: tl.width,
    height: tl.height,
    glyphs: tl.glyphs,
    picture,
    next: null,
    transition: null,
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

// packages/lang/dist/timeline/differ.js
var Words = class {
  known = /* @__PURE__ */ new Map();
  numberOf(text2) {
    let number2 = this.known.get(text2);
    if (number2 === void 0)
      this.known.set(text2, number2 = this.known.size);
    return number2;
  }
};
var NONE = -1;
var GONE = -2;
var MAX_PARENT_DEPTH3 = 64;
var namesIn = (json) => [...json.matchAll(/"name":("(?:[^"\\]|\\.)*")/g)].map((match2) => JSON.parse(match2[1]));
var Version = class {
  tl;
  cuts;
  words;
  byId;
  masks;
  scenes;
  known = /* @__PURE__ */ new Map();
  /** The layers there are on each stretch, in source order. */
  there;
  /** The longest that something shows a time that has gone, in frames. */
  late;
  /** All that holds for every frame. */
  whole;
  constructor(tl, cuts, words) {
    this.tl = tl;
    this.cuts = cuts;
    this.words = words;
    const { name: _, duration: _d, tempo: _t, palette: _p, sources: _s, layers, glyphs: _g, camera: { tracks: _c, focus: _f, ...lens }, finish: _i, audio: _a, marks: _m, scenes, statements: _l, ...rest } = tl;
    this.whole = JSON.stringify([rest, lens]);
    this.byId = new Map(layers.map((layer) => [layer.id, layer]));
    this.masks = masksOf(layers);
    this.scenes = new Map(scenes.map((scene) => [scene.name, scene]));
    this.late = layers.reduce((most2, { step }) => Math.max(most2, step ?? 0), 0) + layers.reduce((most2, { echo }) => Math.max(most2, echo === null ? 0 : echo.count * echo.every), 0);
    const place3 = new Map(cuts.map((frame, i) => [frame, i]));
    this.there = cuts.map(() => []);
    const lives = /* @__PURE__ */ new Map();
    const lifeOf2 = (layer, depth = 0) => {
      let life = lives.get(layer);
      if (life !== void 0)
        return life;
      const parent = layer.parent === null || depth >= MAX_PARENT_DEPTH3 ? void 0 : this.byId.get(layer.parent);
      const around5 = parent === void 0 ? { from: -Infinity, to: Infinity } : lifeOf2(parent, depth + 1);
      life = { from: Math.max(layer.start, around5.from), to: Math.min(layer.end, around5.to) };
      lives.set(layer, life);
      return life;
    };
    for (const layer of layers) {
      const { from, to } = lifeOf2(layer);
      if (!(from < to))
        continue;
      const [first2, end] = [place3.get(from) ?? 0, place3.get(to) ?? cuts.length];
      for (let i = first2; i < end; i++)
        this.there[i].push(layer);
    }
  }
  part(still, moving2) {
    return { still: this.words.numberOf(JSON.stringify(still)), moving: moving2, moves: moving2.length === 0 ? NONE : this.words.numberOf(JSON.stringify(moving2)) };
  }
  /** What the names of colours stand for in a scene, with all those that they are made from: a colour that stays, or how it changes. */
  colorsOf(names, scene) {
    const found = /* @__PURE__ */ new Map();
    const look2 = (name2) => {
      if (found.has(name2))
        return;
      const own2 = scene !== null && Object.hasOwn(scene.colors, name2) ? scene.colors[name2] : void 0;
      const is = own2 ?? (Object.hasOwn(this.tl.palette, name2) ? this.tl.palette[name2] : void 0);
      if (is === void 0)
        return;
      found.set(name2, is);
      if (own2 !== void 0)
        namesIn(JSON.stringify(own2)).forEach(look2);
    };
    names.forEach(look2);
    const all = [...found].sort(([a], [b]) => a < b ? -1 : 1);
    return {
      still: all.map(([name2, is]) => [name2, Array.isArray(is) ? is : null]),
      moving: all.flatMap(([, is]) => Array.isArray(is) ? [] : [is])
    };
  }
  /** A layer by itself. `free` are the names of colours in one that has those of whatever scene is on. */
  layer(layer) {
    let known = this.known.get(layer);
    if (known !== void 0)
      return known;
    const { id, parent: _p, scene: inScene, of: _o, words: _w, start, end, mask, tracks, colors, effects, ...rest } = layer;
    const timed = [layer.step, layer.wipe, layer.film, layer.echo, layer.wobble].some((it) => it !== null);
    const scene = inScene === null ? void 0 : this.scenes.get(inScene);
    const source = layer.source === null ? void 0 : this.tl.sources[layer.source];
    const names = [...new Set(namesIn(JSON.stringify([rest, colors, effects])))];
    const own2 = scene === void 0 ? null : this.colorsOf(names, scene);
    const [moved, tinted] = [Object.keys(tracks).sort(), Object.keys(colors).sort()];
    const still = [
      rest,
      timed ? [start, end] : null,
      mask === null ? null : mask.invert,
      this.masks.has(id),
      moved,
      tinted,
      effects.map(({ tracks: t, colorTracks: c, ...effect3 }) => [effect3, Object.keys(t), Object.keys(c)]),
      scene?.origin,
      source && [source.width, source.height],
      own2?.still
    ];
    const moving2 = [
      ...moved.map((name2) => tracks[name2]),
      ...tinted.map((name2) => colors[name2]),
      ...effects.flatMap((effect3) => [...Object.values(effect3.tracks), ...Object.values(effect3.colorTracks)]),
      ...own2?.moving ?? []
    ];
    known = { part: this.part(still, moving2), free: own2 === null ? names : [] };
    this.known.set(layer, known);
    return known;
  }
  /** What is there from one cut to the next. */
  stretch(i) {
    const { tl } = this;
    const frame = this.cuts[i];
    const scene = sceneAt(tl, frame);
    const parts = [];
    const ties = [];
    const on = tl.scenes.filter((s) => s.start <= frame && frame < s.end);
    for (const s of on) {
      const { name: _n, intent: _i, notes: _o, start, end, camera: _c, finish: _f, colors: _p, focus: _u, ...rest } = s;
      const colors = this.colorsOf(namesIn(JSON.stringify(rest)), s);
      parts.push(this.part([rest, rest.transition === null ? null : [start, end], colors.still], colors.moving));
    }
    ties.push(on.length);
    for (const tracks of [cameraTracks(tl, scene), finishTracks(tl, scene)]) {
      const names = Object.keys(tracks).sort();
      parts.push(this.part(names, names.map((name2) => tracks[name2])));
    }
    for (const { of, weight } of focusOf(tl, scene)) {
      parts.push(this.part(null, [weight]));
      let cur = of === null ? void 0 : this.byId.get(of);
      for (let depth = 0; cur !== void 0 && depth < MAX_PARENT_DEPTH3; depth++) {
        parts.push(this.layer(cur).part);
        cur = cur.parent === null ? void 0 : this.byId.get(cur.parent);
      }
      ties.push(parts.length);
    }
    const layers = this.there[i];
    const places = new Map(layers.map((layer, k) => [layer.id, k]));
    const pieces = /* @__PURE__ */ new Map();
    const placeOf = (id) => id === null ? NONE : places.get(id) ?? GONE;
    const free = /* @__PURE__ */ new Set();
    layers.forEach((layer, k) => {
      const { part, free: names } = this.layer(layer);
      parts.push(part);
      names.forEach((name2) => free.add(name2));
      if (layer.of !== null && !pieces.has(layer.of))
        pieces.set(layer.of, k);
      ties.push(placeOf(layer.parent), placeOf(layer.mask?.layer ?? null), layer.of === null ? NONE : pieces.get(layer.of), on.findIndex((s) => s.name === layer.scene));
    });
    if (free.size > 0) {
      const colors = this.colorsOf([...free], scene);
      parts.push(this.part(colors.still, colors.moving));
    }
    return { parts, ties };
  }
};
function apart(a, b) {
  const [{ curve: curveA, moves: movesA = [] }, { curve: curveB, moves: movesB = [] }] = [a, b];
  if (JSON.stringify(curveA) !== JSON.stringify(curveB))
    return [-Infinity, Infinity];
  let [first2, last] = [Infinity, -Infinity];
  for (let i = 0; i < Math.max(movesA.length, movesB.length); i++) {
    const [one, other] = [movesA[i], movesB[i]];
    if (JSON.stringify(one) !== JSON.stringify(other))
      [first2, last] = [Math.min(first2, one?.from ?? Infinity, other?.from ?? Infinity), Infinity];
  }
  const [m, n] = [a.keys.length, b.keys.length];
  const same3 = (one, other) => JSON.stringify(one) === JSON.stringify(other);
  let head2 = 0;
  while (head2 < m && head2 < n && same3(a.keys[head2], b.keys[head2]))
    head2++;
  if (head2 < m || head2 < n) {
    let tail = 0;
    while (tail < Math.min(m, n) - head2 && same3(a.keys[m - 1 - tail], b.keys[n - 1 - tail]))
      tail++;
    const [one, other] = [a.keys[head2], b.keys[head2]];
    const jump2 = one?.ease?.kind === "hold" && other?.ease?.kind === "hold" && one.f === other.f;
    first2 = Math.min(first2, head2 === 0 ? -Infinity : jump2 ? one.f : a.keys[head2 - 1].f);
    const [lastOne, lastOther] = [a.keys[m - 1 - tail], b.keys[n - 1 - tail]];
    const reached = m - tail > head2 && n - tail > head2 && same3({ ...lastOne, ease: void 0 }, { ...lastOther, ease: void 0 });
    last = Math.max(last, reached ? lastOne.f : tail === 0 ? Infinity : a.keys[m - tail].f);
  }
  return first2 <= last ? [first2, last] : null;
}
function mayDiffer(before2, after) {
  const { duration } = after;
  const runs = [];
  const add2 = (from, to) => {
    const last = runs.at(-1);
    if (!(from < to))
      return;
    if (last !== void 0 && from <= last.to)
      last.to = Math.max(last.to, to);
    else
      runs.push({ from, to });
  };
  const starts = [before2, after].flatMap((tl) => [...tl.layers, ...tl.scenes].flatMap(({ start, end }) => [start, end]));
  const cuts = [.../* @__PURE__ */ new Set([0, before2.duration, ...starts])].filter((frame) => frame >= 0 && frame < duration).sort((a, b) => a - b);
  const words = new Words();
  const [was, is] = [new Version(before2, cuts, words), new Version(after, cuts, words)];
  if (was.whole !== is.whole) {
    add2(0, duration);
    return runs;
  }
  const late = Math.max(was.late, is.late);
  const parted = /* @__PURE__ */ new Map();
  const timesOf = (a, b) => {
    const key = `${a.moves} ${b.moves}`;
    let times = parted.get(key);
    if (times === void 0)
      parted.set(key, times = a.moving.flatMap((moving2, i) => {
        const time2 = apart(moving2, b.moving[i]);
        return time2 === null ? [] : [time2];
      }));
    return times;
  };
  cuts.forEach((from, i) => {
    const to = Math.min(cuts[i + 1] ?? duration, duration);
    if (from >= before2.duration)
      return add2(from, to);
    const [a, b] = [was.stretch(i), is.stretch(i)];
    const still = a.parts.length === b.parts.length && a.parts.every((part, k) => part.still === b.parts[k].still) && a.ties.length === b.ties.length && a.ties.every((tie, k) => tie === b.ties[k]);
    if (!still)
      return add2(from, to);
    const times = a.parts.flatMap((part, k) => part.moves === b.parts[k].moves ? [] : timesOf(part, b.parts[k]));
    const frames2 = times.map(([first2, last]) => ({ from: Math.max(from, Math.ceil(first2 - SHUTTER)), to: Math.min(to, Math.floor(last + SHUTTER + late) + 1) }));
    for (const run2 of frames2.sort((x, y) => x.from - y.from))
      add2(run2.from, run2.to);
  });
  return runs;
}

// packages/lang/dist/timeline/changes.js
var APART = 6;
var NEAR4 = 1e-5;
function looksSame(a, b, but) {
  if (Object.is(a, b))
    return true;
  if (typeof a === "number" && typeof b === "number")
    return Math.abs(a - b) <= NEAR4 * Math.max(1, Math.abs(a));
  if (typeof a !== "object" || typeof b !== "object" || a === null || b === null)
    return false;
  if (Array.isArray(a) !== Array.isArray(b))
    return false;
  const keys = Object.keys(a);
  if (keys.length !== Object.keys(b).length)
    return false;
  return keys.every((key) => key === "id" || key === "glyphs" || but?.has(key) || Object.hasOwn(b, key) && looksSame(a[key], b[key], but));
}
var tidy = (frame) => Math.round(frame * 1e6) / 1e6;
function trackLater(track, by) {
  const { moves } = track;
  return { ...track, keys: track.keys.map((key) => ({ ...key, f: tidy(key.f + by) })), ...moves && { moves: moves.map((move) => ({ ...move, from: tidy(move.from + by) })) } };
}
var tracksLater = (tracks, by) => Object.fromEntries(Object.entries(tracks).map(([name2, track]) => [name2, trackLater(track, by)]));
var effectsLater = (effects, by) => (
  // From 0 on is all along, whenever that is.
  effects.map((effect3) => ({ ...effect3, from: effect3.from === 0 ? 0 : tidy(effect3.from + by), tracks: tracksLater(effect3.tracks, by), colorTracks: tracksLater(effect3.colorTracks, by) }))
);
var layerLater = (layer, by) => ({
  ...layer,
  start: layer.start + by,
  end: layer.end + by,
  tracks: tracksLater(layer.tracks, by),
  colors: tracksLater(layer.colors, by),
  effects: effectsLater(layer.effects, by),
  film: layer.film && layer.film.map((shown) => ({ ...shown, f: tidy(shown.f + by) }))
});
var sceneLater = (scene, by) => ({
  ...scene,
  start: scene.start + by,
  end: scene.end + by,
  camera: tracksLater(scene.camera, by),
  finish: tracksLater(scene.finish, by),
  colors: tracksLater(scene.colors, by),
  effects: effectsLater(scene.effects, by),
  ...scene.focus && { focus: scene.focus.map((focus) => ({ ...focus, weight: trackLater(focus.weight, by) })) }
});
var later = (tl, by) => ({
  ...tl,
  duration: tl.duration + by,
  layers: tl.layers.map((layer) => layerLater(layer, by)),
  scenes: tl.scenes.map((scene) => sceneLater(scene, by)),
  finish: tracksLater(tl.finish, by),
  camera: { ...tl.camera, tracks: tracksLater(tl.camera.tracks, by), ...tl.camera.focus && { focus: tl.camera.focus.map((focus) => ({ ...focus, weight: trackLater(focus.weight, by) })) } }
});
function whatWas(before2, after) {
  const named2 = new Map(before2.scenes.map((scene) => [scene.name, scene]));
  const names = new Set(after.scenes.map((scene) => scene.name));
  const [gone, fresh] = [before2.scenes.filter((scene) => !names.has(scene.name)), after.scenes.filter((scene) => !named2.has(scene.name))];
  if (gone.length === fresh.length)
    fresh.forEach((scene, i) => named2.set(scene.name, gone[i]));
  return new Map(after.scenes.flatMap((scene) => {
    const was = named2.get(scene.name);
    return was === void 0 ? [] : [[scene, was]];
  }));
}
function movedScenes(before2, after) {
  return [...whatWas(before2, after)].flatMap(([{ name: name2, start, end }, was]) => start === was.start ? [] : [{ scene: name2, from: start, to: end, by: start - was.start }]);
}
var bare = (tl, only) => ({ ...tl, layers: [], scenes: [], finish: {}, camera: { lens: tl.camera.lens, tracks: {} }, ...only });
function movedAlong(before2, after, by, on) {
  const [moved, stayed] = [later(before2, by), by === 0 ? null : later(before2, 0)];
  const { from, to } = on;
  const apart3 = (a, b) => mayDiffer(bare(after, a), bare(after, b)).reduce((sum, run2) => sum + Math.max(0, Math.min(to, run2.to) - Math.max(from, run2.from)), 0);
  const nearer = (one, other, is, as) => other === void 0 || is === void 0 || apart3(as(one), as(is)) <= apart3(as(other), as(is)) ? one : other;
  const now = new Map(after.layers.map((layer) => [layer.id, layer]));
  const asLong = (layer, is, toTheEnd) => layer && {
    ...layer,
    start: Math.max(layer.start, is.start) <= from ? is.start : layer.start,
    end: toTheEnd || Math.min(layer.end, is.end) >= to ? is.end : layer.end
  };
  const layers = moved.layers.map((layer, i) => {
    const is = layer.scene === null ? now.get(layer.id) : void 0;
    if (is === void 0)
      return layer;
    const toTheEnd = before2.layers[i].end === before2.duration && is.end === after.duration;
    return nearer(asLong(layer, is, toTheEnd), asLong(stayed?.layers[i], is, toTheEnd), is, (it) => ({ layers: [it] }));
  });
  const tracks = (of, as) => Object.fromEntries(Object.entries(of(moved)).map(([name2, track]) => [name2, nearer(track, stayed === null ? void 0 : of(stayed)[name2], of(after)[name2], (it) => as({ [name2]: it }))]));
  return {
    ...moved,
    duration: after.duration,
    layers,
    camera: { ...moved.camera, tracks: tracks((tl) => tl.camera.tracks, (camera) => ({ camera: { lens: after.camera.lens, tracks: camera } })) },
    finish: tracks((tl) => tl.finish, (finish) => ({ finish }))
  };
}
function compared(before2, after) {
  const were = whatWas(before2, after);
  const cuts = [.../* @__PURE__ */ new Set([0, ...after.scenes.flatMap(({ start, end }) => [start, end])])].filter((frame) => frame < after.duration).sort((a, b) => a - b);
  const places = cuts.map((from, i) => {
    const scene = sceneAt(after, from);
    const was = scene === null ? void 0 : were.get(scene);
    return { from, to: cuts[i + 1] ?? after.duration, by: scene === null || was === void 0 ? 0 : scene.start - was.start };
  });
  const pieces = /* @__PURE__ */ new Map();
  return places.map(({ from, to, by }) => {
    let was = pieces.get(by);
    if (was === void 0) {
      const all = places.filter((place3) => place3.by === by);
      pieces.set(by, was = movedAlong(before2, after, by, { from: all[0].from, to: all.at(-1).to }));
    }
    return { from, to, was };
  });
}
function changedFrames(before2, after) {
  const { duration } = after;
  if (duration === 0)
    return [];
  if (before2.width !== after.width || before2.height !== after.height || before2.fps !== after.fps)
    return [{ from: 0, to: duration }];
  const is = later(after, 0);
  const index = layerIndex(is);
  const stretches = compared(before2, is);
  const known = new Map(stretches.map(({ was }) => [was, { may: new Uint8Array(duration), index: layerIndex(was) }]));
  for (const [was, { may }] of known)
    for (const { from, to } of mayDiffer(was, is))
      may.fill(1, from, to);
  let at = 0;
  const changed = (frame) => {
    while (frame >= stretches[at].to)
      at++;
    while (frame < stretches[at].from)
      at--;
    const { was } = stretches[at];
    const { may, index: wasIndex } = known.get(was);
    return may[frame] === 1 && !looksSame(frameRecipe(was, frame, wasIndex), frameRecipe(is, frame, index));
  };
  const out = [];
  for (let frame = 0; frame < duration; ) {
    const last = out.at(-1);
    if (last !== void 0 && frame - last.to < APART) {
      let far = Math.min(last.to + APART, duration) - 1;
      while (far >= frame && !changed(far))
        far--;
      if (far >= frame)
        last.to = far + 1;
      frame = far >= frame ? far + 1 : last.to + APART;
    } else {
      if (changed(frame))
        out.push({ from: frame, to: frame + 1 });
      frame++;
    }
  }
  return out;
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
  "E214",
  // a calculation without a result
  "E215",
  // two paints that cannot turn into each other
  "E216",
  // `count` in a text without `{}`
  "E217",
  // a drawing that cannot be read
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
  "E306",
  // a part that uses itself
  "E307",
  // a file that cannot be included
  "E308",
  // nothing before this
  "E309",
  // a place that cannot be reached by name
  "E310",
  // no room for a transition
  "W401",
  // unused let, image, part or palette colour
  "W404",
  // no scenes
  "W405",
  // file not found
  "W406",
  // character not in the font
  "W407",
  // right-to-left text
  "W408",
  // `blur on` or `blur off`
  "W409",
  // an entrance and an exit that had to be shortened
  "W410",
  // parts of a drawing that are left out
  "W501",
  // a text that is gone before it can be read
  "W502",
  // more colours than expected
  "W503",
  // more fonts than expected
  "W504",
  // a text too close in colour to what is behind it
  "W505",
  // a text too close to the edge
  "W506"
  // a longer standstill than expected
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
    file: span.file ?? file,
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
  const at = span.written === void 0 ? span : span.written;
  if (!found.safe || at === null || at.file !== span.file)
    return { suggestion: found.suggestion };
  const { line, col, endLine, endCol } = at;
  return { suggestion: found.suggestion, fix: { line, col, endLine, endCol, text: text2 } };
}
function formatDiagnostic(d) {
  let out = `${d.code} ${d.file}:${d.line}:${d.col} ${d.message}`;
  if (d.suggestion !== void 0)
    out += ` \u2192 did you mean "${d.suggestion}"?`;
  if (d.fix !== void 0)
    out += ` fix: ${d.fix.line}:${d.fix.col}-${d.fix.endLine}:${d.fix.endCol}=${JSON.stringify(d.fix.text)}`;
  return out;
}

// packages/lang/dist/syntax/ast.js
var isHeader = (s) => "body" in s;

// packages/lang/dist/syntax/lexer.js
var MAX_NUMBER2 = 1e9;
var tooLarge = (n) => Math.abs(n) > MAX_NUMBER2;
var UNITS = /* @__PURE__ */ new Set(["%", "px", "deg", "db", "s", "ms", "f", "b", "bar", "fps"]);
var PUNCT = ":,=()+-*/<>";
var PAIRS = /* @__PURE__ */ new Set(["->", "<=", ">=", "==", "!="]);
var isDigit = (c) => c !== void 0 && c >= "0" && c <= "9";
var isLetter = (c) => c !== void 0 && (c >= "a" && c <= "z" || c >= "A" && c <= "Z");
var isNameStart = (c) => isLetter(c) || c === "_";
var isNameChar = (c) => isNameStart(c) || isDigit(c);
var isSpace = (c) => c === " " || c === "	";
function commentText(line, hash2) {
  const rest = line.slice(hash2 + 1);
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
var place = (line, from, to, file) => file === void 0 ? { line, col: from + 1, endLine: line, endCol: to + 1 } : { line, col: from + 1, endLine: line, endCol: to + 1, file };
function lexLine(line, from, lineNo, report, out, file) {
  const len = line.length;
  let i = from;
  let start = i;
  const span = (end) => place(lineNo, start, end, file);
  const stop = (code, end, message) => {
    report(code, span(end), message);
    out.push({ kind: "error", text: line.slice(start, end), span: span(end) });
  };
  while (i < len) {
    const c = line[i];
    if (isSpace(c)) {
      i++;
      continue;
    }
    start = i;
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
            report("E101", place(lineNo, j, j + 2, file), `unknown escape "\\${escaped}" in a string: write "\\\\" for a backslash (the escapes are \\" \\\\ \\n)`);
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
      while (line[j] === "." && isNameChar(line[j + 1])) {
        j += 2;
        while (isNameChar(line[j]))
          j++;
      }
      const name2 = line.slice(i, j);
      out.push({ kind: "ident", name: name2, text: name2, span: span(j) });
      i = j;
      continue;
    }
    if (c === "$" && isNameStart(line[i + 1])) {
      let j = i + 2;
      while (isNameChar(line[j]))
        j++;
      out.push({ kind: "var", name: line.slice(i + 1, j), text: line.slice(i, j), span: span(j) });
      i = j;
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
        return stop("E204", k, `unknown unit "${unit}" (the units are % px deg db s ms f b bar fps)`);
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
    const next = line[i + 1];
    if ((next === "=" || next === ">") && PAIRS.has(c + next)) {
      out.push({ kind: "punct", text: c + next, span: span(i + 2) });
      i += 2;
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
function lex(text2, report, file) {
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
    const at = (from, to) => place(lineNo, from, to, file);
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
    lexLine(line, i, lineNo, report, out, file);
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
var join = (a, b) => {
  const { line, col, file } = a;
  const { endLine, endCol } = b;
  return file === void 0 ? { line, col, endLine, endCol } : { line, col, endLine, endCol, file };
};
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
  /** `included` says that this is not the main file, and that every place in it has to say which it is in. */
  constructor(text2, fileName, included) {
    this.fileName = fileName;
    this.tokens = lex(text2, this.report, included ? fileName : void 0);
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
        this.strayHash(t, isHeader(stmt));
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
  /** The same for a header that is nothing without the lines under it. */
  needColon(what2) {
    if (!isPunct(this.tok, ":"))
      this.expected(what2);
    this.blockColon();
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
  let best2;
  let bestDistance = Math.min(word.length <= 4 ? 1 : 2, word.length - 1) + 1;
  for (const candidate of candidates) {
    if (Math.abs(candidate.length - word.length) > bestDistance)
      continue;
    const d = editDistance(word, candidate);
    if (d < bestDistance || d === bestDistance && best2 !== void 0 && candidate.startsWith(word) && !best2.startsWith(word)) {
      best2 = candidate;
      bestDistance = d;
    }
  }
  return best2;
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
  const same3 = names.filter((name2) => name2.toLowerCase() === lower);
  if (same3.length > 0)
    return { suggestion: same3[0], safe: same3.length === 1 };
  const suggestion = nearest(word, names);
  if (suggestion === void 0)
    return void 0;
  const slips = names.filter((name2) => Math.abs(name2.length - word.length) <= 1 && (swapped(word, name2) || editDistance(word, name2) === 1));
  return { suggestion, safe: slips.length === 1 && slips[0] === suggestion && !differInKind(word, suggestion) };
}

// packages/lang/dist/syntax/parse/expressions.js
var RESERVED = /* @__PURE__ */ new Set(["at", "for", "over", "ease"]);
var FUNCTION_NAMES = ["min", "max", "clamp", "abs", "round", "floor", "ceil", "mod", "sin", "cos", "if", "mix", "pick", "rand", "pad", "alpha"];
var CALLED = [...FUNCTION_NAMES, "linear", "radial"];
var MAX_NESTING = 32;
var MAX_PARTS = 1e3;
var COMPARISONS = /* @__PURE__ */ new Set(["<", ">", "<=", ">=", "==", "!="]);
var OPERATORS = /* @__PURE__ */ new Set(["+", "-", "*", "/", ...COMPARISONS]);
var isHexColor = (digits) => /^[0-9a-fA-F]+$/.test(digits) && (digits.length === 3 || digits.length === 6 || digits.length === 8);
var num = (t) => ({ kind: "num", value: t.value, unit: t.unit, span: t.span });
var unsigned = (t) => ({ kind: "num", value: Math.abs(t.value), unit: t.unit, span: { ...t.span, col: t.span.col + 1 } });
var isOperator = (t) => t.kind === "punct" && OPERATORS.has(t.text);
var isValue = (node2) => "kind" in node2 && node2.kind !== "var";
var Expressions = class extends Cursor {
  /** Whether something in the file has to be worked out before it can be compiled. */
  live = false;
  /** How many brackets are open, and how much the line holds so far. Both start again with each line, as a line that is abandoned closes nothing. */
  nesting = 0;
  parts = 0;
  countedLine = 0;
  /** True when the value at the cursor has to be worked out: brackets, a function or a variable. A gradient is written like a function and is a value. */
  computes() {
    const t = this.tok;
    return t.kind === "var" || isPunct(t, "(") || t.kind === "ident" && this.isCall(t);
  }
  /** A name with its bracket right behind it. With a space between them they are two values: `pos lift (2px + 3px)`. */
  isCall(t) {
    const next = this.peek(1);
    return isPunct(next, "(") && next.span.col === t.span.endCol && !RESERVED.has(t.name);
  }
  /** The value at the cursor, which `computes`. Brackets around one plain value say nothing, and leave it as it is. */
  computed(what2) {
    const first2 = this.tok;
    this.enter(first2);
    const node2 = this.primary(what2);
    this.leave();
    if (isValue(node2))
      return node2;
    this.live = true;
    return { kind: "expr", node: node2, span: join(first2.span, this.prevSpan()) };
  }
  /** The value at the cursor, between brackets that are open already: those of a part. Operators are read. */
  inBrackets(what2) {
    const first2 = this.tok;
    this.enter(first2);
    const node2 = this.comparison(what2);
    this.leave();
    if (isValue(node2))
      return node2;
    this.live = true;
    return { kind: "expr", node: node2, span: join(first2.span, this.prevSpan()) };
  }
  // ---- the grammar, loosest first ----
  /** `SUM [< > <= >= == != SUM]`. */
  comparison(what2) {
    const a = this.sum(what2);
    const t = this.tok;
    if (isPunct(t, "=")) {
      this.fail(t.span, 'to ask whether two things are the same, write "=="', "E110", { suggestion: "==", fix: { ...t.span, text: "==" } });
    }
    if (t.kind !== "punct" || !COMPARISONS.has(t.text))
      return a;
    this.count(t);
    this.pos++;
    const b = this.sum(`a value after "${t.text}"`);
    if (this.tok.kind === "punct" && COMPARISONS.has(this.tok.text))
      this.fail(this.tok.span, "one comparison cannot follow another: put the first in brackets of its own");
    return { op: t.text, a, b };
  }
  sum(what2) {
    let a = this.product(what2);
    for (; ; ) {
      const t = this.tok;
      if (t.kind === "num" && t.sign !== "") {
        this.count(t);
        this.pos++;
        a = { op: t.sign, a, b: this.factors(unsigned(t)) };
      } else if (isPunct(t, "+") || isPunct(t, "-")) {
        this.count(t);
        this.pos++;
        a = { op: t.text, a, b: this.product(`a value after "${t.text}"`) };
      } else
        return a;
    }
  }
  product(what2) {
    return this.factors(this.factor(what2));
  }
  /** The rest of a product whose first factor has been read. */
  factors(first2) {
    let a = first2;
    for (; ; ) {
      const t = this.tok;
      if (!isPunct(t, "*") && !isPunct(t, "/"))
        return a;
      this.count(t);
      this.pos++;
      a = { op: t.text, a, b: this.factor(`a value after "${t.text}"`) };
    }
  }
  factor(what2) {
    let minus2 = 0;
    for (; isPunct(this.tok, "-"); this.pos++, minus2++)
      this.count(this.tok);
    let node2 = this.primary(minus2 > 0 ? 'a value after "-"' : what2);
    for (; minus2 > 0; minus2--) {
      node2 = "kind" in node2 && node2.kind === "num" ? { ...node2, value: node2.value === 0 ? 0 : -node2.value } : { op: "neg", a: node2 };
    }
    return node2;
  }
  primary(what2) {
    const t = this.tok;
    if (t.kind === "var") {
      this.pos++;
      return { kind: "var", name: t.name, span: t.span };
    }
    if (isPunct(t, "(")) {
      this.enter(t);
      this.pos++;
      const node2 = this.comparison("a value");
      if (isPunct(this.tok, ","))
        this.looseComma();
      this.close();
      this.leave();
      return node2;
    }
    if (t.kind === "ident" && this.isCall(t) && t.name !== "linear" && t.name !== "radial")
      return this.call(t);
    this.enter(t);
    const value2 = this.value(what2);
    this.leave();
    return value2;
  }
  /** `NAME(A, B, …)`. Which functions there are, and what they take, is not the parser's to know. */
  call(name2) {
    this.enter(name2);
    this.pos += 2;
    const args = [];
    if (!isPunct(this.tok, ")")) {
      for (; ; ) {
        if (this.tok.kind === "ident" && isPunct(this.peek(1), "=") && !CALLED.includes(name2.name)) {
          this.fail(name2.span, `there is no function "${name2.name}"`, "E201", correction(name2.span, suggest(name2.name, CALLED)));
        }
        args.push(this.comparison("a value"));
        if (!isPunct(this.tok, ","))
          break;
        this.pos++;
      }
    }
    this.close(args.length > 0 ? '"," or ")"' : '")"');
    this.leave();
    return { op: "call", name: name2.name, args, span: name2.span };
  }
  close(what2 = '")"') {
    if (!isPunct(this.tok, ")"))
      this.expected(what2);
    this.pos++;
  }
  /** A comma in brackets that are no function's: most often there is one, with a space before its bracket. */
  looseComma() {
    let open5 = this.pos;
    for (let depth = 0; ; ) {
      open5--;
      const t = this.tokens[open5];
      if (isPunct(t, ")"))
        depth++;
      else if (isPunct(t, "(") && depth-- === 0)
        break;
    }
    const bracket = this.tokens[open5];
    const name2 = this.tokens[open5 - 1];
    const comma = this.tok;
    if (name2?.kind !== "ident" || name2.span.line !== bracket.span.line || !FUNCTION_NAMES.includes(name2.name))
      return this.fail(comma.span, 'a "," goes between the values of a function, such as max(1px, 2px): brackets on their own hold one value');
    const gap = { line: name2.span.line, col: name2.span.endCol, endLine: name2.span.line, endCol: bracket.span.col };
    return this.fail(comma.span, `the bracket of a function touches its name: write "${name2.name}("`, "E110", { fix: { ...gap, text: "" } });
  }
  // ---- limits ----
  newLine(t) {
    if (t.span.line === this.countedLine)
      return;
    this.countedLine = t.span.line;
    this.nesting = 0;
    this.parts = 0;
  }
  count(t) {
    this.newLine(t);
    if (++this.parts > MAX_PARTS)
      this.fail(t.span, `this line has more than ${MAX_PARTS} calculations: give a part of it a name with "let"`, "E209");
  }
  enter(t) {
    this.count(t);
    if (++this.nesting > MAX_NESTING)
      this.fail(t.span, `brackets can be nested ${MAX_NESTING} deep at most: give a part of the calculation a name with "let"`, "E209");
  }
  leave() {
    this.nesting--;
  }
  // ---- operators outside brackets ----
  /**
   * Called after a value that began at token `from`: an operator here has no
   * brackets around it. It is reported with the fix that puts them around the
   * whole calculation, as far as it goes on. `signed` says whether a number with
   * a sign goes on with it too: in a time it does, and in a row of values it is
   * the next one.
   */
  noOperator(from, signed = false) {
    const t = this.tok;
    if (!isOperator(t) && !(signed && t.kind === "num" && t.sign !== ""))
      return;
    this.newLine(t);
    if (this.nesting === 0)
      this.freeOperator(from, signed);
  }
  /** The same, when the cursor is known to be on the operator. */
  freeOperator(from, signed = false) {
    const at = this.tok;
    const shown = at.kind === "num" ? at.sign : at.text;
    const end = this.calculationEnd(from, signed);
    const message = `"${shown}" is read inside brackets only`;
    if (end === null)
      return this.fail(at.span, `${message}: put them around the whole calculation, as in (2 * 3px)`);
    const text2 = `(${this.written(from, end)})`;
    const [first2, last] = [this.tokens[from].span, this.tokens[end - 1].span];
    return this.fail(at.span, text2.length > 60 ? `${message}: put them around the whole calculation` : `${message}: write ${text2}`, "E110", {
      fix: { line: first2.line, col: first2.col, endLine: last.endLine, endCol: last.endCol, text: text2 }
    });
  }
  /** The token after the calculation that begins at token `from`; null when it is not complete. */
  calculationEnd(from, signed) {
    let i = from;
    for (; ; ) {
      while (isPunct(this.tokens[i], "-"))
        i++;
      const end = this.termEnd(i);
      if (end === null)
        return null;
      i = end;
      for (let t = this.tokens[i]; signed && t.kind === "num" && t.sign !== ""; t = this.tokens[i])
        i++;
      if (!isOperator(this.tokens[i]))
        return i;
      i++;
    }
  }
  /** The token after one term: a value, or a bracket with all that is in it. */
  termEnd(i) {
    const t = this.tokens[i];
    let open5 = i;
    if (t.kind === "ident") {
      if (RESERVED.has(t.name))
        return null;
      const next = this.tokens[i + 1];
      if (!isPunct(next, "(") || next.span.col !== t.span.endCol)
        return i + 1;
      open5 = i + 1;
    } else if (t.kind === "num" || t.kind === "str" || t.kind === "var" || t.kind === "hash" || t.kind === "mpos")
      return i + 1;
    if (!isPunct(this.tokens[open5], "("))
      return null;
    for (let j = open5, depth = 0; ; j++) {
      const k = this.tokens[j];
      if (k.span.line !== t.span.line || k.kind === "newline" || k.kind === "eof" || k.kind === "error")
        return null;
      if (isPunct(k, "("))
        depth++;
      else if (isPunct(k, ")") && --depth === 0)
        return j + 1;
    }
  }
  /** Tokens as `vs fmt` would write them in brackets, or near enough: it is run over the line later, and this has to mean the same. */
  written(from, end) {
    let out = "";
    for (let i = from; i < end; i++) {
      const t = this.tokens[i];
      const before2 = this.tokens[i - 1];
      const operand = i > from && before2 !== void 0 && (before2.kind !== "punct" || before2.text === ")");
      if (operand && isOperator(t))
        out += ` ${t.text} `;
      else if (operand && t.kind === "num" && t.sign !== "")
        out += ` ${t.sign} ${t.text.slice(1)}`;
      else
        out += isPunct(t, ",") ? ", " : t.text;
    }
    return out;
  }
  /** A `#word` read as a colour. */
  hexColor(t) {
    if (!isHexColor(t.name))
      this.fail(t.span, `"${t.text}" is not a colour: write #rgb, #rrggbb or #rrggbbaa`);
    this.pos++;
    return { kind: "color", hex: t.name, span: t.span };
  }
};

// packages/lang/dist/syntax/parse/values.js
var ident = (t) => ({ kind: "ident", name: t.name, span: t.span });
var fewColours = (paint3) => `${paint3}() needs at least two colours`;
var asExpr = (v) => v.kind === "expr" ? v : { kind: "expr", node: v, span: v.span };
function mayBeColor(n) {
  if (!("op" in n))
    return n.kind === "expr" ? mayBeColor(n.node) : n.kind !== "num";
  if (n.op !== "call")
    return false;
  if (n.name === "pick" || n.name === "if")
    return n.args.slice(1).some(mayBeColor);
  return n.name === "mix" || n.name === "alpha";
}
var awaits = (colors, values) => colors !== void 0 && values.length >= colors.from && values.slice(colors.from).filter(mayBeColor).length < colors.most;
var Values = class extends Expressions {
  /**
   * One or more values in a row: `50% 42%`. Stops at the first token that
   * cannot be a value, and at one of the words `ends`, which go on with the line.
   * Those are not reserved: in the first place such a word is still a name.
   * `colors` is for a property whose last values are colours.
   */
  tuple(what2, ends, colors) {
    const values = [];
    for (; ; ) {
      const t = this.tok;
      if (t.kind === "ident" && values.length > 0 && ends?.has(t.name) && !this.computes())
        break;
      if (t.kind === "hash" && values.length > 0) {
        if (this.endsLine(1) && !(isHexColor(t.name) && awaits(colors, values)))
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
      case "var":
        return true;
      case "ident":
        return !RESERVED.has(t.name);
      case "punct":
        return t.text === "(" || t.text === "-";
      default:
        return false;
    }
  }
  value(what2) {
    const from = this.pos;
    const value2 = this.plainValue(what2);
    this.noOperator(from);
    return value2;
  }
  plainValue(what2) {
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
        if (this.computes())
          return this.computed(what2);
        this.pos++;
        return ident(t);
      case "var":
        return this.computed(what2);
      case "punct":
        if (t.text === "(")
          return this.computed(what2);
        if (t.text === "-")
          return this.freeOperator(this.pos);
    }
    return this.expected(what2);
  }
  /** A solid colour: hex, a name, or something that comes to one. */
  color(what2) {
    const t = this.tok;
    if (t.kind === "hash")
      return this.hexColor(t);
    if (this.computes()) {
      const v = this.computed(what2);
      return v.kind === "color" || v.kind === "ident" ? v : asExpr(v);
    }
    return this.nameValue(what2);
  }
  /** `linear(C1 [PLACE], …, ANGLE)` or `radial(C1 [PLACE], …, NAME=VALUE, …)`, from the function name on. */
  gradient(fn, paint3) {
    this.pos += 2;
    const value2 = { kind: "paint", paint: paint3, stops: [], span: fn.span };
    const places = [];
    for (; ; ) {
      if (this.tok.kind === "ident" && isPunct(this.peek(1), "="))
        this.namedValue(value2);
      else
        this.stop(value2, places);
      if (isPunct(this.tok, ")")) {
        this.pos++;
        break;
      }
      if (!isPunct(this.tok, ","))
        this.expected('"," or ")"');
      this.pos++;
    }
    if (places.some((p) => p !== null))
      value2.places = places;
    value2.span = join(fn.span, this.prevSpan());
    if (value2.stops.length < 2)
      this.fail(value2.span, fewColours(paint3));
    return value2;
  }
  /** A colour and where it is; or the angle, which is the last thing in a `linear`. Neither needs brackets of its own when it is worked out. */
  stop(value2, places) {
    const { paint: paint3 } = value2;
    const from = this.pos;
    if (value2.values !== void 0)
      this.fail(this.tok.span, `the colours of ${paint3}() come before what has a name`);
    const v = this.inBrackets("a colour");
    if (v.kind === "num") {
      if (paint3 === "radial")
        this.fail(v.span, "radial() has no angle: after its colours come x, y and r, as in radial(white, black, x=30%, y=20%, r=80%)");
      if (!isPunct(this.tok, ")")) {
        this.fail(v.span, v.unit === "%" ? 'the place of a colour goes right behind it, as in "red 40%"' : "the angle of linear() goes last, after the colours");
      }
      if (v.unit !== "" && v.unit !== "deg")
        this.fail(v.span, `the angle of linear() is in degrees, not "${v.unit}"`, "E204");
      value2.angle = v.value;
      return;
    }
    if (v.kind === "paint")
      this.fail(v.span, `a stop of ${paint3}() is a colour, not a gradient`, "E204");
    if (v.kind !== "color" && v.kind !== "ident" && v.kind !== "expr") {
      this.pos = from;
      this.expected("a colour");
    }
    value2.stops.push(v);
    if (!this.startsValue(this.tok)) {
      places.push(null);
      return;
    }
    const place3 = this.inBrackets("where the colour is, as a percent");
    if (place3.kind !== "num" && place3.kind !== "ident" && place3.kind !== "expr")
      this.fail(place3.span, `the colours of ${paint3}() are separated with ",", and what stands behind one is its place, as in "red 40%"`);
    places.push(place3);
  }
  namedValue(value2) {
    const { name: name2, span } = this.name("the name of a value");
    if (value2.paint === "linear")
      this.fail(span, `"${name2}" does not belong to linear(), which has an angle at its end and nothing with a name`);
    if (value2.values?.some((v) => v.name === name2))
      this.fail(span, `"${name2}" is given twice`);
    this.pos++;
    (value2.values ??= []).push({ name: name2, nameSpan: span, value: this.scalarInBrackets(`a value for "${name2}"`) });
  }
  /** A number, or something that stands for one: a name or a calculation. */
  scalar(what2) {
    const from = this.pos;
    const value2 = this.plainScalar(what2);
    this.noOperator(from);
    return value2;
  }
  plainScalar(what2) {
    const t = this.tok;
    if (this.computes()) {
      const v = this.computed(what2);
      return v.kind === "num" || v.kind === "ident" ? v : asExpr(v);
    }
    if (isPunct(t, "-"))
      return this.freeOperator(this.pos);
    if (t.kind !== "num")
      return this.nameValue(what2);
    this.pos++;
    return num(t);
  }
  /** The same between brackets that are open already, where a calculation needs none of its own. */
  scalarInBrackets(what2) {
    const v = this.inBrackets(what2);
    return v.kind === "num" || v.kind === "ident" ? v : asExpr(v);
  }
  string(what2) {
    const t = this.tok;
    if (t.kind !== "str")
      return this.expected(what2);
    this.pos++;
    return { kind: "str", value: t.value, span: t.span };
  }
  /** A string, or something that stands for one: a name or a calculation. */
  words(what2) {
    const from = this.pos;
    const t = this.tok;
    if (this.computes()) {
      const v = this.computed(what2);
      return v.kind === "str" || v.kind === "ident" ? v : asExpr(v);
    }
    const value2 = t.kind === "str" ? this.string(what2) : this.nameValue(what2);
    this.noOperator(from);
    return value2;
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
  /** A point in time: a time, a position, a name, a calculation, `<` or `>`, then an optional `+DUR` or `-DUR`. */
  time(what2) {
    const from = this.pos;
    const t = this.tok;
    let base;
    if (this.computes()) {
      const v = this.computed(what2);
      base = v.kind === "num" || v.kind === "ident" || v.kind === "mpos" ? v : asExpr(v);
      this.pos--;
    } else if (t.kind === "num")
      base = num(t);
    else if (t.kind === "mpos")
      base = t.sixteenth === void 0 ? { kind: "mpos", bar: t.bar, beat: t.beat, span: t.span } : { kind: "mpos", bar: t.bar, beat: t.beat, sixteenth: t.sixteenth, span: t.span };
    else if (t.kind === "ident" && !RESERVED.has(t.name))
      base = ident(t);
    else if (isPunct(t, "<") || isPunct(t, ">"))
      base = { kind: "beside", edge: isPunct(t, "<") ? "start" : "end", span: t.span };
    else
      return this.expected(what2);
    this.pos++;
    const expr = { base, offsets: [], span: t.span };
    const op = this.tok;
    if (op.kind === "num" && op.sign !== "") {
      this.pos++;
      expr.offsets.push({ sign: op.sign, value: unsigned(op) });
    } else if (op.kind === "punct" && (op.text === "+" || op.text === "-")) {
      this.pos++;
      expr.offsets.push({ sign: op.text, value: this.plainScalar(`a duration after "${op.text}"`) });
    }
    this.noOperator(from, true);
    expr.span = join(t.span, this.prevSpan());
    return expr;
  }
};

// packages/lang/dist/syntax/parse/elements.js
var ELEMENTS = new Map([
  ["group", []],
  ["panel", ["a width", "a height"]],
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
  "motionblur",
  "fill",
  "stroke",
  "dash",
  "trim",
  "size",
  "radius",
  "shadow",
  "glow",
  "clip",
  "flat",
  "mask",
  "step",
  "font",
  "weight",
  "color",
  "align",
  "tracking",
  "leading",
  "wrap",
  "fit",
  "figures",
  "look",
  "zoom",
  "orbit",
  "roll",
  "dof",
  "exposure",
  "contrast",
  "saturation",
  "temperature",
  "vignette",
  "grain",
  "rgbsplit"
]);
var LAST_COLORS = /* @__PURE__ */ new Map([["glow", { from: 1, most: 1 }]]);
var AFTER_VALUES = /* @__PURE__ */ new Set(["smooth", "every", "loop", "times", "hold"]);
var MOVE_WORDS = /* @__PURE__ */ new Set(["every", "seed"]);
var BEFORE_AT = /* @__PURE__ */ new Set(["smooth", "every", "loop", "times", "seed", "ease", "over"]);
var Elements = class extends Values {
  /** Takes `at T`, `for D` or `until T` for the header of something that is there for a time. False when there is none of them here. */
  when(stmt) {
    const t = this.tok;
    if (isWord(t, "for") && stmt.until !== void 0 || isWord(t, "until") && stmt.duration !== void 0) {
      this.fail(t.span, '"for" says how long it is there, and "until" says when it is gone: write one of the two');
    }
    if (isWord(t, "at")) {
      this.once(t, stmt.at);
      this.pos++;
      stmt.at = this.time('a time after "at"');
    } else if (isWord(t, "for")) {
      this.once(t, stmt.duration);
      this.pos++;
      stmt.duration = this.scalar('a duration after "for"');
    } else if (isWord(t, "until")) {
      this.once(t, stmt.until);
      this.pos++;
      stmt.until = this.time('a time after "until"');
    } else
      return false;
    return true;
  }
  element(first2, kind, args) {
    this.pos++;
    const stmt = { kind: "element", element: kind, args: [], body: [], span: first2.span };
    if (kind === "text" || kind === "path") {
      stmt.args.push(this.words(args[0]));
    } else if (kind === "image") {
      stmt.args.push(this.nameValue(args[0]));
    } else {
      for (const what2 of args)
        stmt.args.push(this.scalar(what2));
    }
    for (; ; ) {
      const t = this.tok;
      if ((kind === "rect" || kind === "panel") && isWord(t, "radius")) {
        this.once(t, stmt.radius);
        this.pos++;
        stmt.radius = this.scalar('a corner radius after "radius"');
      } else if (!this.when(stmt))
        break;
    }
    this.blockColon();
    return this.finish(stmt, first2);
  }
  em(first2) {
    this.pos++;
    if (!isPunct(this.tok, ":") && (this.tok.kind !== "hash" || this.endsLine(1)))
      this.expected('":" after "em", and under it how the *marked* words look');
    this.blockColon();
    return this.finish({ kind: "em", body: [], span: first2.span }, first2);
  }
  prop(first2) {
    this.pos++;
    const chain2 = this.steps(`a value for "${first2.name}"`, LAST_COLORS.get(first2.name));
    this.startsAt(chain2);
    return this.finish({ kind: "prop", name: first2.name, nameSpan: first2.span, chain: chain2, span: first2.span }, first2);
  }
  /** The values of a chain, its steps and how it starts again: all but its `at`. */
  steps(what2, colors) {
    const chain2 = { start: this.tuple(what2, AFTER_VALUES, colors), steps: [] };
    while (isPunct(this.tok, "->")) {
      if (chain2.smooth)
        this.fail(this.tok.span, '"smooth" goes after the last value: it makes one move of all the steps');
      chain2.steps.push(this.step(chain2, colors));
    }
    if (this.tok.kind === "ident" && this.tok.name !== "at")
      this.again(chain2);
    const t = this.tok;
    if (isWord(t, "ease") || isWord(t, "over"))
      this.fail(t.span, `"${t.text}" shapes a "->" step, and there is none before it`);
    return chain2;
  }
  /** Takes `at T`, the last thing on the line of something that starts at a time. */
  startsAt(stmt) {
    if (!isWord(this.tok, "at"))
      return;
    this.pos++;
    stmt.at = this.time('a time after "at"');
    const late = this.tok;
    if (late.kind === "ident" && BEFORE_AT.has(late.name))
      this.fail(late.span, `"at" goes last on its line, so "${late.name}" goes before it`);
  }
  /** One step from its arrow on: values with their easing and duration, or a time in which nothing changes. */
  step(chain2, colors) {
    const arrow = this.tok;
    this.pos++;
    if (isWord(this.tok, "hold") && this.isHold(this.peek(1))) {
      this.pos++;
      const hold2 = this.scalar('a duration after "hold"');
      const t = this.tok;
      if (isWord(t, "ease") || isWord(t, "over"))
        this.fail(t.span, `nothing changes in a "hold", so it has no "${t.text}": write how long it is, as in "hold 20f"`);
      return { hold: hold2, span: join(arrow.span, this.prevSpan()) };
    }
    const step = { values: this.tuple('a value after "->"', AFTER_VALUES, colors), span: arrow.span };
    for (; ; ) {
      const t = this.tok;
      if (isWord(t, "ease")) {
        this.once(t, step.ease);
        this.pos++;
        this.easing(step);
      } else if (isWord(t, "over")) {
        this.once(t, step.over);
        this.pos++;
        step.over = this.scalar('a duration after "over"');
      } else if (isWord(t, "smooth")) {
        this.once(t, chain2.smooth);
        this.pos++;
        chain2.smooth = true;
      } else
        break;
    }
    step.span = join(arrow.span, this.prevSpan());
    if (chain2.smooth)
      this.oneMove(chain2);
    return step;
  }
  /** Whether the word "hold" before this is a step, and not the name of a value. */
  isHold(next) {
    return this.startsValue(next) && !(next.kind === "ident" && AFTER_VALUES.has(next.name));
  }
  /** The steps before the last one of a `smooth` chain are only places it goes through. */
  oneMove(chain2) {
    for (const step of chain2.steps) {
      if ("hold" in step)
        this.fail(step.span, 'a "smooth" move goes through all its values without a stop, so it has no "hold" in it');
      if (step.ease !== void 0 || step.over !== void 0) {
        this.fail(step.span, 'with "smooth" all the steps are one move, which has one easing and one duration: write them at the end, after "smooth"');
      }
    }
  }
  /** What follows "ease": a name, and in brackets right behind it what it is given. */
  easing(step) {
    const name2 = this.tok;
    if (name2.kind !== "ident" || RESERVED.has(name2.name))
      return this.expected('the name of an easing after "ease"');
    step.ease = name2.name;
    step.easeSpan = name2.span;
    this.pos++;
    const bracket = this.tok;
    if (!isPunct(bracket, "("))
      return;
    if (bracket.span.col !== name2.span.endCol) {
      this.fail(bracket.span, `the bracket of an easing touches its name: write "${name2.name}("`, "E110", { fix: { ...name2.span, col: name2.span.endCol, endCol: bracket.span.col, text: "" } });
    }
    this.pos++;
    step.easeArgs = [];
    if (!isPunct(this.tok, ")")) {
      for (; ; ) {
        step.easeArgs.push(this.scalarInBrackets(`a number for "${name2.name}"`));
        if (!isPunct(this.tok, ","))
          break;
        this.pos++;
      }
    }
    this.close('"," or ")"');
  }
  /** `every D` or `loop`, and `times N`: how a chain starts again. */
  again(chain2) {
    let limit;
    for (; ; ) {
      const t2 = this.tok;
      if (isWord(t2, "every") || isWord(t2, "loop")) {
        this.once(t2, isWord(t2, "loop") ? chain2.loop : chain2.every);
        if (chain2.every !== void 0 || chain2.loop)
          this.fail(t2.span, '"loop" starts again as soon as it is over, and "every" after a time: write one of the two');
        if (chain2.steps.length === 0)
          this.fail(t2.span, `there is nothing to do again: "${t2.text}" goes with "->" steps`);
        this.pos++;
        if (isWord(t2, "loop"))
          chain2.loop = true;
        else
          chain2.every = this.scalar('a duration after "every"');
      } else if (isWord(t2, "times")) {
        this.once(t2, chain2.times);
        limit = t2;
        this.pos++;
        chain2.times = this.scalar('a number after "times"');
      } else
        break;
    }
    const t = this.tok;
    if (limit !== void 0 && chain2.every === void 0 && !chain2.loop)
      this.fail(limit.span, '"times" says how often something runs that starts again: it goes with "every" or "loop"');
    if (isWord(t, "smooth"))
      this.fail(t.span, chain2.steps.length === 0 ? '"smooth" makes one curved move through several values, and there is no "->" here' : '"smooth" goes right after the last value');
    if (isWord(t, "hold"))
      this.fail(t.span, '"hold" is a step of its own: write "-> hold 20f"');
    if (chain2.every !== void 0 || chain2.loop) {
      if (isWord(t, "ease") || isWord(t, "over"))
        this.fail(t.span, `"${t.text}" shapes the last step, so it goes before "${chain2.loop ? "loop" : "every"}"`);
    }
  }
  /** `wiggle` or `sway`, the property it is added to, how far it goes, and how long it takes. */
  moveProp(first2, move) {
    this.pos++;
    const name2 = this.tok;
    if (name2.kind !== "ident" || RESERVED.has(name2.name))
      return this.expected(`the property to ${move}, as in: ${move} rotate 5deg every 2s`);
    this.pos++;
    const stmt = {
      kind: "moveProp",
      move,
      name: name2.name,
      nameSpan: name2.span,
      amounts: this.tuple(`how far "${name2.name}" goes to either side`, MOVE_WORDS),
      every: { kind: "lost", span: first2.span },
      span: first2.span
    };
    let every;
    for (; ; ) {
      const t = this.tok;
      if (isWord(t, "every")) {
        this.once(t, every);
        this.pos++;
        every = t;
        stmt.every = this.scalar('a duration after "every"');
      } else if (isWord(t, "seed")) {
        this.once(t, stmt.seed);
        if (move === "sway")
          this.fail(t.span, 'a "sway" is the same every time: only a "wiggle" has a seed');
        this.pos++;
        stmt.seed = this.scalar('a number after "seed"');
      } else
        break;
    }
    if (every === void 0)
      this.expected(`"every" and how long one turn takes, as in: ${move} rotate 5deg every 2s`);
    this.startsAt(stmt);
    return this.finish(stmt, first2);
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

// packages/lang/dist/expand/stagger.js
var STAGGER_FROM = ["start", "end", "center", "edges", "random"];
function delays(n, spec, from, random) {
  const turns = order(n, from, random);
  const last = Math.max(0, ...turns);
  const step = "each" in spec ? spec.each : last > 0 ? spec.total / last : 0;
  return turns.map((turn3) => turn3 * step);
}
function order(n, from, random) {
  const row = Array.from({ length: n }, (_, i) => i);
  const out = row.map((i) => Math.abs(i - (n - 1) / 2) - (n - 1) % 2 / 2);
  switch (from) {
    case "start":
      return row;
    case "end":
      return row.map((i) => n - 1 - i);
    case "center":
      return out;
    case "edges":
      return out.map((turn3) => (out[0] ?? 0) - turn3);
    case "random":
      for (let i = n - 1; i > 0; i--) {
        const other = Math.floor(random.next() * (i + 1));
        [row[i], row[other]] = [row[other], row[i]];
      }
      return row;
  }
}

// packages/lang/dist/syntax/parse/parts.js
var AFTER_ITEMS = /* @__PURE__ */ new Set(["stagger", "spread", "until"]);
var Parts = class extends Elements {
  /** `( ITEM, ITEM, … )` after the name of a part, which may be left out, and so may what is in it. */
  inList(what2, item) {
    if (!isPunct(this.tok, "("))
      return;
    this.pos++;
    if (!isPunct(this.tok, ")")) {
      for (; ; ) {
        item();
        if (!isPunct(this.tok, ","))
          break;
        this.pos++;
      }
    }
    this.close(what2);
  }
  def(first2) {
    this.pos++;
    this.live = true;
    const name2 = this.name('a name after "def"');
    const params = [];
    this.inList('"," or ")"', () => {
      const param = this.name("the name of a value the part is given");
      const out = { name: param.name, nameSpan: param.span };
      if (isPunct(this.tok, "=")) {
        this.pos++;
        out.default = this.inBrackets(`a value for "${param.name}"`);
      }
      params.push(out);
    });
    this.needColon(`":" and, under it, what "${name2.name}" is made of`);
    return this.finish({ kind: "def", name: name2.name, nameSpan: name2.span, params, body: [], span: first2.span }, first2);
  }
  use(first2) {
    this.pos++;
    this.live = true;
    const name2 = this.name('the name of a part after "use"');
    const stmt = { kind: "use", name: name2.name, nameSpan: name2.span, args: [], body: [], span: first2.span };
    this.inList('"," or ")"', () => {
      const t = this.tok;
      const arg = { value: { kind: "lost", span: t.span } };
      if (t.kind === "ident" && isPunct(this.peek(1), "=")) {
        const by = this.name("the name of a value");
        this.pos++;
        arg.name = by.name;
        arg.nameSpan = by.span;
      } else if (stmt.args.at(-1)?.name !== void 0)
        this.fail(t.span, "after a value that is given by name, the others are given by name too");
      arg.value = this.inBrackets(arg.name === void 0 ? "a value" : `a value for "${arg.name}"`);
      stmt.args.push(arg);
    });
    while (this.when(stmt))
      ;
    this.blockColon();
    return this.finish(stmt, first2);
  }
  repeat(first2) {
    this.pos++;
    this.live = true;
    const t = this.tok;
    const stmt = { kind: "repeat", count: { kind: "lost", span: t.span }, body: [], span: first2.span };
    if (t.kind === "size") {
      this.pos++;
      stmt.count = { kind: "size", w: t.w, h: t.h, span: t.span };
    } else
      stmt.count = this.scalar("how many copies to make: a number, or COLUMNSxROWS");
    for (; ; ) {
      const word = this.tok;
      if (isWord(word, "as")) {
        this.once(word, stmt.as);
        this.pos++;
        const name2 = this.name('a name after "as"');
        stmt.as = name2.name;
        stmt.asSpan = name2.span;
      } else if (!this.staggered(stmt) && !this.when(stmt))
        break;
    }
    this.needColon('":" and, under it, what to repeat');
    return this.finish(stmt, first2);
  }
  /** Takes `stagger D` or `spread D`, with `from WORD`. False when there is neither here. */
  staggered(stmt) {
    const t = this.tok;
    if (!isWord(t, "stagger") && !isWord(t, "spread"))
      return false;
    if (stmt.stagger !== void 0) {
      this.once(t, stmt.stagger.total === isWord(t, "spread") ? stmt.stagger : void 0);
      this.fail(t.span, '"stagger" is from one copy to the next, and "spread" from the first to the last: write one of the two');
    }
    this.pos++;
    stmt.stagger = { total: isWord(t, "spread"), by: this.scalar(isWord(t, "spread") ? "how much later the last copy starts than the first" : "how much later each copy starts than the one before"), span: t.span };
    if (isWord(this.tok, "from")) {
      this.pos++;
      stmt.stagger.from = this.nameValue(`which copy goes first after "from": ${STAGGER_FROM.join(", ")}`);
    }
    return true;
  }
  each(first2) {
    this.pos++;
    this.live = true;
    const stmt = { kind: "each", names: [], nameSpans: [], items: [], body: [], span: first2.span };
    for (; ; ) {
      const name2 = this.name('a name after "each"');
      stmt.names.push(name2.name);
      stmt.nameSpans.push(name2.span);
      if (!isPunct(this.tok, ","))
        break;
      this.pos++;
    }
    if (!isWord(this.tok, "in"))
      this.expected('"in" and a list, as in: each word in "one", "two":');
    this.pos++;
    for (; ; ) {
      const item = this.tuple("an item of the list", AFTER_ITEMS);
      this.checkItem(stmt.names, item);
      stmt.items.push(item);
      if (!isPunct(this.tok, ","))
        break;
      this.pos++;
    }
    while (this.staggered(stmt) || this.when(stmt))
      ;
    this.needColon('":" and, under it, what to draw for each item');
    return this.finish(stmt, first2);
  }
  checkItem(names, item) {
    if (item.length === names.length)
      return;
    const has = `${item.length} value${item.length === 1 ? "" : "s"}`;
    this.fail(item[0].span, names.length === 1 ? `an item has one value, for "${names[0]}", and this one has ${has}: items are separated with ","` : `an item has ${names.length} values, one for each of ${names.map((n) => `"${n}"`).join(", ")}, and this one has ${has}`);
  }
  include(first2) {
    this.pos++;
    this.live = true;
    return this.finish({ kind: "include", path: this.string("the path of a file in quotes"), span: first2.span }, first2);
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
  "em",
  "seed",
  "use",
  "repeat",
  "each",
  "def",
  "include",
  "wiggle",
  "sway",
  ...[...ELEMENTS.keys()].filter((k) => k !== "image"),
  ...PROPERTIES
];
var OF_A_ROW = /* @__PURE__ */ new Set(["ease", "over", "every", "times", "at"]);
var WHEN_AND_HOW = /* @__PURE__ */ new Set([...OF_A_ROW, "loop"]);
var Statements = class extends Parts {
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
    if (context === "palettes")
      return this.paletteLine(t);
    const lost2 = context === "lost";
    const atTop = context === "top" || lost2;
    const inSceneOrTop = context === "scene" || atTop;
    switch (t.name) {
      case "project":
        this.only(t, atTop, "at the top level");
        return this.project(t);
      case "palette":
        this.only(t, inSceneOrTop, "at the top level or directly inside a scene");
        return this.palette(t, context === "top");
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
      case "seed":
        this.only(t, atTop, "at the top level");
        return this.seed(t);
      case "scene":
        this.only(t, atTop, "at the top level: a scene cannot be inside a block");
        return this.scene(t);
      case "def":
        this.only(t, atTop, "at the top level: a part is defined there, and used anywhere");
        return this.def(t);
      case "include":
        this.only(t, atTop, "at the top level");
        return this.include(t);
      case "use":
        return this.use(t);
      case "wiggle":
      case "sway":
        return this.moveProp(t, t.name);
      case "repeat":
        this.holdsElements(t, context);
        return this.repeat(t);
      case "each":
        this.holdsElements(t, context);
        return this.each(t);
      case "note":
        this.only(t, context === "scene" || lost2, "directly inside a scene");
        return this.note(t);
      case "bg":
        this.only(t, inSceneOrTop, "at the top level or directly inside a scene");
        return this.bg(t);
      case "flash":
        this.only(t, inSceneOrTop, "at the top level or directly inside a scene");
        return this.flash(t);
      case "em":
        this.only(t, context === "text" || context === "def" || lost2, "directly under a text");
        return this.em(t);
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
      this.holdsElements(t, context);
      return this.element(t, element2.kind, element2.args);
    }
    if (!PROPERTIES.has(t.name) && (context === "top" || this.opensBlock())) {
      return this.fail(t.span, `unknown statement "${t.name}"`, "E111", correction(t.span, suggest(t.name, KEYWORDS)));
    }
    return this.prop(t);
  }
  /** Reports something that is drawn, or draws, in a block that cannot have it. */
  holdsElements(t, context) {
    if (context === "leaf" || context === "text")
      this.fail(t.span, "only a group or a panel can contain other elements");
    if (context === "use")
      this.fail(t.span, 'under a "use" stand properties of the part as a whole: what it draws is written in its "def"');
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
  palette(first2, atTop) {
    this.pos++;
    if (this.tok.kind === "ident" && OF_A_ROW.has(this.tok.name) && (this.opensBlock() || this.peek(1).kind === "num")) {
      if (atTop)
        this.fail(first2.span, "a palette that changes is written directly inside the scene it is for");
      return this.palettes(first2);
    }
    const stmt = { kind: "palette", entries: this.colours(), span: first2.span };
    const t = this.tok;
    if (atTop && t.kind === "ident" && WHEN_AND_HOW.has(t.name))
      this.fail(t.span, "a palette at the top is the same for the whole piece: one that changes is written in a scene");
    this.arrival(stmt, () => false);
    const late = this.tok;
    if (late.kind === "ident" && WHEN_AND_HOW.has(late.name) && late.name !== "at")
      this.fail(late.span, `"${late.name}" goes with several palettes, one to a line: palette every 0.5b:`);
    this.startsAt(stmt);
    return this.finish(stmt, first2);
  }
  /** `NAME COLOR, NAME COLOR, …`. */
  colours() {
    const entries = [];
    for (; ; ) {
      const name2 = this.name("a colour name");
      entries.push({ name: name2.name, nameSpan: name2.span, color: this.color(`a colour for "${name2.name}"`) });
      if (!isPunct(this.tok, ","))
        return entries;
      this.pos++;
    }
  }
  /** Takes `ease EASE` and `over D` for a palette, and whatever else `own` takes, for as long as there is any. */
  arrival(stmt, own2) {
    let ease;
    for (; ; ) {
      const t = this.tok;
      if (isWord(t, "ease")) {
        this.once(t, ease);
        ease = t;
        this.pos++;
        this.easing(stmt);
      } else if (isWord(t, "over")) {
        this.once(t, stmt.over);
        this.pos++;
        stmt.over = this.scalar('a duration after "over"');
      } else if (!own2(t))
        break;
    }
    if (ease !== void 0 && stmt.over === void 0)
      this.fail(ease.span, '"ease" shapes a change that takes some time: give it an "over", as in "ease linear over 6f"');
  }
  /** A row of palettes, one to a line under this one. */
  palettes(first2) {
    const stmt = { kind: "palettes", every: { kind: "lost", span: first2.span }, body: [], span: first2.span };
    let every;
    this.arrival(stmt, (t) => {
      if (isWord(t, "every")) {
        this.once(t, every);
        every = t;
        this.pos++;
        stmt.every = this.scalar('a duration after "every"');
      } else if (isWord(t, "times")) {
        this.once(t, stmt.times);
        this.pos++;
        stmt.times = this.scalar('a number after "times"');
      } else
        return false;
      return true;
    });
    if (every === void 0)
      this.expected('"every" and how long each palette is there, as in: palette every 0.5b:');
    this.startsAt(stmt);
    this.needColon('":" and, under it, one palette to a line');
    return this.finish(stmt, first2);
  }
  paletteLine(first2) {
    const next = this.peek(1);
    if (first2.name === "palette" && next.kind === "ident" && !this.endsLine(2) && !isPunct(this.peek(2), ",")) {
      this.fail(first2.span, 'each line here is a palette already: write it without the word, as in "tint red, edge white"');
    }
    const stmt = { kind: "paletteLine", entries: this.colours(), span: first2.span };
    const t = this.tok;
    if (t.kind === "ident" && WHEN_AND_HOW.has(t.name))
      this.fail(t.span, `"${t.name}" goes for the whole row: write it in the line that starts it, before its ":"`);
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
  seed(first2) {
    this.pos++;
    return this.finish({ kind: "seed", value: this.scalar("a whole number"), span: first2.span }, first2);
  }
  bg(first2) {
    this.pos++;
    const chain2 = this.steps("a colour or a gradient");
    for (const [paint3, more] of [chain2.start, ...chain2.steps.flatMap((s) => "hold" in s ? [] : [s.values])]) {
      if (paint3.kind !== "color" && paint3.kind !== "ident" && paint3.kind !== "paint" && paint3.kind !== "expr")
        this.fail(paint3.span, "expected a colour or a gradient");
      if (more !== void 0)
        this.fail(more.span, "a background is one colour or one gradient: this value is one too many");
    }
    const t = this.tok;
    if (isWord(t, "at") && chain2.steps.length === 0) {
      this.fail(t.span, 'a background is there from the start, and "at" is when it begins to change: write what it changes to, as in: bg white -> red over 6f at 1s');
    }
    this.startsAt(chain2);
    return this.finish({ kind: "bg", chain: chain2, span: first2.span }, first2);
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
        const isGroup = (f) => f.context === "group" || f.context === "def";
        if (isGroup(frame2) && stack.filter(isGroup).length >= MAX_DEPTH) {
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
    if (this.live)
      file.live = true;
    return file;
  }
  /** Decides where the lines of a block that is opening go. `quiet` holds back the complaint about an indent nothing asked for. */
  open(prev, indent, quiet) {
    const lost2 = { body: [], context: "lost" };
    if (prev === null) {
      if (!quiet)
        this.report("E102", indent.span, "unexpected indent: the first line of a file is not indented");
      return lost2;
    }
    const stmt = prev.stmt;
    if (stmt === null)
      return lost2;
    if (prev.colon === null) {
      if (quiet)
        return lost2;
      this.report("E102", indent.span, 'unexpected indent: the line above does not end with ":"');
    }
    if (stmt.kind === "scene")
      return { body: stmt.body, context: "scene" };
    if (stmt.kind === "element")
      return { body: stmt.body, context: stmt.element === "group" || stmt.element === "panel" ? "group" : stmt.element === "text" ? "text" : "leaf" };
    if (stmt.kind === "em")
      return { body: stmt.body, context: "leaf" };
    if (stmt.kind === "use")
      return { body: stmt.body, context: "use" };
    if (stmt.kind === "palettes")
      return { body: stmt.body, context: "palettes" };
    if (isHeader(stmt))
      return { body: stmt.body, context: stmt.kind === "def" ? "def" : "group" };
    return lost2;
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
function parse(text2, file, included = false) {
  const parser = new Parser(text2, file, included);
  const ast = parser.file();
  return { ast, diagnostics: parser.diagnostics };
}

// packages/lang/dist/compile/properties.js
var SHAPE_KINDS = ["rect", "ellipse", "poly", "star", "line", "path"];
var BOXED = ["panel", ...SHAPE_KINDS, "text", "image"];
var EVERY = ["group", ...BOXED];
var BLEND_MODES = ["normal", "add", "screen", "multiply"];
var ALIGNMENTS = ["left", "center", "right"];
var FIGURES = ["normal", "tabular"];
var EM_PROPERTIES = ["font", "size", "weight", "color", "stroke", "tracking", "figures"];
var NOT_NEGATIVE2 = { range: [0, Infinity], rangeText: "zero or more" };
var MORE_THAN_ZERO = { range: [Number.MIN_VALUE, Infinity], rangeText: "more than zero" };
var WHOLE = { range: [0, 1], rangeText: "between 0% and 100%" };
var SOFT = { range: [0, 200], rangeText: "between 0px and 200px" };
var SCALE = { range: [-1e6, 1e6], rangeText: "between -100000000% and 100000000%" };
function element(name2, elements, usage, slots, extra = {}) {
  return { name: name2, scope: "element", elements, usage, slots, min: slots.length, tracks: null, ...extra };
}
function effect(kind) {
  const { usage, slots } = EFFECTS[kind];
  return element(kind, EVERY, usage, slots.map((slot) => slot.kind), { min: slots.filter((slot) => slot.rest === void 0 && slot.free !== true).length, tracks: effectTracks(kind) });
}
function piece(scope, name2, usage, slots, tracks, extra = {}) {
  return { name: name2, scope, elements: [], usage, slots, min: slots.length, tracks, ...extra };
}
var PROPERTIES2 = [
  element("pos", EVERY, "X Y [Z]", ["lengthX", "lengthY", "length"], { min: 2, tracks: ["posX", "posY", "posZ"], shares: ["posXShare", "posYShare"] }),
  element("scale", EVERY, "S or SX SY", ["percent", "percent"], { min: 1, tracks: ["scaleX", "scaleY"], defaults: [1, 1], ...SCALE }),
  element("rotate", EVERY, "DEGREES", ["angle"], { tracks: ["rotate"], defaults: [0] }),
  element("tilt", EVERY, "X Y", ["angle", "angle"], { tracks: ["tiltX", "tiltY"], defaults: [0, 0] }),
  element("opacity", EVERY, "PERCENT", ["percent"], { tracks: ["opacity"], defaults: [1], ...WHOLE }),
  element("anchor", BOXED, "X Y", ["percent", "percent"]),
  element("blend", EVERY, "normal, add, screen or multiply", ["word"], { words: BLEND_MODES }),
  element("blur", EVERY, "PIXELS", ["length"], { tracks: ["blur"], defaults: [0], ...SOFT }),
  element("motionblur", BOXED, "on or off", ["word"], { words: ["on", "off"] }),
  element("fill", ["panel", ...SHAPE_KINDS], "PAINT", ["paint"], { painted: true }),
  element("stroke", ["panel", ...SHAPE_KINDS, "text"], "COLOR WIDTH", ["color", "length"], { painted: true, ...NOT_NEGATIVE2 }),
  element("dash", SHAPE_KINDS, "ON OFF", ["length", "length"], NOT_NEGATIVE2),
  element("trim", SHAPE_KINDS, "START END", ["percent", "percent"], { tracks: ["trimStart", "trimEnd"], defaults: [0, 1], ...WHOLE }),
  element("size", ["panel", "rect", "ellipse", "image"], "W H", ["length", "length"], { tracks: ["w", "h"], shares: ["wShare", "hShare"], ...NOT_NEGATIVE2 }),
  element("size", ["text"], "SIZE", ["lengthY"], MORE_THAN_ZERO),
  element("radius", ["panel", "rect"], "R", ["length"], { tracks: ["radius"], ...NOT_NEGATIVE2 }),
  ...EFFECT_KINDS.map(effect),
  element("clip", ["panel"], "on or off", ["word"], { words: ["on", "off"] }),
  element("flat", ["group"], "on or off", ["word"], { words: ["on", "off"] }),
  element("mask", EVERY, "NAME [invert]", ["element", "word"], { min: 1, words: ["invert"] }),
  element("step", EVERY, "RATE", ["rate"], { range: [Number.MIN_VALUE, Infinity], rangeText: "more than zero" }),
  element("font", ["text"], '"FAMILY"', ["string"]),
  element("weight", ["text"], "WEIGHT", ["number"], { range: [1, 1e3], rangeText: "a whole number from 1 to 1000" }),
  element("color", ["text"], "COLOR", ["color"], { painted: true }),
  element("align", ["text"], "left, center or right", ["word"], { words: ALIGNMENTS }),
  element("tracking", ["text"], "PIXELS", ["length"]),
  element("leading", ["text"], "PERCENT", ["percent"], MORE_THAN_ZERO),
  element("wrap", ["text"], "WIDTH", ["lengthX"], MORE_THAN_ZERO),
  element("fit", ["text"], "WIDTH", ["lengthX"], MORE_THAN_ZERO),
  element("figures", ["text"], "normal or tabular", ["word"], { words: FIGURES }),
  piece("camera", "look", "X Y [Z]", ["lengthX", "lengthY", "length"], ["lookX", "lookY", "lookZ"], { min: 2 }),
  piece("camera", "zoom", "PERCENT", ["percent"], ["zoom"], { defaults: [1], ...NOT_NEGATIVE2 }),
  piece("camera", "orbit", "YAW PITCH", ["angle", "angle"], ["yaw", "pitch"], { defaults: [0, 0] }),
  piece("camera", "roll", "DEGREES", ["angle"], ["roll"], { defaults: [0] }),
  piece("camera", "dof", "R [focus NAME]", ["length", "word", "element"], ["dof"], { min: 1, defaults: [0], words: ["focus"], ...SOFT }),
  piece("finish", "exposure", "STOPS", ["number"], ["exposure"], { defaults: [0] }),
  piece("finish", "contrast", "PERCENT", ["percent"], ["contrast"], { defaults: [1], ...NOT_NEGATIVE2 }),
  piece("finish", "saturation", "PERCENT", ["percent"], ["saturation"], { defaults: [1], ...NOT_NEGATIVE2 }),
  piece("finish", "temperature", "a number from -1 to 1", ["number"], ["temperature"], { defaults: [0], range: [-1, 1], rangeText: "between -1 and 1" }),
  piece("finish", "vignette", "PERCENT", ["percent"], ["vignette"], { defaults: [0], ...WHOLE }),
  piece("finish", "grain", "PERCENT", ["percent"], ["grain"], { defaults: [0], ...WHOLE }),
  piece("finish", "rgbsplit", "PIXELS", ["length"], ["rgbsplit"], { defaults: [0] })
];
var SHARE_TRACKS = new Set(PROPERTIES2.flatMap(({ shares: shares2 }) => shares2 ?? []));
var PROPERTY_NAMES = [...new Set(PROPERTIES2.map((p) => p.name))];
function isOldSwitch(name2, values) {
  const [value2] = values;
  return name2 === "blur" && values.length === 1 && value2?.kind === "ident" && (value2.name === "on" || value2.name === "off");
}
function findProperty(name2, place3) {
  let known = false;
  for (const spec of PROPERTIES2) {
    if (spec.name !== name2)
      continue;
    known = true;
    if (place3 === "scene" ? spec.scope !== "element" : spec.scope === "element" && spec.elements.includes(place3))
      return spec;
  }
  return known ? "misplaced" : "unknown";
}
function propertiesOf(place3) {
  return PROPERTY_NAMES.filter((name2) => typeof findProperty(name2, place3) !== "string");
}
var LAYER_TRACKS = [
  "posX",
  "posY",
  "posZ",
  "posXShare",
  "posYShare",
  "scaleX",
  "scaleY",
  "rotate",
  "tiltX",
  "tiltY",
  "opacity",
  "blur",
  "w",
  "h",
  "wShare",
  "hShare",
  "radius",
  "trimStart",
  "trimEnd"
];
var CAMERA_TRACKS = ["lookX", "lookY", "lookZ", "zoom", "yaw", "pitch", "roll", "dof"];
var FINISH_TRACKS = ["exposure", "contrast", "saturation", "temperature", "vignette", "grain", "rgbsplit", "flash", "flashR", "flashG", "flashB"];
var place2 = { kind: "percent", default: 0.5, range: [-100, 100] };
var GRADIENTS = {
  linear: { angle: { kind: "angle", default: 0, range: [-Infinity, Infinity] } },
  radial: { x: place2, y: place2, r: { ...place2, range: [0, 100] } }
};

// packages/lang/dist/compile/units.js
var BEATS_PER_BAR = 4;
var SIXTEENTHS_PER_BEAT = 4;
function tidy2(n) {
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
      return unit === "%" ? tidy2(value2 * (kind === "lengthX" ? frame.width : frame.height) / 100) : void 0;
    case "angle":
      return unit === "deg" || unit === "" ? value2 : void 0;
    case "number":
      return unit === "" ? value2 : void 0;
    case "gain":
      return unit === "db" || unit === "" ? value2 : void 0;
    case "rate":
      return unit === "fps" || unit === "" ? value2 : void 0;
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
    case "rate":
      return 'a rate ("12fps")';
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
    case "rate":
      return "fps";
    default:
      return void 0;
  }
}
var ANY_FRAME = { width: 1, height: 1 };
function settle2(v, kind) {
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
function settlePaint(n) {
  if (n === void 0)
    return;
  if ("op" in n) {
    if (n.op === "call")
      n.args.forEach(settlePaint);
    else {
      settlePaint(n.a);
      if (n.op !== "neg")
        settlePaint(n.b);
    }
  } else if (n.kind === "expr")
    settlePaint(n.node);
  else if (n.kind === "paint") {
    for (const place3 of n.places ?? [])
      settle2(place3 ?? void 0, "percent");
    const known = GRADIENTS[n.paint];
    for (const { name: name2, value: value2 } of n.values ?? [])
      settle2(value2, Object.hasOwn(known, name2) ? known[name2].kind : void 0);
  }
}
var tuplesOf = (c) => [c.start, ...c.steps.flatMap((step) => "hold" in step ? [] : [step.values])];
function slotsOf(name2, place3) {
  const found = place3 === null ? "anywhere" : findProperty(name2, place3);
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
          if (block.place !== "scene" && isOldSwitch(s.name, s.chain.start))
            s.name = "motionblur";
          const slots = slotsOf(s.name, block.place);
          for (const tuple2 of tuplesOf(s.chain)) {
            tuple2.forEach((v, i) => settle2(v, slots[i]));
            tuple2.forEach(settlePaint);
          }
          break;
        }
        case "moveProp": {
          const slots = slotsOf(s.name, block.place);
          s.amounts.forEach((v, i) => settle2(v, slots[i]));
          break;
        }
        case "bg":
          tuplesOf(s.chain).forEach((tuple2) => tuple2.forEach(settlePaint));
          break;
        case "let":
          settlePaint(s.value);
          break;
        case "music":
          settle2(s.gain, "gain");
          break;
        case "scene":
          if (s.origin !== void 0)
            ["lengthX", "lengthY", "length"].forEach((kind, i) => settle2(s.origin[i], kind));
          stack.push({ body: s.body, place: "scene" });
          break;
        case "element":
          stack.push({ body: s.body, place: s.element });
          break;
        case "repeat":
        case "each":
        case "use":
          if (s.kind === "each")
            s.items.forEach((item) => item.forEach(settlePaint));
          if (s.kind === "use")
            s.args.forEach((arg) => settlePaint(arg.value));
          stack.push({ body: s.body, place: "group" });
          break;
        case "def":
          s.params.forEach((p) => settlePaint(p.default));
          stack.push({ body: s.body, place: null });
          break;
        case "em":
          stack.push({ body: s.body, place: "text" });
          break;
        default:
          break;
      }
    }
  }
}
function num2(v) {
  const first2 = plainNumber(v.value) + v.unit;
  return v.more === void 0 ? first2 : `(${first2}${v.more.map((p) => ` ${p.value < 0 ? "-" : "+"} ${plainNumber(Math.abs(p.value))}${p.unit}`).join("")})`;
}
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
    case "paint":
      return paint(v);
    case "expr":
      return "op" in v.node && v.node.op !== "call" ? `(${node(v.node)})` : "kind" in v.node && v.node.kind !== "var" && v.node.kind !== "paint" ? `(${value(v.node)})` : node(v.node);
    case "mix": {
      const [a, b] = v.of.map(value);
      const mixed = b === void 0 ? a : `mix(${a}, ${b}, ${plainNumber(timesHundred(v.t))}%)`;
      return v.alpha === 1 ? mixed : `alpha(${mixed}, ${plainNumber(timesHundred(v.alpha))}%)`;
    }
    case "lost":
      return "?";
  }
}
function paint(v) {
  const parts = v.stops.map((stop, i) => {
    const place3 = v.places?.[i];
    if (!place3)
      return inBrackets(stop);
    const at = inBrackets(place3);
    return `${inBrackets(stop)} ${at.startsWith("-") ? `(${at})` : at}`;
  });
  if (v.angle !== void 0)
    parts.push(`${plainNumber(v.angle)}deg`);
  for (const { name: name2, value: value2 } of v.values ?? [])
    parts.push(`${name2}=${inBrackets(value2)}`);
  return `${v.paint}(${parts.join(", ")})`;
}
function strength(n) {
  if (!("op" in n) || n.op === "call")
    return 4;
  if (n.op === "neg")
    return 3;
  return n.op === "*" || n.op === "/" ? 2 : n.op === "+" || n.op === "-" ? 1 : 0;
}
function node(n) {
  if (!("op" in n))
    return n.kind === "var" ? `$${n.name}` : value(n);
  if (n.op === "call")
    return `${n.name}(${n.args.map(node).join(", ")})`;
  const own2 = strength(n);
  const side2 = (part, least2) => strength(part) < least2 ? `(${node(part)})` : node(part);
  if (n.op === "neg")
    return `-${side2(n.a, own2 + 1)}`;
  return `${side2(n.a, own2 === 0 ? 1 : own2)} ${n.op} ${side2(n.b, own2 + 1)}`;
}
var inBrackets = (v) => v.kind === "expr" ? node(v.node) : value(v);
var tuple = (values) => values.map(value).join(" ");
function time(t) {
  return (t.base.kind === "beside" ? t.base.edge === "start" ? "<" : ">" : value(t.base)) + t.offsets.map((o) => o.sign + value(o.value)).join("");
}
function comment(text2) {
  if (text2 === "")
    return "#";
  return text2.startsWith("#") ? `#${text2}` : `# ${text2}`;
}
var clause = (word, v) => v === void 0 ? "" : ` ${word} ${value(v)}`;
var timeClause = (word, t) => t === void 0 ? "" : ` ${word} ${time(t)}`;
var when = (s) => timeClause("at", s.at) + clause("for", s.duration) + timeClause("until", s.until);
var staggered = (s) => s === void 0 ? "" : clause(s.total ? "spread" : "stagger", s.by) + (s.from === void 0 ? "" : ` from ${value(s.from)}`);
var moving = (m) => (m.ease === void 0 ? "" : ` ease ${m.ease}${m.easeArgs === void 0 ? "" : `(${m.easeArgs.map(inBrackets).join(", ")})`}`) + clause("over", m.over);
var colours = (entries) => entries.map((e) => `${e.name} ${value(e.color)}`).join(", ");
function chain({ start, steps, smooth, every, loop, times, at }) {
  let out = tuple(start);
  steps.forEach((step, i) => {
    out += "hold" in step ? ` -> hold ${value(step.hold)}` : ` -> ${tuple(step.values)}${smooth && i === steps.length - 1 ? " smooth" : ""}${moving(step)}`;
  });
  return out + clause("every", every) + (loop ? " loop" : "") + clause("times", times) + timeClause("at", at);
}
function head(s) {
  switch (s.kind) {
    case "project":
      return `project ${quoteString(s.name.value)}${s.size === void 0 ? "" : ` ${value(s.size)}`}${s.fps === void 0 ? "" : ` ${value(s.fps)}`}`;
    case "palette":
      return `palette ${colours(s.entries)}${moving(s)}${timeClause("at", s.at)}`;
    case "palettes":
      return `palette${moving(s)}${clause("every", s.every)}${clause("times", s.times)}${timeClause("at", s.at)}`;
    case "paletteLine":
      return colours(s.entries);
    case "tempo":
      return `tempo ${value(s.bpm)}${s.offset === void 0 ? "" : ` offset ${time(s.offset)}`}`;
    case "music":
      return `music ${quoteString(s.path.value)}${s.from === void 0 ? "" : ` from ${time(s.from)}`}${s.gain === void 0 ? "" : ` gain ${value(s.gain)}`}`;
    case "imageDecl":
      return `image ${s.name} = ${quoteString(s.path.value)}`;
    case "let":
      return `let ${s.name} = ${value(s.value)}`;
    case "mark":
      return `mark ${s.name} at ${time(s.at)}`;
    case "seed":
      return `seed ${value(s.value)}`;
    case "lens":
      return `lens ${value(s.value)}`;
    case "bg":
      return `bg ${chain(s.chain)}`;
    case "scene": {
      let out = `scene ${s.name}`;
      if (s.duration !== void 0)
        out += ` for ${value(s.duration)}`;
      if (s.origin !== void 0)
        out += ` origin ${s.origin.map(value).join(" ")}`;
      if (s.intent !== void 0)
        out += ` intent ${quoteString(s.intent.value)}`;
      return out;
    }
    case "note":
      return `note ${quoteString(s.text.value)}`;
    case "element": {
      let out = s.element;
      for (const a of s.args)
        out += ` ${value(a)}`;
      if (s.radius !== void 0)
        out += ` radius ${value(s.radius)}`;
      return out + when(s);
    }
    case "em":
      return "em";
    case "prop":
      return `${s.name} ${chain(s.chain)}`;
    case "moveProp":
      return `${s.move} ${s.name} ${tuple(s.amounts)}${clause("every", s.every)}${clause("seed", s.seed)}${timeClause("at", s.at)}`;
    case "include":
      return `include ${quoteString(s.path.value)}`;
    case "def": {
      const params = s.params.map((p) => p.name + (p.default === void 0 ? "" : ` = ${inBrackets(p.default)}`));
      return `def ${s.name}${params.length === 0 ? "" : `(${params.join(", ")})`}`;
    }
    case "use": {
      const args = s.args.map((a) => (a.name === void 0 ? "" : `${a.name}=`) + inBrackets(a.value));
      return `use ${s.name}${args.length === 0 ? "" : `(${args.join(", ")})`}${when(s)}`;
    }
    case "repeat":
      return `repeat ${value(s.count)}${s.as === void 0 ? "" : ` as ${s.as}`}${staggered(s.stagger)}${when(s)}`;
    case "each":
      return `each ${s.names.join(", ")} in ${s.items.map(tuple).join(", ")}${staggered(s.stagger)}${when(s)}`;
    case "flash":
      return `flash ${value(s.color)} ${value(s.duration)}${s.at === void 0 ? "" : ` at ${time(s.at)}`}`;
  }
}
function written(s, place3) {
  if (s.kind === "blank" || s.kind === "comment")
    return "";
  if (s.kind !== "prop" && s.kind !== "moveProp" && s.kind !== "bg")
    return head(s);
  const slots = s.kind === "bg" ? [] : slotsOf(s.name, place3);
  const settled = (values) => values.map((v, i) => {
    const own2 = { ...v };
    if (own2.kind === "paint") {
      if (own2.places !== void 0)
        own2.places = own2.places.map((p) => p && { ...p });
      if (own2.values !== void 0)
        own2.values = own2.values.map((given) => ({ ...given, value: { ...given.value } }));
      settlePaint(own2);
    } else
      settle2(own2, slots[i]);
    return own2;
  });
  if (s.kind === "moveProp")
    return head({ ...s, amounts: settled(s.amounts) });
  const { start, steps } = s.chain;
  return head({ ...s, chain: { ...s.chain, start: settled(start), steps: steps.map((step) => "hold" in step ? step : { ...step, values: settled(step.values) }) } });
}
var hasBlock = (s) => isHeader(s) && s.body.length > 0;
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
var POSITIONS = /* @__PURE__ */ new Set(["span", "idSpan", "nameSpan", "nameSpans", "asSpan", "easeSpan"]);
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
      if (isHeader(s) && isHeader(t))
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
    'Every word on the line can be read, but together they do not make a statement. The message says what was expected and what was found instead. The usual cases are a value that is missing (a "scale" with nothing after it), a clause given twice (two "for" in one header), a statement in a place it cannot be (a "project" inside a scene, an element under an element that is not a group or a panel), a part that is given too few values, too many or one it has no name for, a style with an ID or a time, an ID that is not the last thing on its line, a comment with no space after its "#", an operator outside brackets (write "rotate (3 * 30deg)"), and a property given more or fewer values than it takes. When the diagnostic carries a fix, "vs check --fix" applies it.'
  ],
  [
    "E111",
    "unknown statement",
    'A line at the top level, or a line that ends with a colon, starts with a word that is neither a statement nor a property. The statements are project, palette, tempo, music, image, let, mark, lens, seed, include, def, use, repeat, each, bg, scene, note, flash, wiggle and sway, and, under a text, em; the elements are group, panel, rect, ellipse, poly, star, line, path, text and image. It is nearly always a misspelling: the diagnostic then suggests the nearest word, and "vs check --fix" puts it in when it is one slip away and no other word is.'
  ],
  [
    "E201",
    "unknown name",
    `A word stands where a value should be, and nothing by that name is defined. An image has to be declared at the top level, as image NAME = "path", before an element can draw it; a colour is a name from the palette line or one of ${list(Object.keys(COLOR_NAMES))}; a part has to be defined with def NAME: at the top level before "use" can draw it, in the file or in one it includes; any other name has to be defined with let NAME = VALUE. The code is also given to a function that does not exist, to a variable such as "$i" outside a loop that gives it, and to a let or a palette colour that is defined in terms of itself. Correct the spelling (the diagnostic suggests the nearest name that exists, and never puts in a colour by itself) or add the definition.`
  ],
  [
    "E202",
    "unknown property",
    `A line inside a block starts with a word that is not a property. An element takes ${list(propertiesOf2("element"))}, each on the kinds of element it applies to; a scene and the top level take the camera properties ${list(propertiesOf2("camera"))} and the finish properties ${list(propertiesOf2("finish"))}. The diagnostic suggests the nearest property that can be written in that place, and "vs check --fix" puts it in when it is one slip away and no other is.`
  ],
  [
    "E203",
    "unknown easing",
    `The name after "ease" is not an easing. The easings are ${list(Object.keys(EASINGS))}, and three that are given numbers: ${list(Object.values(EASE_FUNCTIONS))}. A step with no "ease" uses ${DEFAULT_EASE}. The diagnostic suggests the nearest name, and "vs check --fix" puts it in when it is one slip away and no other is.`
  ],
  [
    "E204",
    "wrong unit",
    'A value has a unit, or is a kind of value, that its place cannot take. Times and durations are written in s, ms, f, b or bar; a length in px, or as a percent of the frame for the X and Y of "pos" and "look"; a percent in %, or as a bare ratio, so that "scale 1.05" is 105%; an angle in deg; a gain in db; the rate of "step" in fps. The code is also given to a unit the language does not have ("40pt"), to a string or a colour where a number is needed, and to "none" where a colour is required. Rewrite the value in a unit the message names.'
  ],
  [
    "E205",
    "unknown mark or scene",
    'A point in time is given by a name that is not defined. A time can be a mark (declared with mark NAME at TIME), an edge of a scene written NAME.start or NAME.end, where "next" is the scene after this one, "scene.start" or "scene.end" for the scene the line is in, or "end" for the end of the block the line is in. The code is also given to a mark defined in terms of itself and to "scene.start" outside every scene. Check the spelling against the marks and the scenes of the file; the diagnostic suggests the nearest one, and leaves it to you to put it in.'
  ],
  [
    "E206",
    "duplicate name or ID",
    'Something that has to be unique is defined twice. Statement IDs (the "#name" at the end of a line) are unique in a file, and inside a part or a loop unique in it, since every copy has its own; the names of parts are unique, and so are those of the values one part or loop gives; lets, palette colours and marks share one set of names, which cannot include the names of the built-in colours, "none" or "end"; images have a set of their own, and so have scenes, none of which can be called "top"; a palette in a scene names each colour once; and a file has one project, one tempo, one music, one lens and one seed line. Rename or remove the second definition: the message gives the line of the first.'
  ],
  [
    "E208",
    "unknown font",
    `The family named by "font" is not one that can be used. The fonts that come with Videoscript are ${list(BUNDLED_FONTS)}, and the message lists every family the project can use. The name is written in quotes, and upper and lower case matter. The diagnostic suggests the nearest family, and "vs check --fix" puts it in when it is one slip away and no other is. A font of your own is written as the path of its file from the folder of the .vs file, such as "assets/Mine.ttf": a TTF, an OTF, a WOFF or a WOFF2 with one font in it. For a file the code says that it was not found, or why it cannot be read as a font.`
  ],
  [
    "E209",
    "value out of range",
    'The value is the right kind of thing and outside what its place allows. Examples are a frame size or a frame rate beyond the limits, a frame with an odd number of pixels on a side, a piece of more than 500,000 frames, an opacity, trim, vignette or grain outside 0% to 100%, a negative size, radius or stroke width, a polygon or a star with fewer than three sides or points, a weight that is not a whole number from 1 to 1000, a temperature outside -1 to 1, a musical position that does not exist (bars, beats and sixteenths count from 1), a word that is not one of the choices of "blend", "motionblur", "clip", "flat", "align" or "figures", a mask that cannot be one (the element itself, a group around it, something in another panel, something that is never there at the same time), groups or brackets nested too deep, parts more than 16 deep in each other, a piece of more than 20,000 layers, where every copy that "repeat" and "each" make counts with all that is in it, path data that cannot be read to its end, and a number or a time too large to use. The message gives the range that is allowed, or says what is wrong at the place it points to.'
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
    'The property exists, and the place it is written in cannot take it. Some properties belong to certain elements: "radius" to a rect or a panel; "clip" to a panel; "font", "weight", "color", "align", "tracking", "leading", "wrap", "fit", "figures" and the "em" block to a text; "fill" to shapes and panels, "dash" and "trim" to shapes; and a group takes only "pos", "scale", "rotate", "tilt", "opacity", "blend", "blur", "shadow", "glow", "flat", "mask" and "step". A property of an element cannot be written directly in a scene, and a camera or finish property cannot be written under an element. The code is also given when a property that is fixed for the whole element, such as "blend" or "font", is animated, when something with a colour that changes over time is "none" at one end, when a "smooth", a "wiggle" or a "sway" is asked of a colour, and when a "wiggle" or a "sway" is asked of an effect. And it is given under "em" to what is about a whole text, such as "align" or "wrap": there is room there only for how the marked words look. Move the line to where it belongs; the colour of a text is "color", and of a shape "fill".'
  ],
  [
    "E213",
    "path on the network",
    'An image, a music line, an include line or a font names a file on another machine: a path that starts with two slashes or two backslashes, or with "file://" and the name of a host. Only looking for such a file connects to that machine and tells it who you are, so nothing is looked for and the file does not compile. Copy the file into the folder of the .vs file and name it from there. A project that is on a network drive or a share as a whole works: a path relative to the .vs file is never refused.'
  ],
  [
    "E214",
    "a calculation without a result",
    'What stands in brackets, or a function, can be read and comes to nothing. Units are added when one place could take both ("50% - 40px", "1b + 2f") and not otherwise ("10deg + 5px"); "*" and "/" take one plain number ("3 * 30deg"), so two lengths have no product; nothing is divided by zero; two numbers are compared in one unit; and a function was given too few values, too many or the wrong kind: the message shows how it is written. A point in time (a mark, "end", the edge of a scene) can be moved by a time where a time stands, as in "at (hit + 1b - 2f)", and nothing else is done with it: a let cannot hold one, and mark NAME at TIME can. Change the calculation so that the units fit.'
  ],
  [
    "E215",
    "two paints that cannot turn into each other",
    'A move goes from one paint to another, and the two are not of one kind. A colour turns into a colour, and a gradient into one of its own kind with as many colours: each colour, its place and the numbers of the gradient then change by themselves. So "red" does not turn into "linear(red, blue)", nor "linear(...)" into "radial(...)", nor two colours into three, nor a "glow" that shines in the colours of what it is on into one with a colour of its own. The same holds for all the lines about one paint, or one effect, of an element when one of them changes over time. Write a plain colour as a gradient whose colours are all the same, as in "linear(red, red) -> linear(red, blue)"; write a colour twice where one end has fewer; or draw two elements and fade the upper one with "opacity".'
  ],
  [
    "E216",
    "nothing to count in this text",
    'A text has a "count" line, and nothing in its string says where the number goes. That place is a pair of braces: text "{}%" with count 0 -> 100 runs from 0% to 100%, and "{,}" puts commas between the thousands. The number keeps the decimals that the last value of the count is written with. Put the braces into the text, or take the "count" line out.'
  ],
  [
    "E217",
    "a drawing that cannot be read",
    "The file that an svg line names is there, and it is not a drawing: it is empty, it is not XML, a tag in it is never closed, or the first one is not <svg>. The message says what is wrong and on which line of that file. What is left of such a file would be a guess at the drawing, so it is an error and not a picture with holes in it. Open the file in a browser or in the program it came from, and export it again as plain SVG. For a file that is not there at all the code is W405."
  ],
  [
    "E301",
    "scene needs a duration",
    'A scene header has no "for". Scenes play one after another and the piece ends when the last one does, so each has to say how long it lasts, as in "scene logo for 2s:". The duration can be in seconds, milliseconds, frames, beats or bars.'
  ],
  [
    "E302",
    "element extends past its scene",
    'The "at" and "for" of an element put its start or its end after the end of the scene, the group or the piece it is in, where it could never be drawn. The same code is given to a camera or finish animation, or a palette, written in a scene that would still be running when the scene ends, since the value goes back there; to a property or a flash that starts when its block is already over; and to music that starts "from" a point past the end of its file. A bare time on a property of an element counts from the start of that element and not of its scene, which is the usual cause. Another is an "at" after several steps: it moves all of them, and not the last one alone. What ends with "until" can be there past its scene, up to the end of the piece, when it stands directly in the scene. Shorten the "for" or the "over", start earlier, make the scene longer, or write a camera move that should run across scenes at the top level.'
  ],
  [
    "E303",
    "zero or negative duration",
    'Something that takes time was given none. A scene, an element, a flash and each step of an animation last longer than zero, and a scene or an element lasts at least one frame. The code is also given to a step with no "over" that is not the last of its chain, because it would take all the time that is left, to a last step that finds none left, to what starts again with "every" before it is over, and to an "until" that comes before the start. Give the duration a positive value, or add the "over" that is missing.'
  ],
  [
    "E304",
    "time before the start",
    'A time works out to be earlier than the start of the block it is written in. A bare time counts from the start of the enclosing element, scene or piece, so the cause is usually a subtraction that reaches back too far ("at hit-2s", "at end-3s"), or a mark or a scene edge that lies before the block. The code is given to the "at" of an element, an animation or a flash, to a mark before the start of the piece, and to music that starts "from" a negative time.'
  ],
  [
    "E305",
    "overlapping animations of one property",
    'Two statements set the same property over the same time. Several statements may animate one property of an element one after another, each with its own "at", as long as no two cover the same time or start together. A property that is fixed for the whole element can be set once; two flashes cannot overlap; and two palettes in a scene cannot change one colour at the same time. A scene may set what the top level sets or animates: for the length of the scene its own value counts. Join the statements into one chain with several steps, or move one with "at" so that it starts when the other has ended.'
  ],
  [
    "E306",
    "a part that uses itself",
    'The lines of a part use the part they belong to, directly or by way of other parts, so drawing it once would never come to an end. The message gives the way round, as in "a, b, a", and the line it points to is the one that closes the circle. Take that "use" out. For something inside itself a few times over, define one part for each size, or draw the copies with "repeat" and work out their sizes from "$i".'
  ],
  [
    "E307",
    "a file that cannot be included",
    "The file an include line names is not there or cannot be read, or it is being read already: a file cannot include itself, nor one that includes it. Paths are relative to the folder of the .vs file that is compiled, and that holds for a line in an included file too, wherever that file is. Check the path, its spelling and its upper and lower case; where two files include each other, move what both need into a third."
  ],
  [
    "E308",
    "nothing before this",
    'A time counts from "<" or ">", and there is nothing it could count from. "<" is the start of the statement before and ">" its end: for an element, the element before it in the same scene or group; for an animation, the one before it in the same element, which is any line that changes over time or has an "at"; for a flash or a palette in a scene, the one before it. A loop counts as one statement, from its first copy to its last. The code is given to the first of its kind in a block, to a mark or another line that has no such neighbour, and to a ">" after something that has no end of its own and lasts as long as its block: give that one a "for", an "over" or a "times", or count from its start with "<".'
  ],
  [
    "E309",
    "a place that cannot be reached by name",
    'Where "pos" and "look" take numbers they also take the name of an element or of a word, and what is named here has no place that could be worked out. Either it belongs to another scene, and each scene has a space of its own: an element is reached from within its scene, or from everywhere when it stands at the top level. Or the names go round in a ring, one element standing where another does and that one where the first does, so that none of them has a place to begin with. Name something in the same scene, or write one of the places in numbers. An element that is not there yet, or not any more, is no mistake: it counts where it begins, or where it ended.'
  ],
  [
    "E310",
    "no room for a transition",
    "A transition shows the end of one scene and the start of the next at the same time, so both have to be there for as long as it takes. The code is given when the scene is the first and there is none before it, when the transition is longer than one of its two scenes, and when it would begin while the one before it is still going on. Give the transition less time or the scenes more, or take it out. A first scene that comes out of a colour is written as an animation, not as a transition."
  ],
  [
    "W401",
    "unused let, image, palette colour or part",
    'A let, an image, a palette colour or a part is defined and never used. It is often the trace of a misspelling at the place where the name was meant to be used, and otherwise it is clutter. The code is also given to an "em" under a text in which no word is marked: a word is marked by a star right before and right after it, as in "one *word*". What an included file defines is not reported, since other pieces may use it. It is a warning: the file still compiles and renders. Use the name or delete its definition.'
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
  ],
  [
    "W406",
    "character not in the font",
    'A text has characters that its font has no letters for, such as an emoji, or Chinese in a font for Latin. They are left out, and the rest of the text closes up as if they were not written. The message names up to five of them, and the font; one that cannot be seen is named by its number, as U+0007. The fonts that come with Videoscript have the Latin alphabets, Inter and JetBrains Mono also Greek and Cyrillic, and none has an emoji. Leave the characters out, choose another of the fonts, or name a font file of your own, as font "assets/Mine.ttf"; an emoji or an icon is better drawn from shapes or put in as an image.'
  ],
  [
    "W407",
    "right-to-left text",
    "A text has letters of a script that is read from right to left, such as Hebrew or Arabic. Videoscript sets every line from left to right, so its words come out in the wrong order and its letters unjoined. Until it can do better, set such a line in another program and use it as an image."
  ],
  [
    "W408",
    "motion blur has a switch of its own",
    '"blur on" and "blur off" were the switch for motion blur. "blur" is a soft focus now and takes pixels, as in "blur 12px", and the switch is "motionblur on" or "motionblur off". It is a warning: the old line still means what it did. "vs fmt" and "vs check --fix" write it the new way.'
  ],
  [
    "W409",
    "an entrance and an exit that had to be shortened",
    'An element has an "in" and an "out", and with their staggers they take longer than the element is there. Both were made shorter in the same proportion, so that it still comes in whole and leaves whole, only faster than it is written. What is lost is the time in between, in which it stands and can be looked at. Give the element more time with "for", or "in" and "out" less, or a smaller stagger: in a text of many letters that is most of it.'
  ],
  [
    "W410",
    "parts of a drawing that are left out",
    "A drawing is drawn as shapes, and something in its file is not one: a mask, a filter, a pattern, a text or a picture inside the drawing. Such parts are left out, and all the others are drawn where they belong. The message names what is missing. Look at a frame of it beside the file, and if something is gone that matters, turn it into paths in the program that the drawing was made with, or use a PNG of the drawing as an image."
  ],
  [
    "W501",
    "a text that is gone before it can be read",
    '"expect text readable" asks that every text stays for as long as it takes to read it: a quarter of a second for each word, and 0.6 s at least. The time counts from when the last of its letters or words has arrived until the first of them leaves, so a long stagger is taken off it. The message names the text, the time it can be read for and the time it needs. Keep it on screen for longer, let it come in faster, or say it in fewer words.'
  ],
  [
    "W502",
    "more colours than expected",
    '"expect palette <= N" counts the colours that are seen: the names of the palette, and every colour that is written in place. Two that can hardly be told apart count as one, and one that is made with "mix" or "alpha" counts as what it is made from. The message lists what was counted. A piece holds together by its few colours, and the one too many is mostly a grey or a tint that was typed by eye: take one from the palette instead, or raise the number when the colour is meant.'
  ],
  [
    "W503",
    "more fonts than expected",
    '"expect fonts <= N" counts the families of the texts that are seen; the weights and sizes of one family count once. The message lists them. Two are enough for nearly every piece, one for what is large and one for what is read. Set the odd text in one of the others, or raise the number when the font is meant.'
  ],
  [
    "W504",
    "a text too close in colour to what is behind it",
    '"expect contrast >= N" compares every text, where it has come to rest, with the topmost opaque thing behind its middle. The measure is the one for web pages: 1 is no difference at all, 21 is black on white, 4.5 is the least for what is to be read and 3 for large type. A text over an image or a pattern is not judged, since what lies behind it is another thing for every letter. The message has the number, and what the text was compared with. Make one of the two colours darker or lighter, or lay a plain shape between them.'
  ],
  [
    "W505",
    "a text too close to the edge",
    `"expect margin >= P" asks that every text keeps its distance from the edges of the frame, as a share of the frame's shorter side. It is measured from the ink of the letters, where the text has come to rest. A text that is larger than the frame is meant to be cut and does not count. Phones and the apps on them lay buttons and captions over the edges of a video, so 4% is little, and an upright one needs more at the bottom. Move the text in, or make it smaller.`
  ],
  [
    "W506",
    "a longer standstill than expected",
    '"expect still <= T" looks for the longest time in which nothing in the picture changes but its grain, and that is longer than T. The message says from when until when. A picture that stands still looks like a video that has stopped, also where there is something to read. Keep something moving slowly: a camera that creeps in, a "sway", a slow turn. Or let the next thing begin earlier.'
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
var percent = (ratio2) => `${show(ratio2 * 100)}%`;
function hex(color) {
  const byte = (v) => Math.round(Math.min(1, Math.max(0, Number.isFinite(v) ? v : 0)) * 255).toString(16).padStart(2, "0");
  const alpha2 = byte(color[3]);
  return `#${byte(color[0])}${byte(color[1])}${byte(color[2])}${alpha2 === "ff" ? "" : alpha2}`;
}
function paint2(p) {
  if (p === null)
    return "none";
  if (p.kind === "solid")
    return hex(p.color);
  const even = p.stops.every((s, i) => Math.abs(s.at - i / (p.stops.length - 1)) < 1e-6);
  const inside = p.stops.map((s) => `${hex(s.color)}${even ? "" : ` ${percent(s.at)}`}`);
  for (const [name2, { kind, default: usual }] of Object.entries(GRADIENTS[p.kind])) {
    const v = p.values[name2];
    if (kind === "angle")
      inside.push(deg(v));
    else if (v !== usual)
      inside.push(`${name2}=${percent(v)}`);
  }
  return `${p.kind}(${inside.join(", ")})`;
}
function namesIn2(color, changing) {
  if (Array.isArray(color))
    return [];
  if ("name" in color)
    return Object.hasOwn(changing, color.name) ? [color.name] : [];
  return color.mix.flatMap((c) => namesIn2(c, changing));
}
function partsAt(track, still, frame) {
  const keys = track?.keys ?? [];
  if (keys.length === 0)
    return [still];
  if (frame <= keys[0].f)
    return [keys[0].c];
  if (frame >= keys[keys.length - 1].f)
    return [keys[keys.length - 1].c];
  const next = nextKey(keys, frame);
  return keys[next].ease?.kind === "hold" ? [keys[next - 1].c] : [keys[next - 1].c, keys[next].c];
}
function quoted(text2) {
  const MOST3 = 40;
  return quoteString(text2.length > MOST3 ? `${text2.slice(0, MOST3 - 3)}...` : text2);
}
var name = (id) => isGiven(id) ? `#${id}` : id;
var frames = (start, end) => `frames ${show(start)} to ${show(end - 1)}`;
function movingUntil(track, frame) {
  const keys = track?.keys;
  if (keys === void 0)
    return null;
  for (let i = 1; i < keys.length; i++) {
    const a = keys[i - 1];
    const b = keys[i];
    if (a.f <= frame && frame < b.f)
      return isMove(a, b) ? b.f : null;
  }
  return null;
}
function entry(text2, tracks, frame, follows = []) {
  let until = null;
  for (const track of tracks) {
    const end = movingUntil(track, frame);
    if (end !== null && (until === null || end > until))
      until = end;
  }
  const notes = until === null ? [] : [`moving until frame ${show(until)}`];
  for (const [kind, does] of [["wiggle", "wiggles"], ["sway", "sways"]])
    if (tracks.some((track) => track !== void 0 && "moves" in track && track.moves?.some((m) => m.kind === kind)))
      notes.push(does);
  if (follows.length > 0)
    notes.push(`follows ${list([...new Set(follows)])}`);
  return notes.length === 0 ? text2 : `${text2} (${notes.join(", ")})`;
}
function where(tl, id) {
  const s = Object.hasOwn(tl.statements, id) ? tl.statements[id] : void 0;
  return s === void 0 ? "" : `${s.file}:${s.line}`;
}
function origin(tl, id) {
  const copy = Object.hasOwn(tl.statements, id) ? tl.statements[id].copy : void 0;
  if (copy === void 0)
    return "";
  return copy.n === void 0 ? `the part ${copy.part}` : `copy ${copy.i + 1} of ${copy.n} ($i ${copy.i}, $n ${copy.n}, $t ${show(copy.t)}${copy.d === void 0 ? "" : `, $d ${copy.d}`})`;
}
function radiusOf({ shape, picture }) {
  const drawn2 = shape ?? picture?.layers[0]?.shape ?? null;
  return (picture?.clip ?? picture?.edge)?.at.radius ?? (drawn2?.kind === "rect" ? drawn2.radius : void 0);
}
function what(tl, layer, draw) {
  if (draw.kind === "backdrop")
    return "bg";
  if (draw.kind === "picture") {
    if (layer.shape?.kind !== "rect")
      return ["group", origin(tl, layer.id), "drawn as one picture"].filter((part) => part !== "").join(", ");
    const radius = radiusOf(draw) ?? layer.shape.radius;
    return `panel ${show(draw.width)}x${show(draw.height)}${radius === 0 ? "" : ` radius ${show(radius)}`}`;
  }
  if (draw.kind === "text")
    return `text ${quoted(layer.words ?? "")} ${show(draw.width)}x${show(draw.height)}`;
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
    case "glyphs":
      return `letters ${show(shape.w)}x${show(shape.h)}`;
  }
}
function shared(shares2, pixels, now) {
  if (shares2.every((track) => track === void 0))
    return "";
  const at = (track) => evalTrack(track, now, 0);
  return ` (${shares2.map((track) => percent(at(track))).join(" ")} of its panel${pixels.some((track) => at(track) !== 0) ? " and some pixels" : ""})`;
}
function placement2(tl, layer, frame, now, drawnOpacity, panel) {
  const t = layer.tracks;
  const at = (track, fallback) => evalTrack(track, now, fallback);
  const out = [];
  if (t.posX || t.posY || t.posZ) {
    const rest = restPosition(layer, tl.width, tl.height);
    const z = t.posZ ? ` ${px(at(t.posZ, 0))}` : "";
    const [x, y] = [at(t.posX, rest[0]) + at(t.posXShare, 0) * panel.width, at(t.posY, rest[1]) + at(t.posYShare, 0) * panel.height];
    out.push(entry(`pos ${px(x)} ${px(y)}${z}${shared([t.posXShare, t.posYShare], [t.posX, t.posY], now)}`, [t.posX, t.posY, t.posZ, t.posXShare, t.posYShare], frame));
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
  const own2 = Math.min(1, Math.max(0, at(t.opacity, 1)));
  const faded = drawnOpacity !== null && Math.abs(drawnOpacity - own2) > 1e-9;
  if (t.opacity || faded)
    out.push(entry(`opacity ${percent(own2)}${faded ? ` (${percent(drawnOpacity)} with its groups)` : ""}`, [t.opacity], frame));
  if (layer.step !== null)
    out.push(`step ${show(tl.fps / layer.step)}fps`);
  return out;
}
var paintedAt = (frame, changing) => (what2, colors, numbers = []) => entry(what2, [...numbers, ...colors.map(([track]) => track)], frame, colors.flatMap(([track, still]) => partsAt(track, still, frame)).flatMap((c) => namesIn2(c, changing)));
function filled(as, { fill, tracks, colors }, now, painted) {
  const what2 = `${as} ${paint2(now)}`;
  if (fill === null)
    return painted(what2, []);
  if (fill.kind === "solid")
    return painted(what2, [[colors.fill, fill.color]]);
  return painted(what2, fill.stops.map((s, i) => [colors[`fill.${i}`], s.color]), [...Object.keys(fill.values).map((n) => tracks[`fill.${n}`]), ...fill.stops.map((_, i) => tracks[`fill.at.${i}`])]);
}
function edged({ stroke, tracks, colors }, now, painted) {
  const dash = now.dash === null ? "" : ` dash ${now.dash.map(px).join(" ")}`;
  return painted(`stroke ${hex(now.color)} ${px(now.width)}${dash}`, [[colors.stroke, stroke.color]], [tracks.strokeWidth]);
}
function effect2({ effects }, { kind, values, colors }, painted) {
  const [numbers, paints] = [[...values], [...colors]];
  const parts = EFFECTS[kind].slots.map((slot) => {
    if (slot.kind === "color")
      return paints.length === 0 ? "" : hex(paints.shift());
    const v = numbers.shift() ?? 0;
    return slot.kind === "percent" ? percent(v) : slot.kind === "length" ? px(v) : show(v);
  });
  const own2 = effects.find((other) => other.kind === kind);
  return painted([kind, ...parts].filter((part) => part !== "").join(" "), (own2?.colors ?? []).map((still, i) => [own2.colorTracks[i], still]), Object.values(own2?.tracks ?? {}));
}
function lettering(layer, draw, painted) {
  if (draw.shape?.kind !== "glyphs")
    return [];
  const out = [];
  const [, font, weight] = /^(.*):(\d+):\d+:[0-9a-f]+$/.exec(draw.shape.glyphs[0]?.g ?? "") ?? [];
  if (font !== void 0)
    out.push(`font ${quoteString(font)}`);
  out.push(`size ${px(draw.shape.size)}`);
  if (weight !== void 0)
    out.push(`weight ${weight}`);
  out.push(filled("color", layer, draw.fill, painted));
  if (draw.stroke !== null)
    out.push(edged(layer, draw.stroke, painted));
  return out;
}
function around2(pieces) {
  let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const { shape, slot } of pieces) {
    if (shape === null || slot === null || !("x" in slot))
      continue;
    const { w, h } = shapeBox(shape);
    [x0, y0, x1, y1] = [Math.min(x0, slot.x - w / 2), Math.min(y0, slot.y - h / 2), Math.max(x1, slot.x + w / 2), Math.max(y1, slot.y + h / 2)];
  }
  return { width: Math.max(0, x1 - x0), height: Math.max(0, y1 - y0) };
}
function appearance(layer, draw, frame, now, painted) {
  const t = layer.tracks;
  const out = [];
  if (t.w || t.h)
    out.push(entry(`size ${px(draw.width)} ${px(draw.height)}${shared([t.wShare, t.hShare], [t.w, t.h], now)}`, [t.w, t.h, t.wShare, t.hShare], frame));
  const radius = radiusOf(draw);
  if (t.radius && radius !== void 0)
    out.push(entry(`radius ${px(radius)}`, [t.radius], frame));
  if (draw.trim !== null)
    out.push(entry(`trim ${percent(draw.trim[0])} ${percent(draw.trim[1])}`, [t.trimStart, t.trimEnd], frame));
  const own2 = draw.kind === "picture" ? draw.picture?.layers.find((l) => l.id === draw.id) : draw;
  if (own2 !== void 0 && (own2.kind === "shape" || own2.kind === "backdrop"))
    out.push(filled("fill", layer, own2.fill, painted));
  const stroke = draw.picture?.edge?.stroke ?? draw.stroke;
  if (stroke !== null && draw.kind !== "text")
    out.push(edged(layer, stroke, painted));
  for (const e of draw.effects)
    out.push(effect2(layer, e, painted));
  if (draw.blur !== 0)
    out.push(entry(`blur ${px(draw.blur)}`, [t.blur, t.dBlur], frame));
  if (draw.kind !== "backdrop") {
    if (draw.ax !== 0.5 || draw.ay !== 0.5)
      out.push(`anchor ${percent(draw.ax)} ${percent(draw.ay)}`);
    if (draw.blend !== "normal")
      out.push(`blend ${draw.blend}`);
    if (layer.kind === "group" && layer.shape !== null && !layer.clip)
      out.push("clip off");
    if (layer.kind === "group" && layer.shape === null && layer.flat)
      out.push("flat on");
    if (draw.mask !== null)
      out.push(`mask ${draw.mask.layer.id}${draw.mask.invert ? " invert" : ""}`);
    if (!layer.motionBlur)
      out.push("motionblur off");
  }
  return out;
}
var explainAt = (tl, frame) => describedAt(tl, frame).text;
function describedAt(tl, frame) {
  const lines = [];
  const of = /* @__PURE__ */ new Map();
  const done = () => ({ text: lines.map((l) => `${l}
`).join(""), of });
  const seconds3 = (f) => `${show(f / tl.fps)}s`;
  if (!(tl.duration > 0)) {
    lines.push(tl.scenes.length === 0 ? "the piece has no frames: it has no scenes" : "the piece has no frames");
    return done();
  }
  if (!Number.isFinite(frame)) {
    lines.push(`${String(frame)} is not a frame number`);
    return done();
  }
  if (frame < 0 || frame >= tl.duration) {
    const runs = `the piece runs from frame 0 to frame ${show(tl.duration - 1)} (${seconds3(tl.duration)} at ${show(tl.fps)} fps)`;
    lines.push(`frame ${show(frame)} is ${frame < 0 ? "before the start" : "past the end"}: ${runs}`);
    return done();
  }
  lines.push(`frame ${show(frame)} of ${show(tl.duration)} (${seconds3(frame)} of ${seconds3(tl.duration)}), ${show(tl.width)}x${show(tl.height)} at ${show(tl.fps)} fps`);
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
  if (scene !== null && Object.keys(scene.colors).length > 0) {
    const meaning = meaningAt(tl, scene, frame);
    lines.push(`palette: ${Object.entries(scene.colors).map(([color, track]) => entry(`${color} ${hex(meaning({ name: color, alpha: 1 }))}`, [track], frame, partsAt(track, [0, 0, 0, 0], frame).flatMap((c) => namesIn2(c, scene.colors)))).join(", ")}`);
  }
  const cam = cameraTracks(tl, scene);
  const at = (track, fallback) => evalTrack(track, frame, fallback);
  const focus = () => {
    const things = focusOf(tl, scene).filter(({ weight }) => at(weight, 0) !== 0);
    const names = things.map(({ of: of2 }) => of2 === null ? "the point it looks at" : name(of2));
    return entry(`dof ${px(at(cam.dof, 0))}${names.length === 0 ? "" : ` focus ${names.length > 1 ? "between " : ""}${list(names)}`}`, [cam.dof, ...things.map(({ weight }) => weight)], frame);
  };
  lines.push(`camera: ${[
    entry(`look ${px(at(cam.lookX, tl.width / 2))} ${px(at(cam.lookY, tl.height / 2))} ${px(at(cam.lookZ, 0))}`, [cam.lookX, cam.lookY, cam.lookZ], frame),
    entry(`zoom ${percent(at(cam.zoom, 1))}`, [cam.zoom], frame),
    entry(`orbit ${deg(at(cam.yaw, 0))} ${deg(at(cam.pitch, 0))}`, [cam.yaw, cam.pitch], frame),
    entry(`roll ${deg(at(cam.roll, 0))}`, [cam.roll], frame),
    ...at(cam.dof, 0) === 0 ? [] : [focus()]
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
  const { clock, panel } = layersAt(tl, frame, layerIndex(tl), scene);
  const paints = (layer) => paintedAt(frame, (tl.scenes.find((s) => s.name === layer.scene) ?? scene)?.colors ?? {});
  const shown = /* @__PURE__ */ new Set();
  const describe3 = (layer, kind, values, more = []) => {
    shown.add(layer.id);
    const parts = [name(layer.id), kind, layer.parent === null ? "" : `in ${name(layer.parent)}`, where(tl, layer.id)];
    const head2 = parts.filter((p) => p !== "").join("  ");
    lines.push(`  ${head2}`);
    const became = Object.hasOwn(tl.statements, layer.id) ? tl.statements[layer.id].became : void 0;
    of.set(layer.id, { head: head2, became, values, more });
    if (became !== void 0)
      lines.push(`    came to: ${became}`);
    if (values.length > 0)
      lines.push(`    ${values.join(", ")}`);
    for (const line of more)
      lines.push(`    ${line}`);
  };
  const describeText = (text2, whole, among) => {
    const pieces = tl.layers.filter((l) => l.of === text2.id);
    const drawn2 = pieces.flatMap((piece2) => {
      const draw = among.find((l) => l.id === piece2.id);
      return draw === void 0 ? [] : [{ piece: piece2, draw }];
    });
    const looks = /* @__PURE__ */ new Map();
    for (const { piece: piece2, draw } of drawn2) {
      const look2 = lettering(piece2, draw, paints(piece2)).join(", ");
      looks.set(look2, [...looks.get(look2) ?? [], quoted(piece2.words ?? "")]);
    }
    const one = drawn2[0].draw;
    const opacity = (whole?.opacity ?? 1) * Math.max(...drawn2.map(({ draw }) => draw.opacity));
    const now = clock(text2, frame);
    describe3(text2, what(tl, text2, { ...one, ...around2(pieces) }), [
      ...placement2(tl, text2, frame, now, opacity, panel(text2, frame)),
      ...looks.size === 1 ? looks.keys() : [],
      ...appearance(text2, { ...whole ?? one, ax: text2.anchorX, ay: text2.anchorY }, frame, now, paints(text2))
    ], looks.size === 1 ? [] : [...looks].map(([look2, words]) => `${words.join(", ")}: ${look2}`));
  };
  const masks = /* @__PURE__ */ new Map();
  const tell = (layers) => {
    for (const draw of layers) {
      const layer = byId.get(draw.id);
      if (layer === void 0 || shown.has(layer.of ?? ""))
        continue;
      if (draw.mask !== null)
        masks.set(draw.mask.layer.id, draw.mask.layer);
      const whole = layer.of === null ? void 0 : byId.get(layer.of);
      if (whole !== void 0) {
        describeText(whole, null, layers);
        continue;
      }
      if (draw.picture !== null && layer.words !== null) {
        describeText(layer, draw, draw.picture.layers);
        continue;
      }
      const [now, painted] = [clock(layer, frame), paints(layer)];
      const placed2 = draw.kind === "backdrop" ? [] : placement2(tl, layer, frame, now, draw.opacity, panel(layer, frame));
      describe3(layer, what(tl, layer, draw), [...placed2, ...draw.kind === "text" ? lettering(layer, draw, painted) : [], ...appearance(layer, draw, frame, now, painted)]);
      if (draw.picture !== null)
        tell(draw.picture.layers.filter((child) => child.id !== draw.id));
    }
  };
  if (recipe.picture.layers.length === 0)
    lines.push("drawn: nothing");
  else
    lines.push("drawn, back to front:");
  tell(recipe.picture.layers);
  if (masks.size > 0)
    lines.push("masks, which are not drawn themselves:");
  for (const mask of masks.values())
    tell([mask]);
  const alive = (layer) => {
    let cur = layer;
    for (let i = 0; cur !== void 0 && i < 64; i++) {
      if (!(frame >= cur.start && frame < cur.end))
        return false;
      cur = cur.parent === null ? void 0 : byId.get(cur.parent);
    }
    return true;
  };
  const groups = tl.layers.filter((l) => l.kind === "group" && alive(l) && !shown.has(l.id));
  if (groups.length > 0)
    lines.push("groups:");
  for (const group of groups)
    describe3(group, origin(tl, group.id), placement2(tl, group, frame, clock(group, frame), null, panel(group, frame)));
  const named2 = Object.keys(tl.statements).filter((id) => {
    const s = tl.statements[id];
    return !byId.has(id) && frame >= s.start && frame < s.end;
  });
  if (named2.length > 0)
    lines.push("named statements in effect:");
  for (const id of named2) {
    const s = tl.statements[id];
    lines.push(`  ${name(id)}  ${s.file}:${s.line}  ${frames(s.start, s.end)}`);
    if (s.became !== void 0)
      lines.push(`    came to: ${s.became}`);
  }
  return done();
}

// packages/lang/dist/board/stage.js
var MAX_PARENT_DEPTH4 = 64;
function wholeFrames(start, end) {
  const first2 = Math.ceil(start);
  const last = Math.ceil(end) - 1;
  return first2 <= last ? { first: first2, last } : null;
}
function once(make) {
  const made2 = /* @__PURE__ */ new Map();
  return (key) => {
    let value2 = made2.get(key);
    if (value2 === void 0)
      made2.set(key, value2 = make(key));
    return value2;
  };
}
function stageOf(tl, byId, scene, { first: first2, last }) {
  const life = /* @__PURE__ */ new Map();
  const layers = tl.layers.filter((layer) => {
    const span = { first: first2, last };
    let cur = layer;
    for (let i = 0; cur !== void 0 && i < MAX_PARENT_DEPTH4; i++) {
      span.first = Math.max(span.first, Math.ceil(cur.start));
      span.last = Math.min(span.last, Math.ceil(cur.end) - 1);
      cur = cur.parent === null ? void 0 : byId.get(cur.parent);
    }
    if (!(span.first <= span.last))
      return false;
    life.set(layer.id, span);
    return true;
  });
  const own2 = { ...tl, layers };
  const index = layerIndex(own2);
  return {
    tl: own2,
    first: first2,
    last,
    life,
    parentOf: (layer) => layer.parent === null ? void 0 : index.byId.get(layer.parent),
    isMask: (layer) => index.masks.has(layer.id) || around(layer, index.byId, (group) => index.masks.has(group.id)) !== null,
    at: once((frame) => layersAt(own2, frame, index, scene)),
    camera: once((frame) => cameraPose(own2, frame, frame, scene)),
    cameraTracks: cameraTracks(tl, scene),
    finishTracks: finishTracks(tl, scene),
    colorTracks: scene.colors
  };
}
function boxAt(places, layer) {
  const { width, height } = places.box(layer);
  return { x0: -layer.anchorX * width, y0: -layer.anchorY * height, x1: (1 - layer.anchorX) * width, y1: (1 - layer.anchorY) * height };
}
var boxOf = (stage, layer, frame) => boxAt(stage.at(frame), layer);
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
function cutTo(outline, by) {
  const turned2 = by.reduce((sum, b, i) => {
    const a = by[(i + by.length - 1) % by.length];
    return sum + a.x * b.y - b.x * a.y;
  }, 0);
  if (turned2 === 0)
    return [];
  let rest = outline;
  by.forEach((b, i) => {
    const a = by[(i + by.length - 1) % by.length];
    const inside = (p) => Math.sign(turned2) * ((b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x));
    rest = rest.flatMap((q, k) => {
      const o = rest[(k + rest.length - 1) % rest.length];
      const [from, to] = [inside(o), inside(q)];
      const part = from / (from - to);
      const cut = from >= 0 !== to >= 0 ? [{ u: o.u + (q.u - o.u) * part, v: o.v + (q.v - o.v) * part, x: o.x + (q.x - o.x) * part, y: o.y + (q.y - o.y) * part }] : [];
      return to >= 0 ? [...cut, q] : cut;
    });
  });
  return rest;
}
function outlineOf(tl, places, parentOf, viewProj, layer, frame, whole = false) {
  let outline = outlineIn(tl, viewProj, places.world(layer, frame), boxAt(places, layer), whole);
  for (let cur = parentOf(layer), i = 0; !whole && cur !== void 0 && i < MAX_PARENT_DEPTH4; i++, cur = parentOf(cur)) {
    if (isPanel(cur) && cur.clip)
      outline = cutTo(outline, outlineIn(tl, viewProj, places.world(cur, frame), boxAt(places, cur), true));
  }
  return outline;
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

// packages/lang/dist/explain-element.js
var MAX_PARENT_DEPTH5 = 64;
var MOST_NAMES = 12;
var HAIR = 1e-3;
var some = (names) => `${names.slice(0, MOST_NAMES).join(", ")}${names.length > MOST_NAMES ? ` and ${names.length - MOST_NAMES} more` : ""}`;
var seconds = (tl, frame) => `${show(frame / tl.fps)}s`;
function elementOf(tl, { byId }, id) {
  const found = byId.get(id);
  if (found === void 0)
    return null;
  const layer = (found.of === null ? void 0 : byId.get(found.of)) ?? found;
  const above = (l) => {
    const all = [];
    for (let cur = l.parent === null ? void 0 : byId.get(l.parent); cur !== void 0 && all.length < MAX_PARENT_DEPTH5; cur = cur.parent === null ? void 0 : byId.get(cur.parent))
      all.push(cur);
    return all;
  };
  const holds = layer.kind === "group" && layer.shape === null;
  return { layer, groups: above(layer), drawn: holds ? tl.layers.filter((l) => l !== layer && !(l.kind === "group" && l.shape === null) && above(l).includes(layer)) : [layer] };
}
var childrenOf = (tl, group) => tl.layers.filter((l) => l.parent === group.id && l.of !== group.id);
function lifeOf({ layer, groups }) {
  const all = [layer, ...groups];
  return wholeFrames(Math.max(...all.map((l) => l.start)), Math.min(...all.map((l) => l.end)));
}
function movesOf(tracks) {
  return tracks.flatMap((track) => {
    const keys = track?.keys ?? [];
    return keys.slice(1).flatMap((b, i) => {
      const a = keys[i];
      if (isMove(a, b))
        return [{ from: Math.floor(a.f + HAIR), to: Math.ceil(b.f - HAIR) }];
      const same3 = "v" in a && "v" in b ? a.v === b.v : JSON.stringify("c" in a && a.c) === JSON.stringify("c" in b && b.c);
      return same3 ? [] : [{ from: Math.ceil(b.f - HAIR), to: Math.ceil(b.f - HAIR) }];
    });
  });
}
var tracksOf = ({ tracks, colors, effects }) => [...Object.values(tracks), ...Object.values(colors), ...effects.flatMap((e) => [...Object.values(e.tracks), ...Object.values(e.colorTracks)])];
function whereabouts(tl, index, { drawn: drawn2 }, frame) {
  const scene = sceneAt(tl, frame);
  const places = layersAt(tl, frame, index, scene);
  const [moving2, still] = [cameraPose(tl, frame, frame, scene).viewProj, cameraAtRest(tl).viewProj];
  const parentOf = (layer) => layer.parent === null ? void 0 : index.byId.get(layer.parent);
  const there = drawn2.filter((layer) => layer.kind !== "backdrop" && places.alive(layer));
  const outlines = (whole) => there.map((layer) => outlineOf(tl, places, parentOf, layer.fixed ? still : moving2, layer, frame, whole));
  const [all, seen] = [outlines(true), outlines(false)];
  const corners = all.flat();
  if (corners.length === 0)
    return there.length > 0 ? "behind the camera" : drawn2.some((l) => l.kind === "backdrop") ? "the whole frame" : "nothing of it is there";
  const between4 = (of) => `${show(Math.floor(Math.min(...corners.map(of)) + HAIR))} to ${show(Math.ceil(Math.max(...corners.map(of)) - HAIR))}`;
  const area = (of) => of.reduce((sum, outline) => sum + areaOf(outline), 0);
  const part = area(all) > 0 ? area(seen) / area(all) : Number(seen.some((outline) => outline.length > 0));
  return `x ${between4((c) => c.x)}, y ${between4((c) => c.y)}${part === 0 ? ", out of sight" : part < 0.995 ? `, ${Math.max(1, Math.round(part * 100))}% of it in sight` : ""}`;
}
var told = ({ head: head2, became, values, more }, at) => [
  `  ${head2}`,
  ...[...at === void 0 ? [] : [`at ${at}`], ...became === void 0 ? [] : [`came to: ${became}`], ...values.length === 0 ? [] : [values.join(", ")], ...more].map((line) => `    ${line}`)
];
function onFrame(tl, index, element2, frame) {
  const { layer, groups } = element2;
  const life = lifeOf(element2);
  const scene = sceneAt(tl, frame);
  if (life === null || frame < life.first || frame > life.last)
    return [`${name(layer.id)} is not there on frame ${show(frame)}${life === null ? ", nor on any other" : `: it is there on ${frames(life.first, life.last + 1)}`}`];
  const { of } = describedAt(tl, frame);
  const others = (title, layers, place3) => {
    const lines = layers.flatMap((l) => {
      const known = of.get(l.id);
      return known === void 0 ? [] : told(known, place3?.(l.id));
    });
    return lines.length === 0 ? [] : [title, ...lines];
  };
  const own2 = of.get(layer.id);
  return [
    `frame ${show(frame)} (${seconds(tl, frame)})${scene === null ? "" : `, in scene ${scene.name}`}`,
    ...own2 === void 0 ? [`  ${name(layer.id)}`] : told(own2),
    `it is at ${whereabouts(tl, index, element2, frame)}`,
    ...others("it is in:", groups),
    ...others("it holds:", childrenOf(tl, layer), (id) => whereabouts(tl, index, elementOf(tl, index, id), frame))
  ];
}
function overLife(tl, index, element2) {
  const { layer, groups, drawn: drawn2 } = element2;
  const life = lifeOf(element2);
  if (life === null)
    return [`${name(layer.id)} is not there on any frame`];
  const moves = /* @__PURE__ */ new Map([["", movesOf([...tracksOf(layer), ...layer.words === null ? [] : drawn2.filter((l) => l !== layer).flatMap(tracksOf)])]]);
  for (const group of groups)
    moves.set(name(group.id), movesOf(Object.values(group.tracks)));
  if (drawn2.some((l) => !l.fixed && l.kind !== "backdrop")) {
    const views = new Set(tl.scenes.filter((s) => s.start <= life.last && s.end > life.first).map((s) => cameraTracks(tl, s)));
    moves.set("the camera", [...views].flatMap(({ lookX, lookY, lookZ, zoom, yaw, pitch, roll }) => movesOf([lookX, lookY, lookZ, zoom, yaw, pitch, roll])));
  }
  const inLife = (frame) => frame >= life.first && frame <= life.last;
  const stops = [.../* @__PURE__ */ new Set([life.first, ...[...moves.values()].flat().flatMap(({ from, to }) => [from, to]).filter(inLife), life.last])].sort((a, b) => a - b);
  const others = (frame) => [...moves].flatMap(([who, all]) => {
    const until = Math.max(...all.filter(({ from, to }) => to > from && (from === frame || frame === life.first && from < frame && to > frame)).map(({ to }) => to));
    return who === "" || !(until > frame) ? [] : [`${who} moves until frame ${show(until)}`];
  });
  const lines = [];
  let before2 = null;
  for (const frame of stops) {
    const described = describedAt(tl, frame).of.get(layer.id);
    const at = whereabouts(tl, index, element2, frame);
    const { head: head2 = name(layer.id), values = [], more = [] } = described ?? {};
    if (before2 === null) {
      lines.push(head2, ...described?.became === void 0 ? [] : [`  came to: ${described.became}`]);
      const scenes = tl.scenes.filter((s) => s.start <= life.last && s.end > life.first).map((s) => s.name);
      lines.push(`there on ${frames(life.first, life.last + 1)} (${seconds(tl, life.first)} to ${seconds(tl, life.last)})${scenes.length === 0 ? "" : `, in ${scenes.length === 1 ? "scene" : "the scenes"} ${scenes.join(", ")}`}`);
      const holds = childrenOf(tl, layer).map((l) => name(l.id));
      if (holds.length > 0)
        lines.push(`holds ${some(holds)}`);
      if (index.masks.has(layer.id))
        lines.push("it is a mask, and not drawn itself");
    }
    const [fresh, news] = [values.filter((v) => !before2?.values.includes(v)), more.filter((m) => !before2?.more.includes(m))];
    const moving2 = others(frame);
    lines.push(`  frame ${show(frame)} (${seconds(tl, frame)}): ${[before2?.at === at ? "the same place" : at, ...moving2].join("; ")}`);
    if (fresh.length > 0)
      lines.push(`    ${fresh.join(", ")}`);
    lines.push(...news.map((line) => `    ${line}`));
    before2 = { at, values, more };
  }
  return lines;
}
var bareOf = (id) => id.trim().replace(/^#/, "");
function unknownElement(tl, id) {
  const names = [.../* @__PURE__ */ new Set([...tl.layers.map((l) => l.id), ...Object.keys(tl.statements)])].filter(isGiven);
  const near = nearest(bareOf(id), names);
  return `nothing is called ${name(bareOf(id))}${near === void 0 ? "" : ` \u2192 did you mean ${name(near)}?`}: ${names.length === 0 ? "no line of the file has an ID" : `the IDs are ${some(names.map(name))}`}`;
}
function explainElement(tl, id, frame = null) {
  const bare3 = bareOf(id);
  const index = layerIndex(tl);
  const element2 = elementOf(tl, index, bare3);
  let lines;
  if (element2 !== null)
    lines = frame === null ? overLife(tl, index, element2) : onFrame(tl, index, element2, frame);
  else {
    const s = Object.hasOwn(tl.statements, bare3) ? tl.statements[bare3] : void 0;
    if (s === void 0)
      return null;
    lines = [`${name(bare3)}  ${s.file}:${s.line}`, `on from ${frames(s.start, s.end)} (${seconds(tl, s.start)} to ${seconds(tl, s.end - 1)})`, ...s.became === void 0 ? [] : [`  came to: ${s.became}`]];
  }
  return lines.map((line) => `${line}
`).join("");
}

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
  const step = (a, b) => b === void 0 || !isMove(a, b) ? 0 : "v" in a && "v" in b ? b.v - a.v : NaN;
  let thing = 0;
  const count = (tracks, from, to) => {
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
    count([...Object.values(layer.tracks), ...Object.values(layer.colors)], life.first, life.last);
  }
  count(Object.values(stage.colorTracks), first2, last);
  count(Object.values(stage.cameraTracks), first2, last);
  count(GRADE.map((name2) => stage.finishTracks[name2]), first2, last);
  return busy;
}
function calmFrames({ first: first2, last }, busy, from, to, count) {
  const stretch = (to - from) / count;
  const end = Math.min(last, to - 1);
  const calm = [];
  for (let i = 0; i < count; i++) {
    const start = from + i * stretch;
    const middle = Math.min(end, Math.round(start + POSE * stretch));
    let best2 = middle;
    const better = (f) => {
      const [now, then] = [busy[f - first2], busy[best2 - first2]];
      if (now !== then)
        return now < then;
      const [near, far] = [Math.abs(f - middle), Math.abs(best2 - middle)];
      return near !== far ? near < far : f > best2;
    };
    const until = Math.min(end, Math.floor(start + MIDDLE[1] * stretch));
    for (let f = Math.ceil(start + MIDDLE[0] * stretch); f <= until; f++)
      if (better(f))
        best2 = f;
    if (calm.length === 0 || best2 > calm[calm.length - 1])
      calm.push(best2);
  }
  return calm;
}
function poseFrames(stage) {
  const { tl, first: first2, last } = stage;
  const count = Math.min(MOST_POSES, Math.max(1, Math.round((last + 1 - first2) / tl.fps / SECONDS_A_POSE)));
  return calmFrames(stage, busyFrames(stage), first2, last + 1, count);
}
var SAME_PLACE = 2e-3;
var SAME_SHADE = 0.03;
var SAME_TRIM = 0.01;
var differs = (x, y, by) => Math.abs(x - y) > by;
function looksTheSame(stage, a, b) {
  const { tl } = stage;
  if (GRADE.some((name2) => differs(a.finish[name2], b.finish[name2], SAME_SHADE)))
    return false;
  return samePicture(a.picture, b.picture, SAME_PLACE * Math.hypot(tl.width, tl.height));
}
function samePicture(a, b, least2) {
  const seen = (picture, draw) => {
    if (!(draw.opacity > SAME_SHADE))
      return null;
    if (draw.kind === "backdrop")
      return [];
    const outline = outlineIn(picture, picture.camera.viewProj, draw.model, { x0: 0, y0: 0, x1: draw.width, y1: draw.height });
    return outline.length === 0 ? null : outline;
  };
  const all = (picture) => picture.layers.flatMap((draw) => [draw, ...draw.mask === null ? [] : [draw.mask.layer]]);
  const shown = (picture) => all(picture).flatMap((draw) => {
    const outline = seen(picture, draw);
    return outline === null ? [] : [{ draw, outline }];
  });
  const [inA, inB] = [shown(a), shown(b)];
  const [allA, allB] = [new Map(all(a).map((l) => [l.id, l])), new Map(all(b).map((l) => [l.id, l]))];
  const keeps = (from, to, others) => from.every(({ draw, outline }) => {
    const other = others.get(draw.id);
    if (other === void 0 || differs(draw.opacity, other.opacity, SAME_SHADE))
      return false;
    if (draw.fill?.kind === "solid" && other.fill?.kind === "solid" && draw.fill.color.some((c, i) => differs(c, other.fill.color[i], SAME_SHADE)))
      return false;
    if ((draw.trim ?? [0, 1]).some((t, i) => differs(t, (other.trim ?? [0, 1])[i], SAME_TRIM)))
      return false;
    if (draw.shape?.kind === "rect" && other.shape?.kind === "rect" && differs(draw.shape.radius, other.shape.radius, least2))
      return false;
    if (differs(draw.picture?.clip?.at.radius ?? 0, other.picture?.clip?.at.radius ?? 0, least2))
      return false;
    const [sx, sy] = [draw.width > 0 ? other.width / draw.width : 1, draw.height > 0 ? other.height / draw.height : 1];
    return outline.every(({ u, v, x, y }) => {
      const at = seenAt(to, to.camera.viewProj, transformPoint(other.model, [u * sx, v * sy, 0]));
      return at !== null && Math.hypot(at[0] - x, at[1] - y) <= least2;
    });
  });
  if (!keeps(inA, b, allB) || !keeps(inB, a, allA))
    return false;
  const [idsA, idsB] = [inA.map((s) => s.draw.id), inB.map((s) => s.draw.id)];
  const [inBoth, there] = [new Set(idsB), new Set(idsA)];
  const order2 = idsB.filter((id) => there.has(id));
  if (!idsA.filter((id) => inBoth.has(id)).every((id, i) => id === order2[i]))
    return false;
  return inA.every(({ draw }) => {
    const other = allB.get(draw.id)?.picture;
    if (draw.picture === null || other === null || other === void 0)
      return draw.picture === (other ?? null);
    const whole = outlineIn(a, a.camera.viewProj, draw.model, { x0: 0, y0: 0, x1: draw.width, y1: draw.height }, true);
    const size2 = Math.sqrt(areaOf(whole) / (draw.width * draw.height));
    return samePicture(draw.picture, other, size2 > 0 && Number.isFinite(size2) ? least2 / size2 : least2);
  });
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
var around3 = (points) => points.reduce(([lo, hi], p) => [[Math.min(lo[0], p[0]), Math.min(lo[1], p[1]), Math.min(lo[2], p[2])], [Math.max(hi[0], p[0]), Math.max(hi[1], p[1]), Math.max(hi[2], p[2])]], EMPTY);
var middleOf = ([lo, hi]) => [(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, (lo[2] + hi[2]) / 2];
var plus = (a, b) => a.map((n, i) => n + b[i]);
var minus = (a, b) => a.map((n, i) => n - b[i]);
var size = (a) => Math.hypot(...a);
var hundredth2 = (v) => Math.round(v * 100) / 100 + 0;
var rounded = ([x, y]) => [hundredth2(x), hundredth2(y)];
function givenName({ id }) {
  if (id.includes(":"))
    return null;
  const said = id.slice(id.lastIndexOf("/") + 1).split(".").filter((part) => !/^\d+$/.test(part));
  return said.length === 0 ? null : said.join(".");
}
function lineOf(tl, { id }) {
  const info = Object.hasOwn(tl.statements, id) ? tl.statements[id] : void 0;
  return info === void 0 ? id : `${info.file}:${info.line}`;
}
function nameOf(tl, part) {
  const { layer } = part;
  const given = givenName(layer);
  if (given !== null)
    return given;
  if (part.kids.length > 0 && layer.words === null) {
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
    if (layer.kind === "backdrop" || stage.isMask(layer))
      continue;
    const parent = stage.parentOf(layer)?.id ?? null;
    const kids = inside.get(parent);
    if (kids === void 0)
      inside.set(parent, [layer]);
    else
      kids.push(layer);
  }
  const make = (layer, parent) => {
    const part = { layer, first: Infinity, last: -Infinity, parent, kids: [], sheet: parent?.layer === layer, leaves: [] };
    if (layer.kind === "group" && !part.sheet) {
      const own2 = isPanel(layer) && (layer.fill !== null || layer.stroke !== null) ? [layer] : [];
      part.kids = [...own2, ...inside.get(layer.id) ?? []].flatMap((kid) => make(kid, part) ?? []);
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
    const same3 = move.given ? void 0 : found.find((f) => !f.given && f.leaves !== along2 && alike(f.way, move.way, f.way));
    if (same3 === void 0) {
      found.push(move);
      continue;
    }
    same3.way = plus(same3.way.map((n) => n * same3.leaves.length), move.way.map((n) => n * move.leaves.length)).map((n) => n / (same3.leaves.length + move.leaves.length));
    same3.name = same3.name === move.name ? same3.name : null;
    same3.part = part;
    same3.leaves = [...same3.leaves, ...move.leaves];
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
  const shownOf = (part, leaves) => {
    const sheet = part.layer.clip ? part.kids.find((kid) => kid.sheet && (leaves === null || leaves.has(kid))) : void 0;
    return sheet === void 0 ? part.kids : [sheet];
  };
  const contentOf = (part, leaves) => around3(shownOf(part, leaves).flatMap((kid) => {
    const local = kid.sheet ? identity() : stage.at(kid.first).local(kid.layer, kid.first);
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
  const groundOf = (part, first3, last) => {
    if (part.parent === null) {
      const origin2 = tl.scenes.find((s) => s.name === part.layer.scene)?.origin;
      return origin2 === void 0 ? identity() : translation(...origin2);
    }
    const [a, b] = [first3, last].map((f) => stage.at(f).world(part.parent.layer, f));
    return scaleOf(b) > 4 * scaleOf(a) ? b : a;
  };
  const known = /* @__PURE__ */ new Map();
  const travel = {
    least: MIN_TRAVEL * diagonal,
    nearly: NEARLY,
    shows: () => true,
    own: (part, first3, last) => {
      if (part.sheet)
        return [0, 0];
      let ways = known.get(part);
      if (ways === void 0)
        known.set(part, ways = /* @__PURE__ */ new Map());
      const key = first3 * 1e6 + last;
      let way = ways.get(key);
      if (way !== void 0)
        return way;
      const [a, b] = [first3, last].map((f) => transformPoint(stage.at(f).local(part.layer, f), pivotOf(part, f)));
      way = [0, 0];
      if (a.some((n, i) => n !== b[i])) {
        const ground = groundOf(part, first3, last);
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
  const isDisc = ({ layer, first: first3 }) => {
    const box = stage.at(first3).box(layer);
    return layer.shape?.kind === "ellipse" && Math.abs(box.width - box.height) < 0.01 * box.width && layer.fill?.kind !== "linear" && (layer.stroke?.dash ?? null) === null && layer.tracks.trimStart === void 0 && layer.tracks.trimEnd === void 0;
  };
  const turn3 = {
    least: MIN_TURN,
    nearly: NEARLY_TURNED,
    own: ({ layer, sheet }, first3, last) => {
      if (sheet)
        return [0];
      const by = evalTrack(layer.tracks.rotate, last, 0) - evalTrack(layer.tracks.rotate, first3, 0);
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
  const goAlike = (m, at, to2, degrees) => {
    if (to2 === null || m.to === null)
      return to2 === null && m.to === null && Math.abs(m.degrees - degrees) <= NEARLY_TURNED * Math.abs(degrees);
    const [way, other] = [minus(m.to, m.from), minus(to2, at)];
    return size(minus(way, other)) <= NEARLY * size(way);
  };
  const mark = (move, { at, reach }, to2, degrees, weight, inPicture) => {
    const line = lineOf(tl, move.part.layer);
    const copy = marks.find((m) => m.line === line && goAlike(m, at, to2, degrees));
    if (copy !== void 0) {
      const mean = (a, b) => [0, 1].map((i) => (a[i] * copy.copies + b[i]) / (copy.copies + 1));
      if (copy.to !== null && to2 !== null)
        Object.assign(copy, { from: mean(copy.from, at), to: mean(copy.to, to2) });
      copy.copies++;
      copy.weight = Math.max(copy.weight, weight);
      copy.shown ||= inPicture;
      if (copy.label !== move.name)
        copy.label = null;
      return;
    }
    const close = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]) <= SAME_PLACE2 * diagonal;
    const same3 = marks.find((m) => close(m.from, at) && (to2 === null ? m.to === null && Math.abs(m.degrees - degrees) <= NEARLY_TURNED * Math.abs(degrees) : m.to !== null && close(m.to, to2)));
    const names = move.given ? [move.name] : [];
    if (same3 === void 0) {
      if (inPicture || isSeen2(move))
        marks.push({ names, label: move.name, line, copies: 1, part: move.part, weight, order: marks.length, shown: inPicture, from: at, to: to2, degrees, reach });
      return;
    }
    if (same3.names.length === 0 && (names.length > 0 || same3.label === null))
      Object.assign(same3, { label: move.name, part: move.part, from: at, to: to2 });
    same3.reach = Math.max(same3.reach, reach);
    same3.names = [.../* @__PURE__ */ new Set([...same3.names, ...names])];
    same3.weight = Math.max(same3.weight, weight);
  };
  const parts = partsBetween(stage, from, to);
  const lost2 = new Set(parts.flatMap((part) => part.leaves).filter((leaf) => !inAll(travel, leaf).every(Number.isFinite)));
  for (const move of parts.flatMap((part) => movesIn(tl, travel, part, lost2))) {
    const place3 = placeOf(move);
    const end = place3 && [place3.at[0] + move.way[0], place3.at[1] + move.way[1]];
    if (place3 === null || end === null || ![...place3.at, ...end].every(Number.isFinite))
      continue;
    mark(move, place3, end, 0, size(move.way), crosses(tl, place3.at, end));
  }
  for (const move of parts.flatMap((part) => movesIn(tl, turn3, part))) {
    const place3 = placeOf(move);
    if (place3 === null)
      continue;
    const ground = groundOf(move.part, move.part.first, move.part.last);
    const centre = transformPoint(stage.at(move.part.first).local(move.part.layer, move.part.first), pivotOf(move.part, move.part.first));
    const [p, x, y] = [[0, 0], [1, 0], [0, 1]].map(([dx, dy]) => see(transformPoint(ground, [centre[0] + dx, centre[1] + dy, centre[2]])));
    const mirrored = p && x && y ? (x[0] - p[0]) * (y[1] - p[1]) - (x[1] - p[1]) * (y[0] - p[0]) < 0 : false;
    const degrees = move.way[0] * (mirrored ? -1 : 1);
    mark(move, place3, null, degrees, Math.abs(degrees) * Math.PI * place3.reach / 180, inFrame(tl, place3.at));
  }
  const lines = /* @__PURE__ */ new Map();
  for (const m of marks)
    if (!lines.has(m.line))
      lines.set(m.line, m);
  const first2 = (m) => lines.get(m.line) === m;
  const ranked = [...marks].sort((a, b) => Number(b.names.length > 0) - Number(a.names.length > 0) || Number(first2(b)) - Number(first2(a)) || b.weight - a.weight);
  const kept = ranked.filter((m) => m.shown).slice(0, MOST);
  const others = ranked.filter((m) => !kept.includes(m));
  kept.sort((a, b) => a.order - b.order);
  const namesOf = (m) => m.names.slice(0, 2).join(", ");
  const labelOf = (m) => {
    const names = namesOf(m);
    if (names === "")
      return m.label;
    return kept.find((k) => namesOf(k) === names) === m ? names : null;
  };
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
function isSeen(stage, layer, pieces, frame) {
  if (!(stage.at(frame).opacity(layer) >= VISIBLE))
    return false;
  const { tl } = stage;
  const { viewProj } = stage.camera(frame);
  const [inside, all] = [false, true].map((whole) => pieces.reduce((sum, piece2) => sum + areaOf(outlineOf(tl, stage.at(frame), stage.parentOf, viewProj, piece2, frame, whole)), 0));
  const picture = tl.width * tl.height;
  return inside > SPECK * picture && (inside >= PART_OF_TEXT * all || inside >= PART_OF_FRAME * picture);
}
function textsDuring(stage) {
  const cameraKeys = keyFrames(Object.values(stage.cameraTracks));
  const seen = stage.tl.layers.filter((layer) => {
    if (layer.of !== null || layer.words === null || layer.words.trim() === "")
      return false;
    const pieces = layer.kind === "group" ? stage.tl.layers.filter((l) => l.of === layer.id) : [layer];
    const { first: first2, last } = stage.life.get(layer.id);
    const keys = [first2, last, ...cameraKeys];
    for (let cur = layer, i = 0; cur !== void 0 && i < 64; i++, cur = stage.parentOf(cur))
      keys.push(...keyFrames(Object.values(cur.tracks)));
    const stops = [...new Set(keys.map(Math.round))].filter((f) => f >= first2 && f <= last).sort((a, b) => a - b);
    const frames2 = stops.flatMap((f, i) => i === 0 ? [f] : [Math.round((stops[i - 1] + f) / 2), f]);
    const every = Math.max(1, frames2.length / LOOKS);
    return Array.from({ length: Math.ceil(frames2.length / every) }, (_, i) => frames2[Math.floor(i * every)]).some((f) => isSeen(stage, layer, pieces, f));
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
var seconds2 = (tl, frame) => `${(frame / tl.fps).toFixed(2)}s`;
var captionOf = (tl, scene, texts) => ({ title: scene.name, time: `${seconds2(tl, scene.start)} \u2013 ${seconds2(tl, scene.end)}`, intent: scene.intent, notes: [...scene.notes], texts: [...texts] });
function shotsOf(stage) {
  const { first: first2, last } = stage;
  const poses = poseFrames(stage).map((frame) => ({ label: "pose", frame }));
  const start = { label: "start", frame: first2, recipe: recipeAt(stage, first2) };
  const shots = poses[0].frame > first2 ? [start] : [];
  for (const shot of [...poses, ...poses[poses.length - 1].frame < last ? [{ label: "end", frame: last }] : []]) {
    const recipe = recipeAt(stage, shot.frame);
    const before2 = shots[shots.length - 1];
    if (before2 !== void 0 && looksTheSame(stage, before2.recipe, recipe)) {
      const { arrows, turns } = movesBetween(stage, before2.frame, shot.frame);
      if (before2.label !== "start" || arrows.length + turns.length > 0)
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
        time: seconds2(tl, frame),
        label,
        caption: captionOf(tl, scene, texts),
        camera: cameraWords(stage.camera(frame), stage.camera(next), focal, tl.width, tl.height),
        ...movesBetween(stage, frame, next)
      });
    });
  }
  return panels;
}

// packages/lang/dist/board/telling.js
var A_SECOND = 3;
function cutAtScenes(tl, runs) {
  const cuts = [...new Set(tl.scenes.flatMap(({ start, end }) => [Math.ceil(start), Math.ceil(end)]))].sort((a, b) => a - b);
  return runs.flatMap(({ from, to }) => {
    const ends = [...cuts.filter((cut) => cut > from && cut < to), to];
    return ends.map((end, i) => ({ from: ends[i - 1] ?? from, to: end })).filter((part) => part.to > part.from);
  });
}
function shares(parts, fps, most2) {
  const counts = parts.map(() => 1);
  const lengths = parts.map(({ from, to }) => to - from);
  const wishes = lengths.map((length) => Math.min(length, 1 + Math.floor(A_SECOND * length / fps)));
  for (let left = most2 - parts.length; left > 0; left--) {
    let next = -1;
    for (const [i, length] of lengths.entries())
      if (counts[i] < wishes[i] && (next < 0 || length / (counts[i] + 1) > lengths[next] / (counts[next] + 1)))
        next = i;
    if (next < 0)
      break;
    counts[next]++;
  }
  return counts;
}
var PASSING = /* @__PURE__ */ new Set(["frame", "seed", "open", "close"]);
function tellingFrames(tl, runs, most2) {
  const parts = cutAtScenes(tl, runs);
  const shown = parts.length <= most2 ? parts : Array.from({ length: Math.max(0, most2) }, (_, i) => parts[Math.floor((i + 0.5) * parts.length / most2)]);
  const counts = shares(shown, tl.fps, most2);
  const byId = new Map(tl.layers.map((layer) => [layer.id, layer]));
  const known = /* @__PURE__ */ new Map();
  const look2 = (scene) => {
    const span = wholeFrames(scene.start, Math.min(scene.end, tl.duration));
    if (span === null)
      return null;
    const stage = stageOf(tl, byId, scene, span);
    return { stage, busy: busyFrames(stage) };
  };
  const index = layerIndex(tl);
  const out = [];
  let before2 = null;
  for (const [i, { from, to }] of shown.entries()) {
    const scene = sceneAt(tl, from);
    if (scene !== null && !known.has(scene))
      known.set(scene, look2(scene));
    const of = scene === null ? null : known.get(scene);
    for (const frame of of === null ? evenFrames(from, to, counts[i]) : calmFrames(of.stage, of.busy, from, to, counts[i])) {
      const recipe = frameRecipe(tl, frame, index);
      if (before2 !== null && looksSame(before2, recipe, PASSING))
        continue;
      out.push(frame);
      before2 = recipe;
    }
  }
  return out;
}
function evenFrames(from, to, count) {
  const last = to - 1 - from;
  if (last < 0 || count < 1)
    return [];
  if (count === 1)
    return [from + Math.floor(last / 2)];
  if (count > last)
    return Array.from({ length: last + 1 }, (_, i) => from + i);
  return Array.from({ length: count }, (_, i) => from + Math.round(i * last / (count - 1)));
}

// packages/lang/dist/timeline/canonical.js
var forms = /* @__PURE__ */ new Map();
var MAX_NAMES = 40;
var MAX_FORMS = 1e3;
function formOf(names) {
  const written2 = () => names.sort().map((name2) => [name2, `${JSON.stringify(name2)}:`]);
  if (names.length > MAX_NAMES)
    return written2();
  const by = JSON.stringify(names);
  let form = forms.get(by);
  if (form === void 0) {
    if (forms.size >= MAX_FORMS)
      forms.clear();
    forms.set(by, form = written2());
  }
  return form;
}
function canonicalJson(value2) {
  if (value2 === null)
    return "null";
  switch (typeof value2) {
    case "number": {
      if (Number.isInteger(value2))
        return value2 === 0 ? "0" : String(value2);
      if (!Number.isFinite(value2))
        throw new Error(`canonicalJson: number is not finite (${value2})`);
      const r3 = Math.round(value2 * 1e6) / 1e6;
      return r3 === 0 ? "0" : String(r3);
    }
    case "string":
      return JSON.stringify(value2);
    case "boolean":
      return value2 ? "true" : "false";
    case "object": {
      let out = "";
      if (Array.isArray(value2)) {
        for (let i = 0; i < value2.length; i++) {
          const v = value2[i];
          if (i > 0)
            out += ",";
          out += v === void 0 ? "null" : canonicalJson(v);
        }
        return `[${out}]`;
      }
      const obj = value2;
      for (const [name2, head2] of formOf(Object.keys(obj))) {
        const v = obj[name2];
        if (v === void 0)
          continue;
        if (out !== "")
          out += ",";
        out += head2 + canonicalJson(v);
      }
      return `{${out}}`;
    }
    default:
      throw new Error(`canonicalJson: cannot serialize a ${typeof value2}`);
  }
}

// packages/lang/dist/timeline/segments.js
var SEGMENT_SECONDS = 2;
function videoSize({ width, height }, scale2) {
  if (scale2 === 1)
    return { width, height };
  const even = (side2) => 2 * Math.max(1, Math.round(side2 * scale2 / 2));
  return { width: even(width), height: even(height) };
}
function segmentRanges(tl, from = 0, to = tl.duration) {
  const size2 = Math.max(1, Math.round(SEGMENT_SECONDS * tl.fps));
  const out = [];
  for (let start = from; start < to; ) {
    const index = Math.floor(start / size2);
    const end = Math.min(to, (index + 1) * size2);
    out.push({ index, start, end });
    start = end;
  }
  return out;
}
var recipeWithoutIds = (recipe, nameOf2) => ({ ...recipe, glyphs: void 0, picture: pictureWithoutIds(recipe.picture, nameOf2), next: recipe.next && pictureWithoutIds(recipe.next, nameOf2) });
var pictureWithoutIds = (picture, nameOf2) => ({ ...picture, layers: picture.layers.map((layer) => layerWithoutId(layer, nameOf2)) });
var layerWithoutId = (layer, nameOf2) => ({
  ...layer,
  id: void 0,
  shape: layer.shape?.kind === "glyphs" ? nameOf2(layer.shape) : layer.shape,
  picture: layer.picture && pictureWithoutIds(layer.picture, nameOf2),
  mask: layer.mask && { ...layer.mask, layer: layerWithoutId(layer.mask.layer, nameOf2) }
});
function frameKeys(tl, hash2, names = /* @__PURE__ */ new WeakMap()) {
  const index = layerIndex(tl);
  const nameOf2 = (shape) => {
    let name2 = names.get(shape);
    if (name2 === void 0)
      names.set(shape, name2 = hash2(canonicalJson(shape)));
    return name2;
  };
  return (frame) => hash2(canonicalJson(recipeWithoutIds(frameRecipe(tl, frame, index), nameOf2)));
}
function segmentKey(tl, frames2, settings) {
  return canonicalJson({ settings, width: tl.width, height: tl.height, fps: tl.fps, frames: frames2 });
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

// packages/lang/dist/compile/findings.js
var Findings = class {
  file;
  found = /* @__PURE__ */ new Map();
  /** The line that is being worked on, and the copy it is worked on for. */
  line = null;
  copy;
  /** In how many copies each line has been worked on. */
  visits = /* @__PURE__ */ new Map();
  constructor(file) {
    this.file = file;
  }
  /** Whoever starts on a line says so here, with the copy the line is in if it is in one. */
  at(line, copy) {
    this.back(line, copy);
    if (copy !== void 0)
      this.visits.set(line, (this.visits.get(line) ?? 0) + 1);
  }
  /** Goes back to a line after others, or to none. */
  back(line, copy) {
    this.line = line;
    this.copy = copy;
  }
  report = (code, span, message, extra) => {
    const key = `${code} ${span.file ?? ""} ${span.line}:${span.col}-${span.endLine}:${span.endCol}`;
    let found = this.found.get(key);
    if (found === void 0)
      this.found.set(key, found = { diagnostic: diagnostic(code, this.file, span, message, extra), line: this.line, copies: /* @__PURE__ */ new Set() });
    if (this.copy !== void 0)
      found.copies.add(this.copy);
  };
  /** All of them, in the order they were found. `copies` says what each copy is. */
  list(copies = {}) {
    return [...this.found.values()].map(({ diagnostic: d, line, copies: having }) => {
      const [first2] = having;
      if (first2 === void 0 || line === null || having.size >= (this.visits.get(line) ?? 0))
        return d;
      return { ...d, message: `${d.message} (${which(first2, copies)}${having.size > 1 ? `, and ${having.size - 1} more` : ""})` };
    });
  }
};
function which(path, copies) {
  if (!path.includes("/"))
    return `in ${path}`;
  for (let at = path; at !== void 0; at = copies[at]?.outer) {
    const copy = copies[at];
    if (copy?.n !== void 0)
      return `in copy ${copy.i + 1} of ${copy.n}`;
  }
  const use = copies[path];
  return use === void 0 ? `in ${path}` : `as used on ${lineOf2(use.span)}`;
}
function lineOf2(span, from) {
  return `line ${span.line}${span.file === from?.file ? "" : ` of ${span.file ?? "the main file"}`}`;
}

// packages/lang/dist/compile/ids.js
var TOP = "top";
var fullId = (copy, id) => copy === void 0 ? id : `${copy}.${id}`;
var Numbers = class {
  counts = /* @__PURE__ */ new Map();
  next(scene, copy) {
    const block = copy === void 0 ? scene ?? TOP : copy.includes("/") ? copy : `${scene ?? TOP}/${copy}`;
    const number2 = (this.counts.get(block) ?? 0) + 1;
    this.counts.set(block, number2);
    return `${block}/${number2}`;
  }
};

// packages/lang/dist/compile/paths.js
function isNetworkPath(written2) {
  return /^(?:[\\/]{2}|file:[\\/]{2}[^\\/])/i.test(written2);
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
    if (isHeader(stmt))
      stack.push({ list: stmt.body, next: 0 });
  }
}
var Declarations = class {
  input;
  findings;
  copies;
  name = "";
  width = STAND_IN.width;
  height = STAND_IN.height;
  fps = STAND_IN.fps;
  project;
  tempoStmt;
  musicStmt;
  lensStmt;
  seedStmt;
  /** The names of lets, palette colours and marks: they can stand in the same places, so they share one set of names. */
  names = /* @__PURE__ */ new Map();
  lets = /* @__PURE__ */ new Map();
  palette = /* @__PURE__ */ new Map();
  marks = /* @__PURE__ */ new Map();
  images = /* @__PURE__ */ new Map();
  /** Statement IDs, with the place where each was first written. */
  ids = /* @__PURE__ */ new Map();
  /** The IDs of all elements and backgrounds, each in full. */
  elementIds = /* @__PURE__ */ new Set();
  sources = {};
  statements = {};
  constructor(input, findings, copies) {
    this.input = input;
    this.findings = findings;
    this.copies = copies;
  }
  // ---- reporting ----
  report(code, span, message, extra) {
    this.findings.report(code, span, message, extra);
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
  /** Records where a statement is and which frames it affects, under a layer's ID or the ID written on the statement. `place` is what a property is in. */
  statement(key, stmt, start, end, place3 = "scene") {
    const from = Math.max(0, Math.floor(tidy2(start)));
    const info = { file: stmt.span.file ?? this.input.file, line: stmt.span.line, start: from, end: Math.max(from, Math.ceil(tidy2(end))) };
    if (stmt.worked === true)
      info.became = written(stmt, place3);
    const copy = Object.hasOwn(this.copies, key) ? this.copies[key] : void 0;
    if (copy !== void 0)
      info.copy = { ...copy.part !== void 0 && { part: copy.part }, ...copy.n !== void 0 && { i: copy.i, n: copy.n, t: copy.t }, ...copy.d !== void 0 && { d: copy.d } };
    put(this.statements, key, info);
  }
  // ---- declarations ----
  registerIds(body) {
    for (const s of everyStatement(body)) {
      if (s.id === void 0)
        continue;
      const id = fullId(s.copy, s.id);
      if (s.kind === "element" || s.kind === "bg")
        this.elementIds.add(id);
      const at = s.idSpan ?? s.span;
      const own2 = s.id.split(".")[0];
      const key = fullId(s.copy, own2);
      const first2 = this.ids.get(key);
      if (first2 === void 0)
        this.ids.set(key, at);
      else if (first2 !== at)
        this.report("E206", at, `the ID "#${own2}" is already used on ${lineOf2(first2, at)}`);
    }
  }
  /**
   * The element that a name means in the statement that uses it, as its ID in
   * the whole piece; null when there is none. In a part or a loop that is the
   * element of the same copy first, then one of the copy around it, and so on
   * outwards. A word that was given to a part is looked for from where it was
   * written.
   */
  find(name2, by) {
    for (const copy of this.outwards(name2.copy ?? by.copy)) {
      const id = fullId(copy, name2.name);
      if (this.elementIds.has(id))
        return id;
    }
    return null;
  }
  /** A copy, the one around it, and so on; and last the piece, which is in none. */
  *outwards(copy) {
    for (let at = copy; at !== void 0; at = this.copies[at]?.outer)
      yield at;
    yield void 0;
  }
  /** The names in each line for which `find` would have found something, as candidates for a suggestion. */
  within = /* @__PURE__ */ new Map();
  elementNames(by) {
    let names = this.within.get(by.span);
    if (names === void 0) {
      names = [];
      for (const copy of this.outwards(by.copy)) {
        const before2 = copy === void 0 ? "" : `${copy}.`;
        for (const id of this.elementIds) {
          const own2 = id.slice(before2.length);
          if (id.startsWith(before2) && !own2.includes(".") && !names.includes(own2))
            names.push(own2);
        }
      }
      this.within.set(by.span, names);
    }
    return names;
  }
  /** What a name is that a let, a palette colour or a mark could have; undefined when it is nothing. */
  meaningOf(name2) {
    return TAKEN.get(name2) ?? this.names.get(name2)?.what;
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
      this.report("E206", span, `"${name2}" is already ${first2.what}, defined on ${lineOf2(first2.span, span)}`);
      return false;
    }
    this.names.set(name2, { what: what2, span });
    return true;
  }
  declare(body) {
    const again = (stmt, word, first2) => {
      this.report("E206", stmt.span, `"${word}" is already written on ${lineOf2(first2.span, stmt.span)}: a piece has one`);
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
        case "seed":
          if (this.seedStmt === void 0)
            this.seedStmt = s;
          else
            again(s, "seed", this.seedStmt);
          break;
        case "palette":
          for (const entry2 of s.entries) {
            if (this.claim(entry2.name, entry2.nameSpan, "a palette colour"))
              this.palette.set(entry2.name, { entry: entry2, color: void 0, state: "new", used: entry2.used === true });
          }
          break;
        case "let":
          if (this.claim(s.name, s.nameSpan, "a let"))
            this.lets.set(s.name, { stmt: s, used: s.used === true });
          break;
        case "mark":
          if (this.claim(s.name, s.nameSpan, "a mark"))
            this.marks.set(s.name, { stmt: s, frame: void 0, state: "new" });
          break;
        case "imageDecl": {
          const first2 = this.images.get(s.name);
          if (first2 !== void 0)
            this.report("E206", s.nameSpan, `the image "${s.name}" is already defined on ${lineOf2(first2.stmt.span, s.span)}`);
          else
            this.images.set(s.name, { stmt: s, source: this.imageSource(s), used: s.used === true });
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
      const fits2 = (n) => Number.isInteger(n) && n >= 1 && n <= MAX_SIDE;
      const even = (n) => Math.max(2, n - n % 2);
      if (!fits2(w) || !fits2(h))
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
    const unused = (name2, span) => {
      if (span.file === void 0)
        this.report("W401", span, `"${name2}" is never used`);
    };
    for (const [name2, rec] of this.lets)
      if (!rec.used)
        unused(name2, rec.stmt.nameSpan);
    for (const [name2, rec] of this.palette)
      if (!rec.used)
        unused(name2, rec.entry.nameSpan);
    for (const [name2, rec] of this.images)
      if (!rec.used)
        unused(name2, rec.stmt.nameSpan);
  }
};

// packages/lang/dist/expand/sums.js
var Problem = class {
  message;
  code;
  span;
  extra;
  constructor(message, code = "E214", span, extra) {
    this.message = message;
    this.code = code;
    this.span = span;
    this.extra = extra;
  }
};
var MEASURES = {
  "": "plain",
  "%": "length",
  px: "length",
  deg: "angle",
  db: "gain",
  s: "time",
  ms: "time",
  f: "time",
  b: "time",
  bar: "time",
  fps: "rate"
};
var MEASURE_NAMES = { length: "a length", time: "a time", angle: "an angle", gain: "a gain", rate: "a rate", plain: "a plain number" };
function clean2(n) {
  if (Number.isInteger(n) && Math.abs(n) <= MAX_NUMBER2)
    return n === 0 ? 0 : n;
  if (!(Math.abs(n) <= MAX_NUMBER2))
    throw new Problem(`a calculation comes to a number that is too large: a number goes up to ${MAX_NUMBER2}`, "E209");
  return Math.abs(n) < 1e-9 ? 0 : Number(n.toPrecision(12));
}
var partsOf = (v) => v.more === void 0 ? [{ value: v.value, unit: v.unit }] : [{ value: v.value, unit: v.unit }, ...v.more];
function sumOf(parts, span) {
  const [first2 = { value: 0, unit: "" }, ...more] = parts;
  const v = { kind: "num", value: first2.value, unit: first2.unit, span };
  if (more.length > 0)
    v.more = more;
  return v;
}
function sumText(v) {
  return partsOf(v).map((p, i) => (i === 0 ? plainNumber(p.value) : ` ${p.value < 0 ? "-" : "+"} ${plainNumber(Math.abs(p.value))}`) + p.unit).join("");
}
function named(v) {
  switch (v.kind) {
    case "num":
      return sumText(v);
    case "str":
      return "a text";
    case "color":
    case "mix":
      return "a colour";
    case "ident":
      return `"${v.name}"`;
    case "paint":
      return "a gradient";
    case "size":
      return "a frame size";
    case "fps":
      return "a frame rate";
    case "mpos":
      return "a place in the music";
    default:
      return "this";
  }
}
var measureName = (v) => v.more === void 0 && v.unit === "%" ? "a percent" : MEASURE_NAMES[measure(v)];
var measure = (v) => {
  for (const p of partsOf(v))
    if (p.unit !== "")
      return MEASURES[p.unit];
  return "plain";
};
var scale = (v, by) => {
  const out = { ...v, value: clean2(v.value * by) };
  if (v.more !== void 0)
    out.more = v.more.map((p) => ({ value: clean2(p.value * by), unit: p.unit }));
  return out;
};
var isTime = (v) => measure(v) === "time" || isZero(v);
var isZero = (v) => v.value === 0 && v.more === void 0;
function add(a, b, by = 1) {
  if (a.unit === "" && isZero(a))
    return scale({ ...b, span: a.span }, by);
  if (b.unit === "" && isZero(b))
    return a;
  const [x, y] = [measure(a), measure(b)];
  if (x !== y && (x !== "plain" && y !== "plain" || x === "time" || y === "time")) {
    const [plain2, time2] = x === "plain" ? [a, b] : [b, a];
    const hint = x === "time" && y === "plain" || y === "time" && x === "plain" ? `: give ${sumText(plain2)} a unit too, such as ${sumText(plain2)}${time2.unit === "" ? "f" : time2.unit}` : "";
    throw new Problem(`${sumText(a)} is ${measureName(a)} and ${sumText(b)} is ${measureName(b)}, and those cannot be added${hint}`);
  }
  if (a.more === void 0 && b.more === void 0 && a.unit === b.unit)
    return { ...a, value: clean2(a.value + b.value * by) };
  const parts = partsOf(a).map((p) => ({ ...p }));
  for (const p of partsOf(b)) {
    const same3 = parts.find((q) => q.unit === p.unit);
    if (same3 === void 0)
      parts.push({ value: clean2(p.value * by), unit: p.unit });
    else
      same3.value = clean2(same3.value + p.value * by);
  }
  const left = parts.filter((p) => p.value !== 0);
  return sumOf(left.length > 0 ? left : parts.slice(0, 1), a.span);
}
var bare2 = (v) => v.kind === "num" && v.unit === "" && v.more === void 0 ? v.value : void 0;
var NOWHERE2 = { line: 1, col: 1, endLine: 1, endCol: 1 };
var ratio = (v) => v.kind === "num" && v.more === void 0 && (v.unit === "" || v.unit === "%") ? clean2(v.unit === "%" ? v.value / 100 : v.value) : void 0;
function comparable(a, b) {
  if (a.more === void 0 && b.more === void 0) {
    if (a.unit === b.unit || a.unit === "" && a.value === 0 || b.unit === "" && b.value === 0)
      return [a.value, b.value];
    const seconds3 = (v) => v.unit === "s" ? v.value : v.unit === "ms" ? v.value / 1e3 : void 0;
    const beats = (v) => v.unit === "b" ? v.value : v.unit === "bar" ? v.value * 4 : void 0;
    for (const to of [seconds3, beats]) {
      const [x, y] = [to(a), to(b)];
      if (x !== void 0 && y !== void 0)
        return [clean2(x), clean2(y)];
    }
  }
  throw new Problem(`${sumText(a)} and ${sumText(b)} cannot be compared: write both in one unit`);
}

// packages/lang/dist/expand/copies.js
var GIVEN = /* @__PURE__ */ new Map([
  ["i", "the number of a copy, from 0"],
  ["n", "how many copies there are"],
  ["t", "how far along the copy is, from 0 to 1"],
  ["d", "how much later the copy starts"],
  ["row", "the row of a copy"],
  ["col", "the column of a copy"]
]);
var plain = (value2, span) => ({ kind: "num", value: value2, unit: "", span });
function turn(i, n, span) {
  const t = n > 1 ? i / (n - 1) : 0;
  return { i, n, t, values: { $i: plain(i, span), $n: plain(n, span), $t: plain(t, span), $d: plain(0, span) } };
}
function delaysOf(s, n, by, from, random, report) {
  const word = s.total ? "spread" : "stagger";
  if (by.kind === "lost" || from?.kind === "lost")
    return null;
  if (by.kind !== "num" || !isTime(by)) {
    report("E204", s.by.span, `"${word}" is a time: write it in s, ms, f, b or bar, not as ${named(by)}`);
    return null;
  }
  if (partsOf(by).some((p) => p.value < 0)) {
    report("E209", s.by.span, `a copy cannot start before the loop does: "${word}" is zero or more, and "from end" turns the order round`);
    return null;
  }
  const order2 = from === void 0 ? "start" : STAGGER_FROM.find((name2) => from.kind === "ident" && from.name === name2);
  if (order2 === void 0) {
    const wrong = from.kind === "ident" ? from.name : null;
    report("E209", from.span, `"from" is one of: ${STAGGER_FROM.join(", ")}; ${named(from)} is not`, wrong === null ? void 0 : correction(from.span, suggest(wrong, STAGGER_FROM)));
    return null;
  }
  return delays(n, s.total ? { total: 1 } : { each: 1 }, order2, random).map((times) => scale(by, times));
}
function countOf(s, count, scope, report) {
  if (count.kind === "size")
    return { cols: count.w, rows: count.h };
  if (count.kind === "lost")
    return null;
  const at = s.count.span;
  const n = bare2(count);
  if (n === void 0) {
    if (count.kind === "ident" && scope.what(count.name) === void 0) {
      report("E201", at, `unknown name "${count.name}"`, correction(count.span, suggest(count.name, scope.names())));
    } else
      report("E204", at, `"repeat" takes a plain number of copies, or COLUMNSxROWS, not ${named(count)}`);
    return null;
  }
  if (!Number.isInteger(n) || n < 0) {
    report("E209", at, `the number of copies is a whole number, 0 or more, not ${plainNumber(n)}`);
    return null;
  }
  return { cols: n, rows: 1 };
}
function* turnsOf(s, { cols, rows }) {
  const n = cols * rows;
  const at = s.count.span;
  for (let i = 0; i < n; i++) {
    const out = turn(i, n, at);
    if (s.count.kind === "size") {
      out.values.$col = plain(i % cols, at);
      out.values.$row = plain(Math.floor(i / cols), at);
    }
    if (s.as !== void 0)
      out.values[`$${s.as}`] = plain(i, at);
    yield out;
  }
}
function* turnsThrough(s, items) {
  for (const [i, item] of items.entries()) {
    const out = turn(i, items.length, item[0].span);
    s.names.forEach((name2, k) => put(out.values, name2, item[k]));
    yield out;
  }
}
function namesFree(names, report) {
  const seen = /* @__PURE__ */ new Set();
  for (const { name: name2, span } of names) {
    const meaning = TAKEN.get(name2);
    if (meaning !== void 0)
      report("E206", span, `"${name2}" already means ${meaning}: choose another name`);
    else if (seen.has(name2))
      report("E206", span, `"${name2}" is here twice: each value needs a name of its own`);
    else {
      seen.add(name2);
      continue;
    }
    return false;
  }
  return true;
}
function asFree(s, report) {
  const meaning = s.as === void 0 ? void 0 : GIVEN.get(s.as);
  if (meaning === void 0)
    return true;
  report("E206", s.asSpan, `"$${s.as}" already means ${meaning}: choose another name`);
  return false;
}

// packages/lang/dist/expand/functions.js
var MAX_COLOURS = 64;
var RADIANS = Math.PI / 180;
function number(v, fn) {
  if (v.kind === "num")
    return v;
  throw new Problem(`${fn}() takes numbers, and ${named(v)} is not one`);
}
function single(v, fn) {
  const n = number(v, fn);
  if (n.more === void 0)
    return n;
  throw new Problem(`${fn}() takes a number in one unit, and ${sumText(n)} has two`);
}
var each = (fn, f) => ([v]) => {
  const n = single(v, fn);
  return { ...n, value: clean2(f(n.value)) };
};
var turn2 = (fn, f) => ([v]) => {
  const n = single(v, fn);
  if (n.unit !== "" && n.unit !== "deg")
    throw new Problem(`${fn}() takes degrees, not ${sumText(n)}`);
  return { ...n, value: clean2(f(n.value * RADIANS)), unit: "" };
};
var best = (fn, better) => (args) => args.map((v) => number(v, fn)).reduce((a, b) => {
  const [x, y] = comparable(a, b);
  return better(y, x) ? b : a;
});
var least = (fn) => best(fn, (a, b) => a < b);
var most = (fn) => best(fn, (a, b) => a > b);
function mod([a, b]) {
  const [n, by] = [single(a, "mod"), single(b, "mod")];
  if (by.value === 0)
    throw new Problem("mod() takes the rest of a division, and nothing can be divided by zero");
  const [x, y] = by.unit === "" ? [n.value, by.value] : comparable(n, by);
  return { ...n, value: clean2(x - y * Math.floor(clean2(x / y))) };
}
var isSolid = (v) => v.kind === "color" || v.kind === "ident" || v.kind === "mix";
var colours2 = (v) => v.kind === "mix" ? v.of.reduce((n, c) => n + colours2(c), 0) : 1;
function made(of, t, alpha2, span) {
  const value2 = { kind: "mix", of, t, alpha: alpha2, span };
  if (colours2(value2) > MAX_COLOURS)
    throw new Problem(`a colour can be mixed from ${MAX_COLOURS} others at most`, "E209");
  return value2;
}
function mix([a, b, t]) {
  const share = ratio(t);
  if (share === void 0)
    throw new Problem(`the last value of mix(A, B, T) says how far to go from A to B, as a percent or a number from 0 to 1, not ${named(t)}`);
  if (a.kind === "num" && b.kind === "num")
    return add(scale(a, clean2(1 - share)), b, share);
  if (!isSolid(a) || !isSolid(b))
    throw new Problem(`mix() takes two numbers or two colours, not ${named(a)} and ${named(b)}`);
  return made([a, b], Math.min(1, Math.max(0, share)), 1, a.span);
}
function alpha([color, percent2]) {
  const share = ratio(percent2);
  if (!isSolid(color))
    throw new Problem(`alpha() takes a colour and a percent, and ${named(color)} is not a colour`);
  if (share === void 0 || share < 0 || share > 1)
    throw new Problem(`the second value of alpha(COLOR, PERCENT) is between 0% and 100%, not ${named(percent2)}`);
  if (color.kind === "mix")
    return { ...color, alpha: clean2(color.alpha * share) };
  return made([color], 0, share, color.span);
}
function pad([n, digits]) {
  const [value2, count] = [bare2(n), bare2(digits)];
  if (value2 === void 0 || !Number.isInteger(value2))
    throw new Problem(`pad(N, DIGITS) writes a whole number with leading zeros, and ${named(n)} is not one`);
  if (count === void 0 || !Number.isInteger(count) || count < 0 || count > 20)
    throw new Problem(`the second value of pad(N, DIGITS) is a number of digits, up to 20, not ${named(digits)}`);
  return { kind: "str", value: (value2 < 0 ? "-" : "") + plainNumber(Math.abs(value2)).padStart(count, "0"), span: NOWHERE2 };
}
var ANY = Infinity;
var TABLE = {
  min: { usage: "min(A, B, \u2026)", min: 1, max: ANY, run: least("min") },
  max: { usage: "max(A, B, \u2026)", min: 1, max: ANY, run: most("max") },
  clamp: { usage: "clamp(X, LOW, HIGH)", min: 3, max: 3, run: ([x, low, high]) => least("clamp")([most("clamp")([x, low]), high]) },
  abs: { usage: "abs(X)", min: 1, max: 1, run: each("abs", Math.abs) },
  round: { usage: "round(X)", min: 1, max: 1, run: each("round", Math.round) },
  floor: { usage: "floor(X)", min: 1, max: 1, run: each("floor", Math.floor) },
  ceil: { usage: "ceil(X)", min: 1, max: 1, run: each("ceil", Math.ceil) },
  mod: { usage: "mod(X, BY)", min: 2, max: 2, run: mod },
  sin: { usage: "sin(DEGREES)", min: 1, max: 1, run: turn2("sin", Math.sin) },
  cos: { usage: "cos(DEGREES)", min: 1, max: 1, run: turn2("cos", Math.cos) },
  if: { usage: "if(QUESTION, YES, NO)", min: 3, max: 3 },
  mix: { usage: "mix(A, B, T)", min: 3, max: 3, run: mix },
  pick: { usage: "pick(N, A, B, \u2026)", min: 2, max: ANY },
  rand: { usage: "rand(A, B) or rand(A, B, SEED)", min: 2, max: 3 },
  pad: { usage: "pad(N, DIGITS)", min: 2, max: 2, run: pad },
  alpha: { usage: "alpha(COLOR, PERCENT)", min: 2, max: 2, run: alpha }
};
var FUNCTIONS = new Map(Object.entries(TABLE));
function between2(a, b, share) {
  const [low, high] = [number(a, "rand"), number(b, "rand")];
  return add(scale(low, 1 - share), high, share);
}

// packages/lang/dist/expand/evaluate.js
var MAX_TEXT = 1e4;
var handed = ({ base, plus: plus2 }, span) => ({ kind: "expr", node: { op: "+", a: base, b: plus2 }, span });
var unhanded = ({ node: node2 }, span) => {
  const { a, b } = node2;
  return { kind: "point", base: { ...a, span }, plus: { ...b, span } };
};
var nothing = (span) => ({ kind: "num", value: 0, unit: "", span });
var isNumber = (v) => v.kind === "num";
var Evaluator = class {
  scope;
  random;
  where;
  constructor(scope, random, where2) {
    this.scope = scope;
    this.random = random;
    this.where = where2;
  }
  run(node2) {
    if ("op" in node2) {
      if (node2.op === "call")
        return this.call(node2.name, node2.args, node2.span);
      if (node2.op === "neg")
        return this.turned(this.run(node2.a));
      return this.apply(node2.op, this.run(node2.a), this.run(node2.b));
    }
    switch (node2.kind) {
      case "expr":
        return this.run(node2.node);
      case "var":
        return this.variable(node2);
      case "ident": {
        const v = this.scope.get(node2.name);
        if (v === void 0)
          return node2;
        return this.found(v, node2.span);
      }
      case "paint":
        return this.paint(node2);
      case "lost":
        throw new Lost();
      default:
        return node2;
    }
  }
  /** The value of a name, at the place the name is. */
  found(v, span) {
    if (v.kind === "lost")
      throw new Lost();
    return v.kind === "expr" ? unhanded(v, span) : placed(v, span);
  }
  /** What is asked for as a value by name, not as a point in time with something added. */
  value(node2) {
    const v = this.run(node2);
    if (v.kind !== "point")
      return v;
    throw new Problem(`a calculation with ${named(v.base)} in it is a point in time, which cannot stand here`);
  }
  /** A gradient whose stops are colours, with its places and its values worked out. A let among them stays a name, as it does outside a calculation. */
  paint(p) {
    const known = p.stops.every((s) => s.kind === "color") && (p.places ?? []).every((v) => v === null || v.kind === "num") && (p.values ?? []).every((v) => v.value.kind === "num");
    if (known)
      return p;
    const out = { ...p, stops: [] };
    const places = [];
    p.stops.forEach((s, i) => {
      const v = this.part(s);
      const place3 = p.places?.[i] ?? null;
      if (isSolid(v)) {
        out.stops.push(v);
        places.push(place3 && this.numberOf(place3, "the place of a stop"));
      } else if (v.kind === "num" && p.paint === "linear" && p.angle === void 0 && place3 === null && i > 0 && i === p.stops.length - 1) {
        if (partsOf(v).some(({ unit }) => unit !== "" && unit !== "deg"))
          throw new Problem(`the angle of linear() is in degrees, and this is ${sumText(v)}`, "E204", s.span);
        out.angle = v.value;
      } else
        throw new Problem(`a stop of a gradient is a colour, not ${named(v)}`, "E204", s.span);
    });
    if (p.places !== void 0)
      out.places = places;
    if (p.values !== void 0)
      out.values = p.values.map((v) => ({ ...v, value: this.numberOf(v.value, `"${v.name}" of ${p.paint}()`) }));
    return out;
  }
  /** A part of a gradient: a colour or a number that is worked out here, or a name for the compiler. */
  part(v) {
    const given = v.kind === "ident" ? this.scope.given(v.name) : void 0;
    const found = v.kind === "expr" ? this.value(v) : given === void 0 ? v : placed(given, v.span);
    if (found.kind === "lost")
      throw new Lost();
    return found;
  }
  numberOf(v, what2) {
    const found = this.part(v);
    if (found.kind === "num")
      return placed(found, v.span);
    if (found.kind === "ident")
      return found;
    throw new Problem(`${what2} is a number, not ${named(found)}`, "E204", v.span);
  }
  variable(v) {
    const name2 = `$${v.name}`;
    const found = this.scope.get(name2);
    if (found !== void 0)
      return this.found(found, v.span);
    const given = this.scope.names().filter((n) => n.startsWith("$"));
    throw new Problem(given.length === 0 ? `"${name2}" is given by a loop, and this line is in none` : `no loop around this line gives "${name2}": there ${given.length === 1 ? "is" : "are"} ${given.join(", ")}`, "E201", v.span, correction(v.span, suggest(name2, given)));
  }
  // ---- operators ----
  /** One side of an operator that takes numbers. */
  number(v, op) {
    if (isNumber(v))
      return v;
    if (v.kind === "ident")
      throw this.noNumber(v, op);
    throw new Problem(v.kind === "point" ? `a point in time can be moved with "+" and "-", and nothing else is done with it` : `${op} takes numbers, and ${named(v)} is not one`);
  }
  /** What to say of a name where a number has to be. */
  noNumber(v, op) {
    const what2 = this.scope.what(v.name) ?? (v.name.includes(".") ? "a point in time" : void 0);
    if (what2 === void 0)
      return new Problem(`unknown name "${v.name}"`, "E201", v.span, correction(v.span, suggest(v.name, this.scope.names())));
    if (what2 !== "a mark" && what2 !== "a point in time")
      return new Problem(`"${v.name}" is ${what2}, and ${op} takes numbers`);
    return new Problem(this.where !== "value" ? `"${v.name}" is ${what2}: it can be moved with "+" and "-", and nothing else is done with it` : `"${v.name}" is ${what2}, and what is worked out from one is a point in time too: give it a name with "mark", as in: mark later at ${v.name}+1s`);
  }
  turned(v) {
    return scale(this.number(v, '"-"'), -1);
  }
  apply(op, a, b) {
    switch (op) {
      case "+":
      case "-": {
        if (a.kind === "str" || b.kind === "str")
          return this.joined(op, a, b);
        const point = this.point(a);
        if (point === null && this.point(b) !== null && op === "+")
          return this.apply(op, b, a);
        const y = this.number(b, `"${op}"`);
        if (point !== null)
          return { ...point, plus: this.moved(point, y, op) };
        return add(this.number(a, `"${op}"`), y, op === "+" ? 1 : -1);
      }
      case "*": {
        const [x, y] = [this.number(a, '"*"'), this.number(b, '"*"')];
        const [n, m] = [bare2(x), bare2(y)];
        if (m !== void 0)
          return scale(x, m);
        if (n !== void 0)
          return scale(y, n);
        throw new Problem(`${sumText(x)} times ${sumText(y)} has no unit: one of the two has to be a plain number`);
      }
      case "/": {
        const [x, y] = [this.number(a, '"/"'), this.number(b, '"/"')];
        const by = bare2(y);
        if (by === void 0)
          throw new Problem(`${sumText(x)} is divided by ${sumText(y)}, and a number can only be divided by a plain number`);
        if (by === 0)
          throw new Problem(`${sumText(x)} is divided by zero`);
        return scale(x, 1 / by);
      }
      default:
        return { ...nothing(NOWHERE2), value: this.compare(op, a, b) ? 1 : 0 };
    }
  }
  /** A name in a time that has no value here is a point the compiler knows, or will say it does not. */
  point(v) {
    if (v.kind === "point")
      return v;
    if (this.where === "value" || v.kind !== "ident" && v.kind !== "mpos")
      return null;
    if (v.kind === "ident") {
      const what2 = this.scope.what(v.name) ?? (v.name.includes(".") || this.where === "time" ? "a point in time" : void 0);
      if (what2 !== "a mark" && what2 !== "a point in time")
        return null;
    }
    return { kind: "point", base: v, plus: nothing(v.span) };
  }
  moved(p, by, op) {
    if (!isTime(by))
      throw new Problem(`${named(p.base)} is a point in time, and ${sumText(by)} is not a time it could be moved by`);
    return add(p.plus, by, op === "+" ? 1 : -1);
  }
  joined(op, a, b) {
    if (op === "-")
      throw new Problem('a text can be joined with "+", and nothing can be taken from it');
    const text2 = (v) => {
      if (v.kind === "str")
        return v.value;
      if (v.kind === "ident" && this.scope.what(v.name) === void 0)
        throw this.noNumber(v, '"+"');
      const n = v.kind === "point" ? void 0 : bare2(v);
      if (n !== void 0)
        return plainNumber(n);
      throw new Problem(`a text can be joined to a text or a plain number, not to ${v.kind === "point" ? "a point in time" : named(v)}`);
    };
    const value2 = text2(a) + text2(b);
    if (value2.length > MAX_TEXT)
      throw new Problem(`a calculation comes to a text of more than ${MAX_TEXT} characters`, "E209");
    return { kind: "str", value: value2, span: NOWHERE2 };
  }
  compare(op, a, b) {
    if (op === "==" || op === "!=") {
      const same3 = sameWord(a, b);
      if (same3 !== void 0)
        return same3 === (op === "==");
    }
    const [x, y] = comparable(this.number(a, `"${op}"`), this.number(b, `"${op}"`));
    switch (op) {
      case "<":
        return x < y;
      case ">":
        return x > y;
      case "<=":
        return x <= y;
      case ">=":
        return x >= y;
      case "!=":
        return x !== y;
      default:
        return x === y;
    }
  }
  // ---- functions ----
  call(name2, args, span) {
    const fn = FUNCTIONS.get(name2);
    if (fn === void 0)
      throw new Problem(`there is no function "${name2}"`, "E201", span, correction(span, suggest(name2, CALLED)));
    if (args.length < fn.min || args.length > fn.max) {
      throw new Problem(`${name2}() is written ${fn.usage}, with ${args.length === 0 ? "nothing" : args.length === 1 ? "one value" : `${args.length} values`} here`);
    }
    if (fn.run !== void 0)
      return fn.run(args.map((a) => this.argument(name2, a)));
    if (name2 === "rand") {
      const [low, high, seed] = args.map((a) => this.argument(name2, a));
      const drawn2 = this.random.next();
      const key = seed === void 0 ? void 0 : bare2(seed);
      if (seed !== void 0 && key === void 0)
        throw new Problem(`the seed of rand(A, B, SEED) is a plain number, not ${named(seed)}`);
      return between2(low, high, key === void 0 ? drawn2 : this.random.shared(key));
    }
    const which2 = this.number(this.run(args[0]), `${name2}()`);
    const n = bare2(which2);
    if (n === void 0)
      throw new Problem(`${name2}() is written ${fn.usage}, and ${sumText(which2)} is not a plain number`);
    const rest = args.length - 1;
    const taken = name2 === "if" ? n !== 0 ? 0 : 1 : (Math.floor(n) % rest + rest) % rest;
    let result;
    for (let i = 0; i < rest; i++) {
      if (i === taken)
        result = this.run(args[i + 1]);
      else
        this.skip(args[i + 1]);
    }
    return result;
  }
  /** What a function is given. Only the two that make colours take a name that has no value. */
  argument(fn, node2) {
    const v = this.value(node2);
    if (v.kind === "ident" && (fn !== "mix" && fn !== "alpha" || (this.scope.what(v.name) ?? "a colour") !== "a colour"))
      throw this.noNumber(v, `${fn}()`);
    return v;
  }
  /** What is not taken is not worked out, but its random numbers keep their places, so that those after them stay what they are. */
  skip(node2) {
    if ("op" in node2) {
      if (node2.op === "call") {
        for (const a of node2.args)
          this.skip(a);
        if (node2.name === "rand")
          this.random.next();
      } else {
        this.skip(node2.a);
        if (node2.op !== "neg")
          this.skip(node2.b);
      }
    } else if (node2.kind === "expr")
      this.skip(node2.node);
    else if (node2.kind === "paint") {
      node2.stops.forEach((s, i) => {
        this.skip(s);
        const place3 = node2.places?.[i];
        if (place3)
          this.skip(place3);
      });
      node2.values?.forEach((v) => this.skip(v.value));
    }
  }
};
var Lost = class {
};
function sameWord(a, b) {
  if (a.kind === "str" && b.kind === "str")
    return a.value === b.value;
  if (a.kind === "ident" && b.kind === "ident")
    return a.name === b.name;
  if (a.kind === "color" && b.kind === "color")
    return a.hex.toLowerCase() === b.hex.toLowerCase();
  const words = (v) => v.kind === "ident" || v.kind === "str" || v.kind === "color";
  return words(a) && words(b) ? false : void 0;
}
function attempt(at, report, work) {
  try {
    return work();
  } catch (e) {
    if (e instanceof Problem)
      report(e.code, e.span ?? at, e.message, e.extra);
    else if (!(e instanceof Lost))
      throw e;
    return null;
  }
}
var standing = (from, at) => ({ ...at, written: from === NOWHERE2 ? null : from.written === void 0 ? from : from.written });
var placed = (v, at) => v.span === at ? v : { ...v, span: standing(v.span, at) };
function evaluate(value2, scope, random, report) {
  if (value2.kind === "ident") {
    const given = scope.given(value2.name);
    if (given === void 0)
      return value2;
    if (given.kind !== "expr")
      return placed(given, value2.span);
    report("E214", value2.span, `"${value2.name}" is given as a point in time here, which cannot stand in this place`);
    return null;
  }
  if (value2.kind !== "expr" && value2.kind !== "paint")
    return value2;
  return attempt(value2.span, report, () => {
    const v = new Evaluator(scope, random, "value").value(value2);
    return v.kind === "ident" ? v : placed(v, value2.span);
  });
}
function evaluateGiven(value2, scope, random, report, copy) {
  if (value2.kind === "ident")
    return scope.get(value2.name) ?? (scope.what(value2.name) === void 0 ? { ...value2, copy } : value2);
  if (value2.kind !== "expr" && value2.kind !== "paint")
    return value2;
  return attempt(value2.span, report, () => {
    const v = new Evaluator(scope, random, "given").run(value2);
    return v.kind === "point" ? handed(v, value2.span) : v.kind === "ident" ? v : placed(v, value2.span);
  });
}
function evaluateTime(time2, scope, random, report) {
  let { base } = time2;
  let offsets = time2.offsets;
  if (base.kind === "expr" || base.kind === "ident") {
    const from = base;
    const given = base.kind === "ident" ? scope.given(base.name) : void 0;
    const found = given?.kind === "expr" ? unhanded(given, base.span) : base.kind === "ident" ? given ?? base : attempt(base.span, report, () => new Evaluator(scope, random, "time").run(from));
    if (found === null)
      return null;
    if (found.kind === "point") {
      base = found.base;
      const plus2 = partsOf(found.plus).filter((p) => p.value !== 0);
      offsets = [...plus2.map((p) => ({ sign: p.value < 0 ? "-" : "+", value: sumOf([{ value: Math.abs(p.value), unit: p.unit }], from.span) })), ...offsets];
    } else if (found.kind === "num" || found.kind === "ident" || found.kind === "mpos" || found.kind === "lost")
      base = found.kind === "ident" && from.kind === "expr" ? found : placed(found, from.span);
    else {
      report("E204", from.span, `a time is written in s, ms, f, b or bar, and this is ${named(found)}`);
      return null;
    }
  }
  if (offsets.some((o) => o.value.kind !== "num")) {
    const out = [];
    for (const o of offsets) {
      const value2 = evaluate(o.value, scope, random, report);
      if (value2 === null)
        return null;
      out.push({ sign: o.sign, value: value2 });
    }
    offsets = out;
  }
  return base === time2.base && offsets === time2.offsets ? time2 : { base, offsets, span: time2.span };
}

// packages/lang/dist/expand/include.js
function plainPath(path) {
  const out = [];
  for (const part of path.replace(/\\/g, "/").split("/")) {
    if (part === "." || part === "" && out.length > 0)
      continue;
    if (part === ".." && out.length > 0 && out.at(-1) !== "..")
      out.pop();
    else
      out.push(part);
  }
  return out.join("/");
}
function flatten(file, main, includes, report) {
  const out = [];
  let missing = false;
  const done = /* @__PURE__ */ new Set();
  const reading = [plainPath(main)];
  const put2 = (s) => {
    const written2 = s.path.value;
    const path = plainPath(written2);
    if (isNetworkPath(written2)) {
      report("E213", s.path.span, `${quoteString(written2)} is on the network, and a script names files on this machine only: copy the file into the project`);
    } else if (reading.includes(path)) {
      report("E307", s.path.span, reading.at(-1) === path ? `${quoteString(written2)} is this file: it cannot be put into itself` : `${quoteString(written2)} is being read already: ${[...reading.slice(reading.indexOf(path)), path].join(", ")} go round in a circle`);
    } else if (!done.has(path)) {
      done.add(path);
      const found = Object.hasOwn(includes, path) ? includes[path] : void 0;
      if (found === void 0) {
        missing = true;
        const from = s.span.file === void 0 ? "" : `: a path is counted from the folder of ${main}, also in a file that it includes`;
        report("E307", s.path.span, `the file ${quoteString(written2)} was not found, or cannot be read${from}`);
        return;
      }
      reading.push(path);
      walk(found);
      reading.pop();
    }
  };
  const walk = ({ body }) => {
    for (const s of body) {
      if (s.kind === "include")
        put2(s);
      else
        out.push(s);
    }
  };
  walk(file);
  return missing ? null : out;
}

// packages/lang/dist/expand/random.js
function hash(text2) {
  let h = 2166136261;
  for (let i = 0; i < text2.length; i++)
    h = Math.imul(h ^ text2.charCodeAt(i), 16777619);
  return h;
}
var Random = class _Random {
  seed;
  path;
  /** Worked out when it is first needed: most places have no number to draw. */
  own;
  drawn = 0;
  constructor(seed, path) {
    this.seed = seed;
    this.path = path;
  }
  next() {
    this.own ??= Math.imul(this.seed, 2654435761) ^ hash(this.path);
    return chance(this.own, this.drawn++);
  }
  /** The one number that belongs to the piece's seed and `key`, wherever in the piece it is asked for. */
  shared(key) {
    return new _Random(this.seed, `=${key}`).next();
  }
};

// packages/lang/dist/expand/scope.js
var Scope = class {
  parent;
  values;
  path;
  known;
  /**
   * `values` has the variables of a loop under their name with its `$`. `path`
   * is the place in the piece that random numbers drawn here belong to.
   * `known` says of the names that have no value what they are ("a mark"); only
   * the scope of the file has any.
   */
  constructor(parent, values, path = parent?.path ?? "", known = {}) {
    this.parent = parent;
    this.values = values;
    this.path = path;
    this.known = known;
  }
  get(name2) {
    return Object.hasOwn(this.values, name2) ? this.values[name2] : this.parent?.get(name2);
  }
  /** The value of a name that a statement around this place gives: not that of a let, which is a name of the whole file and stays one. */
  given(name2) {
    if (this.parent === null)
      return void 0;
    return Object.hasOwn(this.values, name2) ? this.values[name2] : this.parent.given(name2);
  }
  /** What is known about a name that has no value. */
  what(name2) {
    return Object.hasOwn(this.known, name2) ? this.known[name2] : this.parent?.what(name2);
  }
  /** What the loops around this place give, by its name with the `$`: that of the innermost where two give the same. */
  loops() {
    if (this.parent === null)
      return {};
    const out = this.parent.loops();
    for (const name2 of Object.keys(this.values))
      if (name2.startsWith("$"))
        out[name2] = this.values[name2];
    return out;
  }
  /** Every name that has a value here, the nearest first. */
  names() {
    return [...Object.keys(this.values), ...this.parent?.names() ?? []];
  }
};

// packages/lang/dist/expand/lets.js
var lost = (span) => ({ kind: "lost", span });
function knownNames(file) {
  const known = { none: "no paint", end: "a point in time" };
  for (const name2 of Object.keys(COLOR_NAMES))
    known[name2] = "a colour";
  for (const s of file.body) {
    if (s.kind === "mark")
      put(known, s.name, "a mark");
    else if (s.kind === "imageDecl")
      put(known, s.name, "an image");
    else if (s.kind === "palette")
      for (const { name: name2 } of s.entries)
        put(known, name2, "a colour");
  }
  return known;
}
var Lets = class extends Scope {
  lets;
  seed;
  report;
  done = /* @__PURE__ */ new Map();
  busy = /* @__PURE__ */ new Set();
  constructor(lets, known, seed, report) {
    super(null, {}, "", known);
    this.lets = lets;
    this.seed = seed;
    this.report = report;
  }
  get(name2) {
    const stmt = this.lets.get(name2);
    if (stmt === void 0)
      return void 0;
    const known = this.done.get(name2);
    if (known !== void 0)
      return known;
    if (this.busy.has(name2)) {
      this.report("E201", stmt.nameSpan, `"${name2}" is defined in terms of itself`);
      this.done.set(name2, lost(stmt.value.span));
      return this.done.get(name2);
    }
    this.busy.add(name2);
    const own2 = evaluate(stmt.value, this, new Random(this.seed, `let ${name2}`), this.report) ?? lost(stmt.value.span);
    const value2 = own2.kind === "ident" ? this.get(own2.name) ?? own2 : own2;
    this.busy.delete(name2);
    if (!this.done.has(name2))
      this.done.set(name2, value2);
    return this.done.get(name2);
  }
  names() {
    return [...this.lets.keys()];
  }
};
function fileScope(file, seed, report) {
  const lets = /* @__PURE__ */ new Map();
  for (const s of file.body)
    if (s.kind === "let" && !lets.has(s.name))
      lets.set(s.name, s);
  const known = knownNames(file);
  const working = new Lets(lets, known, seed, report);
  const values = {};
  for (const name2 of lets.keys())
    put(values, name2, working.get(name2));
  return new Scope(null, values, "", known);
}
function namesIn3(node2, into) {
  let parts = 1;
  if ("op" in node2) {
    if (node2.op === "call")
      for (const a of node2.args)
        parts += namesIn3(a, into);
    else {
      parts += namesIn3(node2.a, into);
      if (node2.op !== "neg")
        parts += namesIn3(node2.b, into);
    }
  } else if (node2.kind === "ident")
    into.add(node2.name);
  else if (node2.kind === "expr")
    parts += namesIn3(node2.node, into);
  else if (node2.kind === "paint") {
    for (const s of [...node2.stops, ...node2.places ?? [], ...(node2.values ?? []).map((v) => v.value)])
      if (s !== null)
        parts += namesIn3(s, into);
  }
  return parts;
}

// packages/lang/dist/expand/parts.js
var Defs = class {
  /** Null for one with a mistake in its head, which has been reported. */
  defs = /* @__PURE__ */ new Map();
  /** Whether each draws something. False also for one that is being asked: what uses itself draws nothing by that. */
  drawing = /* @__PURE__ */ new Map();
  constructor(body, report) {
    for (const s of body) {
      if (s.kind !== "def")
        continue;
      const first2 = body.find((f) => f.kind === "def" && f.name === s.name);
      if (first2 !== s)
        report("E206", s.nameSpan, `the part "${s.name}" is already defined on ${lineOf2(first2.span, s.span)}`);
      else
        this.defs.set(s.name, namesFree(s.params.map((p) => ({ name: p.name, span: p.nameSpan })), report) ? s : null);
    }
  }
  /** The part that a `use` names; null, with a report, when nothing can be made of it. */
  find(use, report) {
    const def = this.defs.get(use.name);
    if (def === void 0) {
      const near = suggest(use.name, [...this.defs.keys()]);
      const how = this.defs.size === 0 ? ": a part is defined at the top level, with def" : "";
      report("E201", use.nameSpan, `there is no part "${use.name}"${how}`, correction(use.nameSpan, near));
    }
    return def ?? null;
  }
  /** Whether a part draws something, itself or by the parts it uses. If not, it is a style. */
  draws(def) {
    const known = this.drawing.get(def.name);
    if (known !== void 0)
      return known;
    this.drawing.set(def.name, false);
    const draws = def.body.some((s) => {
      if (s.kind === "prop")
        return !PROPERTIES.has(s.name) && ELEMENTS.has(suggest(s.name, [...PROPERTIES, ...ELEMENTS.keys()])?.suggestion ?? "");
      if (s.kind !== "use")
        return s.kind === "element" || s.kind === "repeat" || s.kind === "each";
      const used = this.defs.get(s.name);
      return used != null && this.draws(used);
    });
    this.drawing.set(def.name, draws);
    return draws;
  }
};
function bind(def, use, report, given, own2) {
  const { params } = def;
  const names = params.map((p) => p.name);
  const args = /* @__PURE__ */ new Map();
  for (const [i, arg] of use.args.entries()) {
    const at = arg.nameSpan ?? arg.value.span;
    const name2 = arg.name ?? names[i];
    if (name2 === void 0) {
      report("E110", at, `"${def.name}" takes ${params.length === 0 ? "no values" : params.length === 1 ? `one value (${names[0]})` : `${params.length} values (${names.join(", ")})`}, and this is one more`);
      return null;
    }
    if (!names.includes(name2)) {
      const near = suggest(name2, names);
      report("E110", at, `"${def.name}" has no "${name2}"${names.length === 0 ? "" : `: it takes ${names.join(", ")}`}`, correction(at, near));
      return null;
    }
    if (args.has(name2)) {
      report("E110", at, `"${name2}" is given twice`);
      return null;
    }
    args.set(name2, arg.value);
  }
  const missing = params.filter((p) => p.default === void 0 && !args.has(p.name)).map((p) => `"${p.name}"`);
  if (missing.length > 0) {
    report("E110", use.nameSpan, `"${def.name}" needs ${missing.join(", ")}: write use ${def.name}(${names.join(", ")}) with a value for each`);
    return null;
  }
  const values = {};
  for (const p of params) {
    const arg = args.get(p.name);
    put(values, p.name, arg === void 0 ? own2(p.default, values) : given(arg));
  }
  return values;
}

// packages/lang/dist/expand/expand.js
var MAX_LAYERS = 2e4;
var MAX_PARTS2 = 16;
var MAX_WORK = 12e5;
var LINE = 5;
var CHARACTERS = 16;
function mapped(items, f) {
  let out = null;
  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    const now = f(item);
    if (out === null && now !== item)
      out = items.slice(0, i);
    out?.push(now);
  }
  return out ?? items;
}
function wordsIn(part, into) {
  if (typeof part !== "object" || part === null)
    return;
  if ("kind" in part && part.kind === "ident" && "name" in part)
    into.add(part.name);
  for (const inner of Object.values(part))
    wordsIn(inner, into);
}
var Stop = class {
};
var subject = (s) => s.kind === "prop" ? s.name : s.kind === "moveProp" ? `${s.move} ${s.name}` : null;
function seedOf(file) {
  const s = file.body.find((s2) => s2.kind === "seed");
  if (s === void 0 || s.kind !== "seed")
    return 1;
  if (s.value.kind === "num")
    return Number.isInteger(bare2(s.value)) ? s.value.value : 1;
  const quiet = () => {
  };
  const v = evaluate({ kind: "expr", node: s.value, span: s.span }, fileScope(file, 1, quiet), new Random(1, "seed"), quiet);
  const n = v === null ? void 0 : bare2(v);
  return n !== void 0 && Number.isInteger(n) ? n : 1;
}
var Expansion = class {
  findings;
  seed;
  scope;
  body;
  defs;
  report;
  /** The names in all the calculations worked out so far. */
  taken = /* @__PURE__ */ new Set();
  /** The calculations that have been looked through for names, with how much work each is. */
  sizes = /* @__PURE__ */ new Map();
  unnamed = new Numbers();
  copies = {};
  layers = 0;
  work = 0;
  /** The loops and the uses that are being written out, from the outside: where to look when it gets too much. */
  open = [];
  constructor(file, main, includes, findings) {
    this.findings = findings;
    this.report = findings.report;
    const body = flatten(file, main, includes, this.report);
    if (body === null)
      throw new Stop();
    this.body = body;
    const whole = { kind: "file", body: this.body };
    this.seed = seedOf(whole);
    this.scope = fileScope(whole, this.seed, this.report);
    this.defs = new Defs(this.body, this.report);
  }
  run() {
    const place3 = { scope: this.scope, path: "", copy: void 0, scene: null, depth: 0, parts: [], holds: true };
    const body = this.block(this.body, place3);
    this.warnUnused();
    return { kind: "file", body: body.map((s) => this.noteTaken(s)), copies: this.copies };
  }
  /** What only a calculation or an unused part names is marked as used, since nothing in the new tree says so. */
  noteTaken(s) {
    if ((s.kind === "let" || s.kind === "imageDecl") && this.taken.has(s.name))
      return { ...s, used: true };
    if (s.kind !== "palette" || !s.entries.some((e) => this.taken.has(e.name)))
      return s;
    return { ...s, entries: s.entries.map((e) => this.taken.has(e.name) ? { ...e, used: true } : e) };
  }
  /** A part of the main file that nothing uses. What a shared file has and this piece does not need is no mistake, and a file without scenes is one that others share. */
  warnUnused() {
    if (!this.body.some((s) => s.kind === "scene"))
      return;
    this.findings.back(null);
    const used = /* @__PURE__ */ new Set();
    for (const s of everyStatement(this.body))
      if (s.kind === "use")
        used.add(s.name);
    for (const s of this.body) {
      if (s.kind !== "def" || used.has(s.name))
        continue;
      if (s.span.file === void 0)
        this.report("W401", s.nameSpan, `"${s.name}" is never used`);
      wordsIn(s.body, this.taken);
    }
  }
  // ---- limits ----
  layer(span, count = 1) {
    this.layers += count;
    if (this.layers > MAX_LAYERS)
      this.stop(span, "the piece has more than 20,000 layers: every copy of a loop is one, and so is everything in it");
  }
  effort(amount, span) {
    this.work += amount;
    if (this.work > MAX_WORK)
      this.stop(span, "the piece is too much to work out: its loops and parts come to millions of lines and calculations");
  }
  /** Ends the expansion, and blames the innermost loop that is being written out, or else the use, or else what is at `span`. */
  stop(span, message) {
    const at = [...this.open].reverse().find((o) => o.loop) ?? this.open.at(-1);
    this.findings.back(null);
    this.report("E209", at?.span ?? span, message);
    throw new Stop();
  }
  // ---- blocks ----
  /** The statements of a block. The same array when none of them has anything to write out. */
  block(body, place3) {
    let elements = 0;
    const count = /* @__PURE__ */ new Map();
    const nth = (word) => {
      const n = count.get(word) ?? 0;
      count.set(word, n + 1);
      return n;
    };
    const out = [];
    let changed = false;
    const styles = [];
    for (const s of body) {
      if (s.kind === "blank" || s.kind === "comment" || s.kind === "note") {
        if (place3.copy === void 0)
          out.push(s);
        continue;
      }
      this.findings.at(s.span, place3.copy);
      this.effort(LINE, s.span);
      switch (s.kind) {
        case "def":
        case "include":
          changed = true;
          break;
        case "use": {
          changed = true;
          const def = this.found(s, place3);
          if (def === null)
            break;
          if (this.defs.draws(def)) {
            out.push(...this.part(s, def, place3, this.placeOf(s, place3, elements++)));
            break;
          }
          const from = out.length;
          out.push(...this.style(s, def, place3, `${place3.path} use ${s.name} ${nth(`use ${s.name}`)}`));
          styles.push([from, out.length]);
          break;
        }
        case "repeat":
        case "each":
          changed = true;
          this.loop(s, place3, this.placeOf(s, place3, elements++), out);
          break;
        case "element": {
          const made2 = this.element(s, place3, this.placeOf(s, place3, elements++));
          if (made2 !== s)
            changed = true;
          if (made2 !== null)
            out.push(made2);
          break;
        }
        default: {
          const word = subject(s) ?? s.kind;
          const n = nth(word);
          const path = s.kind === "scene" ? `${place3.path}/scene ${s.name}` : `${place3.path} ${word} ${n}`;
          const made2 = this.plain(s, { scope: place3.scope, random: new Random(this.seed, path) }, { ...place3, path });
          const own2 = this.stamped(made2, made2 !== s && s.kind !== "scene" && s.kind !== "em", place3);
          if (own2 !== s)
            changed = true;
          out.push(own2);
        }
      }
    }
    if (styles.length > 0)
      return this.settled(out, styles);
    return changed || place3.copy !== void 0 ? out : body;
  }
  /** The place of an element for the random numbers in it. One with an ID keeps its own wherever it is moved to. */
  placeOf(s, place3, nth) {
    return s.id === void 0 ? `${place3.path}/${nth}` : `${place3.scope.path}#${s.id}`;
  }
  /** A statement as one of the copy it is in. */
  stamped(s, worked, { copy }) {
    if (copy === void 0 && !worked)
      return s;
    return { ...s, ...copy !== void 0 && { copy }, ...worked && { worked: true } };
  }
  /**
   * The lines of a block with styles in it: what a style says about something gives way to the block's own lines about
   * it, and to a later style. So does what it says of the marked words of a text, whose lines are put together in one
   * `em`: the text's own, or else that of the last style that has one.
   */
  settled(lines, styles) {
    const kept = [...lines];
    const said = /* @__PURE__ */ new Set();
    let own2 = 0;
    for (const [from, to] of [...styles, [lines.length, lines.length]]) {
      for (; own2 < from; own2++)
        said.add(subject(lines[own2]));
      own2 = to;
    }
    said.delete(null);
    for (const [from, to] of [...styles].reverse()) {
      const here2 = /* @__PURE__ */ new Set();
      for (let i = from; i < to; i++) {
        const about = subject(lines[i]);
        if (about === null)
          continue;
        if (said.has(about))
          kept[i] = null;
        else
          here2.add(about);
      }
      for (const about of here2)
        said.add(about);
    }
    const isStyled = (i) => styles.some(([from, to]) => i >= from && i < to);
    const marked2 = kept.flatMap((s, i) => s?.kind === "em" && isStyled(i) ? [i] : []);
    let main = kept.findIndex((s, i) => s?.kind === "em" && !isStyled(i));
    if (main < 0)
      main = marked2.at(-1) ?? -1;
    for (const i of marked2.reverse()) {
      const em = kept[main];
      if (i === main)
        continue;
      const own3 = new Set(em.body.map(subject));
      kept[main] = { ...em, body: [...kept[i].body.filter((l) => !own3.has(subject(l))), ...em.body] };
      kept[i] = null;
    }
    return kept.filter((s) => s !== null);
  }
  // ---- parts ----
  /** The part or the style a `use` names; null, with a report, when it cannot be used here. */
  found(s, place3) {
    const def = this.defs.find(s, this.report);
    if (def === null)
      return null;
    if (place3.parts.includes(def.name)) {
      const round2 = [...place3.parts.slice(place3.parts.indexOf(def.name)), def.name];
      this.report("E306", s.nameSpan, `"${def.name}" uses itself, and so would never end${round2.length > 2 ? `: ${round2.join(", ")}` : ""}`);
      return null;
    }
    if (place3.parts.length >= MAX_PARTS2) {
      this.report("E209", s.nameSpan, `parts can be nested ${MAX_PARTS2} deep at most`);
      return null;
    }
    if (this.defs.draws(def)) {
      if (place3.holds)
        return def;
      this.report("E110", s.nameSpan, `"${def.name}" draws something, and only a group can contain other elements`);
      return null;
    }
    const wrong = s.at?.span ?? s.duration?.span ?? s.until?.span ?? s.idSpan ?? s.body.find((b) => b.kind !== "blank" && b.kind !== "comment")?.span;
    if (wrong === void 0)
      return def;
    this.report("E110", wrong, `"${def.name}" is a style: its lines are written here, and a time, an ID or more lines belong to the element it is used in`);
    return null;
  }
  /** The names in a part: those of the file, what the `use` gives it, and what the loops around that give. */
  inside(s, def, place3, path) {
    const given = { scope: place3.scope, random: new Random(this.seed, `${path} given`) };
    const own2 = new Random(this.seed, `${path} own`);
    const around5 = place3.scope.loops();
    const values = bind(def, s, this.report, (v) => this.given(v, given, place3), (v, sofar) => this.given(v, { scope: new Scope(this.scope, { ...around5, ...sofar }, path), random: own2 }, place3));
    return values && new Scope(this.scope, Object.assign(around5, values), path);
  }
  style(s, def, place3, path) {
    const scope = this.inside(s, def, place3, place3.scope.path);
    if (scope === null)
      return [];
    this.open.push({ span: s.span, loop: false });
    const lines = this.block(def.body, { ...place3, scope, path, parts: [...place3.parts, def.name], holds: false });
    this.open.pop();
    return lines.filter((l) => l.kind !== "blank" && l.kind !== "comment");
  }
  part(s, def, place3, path) {
    if (this.tooDeep(s.span, place3))
      return [];
    this.layer(s.span);
    const name2 = this.named(s, place3);
    const scope = this.inside(s, def, place3, path);
    if (scope === null)
      return [];
    put(this.copies, name2, { ...place3.copy !== void 0 && { outer: place3.copy }, span: s.span, part: def.name });
    this.open.push({ span: s.span, loop: false });
    const made2 = this.block(def.body, { ...place3, scope, path, copy: name2, depth: place3.depth + 1, parts: [...place3.parts, def.name], holds: true });
    this.open.pop();
    const own2 = this.block(s.body, { ...place3, path: `${path} use`, depth: place3.depth + 1, holds: false });
    const said = new Set(own2.map(subject));
    const at = { scope: place3.scope, random: new Random(this.seed, path) };
    this.findings.back(s.span, place3.copy);
    return [this.group(s, s.id, at, place3, [...made2.filter((l) => subject(l) === null || !said.has(subject(l))), ...own2])];
  }
  // ---- loops ----
  loop(s, place3, path, out) {
    const at = { scope: place3.scope, random: new Random(this.seed, path) };
    const made2 = this.turns(s, at, place3);
    if (made2 === null || this.tooDeep(s.span, place3))
      return;
    const [n, turns] = made2;
    const delays2 = s.stagger && delaysOf(s.stagger, n, this.given(s.stagger.by, at, place3), s.stagger.from && this.given(s.stagger.from, at, place3), new Random(this.seed, `${path} stagger`), this.report);
    if (delays2 === null)
      return;
    this.open.push({ span: s.span, loop: true });
    const times = s.at?.span ?? s.duration?.span ?? s.until?.span ?? s.span;
    for (const { i, t, values } of turns) {
      this.effort(LINE, s.span);
      const later2 = delays2?.[i];
      if (later2 !== void 0)
        values.$d = later2;
      this.layer(s.span);
      const id = s.id === void 0 ? void 0 : `${s.id}.${i + 1}`;
      const name2 = this.named({ id }, place3);
      const own2 = `${path}.${i + 1}`;
      const scope = new Scope(place3.scope, values, own2);
      put(this.copies, name2, { ...place3.copy !== void 0 && { outer: place3.copy }, span: s.span, i, n, t, ...later2 && { d: sumText(later2) } });
      const body = this.block(s.body, { ...place3, scope, path: own2, copy: name2, depth: place3.depth + 1, holds: true });
      this.findings.at(times, name2);
      out.push(this.group(s, id, { scope, random: new Random(this.seed, own2) }, place3, body, later2));
    }
    this.open.pop();
  }
  /** How many copies a loop makes, and what each is given; null, with a report, when the head of the loop does not say. */
  turns(s, at, place3) {
    if (s.kind === "each") {
      if (!namesFree(s.names.map((name2, i) => ({ name: name2, span: s.nameSpans[i] })), this.report))
        return null;
      return [s.items.length, turnsThrough(s, s.items.map((item) => item.map((v) => this.given(v, at, place3))))];
    }
    if (!asFree(s, this.report))
      return null;
    const count = countOf(s, this.given(s.count, at, place3), place3.scope, this.report);
    if (count === null)
      return null;
    const n = count.cols * count.rows;
    if (this.layers + n > MAX_LAYERS) {
      this.open.push({ span: s.span, loop: true });
      this.layer(s.span, n);
    }
    return [n, turnsOf(s, count)];
  }
  /** The path of a copy: its ID in the whole piece, or what the compiler will call a group without one. */
  named({ id }, { scene, copy }) {
    const number2 = this.unnamed.next(scene, copy);
    return id === void 0 ? number2 : fullId(copy, id);
  }
  /** The group a copy is. `later` is how much later than the loop it starts. */
  group(s, id, at, place3, body, later2) {
    const { start: written2, ...rest } = this.times(s, at);
    const start = later2 === void 0 || later2.value === 0 ? written2 : written2 === void 0 ? { base: later2, offsets: [], span: later2.span } : { ...written2, offsets: [...written2.offsets, { sign: "+", value: later2 }] };
    return {
      kind: "element",
      element: "group",
      args: [],
      span: s.span,
      ...id !== void 0 && { id, idSpan: s.idSpan },
      ...place3.copy !== void 0 && { copy: place3.copy },
      ...(start !== s.at || rest.duration !== s.duration || rest.until !== s.until) && { worked: true },
      ...start && { at: start },
      ...rest,
      body
    };
  }
  // ---- elements and lines ----
  /** Reports a group that is in more groups than the rest of the program follows. The parser has seen to those that are written so, and cannot see what a part brings with it. */
  tooDeep(span, place3) {
    if (place3.depth < MAX_DEPTH)
      return false;
    this.report("E209", span, `groups can be nested ${MAX_DEPTH} deep at most`);
    return true;
  }
  element(s, place3, path) {
    const holds = s.element === "group" || s.element === "panel";
    if (holds && this.tooDeep(s.span, place3))
      return null;
    this.layer(s.span);
    this.unnamed.next(place3.scene, place3.copy);
    const at = { scope: place3.scope, random: new Random(this.seed, path) };
    const args = mapped(s.args, (a) => this.value(a, at));
    for (const a of args)
      if (a.kind === "str")
        this.effort(a.value.length / CHARACTERS, s.span);
    const radius = this.optional(s.radius, at);
    const { start, duration, until } = this.times(s, at);
    const worked = !(args === s.args && radius === s.radius && start === s.at && duration === s.duration && until === s.until);
    const body = this.block(s.body, { ...place3, path, depth: place3.depth + 1, holds });
    if (!worked && body === s.body && place3.copy === void 0)
      return s;
    return this.stamped({ ...s, args, ...radius && { radius }, ...start && { at: start }, ...duration && { duration }, ...until && { until }, body }, worked, place3);
  }
  /** When something is there, from its header. */
  times(s, at) {
    const start = this.time(s.at, at);
    const duration = this.optional(s.duration, at);
    const until = this.time(s.until, at);
    return { ...start && { start }, ...duration && { duration }, ...until && { until } };
  }
  /** A statement with its values worked out: the same object when it had none that had to be. */
  plain(s, at, place3) {
    switch (s.kind) {
      case "prop": {
        const chain2 = this.chain(s.chain, at);
        return chain2 === s.chain ? s : { ...s, chain: chain2 };
      }
      case "moveProp": {
        const amounts = mapped(s.amounts, (v) => this.value(v, at));
        const every = this.value(s.every, at);
        const seed = this.optional(s.seed, at);
        const start = this.time(s.at, at);
        return amounts === s.amounts && every === s.every && seed === s.seed && start === s.at ? s : { ...s, amounts, every, ...seed && { seed }, ...start && { at: start } };
      }
      case "scene": {
        const duration = this.optional(s.duration, at);
        const origin2 = s.origin && mapped(s.origin, (v) => this.value(v, at));
        const body = this.block(s.body, { ...place3, scene: s.name });
        if (duration === s.duration && origin2 === s.origin && body === s.body)
          return s;
        return { ...s, ...duration && { duration }, ...origin2 && { origin: origin2 }, body };
      }
      case "em": {
        const body = this.block(s.body, { ...place3, holds: false });
        return body === s.body ? s : { ...s, body };
      }
      case "palette": {
        const entries = this.entries(s.entries, at);
        const arrival = this.arrival(s, at);
        return entries === s.entries && arrival === null ? s : { ...s, entries, ...arrival };
      }
      case "palettes": {
        const arrival = this.arrival(s, at);
        const every = this.value(s.every, at);
        const times = this.optional(s.times, at);
        const body = this.block(s.body, place3);
        return arrival === null && every === s.every && times === s.times && body === s.body ? s : { ...s, ...arrival, every, ...times && { times }, body };
      }
      case "paletteLine": {
        const entries = this.entries(s.entries, at);
        return entries === s.entries ? s : { ...s, entries };
      }
      case "let": {
        if (s.value.kind !== "expr" && s.value.kind !== "paint")
          return s;
        namesIn3(s.value, this.taken);
        return { ...s, value: this.scope.get(s.name) };
      }
      case "bg": {
        const chain2 = this.chain(s.chain, at);
        return chain2 === s.chain ? s : { ...s, chain: chain2 };
      }
      case "flash": {
        const color = this.value(s.color, at);
        const duration = this.value(s.duration, at);
        const start = this.time(s.at, at);
        return color === s.color && duration === s.duration && start === s.at ? s : { ...s, color, duration, ...start && { at: start } };
      }
      case "mark": {
        const start = this.time(s.at, at);
        return start === s.at ? s : { ...s, at: start };
      }
      case "lens":
      case "seed": {
        const value2 = this.value(s.value, at);
        return value2 === s.value ? s : { ...s, value: value2 };
      }
      case "tempo": {
        const bpm = this.value(s.bpm, at);
        const offset2 = this.time(s.offset, at);
        return bpm === s.bpm && offset2 === s.offset ? s : { ...s, bpm, ...offset2 && { offset: offset2 } };
      }
      case "music": {
        const from = this.time(s.from, at);
        const gain = this.optional(s.gain, at);
        return from === s.from && gain === s.gain ? s : { ...s, ...from && { from }, ...gain && { gain } };
      }
      case "project":
      case "imageDecl":
        return s;
    }
  }
  entries(entries, at) {
    return mapped(entries, (e) => {
      const color = this.value(e.color, at);
      return color === e.color ? e : { ...e, color };
    });
  }
  /** When and how a palette comes in a scene; null when nothing of that had to be worked out. */
  arrival(s, at) {
    const over = this.optional(s.over, at);
    const easeArgs = this.easeArgs(s, at);
    const start = this.time(s.at, at);
    if (over === s.over && easeArgs === s.easeArgs && start === s.at)
      return null;
    return { ...over && { over }, ...easeArgs && { easeArgs }, ...start && { at: start } };
  }
  easeArgs({ easeArgs }, at) {
    return easeArgs && mapped(easeArgs, (v) => this.value(v, at));
  }
  // ---- values ----
  value(v, at) {
    if (v.kind === "expr")
      this.count(v.node, v.span);
    return evaluate(v, at.scope, at.random, this.report) ?? lost(v.span);
  }
  /** What is given to a part or a loop. A let is its value from here on, and has been used by that. */
  given(v, at, { copy }) {
    if (v.kind === "expr")
      this.count(v.node, v.span);
    else if (v.kind === "ident" && at.scope.given(v.name) === void 0 && at.scope.get(v.name) !== void 0)
      this.taken.add(v.name);
    return evaluateGiven(v, at.scope, at.random, this.report, copy ?? "") ?? lost(v.span);
  }
  /** Counts the work a calculation is, and the names in it as used. Of one that is in many copies the names are looked up once. */
  count(node2, span) {
    let size2 = this.sizes.get(node2);
    if (size2 === void 0)
      this.sizes.set(node2, size2 = namesIn3(node2, this.taken));
    this.effort(size2, span);
  }
  optional(v, at) {
    return v && this.value(v, at);
  }
  time(t, at) {
    if (t?.base.kind === "expr")
      this.count(t.base.node, t.span);
    for (const { value: value2 } of t?.offsets ?? [])
      if (value2.kind === "expr")
        this.count(value2.node, t.span);
    return t && (evaluateTime(t, at.scope, at.random, this.report) ?? { base: lost(t.base.span), offsets: [], span: t.span });
  }
  chain(c, at) {
    const start = mapped(c.start, (v) => this.value(v, at));
    const steps = mapped(c.steps, (step) => this.step(step, at));
    const every = this.optional(c.every, at);
    const times = this.optional(c.times, at);
    const when2 = this.time(c.at, at);
    if (start === c.start && steps === c.steps && every === c.every && times === c.times && when2 === c.at)
      return c;
    return { ...c, start, steps, ...every && { every }, ...times && { times }, ...when2 && { at: when2 } };
  }
  step(step, at) {
    if ("hold" in step) {
      const hold2 = this.value(step.hold, at);
      return hold2 === step.hold ? step : { ...step, hold: hold2 };
    }
    const values = mapped(step.values, (v) => this.value(v, at));
    const over = this.optional(step.over, at);
    const easeArgs = this.easeArgs(step, at);
    const ease = this.easing(step, at);
    if (values === step.values && over === step.over && easeArgs === step.easeArgs && ease === void 0)
      return step;
    return { ...step, values, ...over && { over }, ...easeArgs && { easeArgs }, ...ease };
  }
  /** What a loop or a part gives for the name of a step's easing, when that is not one of the language's own. */
  easing({ ease, easeArgs, easeSpan, span }, at) {
    if (ease === void 0 || easeArgs !== void 0 || Object.hasOwn(EASINGS, ease))
      return void 0;
    const given = at.scope.given(ease);
    return given?.kind === "ident" ? { ease: given.name, easeSpan: standing(given.span, easeSpan ?? span) } : void 0;
  }
};
function expand(ast, includes, main) {
  if (ast.live !== true)
    return { ast, diagnostics: [], stopped: false };
  const findings = new Findings(main);
  try {
    const made2 = new Expansion(ast, main, includes, findings).run();
    return { ast: made2, diagnostics: findings.list(made2.copies), stopped: false };
  } catch (e) {
    if (!(e instanceof Stop))
      throw e;
    return { ast: { kind: "file", body: [] }, diagnostics: findings.list(), stopped: true };
  }
}

// packages/lang/dist/timeline/spline.js
var SAMPLES = 32;
function arcSpline(through) {
  const knots = through.filter((p, i) => i === 0 || p.some((v, axis) => v !== through[i - 1][axis]));
  const first2 = knots[0];
  if (knots.length === 1)
    return { at: [0, 1], points: [[...first2], [...first2]] };
  const mirror = (a, b) => a.map((v, axis) => 2 * v - b[axis]);
  const last = knots.length - 1;
  const all = [mirror(first2, knots[1]), ...knots, mirror(knots[last], knots[last - 1])];
  const points = [[...first2]];
  for (let i = 0; i < last; i++) {
    const at2 = between3(all[i], all[i + 1], all[i + 2], all[i + 3]);
    for (let s = 1; s < SAMPLES; s++)
      points.push(at2(s / SAMPLES));
    points.push([...knots[i + 1]]);
  }
  const lengths = [0];
  for (let i = 1; i < points.length; i++)
    lengths.push(lengths[i - 1] + apart2(points[i - 1], points[i]));
  const whole = lengths[lengths.length - 1];
  const at = lengths.map((l) => l / whole);
  at[at.length - 1] = 1;
  return { at, points };
}
function apart2(a, b) {
  let sum = 0;
  for (let axis = 0; axis < a.length; axis++)
    sum += (a[axis] - b[axis]) ** 2;
  return Math.sqrt(sum);
}
function between3(a, b, c, d) {
  const t1 = Math.sqrt(apart2(a, b));
  const t2 = t1 + Math.sqrt(apart2(b, c));
  const t3 = t2 + Math.sqrt(apart2(c, d));
  return (u) => {
    const t = t1 + u * (t2 - t1);
    const mix2 = (p, q, from, to) => p + (q - p) * (t - from) / (to - from);
    return b.map((_, axis) => {
      const bc = mix2(b[axis], c[axis], t1, t2);
      return mix2(mix2(mix2(a[axis], b[axis], 0, t1), bc, 0, t2), mix2(bc, mix2(c[axis], d[axis], t2, t3), t1, t3), t1, t2);
    });
  };
}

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
      return `"${sumText(v)}"`;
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
    case "mix":
      return "a mixed colour";
    case "expr":
    case "lost":
      return "a calculation";
  }
}
var Values2 = class extends Declarations {
  /** Lets already reported as defined in terms of themselves. */
  circular = /* @__PURE__ */ new Set();
  /** The palette names that do not mean the same all the time where a colour is read now. A colour made of one of them keeps the name. */
  changing = /* @__PURE__ */ new Set();
  // ---- values ----
  /**
   * Follows a name through the lets to the value it stands for. A name that is
   * not a let comes back as it is, for the caller to read as a colour, a mark
   * or a word. `undefined`, with a report, for a let defined in terms of itself;
   * and for a value that is lost, which has its report already.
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
    return v.kind === "lost" ? void 0 : v;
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
    let sum = 0;
    for (const part of partsOf(v)) {
      const n = convert(part.value, part.unit, kind, { width: this.width, height: this.height });
      if (n === void 0) {
        this.report("E204", value2.span, `${what2} takes ${describeKind(kind)}, not "${part.unit}"`);
        return void 0;
      }
      if (v.more === void 0)
        return n;
      sum += n;
    }
    return tidy2(sum);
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
      this.report("E204", value2.span, `${what2} is a string in quotes, not ${describeValue(v)}${v.kind === "num" ? ': to make a text of a number, join it to one, as in ("" + 3)' : ""}`);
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
    const exact = d.trim() !== "" && span.written === void 0 && span.endCol - span.col - 2 === d.length;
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
    } else if (v.kind === "mix") {
      const parts = [];
      for (const c of v.of) {
        const color = this.color(c, what2);
        if (color === void 0)
          return void 0;
        parts.push(color);
      }
      const [a, b] = parts;
      if (b === void 0)
        return Array.isArray(a) ? [a[0], a[1], a[2], a[3] * v.alpha] : { ...a, alpha: a.alpha * v.alpha };
      if (!Array.isArray(a) || !Array.isArray(b))
        return { mix: [a, b], t: v.t, alpha: v.alpha };
      const mixed = mixColor(a, b, v.t);
      return [mixed[0], mixed[1], mixed[2], mixed[3] * v.alpha];
    } else if (v.kind === "ident") {
      const rec = this.palette.get(v.name);
      if (rec !== void 0) {
        rec.used = true;
        const color = this.paletteColor(rec);
        if (color === void 0)
          return void 0;
        return this.changing.has(v.name) ? { name: v.name, alpha: 1 } : copyColor(color);
      }
      const named2 = namedColor(v.name);
      if (named2 !== void 0)
        return named2;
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
  /** The piece's palette as the timeline has it. */
  colors() {
    const out = {};
    for (const [name2, rec] of this.palette)
      if (rec.color !== void 0)
        put(out, name2, copyColor(rec.color));
    return out;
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
  property(p, place3) {
    const found = findProperty(p.name, place3);
    if (typeof found !== "string")
      return found;
    if (found === "unknown") {
      const turn3 = TURNS.get(p.name.toLowerCase());
      if (turn3 !== void 0)
        this.report("E202", p.nameSpan, `unknown property "${p.name}": ${turn3.message}`, { suggestion: turn3.suggestion });
      else {
        const drawn2 = place3 === "scene" || place3 === "group" ? ELEMENTS.keys() : [];
        this.misspelt("E202", p.nameSpan, `unknown property "${p.name}"`, p.name, [...propertiesOf(place3), ...PROPERTY_NAMES, ...drawn2]);
      }
      return void 0;
    }
    const spec = PROPERTIES2.find((s) => s.name === p.name);
    let message;
    if (spec.scope !== "element") {
      message = `"${p.name}" belongs to the ${spec.scope}, not to an element: write it in the scene or at the top level`;
    } else if (place3 === "scene") {
      message = `"${p.name}" is a property of an element: write it indented under the element it belongs to`;
    } else {
      const takers = [...new Set(PROPERTIES2.filter((s) => s.name === p.name).flatMap((s) => s.elements))];
      message = `"${p.name}" does not apply to ${place3 === "image" || place3 === "ellipse" ? "an" : "a"} ${place3}: it applies to ${takers.join(", ")}`;
      if (p.name === "flat" && place3 === "panel")
        message = 'a panel is always flat: its children are one picture, and "flat on" is for a group';
      if (p.name === "fill" && place3 === "text")
        message += '; the colour of a text is "color"';
      if (p.name === "color" && place3 !== "group" && place3 !== "image")
        message += '; the colour of a shape is "fill"';
    }
    this.report("E212", p.nameSpan, message);
    return void 0;
  }
  /** Checks how many values a property was given. */
  count(spec, values) {
    if (values.some((v) => v.kind === "lost"))
      return false;
    const most2 = spec.slots.length;
    if (values.length >= spec.min && values.length <= most2)
      return true;
    const takes = `"${spec.name}" takes ${spec.usage}`;
    if (values.length > most2)
      this.report("E110", values[most2].span, `${takes}: this value is one too many`);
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
function nearOf(block, kind, line) {
  const last = block.last[kind];
  return { kind, before: last?.line === line ? last.before : last };
}
function noted(block, kind, own2) {
  const last = block.last[kind];
  if (last?.line === own2.line) {
    last.t0 = Math.min(last.t0, own2.t0);
    last.t1 = Math.max(last.t1, own2.t1);
    last.sound &&= own2.sound;
    last.open ??= own2.open;
    return;
  }
  if (last !== void 0)
    last.before = void 0;
  own2.before = last;
  block.last[kind] = own2;
}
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
    const frames2 = this.time(s.offset, { t0: 0, t1: 0, start: 0, end: 0, scene: null, kind: "piece", sound: false, last: {} }, "the tempo's offset");
    this.plain = false;
    if (frames2 !== void 0)
      this.tempo.offset = tidy2(frames2 / this.fps);
  }
  piece() {
    return { t0: 0, t1: this.t1, start: 0, end: this.end, scene: null, kind: "piece", sound: this.end > 0, last: {} };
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
  /** The block a statement is in, in a message. Only a group has elements in it. */
  around(block, kind) {
    return kind === "element" && block.kind === "element" ? "the group it is in" : this.where(block);
  }
  /**
   * Reports what starts at the end of something that has none of its own, so
   * that nothing is left of the block for it. Says whether it did.
   */
  waitsForEver(at, t, block, { kind, before: before2 }) {
    if (at?.base.kind !== "beside" || at.base.edge !== "end" || before2?.open === void 0 || !block.sound || round(t) < block.end)
      return false;
    this.report("E308", at.span, `">" is the end of the ${kind} on ${lineOf2(before2.line, at.span)}, which ${kind === "element" ? "is there" : "goes on"} until ${this.around(block, kind)} ends: give that one ${before2.open}`);
    return true;
  }
  /** `<` or `>`: the start or the end of the statement before. */
  beside(base, block, what2, near) {
    const sign = base.edge === "start" ? "<" : ">";
    if (near === void 0)
      this.report("E308", base.span, `"${sign}" is the ${base.edge} of the element or the animation before, and has no meaning in ${what2}`);
    else if (near.before === void 0) {
      this.report("E308", base.span, `there is no ${near.kind} before this one in ${this.around(block, near.kind)}, and "<" and ">" are the start and the end of that`);
    } else if (near.before.sound)
      return base.edge === "start" ? near.before.t0 : near.before.t1;
    return void 0;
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
    let sum = 0;
    for (const part of partsOf(v)) {
      const d = this.partFrames(part.value, part.unit, what2, at);
      if (d === void 0 || v.more === void 0)
        return d;
      sum += d;
    }
    return tidy2(sum);
  }
  partFrames(value2, unit, what2, at) {
    let d = durationFrames(value2, unit, { fps: this.fps, tempo: this.tempo });
    if (d === "tempo") {
      this.needTempo(at);
      d = durationFrames(value2, unit, { fps: this.fps, tempo: this.tempo });
    }
    if (typeof d !== "number") {
      this.report("E204", at, `${what2} is a time: write it in s, ms, f, b or bar${unit === "" ? "" : `, not "${unit}"`}`);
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
  /**
   * The absolute frame of a point in time written in `block`. May be fractional, and may lie outside the block: the caller
   * decides what that means. `near` is for a statement that can count from the one before it.
   */
  time(expr, block, what2, near) {
    let t = expr.base.kind === "beside" ? this.beside(expr.base, block, what2, near) : this.timeBase(expr.base, block, what2, expr.base.span);
    if (t === void 0)
      return void 0;
    for (const { sign, value: value2 } of expr.offsets) {
      const d = this.duration(value2, "the amount a time is moved by");
      if (d === void 0)
        return void 0;
      t += sign === "-" ? -d : d;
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
    if (base.kind !== "ident")
      return void 0;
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
  /** `NAME.start` or `NAME.end`: an edge of a scene. `scene` names the enclosing one, and `next` the one after it. */
  sceneEdge(name2, span, block) {
    const parts = name2.split(".");
    const sceneName = parts[0];
    const edge = parts[1];
    if (parts.length !== 2 || edge !== "start" && edge !== "end") {
      const near = parts.length === 2 ? suggest(edge ?? "", ["start", "end"]) : void 0;
      this.report("E205", span, `"${name2}" is not a time: an edge of a scene is written SCENE.start or SCENE.end`, correction(span, near && { suggestion: `${sceneName}.${near.suggestion}`, safe: near.safe }));
      return void 0;
    }
    const named2 = this.sceneByName.get(sceneName);
    const rec = sceneName === "scene" && block.scene !== null ? block.scene : sceneName === "next" ? named2 ?? block.scene?.next : named2;
    if (rec !== void 0 && !this.plain)
      return edge === "start" ? rec.t0 : rec.t1;
    if (this.plain) {
      this.report("E205", span, "the tempo's offset is a plain time: scenes are placed after it, and may depend on it");
      return void 0;
    }
    const message = sceneName === "scene" ? '"scene" means the enclosing scene, and there is none here' : sceneName !== "next" ? `unknown scene "${sceneName}"` : block.scene === null ? '"next" means the scene after the enclosing one, and there is none here' : `there is no scene after "${block.scene.info.name}"`;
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
          rec.frame = tidy2(t);
      }
    }
    return rec.frame;
  }
};

// packages/lang/dist/compile/motion.js
var MAX_KEYS = 1e4;
var MAX_ALL_KEYS = 5e5;
var same2 = (a, b) => a === b || typeof a === "object" && typeof b === "object" && sameColor(a, b);
function copyEase(e) {
  switch (e.kind) {
    case "bezier":
      return { kind: "bezier", p: [e.p[0], e.p[1], e.p[2], e.p[3]] };
    case "spring":
      return { kind: "spring", mass: e.mass, stiffness: e.stiffness, damping: e.damping };
    case "fn":
      return { kind: "fn", name: e.name };
    case "steps":
      return { kind: "steps", n: e.n };
    case "hold":
      return { kind: "hold" };
  }
}
var copyTrack = ({ keys, curve, moves }) => ({
  keys: keys.map((k) => ({ ...k, ...k.ease && { ease: copyEase(k.ease) } })),
  ...curve && { curve: { at: [...curve.at], v: [...curve.v] } },
  ...moves && { moves: moves.map((m) => ({ ...m })) }
});
var hold = () => ({ kind: "hold" });
function jump(keys, f, v) {
  for (let i = keys.length - 1; i >= 0 && keys[i].f > f; i--)
    keys[i].f = f;
  for (let last = keys[keys.length - 1]; last !== void 0 && last.f === f; last = keys[keys.length - 1]) {
    const before2 = keys[keys.length - 2];
    const endsMove = before2 !== void 0 && before2.f < f && last.ease?.kind !== "hold";
    if (endsMove)
      break;
    keys.pop();
  }
  keys.push({ f, v, ease: hold() });
}
function write(keys, m, i) {
  const t0 = m.keys[0].f;
  const v = m.keys[0].v[i];
  const last = keys[keys.length - 1];
  const start = m.keys.length === 1 ? round(t0) : t0;
  if (last !== void 0 && !same2(last.v, v)) {
    const f = Math.min(round(t0), start);
    jump(keys, f, v);
    if (f < start)
      keys.push({ f: start, v, ease: hold() });
  } else if (last === void 0)
    keys.push({ f: start, v });
  else if (start > last.f + EPS)
    keys.push({ f: start, v, ease: hold() });
  for (let at = 1; at < m.keys.length; at++) {
    const k = m.keys[at];
    if (k.again !== void 0) {
      startOver(keys, k.f, k.v[i], k.again === "on");
      continue;
    }
    const f = Math.max(k.f, keys[keys.length - 1].f);
    keys.push(k.ease === void 0 ? { f, v: k.v[i] } : { f, v: k.v[i], ease: copyEase(k.ease) });
  }
}
function startOver(keys, t, v, goesOn) {
  const end = keys[keys.length - 1];
  if (same2(end.v, v)) {
    if (t > end.f + EPS)
      keys.push({ f: t, v, ease: hold() });
    return;
  }
  const f = goesOn ? t : Math.min(round(t), t);
  for (let i = keys.length - 1; i >= 0 && keys[i].f > f; i--)
    keys[i].f = f;
  if (end.f < f)
    keys.push({ f, v: end.v, ease: hold() });
  keys.push({ f, v, ease: hold() });
  if (f < t)
    keys.push({ f: t, v, ease: hold() });
}
var piecesOf = (frames2) => Math.min(1e3, Math.max(16, Math.ceil(2 * frames2)));
function straightened(m) {
  const { at, points } = m.curve;
  const curves = m.tracks.map((_2, i) => ({ keys: [], curve: { at, v: points.map((p) => p[i]) } }));
  const pointAt = (along2) => curves.map((c) => tidy2(evalTrack({ ...c, keys: [{ f: 0, v: along2 }] }, 0, 0)));
  const keys = [{ f: m.keys[0].f, v: pointAt(m.keys[0].v[0]), ease: void 0, again: void 0 }];
  for (let i = 1; i < m.keys.length; i++) {
    const [a, b] = [m.keys[i - 1], m.keys[i]];
    if (b.again) {
      keys.push({ f: b.f, v: pointAt(b.v[0]), ease: void 0, again: b.again });
      continue;
    }
    const count = piecesOf(b.f - a.f);
    const way = { keys: [{ f: 0, v: a.v[0] }, { f: count, v: b.v[0], ...b.ease && { ease: b.ease } }] };
    for (let j = 1; j <= count; j++)
      keys.push({ f: tidy2(a.f + (b.f - a.f) * j / count), v: pointAt(evalTrack(way, j, 0)), ease: void 0, again: void 0 });
  }
  const { curve: _, ...rest } = m;
  return { ...rest, keys };
}
function lineThrough(places, extra) {
  const pixels = (part, parts) => extra[part - parts + extra.length] || 1;
  const { at, points } = arcSpline(places.map((place3) => place3.map((v, part) => v * pixels(part, place3.length))));
  return { at: at.map(tidy2), points: points.map((point) => point.map((v, part) => tidy2(v / pixels(part, point.length)))) };
}
var isNothing = ({ keys, curve }) => curve === void 0 ? keys.every(({ v }) => v === 0) : curve.v.every((v) => v === 0);
var isSeamless = (start, end, isAngle) => start.every((v, i) => same2(v, end[i]) || isAngle(i) && (end[i] - v) % 360 === 0);
var Motions = class extends Times {
  /** What the random numbers of the piece come from. */
  seed = 1;
  /** How many keys there are so far. */
  allKeys = 0;
  ease(step) {
    const name2 = step.ease ?? DEFAULT_EASE;
    if (step.easeArgs !== void 0)
      return this.easeFrom(name2, step.easeArgs, step.easeSpan);
    const spec = Object.hasOwn(EASINGS, name2) ? EASINGS[name2] : void 0;
    if (spec !== void 0)
      return spec;
    const span = step.easeSpan ?? step.span;
    const message = `unknown easing "${name2}"`;
    if (name2 === "spring")
      this.report("E203", span, message, correction(span, { suggestion: "spring.default", safe: true }));
    else if (name2 === "bezier" || name2 === "steps")
      this.report("E203", span, `"${name2}" needs its numbers: ${EASE_FUNCTIONS[name2]}`);
    else
      this.misspelt("E203", span, message, name2, Object.keys(EASINGS));
    return void 0;
  }
  /** An easing that is given numbers: `spring(0.36)`. */
  easeFrom(name2, args, at) {
    if (name2 !== "spring" && name2 !== "bezier" && name2 !== "steps") {
      if (Object.hasOwn(EASINGS, name2))
        this.report("E203", at, `"${name2}" takes nothing in brackets: only ${EASE_FUNCTIONS.spring}, ${EASE_FUNCTIONS.bezier} and ${EASE_FUNCTIONS.steps} do`);
      else
        this.misspelt("E203", at, `unknown easing "${name2}"`, name2, Object.keys(EASE_FUNCTIONS));
      return void 0;
    }
    const usage = EASE_FUNCTIONS[name2];
    const want = name2 === "bezier" ? 4 : 1;
    if (args.length !== want) {
      this.report("E110", at, `${usage} takes ${want === 1 ? "one number" : `${want} numbers`}, and there ${args.length === 0 ? "is none" : args.length === 1 ? "is one" : `are ${args.length}`} here`);
      return void 0;
    }
    const what2 = name2 === "spring" ? "the damping of a spring" : name2 === "steps" ? "the number of steps" : usage;
    const n = [];
    for (const arg of args) {
      const value2 = this.number(arg, "number", what2);
      if (value2 === void 0)
        return void 0;
      n.push(value2);
    }
    if (name2 === "spring") {
      if (n[0] >= 0.05 && n[0] <= 1)
        return { kind: "spring", mass: 1, stiffness: 100, damping: tidy2(20 * n[0]) };
      this.report("E209", args[0].span, "the damping of a spring is between 0.05 and 1: at 1 it does not overshoot");
    } else if (name2 === "steps") {
      if (Number.isInteger(n[0]) && n[0] >= 1)
        return { kind: "steps", n: n[0] };
      this.report("E209", args[0].span, "the number of steps is a whole number, 1 or more");
    } else {
      const wrong = [0, 2].find((i) => !(n[i] >= 0 && n[i] <= 1));
      if (wrong === void 0)
        return { kind: "bezier", p: [n[0], n[1], n[2], n[3]] };
      this.report("E209", args[wrong].span, `X1 and X2 of ${usage} are times, between 0 and 1`);
    }
    return void 0;
  }
  isPercent(value2) {
    const v = this.deref(value2);
    return v?.kind === "num" && partsOf(v).some(({ unit }) => unit === "%");
  }
  /**
   * A tuple of a place or a size inside a panel: all its numbers in pixels, and then, for each that can be a share of the
   * panel's box, the share. A percent is one there, and `(100% - 40px)` is both.
   */
  withShares(spec, many, values) {
    if (!this.count(spec, values))
      return void 0;
    const pixels = [];
    const shares2 = [];
    for (const [i, value2] of values.entries()) {
      const v = i < many ? this.deref(value2) : void 0;
      const parts = v?.kind === "num" ? partsOf(v) : [];
      const percent2 = parts.filter(({ unit }) => unit === "%");
      const n = this.number(percent2.length === 0 ? value2 : sumOf(parts.filter(({ unit }) => unit !== "%"), value2.span), spec.slots[i], `"${spec.name}"`);
      if (n === void 0)
        return void 0;
      const share = tidy2(percent2.reduce((sum, part) => sum + hundredth(part.value), 0));
      if (spec.range !== void 0 && spec.range[0] === 0 && n <= 0 && share <= 0 && n + share < 0) {
        this.report("E209", value2.span, `"${spec.name}" is ${spec.rangeText ?? "out of range"}`);
        return void 0;
      }
      pixels.push(n);
      if (i < many)
        shares2.push(share);
    }
    return [...pixels, ...shares2];
  }
  /** One tuple of a property that can change over time, as the numbers its tracks take. `origin` is added to a scene's `look`, and `shares` is how many of the values can be a share of a panel. */
  tuple(spec, values, origin2, shares2) {
    if (spec.name === "dof") {
      const [first2] = values;
      if (first2?.kind === "ident" && first2.name === "focus") {
        this.report("E110", first2.span, 'before "focus", "dof" takes how soft things far away are, as in "dof 40px focus card"');
        return void 0;
      }
      return this.count(spec, values) ? this.numbers(spec, values.slice(0, 1)) : void 0;
    }
    if (shares2 > 0)
      return this.withShares(spec, shares2, values);
    const lost2 = spec.shares === void 0 ? void 0 : values.find((value2, i) => spec.slots[i] === "length" && i < spec.shares.length && this.isPercent(value2));
    if (lost2 !== void 0) {
      this.report("E204", lost2.span, `"${spec.name}" takes pixels here: a percent is a share of the panel that an element is inside of, and this one is not inside a panel`);
      return void 0;
    }
    const out = this.numbers(spec, values);
    if (out === void 0)
      return void 0;
    if (spec.name === "scale" && out.length === 1)
      out.push(out[0]);
    if (origin2 !== void 0) {
      for (let i = 0; i < out.length; i++)
        out[i] = tidy2(out[i] + origin2[i]);
    }
    return out;
  }
  /**
   * Resolves one statement of a property that can change over time: its values,
   * its easings, and when each key falls. Notes it for the animation after it.
   */
  motion(p, spec, block, origin2) {
    const { panel } = block;
    const shares2 = panel === void 0 ? [] : spec.shares ?? [];
    return this.animation(p, block, {
      tuple: (values) => this.tuple(spec, values, origin2, shares2.length),
      tracks: (parts) => [...spec.tracks.slice(0, parts - shares2.length), ...shares2],
      isAngle: () => spec.slots[0] === "angle",
      smooth: () => true,
      ...panel !== void 0 && shares2.length > 0 && { extra: [panel.w, panel.h] }
    });
  }
  /** The same for whatever a reader can make points of. */
  animation(p, block, reader2) {
    const m = this.resolved(p, block, reader2);
    const { steps, at, every, loop, times } = p.chain;
    if (steps.length === 0 && at === void 0)
      return m;
    const last = steps[steps.length - 1];
    const open5 = (every !== void 0 || loop) && times === void 0 ? 'a "times"' : last !== void 0 && "values" in last && last.over === void 0 && every === void 0 ? 'an "over"' : void 0;
    noted(block, "animation", { t0: m?.t0 ?? 0, t1: m?.t1 ?? 0, line: p.span, sound: m !== void 0, open: open5, before: void 0 });
    return m;
  }
  resolved(p, block, reader2) {
    const { chain: chain2 } = p;
    if (this.allKeys > MAX_ALL_KEYS && (chain2.smooth || chain2.every !== void 0 || chain2.loop))
      return void 0;
    const start = reader2.tuple(chain2.start);
    if (start === void 0)
      return void 0;
    if (chain2.smooth && !reader2.smooth(start.length)) {
      this.report("E212", p.nameSpan, 'a "smooth" move is a line through places or numbers, and a colour has neither');
      return void 0;
    }
    if (chain2.steps.length === 0) {
      const t = chain2.at === void 0 ? block.t0 : this.begins(chain2.at, `"${p.name}"`, p.span, block);
      if (t === void 0)
        return void 0;
      const f = tidy2(t);
      return { stmt: p, name: p.name, tracks: reader2.tracks(start.length), keys: [{ f, v: start, ease: void 0, again: void 0 }], t0: f, t1: f, step: chain2.at !== void 0 };
    }
    const tuples = [start];
    for (const step of chain2.steps) {
      const t = "hold" in step ? tuples[tuples.length - 1] : reader2.tuple(step.values);
      if (t === void 0)
        return void 0;
      tuples.push(t);
    }
    const parts = start.length;
    const extra = reader2.extra ?? [];
    const odd = tuples.findIndex((t) => t.length !== parts);
    if (odd > 0) {
      this.report("E110", chain2.steps[odd - 1].span, `"${p.name}" starts with ${parts - extra.length} values, so every step needs ${parts - extra.length} too`);
      return void 0;
    }
    const eases = [];
    for (const step of chain2.steps) {
      const ease = "hold" in step ? hold() : this.ease(step);
      if (ease === void 0)
        return void 0;
      eases.push(ease);
    }
    let t0 = block.t0;
    if (chain2.at !== void 0) {
      const at = this.begins(chain2.at, `"${p.name}"`, p.span, block);
      if (at === void 0)
        return void 0;
      t0 = at;
    }
    const period = chain2.every && this.period(chain2.every, "what starts again does so after more than zero");
    if (chain2.every !== void 0 && period === void 0)
      return void 0;
    const from = chain2.smooth ? chain2.steps.length - 1 : 0;
    const lengths = [];
    let length = 0;
    for (let i = from; i < chain2.steps.length; i++) {
      const d = this.stepLength(chain2, i, t0 + length, block, period === void 0 ? void 0 : period - length);
      if (d === void 0)
        return void 0;
      lengths.push(d);
      length += d;
    }
    const curve = chain2.smooth ? lineThrough(tuples, extra) : void 0;
    const stops = curve === void 0 ? tuples : [start.map(() => 0), start.map(() => 1)];
    const runs = this.runs(p, t0, length, period, block);
    if (runs === void 0)
      return void 0;
    if ((runs.count > 1 || curve !== void 0) && !this.room(p.span, runs.count * stops.length, parts, (curve?.at.length ?? 0) * parts))
      return void 0;
    const keys = [];
    const again = runs.count > 1 && isSeamless(start, tuples[tuples.length - 1], (i) => reader2.isAngle(i)) ? "on" : "cut";
    for (let run2 = 0; run2 < runs.count; run2++) {
      let t = t0 + run2 * runs.period;
      keys.push({ f: tidy2(t), v: stops[0], ease: void 0, again: run2 === 0 ? void 0 : again });
      for (let i = 0; i < lengths.length; i++)
        keys.push({ f: tidy2(t += lengths[i]), v: stops[i + 1], ease: eases[from + i], again: void 0 });
    }
    const m = { stmt: p, name: p.name, tracks: reader2.tracks(parts), keys, t0: keys[0].f, t1: tidy2(runs.end), step: false };
    if (curve !== void 0)
      m.curve = curve;
    return m;
  }
  /** When an animation starts that has an `at`, or another `kind` of change. `line` is its own, which `<` and `>` count from. */
  begins(at, what2, line, block, kind = "animation") {
    const near = nearOf(block, kind, line);
    const t = this.time(at, block, '"at"', near);
    if (t === void 0)
      return void 0;
    if (block.sound && t <= block.t0 - SLACK) {
      this.report("E304", at.span, `${what2} cannot start before ${this.where(block)} does`);
      return void 0;
    }
    if (this.waitsForEver(at, t, block, near) || this.startsTooLate(what2, t, block, at.span))
      return void 0;
    return block.sound ? Math.max(t, block.t0) : t;
  }
  /** The duration after `every`. */
  period(every, zero) {
    const d = this.duration(every, '"every"');
    if (d === void 0 || d > 0)
      return d;
    this.report("E303", every.span, zero);
    return void 0;
  }
  /** How long one step of a chain takes that starts at `t`. `left` is what a chain with an `every` has left of that. */
  stepLength(chain2, i, t, block, left) {
    const step = chain2.steps[i];
    const given = "hold" in step ? step.hold : step.over;
    if (given !== void 0) {
      const d = this.duration(given, "hold" in step ? '"hold"' : '"over"');
      if (d === void 0 || d > 0)
        return d;
      this.report("E303", given.span, "hold" in step ? "a hold is longer than zero" : "a step takes longer than zero");
      return void 0;
    }
    if (i < chain2.steps.length - 1) {
      this.report("E303", step.span, 'this step needs "over": without it, it takes all the time that is left and the next step has none');
      return void 0;
    }
    if (chain2.loop) {
      this.report("E303", step.span, 'this step needs "over": what loops starts again when it is over, and without "over" it never is');
      return void 0;
    }
    const length = left ?? (block.sound ? block.t1 - t : 1);
    if (length > EPS)
      return length;
    this.report("E303", step.span, left === void 0 ? `no time is left in ${this.where(block)} for this step: give it "over", or start it earlier` : 'no time is left for this step before it all starts again: give it "over", or start again later');
    return void 0;
  }
  /** How often a chain of this length runs from `t0` on, how long it is from one start to the next, and when all of it is over. */
  runs({ chain: chain2, span }, t0, length, every, block) {
    if (every === void 0 && !chain2.loop)
      return { count: 1, period: 0, end: t0 + length };
    const period = every ?? length;
    if (length >= period + SLACK) {
      const frames2 = (n) => `${tidy2(n)}`;
      this.report("E303", chain2.every.span, `this takes ${frames2(length)} frames and starts again after ${frames2(period)}: give it less time, or let it start again later`);
      return void 0;
    }
    const times = chain2.times === void 0 ? Infinity : this.times(chain2.times);
    if (times === void 0)
      return void 0;
    const fit = block.sound ? Math.max(1, Math.ceil((block.t1 - t0 - EPS) / period)) : 1;
    const count = Math.min(times, fit);
    if (count * chain2.steps.length > MAX_KEYS) {
      this.report("E209", chain2.every?.span ?? span, `this runs ${count} times, which is more than ${MAX_KEYS} keys: let it start again less often, or say how often with "times"`);
      return void 0;
    }
    return { count, period, end: times < Infinity ? t0 + (times - 1) * period + length : block.sound ? block.t1 : t0 + length };
  }
  /** The number after `times`. */
  times(value2) {
    const n = this.number(value2, "number", '"times"');
    if (n === void 0 || Number.isInteger(n) && n >= 1)
      return n;
    this.report("E209", value2.span, '"times" is a whole number, 1 or more');
    return void 0;
  }
  /** Whether there is room for this many keys, each on so many tracks, and the points of a curve. Said once when there is not. */
  room(at, keys, tracks, points = 0) {
    const before2 = this.allKeys;
    this.allKeys += keys * tracks + points;
    if (this.allKeys <= MAX_ALL_KEYS)
      return true;
    if (before2 <= MAX_ALL_KEYS)
      this.report("E209", at, `the piece has more than ${MAX_ALL_KEYS} keys: what starts again and again, or is smooth, adds up in many copies, so do it less often or in fewer of them`);
    return false;
  }
  /**
   * What a `wiggle` or a `sway` adds, for each track that it moves. `place` is
   * where the statement is, which its way through the noise belongs to when it
   * has no seed of its own.
   */
  moveProp(s, home, block, place3) {
    this.findings.at(s.span, s.copy);
    const spec = this.property(s, home);
    const added = spec && this.addition(s, spec, block, place3);
    if (s.id !== void 0)
      this.statement(fullId(s.copy, s.id), s, added?.[0]?.[1].from ?? block.start, block.end, home);
    return added;
  }
  addition(s, spec, block, place3) {
    if (spec.tracks === null) {
      this.report("E212", s.nameSpan, `"${s.move}" adds to numbers that can change over time, and "${s.name}" has ${spec.painted ? "a colour in it" : "none"}`);
      return void 0;
    }
    if (isEffect(spec.name)) {
      this.report("E212", s.nameSpan, `"${s.move}" adds to a place, a size or another number of what is drawn, and "${s.name}" is an effect: give it steps, with "->"`);
      return void 0;
    }
    const { range: _, ...free } = spec;
    const shares2 = block.panel === void 0 ? [] : spec.shares ?? [];
    const amounts = spec.name === "dof" ? this.numbers({ ...free, usage: "R", slots: free.slots.slice(0, 1) }, s.amounts) : shares2.length > 0 ? this.withShares(free, shares2.length, s.amounts) : this.numbers(free, s.amounts);
    if (amounts === void 0)
      return void 0;
    const period = this.period(s.every, "one turn takes longer than zero");
    if (period === void 0)
      return void 0;
    const own2 = s.seed && this.number(s.seed, "number", "a seed");
    if (s.seed !== void 0 && own2 === void 0)
      return void 0;
    const from = s.at === void 0 ? block.t0 : this.begins(s.at, `this "${s.move}"`, s.span, block);
    if (from === void 0)
      return void 0;
    const together = spec.name === "scale" && amounts.length === 1;
    const seedOf2 = (track) => {
      if (s.move === "sway")
        return 0;
      return Math.floor(2 ** 31 * new Random(this.seed, `${own2 === void 0 ? place3 : `=${own2}`} ${together ? s.name : track}`).next());
    };
    const written2 = amounts.length - shares2.length;
    const moved = spec.tracks.map((track, i) => ({ track, amount: together ? amounts[0] : i < written2 ? amounts[i] : 0, seed: seedOf2(track) }));
    shares2.forEach((track, i) => moved.push({ ...moved[i], track, amount: amounts[written2 + i] }));
    return moved.flatMap(({ track, amount, seed }) => amount === 0 ? [] : [[track, { kind: s.move, amount, period: tidy2(period), from: tidy2(from), seed }]]);
  }
  /**
   * Whether a property that is fixed for the whole element is written as one: with one value, and once under its
   * header. `fixed` is where the first of each name is.
   */
  isFixed(p, fixed) {
    if (p.chain.steps.length > 0 || p.chain.at !== void 0) {
      this.report("E212", p.nameSpan, `"${p.name}" is fixed for the whole element: it cannot change over time`);
      return false;
    }
    const first2 = fixed.get(p.name);
    if (first2 !== void 0) {
      this.report("E305", p.span, `"${p.name}" is already set on ${lineOf2(first2.span, p.span)}`);
      return false;
    }
    fixed.set(p.name, p);
    return true;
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
        this.report("E305", second.stmt.span, `"${m.name}" is already set for this time, on ${lineOf2(first2.stmt.span, second.stmt.span)}: two statements on one property cannot overlap`);
        continue;
      }
      kept.push(m);
    }
    return kept;
  }
  /**
   * The tracks that the statements of a block make, given in `rows`: those on
   * one property each. On each track the first statement's start value holds from before its first
   * key, as `evalTrack` has it; every later statement holds the value before it
   * until its own start (see `write`). A step (a still value with `at`) that
   * opens a track starts from the value at rest, and so does a track that the
   * first statement leaves out: the Z that only a later `pos` has must not show
   * before that one starts.
   */
  keysOf(rows, block, atRest) {
    const built = /* @__PURE__ */ new Map();
    for (const row of rows)
      this.writeRow(built, row.length === 1 ? row : this.inOrder(row), block, atRest);
    for (const { keys } of built.values())
      if (keys[0].ease !== void 0)
        delete keys[0].ease;
    return built;
  }
  writeRow(built, row, block, atRest) {
    row.forEach((one, nth) => {
      let m = one;
      if (m.curve !== void 0 && row.length > 1) {
        const pieces = m.keys.reduce((sum, k, i) => sum + (i === 0 || k.again ? 1 : piecesOf(k.f - m.keys[i - 1].f)), 0);
        if (!this.room(m.stmt.span, pieces, m.tracks.length))
          return;
        m = straightened(m);
      }
      m.tracks.forEach((name2, i) => {
        let track = built.get(name2);
        if (track === void 0)
          built.set(name2, track = { keys: [] });
        if (m.curve !== void 0)
          track.curve = { at: [...m.curve.at], v: m.curve.points.map((point) => point[i]) };
        if (track.keys.length === 0 && (m.step || nth > 0) && round(m.t0) > block.start)
          track.keys.push({ f: block.start, v: atRest(name2) });
        write(track.keys, m, i);
      });
    });
  }
  /**
   * The tracks of `names` that the statements of a block make, in that order.
   *
   * What is `added` goes on top. Where no statement says anything of a track,
   * it is added to `under`: the value at rest, unless the caller has more.
   */
  tracksOf(motions, names, block, atRest, added = [], under = (track) => ({ keys: [{ f: block.start, v: atRest(track) }] })) {
    const rows = [];
    for (const m of motions) {
      if (!names.includes(m.tracks[0]))
        continue;
      const row = rows.find(([first2]) => first2.name === m.name);
      if (row === void 0)
        rows.push([m]);
      else
        row.push(m);
    }
    const built = this.keysOf(rows, block, atRest);
    const tracks = {};
    for (const name2 of names) {
      const own2 = built.get(name2);
      if (own2 !== void 0 && !(SHARE_TRACKS.has(name2) && isNothing(own2)))
        tracks[name2] = own2;
      if (added.length === 0)
        continue;
      const more = added.flatMap((one) => one.filter(([track2]) => track2 === name2).map(([, move]) => move));
      if (more.length === 0)
        continue;
      const track = tracks[name2] ??= under(name2);
      track.moves = [...track.moves ?? [], ...more];
    }
    return tracks;
  }
};

// packages/lang/dist/compile/paints.js
var WHITE = [1, 1, 1, 1];
var PAINTED = ["fill", "color", "stroke"];
var isPaintTrack = (track) => /^(fill|stroke)/.test(track);
function tracksOfPaint({ tracks, colors }, paint3) {
  const own2 = (all) => Object.fromEntries(Object.entries(all).filter(([name2]) => name2.startsWith(paint3)));
  return { tracks: own2(tracks), colors: own2(colors) };
}
var LINE2 = { dash: null, cap: "butt", join: "miter", taper: null };
var LETTER_LINE = { cap: "round", join: "round" };
function partsOf2(look2) {
  if ("stroke" in look2)
    return look2.stroke && { kind: "stroke", colors: 1, points: [["stroke", look2.stroke.color], ["strokeWidth", look2.stroke.width]] };
  const { fill } = look2;
  if (fill === null)
    return null;
  if (fill.kind === "solid")
    return { kind: "solid", colors: 1, points: [["fill", fill.color]] };
  return {
    kind: fill.kind,
    colors: fill.stops.length,
    points: [
      ...Object.entries(fill.values).map(([name2, v]) => [`fill.${name2}`, v]),
      ...fill.stops.map((s, i) => [`fill.at.${i}`, s.at]),
      ...fill.stops.map((s, i) => [`fill.${i}`, s.color])
    ]
  };
}
function lookOf2(like, part) {
  const number2 = (name2) => part.get(name2);
  const color = (name2) => part.get(name2);
  if ("stroke" in like)
    return { stroke: { color: color("stroke"), width: number2("strokeWidth") } };
  const fill = like.fill;
  if (fill.kind === "solid")
    return { fill: { kind: "solid", color: color("fill") } };
  return {
    fill: {
      kind: fill.kind,
      stops: fill.stops.map((_, i) => ({ at: number2(`fill.at.${i}`), color: color(`fill.${i}`) })),
      values: Object.fromEntries(Object.keys(fill.values).map((name2) => [name2, number2(`fill.${name2}`)]))
    }
  };
}
function before(track, first2, under, isEmpty) {
  if (track === "strokeWidth")
    return under?.stroke?.width ?? 0;
  if (track === "stroke")
    return under?.stroke?.color ?? first2;
  if (track === "fill" && under?.fill?.kind === "solid")
    return under.fill.color;
  if (typeof first2 === "number")
    return first2;
  if (isEmpty)
    return Array.isArray(first2) ? [first2[0], first2[1], first2[2], 0] : { ...first2, alpha: 0 };
  return WHITE;
}
var GRADIENT_TOO = (name2) => `whose colours are all the same, as in ${name2}(red, red)`;
function unlike(from, to) {
  if (from.kind === "solid")
    return `a colour cannot turn into a gradient: write it as one ${GRADIENT_TOO(to.kind)}`;
  if (to.kind === "solid")
    return `a gradient cannot turn into a colour: write the colour as a gradient too, ${GRADIENT_TOO(from.kind)}`;
  if (from.kind !== to.kind)
    return `${from.kind}() cannot turn into ${to.kind}(): both ends of a move are the same kind of paint`;
  return `a gradient of ${from.colors} colours cannot turn into one of ${to.colors}: both ends of a move have as many, and one can be there twice`;
}
function unlikeLines(first2, own2, line) {
  const what2 = ({ kind }) => kind === "solid" ? "a colour" : "a gradient";
  if (first2.kind === "solid" || own2.kind === "solid") {
    return `this is ${what2(own2)}, and the fill on ${line} is ${what2(first2)}: write the colour as a gradient too, ${GRADIENT_TOO(first2.kind === "solid" ? own2.kind : first2.kind)}`;
  }
  if (first2.kind !== own2.kind)
    return `this is a ${own2.kind}(), and the fill on ${line} is a ${first2.kind}(): a fill that changes is one kind of paint all the time`;
  return `this gradient has ${own2.colors} colours, and the one on ${line} has ${first2.colors}: a gradient that changes has as many all the time, and one can be there twice`;
}
var INSTEAD_OF_NONE = {
  fill: '"none" has no colour that could change: for something that cannot be seen yet, write a colour without any of its own, as in alpha(red, 0%)',
  stroke: '"none" has nothing that could change: for a stroke that is not there yet, write a width of 0px'
};
var Paints = class extends Motions {
  // ---- what is written ----
  /** A paint: a solid colour, a gradient, or `null` for `none`. */
  paint(value2, what2) {
    if (isNone(value2))
      return null;
    const v = this.deref(value2);
    if (v === void 0)
      return void 0;
    if (isNone(v))
      return null;
    if (v.kind === "paint")
      return this.gradient(v);
    const color = this.colorOf(v, value2.span, what2);
    return color === void 0 ? void 0 : { kind: "solid", color };
  }
  gradient(v) {
    const { paint: paint3 } = v;
    const known = GRADIENTS[paint3];
    const values = {};
    for (const name2 in known)
      values[name2] = known[name2].default;
    if (v.angle !== void 0)
      values.angle = v.angle;
    let written2 = v.stops;
    const last = written2[written2.length - 1];
    if (paint3 === "linear" && v.angle === void 0 && last.kind === "ident" && !v.places?.[written2.length - 1] && this.deref(last)?.kind === "num") {
      const angle = this.number(last, "angle", "the angle of linear()");
      if (angle === void 0)
        return void 0;
      values.angle = angle;
      written2 = written2.slice(0, -1);
    }
    if (written2.length < 2) {
      this.report("E110", v.span, fewColours(paint3));
      return void 0;
    }
    const colors = [];
    for (const stop of written2) {
      const color = this.color(stop, `a stop of ${paint3}()`);
      if (color === void 0)
        return void 0;
      colors.push(color);
    }
    const places = this.places(written2.map((_, i) => v.places?.[i] ?? null));
    if (places === void 0)
      return void 0;
    for (const { name: name2, nameSpan, value: value2 } of v.values ?? []) {
      if (!Object.hasOwn(known, name2)) {
        this.misspelt("E201", nameSpan, `${paint3}() has no "${name2}": it has ${Object.keys(known).join(", ")}`, name2, Object.keys(known));
        return void 0;
      }
      const { kind, range: [least2, most2] } = known[name2];
      const n = this.number(value2, kind, `"${name2}" of ${paint3}()`);
      if (n === void 0)
        return void 0;
      if (n < least2 || n > most2) {
        const shown = (limit) => kind === "percent" ? `${limit * 100}%` : `${limit}`;
        this.report("E209", value2.span, `"${name2}" of ${paint3}() is ${n < 0 && least2 === 0 ? "zero or more" : `between ${shown(least2)} and ${shown(most2)}`}`);
        return void 0;
      }
      values[name2] = n;
    }
    return { kind: paint3, stops: colors.map((color, i) => ({ at: places[i], color })), values };
  }
  /** Where the stops of a gradient are, from 0 to 1. The first and the last are at its ends, and any others evenly between those that say, when they do not say it themselves. */
  places(written2) {
    const last = written2.length - 1;
    const at = [];
    let known = 0;
    const percent2 = (v) => `${Number((v * 100).toFixed(3))}%`;
    for (const place3 of written2) {
      if (place3 === null) {
        at.push(void 0);
        continue;
      }
      const n = this.number(place3, "percent", "the place of a stop");
      if (n === void 0)
        return void 0;
      if (n < 0 || n > 1) {
        this.report("E209", place3.span, "a stop is between 0% and 100% of the way");
        return void 0;
      }
      if (n < known) {
        this.report("E209", place3.span, `the stops of a gradient go from its start to its end, and ${percent2(n)} is before the ${percent2(known)} of the stop before it`);
        return void 0;
      }
      known = n;
      at.push(n);
    }
    at[0] ??= 0;
    at[last] ??= 1;
    for (let i = 1, from = 0; i <= last; i++) {
      if (at[i] === void 0)
        continue;
      for (let j = from + 1; j < i; j++)
        at[j] = tidy2(at[from] + (at[i] - at[from]) * (j - from) / (i - from));
      from = i;
    }
    return at;
  }
  /** What the values of a painted property come to. The colour of a text is a fill too: that of its letters. */
  look(spec, values) {
    const { name: name2 } = spec;
    if (name2 === "stroke" && values.length === 1 && isNone(values[0]))
      return { stroke: null };
    if (!this.count(spec, values))
      return void 0;
    if (name2 === "fill" || name2 === "bg") {
      const fill = this.paint(values[0], `"${name2}"`);
      return fill === void 0 ? void 0 : { fill };
    }
    const color = this.color(values[0], name2 === "color" ? '"color"' : `the colour of "${name2}"`);
    if (color === void 0)
      return void 0;
    if (name2 === "color")
      return { fill: { kind: "solid", color } };
    const width = this.number(values[1], "length", 'the width of "stroke"');
    if (width === void 0)
      return void 0;
    if (width >= 0)
      return { stroke: { color, width } };
    this.report("E209", values[1].span, "the width of a stroke cannot be negative");
    return void 0;
  }
  // ---- what changes ----
  /** One statement on something painted that changes, by itself or together with others. */
  painted(p, spec, block) {
    let first2;
    let end;
    const motion = this.animation(p, block, {
      tuple: (values) => {
        const look2 = this.look(spec, values);
        if (look2 === void 0)
          return void 0;
        const parts = partsOf2(look2);
        if (parts === null) {
          this.report("E212", values[0].span, INSTEAD_OF_NONE[Object.keys(look2)[0]]);
          return void 0;
        }
        if (end !== void 0 && (end.parts.kind !== parts.kind || end.parts.colors !== parts.colors)) {
          this.report("E215", end.span, unlike(end.parts, parts));
          return void 0;
        }
        first2 ??= { look: look2, parts };
        end = { parts, span: values[0].span };
        return parts.points.map(([, point]) => point);
      },
      tracks: () => first2.parts.points.map(([track]) => track),
      isAngle: (part) => first2.parts.points[part][0] === "fill.angle",
      smooth: () => false
    });
    return motion && { motion, ...first2 };
  }
  /**
   * Puts the statements on one painted property on its layer: what changes as
   * tracks, and everything as it is at first. `under` is what is seen until then.
   */
  paintLayer(layer, all, block, under) {
    const isEmpty = layer.fill === null;
    const [first2, ...others] = all;
    if (first2 === void 0)
      return;
    const alike = others.filter(({ motion: { stmt }, parts }) => {
      if (parts.kind === first2.parts.kind && parts.colors === first2.parts.colors)
        return true;
      this.findings.at(stmt.span, stmt.copy);
      this.report("E215", stmt.chain.start[0].span, unlikeLines(first2.parts, parts, lineOf2(first2.motion.stmt.span, stmt.span)));
      return false;
    });
    const kept = [first2, ...alike];
    const earliest = new Map(kept.reduce((a, b) => b.motion.t0 < a.motion.t0 ? b : a).parts.points);
    const keys = this.keysOf([kept.map(({ motion }) => motion)], block, (track) => before(track, earliest.get(track), under, isEmpty));
    const start = /* @__PURE__ */ new Map();
    for (const [track, { keys: own2 }] of keys) {
      start.set(track, own2[0].v);
      if (own2.every(({ v }) => same2(v, own2[0].v)))
        continue;
      if (typeof own2[0].v === "number")
        layer.tracks[track] = { keys: own2 };
      else
        layer.colors[track] = { keys: colorKeys(own2) };
    }
    this.lay(layer, lookOf2(first2.look, start));
  }
  /** Puts a look on a layer. */
  lay(layer, look2) {
    if ("stroke" in look2)
      layer.stroke = look2.stroke && { ...look2.stroke, ...LINE2 };
    else
      layer.fill = look2.fill;
  }
};
var colorKeys = (keys) => keys.map(({ f, v, ease }) => ease === void 0 ? { f, c: v } : { f, c: v, ease });

// packages/lang/dist/compile/effect-lines.js
var ofColours = (n) => n === 0 ? "without a colour of its own" : n === 1 ? "with a colour of its own" : `of ${n} colours`;
var AS_MANY = (a, b) => a === 0 || b === 0 ? "give both a colour, or neither" : "both have as many, and one can be there twice";
var Effects = class extends Paints {
  /** Reads one line about an effect, and puts it with the others about it in `all`. */
  effectLine(p, spec, kind, block, all) {
    let lines = all.get(kind);
    if (lines === void 0)
      all.set(kind, lines = { motions: [], none: null });
    const { start, steps, at } = p.chain;
    const [first2] = lines.motions;
    const before2 = lines.none ?? first2?.stmt;
    const none = [start, ...steps.map((step) => "hold" in step ? [] : step.values)].find((values) => values.length === 1 && isNone(values[0]));
    if (none !== void 0) {
      if (steps.length > 0 || at !== void 0)
        this.report("E212", none[0].span, `"${kind} none" is for the whole element: for one that comes or goes, write "${kind} ${EFFECTS[kind].nothing}" where there is none, or give the line that has it an "at"`);
      else if (before2 !== void 0)
        this.report("E305", p.span, `"${kind}" is already set on ${lineOf2(before2.span, p.span)}`);
      else
        lines.none = p;
      return void 0;
    }
    if (lines.none !== null) {
      this.report("E305", p.span, `"${kind}" is already set on ${lineOf2(lines.none.span, p.span)}`);
      return void 0;
    }
    const m = this.effectMotion(p, spec, kind, block);
    if (m !== void 0)
      lines.motions.push(m);
    return m;
  }
  /** The same for a line that has the effect: its numbers, and behind them its colours. */
  effectMotion(p, spec, kind, block) {
    const { slots } = EFFECTS[kind];
    const numbers = slots.filter((slot) => slot.kind !== "color");
    let end;
    return this.animation(p, block, {
      tuple: (values) => {
        const read2 = this.effectTuple(spec, kind, values);
        if (read2 === void 0)
          return void 0;
        const [from, to] = [end?.colors, read2.colors.length];
        if (from !== void 0 && from !== to) {
          this.report("E215", end.span, `a "${kind}" ${ofColours(from)} cannot turn into one ${ofColours(to)}: ${AS_MANY(from, to)}`);
          return void 0;
        }
        end = { colors: to, span: values[0].span };
        return [...read2.numbers, ...read2.colors];
      },
      tracks: (parts) => [...effectTracks(kind), ...Array.from({ length: parts - numbers.length }, (_, i) => `${kind}.color.${i}`)],
      isAngle: (part) => numbers[part]?.kind === "angle",
      smooth: (parts) => parts === numbers.length
    });
  }
  /**
   * One tuple of an effect: its numbers, with those that are not written as they are at rest, and its colours. What may
   * be left out is told from the next thing by what it is: `glow 40px red` has no strength.
   */
  effectTuple(spec, kind, values) {
    if (!this.count(spec, values))
      return void 0;
    const numbers = [];
    const colors = [];
    let next = 0;
    for (const slot of EFFECTS[kind].slots) {
      const value2 = values[next];
      if (slot.kind === "color") {
        if (value2 === void 0 && slot.free === true)
          continue;
        const color = this.color(value2, slot.what);
        if (color === void 0)
          return void 0;
        colors.push(color);
      } else {
        if (slot.rest !== void 0 && (value2 === void 0 || this.deref(value2)?.kind !== "num")) {
          numbers.push(slot.rest);
          continue;
        }
        const n = this.number(value2, slot.kind, slot.what);
        if (n === void 0)
          return void 0;
        if (slot.range !== void 0 && (n < slot.range[0] || n > slot.range[1])) {
          this.report("E209", value2.span, `${slot.what} ${slot.rangeText}`);
          return void 0;
        }
        numbers.push(n);
      }
      next++;
    }
    if (next === values.length)
      return { numbers, colors };
    this.report("E110", values[next].span, `"${kind}" takes ${spec.usage}, in this order: this value is one too many`);
    return void 0;
  }
  /** The effects that all the lines under an element make. */
  effects(all, block) {
    return [...all].flatMap(([kind, { motions }]) => this.effect(kind, motions, block) ?? []);
  }
  effect(kind, lines, block) {
    const [one] = lines;
    if (one === void 0)
      return null;
    const numbers = effectTracks(kind).length;
    const coloursOf = (m) => m.tracks.length - numbers;
    const alike = lines.filter((m) => {
      const [first3, own2] = [coloursOf(one), coloursOf(m)];
      if (first3 === own2)
        return true;
      this.findings.at(m.stmt.span, m.stmt.copy);
      this.report("E215", m.stmt.chain.start[0].span, `this is a "${kind}" ${ofColours(own2)}, and the one on ${lineOf2(one.stmt.span, m.stmt.span)} is one ${ofColours(first3)}: ${AS_MANY(first3, own2)}`);
      return false;
    });
    const motions = this.inOrder(alike);
    const first2 = motions[0];
    const names = first2.tracks;
    const start = first2.curve?.points[0] ?? first2.keys[0].v;
    const built = this.keysOf([motions], block, (track) => start[names.indexOf(track)]);
    const from = first2.step && round(first2.t0) > block.start ? round(first2.t0) : 0;
    const effect3 = { kind, values: [], tracks: {}, colors: [], colorTracks: {}, every: 0, seed: 0, from };
    names.forEach((name2, i) => {
      const point = start[i];
      const track = built.get(name2);
      const isStill2 = track.curve === void 0 && track.keys.every(({ v }) => same2(v, point));
      if (typeof point === "number") {
        effect3.values.push(point);
        if (!isStill2)
          effect3.tracks[i] = track;
      } else {
        effect3.colors.push(point);
        if (!isStill2)
          effect3.colorTracks[i - numbers] = { keys: colorKeys(track.keys) };
      }
    });
    return effect3;
  }
};

// packages/lang/dist/compile/text.js
var SPACES = " \\u1680\\u2000-\\u2006\\u2008-\\u200a\\u205f\\u3000";
var WORD = new RegExp(`[^${SPACES}\\n]+`, "gu");
var SPACE = new RegExp(`^[${SPACES}]$`, "u");
var ACCENT = new RegExp("^\\p{M}", "u");
var UNSEEN2 = new RegExp("^\\p{Default_Ignorable_Code_Point}+$", "u");
var HAIR2 = 1e-6;
var LARGEST = 2e4;
var sameLetters = (a, b) => a.family === b.family && a.weight === b.weight && a.size === b.size && a.tracking === b.tracking && a.tabular === b.tabular;
var Setter = class {
  fonts;
  text;
  runs = [];
  /** The runs again, with those that differ in no way a letter would show taken as one: they are set together, so that a word in another colour stands as it would without it. */
  stretches = [];
  constructor(input, fonts) {
    this.fonts = fonts;
    let text2 = "";
    for (const { text: words, style } of input.runs) {
      const from = text2.length;
      text2 += words.replace(/\r\n?/g, "\n").replace(/\t/g, " ").normalize("NFC");
      const run2 = { from, to: text2.length, style: style ?? { ...input.style, size: null } };
      this.runs.push(run2);
      const before2 = this.stretches[this.stretches.length - 1];
      if (before2 !== void 0 && sameLetters(before2.style, run2.style))
        before2.to = run2.to;
      else
        this.stretches.push({ ...run2 });
    }
    this.text = text2;
  }
  sizes(size2) {
    return this.runs.map((run2) => run2.style.size ?? size2);
  }
  /** The font of a style at a size. A name that is not in the book has been reported where it is written; here the first font stands in for it. */
  face(style, size2) {
    const face = this.fonts.face(style.family, style.weight, size2) ?? this.fonts.face(this.fonts.families[0], style.weight, size2);
    if (face === null)
      throw new Error("a text cannot be laid out without a font");
    return face;
  }
  /** The glyphs of a stretch of text in one font. Letters of two runs are never drawn as one, or one of them would lose its own look. */
  shape(face, start, end, options) {
    const glyphs = face.shape(this.text.slice(start, end), options);
    const torn = this.runs.find((run2) => glyphs.some((g) => start + g.at < run2.from && run2.from < start + g.at + g.length));
    if (torn === void 0)
      return glyphs;
    const rest = this.shape(face, torn.from, end, options).map((g) => ({ ...g, at: g.at + torn.from - start }));
    return [...this.shape(face, start, torn.from, options), ...rest];
  }
  line([from, to], size2) {
    const letters = [];
    let x = 0;
    let grows = 0;
    let gap = 0;
    for (const { from: first2, to: end, style } of this.stretches) {
      const [start, stop] = [Math.max(from, first2), Math.min(to, end)];
      if (!(start < stop))
        continue;
      const { tracking, tabular } = style;
      const own2 = style.size ?? size2;
      const face = this.face(style, own2);
      let last = null;
      for (const { glyph, at, length, advance, dx, dy } of this.shape(face, start, stop, { tabular, spaced: tracking !== 0 })) {
        const text2 = this.text.slice(start + at, start + at + length);
        if (UNSEEN2.test(text2))
          continue;
        const joins = last !== null && (length === 0 || ACCENT.test(text2));
        if (!joins)
          x += gap;
        const { key, d } = face.outline(glyph);
        const placed2 = { key, d, x: x + dx * own2, y: dy * own2 };
        const width = advance * own2;
        if (joins) {
          last.text += text2;
          last.width += width;
          last.blank &&= d === "";
          last.glyphs.push(placed2);
        } else
          letters.push(last = { text: text2, at: start + at, run: this.runs.findIndex((run2) => start + at < run2.to), x, width, blank: d === "", glyphs: [placed2] });
        x += width;
        if (style.size === null)
          grows += width;
        gap = tracking;
      }
    }
    return { letters, width: Math.max(0, x), grows };
  }
  /** The lines as they are written, each from its first character to the one before the break. */
  written() {
    const out = [];
    let from = 0;
    for (const part of this.text.split("\n")) {
      out.push([from, from + part.length]);
      from += part.length + 1;
    }
    return out;
  }
  /** A written line broken so that none of its parts is wider than `most`, or only one word is on it. The spaces at a break go. */
  wrapped(range, size2, most2) {
    const words = [...this.text.slice(...range).matchAll(WORD)].map((m) => [range[0] + m.index, range[0] + m.index + m[0].length]);
    if (words.length === 0)
      return [[range[0], range[0]]];
    const { letters } = this.line(range, size2);
    let next = 0;
    const places = words.map(([from, to]) => {
      while (next < letters.length && letters[next].at < from)
        next++;
      const first2 = letters[next];
      let end = first2?.x ?? 0;
      while (next < letters.length && letters[next].at < to)
        end = letters[next].x + letters[next++].width;
      return [first2?.x ?? 0, end];
    });
    let limit = most2;
    for (let tries = 0; ; tries++) {
      const lines = breakWords(places, limit).map(([a, b]) => [words[a][0], words[b - 1][1]]);
      const over = Math.max(0, ...lines.map((line) => SPACES_IN.test(this.text.slice(...line)) ? this.line(line, size2).width - most2 : 0));
      if (over <= HAIR2 || tries === 4)
        return lines;
      limit -= over;
    }
  }
};
var SPACES_IN = new RegExp(`[${SPACES}]`, "u");
function breakWords(places, most2) {
  const best2 = [{ lines: 0, cost: 0, from: 0 }];
  for (let to = 1; to <= places.length; to++) {
    let pick = null;
    for (let from = to - 1; from >= 0; from--) {
      const room = most2 - (places[to - 1][1] - places[from][0]);
      if (room < -HAIR2 && from < to - 1)
        break;
      const before2 = best2[from];
      const [lines, cost] = [before2.lines + 1, before2.cost + Math.max(0, room) ** 2];
      if (pick === null || lines < pick.lines || lines === pick.lines && cost < pick.cost - HAIR2)
        pick = { lines, cost, from };
    }
    best2.push(pick);
  }
  const out = [];
  for (let to = places.length; to > 0; to = best2[to].from)
    out.unshift([best2[to].from, to]);
  return out;
}
function fitted(setter, ranges, width, size2) {
  let found = size2;
  for (let i = 0; i < 8; i++) {
    const sizes = ranges.map((range) => setter.line(range, found)).filter((line) => line.grows > 0).map((line) => (width - (line.width - line.grows)) * found / line.grows);
    const next = Math.min(LARGEST, ...sizes);
    if (sizes.length === 0 || !(next > 0))
      return size2;
    if (Math.abs(next - found) <= 1e-9 * found)
      break;
    found = i < 6 ? next : Math.min(found, next);
  }
  return Math.floor(found * 1e3 + HAIR2) / 1e3;
}
var r = (value2) => Math.round(value2 * 1e3) / 1e3 + 0;
function layoutText(input, fonts) {
  const setter = new Setter(input, fonts);
  const { wrap, fit, style, align, leading } = input;
  const ranges = setter.written().flatMap((range) => wrap !== null && wrap > 0 ? setter.wrapped(range, style.size, wrap) : [range]);
  const size2 = fit !== null && fit > 0 ? fitted(setter, ranges, fit, style.size) : style.size;
  const set = ranges.map((range) => setter.line(range, size2));
  const width = Math.max(0, ...set.map((line) => line.width));
  const share = align === "left" ? 0 : align === "right" ? 1 : 0.5;
  const high = leading * size2;
  const { ascent, descent } = setter.face(style, size2);
  const stand = (high - (ascent + descent) * size2) / 2 + ascent * size2;
  let word = -1;
  let inWord = false;
  const letters = [];
  const lines = set.map((line, i) => {
    const [from, to] = ranges[i];
    const [x, top] = [(width - line.width) * share, i * high];
    inWord = false;
    for (const letter of line.letters) {
      const space = SPACE.test(letter.text);
      if (!space && !inWord)
        word++;
      inWord = !space;
      const glyphs = letter.glyphs.map((g) => ({ ...g, x: r(x + g.x), y: r(top + stand + g.y) }));
      letters.push({ text: letter.text, at: letter.at, run: letter.run, line: i, word: space ? -1 : word, x: r(x + letter.x), width: r(letter.width), blank: letter.blank, glyphs });
    }
    return { from, to, x: r(x), width: r(line.width), top: r(top), baseline: r(top + stand) };
  });
  return { text: setter.text, width: r(width), height: r(lines.length * high), size: size2, sizes: setter.sizes(size2), lines, letters };
}

// packages/lang/dist/compile/glyphs.js
function runsOf(words, em) {
  if (!em)
    return [{ text: words, marked: false }];
  return words.split(/\*(?=[^\s*])([^*]*[^\s*])\*/u).map((text2, i) => ({ text: text2, marked: i % 2 === 1 })).filter((run2) => run2.text !== "");
}
var MOST2 = 2048;
var around4 = (a, b) => ({ x0: Math.min(a.x0, b.x0), y0: Math.min(a.y0, b.y0), x1: Math.max(a.x1, b.x1), y1: Math.max(a.y1, b.y1) });
function boundsOf({ lines, height }, letter) {
  const { top } = lines[letter.line];
  return { x0: letter.x, y0: top, x1: letter.x + letter.width, y1: top + height / lines.length };
}
var fits = ({ x0, y0, x1, y1 }) => x1 - x0 <= MOST2 && y1 - y0 <= MOST2;
var r2 = (value2) => Math.round(value2 * 1e3) / 1e3 + 0;
var glyphsOf = (letters, size2, { x0, y0, x1, y1 }) => ({
  kind: "glyphs",
  size: size2,
  w: r2(x1 - x0),
  h: r2(y1 - y0),
  glyphs: letters.flatMap((letter) => letter.glyphs).filter((g) => g.d !== "").map(({ key, x, y }) => ({ g: key, x: r2(x - x0), y: r2(y - y0) }))
});
function setText(text2, fonts) {
  const { look: look2, em, align, leading, wrap, fit } = text2;
  const runs = runsOf(text2.words, em !== null);
  const marked2 = runs.map((run2) => run2.marked);
  const words = runs.map((run2) => run2.text).join("");
  const style = ({ family, weight, tracking, tabular }) => ({ family, weight, tracking, tabular });
  const layout = layoutText({
    runs: runs.map((run2) => ({ text: run2.text, style: run2.marked ? { ...style({ ...look2, ...em?.look }), size: em?.look.size ?? null } : null })),
    style: { ...style(look2), size: look2.size },
    align,
    leading,
    wrap,
    fit
  }, fonts);
  if (!marked2.includes(true) && layout.width <= MOST2 && layout.height <= MOST2)
    return { layout, words, marked: marked2, cuts: null };
  const parts = [];
  layout.letters.forEach((letter, i) => {
    const { run: run2, word } = letter;
    if (word < 0)
      return;
    const before2 = parts.at(-1);
    const bounds = boundsOf(layout, letter);
    if (before2?.run === run2 && before2.word === word)
      Object.assign(before2, { to: i + 1, bounds: around4(before2.bounds, bounds) });
    else
      parts.push({ from: i, to: i + 1, run: run2, word, bounds });
  });
  const joined = [];
  for (const part of parts) {
    const before2 = joined.at(-1);
    const bounds = around4(before2?.bounds ?? part.bounds, part.bounds);
    if (before2?.run === part.run && fits(bounds))
      Object.assign(before2, { to: part.to, bounds });
    else
      joined.push(part);
  }
  if (!marked2.includes(true) && joined.length < 2)
    return { layout, words, marked: marked2, cuts: null };
  return { layout, words, marked: marked2, cuts: joined.map(({ from, to, run: run2 }) => ({ from, to, marked: marked2[run2] })) };
}
var wholeShape = (layout) => glyphsOf(layout.letters, layout.size, { x0: 0, y0: 0, x1: layout.width, y1: layout.height });
function cutText(whole, layout, cuts, em) {
  return cuts.map((cut, i) => {
    const letters = layout.letters.slice(cut.from, cut.to);
    const [first2, last] = [letters[0], letters.at(-1)];
    const bounds = letters.map((letter) => boundsOf(layout, letter)).reduce(around4);
    const shape = { ...glyphsOf(letters, layout.sizes[first2.run], bounds), at: { x: r2(bounds.x0), y: r2(bounds.y0) } };
    const from = (part) => cut.marked && em?.says.has(part) ? em.paint : whole;
    const [fill, stroke] = [from("fill"), from("stroke")];
    const [inFill, inStroke] = [tracksOfPaint(fill, "fill"), tracksOfPaint(stroke, "stroke")];
    return {
      ...whole,
      // An author's name cannot have a colon in it.
      id: `${whole.id}:${i + 1}`,
      kind: "text",
      parent: whole.id,
      of: whole.id,
      words: layout.text.slice(first2.at, last.at + last.text.length),
      shape,
      fill: fill.fill,
      stroke: stroke.stroke,
      paintBox: fill === whole ? { x: r2(-bounds.x0), y: r2(-bounds.y0), w: layout.width, h: layout.height } : null,
      tracks: { ...inFill.tracks, ...inStroke.tracks },
      colors: { ...inFill.colors, ...inStroke.colors },
      anchorX: 0.5,
      anchorY: 0.5,
      blend: "normal",
      effects: [],
      mask: null,
      wipe: null,
      film: null,
      echo: null,
      slot: { x: tidy2(bounds.x0 + shape.w / 2 - whole.anchorX * layout.width), y: tidy2(bounds.y0 + shape.h / 2 - whole.anchorY * layout.height), z: 0, rotate: 0 }
    };
  });
}
var FROM_THE_RIGHT = /[\u0590-\u08ff\ufb1d-\ufdff\ufe70-\ufefc\u{10800}-\u{10fff}\u{1e800}-\u{1efff}]/u;
var readsFromTheRight = (words) => FROM_THE_RIGHT.test(words);
var LAYOUT = /^[\n\r\t]$/;
var SHOWS = /^[\p{L}\p{N}\p{P}\p{S}]/u;
var reader;
function missingFrom(text2, fonts) {
  const out = /* @__PURE__ */ new Map();
  for (const run2 of runsOf(text2.words, text2.em !== null)) {
    const { family, weight, size: size2 } = run2.marked ? { ...text2.look, ...text2.em?.look } : text2.look;
    const face = fonts.face(family, weight, size2) ?? fonts.face(fonts.families[0], weight, size2);
    const lacking = (part) => [...part].filter((char) => !LAYOUT.test(char) && !face.has(char));
    const chars = run2.text.normalize("NFC");
    if (lacking(chars).length === 0)
      continue;
    for (const { segment } of (reader ??= new Intl.Segmenter("en", { granularity: "grapheme" })).segment(chars)) {
      const lacks = lacking(segment);
      if (lacks.length === 0)
        continue;
      const name2 = SHOWS.test(segment) ? `"${segment}"` : lacks.map((char) => `U+${char.codePointAt(0).toString(16).toUpperCase().padStart(4, "0")}`).join(" ");
      const names = out.get(face.family);
      if (names === void 0)
        out.set(face.family, [name2]);
      else if (!names.includes(name2))
        names.push(name2);
    }
  }
  return out;
}

// packages/lang/dist/compile/measure.js
var tidy3 = (value2) => Math.round(value2 * 1e3) / 1e3 + 0;
var largest = (track, still) => track === void 0 ? still : (track.curve?.v ?? track.keys.map(({ v }) => v)).reduce((a, b) => Math.max(a, b), 0);
function boundsOf2(points) {
  let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const [x, y] of points)
    [x0, y0, x1, y1] = [Math.min(x0, x), Math.min(y0, y), Math.max(x1, x), Math.max(y1, y)];
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}
var cornersOf = ({ x, y, w, h }) => [[x, y, 0], [x + w, y, 0], [x + w, y + h, 0], [x, y + h, 0]];
var LayerTree = class {
  sources;
  byId = /* @__PURE__ */ new Map();
  /**
   * How every text is laid out, by the ID of its element. One that is drawn in several layers is a group, and only this
   * knows its box, its words and its baselines.
   */
  texts = /* @__PURE__ */ new Map();
  inside = /* @__PURE__ */ new Map();
  /** `sources` has the sizes of the pictures. It may grow, as the layers do. */
  constructor(sources) {
    this.sources = sources;
  }
  add(layer) {
    this.byId.set(layer.id, layer);
    if (layer.parent === null)
      return;
    const beside = this.inside.get(layer.parent);
    if (beside === void 0)
      this.inside.set(layer.parent, [layer]);
    else
      beside.push(layer);
  }
  /** What stands right in a group, in the order in which it is written. */
  childrenOf(group) {
    return this.inside.get(group.id) ?? [];
  }
  /** The size of the box that an element has of its own, where that is largest; a share of a panel is one of that panel's largest. `null` for a group and a background, which have none. */
  sizeOf(layer) {
    const text2 = this.texts.get(layer.id);
    if (text2 !== void 0)
      return { w: text2.width, h: text2.height };
    const { shape, source, tracks: { w, h, wShare, hShare } } = layer;
    if (shape === null && layer.kind !== "image")
      return null;
    const file = source === null ? void 0 : this.sources[source];
    const still = shape !== null ? shapeBox(shape) : { w: file?.width ?? 0, h: file?.height ?? 0 };
    const panel = this.panelOf(layer);
    return { w: largest(w, still.w) + largest(wShare, 0) * panel.width, h: largest(h, still.h) + largest(hShare, 0) * panel.height };
  }
  /**
   * The box of an element from the point it is placed by, without its own scale and its own turn: what a layout keeps free
   * for it. A size is its largest. What is in a group counts where it stands longest, turned and scaled as it is there and
   * seen from straight ahead, and on a ring that turns all the way round. `null` for a group with nothing in it, and for a
   * background, which is everywhere.
   */
  measure(layer) {
    const size2 = this.sizeOf(layer);
    const boxes2 = size2 !== null ? [{ x: -layer.anchorX * size2.w, y: -layer.anchorY * size2.h, ...size2 }] : this.childrenOf(layer).flatMap((child) => {
      const own2 = this.measure(child);
      return own2 === null ? [] : [this.settled(child, layer, own2)];
    });
    if (boxes2.length === 0)
      return null;
    const { x, y, w, h } = boundsOf2(boxes2.flatMap(cornersOf));
    return { x: tidy3(x), y: tidy3(y), w: tidy3(w), h: tidy3(h) };
  }
  /** The box of the nearest panel around a layer that has a share of one. */
  panelOf(layer) {
    const { posXShare, posYShare, wShare, hShare } = layer.tracks;
    const shares2 = posXShare !== void 0 || posYShare !== void 0 || wShare !== void 0 || hShare !== void 0;
    const panel = shares2 ? around(layer, this.byId, isPanel) : null;
    const size2 = panel === null ? null : this.sizeOf(panel);
    return { width: size2?.w ?? 0, height: size2?.h ?? 0 };
  }
  /** Where the box of something in a group lies in that group. */
  settled(child, group, box) {
    const own2 = placement(child, restPosition(child, 0, 0), (track, fallback) => restValue(track, child.start, child.end, fallback), this.panelOf(child));
    const corners = cornersOf(box).map((corner) => transformPoint(own2, corner));
    const { slot } = child;
    if (slot === null)
      return boundsOf2(corners);
    const at = (x2, y2, turn4) => {
      const m = multiply(translation(x2, y2, 0), rotationZ(turn4));
      return boundsOf2(corners.map((corner) => transformPoint(m, corner)));
    };
    if (!("ring" in slot))
      return at(slot.x, slot.y, slot.rotate);
    const { turn: turn3 } = group.tracks;
    const radius = largest(group.tracks.radius, 0);
    if (turn3 === void 0 || turn3.moves === void 0 && turn3.keys.every(({ v }) => v === turn3.keys[0]?.v)) {
      const angle = slot.ring + restValue(turn3, group.start, group.end, 0);
      const way = angle * Math.PI / 180;
      return at(radius * Math.cos(way), radius * Math.sin(way), slot.face === "out" ? angle + 90 : 0);
    }
    if (slot.face === "out") {
      const far = Math.max(...corners.map(([x2, y2]) => Math.hypot(x2, y2 - radius)));
      return { x: -far, y: -far, w: 2 * far, h: 2 * far };
    }
    const { x, y, w, h } = boundsOf2(corners);
    return { x: x - radius, y: y - radius, w: w + 2 * radius, h: h + 2 * radius };
  }
};

// packages/lang/dist/compile/texts.js
var DEFAULT_FONT = "Inter";
var DEFAULT_TEXT_PERCENT = 8;
var DEFAULT_WEIGHT = 700;
var DEFAULT_LEADING = 1.2;
var MAX_LETTERS = 2e5;
var MOST_NAMED = 5;
var changesIn = (body, name2) => body.some((s) => s.kind === "prop" && s.name === name2 && (s.chain.steps.length > 0 || s.chain.at !== void 0));
var Texts = class extends Effects {
  /** The outlines of the letters of all layers, by their keys. */
  glyphs = {};
  /** The layers so far, each by its ID and with what is in it, and how large they are. */
  tree = new LayerTree(this.sources);
  /** How many letters the texts have, and how many layers they have been cut into. */
  amount = { letters: 0, pieces: 0 };
  /** Whether that is too much: it is said once, and no text is laid out any more. */
  full = false;
  /** A text as it is before anything is said of it. */
  textOf(stmt) {
    const [words] = stmt.args;
    return {
      words: (words === void 0 ? void 0 : this.string(words, "a text")) ?? "",
      look: { family: DEFAULT_FONT, weight: DEFAULT_WEIGHT, size: tidy2(DEFAULT_TEXT_PERCENT * this.height / 100), tracking: 0, tabular: false },
      align: "center",
      leading: DEFAULT_LEADING,
      wrap: null,
      fit: null,
      em: null
    };
  }
  /** Reads one of the properties that say how letters are set, of a text or of its marked words, into `look`. */
  lettered(spec, values, look2) {
    switch (spec.name) {
      case "font": {
        const family = this.count(spec, values) ? this.font(values[0]) : void 0;
        if (family !== void 0)
          look2.family = family;
        break;
      }
      case "size":
      case "tracking": {
        const v = this.numbers(spec, values);
        if (v !== void 0)
          look2[spec.name] = v[0];
        break;
      }
      case "weight": {
        const v = this.numbers(spec, values);
        if (v === void 0)
          break;
        if (Number.isInteger(v[0]))
          look2.weight = v[0];
        else
          this.report("E209", values[0].span, `"weight" is ${spec.rangeText}`);
        break;
      }
      case "figures": {
        const figures = this.count(spec, values) ? this.word(values[0], FIGURES, "figures") : void 0;
        if (figures !== void 0)
          look2.tabular = figures === "tabular";
        break;
      }
    }
  }
  /**
   * What the `em` blocks under a text say of its marked words. `whole` is the
   * text's own layer, with its paints on it: a marked word looks like the others
   * until something else is said of it, also when that is only later.
   */
  emphasis(stmt, whole, block) {
    const [first2, ...others] = stmt.body.filter((s) => s.kind === "em");
    if (first2 === void 0)
      return null;
    for (const s of others) {
      this.findings.at(s.span, s.copy);
      this.report("E305", s.span, `the marked words already have their "em" on ${lineOf2(first2.span, s.span)}: a text has one`);
    }
    if (first2.id !== void 0)
      this.statement(fullId(first2.copy, first2.id), first2, block.start, block.end);
    const em = { look: {}, paint: { fill: null, stroke: null, tracks: {}, colors: {} }, says: /* @__PURE__ */ new Set() };
    const fixed = /* @__PURE__ */ new Map();
    const painted = /* @__PURE__ */ new Map();
    for (const p of first2.body) {
      if (p.kind !== "prop" && p.kind !== "moveProp")
        continue;
      this.findings.at(p.span, p.copy);
      const about = `"${p.kind === "prop" ? p.name : p.move}" is about the whole text: write it under the text, not under "em", which takes ${EM_PROPERTIES.join(", ")}`;
      if (p.kind === "moveProp") {
        this.report("E212", p.span, about);
        continue;
      }
      const spec = this.property(p, "text");
      const changes = spec?.painted === true && EM_PROPERTIES.includes(spec.name) && changesIn(first2.body, p.name);
      const one = changes ? this.painted(p, spec, block) : void 0;
      if (p.id !== void 0)
        this.statement(fullId(p.copy, p.id), p, one === void 0 ? block.start : round(one.motion.t0), block.end, "text");
      if (spec === void 0)
        continue;
      if (!EM_PROPERTIES.includes(spec.name))
        this.report("E212", p.nameSpan, about);
      else {
        if (spec.painted)
          em.says.add(spec.name === "color" ? "fill" : "stroke");
        if (changes) {
          if (one !== void 0)
            painted.set(p.name, [...painted.get(p.name) ?? [], one]);
        } else if (this.isFixed(p, fixed)) {
          const paint3 = spec.painted ? this.look(spec, p.chain.start) : void 0;
          if (paint3 !== void 0)
            this.lay(em.paint, paint3);
          else if (!spec.painted)
            this.lettered(spec, p.chain.start, em.look);
        }
      }
    }
    for (const name2 of painted.size === 0 ? [] : PAINTED)
      this.paintLayer(em.paint, painted.get(name2) ?? [], block, whole);
    if (em.paint.stroke !== null)
      Object.assign(em.paint.stroke, LETTER_LINE);
    return { em, stmt: first2 };
  }
  /**
   * Lays a text out and gives its layer the letters; or makes the layer a group,
   * and gives back a layer to put in it for each piece of the text.
   */
  letters(stmt, text2, layer, block) {
    const marks = this.emphasis(stmt, layer, block);
    this.findings.back(stmt.span, stmt.copy);
    text2.em = marks?.em ?? null;
    layer.words = text2.words;
    const fonts = this.input.fonts;
    if (fonts.families.length === 0) {
      this.report("E208", stmt.span, "there is no font to draw this text with: none was found");
      return [];
    }
    this.amount.letters += text2.words.length;
    if (this.full || this.amount.letters > MAX_LETTERS)
      return this.tooMuch(stmt, "the texts of the piece have more than 200,000 letters: a loop writes its texts once for every copy");
    const { layout, words, marked: marked2, cuts } = setText(text2, fonts);
    this.tree.texts.set(layer.id, layout);
    this.undrawn(stmt, text2);
    layer.words = words;
    if (marks !== null && !marked2.includes(true))
      this.report("W401", marks.stmt.span, 'no word of this text is marked, so "em" changes nothing: put stars around one, as in "one *word*"');
    for (const letter of layout.letters)
      for (const { key, d } of letter.glyphs)
        if (d !== "" && !Object.hasOwn(this.glyphs, key))
          put(this.glyphs, key, d);
    if (cuts === null) {
      layer.shape = wholeShape(layout);
      return [];
    }
    this.amount.pieces += cuts.length;
    if (this.amount.pieces > MAX_LAYERS)
      return this.tooMuch(stmt, "the piece has more than 20,000 layers: a text with marked words, or a very long one, is drawn in several");
    const pieces = cutText(layer, layout, cuts, text2.em);
    pieces.forEach((piece2, i) => this.statement(piece2.id, marks !== null && cuts[i].marked ? marks.stmt : stmt, block.start, block.end));
    Object.assign(layer, { kind: "group", fill: null, stroke: null, colors: {}, wobble: null });
    layer.tracks = Object.fromEntries(Object.entries(layer.tracks).filter(([name2]) => !isPaintTrack(name2)));
    return pieces;
  }
  tooMuch(stmt, message) {
    if (!this.full)
      this.report("E209", stmt.span, message);
    this.full = true;
    return [];
  }
  /** Says which characters of a text its font does not have, and that a script that is read from the right is not. */
  undrawn(stmt, text2) {
    const at = stmt.args[0]?.span ?? stmt.span;
    const said = [...missingFrom(text2, this.input.fonts)].map(([family, names]) => {
      const more = names.length - MOST_NAMED;
      const list2 = more > 0 ? `${names.slice(0, MOST_NAMED).join(", ")} and ${more} more` : names.length > 1 ? `${names.slice(0, -1).join(", ")} and ${names.at(-1)}` : names[0];
      return `${list2} ${names.length > 1 ? "are" : "is"} not in the font ${family}`;
    });
    if (said.length > 0)
      this.report("W406", at, `left out of this text: ${said.join("; ")}. Use a font that has what is missing; one of your own is written as its file, font "assets/NAME.ttf"`);
    if (readsFromTheRight(text2.words))
      this.report("W407", at, "this text has letters that are read from right to left, and it is drawn from left to right");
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
    const { families } = this.input.fonts;
    if (families.includes(v.value))
      return v.value;
    if (isFontFile(v.value)) {
      const found2 = this.lookUp(v.value);
      this.report("E208", v.span, found2 !== null && "problem" in found2 ? `the font file ${quoteString(v.value)} cannot be used: ${found2.problem}` : `the font file ${quoteString(v.value)} was not found: its path is written from the folder of the script`);
      return void 0;
    }
    const names = families.filter((name2) => !isFontFile(name2));
    const found = suggest(v.value, names);
    this.report("E208", v.span, `unknown font ${quoteString(v.value)}: the fonts are ${names.join(", ")}, or the path of a file, as "assets/NAME.ttf"`, correction(v.span, found, found && quoteString(found.suggestion)));
    return void 0;
  }
};

// packages/lang/dist/compile/elements.js
var BACKDROP = { name: "bg", scope: "element", elements: [], usage: "PAINT", slots: ["paint"], min: 1, tracks: null, painted: true };
var Elements2 = class extends Texts {
  unnamed = new Numbers();
  /** How many backdrops the top level has had. */
  counter = { backdrops: 0 };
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
      source: null,
      fill: null,
      paintBox: null,
      stroke: null,
      tracks: {},
      colors: {},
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
      effects: [],
      wipe: null,
      film: null,
      echo: null,
      wobble: null
    };
  }
  /** `bg PAINT`: a layer that fills the frame for as long as its block lasts, and may change in that time. */
  backdrop(stmt, block) {
    this.findings.at(stmt.span, stmt.copy);
    const counter = block.scene?.counter ?? this.counter;
    const number2 = ++counter.backdrops;
    const id = stmt.id ?? `${block.scene?.info.name ?? TOP}/bg${number2}`;
    this.statement(id, stmt, block.start, block.end);
    const { span, chain: chain2 } = stmt;
    const layer = this.newLayer(id, block, null);
    layer.kind = "backdrop";
    if (chain2.steps.length === 0) {
      const look2 = this.look(BACKDROP, chain2.start);
      if (look2 !== void 0)
        this.lay(layer, look2);
    } else {
      const moving2 = this.painted({ kind: "prop", name: "bg", nameSpan: { ...span, endCol: span.col + "bg".length }, chain: chain2, span }, BACKDROP, block);
      if (moving2 !== void 0)
        this.paintLayer(layer, [moving2], block);
    }
    if (layer.fill === null)
      return;
    (block.scene === null ? this.globalBackdrops : this.layers).push(layer);
    this.tree.add(layer);
  }
  add(layer) {
    this.layers.push(layer);
    this.tree.add(layer);
  }
  element(stmt, parent, parentId) {
    const number2 = this.unnamed.next(parent.scene?.info.name ?? null, stmt.copy);
    const id = stmt.id === void 0 ? number2 : fullId(stmt.copy, stmt.id);
    const loop = Object.hasOwn(this.copies, id) && this.copies[id].n !== void 0;
    this.findings.at(stmt.span, loop ? id : stmt.copy);
    const line = loop ? this.copies[id].span : stmt.span;
    const block = this.bounds(stmt, parent, line);
    noted(parent, "element", { t0: block.t0, t1: block.t1, line, sound: block.sound, open: stmt.duration === void 0 && stmt.until === void 0 ? 'a "for"' : void 0, before: void 0 });
    const layer = this.newLayer(id, block, parentId);
    const text2 = this.header(stmt, layer);
    this.add(layer);
    this.statement(id, stmt, block.start, block.end);
    this.properties(stmt, layer, block, text2);
    if (text2 !== null)
      for (const piece2 of this.letters(stmt, text2, layer, block))
        this.add(piece2);
    if (stmt.element !== "group" && stmt.element !== "panel")
      return;
    const within2 = { ...block, holder: stmt.element, panel: (stmt.element === "panel" ? this.tree.sizeOf(layer) : null) ?? parent.panel };
    for (const child of stmt.body) {
      if (child.kind === "element")
        this.element(child, within2, id);
    }
  }
  /** The masks that were asked for. They are looked up when every element is there, since a mask may be written after what it covers. */
  masks = [];
  /** The element that a statement names, as `mask` does, or the background; `undefined` when there is none. */
  elementNamed(name2, by) {
    const id = this.find(name2, by);
    return id === null ? void 0 : this.tree.byId.get(id);
  }
  /** Puts the masks on their layers, those that can be drawn. */
  readMasks() {
    const { byId } = this.tree;
    const asked = this.masks.flatMap(({ layer, stmt, name: named2, invert }) => {
      this.findings.at(stmt.span, stmt.copy);
      const { name: name2, span: at } = named2;
      const mask = this.elementNamed(named2, stmt);
      if (mask === void 0) {
        const example = `ellipse 200 200  #${name2}`;
        this.unknownName("E201", at, `there is no element called "${name2}": a mask is another element, by the ID at the end of its line, as in "${example}"`, name2, this.elementNames(stmt));
        return [];
      }
      const inside = (what2, group) => around(what2, byId, (g) => g === group) !== null;
      let problem;
      if (mask.kind === "backdrop")
        problem = `"${name2}" is a background, which covers everything: a mask is an element`;
      else if (mask === layer)
        problem = "an element cannot be the mask of itself";
      else if (inside(layer, mask))
        problem = `"${name2}" is around this element: a mask stands beside what it covers, not around it`;
      else if (inside(mask, layer))
        problem = `"${name2}" is inside what it would cover: write it beside the ${isPanel(layer) ? "panel" : "group"}, not in it`;
      else if (mask.start >= layer.end || layer.start >= mask.end)
        problem = `"${name2}" and this element are never there at the same time, so nothing of this element would be seen`;
      if (problem !== void 0) {
        this.report("E209", at, problem);
        return [];
      }
      return [{ layer, stmt, name: name2, at, invert, mask }];
    });
    const ids = new Set(asked.map(({ mask }) => mask.id));
    for (const { layer, mask, invert } of asked)
      layer.mask = { layer: mask.id, invert };
    const home = (layer) => around(layer, byId, (group) => pictureKind(group, ids) !== null);
    for (const { layer, mask, stmt, name: name2, at } of asked) {
      this.findings.back(stmt.span, stmt.copy);
      if (home(layer) !== home(mask)) {
        layer.mask = null;
        this.report("E209", at, `"${name2}" is not in the same picture as this element: a panel, a flat group and a group that has a mask or is one are pictures of their own, and a mask has to be in the same one as what it covers`);
        continue;
      }
      let next = mask;
      for (let i = 0; next !== void 0 && next !== layer && i < asked.length; i++)
        next = next.mask === null ? void 0 : byId.get(next.mask.layer);
      if (next !== layer)
        continue;
      layer.mask = null;
      this.report("E209", at, `"${name2}" and this element are masks of each other: one of them has to be drawn by itself`);
    }
  }
  /** When an element starts and ends: its parent's bounds, unless `at` and `for` or `until` say otherwise. `line` is what `<` and `>` count from. */
  bounds(stmt, parent, line) {
    let { t0, t1, sound } = parent;
    const near = stmt.at === void 0 && stmt.until === void 0 ? void 0 : nearOf(parent, "element", line);
    const home = parent.holder !== void 0 ? `the ${parent.holder} it is in` : this.where(parent);
    if (stmt.at !== void 0) {
      const t = this.time(stmt.at, parent, '"at"', near);
      if (t === void 0 || this.waitsForEver(stmt.at, t, parent, near))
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
    const outlives = stmt.until !== void 0 && parent.kind === "scene";
    const limit = outlives ? this.piece() : parent;
    if (stmt.until !== void 0) {
      const t = this.time(stmt.until, parent, '"until"', near);
      if (t === void 0)
        sound = false;
      else if (sound && round(t) <= round(t0) && round(t0) < parent.end) {
        this.report("E303", stmt.until.span, "this element is gone before it has begun");
        sound = false;
      } else
        t1 = t > limit.t1 && t < limit.t1 + SLACK ? limit.t1 : t;
    }
    const start = round(t0);
    const end = round(t1);
    if (sound && start > parent.end) {
      this.report("E302", stmt.span, `this element starts after ${home} ends (frame ${start}, and the end is frame ${parent.end})`);
      sound = false;
    } else if (sound && end > limit.end) {
      this.report("E302", stmt.span, `this element ends after ${outlives ? "the piece" : home} ends (frame ${end}, and the end is frame ${limit.end})`);
      sound = false;
    } else if (sound && start >= end) {
      this.report("E303", (stmt.duration ?? stmt.at ?? stmt).span, "this element lasts no frames at all");
      sound = false;
    }
    return { t0, t1: Math.max(t0, t1), start, end: Math.max(start, end), scene: parent.scene, kind: "element", panel: parent.panel, sound, last: {} };
  }
  /** What the header of an element says it is: a shape with its numbers, a text, which comes back as it is until its properties say more, or an image. */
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
    const count = (value2, parts, of) => {
      const n = num3(value2, "number", `the number of ${parts}`);
      if (failed || Number.isInteger(n) && n >= 3)
        return n;
      this.report("E209", value2.span, `${of} has a whole number of ${parts}, 3 or more`);
      failed = true;
      return 3;
    };
    switch (stmt.element) {
      case "group":
        return null;
      case "panel": {
        const w = size2(args[0], "the width of a panel");
        const h = size2(args[1], "the height of a panel");
        layer.shape = { kind: "rect", w, h, radius: stmt.radius === void 0 ? 0 : size2(stmt.radius, "the radius of a panel") };
        layer.clip = layer.flat = true;
        return null;
      }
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
        const sides = count(args[0], "sides", "a polygon");
        layer.shape = { kind: "poly", sides, r: size2(args[1], "the radius of a polygon") };
        break;
      }
      case "star": {
        const points = count(args[0], "points", "a star");
        const r3 = size2(args[1], "the outer radius of a star");
        layer.shape = { kind: "star", points, r: r3, inner: size2(args[2], "the inner radius of a star") };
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
        layer.fill = { kind: "solid", color: [1, 1, 1, 1] };
        return this.textOf(stmt);
      case "image": {
        layer.kind = "image";
        const arg = args[0];
        if (arg === void 0 || arg.kind !== "ident")
          return null;
        const rec = this.images.get(arg.name);
        if (rec === void 0) {
          this.misspelt("E201", arg.span, `unknown image "${arg.name}": an image is declared at the top level, as image ${arg.name} = "path"`, arg.name, [...this.images.keys()]);
          return null;
        }
        rec.used = true;
        if (!Object.hasOwn(this.sources, rec.source.id))
          put(this.sources, rec.source.id, { ...rec.source });
        layer.source = rec.source.id;
        return null;
      }
    }
    layer.kind = "shape";
    layer.fill = { kind: "solid", color: [1, 1, 1, 1] };
    return null;
  }
  /** The properties written under an element: the fixed ones go on the layer, or on the text that will be one, the rest become tracks. */
  properties(stmt, layer, block, text2) {
    const motions = [];
    const added = [];
    const fixed = /* @__PURE__ */ new Map();
    const painted = /* @__PURE__ */ new Map();
    const effects = /* @__PURE__ */ new Map();
    let dash = null;
    let additions = 0;
    for (const s of stmt.body) {
      if (s.kind === "moveProp") {
        const more = this.moveProp(s, stmt.element, block, `${layer.id} ${additions++}`);
        if (more !== void 0)
          added.push(more);
      }
      if (s.kind === "em" && text2 === null) {
        this.findings.at(s.span, s.copy);
        this.report("E212", s.span, `"em" says how the marked words of a text look, and this is a ${stmt.element}`);
      }
      if (s.kind !== "prop")
        continue;
      this.findings.at(s.span, s.copy);
      const isOld = isOldSwitch(s.name, s.chain.start);
      const p = isOld ? { ...s, name: "motionblur" } : s;
      const id = p.id && fullId(p.copy, p.id);
      const spec = this.property(p, stmt.element);
      const paints = spec?.painted && changesIn(stmt.body, p.name);
      if (spec !== void 0 && (spec.tracks !== null || paints)) {
        let m;
        if (paints) {
          const one = this.painted(p, spec, block);
          if (one !== void 0)
            painted.set(p.name, [...painted.get(p.name) ?? [], one]);
          m = one?.motion;
        } else if (isEffect(spec.name))
          m = this.effectLine(p, spec, spec.name, block, effects);
        else {
          const one = this.motion(p, spec, block);
          if (one !== void 0)
            motions.push(one);
          m = one;
        }
        if (id !== void 0)
          this.statement(id, p, m === void 0 ? block.start : round(m.t0), block.end, stmt.element);
        continue;
      }
      if (id !== void 0)
        this.statement(id, p, block.start, block.end, stmt.element);
      if (spec === void 0)
        continue;
      if (!this.isFixed(p, fixed))
        continue;
      const values = p.chain.start;
      if (text2 !== null && !spec.painted && EM_PROPERTIES.includes(spec.name)) {
        this.lettered(spec, values, text2.look);
        continue;
      }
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
        case "motionblur": {
          const on = this.count(spec, values) ? this.word(values[0], ["on", "off"], "motionblur") : void 0;
          if (on === void 0)
            break;
          layer.motionBlur = on === "on";
          if (!isOld)
            break;
          const { line, col, endLine, endCol } = p.nameSpan;
          this.report("W408", p.nameSpan, `the switch for motion blur is "motionblur ${on}": "blur" is a soft focus now, and takes pixels`, {
            suggestion: "motionblur",
            fix: { line, col, endLine, endCol, text: "motionblur" }
          });
          break;
        }
        case "fill":
        case "stroke":
        case "color": {
          const look2 = this.look(spec, values);
          if (look2 !== void 0)
            this.lay(layer, look2);
          break;
        }
        case "step": {
          const rate = this.numbers(spec, values);
          if (rate !== void 0)
            layer.step = Math.max(1, tidy2(this.fps / rate[0]));
          break;
        }
        case "dash":
          dash = this.numbers(spec, values) ?? null;
          break;
        case "clip":
        case "flat": {
          const on = this.count(spec, values) ? this.word(values[0], ["on", "off"], spec.name) : void 0;
          if (on !== void 0)
            layer[spec.name] = on === "on";
          break;
        }
        case "mask": {
          if (!this.count(spec, values))
            break;
          const [name2, how] = values;
          if (name2.kind !== "ident") {
            this.report("E204", name2.span, `"mask" takes the name of an element, the ID at the end of its line, not ${describeValue(name2)}`);
            break;
          }
          const invert = how !== void 0 && how.kind === "ident" && how.name === "invert";
          if (how !== void 0 && !invert) {
            const message = '"mask" takes the name of an element, and after it only "invert"';
            if (how.kind === "ident")
              this.misspelt("E209", how.span, message, how.name, ["invert"]);
            else
              this.report("E204", how.span, message);
            break;
          }
          this.masks.push({ layer, stmt: p, name: name2, invert });
          break;
        }
        case "align": {
          const align = this.count(spec, values) ? this.word(values[0], ALIGNMENTS, "align") : void 0;
          if (align !== void 0 && text2 !== null)
            text2.align = align;
          break;
        }
        case "leading":
        case "wrap":
        case "fit": {
          const v = this.numbers(spec, values);
          if (v !== void 0 && text2 !== null)
            text2[spec.name] = v[0];
          break;
        }
      }
    }
    layer.tracks = this.tracksOf(motions, LAYER_TRACKS, block, (track) => this.atRest(layer, track), added);
    for (const name2 of painted.size === 0 ? [] : PAINTED)
      this.paintLayer(layer, painted.get(name2) ?? [], block);
    if (layer.stroke !== null)
      Object.assign(layer.stroke, { dash }, text2 !== null && LETTER_LINE);
    layer.effects = this.effects(effects, block);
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
      default:
        return 0;
    }
  }
};

// packages/lang/dist/compile/focus.js
var PREFIX = "focus.";
var Focusing = class extends Elements2 {
  /** What each `dof` is focused on, as it is written: at its start, and at the end of each of its steps. */
  written = /* @__PURE__ */ new Map();
  /** Reads what a `dof` is focused on, step by step. False, with a report, when it cannot be read. */
  readFocus(p, m) {
    const names = [];
    for (const step of [{ values: p.chain.start }, ...p.chain.steps]) {
      if ("hold" in step) {
        names.push(names.at(-1));
        continue;
      }
      const [, word, name2] = step.values;
      if (word === void 0) {
        names.push(null);
        continue;
      }
      const message = '"dof" takes a radius, and after it only "focus" and the name of an element';
      if (word.kind !== "ident")
        this.report("E204", word.span, `${message}, not ${describeValue(word)}`);
      else if (word.name !== "focus")
        this.misspelt("E209", word.span, message, word.name, ["focus"]);
      else if (name2 === void 0)
        this.report("E110", word.span, 'after "focus" comes the name of an element, the ID at the end of its line');
      else if (name2.kind !== "ident")
        this.report("E204", name2.span, `"focus" takes the name of an element, the ID at the end of its line, not ${describeValue(name2)}`);
      else {
        names.push(name2);
        continue;
      }
      return false;
    }
    if (p.chain.smooth && names.some((name2) => name2 !== null)) {
      this.report("E212", p.nameSpan, 'a "smooth" move is a line through places or numbers, and what the camera is focused on is neither');
      return false;
    }
    this.written.set(m, names);
    return true;
  }
  /**
   * The motions of a block, with the tracks of what they are focused on added to those of `dof`, and without a `dof`
   * whose name is that of nothing. `scene` is the block's, and `piece` what the whole piece is focused on, which is
   * what the scene comes from when its first `dof` begins later than it does.
   */
  withFocus(motions, scene, piece2) {
    const on = /* @__PURE__ */ new Map();
    const kept = motions.filter((m) => {
      const names2 = this.written.get(m);
      if (names2 === void 0)
        return true;
      const things2 = names2.map((named2) => named2 === null ? null : this.thing(named2, m.stmt, scene?.name ?? null));
      if (!things2.every((thing) => thing !== void 0))
        return false;
      on.set(m, things2);
      return true;
    });
    const things = [...new Set([...on.values()].flat())];
    if (things.every((thing) => thing === null))
      return { motions: kept, weights: /* @__PURE__ */ new Map(), things: [] };
    const before2 = new Map(piece2.map(({ of, weight }) => [of, evalTrack(weight, scene?.start ?? 0, 0)]));
    if (before2.size === 0)
      before2.set(null, 1);
    for (const [thing, weight] of before2)
      if (weight !== 0 && !things.includes(thing))
        things.push(thing);
    const names = things.map((_, i) => `${PREFIX}${i}`);
    return {
      things,
      weights: new Map(names.map((name2, i) => [name2, before2.get(things[i]) ?? 0])),
      motions: kept.flatMap((m) => {
        const of = on.get(m);
        if (of === void 0)
          return m;
        if (m.keys.length > of.length && !this.room(m.stmt.span, m.keys.length, names.length))
          return [];
        const tracks = [...m.tracks, ...names];
        const weights = (step) => things.map((thing) => thing === of[step] ? 1 : 0);
        if (m.curve !== void 0) {
          const { at, points } = m.curve;
          return { ...m, tracks, keys: m.keys.map((key) => ({ ...key, v: tracks.map(() => key.v[0]) })), curve: { at, points: points.map((point) => [...point, ...weights(0)]) } };
        }
        return { ...m, tracks, keys: m.keys.map((key, i) => ({ ...key, v: [...key.v, ...weights(i % of.length)], again: key.again && "cut" })) };
      })
    };
  }
  /** Takes the added tracks out again: the camera's own, and what it is focused on. */
  splitFocus(tracks, things) {
    const camera = {};
    for (const [name2, track] of Object.entries(tracks))
      if (!name2.startsWith(PREFIX))
        camera[name2] = track;
    const focus = [];
    things.forEach((of, i) => {
      const weight = tracks[`${PREFIX}${i}`];
      if (weight !== void 0 && (weight.curve?.v ?? weight.keys.map(({ v }) => v)).some((v) => v !== 0))
        focus.push({ of, weight });
    });
    return { camera, focus };
  }
  /** The element that a name after "focus" is that of. */
  thing(named2, stmt, scene) {
    const { name: name2, span: at } = named2;
    const layer = this.elementNamed(named2, stmt);
    if (layer === void 0) {
      this.unknownName("E201", at, `there is no element called "${name2}": "focus" takes the ID at the end of an element's line, as in "rect 200 200  #${name2}"`, name2, this.elementNames(stmt));
      return void 0;
    }
    let problem;
    if (layer.kind === "backdrop")
      problem = `"${name2}" is a background, which is no place to focus on`;
    else if (layer.scene !== null && layer.scene !== scene) {
      problem = scene === null ? `"${name2}" is in the scene "${layer.scene}": write this "dof" in that scene` : `"${name2}" is in another scene, "${layer.scene}": the camera focuses on something in its own scene, or outside of all`;
    }
    if (problem === void 0)
      return layer.id;
    this.report("E209", at, problem);
    return void 0;
  }
};

// packages/lang/dist/compile/palettes.js
var Palettes = class extends Focusing {
  scenes = [];
  sceneBlock(rec) {
    return { t0: rec.t0, t1: rec.t1, start: rec.info.start, end: rec.info.end, scene: rec, kind: "scene", sound: rec.sound, last: {} };
  }
  /** What the palette is in every scene, and which names keep their name because of that. */
  readPalettes() {
    const everywhere = /* @__PURE__ */ new Set();
    let followers;
    for (const rec of this.scenes) {
      const block = this.sceneBlock(rec);
      const changes = [];
      for (const s of rec.stmt.body) {
        if (s.kind !== "palette" && s.kind !== "palettes")
          continue;
        this.findings.at(s.span, s.copy);
        const change = s.kind === "palette" ? this.oneTurn(s, block) : this.row(s, block);
        noted(block, "palette", {
          t0: change?.t0 ?? 0,
          t1: change?.t1 ?? 0,
          line: s.span,
          sound: change !== void 0,
          open: s.kind === "palettes" && s.times === void 0 ? 'a "times"' : void 0,
          before: void 0
        });
        if (change !== void 0)
          changes.push(change);
        const start = change === void 0 ? block.start : round(change.t0);
        for (const one of s.kind === "palettes" ? [s, ...s.body] : [s])
          if (one.id !== void 0)
            this.statement(one.id, one, start, block.end);
      }
      if (changes.length === 0)
        continue;
      followers ??= this.followers();
      const changing = this.sceneColors(rec, changes, followers);
      rec.changing = changing;
      for (const name2 of changing)
        everywhere.add(name2);
    }
    this.changing = everywhere;
  }
  // ---- statements ----
  oneTurn(s, block) {
    const colors = this.meanings(s.entries);
    if (colors === void 0)
      return void 0;
    const over = this.arrival(s);
    if (over === null)
      return void 0;
    const t = s.at === void 0 ? block.t0 : this.begins(s.at, "this palette", s.span, block, "palette");
    if (t === void 0)
      return void 0;
    return this.fits(s, { span: s.span, turns: [{ t, colors }], over, t0: t, t1: t + (over?.length ?? 0) }, block);
  }
  row(s, block) {
    const lines = [];
    for (const line of s.body) {
      if (line.kind !== "paletteLine")
        continue;
      const colors = this.meanings(line.entries);
      if (colors === void 0)
        return void 0;
      lines.push(colors);
    }
    if (lines.length === 0)
      return void 0;
    const over = this.arrival(s);
    if (over === null)
      return void 0;
    const every = this.period(s.every, "one palette is there for longer than zero");
    if (every === void 0)
      return void 0;
    if (over !== void 0 && over.length >= every + SLACK) {
      this.report("E303", s.every.span, `this takes ${tidy2(over.length)} frames and starts again after ${tidy2(every)}: give it less time, or let it start again later`);
      return void 0;
    }
    let count = Infinity;
    if (s.times !== void 0) {
      const times = this.times(s.times);
      if (times === void 0)
        return void 0;
      count = times * lines.length;
    }
    const t0 = s.at === void 0 ? block.t0 : this.begins(s.at, "this row of palettes", s.span, block, "palette");
    if (t0 === void 0)
      return void 0;
    if (s.times === void 0)
      count = block.sound ? Math.max(1, Math.ceil((block.t1 - t0 - EPS) / every)) : lines.length;
    else if (block.sound && round(t0 + (count - 1) * every) >= block.end) {
      this.report("E302", s.span, `this row of palettes is not over when ${this.where(block)} ends, where every name has its own colour again: let it run fewer times, or start it earlier`);
      return void 0;
    }
    if (count > MAX_KEYS) {
      this.report("E209", s.every.span, `this comes to ${count} changes, which is more than ${MAX_KEYS}: let the palette change less often, or say how often with "times"`);
      return void 0;
    }
    const names = new Set(lines.flatMap((colors) => [...colors.keys()]));
    if (!this.room(s.span, count, names.size))
      return void 0;
    const turns = Array.from({ length: count }, (_, i) => ({ t: t0 + i * every, colors: lines[i % lines.length] }));
    const change = { span: s.span, turns, over, t0, t1: turns[count - 1].t + (over?.length ?? 0) };
    return s.times === void 0 ? { ...change, t1: block.t1 } : this.fits(s, change, block);
  }
  /** Reports a change that the scene leaves no time for. */
  fits(s, change, block) {
    if (!block.sound || change.t1 < block.t1 + SLACK)
      return change;
    this.report("E302", s.span, `this palette is still changing when ${this.where(block)} ends, where every name has its own colour again: shorten it, or start it earlier`);
    return void 0;
  }
  /** How long a change takes, and with which easing. Undefined for one at once, and null, with a report, when it cannot be told. */
  arrival(s) {
    if (s.over === void 0)
      return void 0;
    const ease = this.ease(s);
    if (ease === void 0)
      return null;
    const length = this.duration(s.over, '"over"');
    if (length !== void 0 && length > 0)
      return { length, ease };
    if (length !== void 0)
      this.report("E303", s.over.span, 'a change takes longer than zero: for one at once, leave the "over" out');
    return null;
  }
  /** What a palette gives its names. Undefined, with a report, when one is not a name of the piece's palette, or its colour is none. */
  meanings(entries) {
    const colors = /* @__PURE__ */ new Map();
    for (const { name: name2, nameSpan, color: value2 } of entries) {
      if (!this.palette.has(name2)) {
        const other = this.meaningOf(name2);
        if (other === void 0)
          this.unknownName("E201", nameSpan, `unknown palette colour "${name2}"`, name2, [...this.palette.keys()]);
        else
          this.report("E201", nameSpan, `"${name2}" is ${other}, and a palette in a scene gives another meaning to a name that the palette at the top has`);
        return void 0;
      }
      if (colors.has(name2)) {
        this.report("E206", nameSpan, `"${name2}" is given twice in one palette`);
        return void 0;
      }
      const color = this.color(value2, `the palette colour "${name2}"`);
      if (color === void 0)
        return void 0;
      colors.set(name2, color);
    }
    return colors;
  }
  // ---- tracks ----
  /** For each palette name those whose colour the piece's palette makes from it. */
  followers() {
    const out = /* @__PURE__ */ new Map();
    const follow = (value2, name2) => {
      const v = this.deref(value2);
      if (v?.kind === "mix")
        for (const part of v.of)
          follow(part, name2);
      else if (v?.kind === "ident" && this.palette.has(v.name))
        out.set(v.name, [...out.get(v.name) ?? [], name2]);
    };
    for (const [name2, rec] of this.palette)
      follow(rec.entry.color, name2);
    return out;
  }
  /** Writes what the names of a scene are, and says which of them are something else than in the rest of the piece. */
  sceneColors(rec, changes, followers) {
    const { info } = rec;
    const byName = /* @__PURE__ */ new Map();
    for (const change of changes) {
      for (const name2 of new Set(change.turns.flatMap(({ colors: colors2 }) => [...colors2.keys()])))
        byName.set(name2, [...byName.get(name2) ?? [], change]);
    }
    const changing = new Set([...byName].filter(([name2, all]) => all.some(({ turns }) => turns.some(({ colors: colors2 }) => {
      const [own2, color] = [this.palette.get(name2).color, colors2.get(name2)];
      return own2 !== void 0 && color !== void 0 && !same2(own2, color);
    }))).map(([name2]) => name2));
    for (const name2 of changing)
      for (const follower of followers.get(name2) ?? [])
        changing.add(follower);
    const colors = {};
    this.changing = changing;
    for (const [name2, { entry: entry2, color }] of this.palette) {
      if (color === void 0 || !changing.has(name2))
        continue;
      const keys = [{ f: info.start, v: this.color(entry2.color, `the palette colour "${name2}"`) }];
      for (const change of this.inTurn(name2, byName.get(name2) ?? []))
        turned(keys, name2, change);
      delete keys[0].ease;
      put(colors, name2, { keys: colorKeys(keys) });
    }
    this.changing = /* @__PURE__ */ new Set();
    info.colors = colors;
    return changing;
  }
  /** The changes of one name in the order of time, with any that overlap an earlier one reported and left out. */
  inTurn(name2, changes) {
    const kept = [];
    for (const change of [...changes].sort((a, b) => a.t0 - b.t0 || a.span.line - b.span.line)) {
      const prev = kept[kept.length - 1];
      if (prev === void 0 || change.t0 >= prev.t1 - EPS && change.t0 > prev.t0 + EPS) {
        kept.push(change);
        continue;
      }
      const [first2, second] = prev.span.line <= change.span.line ? [prev, change] : [change, prev];
      this.findings.at(second.span, void 0);
      this.report("E305", second.span, `"${name2}" is already changing at this time, on ${lineOf2(first2.span, second.span)}: two palettes cannot give one name a colour at once`);
    }
    return kept;
  }
};
function turned(keys, name2, { turns, over }) {
  for (const { t, colors } of turns) {
    const v = colors.get(name2);
    const last = keys[keys.length - 1];
    if (v === void 0 || same2(last.v, v))
      continue;
    if (over === void 0) {
      jump(keys, round(t), v);
      continue;
    }
    if (t > last.f + EPS)
      keys.push({ f: tidy2(t), v: last.v, ease: hold() });
    keys.push({ f: Math.max(tidy2(t + over.length), last.f), v, ease: copyEase(over.ease) });
  }
}

// packages/lang/dist/compile/piece.js
var MAX_PIECE = 5e5;
var DEFAULT_LENS = 50;
var AT_REST = new Map(PROPERTIES2.flatMap(({ scope, tracks, defaults }) => scope === "element" || tracks === null ? [] : tracks.map((track, i) => [track, defaults?.[i] ?? 0])));
var LOOK = ["lookX", "lookY", "lookZ"];
var Piece = class extends Palettes {
  lens = DEFAULT_LENS;
  sceneOf = /* @__PURE__ */ new Map();
  audio = [];
  /** The camera and finish statements written at the top level. */
  pieceMotions = [];
  /** What is added to them there. */
  pieceAdded = [];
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
  readSeed() {
    const s = this.seedStmt;
    if (s === void 0)
      return;
    const seed = this.number(s.value, "number", "the seed");
    if (seed !== void 0 && !Number.isInteger(seed))
      this.report("E209", s.value.span, "the seed is a whole number");
    else if (seed !== void 0)
      this.seed = seed;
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
        sourceIn = tidy2(frames2 / this.fps);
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
      this.report("E302", s.from.span, `the music starts ${sourceIn}s into ${quoteString(path)}, which is ${tidy2(meta.duration)}s long: there is nothing left of it to hear`);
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
        this.report("E206", s.nameSpan, `the scene "${s.name}" is already defined on ${lineOf2(first2.stmt.span, s.span)}`);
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
        const count = (n) => String(n).replace(/\B(?=(\d{3})+$)/g, ",");
        this.report("E209", s.duration?.span ?? s.span, `the piece is too long: it can have ${count(MAX_PIECE)} frames, which is ${Math.floor(MAX_PIECE / this.fps / 60)} minutes at ${this.fps} fps, and this scene ends at frame ${count(Math.ceil(cursor + frames2))}`);
        frames2 = void 0;
      }
      cursor += frames2 ?? 0;
      const end = round(cursor);
      if (frames2 !== void 0 && end <= start) {
        this.report("E303", s.duration?.span ?? s.span, `the scene "${s.name}" is shorter than one frame`);
        frames2 = void 0;
      }
      const info = { name: s.name, start, end, intent: s.intent?.value ?? null, notes: [], origin: this.origin(s), camera: {}, finish: {}, colors: {}, effects: [], transition: null };
      const rec = { stmt: s, info, t0, t1: cursor, sound: frames2 !== void 0, counter: { backdrops: 0 }, motions: [], added: [], changing: /* @__PURE__ */ new Set() };
      const before2 = this.scenes.at(-1);
      if (before2 !== void 0)
        before2.next = rec;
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
        case "moveProp":
          this.pieceAddition(s, piece2);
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
  scene(rec) {
    const { stmt, info } = rec;
    const block = this.sceneBlock(rec);
    const outside = this.changing;
    this.changing = rec.changing;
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
        case "moveProp":
          this.pieceAddition(s, block);
          break;
        case "flash":
          this.flash(s, block);
          break;
        default:
          break;
      }
    }
    this.changing = outside;
  }
  // ---- camera and finish ----
  /** A camera or finish statement, in a scene or at the top level. */
  pieceProperty(p, block) {
    this.findings.at(p.span, p.copy);
    const spec = this.property(p, "scene");
    let m;
    if (spec !== void 0) {
      m = this.motion(p, spec, block, spec.name === "look" ? block.scene?.info.origin : void 0);
      if (m !== void 0 && spec.name === "dof" && !this.readFocus(p, m))
        m = void 0;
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
  /** A `wiggle` or a `sway` of the camera or the finish. */
  pieceAddition(s, block) {
    const list2 = block.scene?.added ?? this.pieceAdded;
    const more = this.moveProp(s, "scene", block, `${block.scene?.info.name ?? TOP} ${list2.length}`);
    if (more !== void 0)
      list2.push(more);
  }
  flash(stmt, block) {
    this.findings.at(stmt.span, stmt.copy);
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
      const near = nearOf(block, "flash", stmt.span);
      const at = this.time(stmt.at, block, '"at"', near);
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
    noted(block, "flash", { t0, t1: t0 + (length ?? 0), line: stmt.span, sound: !failed, open: void 0, before: void 0 });
    if (!failed && color !== void 0 && length !== void 0) {
      this.flashes.push({ stmt, t0, t1: t0 + length, color: this.colorAt(color, block, round(t0)) });
    }
    if (stmt.id !== void 0)
      this.statement(stmt.id, stmt, round(t0), round(t0) + (length ?? 0));
  }
  /** What a colour written in a block is on a frame. */
  colorAt(color, block, frame) {
    if (Array.isArray(color))
      return color;
    const scene = block.scene ?? this.scenes.find(({ info }) => frame < info.end);
    return resolveColor({ palette: this.colors() }, scene?.info ?? null, color, frame);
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
  sceneTracks(rec, camera, finish, focus) {
    const { info, added } = rec;
    const { motions, weights, things } = this.withFocus(rec.motions, info, focus);
    const block = this.sceneBlock(rec);
    const home = (axis) => {
      const name2 = LOOK[axis];
      const still = this.pieceLooksAround ? void 0 : camera[name2];
      return tidy2(info.origin[axis] + evalTrack(still, 0, this.untouched(name2)));
    };
    const atRest = (track) => {
      const axis = LOOK.indexOf(track);
      return weights.get(track) ?? (axis < 0 ? evalTrack(camera[track] ?? finish[track], info.start, this.untouched(track)) : home(axis));
    };
    const under = (track) => {
      const piece2 = camera[track] ?? finish[track];
      if (piece2 !== void 0 && (this.pieceLooksAround || !LOOK.includes(track)))
        return copyTrack(piece2);
      return { keys: [{ f: info.start, v: atRest(track) }], ...swayed(track) };
    };
    const swayed = (track) => {
      const moves = camera[track]?.moves;
      return moves === void 0 ? {} : { moves: moves.map((m) => ({ ...m })) };
    };
    const { camera: own2, focus: ownFocus } = this.splitFocus(this.tracksOf(motions, [...CAMERA_TRACKS, ...weights.keys()], block, atRest, added, under), things);
    const inFocus = motions.some((m) => m.name === "dof") || own2.dof === void 0 ? ownFocus : focus.map(({ of, weight }) => ({ of, weight: copyTrack(weight) }));
    if (inFocus.length > 0)
      info.focus = inFocus;
    info.finish = this.tracksOf(motions, FINISH_TRACKS, block, atRest, added, under);
    const look2 = {};
    const alongOrigin = !this.pieceLooksAround || motions.some((m) => m.name === "look");
    LOOK.forEach((name2, axis) => {
      const written2 = own2[name2];
      if (written2 !== void 0)
        look2[name2] = written2;
      else if (alongOrigin && (this.pieceLooksAround || info.origin[axis] !== 0))
        look2[name2] = { keys: [{ f: info.start, v: home(axis) }], ...swayed(name2) };
    });
    info.camera = { ...look2, ...own2 };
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
        this.report("E305", second.stmt.span, `this flash overlaps the one on ${lineOf2(first2.stmt.span, second.stmt.span)}`);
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
      flash.push({ f: tidy2(start + fl.t1 - fl.t0), v: 0, ease: copyEase(EASINGS.arrive) });
      channels.forEach((keys, i) => jump(keys, start, fl.color[i]));
    }
    const track = (keys) => ({ keys });
    return { flash: track(flash), flashR: track(channels[0]), flashG: track(channels[1]), flashB: track(channels[2]) };
  }
  /** The camera and the finish: of each scene, which goes with the scene, and of the piece. */
  pieceTracks() {
    const { motions, weights, things } = this.withFocus(this.pieceMotions, null, []);
    const atRest = (track) => weights.get(track) ?? this.untouched(track);
    const { camera, focus } = this.splitFocus(this.tracksOf(motions, [...CAMERA_TRACKS, ...weights.keys()], this.piece(), atRest, this.pieceAdded), things);
    const finish = this.tracksOf(motions, FINISH_TRACKS, this.piece(), atRest, this.pieceAdded);
    this.pieceLooksAround = LOOK.some((name2) => (camera[name2]?.keys.length ?? 0) > 1);
    for (const rec of this.scenes)
      this.sceneTracks(rec, camera, finish, focus);
    return { camera, finish: { ...finish, ...this.flashTracks() }, focus };
  }
};

// packages/lang/dist/compile/compile.js
function collectRefs(ast) {
  const sources = [];
  const fonts = [];
  const includes = [];
  const given = /* @__PURE__ */ new Map();
  const give = (name2, value2) => {
    if (name2 !== void 0 && value2 !== void 0)
      given.set(name2, [...given.get(name2) ?? [], value2]);
  };
  const defs = new Map(ast.body.flatMap((s) => s.kind === "def" ? [[s.name, s]] : []));
  for (const s of everyStatement(ast.body)) {
    if (s.kind === "let")
      give(s.name, s.value);
    else if (s.kind === "def")
      for (const p of s.params)
        give(p.name, p.default);
    else if (s.kind === "use")
      s.args.forEach((a, i) => give(a.name ?? defs.get(s.name)?.params[i]?.name, a.value));
    else if (s.kind === "each")
      for (const item of s.items)
        s.names.forEach((name2, i) => give(name2, item[i]));
  }
  const add2 = (list2, item) => {
    if (!list2.includes(item))
      list2.push(item);
  };
  for (const s of everyStatement(ast.body)) {
    if (s.kind === "music" || s.kind === "imageDecl")
      add2(sources, s.path.value);
    else if (s.kind === "include")
      add2(includes, s.path.value);
    else if (s.kind === "prop" && s.name === "font" && s.chain.start[0] !== void 0) {
      const seen = /* @__PURE__ */ new Set();
      const look2 = (node2) => {
        if ("op" in node2) {
          if (node2.op === "call")
            node2.args.forEach(look2);
        } else if (node2.kind === "str")
          add2(fonts, node2.value);
        else if (node2.kind === "expr")
          look2(node2.node);
        else if (node2.kind === "ident" && !seen.has(node2.name)) {
          seen.add(node2.name);
          given.get(node2.name)?.forEach(look2);
        }
      };
      look2(s.chain.start[0]);
    }
  }
  return { sources, fonts, includes };
}
var Compiler = class extends Piece {
  ast;
  constructor(input, findings, ast) {
    super(input, findings, ast.copies ?? {});
    this.ast = ast;
  }
  run() {
    const body = this.ast.body;
    this.registerIds(body);
    this.declare(body);
    this.readProject();
    this.readTempo();
    this.readLens();
    this.readSeed();
    for (const rec of this.palette.values())
      this.paletteColor(rec);
    this.readScenes(body);
    for (const rec of this.marks.values())
      this.markFrame(rec, rec.stmt.nameSpan);
    this.readPalettes();
    this.walk(body);
    this.readMasks();
    this.findings.back(null);
    this.readMusic();
    const { camera, finish, focus } = this.pieceTracks();
    if (this.scenes.length === 0) {
      this.report("W404", this.project?.span ?? FIRST, 'the piece has no scenes, so it has no length: add one, such as "scene one for 2s:"');
    }
    this.warnUnused();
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
      palette: this.colors(),
      sources: this.sources,
      layers: [...this.globalBackdrops, ...this.layers],
      glyphs: this.glyphs,
      camera: { lens: this.lens, tracks: camera, ...focus.length === 0 ? {} : { focus } },
      finish,
      audio: this.audio,
      marks,
      scenes: this.scenes.map((s) => s.info),
      statements: this.statements
    };
  }
};
function eachInclude(includes, of) {
  const out = {};
  for (const [written2, text2] of Object.entries(includes ?? {})) {
    const path = plainPath(written2);
    if (!Object.hasOwn(out, path))
      put(out, path, of(text2, path));
  }
  return out;
}
function expandParsed(parsed, file, includes = {}) {
  const before2 = [parsed, ...Object.values(includes)].flatMap((p) => p.diagnostics);
  if (before2.some((d) => d.severity === "error"))
    return { ast: parsed.ast, diagnostics: before2, stopped: true };
  const trees = {};
  for (const [path, { ast }] of Object.entries(includes))
    put(trees, path, ast);
  const expanded = expand(parsed.ast, trees, file);
  return before2.length === 0 ? expanded : { ...expanded, diagnostics: [...before2, ...expanded.diagnostics] };
}
function compileExpanded(expanded, input) {
  const { ast, stopped } = expanded;
  let timeline = null;
  let diagnostics = expanded.diagnostics;
  if (!stopped) {
    const findings = new Findings(input.file);
    timeline = new Compiler(input, findings, ast).run();
    diagnostics = [...diagnostics, ...findings.list(ast.copies)];
  }
  const files = [.../* @__PURE__ */ new Set([input.file, ...diagnostics.map((d) => d.file)])];
  const sorted = [...diagnostics].sort((a, b) => files.indexOf(a.file) - files.indexOf(b.file) || a.line - b.line || a.col - b.col);
  return { timeline: sorted.some((d) => d.severity === "error") ? null : timeline, diagnostics: sorted };
}

// packages/lang/dist/pipeline.js
var FRAMES_AT_ONCE = 30;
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
var own = (record, key) => record !== void 0 && Object.hasOwn(record, key) ? record[key] : void 0;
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
  hashes;
  parsed = null;
  expanded = null;
  compiled = null;
  good = null;
  /** The hashes of the letters of texts. A compile hands on those of the scenes that it takes over from the one before. */
  letters = /* @__PURE__ */ new WeakMap();
  revision = 0;
  /** How many states have been stored. */
  taken = 0;
  /**
   * `settings` go into every segment's hash and are fixed for the project's
   * life: they are copied here, and a project for other settings is another
   * `Project`. `hash` must give the same string for the same text, every time,
   * and different strings for different texts as surely as SHA-256 does:
   * everything the project takes for unchanged, it takes on the word of this
   * function.
   */
  constructor(settings, hash2, { hashes = true } = {}) {
    this.settings = { ...settings };
    this.hash = hash2;
    this.hashes = hashes;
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
      if (step.done !== true)
        continue;
      step.value.keep();
      return step.value.state;
    }
  }
  /**
   * Says what `update` would make of an input, for a caller that wants to see
   * it first, or that has others waiting: `pause` is called after every few
   * frames that are worked out, which is where the time goes in a long piece,
   * and the work goes on when what it returns has resolved.
   */
  async attempt(input, pause) {
    const steps = this.steps(input);
    for (; ; ) {
      const step = steps.next();
      if (step.done === true)
        return step.value;
      await pause?.();
    }
  }
  *steps(input) {
    const { taken } = this;
    const parsed = {
      main: this.parseStage(input.text, input.file, false, this.parsed?.main),
      includes: eachInclude(input.includes, (text2, path) => this.parseStage(text2, path, true, own(this.parsed?.includes, path)))
    };
    const expanded = this.expandStage(parsed, input.file);
    const compiled2 = this.compileStage(expanded, input);
    const before2 = this.good;
    const timeline = compiled2.out.timeline;
    let good = before2;
    let revision = this.revision;
    let dirty = [];
    if (timeline !== null && compiled2.print !== null && (before2 === null || timeline !== before2.timeline)) {
      const frames3 = !this.hashes ? [] : before2 !== null && before2.print.picture === compiled2.print.picture ? before2.frames : yield* this.draw(timeline, before2);
      const segments2 = !this.hashes ? [] : before2 !== null && frames3 === before2.frames ? before2.segments : this.cut(timeline, frames3);
      dirty = dirtySegments(before2 === null ? [] : before2.segments, segments2);
      good = { timeline, print: compiled2.print, frames: frames3, segments: segments2 };
      revision++;
    }
    const { timeline: shown, frames: frames2, segments } = good ?? { timeline: null, frames: [], segments: [] };
    const dirtyRanges = frameRanges(dirty, segments);
    return {
      state: { revision, timeline: shown, diagnostics: compiled2.out.diagnostics, frames: frames2, segments, dirty, dirtyRanges },
      // Everything has been worked out, and is stored in one go.
      keep: () => {
        if (this.taken !== taken)
          return false;
        this.taken++;
        this.parsed = parsed;
        this.expanded = expanded;
        this.compiled = compiled2;
        this.good = good;
        this.revision = revision;
        return true;
      }
    };
  }
  /** Text → tree. */
  parseStage(text2, file, included, last) {
    const key = this.hash(exactText([file, text2]));
    if (last !== void 0 && last.key === key)
      return last;
    const out = parse(text2, file, included);
    const hash2 = this.hash(exactText([out.ast, out.diagnostics]));
    return last !== void 0 && last.hash === hash2 ? { key, out: last.out, hash: hash2 } : { key, out, hash: hash2 };
  }
  /** Tree → plain tree. */
  expandStage({ main, includes }, file) {
    const last = this.expanded;
    const key = exactText([file, main.hash, Object.entries(includes).map(([path, memo]) => [path, memo.hash])]);
    if (last !== null && last.key === key)
      return last;
    const trees = {};
    for (const [path, memo] of Object.entries(includes))
      put(trees, path, memo.out);
    return { key, out: expandParsed(main.out, file, trees) };
  }
  /** Plain tree → timeline. */
  compileStage(expanded, input) {
    const last = this.compiled;
    const key = this.hash(exactText([expanded.key, input.sources, input.fonts.key]));
    if (last !== null && last.key === key)
      return last;
    const out = compileExpanded(expanded.out, input);
    if (out.timeline === null)
      return { key, out, print: null };
    const { statements, ...picture } = out.timeline;
    const print2 = { picture: this.hash(exactText(picture)), lines: this.hash(exactText(statements)) };
    const good = this.good;
    if (good !== null && good.print.picture === print2.picture && good.print.lines === print2.lines) {
      return { key, out: { timeline: good.timeline, diagnostics: out.diagnostics }, print: good.print };
    }
    return { key, out, print: print2 };
  }
  /** Timeline → frames. Run only when the picture's hash has changed; `before` is what it was last. */
  *draw(timeline, before2) {
    const keyOf = frameKeys(timeline, this.hash, this.letters);
    const was = before2 === null || before2.timeline.fps !== timeline.fps ? [] : before2.frames;
    const frames2 = was.slice(0, timeline.duration);
    let left = FRAMES_AT_ONCE;
    for (const { from, to } of before2 === null ? [{ from: 0, to: timeline.duration }] : mayDiffer(before2.timeline, timeline)) {
      for (let frame = from; frame < to; frame++) {
        frames2[frame] = keyOf(frame);
        if (--left > 0)
          continue;
        left = FRAMES_AT_ONCE;
        yield;
      }
    }
    return frames2.length === was.length && frames2.every((key, frame) => key === was[frame]) ? was : frames2;
  }
  /** Frames → segments. */
  cut(timeline, frames2) {
    return segmentRanges(timeline).map(({ index, start, end }) => ({ index, start, end, hash: this.hash(segmentKey(timeline, frames2.slice(start, end), this.settings)) }));
  }
};

// packages/lang/dist/board/tiles.js
var NEARLY2 = 0.9;
function tile(count, shape, { side: side2, gap, strip, largest: largest2 }) {
  const share = (n) => (side2 - gap * (n + 1)) / n;
  const pixels = (length) => Math.max(1, Math.floor(length + 1e-6));
  const tilings = Array.from({ length: count }, (_, i) => {
    const columns = i + 1;
    const rows = Math.ceil(count / columns);
    const scale2 = Math.min(largest2, share(columns) / shape.width, (share(rows) - strip) / shape.height);
    return { columns, rows, width: pixels(shape.width * scale2), height: pixels(shape.height * scale2) };
  });
  const area = ({ columns, rows, width, height }) => (columns * (width + gap) + gap) * (rows * (height + strip + gap) + gap);
  const widest = Math.max(...tilings.map(({ width }) => width));
  return tilings.filter(({ width }) => width >= NEARLY2 * widest).reduceRight((best2, tiling) => area(tiling) < area(best2) ? tiling : best2);
}

// packages/media/dist/disk.js
import { randomBytes } from "node:crypto";
import { open, readdir, stat, unlink } from "node:fs/promises";
import { join as join2 } from "node:path";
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
var temporaryIn = (folder) => join2(folder, `.vs-${process.pid}-${randomBytes(6).toString("hex")}.part`);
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
    const file = join2(folder, name2);
    const info = await stat(file).catch(() => null);
    if (info === null || isAlive(Number(pid)) && Date.now() - info.mtimeMs < ABANDONED_MS)
      continue;
    await discard(file);
  }
}

// packages/media/dist/folders.js
import { existsSync, readFileSync } from "node:fs";
import { dirname, join as join3, resolve } from "node:path";
import { fileURLToPath } from "node:url";
var here = dirname(fileURLToPath(import.meta.url));
var PLACES = [["packages", "media", "src"], ["packages", "media", "dist"], ["plugin", "dist"]];
function repository(from = here) {
  for (const place3 of PLACES) {
    const root = join3(from, ...place3.map(() => ".."));
    if (join3(root, ...place3) !== resolve(from))
      continue;
    try {
      const { name: name2 } = JSON.parse(readFileSync(join3(root, "package.json"), "utf8"));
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
    editorDir: first([join3(here, "editor"), join3(here, "..", "..", "editor", "dist")]),
    fontsDir: first([join3(here, "fonts"), join3(here, "..", "..", "engine", "assets", "fonts")])
  };
}
function setupCommand(dataDir) {
  const script = first([join3(here, "..", "scripts", "setup.mjs"), join3(here, "..", "..", "..", "plugin", "scripts", "setup.mjs")]);
  return `node "${script}" --data "${dataDir}" --only ffmpeg,playwright`;
}

// packages/media/dist/toolchain.js
import { existsSync as existsSync2, readFileSync as readFileSync2 } from "node:fs";
import { isAbsolute, join as join4, relative, resolve as resolve2, sep } from "node:path";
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
    return join4(root, ".vsdata");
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
  const manifestPath = join4(dir, "toolchain.json");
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
    const written2 = ff[name2];
    if (typeof written2 !== "string" || written2 === "")
      throw missing(`toolchain.json names no ${name2}`);
    const path = resolve2(dir, written2);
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
  const playwright = module !== null && isInside(dir, module) && existsSync2(join4(module, "package.json")) ? module : null;
  return { dataDir: dir, ffmpeg, ffprobe, encoders, playwright };
}

// packages/media/dist/session.js
import { readFile as readFile2, stat as stat4 } from "node:fs/promises";
import { basename as basename2, dirname as dirname4, isAbsolute as isAbsolute3, join as join7, relative as relative2, resolve as resolve6, sep as sep2 } from "node:path";

// packages/lang/dist/node/hash.js
import { createHash } from "node:crypto";
function sha256(text2) {
  return createHash("sha256").update(text2, "utf8").digest("hex");
}

// packages/lang/dist/node/load.js
import { basename, dirname as dirname2, isAbsolute as isAbsolute2, join as join5, normalize as normalize2 } from "node:path";
var NO_FONTS = { families: [], key: "none", face: () => null };
var MAX_INCLUDES = 256;
var namesFont = (tree) => [...everyStatement(tree.body)].some((s) => s.kind === "prop" && s.name === "font" && s.chain.start[0] !== void 0 && s.chain.start[0].kind !== "str");
async function loadProject(entry2, io) {
  const text2 = await io.readFile(entry2);
  const file = basename(entry2);
  const folder = dirname2(entry2);
  const sources = {};
  const known = /* @__PURE__ */ new Map();
  const includes = {};
  const texts = /* @__PURE__ */ new Map([[normalize2(entry2), text2]]);
  const { ast } = parse(text2, file);
  const named2 = collectRefs(ast);
  const placeOf = (written2) => isAbsolute2(written2) ? normalize2(written2) : join5(folder, written2);
  const hasText = (tree) => [...everyStatement(tree.body)].some((s) => s.kind === "element" && s.element === "text");
  let texted = hasText(ast);
  const trees = {};
  const paths = [...named2.sources];
  const files = [...named2.includes];
  const fontNames = [...named2.fonts];
  for (let i = 0; i < files.length && texts.size <= MAX_INCLUDES; i++) {
    const written2 = files[i];
    if (written2 === "" || isNetworkPath(written2) || Object.hasOwn(includes, written2))
      continue;
    const path = placeOf(written2);
    let content = texts.get(path);
    if (content === void 0) {
      try {
        content = await io.readFile(path);
      } catch {
        continue;
      }
      texts.set(path, content);
      const included = parse(content, written2, true).ast;
      put(trees, written2, included);
      const more = collectRefs(included);
      paths.push(...more.sources);
      files.push(...more.includes);
      fontNames.push(...more.fonts);
      texted ||= hasText(included);
    }
    put(includes, written2, content);
  }
  for (const written2 of paths) {
    if (Object.hasOwn(sources, written2))
      continue;
    let meta = null;
    if (written2 !== "" && !isNetworkPath(written2)) {
      const path = placeOf(written2);
      const seen = known.get(path);
      if (seen !== void 0)
        meta = seen;
      else {
        meta = await io.probe(path) ?? null;
        known.set(path, meta);
      }
    }
    put(sources, written2, meta);
  }
  let fonts = NO_FONTS;
  if (texted) {
    if ([ast, ...Object.values(trees)].some(namesFont))
      fontNames.push(...collectRefs(expand(ast, trees, file).ast).fonts);
    const fontFiles = [...new Set(fontNames)].filter((written2) => isFontFile(written2) && !isNetworkPath(written2));
    const { book, problems } = await io.fonts(fontFiles.map((written2) => ({ written: written2, path: placeOf(written2) })));
    fonts = book;
    for (const [written2, problem] of Object.entries(problems))
      put(sources, written2, problem);
  }
  return { file, text: text2, sources, fonts, ...files.length > 0 && { includes } };
}

// packages/lang/dist/node/index.js
var fontTools = () => import("./fonts-63OC2NNO.mjs");

// packages/media/dist/hashes.js
import { createHash as createHash2 } from "node:crypto";
import { createReadStream } from "node:fs";
import { mkdir, readFile, rename, rm, stat as stat2, writeFile } from "node:fs/promises";
import { dirname as dirname3, join as join6, resolve as resolve3 } from "node:path";
var FORMAT_VERSION = 1;
var MAX_READS = 3;
async function sha256File(path) {
  const hash2 = createHash2("sha256");
  for await (const chunk of createReadStream(path))
    hash2.update(chunk);
  return hash2.digest("hex");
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
    const { size: size2, mtimeMs, hash: hash2 } = value2;
    if (typeof size2 === "number" && typeof mtimeMs === "number" && typeof hash2 === "string" && /^[0-9a-f]{64}$/.test(hash2)) {
      entries.set(path, { size: size2, mtimeMs, hash: hash2 });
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
    this.file = join6(resolve3(cacheDir), "hashes.json");
  }
  /**
   * SHA-256 of the file's bytes, as lowercase hex. The file is read only when it
   * is new to the cache or its size or modification time changed; entries are
   * keyed by absolute path, so every spelling of a path shares one.
   *
   * Rejects with the file system's error (`ENOENT`, …) when the file cannot be read.
   */
  async hashFile(path) {
    const absolute = resolve3(path);
    const entries = await this.load();
    let hash2 = "";
    for (let read2 = 0; read2 < MAX_READS; read2++) {
      const before2 = await stat2(absolute);
      const known = entries.get(absolute);
      if (known && sameStamp(known, before2))
        return known.hash;
      hash2 = await sha256File(absolute);
      if (sameStamp(before2, await stat2(absolute))) {
        entries.set(absolute, { size: before2.size, mtimeMs: before2.mtimeMs, hash: hash2 });
        await this.save(entries);
        return hash2;
      }
    }
    return hash2;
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
function sourceId(hash2) {
  return hash2.slice(0, 16);
}

// packages/media/dist/probe.js
import { execFile } from "node:child_process";
import { open as open2, stat as stat3 } from "node:fs/promises";
import { resolve as resolve5 } from "node:path";

// packages/media/dist/ffpath.js
import { resolve as resolve4, toNamespacedPath } from "node:path";
var ffFile = (path) => `file:${toNamespacedPath(resolve4(path))}`;

// packages/media/dist/picture.js
var HEAD_BYTES = 256 * 1024;
var HEIC_BRANDS = ["heic", "heix", "hevc", "hevx", "heim", "heis", "mif1", "msf1"];
var text = (head2, from, to) => head2.toString("latin1", from, to);
function pictureKind2(head2) {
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
      return some2({ width: head2.readUInt16LE(26) & 16383, height: head2.readUInt16LE(28) & 16383 });
    default:
      return null;
  }
}
var some2 = (size2) => size2.width > 0 && size2.height > 0 ? size2 : null;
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
    const named2 = (list2, type) => list2.find((box) => box.type === type);
    const meta = inside(named2(boxes(head2, 0, bytes) ?? [], "meta"), 4);
    const primary = named2(meta, "pitm");
    const table = inside(named2(meta, "iprp"));
    const owners = named2(table, "ipma");
    if (primary === void 0 || owners === void 0)
      return null;
    const item = head2[primary.from] === 0 ? head2.readUInt16BE(primary.from + 4) : head2.readUInt32BE(primary.from + 4);
    const properties = inside(named2(table, "ipco"));
    const longIds = head2[owners.from] > 0;
    const longIndexes = (head2[owners.from + 3] & 1) === 1;
    let at = owners.from + 8;
    for (let left = head2.readUInt32BE(owners.from + 4); left > 0 && at < owners.to; left--) {
      const id = longIds ? head2.readUInt32BE(at) : head2.readUInt16BE(at);
      at += longIds ? 4 : 2;
      const count = head2[at++];
      const own2 = [];
      for (let i = 0; i < count; i++, at += longIndexes ? 2 : 1) {
        const place3 = longIndexes ? head2.readUInt16BE(at) & 32767 : head2[at] & 127;
        if (place3 > 0 && properties[place3 - 1] !== void 0)
          own2.push(properties[place3 - 1]);
      }
      if (id !== item)
        continue;
      const size2 = named2(own2, "ispe");
      if (size2 === void 0)
        return null;
      const turn3 = named2(own2, "irot");
      const [width, height] = [head2.readUInt32BE(size2.from + 4), head2.readUInt32BE(size2.from + 8)];
      return some2(turn3 !== void 0 && (head2[turn3.from] & 1) === 1 ? { width: height, height: width } : { width, height });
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
  const order2 = text(tiff, 0, 2);
  if (order2 !== "II" && order2 !== "MM")
    return 1;
  const u16 = (at) => order2 === "II" ? tiff.readUInt16LE(at) : tiff.readUInt16BE(at);
  const u32 = (at) => order2 === "II" ? tiff.readUInt32LE(at) : tiff.readUInt32BE(at);
  if (u16(2) !== 42)
    return 1;
  const directory = u32(4);
  if (directory + 2 > tiff.length)
    return 1;
  const count = u16(directory);
  for (let i = 0; i < count; i++) {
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
  const moving2 = streams.some((s) => s.codec_type === "video" && toNumber(s.disposition?.attached_pic) !== 1);
  if (moving2 && report.format?.format_name !== "tty")
    return { problem: "it is a video, and video is not supported yet" };
  if (moving2 || audio.length === 0)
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
  const kind = pictureKind2(head2);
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
  const reader2 = kind === null ? void 0 : READERS[kind];
  const report = await ffprobeReport(tc, [...REPORT_ARGS, ...reader2 === void 0 ? [] : ["-f", reader2], ffFile(absolute)]);
  if (!report)
    return kind === null ? neither(path) : DAMAGED;
  const meta = classify2(report, path, kind);
  return "kind" in meta && isOnItsSide(kind, head2) ? { ...meta, width: meta.height, height: meta.width } : meta;
}

// packages/media/dist/session.js
var DEFAULT_EXPORT_SETTINGS = Object.freeze({ codec: "avc", bitrate: 12e6, engine: "unversioned", scale: 1 });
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
  /** The same for the font files, by the path as the script has it: that is what the font goes by. */
  fonts = /* @__PURE__ */ new Map();
  /** Source id to the absolute path of a file with that content. */
  paths = /* @__PURE__ */ new Map();
  current;
  source = "";
  named = [];
  unread = null;
  /** The refresh or attempt that is running or was last asked for, so that two never overlap. */
  tail = Promise.resolve();
  constructor(entry2, tc, settings, options) {
    this.entry = entry2;
    this.folder = dirname4(entry2);
    this.cacheDir = join7(this.folder, ".videoscript", "cache");
    this.toolchain = tc;
    this.settings = Object.freeze({ ...settings });
    this.project = new Project(settings, sha256, options);
    this.hashes = new HashCache(this.cacheDir);
  }
  /**
   * Opens a project and compiles it once. A file full of errors opens like
   * any other: its state has diagnostics and no timeline.
   *
   * `settings` fill in for `DEFAULT_EXPORT_SETTINGS` and are fixed for the
   * session's life; they are part of every segment's hash. With `hashes: false`
   * there are none, and nothing can be exported: that is for whoever only
   * looks at the piece, since they are most of the work for a long one.
   *
   * @throws VsError `X002` when the entry cannot be read, and `X001` when a
   *   file it names has to be probed and ffprobe cannot be started.
   */
  static async open(entry2, tc, settings = {}, options = {}) {
    const full = { ...DEFAULT_EXPORT_SETTINGS };
    if (settings.codec !== void 0)
      full.codec = settings.codec;
    if (settings.bitrate !== void 0)
      full.bitrate = settings.bitrate;
    if (settings.engine !== void 0)
      full.engine = settings.engine;
    if (settings.scale !== void 0)
      full.scale = settings.scale;
    const session = new _Session(resolve6(entry2), tc, full, options);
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
    return this.inTurn(() => this.reload());
  }
  /**
   * What the project would be with this text in the script. The files that it
   * names are read from the disk; the script is not, and is not written.
   *
   * Once the text has been saved, `keep` spares the next refresh from working
   * all of it out again. It answers false, and changes nothing, when the
   * session has taken another state since the attempt began.
   *
   * Rejects as `refresh` does.
   */
  attempt(text2) {
    return this.inTurn(() => this.compile(text2));
  }
  inTurn(work) {
    const run2 = this.tail.then(work);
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
  /** The files the script names, those in the files it includes too, as absolute paths. They need not be there. */
  files() {
    return this.named;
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
    const { keep } = await this.compile();
    keep();
    return this.current;
  }
  /** What the project is with the script as it is on the disk, or with `text` in its place. */
  async compile(text2) {
    const io = {
      fonts: (files) => this.openFonts(files),
      readFile: async (path) => {
        if (text2 !== void 0 && resolve6(path) === this.entry)
          return text2;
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
    const attempt2 = await this.project.attempt(input, () => {
      if (performance.now() - since < LONGEST_TURN_MS)
        return void 0;
      return new Promise((resume) => setImmediate(() => {
        since = performance.now();
        resume();
      }));
    });
    return {
      state: attempt2.state,
      keep: () => {
        if (!attempt2.keep())
          return false;
        this.source = input.text;
        this.named = [...Object.keys(input.includes ?? {}), ...Object.keys(input.sources)].map((path) => resolve6(this.folder, path));
        this.unread = null;
        this.current = attempt2.state;
        return true;
      }
    };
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
      let hash2;
      try {
        hash2 = await this.hashes.hashFile(absolute);
      } catch {
        return gone();
      }
      meta = { id: sourceId(hash2), path: this.shownPath(absolute), kind: found.kind, duration: found.duration, width: found.width, height: found.height };
    }
    this.probes.set(absolute, { ...stamp, meta });
    return this.remember(absolute, meta);
  }
  /** The loader's fonts: the ones that come with Videoscript, and those in the files that the script names. */
  async openFonts(files) {
    const { FontProblem, bundledFonts, joinBooks, openFontFile } = await fontTools();
    const { fontsDir } = assetFolders();
    const books = [];
    try {
      books.push(bundledFonts(fontsDir));
    } catch (error) {
      throw new VsError("X007", `the fonts that come with Videoscript cannot be read from "${fontsDir}": ${error instanceof FontProblem ? error.message : fileProblem(error)}`);
    }
    const problems = {};
    for (const { written: written2, path } of files) {
      let opened;
      try {
        const { size: size2, mtimeMs } = await stat4(path);
        const known = this.fonts.get(written2);
        if (known?.size === size2 && known.mtimeMs === mtimeMs)
          opened = known;
        else
          opened = { size: size2, mtimeMs, font: openFontFile(written2, await readFile2(path)) };
      } catch (error) {
        this.fonts.delete(written2);
        const code = error?.code;
        problems[written2] = code === "ENOENT" || code === "ENOTDIR" ? null : { problem: error instanceof FontProblem ? error.reason : fileProblem(error) };
        continue;
      }
      this.fonts.set(written2, opened);
      books.push(opened.font);
    }
    return { book: books.length === 1 ? books[0] : joinBooks(books), problems };
  }
  remember(absolute, meta) {
    if ("id" in meta)
      this.paths.set(meta.id, absolute);
    return meta;
  }
};

// packages/media/dist/sheets.js
import { mkdir as mkdir2, open as open3, rename as rename2 } from "node:fs/promises";
import { dirname as dirname5 } from "node:path";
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
    const file = await open3(path, "r");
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
function cannotWrite(path, error) {
  return new VsError("X003", `cannot write "${path}": ${inUse(error) ? "it is open in another program: close it there and try again" : fileProblem(error)}`);
}
async function writePictures(pictures, command, { own: own2 = false, signal } = {}) {
  if (pictures.length === 0)
    return;
  const folder = dirname5(pictures[0].path);
  const parts = pictures.map(() => temporaryIn(folder));
  try {
    for (const [i, { path, png }] of pictures.entries()) {
      signal?.throwIfAborted();
      try {
        await mkdir2(folder, { recursive: true });
        await writeThrough(parts[i], marked(png));
      } catch (error) {
        throw new VsError("X003", `cannot write "${path}": ${fileProblem(error)}`);
      }
    }
    if (!own2)
      for (const { path } of pictures)
        await refuseTheirs(path, command);
    signal?.throwIfAborted();
    for (const [i, { path }] of pictures.entries()) {
      try {
        await patiently(() => rename2(parts[i], path), signal);
      } catch (error) {
        signal?.throwIfAborted();
        throw cannotWrite(path, error);
      }
    }
  } finally {
    for (const part of parts)
      await discard(part);
    await clearAway(folder);
  }
}

// packages/media/dist/browser.js
import { createRequire } from "node:module";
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
  for (const place3 of places) {
    try {
      const { chromium } = require2(place3);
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
  const lost2 = new Promise((resolve10) => {
    gone = () => resolve10("lost");
  });
  page.once("crash", gone);
  page.once("close", gone);
  try {
    const said = page.waitForFunction(() => /^vs:(done|error)/.test(document.title) ? document.title : false, void 0, { timeout: timeoutMs, polling: 100 }).then((title2) => title2.jsonValue());
    said.catch(() => void 0);
    const title = await Promise.race([said, lost2]).catch((error) => {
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

// packages/media/dist/export.js
import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import { statSync } from "node:fs";
import { mkdir as mkdir3, rename as rename3, stat as stat5, writeFile as writeFile2 } from "node:fs/promises";
import { basename as basename3, dirname as dirname6, extname, isAbsolute as isAbsolute4, join as join8, relative as relative3, resolve as resolve7, sep as sep3, toNamespacedPath as toNamespacedPath2 } from "node:path";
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
function segmentFile(cacheDir, hash2) {
  return join8(cacheDir, "segments", `${hash2}.mp4`);
}
var UnknownExport = class extends VsError {
  constructor() {
    super("X103", "nothing to export: no such export is open here (the server was started again since, or many others were begun): begin it again");
    this.name = "UnknownExport";
  }
};
var DEVICE = /^(?:con|prn|aux|nul|conin\$|conout\$|(?:com|lpt)[0-9¹²³])(?:\.|$)/i;
var MAX_NAME_BYTES = 200;
function exportFileName(name2, what2 = "") {
  const tidy5 = name2.replace(new RegExp('[<>:"/\\\\|?*]|\\p{Cc}|\\p{Cs}', "gu"), "_").replace(/^[. ]+/, "");
  let stem = "";
  let bytes = Buffer.byteLength(`_${what2}.mp4`);
  for (const letter of tidy5) {
    bytes += Buffer.byteLength(letter);
    if (bytes > MAX_NAME_BYTES)
      break;
    stem += letter;
  }
  stem = `${stem.replace(/[. ]+$/, "") || "video"}${what2}`;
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
function unfit(seen, segment, format2, decoded) {
  const stream = seen?.streams[0];
  if (seen === null || stream === void 0)
    return "it cannot be read as a video";
  if (seen.streams.length !== 1)
    return `it has ${seen.streams.length} streams, and a segment is one stream of pictures`;
  if (stream.codec_type !== "video" || stream.codec_name !== "h264")
    return `it is ${stream.codec_name ?? "of an unknown kind"}, not h264`;
  if (stream.width !== format2.width || stream.height !== format2.height)
    return `it is ${stream.width}x${stream.height}, not ${format2.width}x${format2.height}`;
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
  const should = wanted / format2.fps;
  if (!(Math.abs(lasts - should) <= 0.5 / format2.fps))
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
function musicGraph({ timeline, from, to }) {
  const samples = (frames2) => Math.round(frames2 * SAMPLE_RATE / timeline.fps);
  const clips = timeline.audio.map((clip, i) => {
    const delay = samples(clip.start) > 0 ? `,adelay=delays=${samples(clip.start)}S:all=1` : "";
    return `[${i + 1}:a:0]atrim=start=${clip.sourceIn.toFixed(6)},asetpts=PTS-STARTPTS,volume=${clip.gainDb.toFixed(6)}dB,aresample=${SAMPLE_RATE},aformat=sample_fmts=fltp:channel_layouts=stereo${delay}[clip${i}]`;
  });
  const all = timeline.audio.map((_, i) => `[clip${i}]`).join("");
  const mixed = timeline.audio.length > 1 ? `amix=inputs=${timeline.audio.length}:duration=longest:normalize=0,` : "";
  const [first2, end] = [samples(from), samples(to)];
  const cut = first2 === 0 ? `atrim=end_sample=${end}` : `atrim=start_sample=${first2}:end_sample=${end},asetpts=PTS-STARTPTS`;
  return [...clips, `${all}${mixed}apad=whole_len=${end},${cut}[music]`].join(";");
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
async function each2(items, atOnce, work) {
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
function nothingIn(from, to, duration) {
  const has = `the piece has the frames 0 to ${duration - 1}`;
  if (!Number.isInteger(from) || from < 0 || from >= duration)
    return `the part begins at frame ${from}, and ${has}`;
  if (!Number.isInteger(to) || to > duration)
    return `the part ends before frame ${to}, and ${has}`;
  return from < to ? null : `the part begins at frame ${from} and ends before frame ${to}, so there is no frame in it`;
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
    this.folder = dirname6(session.entry);
    this.segmentsDir = dirname6(segmentFile(session.cacheDir, ""));
    this.outDir = join8(dirname6(session.cacheDir), "out");
  }
  /**
   * Begins an export of the project as the session has it now: the last
   * timeline that compiled, or the `part` of it that is wanted. `missing` are
   * the segments of `all` that have to be drawn, from that same timeline, and
   * handed to `putSegment` before `finish` is called with the job's id.
   *
   * The hashes are for `bitrate`, in bits per second. For the whole piece at
   * the session's own bitrate they are those of the session's state.
   *
   * @throws VsError `X103` when there is no timeline or it has no length;
   *   `X104` when there is no frame in the part, or one that the piece has not;
   *   `X002` when the music is no longer the file the timeline was made with.
   * @throws RangeError when the bitrate is not a whole number from
   *   `MIN_BITRATE` to `MAX_BITRATE`.
   */
  begin(bitrate, part = {}) {
    this.stopping.signal.throwIfAborted();
    if (!Number.isInteger(bitrate) || bitrate < MIN_BITRATE || bitrate > MAX_BITRATE) {
      throw new RangeError(`the bitrate is a whole number of bits per second from ${MIN_BITRATE} to ${MAX_BITRATE}, not ${String(bitrate)}`);
    }
    const { timeline, frames: frames2 } = this.session.state();
    if (timeline === null)
      throw new VsError("X103", "nothing to export: the project has errors and has not compiled yet");
    const { duration } = timeline;
    if (!(duration > 0))
      throw new VsError("X103", "nothing to export: the piece has no length, because it has no scenes");
    if (frames2.length !== duration)
      throw new Error("nothing of this session can be exported: it was opened without the hashes of its frames");
    const { from = 0, to = duration, scale: scale2 = this.session.settings.scale } = part;
    const why = nothingIn(from, to, duration);
    if (why !== null)
      throw new VsError("X104", `nothing to render: ${why}`);
    const settings = { ...this.session.settings, bitrate, scale: scale2 };
    const segments = segmentRanges(timeline, from, to).map((range) => ({ ...range, hash: sha256(segmentKey(timeline, frames2.slice(range.start, range.end), settings)) }));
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
    const what2 = `${from === 0 && to === duration ? "" : `-${from}-${to}`}${scale2 === 1 ? "" : "-draft"}`;
    this.jobs.set(jobId, { timeline, from, to, format: { ...videoSize(timeline, scale2), fps: timeline.fps }, what: what2, segments, bitrate, sources });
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
   * export's frame size and rate, 8-bit 4:2:0, and exactly the segment's
   * frames, the first of them a key frame. It is decoded in full to see that
   * it is. Only then does it get the name under which it is trusted; whatever
   * happens before that, nothing of it is left.
   *
   * @throws VsError `X102` when no open job has a segment of that hash, or the
   *   file is not that segment; `X003` when the cache cannot be written.
   */
  putSegment(hash2, data) {
    return this.track(async (signal) => {
      const { segment, format: format2 } = this.awaited(hash2);
      const invalid = (why) => new VsError("X102", `invalid segment (frames ${segment.start} to ${segment.end - 1}): ${why}`);
      const broken = incomplete(data);
      if (broken !== null)
        throw invalid(broken);
      const file = segmentFile(this.session.cacheDir, hash2);
      const temporary = temporaryIn(this.segmentsDir);
      try {
        await this.writing(this.segmentsDir, async () => {
          await mkdir3(this.segmentsDir, { recursive: true });
          await this.clear(this.segmentsDir);
          await writeThrough(temporary, data);
        });
        const seen = await this.probe(temporary, "frames", signal);
        const why = unfit(seen, segment, format2, true);
        if (why !== null)
          throw invalid(why);
        const { size: size2, mtimeMs } = await stat5(temporary);
        try {
          await rename3(temporary, file);
        } catch (error) {
          if (!inUse(error))
            throw error;
          if (unfit(await this.probe(file, "frames", signal), segment, format2, true) === null)
            return;
          await this.writing(this.segmentsDir, () => patiently(() => rename3(temporary, file), signal));
        }
        this.known.set(hash2, { size: size2, mtimeMs, stream: seen.streams[0] });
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
  awaited(hash2) {
    if (HASH.test(hash2)) {
      for (const { segments, format: format2, bitrate } of this.jobs.values()) {
        const segment = segments.find((s) => s.hash === hash2);
        if (segment !== void 0)
          return { segment, format: format2, bitrate };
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
      await mkdir3(this.segmentsDir, { recursive: true });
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
   * `.videoscript/out/<project name>.mp4` when left out, where a part has its
   * frames in the name and a draft the word. A file that is there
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
      const picture = await this.ready(job, signal);
      for (const clip of timeline.audio) {
        const file = job.sources.get(clip.source);
        if (!isUnchanged(file, look(file.path)))
          throw this.musicChanged(timeline, clip.source);
      }
      const temporary = temporaryIn(dirname6(output));
      try {
        await this.prepare(output, job);
        const problem = await this.join(job, picture, temporary, signal);
        const seen = problem === null ? await this.probe(temporary, "packets", signal) : null;
        const made2 = { frames: Number(seen?.streams[0]?.nb_read_packets), seconds: Number(seen?.streams[0]?.duration) };
        if (problem !== null || !isWhole(seen, made2, job)) {
          const damaged = await this.weed(job, signal);
          if (damaged > 0)
            throw this.missing(damaged, job, "damaged in the cache");
          throw new VsError("X003", `cannot write "${this.shown(output)}": ${problem ?? "the segments did not join into the whole piece"}`);
        }
        await this.writing(output, () => patiently(() => rename3(temporary, output), signal), "it is open in another program: close it there and export again");
        return { output, ...made2 };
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
  outputOf({ timeline, what: what2 }, out) {
    return out === void 0 ? join8(this.outDir, exportFileName(timeline.name, what2)) : resolve7(out);
  }
  /** Makes the folders of an output, and makes sure that a file can be written there under its name. */
  async prepare(output, job) {
    const refused2 = (why) => new VsError("X003", `cannot write "${this.shown(output)}": ${why}`);
    if (extname(output).toLowerCase() !== ".mp4")
      throw refused2("the video is an MP4 file, and its name has to end in .mp4");
    for (const { path } of job.sources.values())
      if (await sameFile(path, output))
        throw refused2("the piece uses this file");
    const folder = dirname6(output);
    const trial = temporaryIn(folder);
    try {
      await this.writing(output, async () => {
        await mkdir3(folder, { recursive: true });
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
  missing(count, job, why) {
    return new VsError("X101", `${count} of ${job.segments.length} segments ${count === 1 ? "is" : "are"} missing${why === void 0 ? "" : ` (${why})`}: begin the export again and draw what it lists`);
  }
  /**
   * Looks at a file with ffprobe; null when it cannot read it. With `count`
   * "packets" the frames are read through, with "frames" they are decoded too.
   */
  async probe(file, count, signal) {
    const counting = count === "nothing" ? [] : count === "packets" ? ["-count_packets"] : ["-threads", String(DECODE_THREADS), "-count_packets", "-count_frames"];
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
    const found = await each2(job.segments, LOOKS_AT_ONCE, async (segment) => {
      const file = segmentFile(this.session.cacheDir, segment.hash);
      const info = look(file);
      if (info === null || !info.isFile())
        return null;
      const { size: size2, mtimeMs } = info;
      const known = this.known.get(segment.hash);
      if (known !== void 0 && known.size === size2 && known.mtimeMs === mtimeMs)
        return { file, mtimeMs, stream: known.stream };
      const seen = await this.probe(file, "nothing", signal);
      if (unfit(seen, segment, job.format, false) !== null) {
        await this.drop(file);
        return null;
      }
      const stream = seen.streams[0];
      this.known.set(segment.hash, { size: size2, mtimeMs, stream });
      return { file, mtimeMs, stream };
    });
    const there = found.filter((f) => f !== null);
    let count = found.length - there.length;
    const newest = there.reduce((a, b) => a === null || b.mtimeMs > a.mtimeMs ? b : a, null);
    const others = there.filter((f) => wayEncoded(f.stream) !== wayEncoded(newest.stream));
    for (const { file } of others)
      await this.drop(file);
    count += others.length;
    if (count > 0 || newest === null)
      throw this.missing(count, job, others.length > 0 ? `${others.length} of them encoded another way than the newest, which cannot be joined` : void 0);
    return newest.stream;
  }
  /** Decodes every segment of a job again and deletes those that are damaged. Returns how many were. */
  async weed(job, signal) {
    const damaged = await each2(job.segments, LOOKS_AT_ONCE, async (segment) => {
      const file = segmentFile(this.session.cacheDir, segment.hash);
      if (unfit(await this.probe(file, "frames", signal), segment, job.format, true) === null)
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
  async join(job, picture, target, signal) {
    const { timeline, segments } = job;
    const files = segments.map((s) => segmentFile(this.session.cacheDir, s.hash));
    const music = timeline.audio.map((clip) => job.sources.get(clip.source).path);
    const colour = RELABELLED.includes(picture.color_space) ? ["-bsf:v", "h264_metadata=colour_primaries=1:transfer_characteristics=1:matrix_coefficients=1", "-color_primaries", "bt709", "-color_trc", "bt709", "-colorspace", "bt709"] : [];
    const sound = music.length > 0 ? ["-filter_complex", musicGraph(job), "-map", "[music]", "-c:a", "aac", "-b:a", AUDIO_BITRATE] : [];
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
function isWhole(seen, made2, { timeline, from, to, format: { fps } }) {
  if (seen === null || seen.streams[0]?.codec_type !== "video")
    return false;
  if (made2.frames !== to - from || !(Math.abs(made2.seconds - (to - from) / fps) <= 0.5 / fps))
    return false;
  const sound = seen.streams.slice(1);
  if (sound.length !== (timeline.audio.length > 0 ? 1 : 0))
    return false;
  return sound.every((s) => s.codec_type === "audio" && Number(s.duration) <= made2.seconds + 1e-3);
}

// packages/media/dist/times.js
var NUMBER2 = String.raw`(?:\d+(?:\.\d+)?|\.\d+)`;
var NAME = "[A-Za-z_][A-Za-z0-9_]*";
var TIME = new RegExp(`^(?:(\\d+):(\\d+)(?:\\.(\\d+))?|([+-]?${NUMBER2})([A-Za-z%]*)|(${NAME})(?:\\.(${NAME}))?)(?:([+-])(${NUMBER2})([A-Za-z%]*))?$`);
var BEATS_PER_BAR2 = 4;
var SIXTEENTHS_PER_BEAT2 = 4;
var TimeProblem = class extends Error {
};
function tidy4(n) {
  const scaled = n * 1e6;
  return Number.isFinite(scaled) ? Math.round(scaled) / 1e6 : n;
}
function frameAt(tl, written2) {
  const text2 = written2.replace(/\s+/g, "").replace(/^@/, "");
  const shown = `"${written2}"`;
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
  return Math.floor(tidy4(at));
}
var VIDEO_TIME = new RegExp(`^@?(${NUMBER2})(f|s|ms)$`);
function frameIn(video, written2) {
  const m = VIDEO_TIME.exec(written2.replace(/\s+/g, ""));
  if (m === null)
    throw new TimeProblem(`"${written2}" is not a time of a video: write 12f or 1.5s (the marks, scenes and beats of a piece are in its .vs file: name that)`);
  const value2 = Number(m[1]);
  return Math.floor(tidy4(m[2] === "f" ? value2 : value2 * video.fps / (m[2] === "s" ? 1 : 1e3)));
}
var shownTime = ({ fps }, frame) => `${Number((frame / fps).toFixed(2))}s`;

// packages/media/dist/stills.js
import { existsSync as existsSync3 } from "node:fs";
import { join as join10 } from "node:path";

// packages/media/dist/server.js
import { watch } from "node:fs";
import { open as open4, readdir as readdir2, stat as stat6 } from "node:fs/promises";
import { createServer } from "node:http";
import { basename as basename4, dirname as dirname7, extname as extname2, isAbsolute as isAbsolute5, join as join9 } from "node:path";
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
  const own2 = encoder === "libx264" ? ["-preset", "veryfast", "-pix_fmt", "yuv420p"] : ["-preset", "medium"];
  const rate = (times) => String(Math.round(bitrate * times));
  return ["-c:v", encoder, ...own2, "-profile:v", "high", "-b:v", rate(1), "-maxrate", rate(1.5), "-bufsize", rate(2), "-bf", "0", "-g", String(frames2), ...BT709];
}
async function chooseRawEncoder(tc, format2, bitrate, signal = new AbortController().signal) {
  if (tc.encoders.h264_qsv === true && format2.width * format2.height >= GPU_PIXELS) {
    const black = `color=c=black:s=${format2.width}x${format2.height}:r=${format2.fps},format=nv12`;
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
  constructor(tc, encoder, place3, file) {
    this.place = place3;
    this.file = file;
    const { segment, format: format2, bitrate } = place3;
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
      `${format2.width}x${format2.height}`,
      "-framerate",
      String(format2.fps),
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
  constructor(around5, socket) {
    this.around = around5;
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
    await Promise.all([...this.encodings].map((each3) => this.drop(each3)));
    await this.ended();
  }
  /** Resolves when what was under way at the client's last word is over. */
  async ended() {
    await this.tail;
    await Promise.all([...this.finishing]);
    await Promise.all([...this.encodings].map((each3) => this.drop(each3)));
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
    const hash2 = message.toString("hex", 0, HASH_BYTES);
    const frame = message.readUInt32LE(HASH_BYTES);
    const pixels = message.subarray(HEADER_BYTES);
    const place3 = this.current?.place ?? this.around.store.awaited(hash2);
    const size2 = frameSize(place3.format);
    if (pixels.length !== size2)
      throw refused(`frame ${frame} is ${pixels.length} bytes, not ${size2}`);
    const due = this.current?.next ?? place3.segment.start;
    if (frame !== due || hash2 !== place3.segment.hash)
      throw refused(`frame ${frame} came where frame ${due} was due`);
    const current = this.current ??= await this.start(place3);
    if (current === null)
      return;
    await current.write(pixels);
    this.say({ type: "taken", frame });
    if (current.next < place3.segment.end || this.over)
      return;
    this.current = null;
    const work = this.keep(current).catch((error) => this.fail(error)).then(() => this.drop(current));
    this.finishing.add(work);
    void work.then(() => this.finishing.delete(work));
  }
  /** An FFmpeg for a segment; null when the client has gone by the time there would be one. */
  async start(place3) {
    const { store, tc, encoder } = this.around;
    while (this.finishing.size >= FINISHING_AT_ONCE)
      await Promise.race(this.finishing);
    const file = await store.workFile();
    if (this.over)
      return null;
    const begun = new Encoding(tc, encoder, place3, file);
    this.encodings.add(begun);
    return begun;
  }
  /** Puts a segment that has all its frames into the cache. */
  async keep(encoded) {
    const { store, stored } = this.around;
    const { hash: hash2 } = encoded.place.segment;
    await store.putSegment(hash2, await encoded.finish());
    this.say({ type: "stored", hash: hash2 });
    stored(hash2);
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
    for (const each3 of this.encodings)
      void this.drop(each3);
    this.current = null;
  }
};
var RawPipe = class {
  /** The length in bytes that no message goes beyond: there are no others than frames, and this is one of the piece at its full size. */
  longest;
  around;
  conversations = /* @__PURE__ */ new Set();
  /** The client whose turn it is. */
  talking = null;
  closed = false;
  constructor(store, tc, encoder, piece2, stored) {
    this.longest = HEADER_BYTES + frameSize(piece2);
    this.around = { store, tc, encoder, stored };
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
    await Promise.all([...this.conversations].map((each3) => each3.stop()));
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
var STATUS = { X002: 409, X101: 409, X102: 422, X103: 409, X104: 400 };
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
    const take = (chunk) => {
      size2 += chunk.length;
      if (size2 > limit)
        refuse();
      else
        chunks.push(chunk);
    };
    const refuse = () => {
      chunks = [];
      req.off("data", take);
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
    req.on("data", take);
  });
}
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
function standing2(file, code, message) {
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
    this.folder = dirname7(opts.session.entry);
    this.editorDir = opts.editorDir;
    this.fontsDir = opts.fontsDir;
    this.watching = opts.watch !== false;
    this.firstPort = opts.port ?? DEFAULT_PORT;
    this.exports = new ExportStore(opts.session, opts.session.toolchain);
    this.raw = this.pipeFor(opts.render?.raw);
    this.routes = [
      { methods: ["GET"], path: "/api/state", handle: (call) => this.sendState(call) },
      { methods: ["GET"], path: "/api/live", handle: (call) => this.sendUpgradeRequired(call) },
      { methods: ["GET"], path: "/media/source/:id", handle: (call) => this.sendSource(call) },
      { methods: ["GET"], path: "/fonts/:file", handle: (call) => this.sendFont(call) },
      { methods: ["POST"], path: "/api/export/begin", handle: (call) => this.replyJson(call, () => this.beginExport(call)) },
      ...this.raw === null ? [{ methods: ["PUT"], path: "/api/export/segment/:hash", handle: (call) => this.replyJson(call, () => this.storeSegment(call)) }] : [{ methods: ["GET"], path: "/api/export/raw", handle: (call) => this.sendUpgradeRequired(call) }],
      { methods: ["POST"], path: "/api/export/finish", handle: (call) => this.replyJson(call, () => this.finishExport(call)) },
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
    return new RawPipe(this.exports, session.toolchain, encoder, timeline, (hash2) => this.segmentStored(hash2));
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
    const origin2 = req.headers.origin;
    if (origin2 !== void 0 && origin2 !== `http://${host}`)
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
      file = await open4(path, "r");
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
   * `{ bitrate?, from?, to?, scale? }` → the job, with the timeline its
   * segments are cut from. The page has to draw that one: its own copy may be of an earlier save, and a
   * picture drawn from it would be kept under the name of another.
   */
  async beginExport(call) {
    const { bitrate = this.session.settings.bitrate, from, to, scale: scale2 = this.session.settings.scale } = await readJson(call.req);
    if (typeof bitrate !== "number" || !Number.isInteger(bitrate) || bitrate < MIN_BITRATE || bitrate > MAX_BITRATE) {
      throw new Refusal(400, "bad-request", `"bitrate" is a whole number of bits per second from ${MIN_BITRATE} to ${MAX_BITRATE}`);
    }
    const isFrame = (frame) => frame === void 0 || typeof frame === "number";
    if (!isFrame(from) || !isFrame(to))
      throw new Refusal(400, "bad-request", '"from" and "to" are numbers of frames');
    if (scale2 !== 1 && scale2 !== 0.5)
      throw new Refusal(400, "bad-request", '"scale" is 1, or 0.5 for a draft');
    const { jobId, all, missing } = this.exports.begin(bitrate, { from, to, scale: scale2 });
    const { revision, timeline } = this.session.state();
    this.announce({ type: "export", phase: "begun", jobId, total: all.length, missing: missing.length });
    return { jobId, bitrate, scale: scale2, revision, timeline, all, missing };
  }
  /** The bytes of one encoded segment → `{ hash }`, once they have been checked and stored. */
  async storeSegment(call) {
    const hash2 = call.params[0];
    await this.exports.putSegment(hash2, await readBody(call.req, MAX_SEGMENT_BYTES));
    await this.segmentStored(hash2);
    return { hash: hash2 };
  }
  /** Tells the clients of the live socket of a segment that is new in the cache. */
  async segmentStored(hash2) {
    this.announce({ type: "export", phase: "segment", hash: hash2 });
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
      const { output, frames: frames2, seconds: seconds3 } = await this.exports.finish(jobId, out === void 0 ? void 0 : join9(this.exports.outDir, out));
      const made2 = { output: `.videoscript/out/${basename4(output)}`, frames: frames2, seconds: seconds3 };
      this.announce({ type: "export", phase: "done", jobId, ...made2 });
      return made2;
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
      diagnostics.unshift(standing2(this.file, "X002", `cannot read "${this.file}": ${unread2}`));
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
      const print2 = fingerprint(payload);
      if (print2 === this.pushed)
        return;
      if (state === this.pushedFrom)
        payload.dirtyRanges = [];
      this.pushed = print2;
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
      this.fault = standing2(this.file, error instanceof VsError ? error.code : "X005", `the project could not be read again: ${why} ("vs check ${this.file}" says more)`);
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

// packages/media/dist/stills.js
var KEEP_MS = 6e4;
var TIMEOUT_MS = 6e4;
var TIMEOUT_PER_PICTURE_MS = 5e3;
var SHEET_SIDE = 1568;
var GAP = 6;
var STRIP = 22;
var MIN_TILE = 200;
var TILE_SIDE = 480;
function planSheet(frames2, piece2) {
  const most2 = frames2 > 1 ? Math.min(1, TILE_SIDE / Math.min(piece2.width, piece2.height)) : 1;
  return { ...tile(Math.max(1, frames2), piece2, { side: SHEET_SIDE, gap: GAP, strip: STRIP, largest: Math.max(most2, MIN_TILE / piece2.width) }), gap: GAP, strip: STRIP };
}
var Gone = class extends Error {
};
var TooLong = class extends Error {
};
function told2(error, what2) {
  if (error instanceof VsError)
    return error;
  if (error instanceof Gone)
    return new VsError("X203", `${what2} could not be drawn: the browser stopped before it was done`);
  return new VsError("X204", `${what2} could not be drawn: ${reason(error).replace(/^[A-Za-z]*Error: /, "")}`);
}
async function within(ms, work) {
  let timer;
  const late = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new TooLong(`the page that draws it was not done after ${inSeconds(ms)}`)), ms);
  });
  try {
    return await Promise.race([work, late]);
  } finally {
    clearTimeout(timer);
  }
}
function unless(signal, work) {
  return new Promise((resolve10, reject) => {
    const abort = () => reject(signal.reason);
    if (signal.aborted)
      abort();
    signal.addEventListener("abort", abort, { once: true });
    work.then(resolve10, reject).finally(() => signal.removeEventListener("abort", abort));
  });
}
var StillsPage = class {
  session;
  opts;
  /** The page, while it is opened and as long as it is open. */
  opened = null;
  /** The piece that the page was last given, which need not be sent again. */
  has = null;
  /** The calls take turns: this is the last of them. */
  tail = Promise.resolve();
  /** The browsers that are being closed. */
  going = /* @__PURE__ */ new Set();
  waiting = 0;
  rest;
  ended = new AbortController();
  /** `session` is where the images of a piece come from. Nothing is opened before the first picture. */
  constructor(session, opts = {}) {
    this.session = session;
    this.opts = opts;
  }
  /**
   * Draws frames of a piece, as PNGs in the order asked for: as large as the
   * piece, or `width` pixels wide where that is less.
   *
   * @throws VsError `X202` when the browser is not installed, `X203` when it
   *   fails, `X204` when the page does.
   * @throws the signal's reason when it was aborted.
   */
  async frames(timeline, frames2, { width, signal } = {}) {
    if (frames2.length === 0)
      return [];
    const pictures = await this.ask(timeline, { what: "the frames", pictures: frames2.length }, signal, (page, text2) => page.evaluate(([piece2, wanted, wide]) => window.vsStills.frames(piece2, wanted, wide), [text2, [...frames2], width ?? null]));
    return pictures.map((picture) => Buffer.from(picture, "base64"));
  }
  /** Draws frames side by side on one picture, each under its number, its time and its scene. Otherwise as `frames`. */
  async sheet(timeline, frames2, { signal } = {}) {
    const plan = planSheet(frames2.length, timeline);
    const captions = frames2.map((frame) => ({ left: `${frame}f ${shownTime(timeline, frame)}`, right: sceneAt(timeline, frame)?.name ?? "" }));
    const { type, data } = await this.ask(timeline, { what: "the frames", pictures: frames2.length }, signal, (page, text2) => page.evaluate(([piece2, wanted, said, where2]) => window.vsStills.sheet(piece2, wanted, said, where2), [text2, [...frames2], captions, plan]));
    return { picture: Buffer.from(data, "base64"), type, width: GAP + plan.columns * (plan.width + GAP), height: GAP + plan.rows * (STRIP + plan.height + GAP), plan };
  }
  /** Draws the storyboard of a piece: its sheets as PNGs, in their order, and none when it has no panels. Otherwise as `frames`. */
  async board(timeline, { signal } = {}) {
    const panels = boardPanels(timeline).length;
    if (panels === 0)
      return [];
    return this.ask(timeline, { what: "the storyboard", pictures: panels }, signal, async (page, text2, stop) => {
      const sheets = [];
      for (let sheet = 1, last = 1; sheet <= last; sheet++) {
        stop.throwIfAborted();
        const { data, of } = await page.evaluate(([piece2, number2]) => window.vsStills.board(piece2, number2), [sheet === 1 ? text2 : null, sheet]);
        sheets.push(Buffer.from(data, "base64"));
        last = of;
      }
      return sheets;
    });
  }
  /** Ends what is under way and closes the browser. Nothing can be drawn after that. Safe to call twice. */
  async close() {
    this.ended.abort(new Error("the page that draws the pictures was closed"));
    clearTimeout(this.rest);
    await this.tail;
    this.shut();
    await Promise.all(this.going);
  }
  /** Has the page do something when its turn has come: open, and with the piece in it. */
  ask(timeline, { what: what2, pictures }, signal, work) {
    const stop = signal === void 0 ? this.ended.signal : AbortSignal.any([signal, this.ended.signal]);
    clearTimeout(this.rest);
    this.waiting++;
    const turn3 = this.tail.then(async () => {
      for (; ; ) {
        stop.throwIfAborted();
        const kept = this.opened !== null;
        try {
          const { page, lost: lost2 } = await unless(stop, this.opened ??= this.open(what2));
          const text2 = timeline === this.has ? null : JSON.stringify(timeline);
          this.has = null;
          const time2 = this.opts.timeoutMs ?? TIMEOUT_MS + pictures * TIMEOUT_PER_PICTURE_MS;
          const answer = await within(time2, unless(stop, Promise.race([work(page, text2, stop), lost2])));
          this.has = timeline;
          return answer;
        } catch (error) {
          stop.throwIfAborted();
          this.shut();
          if (!kept || error instanceof TooLong)
            throw told2(error, what2);
        }
      }
    });
    const over = () => {
      if (--this.waiting > 0 || this.ended.signal.aborted)
        return;
      this.rest = setTimeout(() => this.shut(), this.opts.keepMs ?? KEEP_MS);
      this.rest.unref();
    };
    this.tail = turn3.then(over, over);
    return unless(stop, turn3);
  }
  /** `what` it is opened for is what could not be drawn if it cannot be. */
  async open(what2) {
    const { fontsDir, editorDir } = { ...assetFolders(), ...this.opts.editorDir === void 0 ? {} : { editorDir: this.opts.editorDir } };
    if (!existsSync3(join10(editorDir, "stills.html"))) {
      throw new VsError("X204", `${what2} could not be drawn: the page that draws it is not built (in the repository, "npm run build" builds it)`);
    }
    const server = await startServer({ session: this.session, port: 0, watch: false, editorDir, fontsDir });
    try {
      const { page, close } = await openPage(this.session.toolchain, `${server.url}/stills.html`, { ...this.opts, signal: this.ended.signal });
      const lost2 = new Promise((_, reject) => {
        const gone = () => reject(new Gone());
        page.once("crash", gone);
        page.once("close", gone);
      });
      lost2.catch(() => void 0);
      try {
        await pageDone(page, `${what2} could not be drawn`, this.opts.timeoutMs ?? TIMEOUT_MS);
      } catch (error) {
        await close();
        throw error;
      }
      return { page, lost: lost2, close: () => close().then(() => server.close()) };
    } catch (error) {
      await server.close();
      throw error;
    }
  }
  /** Lets go of the browser. It may take seconds until it has gone, and nobody waits for that: the next call opens another one. */
  shut() {
    const { opened } = this;
    this.opened = null;
    this.has = null;
    if (opened === null)
      return;
    const going = opened.then(({ close }) => close()).catch(() => void 0);
    this.going.add(going);
    void going.finally(() => this.going.delete(going));
  }
};

// packages/media/dist/board.js
import { readdir as readdir3, realpath } from "node:fs/promises";
import { dirname as dirname8, join as join11, relative as relative4, resolve as resolve8 } from "node:path";
var COMMAND = "vs board";
var sheetName = (sheet) => `board-${String(sheet).padStart(2, "0")}.png`;
var SHEET_NAME = /^board-(0[1-9]|[1-9]\d)\.png$/;
async function clearSheets(folder, last) {
  const entries = await readdir3(folder, { withFileTypes: true }).catch(() => []);
  for (const entry2 of entries) {
    const number2 = Number(SHEET_NAME.exec(entry2.name)?.[1] ?? 0);
    if (number2 <= last || !entry2.isFile())
      continue;
    const path = join11(folder, entry2.name);
    if (await madeBy(path) !== "ours")
      continue;
    await remove(path).catch((error) => {
      throw cannotWrite(path, error);
    });
  }
  await clearAway(folder);
}
async function leadsAway(project2, folder) {
  const [top, real] = await Promise.all([realpath(project2), realpath(folder).catch(() => null)]);
  return real !== null && real !== join11(top, relative4(project2, folder));
}
async function boardProject(session, { outDir, stills, signal, ...opts } = {}) {
  const timeline = compiled(session);
  const usual = join11(dirname8(session.entry), ".videoscript", "out");
  const folder = resolve8(outDir ?? usual);
  const own2 = outDir === void 0 && !await leadsAway(dirname8(session.entry), folder);
  if (boardPanels(timeline).length === 0) {
    await clearSheets(folder, 0);
    return [];
  }
  if (!own2)
    await refuseTheirs(join11(folder, sheetName(1)), COMMAND);
  const page = stills ?? new StillsPage(session, opts);
  let sheets;
  try {
    sheets = await page.board(timeline, { signal });
  } finally {
    if (page !== stills)
      await page.close();
  }
  const pictures = sheets.map((png, i) => ({ path: join11(folder, sheetName(i + 1)), png }));
  await writePictures(pictures, COMMAND, { own: own2, signal });
  await clearSheets(folder, sheets.length);
  return pictures.map(({ path }) => path);
}

// packages/media/dist/codes.js
var TOOL_CODES = /* @__PURE__ */ new Map([
  [
    "X001",
    'X001 toolchain missing. The command needs FFmpeg and ffprobe, which are not part of the package: the setup script installs them into the data directory and describes them in toolchain.json there. The code is given when no data directory is named, when that file is missing or cannot be trusted, when it names a program that is no longer there, and when ffprobe cannot be started. What draws ("vs board", "vs frame", "vs render") also needs playwright-core, which drives the browser and is installed the same way. The data directory is the one given with --data, else the one in the VIDEOSCRIPT_DATA variable, else the one in CLAUDE_PLUGIN_DATA, else, in a checkout of the repository, .vsdata there. The working directory is never looked in, and a program that toolchain.json names outside the data directory is not run. Run the setup command the message gives, or point --data at a directory that has been set up.'
  ],
  [
    "X002",
    "X002 file cannot be read. The .vs file named on the command line does not exist, is a folder, or cannot be opened. A path that is not written in full is taken from the working directory. Check the spelling of the path and where the command is run from."
  ],
  [
    "X003",
    'X003 file cannot be written. The file "vs check --fix" or "vs fmt --write" was to rewrite, the output of "vs compile -o", a picture of "vs board", "vs frame" or "vs sheet" or the video of "vs render" cannot be written: the file is read-only or in use (a video that is open in a player is), the folder cannot be created, a file is where a folder would have to be, or the name of a video does not end in .mp4. It is also refused when something would be lost by it: when the output is the script or a file the script uses, when one would replace a picture that this tool did not make, and when a script that was to be rewritten is being changed by another program all the time. Free the file or choose another path. A video that was drawn and could not be written is not lost: its parts are kept, and the next render only joins them.'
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
    "X007",
    "X007 the fonts are missing. The four fonts that come with Videoscript are files beside the command, and one of them is not there or cannot be read. They are opened for every script with a text in it, whatever font that text has. The message has the folder where they were looked for. Nothing is wrong with the script: put the files back by installing the plugin again, or in the repository by checking out packages/engine/assets/fonts."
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
    'X103 nothing to export or to draw. The file has never compiled since it was opened, or it has no scenes and so no length: "vs check" lists what is wrong. The code is also given when an export is to be finished that the server does not know, because it was started again since the export began, or because many others were begun after it. Export again: the pieces that were already drawn are kept and used.'
  ],
  [
    "X104",
    'X104 nothing to render. The part of the piece that was asked for has no frame in it: it ends where it begins or before, or it reaches out of the piece. With "vs render", --from is the time of its first frame and --to the time where it stops, so the frame at that time is not in it any more: --from 1s --to 2s is one second long. Without --from it begins with the piece, without --to it ends with it. The message has the frames that were asked for and those the piece has; a scene is written as --from NAME.start --to NAME.end.'
  ],
  [
    "X201",
    'X201 no GPU to render with. Every frame is drawn with WebGL2 in a browser. The browser that was started draws with the CPU, because it finds no graphics driver it can use, and that takes many times as long as a GPU; or it has no WebGL2 at all. Nothing has been drawn. Update the graphics driver, see that the browser may use the GPU (in a remote session or a virtual machine there is often none), or try the other browser with --browser. "vs render --allow-software" renders with the CPU all the same, and the picture is as good; "vs board" and "vs frame" do so without being asked, since theirs are a few pictures.'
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

// packages/media/dist/render.js
import { existsSync as existsSync4 } from "node:fs";
import { join as join12 } from "node:path";
var FAILED = "the video could not be rendered";
var STALL_MS = 2 * 6e4;
var LOOK_MS = 200;
var ATTEMPTS = 3;
function wantedOf(session, { from, to, draft, bitrate }) {
  const usual = session.settings.bitrate;
  return { bitrate: bitrate ?? (draft === true ? Math.max(MIN_BITRATE, Math.round(usual / 4)) : usual), part: { from, to, scale: draft === true ? 0.5 : session.settings.scale } };
}
var EncoderFailure = class extends VsError {
  reason;
  constructor(reason2) {
    super("X204", `${FAILED}: ${reason2}`);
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
  return new VsError("X204", `${FAILED}: ${message}`);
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
        reject(new VsError("X204", `${FAILED}: the page that draws it got nowhere for ${inSeconds(stallMs)}`));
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
  const done = pageDone(page, FAILED, 0);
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
  const { bitrate, part } = wantedOf(session, opts);
  const size2 = videoSize(compiled(session), part.scale);
  const mode = encoder === null ? "encode" : "raw";
  const server = await startServer({ session, port: 0, watch: false, editorDir, fontsDir, render: encoder === null ? {} : { raw: encoder } });
  const stop = () => void server.close();
  signal?.addEventListener("abort", stop, { once: true });
  try {
    const lacking = /* @__PURE__ */ new Set();
    let renderer = "";
    for (let attempt2 = 1; ; attempt2++) {
      signal?.throwIfAborted();
      const { jobId, all, missing } = server.exports.begin(bitrate, part);
      if (missing.length > 0) {
        for (const { hash: hash2 } of missing)
          lacking.add(hash2);
        if (!existsSync4(join12(editorDir, "export.html"))) {
          throw new VsError("X204", `${FAILED}: the page that draws it is not built (in the repository, "npm run build" builds it)`);
        }
        const frames2 = missing.reduce((sum, { start, end }) => sum + end - start, 0);
        const asked = new URLSearchParams({ auto: "1", mode, bitrate: String(bitrate), scale: String(part.scale) });
        if (part.from !== void 0)
          asked.set("from", String(part.from));
        if (part.to !== void 0)
          asked.set("to", String(part.to));
        if (opts.allowSoftware === true)
          asked.set("software", "1");
        const address = `${server.url}/export.html?${asked}`;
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
        const { output, frames: frames2, seconds: seconds3 } = await server.exports.finish(jobId, opts.out);
        return { output, frames: frames2, seconds: seconds3, ...size2, renderer, rendered: lacking.size, reused: all.length - lacking.size, mode, encoder };
      } catch (error) {
        if (!(error instanceof VsError) || error.code !== "X101" || attempt2 === ATTEMPTS)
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
  const { toolchain, settings, entry: entry2 } = session;
  const timeline = compiled(session);
  const { bitrate, part } = wantedOf(session, opts);
  const store = new ExportStore(session, toolchain);
  await store.checkOutput(store.begin(bitrate, part).jobId, opts.out);
  if (opts.mode !== "raw") {
    try {
      return await renderAs(session, null, opts);
    } catch (error) {
      if (opts.mode === "encode" || !(error instanceof EncoderFailure))
        throw error;
      opts.onProgress?.({ phase: "fallback", reason: error.reason });
    }
  }
  const encoder = await chooseRawEncoder(toolchain, { ...videoSize(timeline, part.scale), fps: timeline.fps }, bitrate, opts.signal);
  const raw = await Session.open(entry2, toolchain, { ...settings, engine: rawEngine(encoder) });
  compiled(raw);
  return renderAs(raw, encoder, opts);
}

// packages/media/dist/program.js
import { mkdtempSync, rmSync } from "node:fs";
import { readdir as readdir4, rm as rm2 } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join as join13 } from "node:path";
var OWN = /^videoscript-(\d+)-\w{6}$/;
function prepareProgram() {
  if (process.platform === "win32")
    process.env["ProgramFiles(x86)"] ??= `${process.env.SystemDrive ?? "C:"}\\Program Files (x86)`;
  const all = tmpdir();
  const own2 = mkdtempSync(join13(all, `videoscript-${process.pid}-`));
  for (const name2 of ["TEMP", "TMP", "TMPDIR"])
    process.env[name2] = own2;
  process.on("exit", () => {
    try {
      rmSync(own2, { recursive: true, force: true, maxRetries: 3, retryDelay: 50 });
    } catch {
    }
  });
  void clearTemp(all);
}
async function clearTemp(folder) {
  for (const entry2 of await readdir4(folder, { withFileTypes: true }).catch(() => [])) {
    const pid = entry2.isDirectory() ? OWN.exec(entry2.name)?.[1] : void 0;
    if (pid !== void 0 && !isAlive(Number(pid)))
      await rm2(join13(folder, entry2.name), { recursive: true, force: true }).catch(() => void 0);
  }
}

// packages/media/dist/textfile.js
import { constants } from "node:fs";
import { access, chmod, mkdir as mkdir4, readFile as readFile4, realpath as realpath2, rename as rename4, stat as stat7 } from "node:fs/promises";
import { dirname as dirname9 } from "node:path";
async function writeText(path, shown, text2, expected) {
  let temporary = null;
  try {
    await mkdir4(dirname9(path), { recursive: true });
    const file = await realpath2(path).catch(() => path);
    const there = await stat7(file).catch(() => null);
    const unchanged = async () => expected === void 0 || await readFile4(file, "utf8") === expected;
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
        await rename4(temporary, file);
    });
    return done;
  } catch (error) {
    throw new VsError("X003", `cannot write "${shown}": ${fileProblem(error)}`);
  } finally {
    if (temporary !== null)
      await discard(temporary);
  }
}

// packages/media/dist/editors.js
import { readFile as readFile5 } from "node:fs/promises";
import { basename as basename5, dirname as dirname10, join as join14, resolve as resolve9 } from "node:path";
var ADDRESS = /^http:\/\/127\.0\.0\.1:\d{1,5}$/;
var PATIENCE_MS = 3e3;
var noteOf = (entry2) => join14(dirname10(entry2), ".videoscript", "cache", `editor-${basename5(entry2)}.json`);
async function read(entry2) {
  try {
    const { url, pid } = JSON.parse(await readFile5(noteOf(entry2), "utf8"));
    return typeof url === "string" && ADDRESS.test(url) && Number.isInteger(pid) ? { url, pid } : null;
  } catch {
    return null;
  }
}
async function editorOf(entry2) {
  const path = resolve9(entry2);
  const note = await read(path);
  if (note === null || !isAlive(note.pid))
    return null;
  try {
    const answer = await fetch(`${note.url}/api/state`, { signal: AbortSignal.timeout(PATIENCE_MS), redirect: "error" });
    const { file } = await answer.json();
    return answer.ok && file === basename5(path) ? note.url : null;
  } catch {
    return null;
  }
}
async function openEditor(entry2, toolchain, { port, watch: watch2 = true } = {}) {
  const session = await Session.open(entry2, toolchain, { engine: ENGINE_VERSION });
  const server = await startServer({ session, port, watch: watch2, ...assetFolders() });
  const { url } = server;
  const path = noteOf(session.entry);
  await writeText(path, path, `${JSON.stringify({ url, pid: process.pid })}
`).catch(() => void 0);
  return {
    url,
    close: async () => {
      if ((await read(session.entry))?.url === url)
        await remove(path).catch(() => void 0);
      await server.close();
    }
  };
}

export {
  ENGINE_VERSION,
  movedScenes,
  changedFrames,
  ALL_CODES,
  formatDiagnostic,
  nearest,
  parse,
  format,
  applyFixes,
  explainCode,
  explainAt,
  unknownElement,
  explainElement,
  boardPanels,
  tellingFrames,
  evenFrames,
  tile,
  remove,
  discard,
  temporaryIn,
  sameFile,
  assetFolders,
  ffFile,
  VsError,
  resolveDataDir,
  findToolchain,
  fileProblem,
  unreadable,
  Session,
  madeBy,
  refuseTheirs,
  writePictures,
  BROWSERS,
  exportFileName,
  run,
  complaint,
  TimeProblem,
  frameAt,
  frameIn,
  shownTime,
  unless,
  StillsPage,
  boardProject,
  TOOL_CODES,
  renderProject,
  prepareProgram,
  writeText,
  editorOf,
  openEditor
};
