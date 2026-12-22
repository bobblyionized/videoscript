import { createRequire as createRequireOfBundle } from "node:module";
const require = createRequireOfBundle(import.meta.url);
import {
  BUNDLED_FONTS,
  FONT_FILES
} from "./chunk-YA3WLFMC.mjs";
import {
  __commonJS,
  __toESM
} from "./chunk-K43TCBV3.mjs";

// node_modules/clipper-lib/clipper.js
var require_clipper = __commonJS({
  "node_modules/clipper-lib/clipper.js"(exports, module) {
    (function() {
      "use strict";
      var ClipperLib2 = {};
      ClipperLib2.version = "6.4.2.2";
      ClipperLib2.use_lines = true;
      ClipperLib2.use_xyz = false;
      var isNode = false;
      if (typeof module !== "undefined" && module.exports) {
        module.exports = ClipperLib2;
        isNode = true;
      } else {
        if (typeof define === "function" && define.amd) {
          define(ClipperLib2);
        }
        if (typeof document !== "undefined") window.ClipperLib = ClipperLib2;
        else self["ClipperLib"] = ClipperLib2;
      }
      var navigator_appName;
      if (!isNode) {
        var nav = navigator.userAgent.toString().toLowerCase();
        navigator_appName = navigator.appName;
      } else {
        var nav = "chrome";
        navigator_appName = "Netscape";
      }
      var browser = {};
      if (nav.indexOf("chrome") != -1 && nav.indexOf("chromium") == -1) browser.chrome = 1;
      else browser.chrome = 0;
      if (nav.indexOf("chromium") != -1) browser.chromium = 1;
      else browser.chromium = 0;
      if (nav.indexOf("safari") != -1 && nav.indexOf("chrome") == -1 && nav.indexOf("chromium") == -1) browser.safari = 1;
      else browser.safari = 0;
      if (nav.indexOf("firefox") != -1) browser.firefox = 1;
      else browser.firefox = 0;
      if (nav.indexOf("firefox/17") != -1) browser.firefox17 = 1;
      else browser.firefox17 = 0;
      if (nav.indexOf("firefox/15") != -1) browser.firefox15 = 1;
      else browser.firefox15 = 0;
      if (nav.indexOf("firefox/3") != -1) browser.firefox3 = 1;
      else browser.firefox3 = 0;
      if (nav.indexOf("opera") != -1) browser.opera = 1;
      else browser.opera = 0;
      if (nav.indexOf("msie 10") != -1) browser.msie10 = 1;
      else browser.msie10 = 0;
      if (nav.indexOf("msie 9") != -1) browser.msie9 = 1;
      else browser.msie9 = 0;
      if (nav.indexOf("msie 8") != -1) browser.msie8 = 1;
      else browser.msie8 = 0;
      if (nav.indexOf("msie 7") != -1) browser.msie7 = 1;
      else browser.msie7 = 0;
      if (nav.indexOf("msie ") != -1) browser.msie = 1;
      else browser.msie = 0;
      ClipperLib2.biginteger_used = null;
      var dbits;
      var canary = 244837814094590;
      var j_lm = (canary & 16777215) == 15715070;
      function BigInteger(a, b, c) {
        ClipperLib2.biginteger_used = 1;
        if (a != null)
          if ("number" == typeof a && "undefined" == typeof b) this.fromInt(a);
          else if ("number" == typeof a) this.fromNumber(a, b, c);
          else if (b == null && "string" != typeof a) this.fromString(a, 256);
          else this.fromString(a, b);
      }
      function nbi() {
        return new BigInteger(null, void 0, void 0);
      }
      function am1(i, x, w, j, c, n2) {
        while (--n2 >= 0) {
          var v = x * this[i++] + w[j] + c;
          c = Math.floor(v / 67108864);
          w[j++] = v & 67108863;
        }
        return c;
      }
      function am2(i, x, w, j, c, n2) {
        var xl = x & 32767, xh = x >> 15;
        while (--n2 >= 0) {
          var l = this[i] & 32767;
          var h = this[i++] >> 15;
          var m = xh * l + h * xl;
          l = xl * l + ((m & 32767) << 15) + w[j] + (c & 1073741823);
          c = (l >>> 30) + (m >>> 15) + xh * h + (c >>> 30);
          w[j++] = l & 1073741823;
        }
        return c;
      }
      function am3(i, x, w, j, c, n2) {
        var xl = x & 16383, xh = x >> 14;
        while (--n2 >= 0) {
          var l = this[i] & 16383;
          var h = this[i++] >> 14;
          var m = xh * l + h * xl;
          l = xl * l + ((m & 16383) << 14) + w[j] + c;
          c = (l >> 28) + (m >> 14) + xh * h;
          w[j++] = l & 268435455;
        }
        return c;
      }
      if (j_lm && navigator_appName == "Microsoft Internet Explorer") {
        BigInteger.prototype.am = am2;
        dbits = 30;
      } else if (j_lm && navigator_appName != "Netscape") {
        BigInteger.prototype.am = am1;
        dbits = 26;
      } else {
        BigInteger.prototype.am = am3;
        dbits = 28;
      }
      BigInteger.prototype.DB = dbits;
      BigInteger.prototype.DM = (1 << dbits) - 1;
      BigInteger.prototype.DV = 1 << dbits;
      var BI_FP = 52;
      BigInteger.prototype.FV = Math.pow(2, BI_FP);
      BigInteger.prototype.F1 = BI_FP - dbits;
      BigInteger.prototype.F2 = 2 * dbits - BI_FP;
      var BI_RM = "0123456789abcdefghijklmnopqrstuvwxyz";
      var BI_RC = new Array();
      var rr, vv;
      rr = "0".charCodeAt(0);
      for (vv = 0; vv <= 9; ++vv) BI_RC[rr++] = vv;
      rr = "a".charCodeAt(0);
      for (vv = 10; vv < 36; ++vv) BI_RC[rr++] = vv;
      rr = "A".charCodeAt(0);
      for (vv = 10; vv < 36; ++vv) BI_RC[rr++] = vv;
      function int2char(n2) {
        return BI_RM.charAt(n2);
      }
      function intAt(s, i) {
        var c = BI_RC[s.charCodeAt(i)];
        return c == null ? -1 : c;
      }
      function bnpCopyTo(r) {
        for (var i = this.t - 1; i >= 0; --i) r[i] = this[i];
        r.t = this.t;
        r.s = this.s;
      }
      function bnpFromInt(x) {
        this.t = 1;
        this.s = x < 0 ? -1 : 0;
        if (x > 0) this[0] = x;
        else if (x < -1) this[0] = x + this.DV;
        else this.t = 0;
      }
      function nbv(i) {
        var r = nbi();
        r.fromInt(i);
        return r;
      }
      function bnpFromString(s, b) {
        var k;
        if (b == 16) k = 4;
        else if (b == 8) k = 3;
        else if (b == 256) k = 8;
        else if (b == 2) k = 1;
        else if (b == 32) k = 5;
        else if (b == 4) k = 2;
        else {
          this.fromRadix(s, b);
          return;
        }
        this.t = 0;
        this.s = 0;
        var i = s.length, mi = false, sh = 0;
        while (--i >= 0) {
          var x = k == 8 ? s[i] & 255 : intAt(s, i);
          if (x < 0) {
            if (s.charAt(i) == "-") mi = true;
            continue;
          }
          mi = false;
          if (sh == 0)
            this[this.t++] = x;
          else if (sh + k > this.DB) {
            this[this.t - 1] |= (x & (1 << this.DB - sh) - 1) << sh;
            this[this.t++] = x >> this.DB - sh;
          } else
            this[this.t - 1] |= x << sh;
          sh += k;
          if (sh >= this.DB) sh -= this.DB;
        }
        if (k == 8 && (s[0] & 128) != 0) {
          this.s = -1;
          if (sh > 0) this[this.t - 1] |= (1 << this.DB - sh) - 1 << sh;
        }
        this.clamp();
        if (mi) BigInteger.ZERO.subTo(this, this);
      }
      function bnpClamp() {
        var c = this.s & this.DM;
        while (this.t > 0 && this[this.t - 1] == c) --this.t;
      }
      function bnToString(b) {
        if (this.s < 0) return "-" + this.negate().toString(b);
        var k;
        if (b == 16) k = 4;
        else if (b == 8) k = 3;
        else if (b == 2) k = 1;
        else if (b == 32) k = 5;
        else if (b == 4) k = 2;
        else return this.toRadix(b);
        var km = (1 << k) - 1, d, m = false, r = "", i = this.t;
        var p = this.DB - i * this.DB % k;
        if (i-- > 0) {
          if (p < this.DB && (d = this[i] >> p) > 0) {
            m = true;
            r = int2char(d);
          }
          while (i >= 0) {
            if (p < k) {
              d = (this[i] & (1 << p) - 1) << k - p;
              d |= this[--i] >> (p += this.DB - k);
            } else {
              d = this[i] >> (p -= k) & km;
              if (p <= 0) {
                p += this.DB;
                --i;
              }
            }
            if (d > 0) m = true;
            if (m) r += int2char(d);
          }
        }
        return m ? r : "0";
      }
      function bnNegate() {
        var r = nbi();
        BigInteger.ZERO.subTo(this, r);
        return r;
      }
      function bnAbs() {
        return this.s < 0 ? this.negate() : this;
      }
      function bnCompareTo(a) {
        var r = this.s - a.s;
        if (r != 0) return r;
        var i = this.t;
        r = i - a.t;
        if (r != 0) return this.s < 0 ? -r : r;
        while (--i >= 0)
          if ((r = this[i] - a[i]) != 0) return r;
        return 0;
      }
      function nbits(x) {
        var r = 1, t;
        if ((t = x >>> 16) != 0) {
          x = t;
          r += 16;
        }
        if ((t = x >> 8) != 0) {
          x = t;
          r += 8;
        }
        if ((t = x >> 4) != 0) {
          x = t;
          r += 4;
        }
        if ((t = x >> 2) != 0) {
          x = t;
          r += 2;
        }
        if ((t = x >> 1) != 0) {
          x = t;
          r += 1;
        }
        return r;
      }
      function bnBitLength() {
        if (this.t <= 0) return 0;
        return this.DB * (this.t - 1) + nbits(this[this.t - 1] ^ this.s & this.DM);
      }
      function bnpDLShiftTo(n2, r) {
        var i;
        for (i = this.t - 1; i >= 0; --i) r[i + n2] = this[i];
        for (i = n2 - 1; i >= 0; --i) r[i] = 0;
        r.t = this.t + n2;
        r.s = this.s;
      }
      function bnpDRShiftTo(n2, r) {
        for (var i = n2; i < this.t; ++i) r[i - n2] = this[i];
        r.t = Math.max(this.t - n2, 0);
        r.s = this.s;
      }
      function bnpLShiftTo(n2, r) {
        var bs = n2 % this.DB;
        var cbs = this.DB - bs;
        var bm = (1 << cbs) - 1;
        var ds = Math.floor(n2 / this.DB), c = this.s << bs & this.DM, i;
        for (i = this.t - 1; i >= 0; --i) {
          r[i + ds + 1] = this[i] >> cbs | c;
          c = (this[i] & bm) << bs;
        }
        for (i = ds - 1; i >= 0; --i) r[i] = 0;
        r[ds] = c;
        r.t = this.t + ds + 1;
        r.s = this.s;
        r.clamp();
      }
      function bnpRShiftTo(n2, r) {
        r.s = this.s;
        var ds = Math.floor(n2 / this.DB);
        if (ds >= this.t) {
          r.t = 0;
          return;
        }
        var bs = n2 % this.DB;
        var cbs = this.DB - bs;
        var bm = (1 << bs) - 1;
        r[0] = this[ds] >> bs;
        for (var i = ds + 1; i < this.t; ++i) {
          r[i - ds - 1] |= (this[i] & bm) << cbs;
          r[i - ds] = this[i] >> bs;
        }
        if (bs > 0) r[this.t - ds - 1] |= (this.s & bm) << cbs;
        r.t = this.t - ds;
        r.clamp();
      }
      function bnpSubTo(a, r) {
        var i = 0, c = 0, m = Math.min(a.t, this.t);
        while (i < m) {
          c += this[i] - a[i];
          r[i++] = c & this.DM;
          c >>= this.DB;
        }
        if (a.t < this.t) {
          c -= a.s;
          while (i < this.t) {
            c += this[i];
            r[i++] = c & this.DM;
            c >>= this.DB;
          }
          c += this.s;
        } else {
          c += this.s;
          while (i < a.t) {
            c -= a[i];
            r[i++] = c & this.DM;
            c >>= this.DB;
          }
          c -= a.s;
        }
        r.s = c < 0 ? -1 : 0;
        if (c < -1) r[i++] = this.DV + c;
        else if (c > 0) r[i++] = c;
        r.t = i;
        r.clamp();
      }
      function bnpMultiplyTo(a, r) {
        var x = this.abs(), y = a.abs();
        var i = x.t;
        r.t = i + y.t;
        while (--i >= 0) r[i] = 0;
        for (i = 0; i < y.t; ++i) r[i + x.t] = x.am(0, y[i], r, i, 0, x.t);
        r.s = 0;
        r.clamp();
        if (this.s != a.s) BigInteger.ZERO.subTo(r, r);
      }
      function bnpSquareTo(r) {
        var x = this.abs();
        var i = r.t = 2 * x.t;
        while (--i >= 0) r[i] = 0;
        for (i = 0; i < x.t - 1; ++i) {
          var c = x.am(i, x[i], r, 2 * i, 0, 1);
          if ((r[i + x.t] += x.am(i + 1, 2 * x[i], r, 2 * i + 1, c, x.t - i - 1)) >= x.DV) {
            r[i + x.t] -= x.DV;
            r[i + x.t + 1] = 1;
          }
        }
        if (r.t > 0) r[r.t - 1] += x.am(i, x[i], r, 2 * i, 0, 1);
        r.s = 0;
        r.clamp();
      }
      function bnpDivRemTo(m, q, r) {
        var pm = m.abs();
        if (pm.t <= 0) return;
        var pt = this.abs();
        if (pt.t < pm.t) {
          if (q != null) q.fromInt(0);
          if (r != null) this.copyTo(r);
          return;
        }
        if (r == null) r = nbi();
        var y = nbi(), ts = this.s, ms = m.s;
        var nsh = this.DB - nbits(pm[pm.t - 1]);
        if (nsh > 0) {
          pm.lShiftTo(nsh, y);
          pt.lShiftTo(nsh, r);
        } else {
          pm.copyTo(y);
          pt.copyTo(r);
        }
        var ys = y.t;
        var y0 = y[ys - 1];
        if (y0 == 0) return;
        var yt = y0 * (1 << this.F1) + (ys > 1 ? y[ys - 2] >> this.F2 : 0);
        var d1 = this.FV / yt, d2 = (1 << this.F1) / yt, e = 1 << this.F2;
        var i = r.t, j = i - ys, t = q == null ? nbi() : q;
        y.dlShiftTo(j, t);
        if (r.compareTo(t) >= 0) {
          r[r.t++] = 1;
          r.subTo(t, r);
        }
        BigInteger.ONE.dlShiftTo(ys, t);
        t.subTo(y, y);
        while (y.t < ys) y[y.t++] = 0;
        while (--j >= 0) {
          var qd = r[--i] == y0 ? this.DM : Math.floor(r[i] * d1 + (r[i - 1] + e) * d2);
          if ((r[i] += y.am(0, qd, r, j, 0, ys)) < qd) {
            y.dlShiftTo(j, t);
            r.subTo(t, r);
            while (r[i] < --qd) r.subTo(t, r);
          }
        }
        if (q != null) {
          r.drShiftTo(ys, q);
          if (ts != ms) BigInteger.ZERO.subTo(q, q);
        }
        r.t = ys;
        r.clamp();
        if (nsh > 0) r.rShiftTo(nsh, r);
        if (ts < 0) BigInteger.ZERO.subTo(r, r);
      }
      function bnMod(a) {
        var r = nbi();
        this.abs().divRemTo(a, null, r);
        if (this.s < 0 && r.compareTo(BigInteger.ZERO) > 0) a.subTo(r, r);
        return r;
      }
      function Classic(m) {
        this.m = m;
      }
      function cConvert(x) {
        if (x.s < 0 || x.compareTo(this.m) >= 0) return x.mod(this.m);
        else return x;
      }
      function cRevert(x) {
        return x;
      }
      function cReduce(x) {
        x.divRemTo(this.m, null, x);
      }
      function cMulTo(x, y, r) {
        x.multiplyTo(y, r);
        this.reduce(r);
      }
      function cSqrTo(x, r) {
        x.squareTo(r);
        this.reduce(r);
      }
      Classic.prototype.convert = cConvert;
      Classic.prototype.revert = cRevert;
      Classic.prototype.reduce = cReduce;
      Classic.prototype.mulTo = cMulTo;
      Classic.prototype.sqrTo = cSqrTo;
      function bnpInvDigit() {
        if (this.t < 1) return 0;
        var x = this[0];
        if ((x & 1) == 0) return 0;
        var y = x & 3;
        y = y * (2 - (x & 15) * y) & 15;
        y = y * (2 - (x & 255) * y) & 255;
        y = y * (2 - ((x & 65535) * y & 65535)) & 65535;
        y = y * (2 - x * y % this.DV) % this.DV;
        return y > 0 ? this.DV - y : -y;
      }
      function Montgomery(m) {
        this.m = m;
        this.mp = m.invDigit();
        this.mpl = this.mp & 32767;
        this.mph = this.mp >> 15;
        this.um = (1 << m.DB - 15) - 1;
        this.mt2 = 2 * m.t;
      }
      function montConvert(x) {
        var r = nbi();
        x.abs().dlShiftTo(this.m.t, r);
        r.divRemTo(this.m, null, r);
        if (x.s < 0 && r.compareTo(BigInteger.ZERO) > 0) this.m.subTo(r, r);
        return r;
      }
      function montRevert(x) {
        var r = nbi();
        x.copyTo(r);
        this.reduce(r);
        return r;
      }
      function montReduce(x) {
        while (x.t <= this.mt2)
          x[x.t++] = 0;
        for (var i = 0; i < this.m.t; ++i) {
          var j = x[i] & 32767;
          var u0 = j * this.mpl + ((j * this.mph + (x[i] >> 15) * this.mpl & this.um) << 15) & x.DM;
          j = i + this.m.t;
          x[j] += this.m.am(0, u0, x, i, 0, this.m.t);
          while (x[j] >= x.DV) {
            x[j] -= x.DV;
            x[++j]++;
          }
        }
        x.clamp();
        x.drShiftTo(this.m.t, x);
        if (x.compareTo(this.m) >= 0) x.subTo(this.m, x);
      }
      function montSqrTo(x, r) {
        x.squareTo(r);
        this.reduce(r);
      }
      function montMulTo(x, y, r) {
        x.multiplyTo(y, r);
        this.reduce(r);
      }
      Montgomery.prototype.convert = montConvert;
      Montgomery.prototype.revert = montRevert;
      Montgomery.prototype.reduce = montReduce;
      Montgomery.prototype.mulTo = montMulTo;
      Montgomery.prototype.sqrTo = montSqrTo;
      function bnpIsEven() {
        return (this.t > 0 ? this[0] & 1 : this.s) == 0;
      }
      function bnpExp(e, z) {
        if (e > 4294967295 || e < 1) return BigInteger.ONE;
        var r = nbi(), r2 = nbi(), g = z.convert(this), i = nbits(e) - 1;
        g.copyTo(r);
        while (--i >= 0) {
          z.sqrTo(r, r2);
          if ((e & 1 << i) > 0) z.mulTo(r2, g, r);
          else {
            var t = r;
            r = r2;
            r2 = t;
          }
        }
        return z.revert(r);
      }
      function bnModPowInt(e, m) {
        var z;
        if (e < 256 || m.isEven()) z = new Classic(m);
        else z = new Montgomery(m);
        return this.exp(e, z);
      }
      BigInteger.prototype.copyTo = bnpCopyTo;
      BigInteger.prototype.fromInt = bnpFromInt;
      BigInteger.prototype.fromString = bnpFromString;
      BigInteger.prototype.clamp = bnpClamp;
      BigInteger.prototype.dlShiftTo = bnpDLShiftTo;
      BigInteger.prototype.drShiftTo = bnpDRShiftTo;
      BigInteger.prototype.lShiftTo = bnpLShiftTo;
      BigInteger.prototype.rShiftTo = bnpRShiftTo;
      BigInteger.prototype.subTo = bnpSubTo;
      BigInteger.prototype.multiplyTo = bnpMultiplyTo;
      BigInteger.prototype.squareTo = bnpSquareTo;
      BigInteger.prototype.divRemTo = bnpDivRemTo;
      BigInteger.prototype.invDigit = bnpInvDigit;
      BigInteger.prototype.isEven = bnpIsEven;
      BigInteger.prototype.exp = bnpExp;
      BigInteger.prototype.toString = bnToString;
      BigInteger.prototype.negate = bnNegate;
      BigInteger.prototype.abs = bnAbs;
      BigInteger.prototype.compareTo = bnCompareTo;
      BigInteger.prototype.bitLength = bnBitLength;
      BigInteger.prototype.mod = bnMod;
      BigInteger.prototype.modPowInt = bnModPowInt;
      BigInteger.ZERO = nbv(0);
      BigInteger.ONE = nbv(1);
      function bnClone() {
        var r = nbi();
        this.copyTo(r);
        return r;
      }
      function bnIntValue() {
        if (this.s < 0) {
          if (this.t == 1) return this[0] - this.DV;
          else if (this.t == 0) return -1;
        } else if (this.t == 1) return this[0];
        else if (this.t == 0) return 0;
        return (this[1] & (1 << 32 - this.DB) - 1) << this.DB | this[0];
      }
      function bnByteValue() {
        return this.t == 0 ? this.s : this[0] << 24 >> 24;
      }
      function bnShortValue() {
        return this.t == 0 ? this.s : this[0] << 16 >> 16;
      }
      function bnpChunkSize(r) {
        return Math.floor(Math.LN2 * this.DB / Math.log(r));
      }
      function bnSigNum() {
        if (this.s < 0) return -1;
        else if (this.t <= 0 || this.t == 1 && this[0] <= 0) return 0;
        else return 1;
      }
      function bnpToRadix(b) {
        if (b == null) b = 10;
        if (this.signum() == 0 || b < 2 || b > 36) return "0";
        var cs = this.chunkSize(b);
        var a = Math.pow(b, cs);
        var d = nbv(a), y = nbi(), z = nbi(), r = "";
        this.divRemTo(d, y, z);
        while (y.signum() > 0) {
          r = (a + z.intValue()).toString(b).substr(1) + r;
          y.divRemTo(d, y, z);
        }
        return z.intValue().toString(b) + r;
      }
      function bnpFromRadix(s, b) {
        this.fromInt(0);
        if (b == null) b = 10;
        var cs = this.chunkSize(b);
        var d = Math.pow(b, cs), mi = false, j = 0, w = 0;
        for (var i = 0; i < s.length; ++i) {
          var x = intAt(s, i);
          if (x < 0) {
            if (s.charAt(i) == "-" && this.signum() == 0) mi = true;
            continue;
          }
          w = b * w + x;
          if (++j >= cs) {
            this.dMultiply(d);
            this.dAddOffset(w, 0);
            j = 0;
            w = 0;
          }
        }
        if (j > 0) {
          this.dMultiply(Math.pow(b, j));
          this.dAddOffset(w, 0);
        }
        if (mi) BigInteger.ZERO.subTo(this, this);
      }
      function bnpFromNumber(a, b, c) {
        if ("number" == typeof b) {
          if (a < 2) this.fromInt(1);
          else {
            this.fromNumber(a, c);
            if (!this.testBit(a - 1))
              this.bitwiseTo(BigInteger.ONE.shiftLeft(a - 1), op_or, this);
            if (this.isEven()) this.dAddOffset(1, 0);
            while (!this.isProbablePrime(b)) {
              this.dAddOffset(2, 0);
              if (this.bitLength() > a) this.subTo(BigInteger.ONE.shiftLeft(a - 1), this);
            }
          }
        } else {
          var x = new Array(), t = a & 7;
          x.length = (a >> 3) + 1;
          b.nextBytes(x);
          if (t > 0) x[0] &= (1 << t) - 1;
          else x[0] = 0;
          this.fromString(x, 256);
        }
      }
      function bnToByteArray() {
        var i = this.t, r = new Array();
        r[0] = this.s;
        var p = this.DB - i * this.DB % 8, d, k = 0;
        if (i-- > 0) {
          if (p < this.DB && (d = this[i] >> p) != (this.s & this.DM) >> p)
            r[k++] = d | this.s << this.DB - p;
          while (i >= 0) {
            if (p < 8) {
              d = (this[i] & (1 << p) - 1) << 8 - p;
              d |= this[--i] >> (p += this.DB - 8);
            } else {
              d = this[i] >> (p -= 8) & 255;
              if (p <= 0) {
                p += this.DB;
                --i;
              }
            }
            if ((d & 128) != 0) d |= -256;
            if (k == 0 && (this.s & 128) != (d & 128)) ++k;
            if (k > 0 || d != this.s) r[k++] = d;
          }
        }
        return r;
      }
      function bnEquals(a) {
        return this.compareTo(a) == 0;
      }
      function bnMin(a) {
        return this.compareTo(a) < 0 ? this : a;
      }
      function bnMax(a) {
        return this.compareTo(a) > 0 ? this : a;
      }
      function bnpBitwiseTo(a, op, r) {
        var i, f, m = Math.min(a.t, this.t);
        for (i = 0; i < m; ++i) r[i] = op(this[i], a[i]);
        if (a.t < this.t) {
          f = a.s & this.DM;
          for (i = m; i < this.t; ++i) r[i] = op(this[i], f);
          r.t = this.t;
        } else {
          f = this.s & this.DM;
          for (i = m; i < a.t; ++i) r[i] = op(f, a[i]);
          r.t = a.t;
        }
        r.s = op(this.s, a.s);
        r.clamp();
      }
      function op_and(x, y) {
        return x & y;
      }
      function bnAnd(a) {
        var r = nbi();
        this.bitwiseTo(a, op_and, r);
        return r;
      }
      function op_or(x, y) {
        return x | y;
      }
      function bnOr(a) {
        var r = nbi();
        this.bitwiseTo(a, op_or, r);
        return r;
      }
      function op_xor(x, y) {
        return x ^ y;
      }
      function bnXor(a) {
        var r = nbi();
        this.bitwiseTo(a, op_xor, r);
        return r;
      }
      function op_andnot(x, y) {
        return x & ~y;
      }
      function bnAndNot(a) {
        var r = nbi();
        this.bitwiseTo(a, op_andnot, r);
        return r;
      }
      function bnNot() {
        var r = nbi();
        for (var i = 0; i < this.t; ++i) r[i] = this.DM & ~this[i];
        r.t = this.t;
        r.s = ~this.s;
        return r;
      }
      function bnShiftLeft(n2) {
        var r = nbi();
        if (n2 < 0) this.rShiftTo(-n2, r);
        else this.lShiftTo(n2, r);
        return r;
      }
      function bnShiftRight(n2) {
        var r = nbi();
        if (n2 < 0) this.lShiftTo(-n2, r);
        else this.rShiftTo(n2, r);
        return r;
      }
      function lbit(x) {
        if (x == 0) return -1;
        var r = 0;
        if ((x & 65535) == 0) {
          x >>= 16;
          r += 16;
        }
        if ((x & 255) == 0) {
          x >>= 8;
          r += 8;
        }
        if ((x & 15) == 0) {
          x >>= 4;
          r += 4;
        }
        if ((x & 3) == 0) {
          x >>= 2;
          r += 2;
        }
        if ((x & 1) == 0) ++r;
        return r;
      }
      function bnGetLowestSetBit() {
        for (var i = 0; i < this.t; ++i)
          if (this[i] != 0) return i * this.DB + lbit(this[i]);
        if (this.s < 0) return this.t * this.DB;
        return -1;
      }
      function cbit(x) {
        var r = 0;
        while (x != 0) {
          x &= x - 1;
          ++r;
        }
        return r;
      }
      function bnBitCount() {
        var r = 0, x = this.s & this.DM;
        for (var i = 0; i < this.t; ++i) r += cbit(this[i] ^ x);
        return r;
      }
      function bnTestBit(n2) {
        var j = Math.floor(n2 / this.DB);
        if (j >= this.t) return this.s != 0;
        return (this[j] & 1 << n2 % this.DB) != 0;
      }
      function bnpChangeBit(n2, op) {
        var r = BigInteger.ONE.shiftLeft(n2);
        this.bitwiseTo(r, op, r);
        return r;
      }
      function bnSetBit(n2) {
        return this.changeBit(n2, op_or);
      }
      function bnClearBit(n2) {
        return this.changeBit(n2, op_andnot);
      }
      function bnFlipBit(n2) {
        return this.changeBit(n2, op_xor);
      }
      function bnpAddTo(a, r) {
        var i = 0, c = 0, m = Math.min(a.t, this.t);
        while (i < m) {
          c += this[i] + a[i];
          r[i++] = c & this.DM;
          c >>= this.DB;
        }
        if (a.t < this.t) {
          c += a.s;
          while (i < this.t) {
            c += this[i];
            r[i++] = c & this.DM;
            c >>= this.DB;
          }
          c += this.s;
        } else {
          c += this.s;
          while (i < a.t) {
            c += a[i];
            r[i++] = c & this.DM;
            c >>= this.DB;
          }
          c += a.s;
        }
        r.s = c < 0 ? -1 : 0;
        if (c > 0) r[i++] = c;
        else if (c < -1) r[i++] = this.DV + c;
        r.t = i;
        r.clamp();
      }
      function bnAdd(a) {
        var r = nbi();
        this.addTo(a, r);
        return r;
      }
      function bnSubtract(a) {
        var r = nbi();
        this.subTo(a, r);
        return r;
      }
      function bnMultiply(a) {
        var r = nbi();
        this.multiplyTo(a, r);
        return r;
      }
      function bnSquare() {
        var r = nbi();
        this.squareTo(r);
        return r;
      }
      function bnDivide(a) {
        var r = nbi();
        this.divRemTo(a, r, null);
        return r;
      }
      function bnRemainder(a) {
        var r = nbi();
        this.divRemTo(a, null, r);
        return r;
      }
      function bnDivideAndRemainder(a) {
        var q = nbi(), r = nbi();
        this.divRemTo(a, q, r);
        return new Array(q, r);
      }
      function bnpDMultiply(n2) {
        this[this.t] = this.am(0, n2 - 1, this, 0, 0, this.t);
        ++this.t;
        this.clamp();
      }
      function bnpDAddOffset(n2, w) {
        if (n2 == 0) return;
        while (this.t <= w) this[this.t++] = 0;
        this[w] += n2;
        while (this[w] >= this.DV) {
          this[w] -= this.DV;
          if (++w >= this.t) this[this.t++] = 0;
          ++this[w];
        }
      }
      function NullExp() {
      }
      function nNop(x) {
        return x;
      }
      function nMulTo(x, y, r) {
        x.multiplyTo(y, r);
      }
      function nSqrTo(x, r) {
        x.squareTo(r);
      }
      NullExp.prototype.convert = nNop;
      NullExp.prototype.revert = nNop;
      NullExp.prototype.mulTo = nMulTo;
      NullExp.prototype.sqrTo = nSqrTo;
      function bnPow(e) {
        return this.exp(e, new NullExp());
      }
      function bnpMultiplyLowerTo(a, n2, r) {
        var i = Math.min(this.t + a.t, n2);
        r.s = 0;
        r.t = i;
        while (i > 0) r[--i] = 0;
        var j;
        for (j = r.t - this.t; i < j; ++i) r[i + this.t] = this.am(0, a[i], r, i, 0, this.t);
        for (j = Math.min(a.t, n2); i < j; ++i) this.am(0, a[i], r, i, 0, n2 - i);
        r.clamp();
      }
      function bnpMultiplyUpperTo(a, n2, r) {
        --n2;
        var i = r.t = this.t + a.t - n2;
        r.s = 0;
        while (--i >= 0) r[i] = 0;
        for (i = Math.max(n2 - this.t, 0); i < a.t; ++i)
          r[this.t + i - n2] = this.am(n2 - i, a[i], r, 0, 0, this.t + i - n2);
        r.clamp();
        r.drShiftTo(1, r);
      }
      function Barrett(m) {
        this.r2 = nbi();
        this.q3 = nbi();
        BigInteger.ONE.dlShiftTo(2 * m.t, this.r2);
        this.mu = this.r2.divide(m);
        this.m = m;
      }
      function barrettConvert(x) {
        if (x.s < 0 || x.t > 2 * this.m.t) return x.mod(this.m);
        else if (x.compareTo(this.m) < 0) return x;
        else {
          var r = nbi();
          x.copyTo(r);
          this.reduce(r);
          return r;
        }
      }
      function barrettRevert(x) {
        return x;
      }
      function barrettReduce(x) {
        x.drShiftTo(this.m.t - 1, this.r2);
        if (x.t > this.m.t + 1) {
          x.t = this.m.t + 1;
          x.clamp();
        }
        this.mu.multiplyUpperTo(this.r2, this.m.t + 1, this.q3);
        this.m.multiplyLowerTo(this.q3, this.m.t + 1, this.r2);
        while (x.compareTo(this.r2) < 0) x.dAddOffset(1, this.m.t + 1);
        x.subTo(this.r2, x);
        while (x.compareTo(this.m) >= 0) x.subTo(this.m, x);
      }
      function barrettSqrTo(x, r) {
        x.squareTo(r);
        this.reduce(r);
      }
      function barrettMulTo(x, y, r) {
        x.multiplyTo(y, r);
        this.reduce(r);
      }
      Barrett.prototype.convert = barrettConvert;
      Barrett.prototype.revert = barrettRevert;
      Barrett.prototype.reduce = barrettReduce;
      Barrett.prototype.mulTo = barrettMulTo;
      Barrett.prototype.sqrTo = barrettSqrTo;
      function bnModPow(e, m) {
        var i = e.bitLength(), k, r = nbv(1), z;
        if (i <= 0) return r;
        else if (i < 18) k = 1;
        else if (i < 48) k = 3;
        else if (i < 144) k = 4;
        else if (i < 768) k = 5;
        else k = 6;
        if (i < 8)
          z = new Classic(m);
        else if (m.isEven())
          z = new Barrett(m);
        else
          z = new Montgomery(m);
        var g = new Array(), n2 = 3, k1 = k - 1, km = (1 << k) - 1;
        g[1] = z.convert(this);
        if (k > 1) {
          var g2 = nbi();
          z.sqrTo(g[1], g2);
          while (n2 <= km) {
            g[n2] = nbi();
            z.mulTo(g2, g[n2 - 2], g[n2]);
            n2 += 2;
          }
        }
        var j = e.t - 1, w, is1 = true, r2 = nbi(), t;
        i = nbits(e[j]) - 1;
        while (j >= 0) {
          if (i >= k1) w = e[j] >> i - k1 & km;
          else {
            w = (e[j] & (1 << i + 1) - 1) << k1 - i;
            if (j > 0) w |= e[j - 1] >> this.DB + i - k1;
          }
          n2 = k;
          while ((w & 1) == 0) {
            w >>= 1;
            --n2;
          }
          if ((i -= n2) < 0) {
            i += this.DB;
            --j;
          }
          if (is1) {
            g[w].copyTo(r);
            is1 = false;
          } else {
            while (n2 > 1) {
              z.sqrTo(r, r2);
              z.sqrTo(r2, r);
              n2 -= 2;
            }
            if (n2 > 0) z.sqrTo(r, r2);
            else {
              t = r;
              r = r2;
              r2 = t;
            }
            z.mulTo(r2, g[w], r);
          }
          while (j >= 0 && (e[j] & 1 << i) == 0) {
            z.sqrTo(r, r2);
            t = r;
            r = r2;
            r2 = t;
            if (--i < 0) {
              i = this.DB - 1;
              --j;
            }
          }
        }
        return z.revert(r);
      }
      function bnGCD(a) {
        var x = this.s < 0 ? this.negate() : this.clone();
        var y = a.s < 0 ? a.negate() : a.clone();
        if (x.compareTo(y) < 0) {
          var t = x;
          x = y;
          y = t;
        }
        var i = x.getLowestSetBit(), g = y.getLowestSetBit();
        if (g < 0) return x;
        if (i < g) g = i;
        if (g > 0) {
          x.rShiftTo(g, x);
          y.rShiftTo(g, y);
        }
        while (x.signum() > 0) {
          if ((i = x.getLowestSetBit()) > 0) x.rShiftTo(i, x);
          if ((i = y.getLowestSetBit()) > 0) y.rShiftTo(i, y);
          if (x.compareTo(y) >= 0) {
            x.subTo(y, x);
            x.rShiftTo(1, x);
          } else {
            y.subTo(x, y);
            y.rShiftTo(1, y);
          }
        }
        if (g > 0) y.lShiftTo(g, y);
        return y;
      }
      function bnpModInt(n2) {
        if (n2 <= 0) return 0;
        var d = this.DV % n2, r = this.s < 0 ? n2 - 1 : 0;
        if (this.t > 0)
          if (d == 0) r = this[0] % n2;
          else
            for (var i = this.t - 1; i >= 0; --i) r = (d * r + this[i]) % n2;
        return r;
      }
      function bnModInverse(m) {
        var ac = m.isEven();
        if (this.isEven() && ac || m.signum() == 0) return BigInteger.ZERO;
        var u = m.clone(), v = this.clone();
        var a = nbv(1), b = nbv(0), c = nbv(0), d = nbv(1);
        while (u.signum() != 0) {
          while (u.isEven()) {
            u.rShiftTo(1, u);
            if (ac) {
              if (!a.isEven() || !b.isEven()) {
                a.addTo(this, a);
                b.subTo(m, b);
              }
              a.rShiftTo(1, a);
            } else if (!b.isEven()) b.subTo(m, b);
            b.rShiftTo(1, b);
          }
          while (v.isEven()) {
            v.rShiftTo(1, v);
            if (ac) {
              if (!c.isEven() || !d.isEven()) {
                c.addTo(this, c);
                d.subTo(m, d);
              }
              c.rShiftTo(1, c);
            } else if (!d.isEven()) d.subTo(m, d);
            d.rShiftTo(1, d);
          }
          if (u.compareTo(v) >= 0) {
            u.subTo(v, u);
            if (ac) a.subTo(c, a);
            b.subTo(d, b);
          } else {
            v.subTo(u, v);
            if (ac) c.subTo(a, c);
            d.subTo(b, d);
          }
        }
        if (v.compareTo(BigInteger.ONE) != 0) return BigInteger.ZERO;
        if (d.compareTo(m) >= 0) return d.subtract(m);
        if (d.signum() < 0) d.addTo(m, d);
        else return d;
        if (d.signum() < 0) return d.add(m);
        else return d;
      }
      var lowprimes = [2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37, 41, 43, 47, 53, 59, 61, 67, 71, 73, 79, 83, 89, 97, 101, 103, 107, 109, 113, 127, 131, 137, 139, 149, 151, 157, 163, 167, 173, 179, 181, 191, 193, 197, 199, 211, 223, 227, 229, 233, 239, 241, 251, 257, 263, 269, 271, 277, 281, 283, 293, 307, 311, 313, 317, 331, 337, 347, 349, 353, 359, 367, 373, 379, 383, 389, 397, 401, 409, 419, 421, 431, 433, 439, 443, 449, 457, 461, 463, 467, 479, 487, 491, 499, 503, 509, 521, 523, 541, 547, 557, 563, 569, 571, 577, 587, 593, 599, 601, 607, 613, 617, 619, 631, 641, 643, 647, 653, 659, 661, 673, 677, 683, 691, 701, 709, 719, 727, 733, 739, 743, 751, 757, 761, 769, 773, 787, 797, 809, 811, 821, 823, 827, 829, 839, 853, 857, 859, 863, 877, 881, 883, 887, 907, 911, 919, 929, 937, 941, 947, 953, 967, 971, 977, 983, 991, 997];
      var lplim = (1 << 26) / lowprimes[lowprimes.length - 1];
      function bnIsProbablePrime(t) {
        var i, x = this.abs();
        if (x.t == 1 && x[0] <= lowprimes[lowprimes.length - 1]) {
          for (i = 0; i < lowprimes.length; ++i)
            if (x[0] == lowprimes[i]) return true;
          return false;
        }
        if (x.isEven()) return false;
        i = 1;
        while (i < lowprimes.length) {
          var m = lowprimes[i], j = i + 1;
          while (j < lowprimes.length && m < lplim) m *= lowprimes[j++];
          m = x.modInt(m);
          while (i < j)
            if (m % lowprimes[i++] == 0) return false;
        }
        return x.millerRabin(t);
      }
      function bnpMillerRabin(t) {
        var n1 = this.subtract(BigInteger.ONE);
        var k = n1.getLowestSetBit();
        if (k <= 0) return false;
        var r = n1.shiftRight(k);
        t = t + 1 >> 1;
        if (t > lowprimes.length) t = lowprimes.length;
        var a = nbi();
        for (var i = 0; i < t; ++i) {
          a.fromInt(lowprimes[Math.floor(Math.random() * lowprimes.length)]);
          var y = a.modPow(r, this);
          if (y.compareTo(BigInteger.ONE) != 0 && y.compareTo(n1) != 0) {
            var j = 1;
            while (j++ < k && y.compareTo(n1) != 0) {
              y = y.modPowInt(2, this);
              if (y.compareTo(BigInteger.ONE) == 0) return false;
            }
            if (y.compareTo(n1) != 0) return false;
          }
        }
        return true;
      }
      BigInteger.prototype.chunkSize = bnpChunkSize;
      BigInteger.prototype.toRadix = bnpToRadix;
      BigInteger.prototype.fromRadix = bnpFromRadix;
      BigInteger.prototype.fromNumber = bnpFromNumber;
      BigInteger.prototype.bitwiseTo = bnpBitwiseTo;
      BigInteger.prototype.changeBit = bnpChangeBit;
      BigInteger.prototype.addTo = bnpAddTo;
      BigInteger.prototype.dMultiply = bnpDMultiply;
      BigInteger.prototype.dAddOffset = bnpDAddOffset;
      BigInteger.prototype.multiplyLowerTo = bnpMultiplyLowerTo;
      BigInteger.prototype.multiplyUpperTo = bnpMultiplyUpperTo;
      BigInteger.prototype.modInt = bnpModInt;
      BigInteger.prototype.millerRabin = bnpMillerRabin;
      BigInteger.prototype.clone = bnClone;
      BigInteger.prototype.intValue = bnIntValue;
      BigInteger.prototype.byteValue = bnByteValue;
      BigInteger.prototype.shortValue = bnShortValue;
      BigInteger.prototype.signum = bnSigNum;
      BigInteger.prototype.toByteArray = bnToByteArray;
      BigInteger.prototype.equals = bnEquals;
      BigInteger.prototype.min = bnMin;
      BigInteger.prototype.max = bnMax;
      BigInteger.prototype.and = bnAnd;
      BigInteger.prototype.or = bnOr;
      BigInteger.prototype.xor = bnXor;
      BigInteger.prototype.andNot = bnAndNot;
      BigInteger.prototype.not = bnNot;
      BigInteger.prototype.shiftLeft = bnShiftLeft;
      BigInteger.prototype.shiftRight = bnShiftRight;
      BigInteger.prototype.getLowestSetBit = bnGetLowestSetBit;
      BigInteger.prototype.bitCount = bnBitCount;
      BigInteger.prototype.testBit = bnTestBit;
      BigInteger.prototype.setBit = bnSetBit;
      BigInteger.prototype.clearBit = bnClearBit;
      BigInteger.prototype.flipBit = bnFlipBit;
      BigInteger.prototype.add = bnAdd;
      BigInteger.prototype.subtract = bnSubtract;
      BigInteger.prototype.multiply = bnMultiply;
      BigInteger.prototype.divide = bnDivide;
      BigInteger.prototype.remainder = bnRemainder;
      BigInteger.prototype.divideAndRemainder = bnDivideAndRemainder;
      BigInteger.prototype.modPow = bnModPow;
      BigInteger.prototype.modInverse = bnModInverse;
      BigInteger.prototype.pow = bnPow;
      BigInteger.prototype.gcd = bnGCD;
      BigInteger.prototype.isProbablePrime = bnIsProbablePrime;
      BigInteger.prototype.square = bnSquare;
      var Int128 = BigInteger;
      Int128.prototype.IsNegative = function() {
        if (this.compareTo(Int128.ZERO) == -1) return true;
        else return false;
      };
      Int128.op_Equality = function(val1, val2) {
        if (val1.compareTo(val2) == 0) return true;
        else return false;
      };
      Int128.op_Inequality = function(val1, val2) {
        if (val1.compareTo(val2) != 0) return true;
        else return false;
      };
      Int128.op_GreaterThan = function(val1, val2) {
        if (val1.compareTo(val2) > 0) return true;
        else return false;
      };
      Int128.op_LessThan = function(val1, val2) {
        if (val1.compareTo(val2) < 0) return true;
        else return false;
      };
      Int128.op_Addition = function(lhs, rhs) {
        return new Int128(lhs, void 0, void 0).add(new Int128(rhs, void 0, void 0));
      };
      Int128.op_Subtraction = function(lhs, rhs) {
        return new Int128(lhs, void 0, void 0).subtract(new Int128(rhs, void 0, void 0));
      };
      Int128.Int128Mul = function(lhs, rhs) {
        return new Int128(lhs, void 0, void 0).multiply(new Int128(rhs, void 0, void 0));
      };
      Int128.op_Division = function(lhs, rhs) {
        return lhs.divide(rhs);
      };
      Int128.prototype.ToDouble = function() {
        return parseFloat(this.toString());
      };
      var Inherit = function(ce, ce2) {
        var p;
        if (typeof Object.getOwnPropertyNames === "undefined") {
          for (p in ce2.prototype)
            if (typeof ce.prototype[p] === "undefined" || ce.prototype[p] === Object.prototype[p]) ce.prototype[p] = ce2.prototype[p];
          for (p in ce2)
            if (typeof ce[p] === "undefined") ce[p] = ce2[p];
          ce.$baseCtor = ce2;
        } else {
          var props = Object.getOwnPropertyNames(ce2.prototype);
          for (var i = 0; i < props.length; i++)
            if (typeof Object.getOwnPropertyDescriptor(ce.prototype, props[i]) === "undefined") Object.defineProperty(ce.prototype, props[i], Object.getOwnPropertyDescriptor(ce2.prototype, props[i]));
          for (p in ce2)
            if (typeof ce[p] === "undefined") ce[p] = ce2[p];
          ce.$baseCtor = ce2;
        }
      };
      ClipperLib2.Path = function() {
        return [];
      };
      ClipperLib2.Path.prototype.push = Array.prototype.push;
      ClipperLib2.Paths = function() {
        return [];
      };
      ClipperLib2.Paths.prototype.push = Array.prototype.push;
      ClipperLib2.DoublePoint = function() {
        var a = arguments;
        this.X = 0;
        this.Y = 0;
        if (a.length === 1) {
          this.X = a[0].X;
          this.Y = a[0].Y;
        } else if (a.length === 2) {
          this.X = a[0];
          this.Y = a[1];
        }
      };
      ClipperLib2.DoublePoint0 = function() {
        this.X = 0;
        this.Y = 0;
      };
      ClipperLib2.DoublePoint0.prototype = ClipperLib2.DoublePoint.prototype;
      ClipperLib2.DoublePoint1 = function(dp) {
        this.X = dp.X;
        this.Y = dp.Y;
      };
      ClipperLib2.DoublePoint1.prototype = ClipperLib2.DoublePoint.prototype;
      ClipperLib2.DoublePoint2 = function(x, y) {
        this.X = x;
        this.Y = y;
      };
      ClipperLib2.DoublePoint2.prototype = ClipperLib2.DoublePoint.prototype;
      ClipperLib2.PolyNode = function() {
        this.m_Parent = null;
        this.m_polygon = new ClipperLib2.Path();
        this.m_Index = 0;
        this.m_jointype = 0;
        this.m_endtype = 0;
        this.m_Childs = [];
        this.IsOpen = false;
      };
      ClipperLib2.PolyNode.prototype.IsHoleNode = function() {
        var result = true;
        var node = this.m_Parent;
        while (node !== null) {
          result = !result;
          node = node.m_Parent;
        }
        return result;
      };
      ClipperLib2.PolyNode.prototype.ChildCount = function() {
        return this.m_Childs.length;
      };
      ClipperLib2.PolyNode.prototype.Contour = function() {
        return this.m_polygon;
      };
      ClipperLib2.PolyNode.prototype.AddChild = function(Child) {
        var cnt = this.m_Childs.length;
        this.m_Childs.push(Child);
        Child.m_Parent = this;
        Child.m_Index = cnt;
      };
      ClipperLib2.PolyNode.prototype.GetNext = function() {
        if (this.m_Childs.length > 0)
          return this.m_Childs[0];
        else
          return this.GetNextSiblingUp();
      };
      ClipperLib2.PolyNode.prototype.GetNextSiblingUp = function() {
        if (this.m_Parent === null)
          return null;
        else if (this.m_Index === this.m_Parent.m_Childs.length - 1)
          return this.m_Parent.GetNextSiblingUp();
        else
          return this.m_Parent.m_Childs[this.m_Index + 1];
      };
      ClipperLib2.PolyNode.prototype.Childs = function() {
        return this.m_Childs;
      };
      ClipperLib2.PolyNode.prototype.Parent = function() {
        return this.m_Parent;
      };
      ClipperLib2.PolyNode.prototype.IsHole = function() {
        return this.IsHoleNode();
      };
      ClipperLib2.PolyTree = function() {
        this.m_AllPolys = [];
        ClipperLib2.PolyNode.call(this);
      };
      ClipperLib2.PolyTree.prototype.Clear = function() {
        for (var i = 0, ilen = this.m_AllPolys.length; i < ilen; i++)
          this.m_AllPolys[i] = null;
        this.m_AllPolys.length = 0;
        this.m_Childs.length = 0;
      };
      ClipperLib2.PolyTree.prototype.GetFirst = function() {
        if (this.m_Childs.length > 0)
          return this.m_Childs[0];
        else
          return null;
      };
      ClipperLib2.PolyTree.prototype.Total = function() {
        var result = this.m_AllPolys.length;
        if (result > 0 && this.m_Childs[0] !== this.m_AllPolys[0]) result--;
        return result;
      };
      Inherit(ClipperLib2.PolyTree, ClipperLib2.PolyNode);
      ClipperLib2.Math_Abs_Int64 = ClipperLib2.Math_Abs_Int32 = ClipperLib2.Math_Abs_Double = function(a) {
        return Math.abs(a);
      };
      ClipperLib2.Math_Max_Int32_Int32 = function(a, b) {
        return Math.max(a, b);
      };
      if (browser.msie || browser.opera || browser.safari) ClipperLib2.Cast_Int32 = function(a) {
        return a | 0;
      };
      else ClipperLib2.Cast_Int32 = function(a) {
        return ~~a;
      };
      if (typeof Number.toInteger === "undefined")
        Number.toInteger = null;
      if (browser.chrome) ClipperLib2.Cast_Int64 = function(a) {
        if (a < -2147483648 || a > 2147483647)
          return a < 0 ? Math.ceil(a) : Math.floor(a);
        else return ~~a;
      };
      else if (browser.firefox && typeof Number.toInteger === "function") ClipperLib2.Cast_Int64 = function(a) {
        return Number.toInteger(a);
      };
      else if (browser.msie7 || browser.msie8) ClipperLib2.Cast_Int64 = function(a) {
        return parseInt(a, 10);
      };
      else if (browser.msie) ClipperLib2.Cast_Int64 = function(a) {
        if (a < -2147483648 || a > 2147483647)
          return a < 0 ? Math.ceil(a) : Math.floor(a);
        return a | 0;
      };
      else ClipperLib2.Cast_Int64 = function(a) {
        return a < 0 ? Math.ceil(a) : Math.floor(a);
      };
      ClipperLib2.Clear = function(a) {
        a.length = 0;
      };
      ClipperLib2.PI = 3.141592653589793;
      ClipperLib2.PI2 = 2 * 3.141592653589793;
      ClipperLib2.IntPoint = function() {
        var a = arguments, alen = a.length;
        this.X = 0;
        this.Y = 0;
        if (ClipperLib2.use_xyz) {
          this.Z = 0;
          if (alen === 3) {
            this.X = a[0];
            this.Y = a[1];
            this.Z = a[2];
          } else if (alen === 2) {
            this.X = a[0];
            this.Y = a[1];
            this.Z = 0;
          } else if (alen === 1) {
            if (a[0] instanceof ClipperLib2.DoublePoint) {
              var dp = a[0];
              this.X = ClipperLib2.Clipper.Round(dp.X);
              this.Y = ClipperLib2.Clipper.Round(dp.Y);
              this.Z = 0;
            } else {
              var pt = a[0];
              if (typeof pt.Z === "undefined") pt.Z = 0;
              this.X = pt.X;
              this.Y = pt.Y;
              this.Z = pt.Z;
            }
          } else {
            this.X = 0;
            this.Y = 0;
            this.Z = 0;
          }
        } else {
          if (alen === 2) {
            this.X = a[0];
            this.Y = a[1];
          } else if (alen === 1) {
            if (a[0] instanceof ClipperLib2.DoublePoint) {
              var dp = a[0];
              this.X = ClipperLib2.Clipper.Round(dp.X);
              this.Y = ClipperLib2.Clipper.Round(dp.Y);
            } else {
              var pt = a[0];
              this.X = pt.X;
              this.Y = pt.Y;
            }
          } else {
            this.X = 0;
            this.Y = 0;
          }
        }
      };
      ClipperLib2.IntPoint.op_Equality = function(a, b) {
        return a.X === b.X && a.Y === b.Y;
      };
      ClipperLib2.IntPoint.op_Inequality = function(a, b) {
        return a.X !== b.X || a.Y !== b.Y;
      };
      ClipperLib2.IntPoint0 = function() {
        this.X = 0;
        this.Y = 0;
        if (ClipperLib2.use_xyz)
          this.Z = 0;
      };
      ClipperLib2.IntPoint0.prototype = ClipperLib2.IntPoint.prototype;
      ClipperLib2.IntPoint1 = function(pt) {
        this.X = pt.X;
        this.Y = pt.Y;
        if (ClipperLib2.use_xyz) {
          if (typeof pt.Z === "undefined") this.Z = 0;
          else this.Z = pt.Z;
        }
      };
      ClipperLib2.IntPoint1.prototype = ClipperLib2.IntPoint.prototype;
      ClipperLib2.IntPoint1dp = function(dp) {
        this.X = ClipperLib2.Clipper.Round(dp.X);
        this.Y = ClipperLib2.Clipper.Round(dp.Y);
        if (ClipperLib2.use_xyz)
          this.Z = 0;
      };
      ClipperLib2.IntPoint1dp.prototype = ClipperLib2.IntPoint.prototype;
      ClipperLib2.IntPoint2 = function(x, y, z) {
        this.X = x;
        this.Y = y;
        if (ClipperLib2.use_xyz) {
          if (typeof z === "undefined") this.Z = 0;
          else this.Z = z;
        }
      };
      ClipperLib2.IntPoint2.prototype = ClipperLib2.IntPoint.prototype;
      ClipperLib2.IntRect = function() {
        var a = arguments, alen = a.length;
        if (alen === 4) {
          this.left = a[0];
          this.top = a[1];
          this.right = a[2];
          this.bottom = a[3];
        } else if (alen === 1) {
          var ir = a[0];
          this.left = ir.left;
          this.top = ir.top;
          this.right = ir.right;
          this.bottom = ir.bottom;
        } else {
          this.left = 0;
          this.top = 0;
          this.right = 0;
          this.bottom = 0;
        }
      };
      ClipperLib2.IntRect0 = function() {
        this.left = 0;
        this.top = 0;
        this.right = 0;
        this.bottom = 0;
      };
      ClipperLib2.IntRect0.prototype = ClipperLib2.IntRect.prototype;
      ClipperLib2.IntRect1 = function(ir) {
        this.left = ir.left;
        this.top = ir.top;
        this.right = ir.right;
        this.bottom = ir.bottom;
      };
      ClipperLib2.IntRect1.prototype = ClipperLib2.IntRect.prototype;
      ClipperLib2.IntRect4 = function(l, t, r, b) {
        this.left = l;
        this.top = t;
        this.right = r;
        this.bottom = b;
      };
      ClipperLib2.IntRect4.prototype = ClipperLib2.IntRect.prototype;
      ClipperLib2.ClipType = {
        ctIntersection: 0,
        ctUnion: 1,
        ctDifference: 2,
        ctXor: 3
      };
      ClipperLib2.PolyType = {
        ptSubject: 0,
        ptClip: 1
      };
      ClipperLib2.PolyFillType = {
        pftEvenOdd: 0,
        pftNonZero: 1,
        pftPositive: 2,
        pftNegative: 3
      };
      ClipperLib2.JoinType = {
        jtSquare: 0,
        jtRound: 1,
        jtMiter: 2
      };
      ClipperLib2.EndType = {
        etOpenSquare: 0,
        etOpenRound: 1,
        etOpenButt: 2,
        etClosedLine: 3,
        etClosedPolygon: 4
      };
      ClipperLib2.EdgeSide = {
        esLeft: 0,
        esRight: 1
      };
      ClipperLib2.Direction = {
        dRightToLeft: 0,
        dLeftToRight: 1
      };
      ClipperLib2.TEdge = function() {
        this.Bot = new ClipperLib2.IntPoint0();
        this.Curr = new ClipperLib2.IntPoint0();
        this.Top = new ClipperLib2.IntPoint0();
        this.Delta = new ClipperLib2.IntPoint0();
        this.Dx = 0;
        this.PolyTyp = ClipperLib2.PolyType.ptSubject;
        this.Side = ClipperLib2.EdgeSide.esLeft;
        this.WindDelta = 0;
        this.WindCnt = 0;
        this.WindCnt2 = 0;
        this.OutIdx = 0;
        this.Next = null;
        this.Prev = null;
        this.NextInLML = null;
        this.NextInAEL = null;
        this.PrevInAEL = null;
        this.NextInSEL = null;
        this.PrevInSEL = null;
      };
      ClipperLib2.IntersectNode = function() {
        this.Edge1 = null;
        this.Edge2 = null;
        this.Pt = new ClipperLib2.IntPoint0();
      };
      ClipperLib2.MyIntersectNodeSort = function() {
      };
      ClipperLib2.MyIntersectNodeSort.Compare = function(node1, node2) {
        var i = node2.Pt.Y - node1.Pt.Y;
        if (i > 0) return 1;
        else if (i < 0) return -1;
        else return 0;
      };
      ClipperLib2.LocalMinima = function() {
        this.Y = 0;
        this.LeftBound = null;
        this.RightBound = null;
        this.Next = null;
      };
      ClipperLib2.Scanbeam = function() {
        this.Y = 0;
        this.Next = null;
      };
      ClipperLib2.Maxima = function() {
        this.X = 0;
        this.Next = null;
        this.Prev = null;
      };
      ClipperLib2.OutRec = function() {
        this.Idx = 0;
        this.IsHole = false;
        this.IsOpen = false;
        this.FirstLeft = null;
        this.Pts = null;
        this.BottomPt = null;
        this.PolyNode = null;
      };
      ClipperLib2.OutPt = function() {
        this.Idx = 0;
        this.Pt = new ClipperLib2.IntPoint0();
        this.Next = null;
        this.Prev = null;
      };
      ClipperLib2.Join = function() {
        this.OutPt1 = null;
        this.OutPt2 = null;
        this.OffPt = new ClipperLib2.IntPoint0();
      };
      ClipperLib2.ClipperBase = function() {
        this.m_MinimaList = null;
        this.m_CurrentLM = null;
        this.m_edges = new Array();
        this.m_UseFullRange = false;
        this.m_HasOpenPaths = false;
        this.PreserveCollinear = false;
        this.m_Scanbeam = null;
        this.m_PolyOuts = null;
        this.m_ActiveEdges = null;
      };
      ClipperLib2.ClipperBase.horizontal = -9007199254740992;
      ClipperLib2.ClipperBase.Skip = -2;
      ClipperLib2.ClipperBase.Unassigned = -1;
      ClipperLib2.ClipperBase.tolerance = 1e-20;
      ClipperLib2.ClipperBase.loRange = 47453132;
      ClipperLib2.ClipperBase.hiRange = 4503599627370495;
      ClipperLib2.ClipperBase.near_zero = function(val) {
        return val > -ClipperLib2.ClipperBase.tolerance && val < ClipperLib2.ClipperBase.tolerance;
      };
      ClipperLib2.ClipperBase.IsHorizontal = function(e) {
        return e.Delta.Y === 0;
      };
      ClipperLib2.ClipperBase.prototype.PointIsVertex = function(pt, pp) {
        var pp2 = pp;
        do {
          if (ClipperLib2.IntPoint.op_Equality(pp2.Pt, pt))
            return true;
          pp2 = pp2.Next;
        } while (pp2 !== pp);
        return false;
      };
      ClipperLib2.ClipperBase.prototype.PointOnLineSegment = function(pt, linePt1, linePt2, UseFullRange) {
        if (UseFullRange)
          return pt.X === linePt1.X && pt.Y === linePt1.Y || pt.X === linePt2.X && pt.Y === linePt2.Y || pt.X > linePt1.X === pt.X < linePt2.X && pt.Y > linePt1.Y === pt.Y < linePt2.Y && Int128.op_Equality(
            Int128.Int128Mul(pt.X - linePt1.X, linePt2.Y - linePt1.Y),
            Int128.Int128Mul(linePt2.X - linePt1.X, pt.Y - linePt1.Y)
          );
        else
          return pt.X === linePt1.X && pt.Y === linePt1.Y || pt.X === linePt2.X && pt.Y === linePt2.Y || pt.X > linePt1.X === pt.X < linePt2.X && pt.Y > linePt1.Y === pt.Y < linePt2.Y && (pt.X - linePt1.X) * (linePt2.Y - linePt1.Y) === (linePt2.X - linePt1.X) * (pt.Y - linePt1.Y);
      };
      ClipperLib2.ClipperBase.prototype.PointOnPolygon = function(pt, pp, UseFullRange) {
        var pp2 = pp;
        while (true) {
          if (this.PointOnLineSegment(pt, pp2.Pt, pp2.Next.Pt, UseFullRange))
            return true;
          pp2 = pp2.Next;
          if (pp2 === pp)
            break;
        }
        return false;
      };
      ClipperLib2.ClipperBase.prototype.SlopesEqual = ClipperLib2.ClipperBase.SlopesEqual = function() {
        var a = arguments, alen = a.length;
        var e1, e2, pt1, pt2, pt3, pt4, UseFullRange;
        if (alen === 3) {
          e1 = a[0];
          e2 = a[1];
          UseFullRange = a[2];
          if (UseFullRange)
            return Int128.op_Equality(Int128.Int128Mul(e1.Delta.Y, e2.Delta.X), Int128.Int128Mul(e1.Delta.X, e2.Delta.Y));
          else
            return ClipperLib2.Cast_Int64(e1.Delta.Y * e2.Delta.X) === ClipperLib2.Cast_Int64(e1.Delta.X * e2.Delta.Y);
        } else if (alen === 4) {
          pt1 = a[0];
          pt2 = a[1];
          pt3 = a[2];
          UseFullRange = a[3];
          if (UseFullRange)
            return Int128.op_Equality(Int128.Int128Mul(pt1.Y - pt2.Y, pt2.X - pt3.X), Int128.Int128Mul(pt1.X - pt2.X, pt2.Y - pt3.Y));
          else
            return ClipperLib2.Cast_Int64((pt1.Y - pt2.Y) * (pt2.X - pt3.X)) - ClipperLib2.Cast_Int64((pt1.X - pt2.X) * (pt2.Y - pt3.Y)) === 0;
        } else {
          pt1 = a[0];
          pt2 = a[1];
          pt3 = a[2];
          pt4 = a[3];
          UseFullRange = a[4];
          if (UseFullRange)
            return Int128.op_Equality(Int128.Int128Mul(pt1.Y - pt2.Y, pt3.X - pt4.X), Int128.Int128Mul(pt1.X - pt2.X, pt3.Y - pt4.Y));
          else
            return ClipperLib2.Cast_Int64((pt1.Y - pt2.Y) * (pt3.X - pt4.X)) - ClipperLib2.Cast_Int64((pt1.X - pt2.X) * (pt3.Y - pt4.Y)) === 0;
        }
      };
      ClipperLib2.ClipperBase.SlopesEqual3 = function(e1, e2, UseFullRange) {
        if (UseFullRange)
          return Int128.op_Equality(Int128.Int128Mul(e1.Delta.Y, e2.Delta.X), Int128.Int128Mul(e1.Delta.X, e2.Delta.Y));
        else
          return ClipperLib2.Cast_Int64(e1.Delta.Y * e2.Delta.X) === ClipperLib2.Cast_Int64(e1.Delta.X * e2.Delta.Y);
      };
      ClipperLib2.ClipperBase.SlopesEqual4 = function(pt1, pt2, pt3, UseFullRange) {
        if (UseFullRange)
          return Int128.op_Equality(Int128.Int128Mul(pt1.Y - pt2.Y, pt2.X - pt3.X), Int128.Int128Mul(pt1.X - pt2.X, pt2.Y - pt3.Y));
        else
          return ClipperLib2.Cast_Int64((pt1.Y - pt2.Y) * (pt2.X - pt3.X)) - ClipperLib2.Cast_Int64((pt1.X - pt2.X) * (pt2.Y - pt3.Y)) === 0;
      };
      ClipperLib2.ClipperBase.SlopesEqual5 = function(pt1, pt2, pt3, pt4, UseFullRange) {
        if (UseFullRange)
          return Int128.op_Equality(Int128.Int128Mul(pt1.Y - pt2.Y, pt3.X - pt4.X), Int128.Int128Mul(pt1.X - pt2.X, pt3.Y - pt4.Y));
        else
          return ClipperLib2.Cast_Int64((pt1.Y - pt2.Y) * (pt3.X - pt4.X)) - ClipperLib2.Cast_Int64((pt1.X - pt2.X) * (pt3.Y - pt4.Y)) === 0;
      };
      ClipperLib2.ClipperBase.prototype.Clear = function() {
        this.DisposeLocalMinimaList();
        for (var i = 0, ilen = this.m_edges.length; i < ilen; ++i) {
          for (var j = 0, jlen = this.m_edges[i].length; j < jlen; ++j)
            this.m_edges[i][j] = null;
          ClipperLib2.Clear(this.m_edges[i]);
        }
        ClipperLib2.Clear(this.m_edges);
        this.m_UseFullRange = false;
        this.m_HasOpenPaths = false;
      };
      ClipperLib2.ClipperBase.prototype.DisposeLocalMinimaList = function() {
        while (this.m_MinimaList !== null) {
          var tmpLm = this.m_MinimaList.Next;
          this.m_MinimaList = null;
          this.m_MinimaList = tmpLm;
        }
        this.m_CurrentLM = null;
      };
      ClipperLib2.ClipperBase.prototype.RangeTest = function(Pt, useFullRange) {
        if (useFullRange.Value) {
          if (Pt.X > ClipperLib2.ClipperBase.hiRange || Pt.Y > ClipperLib2.ClipperBase.hiRange || -Pt.X > ClipperLib2.ClipperBase.hiRange || -Pt.Y > ClipperLib2.ClipperBase.hiRange)
            ClipperLib2.Error("Coordinate outside allowed range in RangeTest().");
        } else if (Pt.X > ClipperLib2.ClipperBase.loRange || Pt.Y > ClipperLib2.ClipperBase.loRange || -Pt.X > ClipperLib2.ClipperBase.loRange || -Pt.Y > ClipperLib2.ClipperBase.loRange) {
          useFullRange.Value = true;
          this.RangeTest(Pt, useFullRange);
        }
      };
      ClipperLib2.ClipperBase.prototype.InitEdge = function(e, eNext, ePrev, pt) {
        e.Next = eNext;
        e.Prev = ePrev;
        e.Curr.X = pt.X;
        e.Curr.Y = pt.Y;
        if (ClipperLib2.use_xyz) e.Curr.Z = pt.Z;
        e.OutIdx = -1;
      };
      ClipperLib2.ClipperBase.prototype.InitEdge2 = function(e, polyType) {
        if (e.Curr.Y >= e.Next.Curr.Y) {
          e.Bot.X = e.Curr.X;
          e.Bot.Y = e.Curr.Y;
          if (ClipperLib2.use_xyz) e.Bot.Z = e.Curr.Z;
          e.Top.X = e.Next.Curr.X;
          e.Top.Y = e.Next.Curr.Y;
          if (ClipperLib2.use_xyz) e.Top.Z = e.Next.Curr.Z;
        } else {
          e.Top.X = e.Curr.X;
          e.Top.Y = e.Curr.Y;
          if (ClipperLib2.use_xyz) e.Top.Z = e.Curr.Z;
          e.Bot.X = e.Next.Curr.X;
          e.Bot.Y = e.Next.Curr.Y;
          if (ClipperLib2.use_xyz) e.Bot.Z = e.Next.Curr.Z;
        }
        this.SetDx(e);
        e.PolyTyp = polyType;
      };
      ClipperLib2.ClipperBase.prototype.FindNextLocMin = function(E) {
        var E2;
        for (; ; ) {
          while (ClipperLib2.IntPoint.op_Inequality(E.Bot, E.Prev.Bot) || ClipperLib2.IntPoint.op_Equality(E.Curr, E.Top))
            E = E.Next;
          if (E.Dx !== ClipperLib2.ClipperBase.horizontal && E.Prev.Dx !== ClipperLib2.ClipperBase.horizontal)
            break;
          while (E.Prev.Dx === ClipperLib2.ClipperBase.horizontal)
            E = E.Prev;
          E2 = E;
          while (E.Dx === ClipperLib2.ClipperBase.horizontal)
            E = E.Next;
          if (E.Top.Y === E.Prev.Bot.Y)
            continue;
          if (E2.Prev.Bot.X < E.Bot.X)
            E = E2;
          break;
        }
        return E;
      };
      ClipperLib2.ClipperBase.prototype.ProcessBound = function(E, LeftBoundIsForward) {
        var EStart;
        var Result = E;
        var Horz;
        if (Result.OutIdx === ClipperLib2.ClipperBase.Skip) {
          E = Result;
          if (LeftBoundIsForward) {
            while (E.Top.Y === E.Next.Bot.Y) E = E.Next;
            while (E !== Result && E.Dx === ClipperLib2.ClipperBase.horizontal) E = E.Prev;
          } else {
            while (E.Top.Y === E.Prev.Bot.Y) E = E.Prev;
            while (E !== Result && E.Dx === ClipperLib2.ClipperBase.horizontal) E = E.Next;
          }
          if (E === Result) {
            if (LeftBoundIsForward) Result = E.Next;
            else Result = E.Prev;
          } else {
            if (LeftBoundIsForward)
              E = Result.Next;
            else
              E = Result.Prev;
            var locMin = new ClipperLib2.LocalMinima();
            locMin.Next = null;
            locMin.Y = E.Bot.Y;
            locMin.LeftBound = null;
            locMin.RightBound = E;
            E.WindDelta = 0;
            Result = this.ProcessBound(E, LeftBoundIsForward);
            this.InsertLocalMinima(locMin);
          }
          return Result;
        }
        if (E.Dx === ClipperLib2.ClipperBase.horizontal) {
          if (LeftBoundIsForward) EStart = E.Prev;
          else EStart = E.Next;
          if (EStart.Dx === ClipperLib2.ClipperBase.horizontal) {
            if (EStart.Bot.X !== E.Bot.X && EStart.Top.X !== E.Bot.X)
              this.ReverseHorizontal(E);
          } else if (EStart.Bot.X !== E.Bot.X)
            this.ReverseHorizontal(E);
        }
        EStart = E;
        if (LeftBoundIsForward) {
          while (Result.Top.Y === Result.Next.Bot.Y && Result.Next.OutIdx !== ClipperLib2.ClipperBase.Skip)
            Result = Result.Next;
          if (Result.Dx === ClipperLib2.ClipperBase.horizontal && Result.Next.OutIdx !== ClipperLib2.ClipperBase.Skip) {
            Horz = Result;
            while (Horz.Prev.Dx === ClipperLib2.ClipperBase.horizontal)
              Horz = Horz.Prev;
            if (Horz.Prev.Top.X > Result.Next.Top.X)
              Result = Horz.Prev;
          }
          while (E !== Result) {
            E.NextInLML = E.Next;
            if (E.Dx === ClipperLib2.ClipperBase.horizontal && E !== EStart && E.Bot.X !== E.Prev.Top.X)
              this.ReverseHorizontal(E);
            E = E.Next;
          }
          if (E.Dx === ClipperLib2.ClipperBase.horizontal && E !== EStart && E.Bot.X !== E.Prev.Top.X)
            this.ReverseHorizontal(E);
          Result = Result.Next;
        } else {
          while (Result.Top.Y === Result.Prev.Bot.Y && Result.Prev.OutIdx !== ClipperLib2.ClipperBase.Skip)
            Result = Result.Prev;
          if (Result.Dx === ClipperLib2.ClipperBase.horizontal && Result.Prev.OutIdx !== ClipperLib2.ClipperBase.Skip) {
            Horz = Result;
            while (Horz.Next.Dx === ClipperLib2.ClipperBase.horizontal)
              Horz = Horz.Next;
            if (Horz.Next.Top.X === Result.Prev.Top.X || Horz.Next.Top.X > Result.Prev.Top.X) {
              Result = Horz.Next;
            }
          }
          while (E !== Result) {
            E.NextInLML = E.Prev;
            if (E.Dx === ClipperLib2.ClipperBase.horizontal && E !== EStart && E.Bot.X !== E.Next.Top.X)
              this.ReverseHorizontal(E);
            E = E.Prev;
          }
          if (E.Dx === ClipperLib2.ClipperBase.horizontal && E !== EStart && E.Bot.X !== E.Next.Top.X)
            this.ReverseHorizontal(E);
          Result = Result.Prev;
        }
        return Result;
      };
      ClipperLib2.ClipperBase.prototype.AddPath = function(pg, polyType, Closed) {
        if (ClipperLib2.use_lines) {
          if (!Closed && polyType === ClipperLib2.PolyType.ptClip)
            ClipperLib2.Error("AddPath: Open paths must be subject.");
        } else {
          if (!Closed)
            ClipperLib2.Error("AddPath: Open paths have been disabled.");
        }
        var highI = pg.length - 1;
        if (Closed)
          while (highI > 0 && ClipperLib2.IntPoint.op_Equality(pg[highI], pg[0]))
            --highI;
        while (highI > 0 && ClipperLib2.IntPoint.op_Equality(pg[highI], pg[highI - 1]))
          --highI;
        if (Closed && highI < 2 || !Closed && highI < 1)
          return false;
        var edges = new Array();
        for (var i = 0; i <= highI; i++)
          edges.push(new ClipperLib2.TEdge());
        var IsFlat = true;
        edges[1].Curr.X = pg[1].X;
        edges[1].Curr.Y = pg[1].Y;
        if (ClipperLib2.use_xyz) edges[1].Curr.Z = pg[1].Z;
        var $1 = {
          Value: this.m_UseFullRange
        };
        this.RangeTest(pg[0], $1);
        this.m_UseFullRange = $1.Value;
        $1.Value = this.m_UseFullRange;
        this.RangeTest(pg[highI], $1);
        this.m_UseFullRange = $1.Value;
        this.InitEdge(edges[0], edges[1], edges[highI], pg[0]);
        this.InitEdge(edges[highI], edges[0], edges[highI - 1], pg[highI]);
        for (var i = highI - 1; i >= 1; --i) {
          $1.Value = this.m_UseFullRange;
          this.RangeTest(pg[i], $1);
          this.m_UseFullRange = $1.Value;
          this.InitEdge(edges[i], edges[i + 1], edges[i - 1], pg[i]);
        }
        var eStart = edges[0];
        var E = eStart, eLoopStop = eStart;
        for (; ; ) {
          if (E.Curr === E.Next.Curr && (Closed || E.Next !== eStart)) {
            if (E === E.Next)
              break;
            if (E === eStart)
              eStart = E.Next;
            E = this.RemoveEdge(E);
            eLoopStop = E;
            continue;
          }
          if (E.Prev === E.Next)
            break;
          else if (Closed && ClipperLib2.ClipperBase.SlopesEqual4(E.Prev.Curr, E.Curr, E.Next.Curr, this.m_UseFullRange) && (!this.PreserveCollinear || !this.Pt2IsBetweenPt1AndPt3(E.Prev.Curr, E.Curr, E.Next.Curr))) {
            if (E === eStart)
              eStart = E.Next;
            E = this.RemoveEdge(E);
            E = E.Prev;
            eLoopStop = E;
            continue;
          }
          E = E.Next;
          if (E === eLoopStop || !Closed && E.Next === eStart) break;
        }
        if (!Closed && E === E.Next || Closed && E.Prev === E.Next)
          return false;
        if (!Closed) {
          this.m_HasOpenPaths = true;
          eStart.Prev.OutIdx = ClipperLib2.ClipperBase.Skip;
        }
        E = eStart;
        do {
          this.InitEdge2(E, polyType);
          E = E.Next;
          if (IsFlat && E.Curr.Y !== eStart.Curr.Y)
            IsFlat = false;
        } while (E !== eStart);
        if (IsFlat) {
          if (Closed)
            return false;
          E.Prev.OutIdx = ClipperLib2.ClipperBase.Skip;
          var locMin = new ClipperLib2.LocalMinima();
          locMin.Next = null;
          locMin.Y = E.Bot.Y;
          locMin.LeftBound = null;
          locMin.RightBound = E;
          locMin.RightBound.Side = ClipperLib2.EdgeSide.esRight;
          locMin.RightBound.WindDelta = 0;
          for (; ; ) {
            if (E.Bot.X !== E.Prev.Top.X) this.ReverseHorizontal(E);
            if (E.Next.OutIdx === ClipperLib2.ClipperBase.Skip) break;
            E.NextInLML = E.Next;
            E = E.Next;
          }
          this.InsertLocalMinima(locMin);
          this.m_edges.push(edges);
          return true;
        }
        this.m_edges.push(edges);
        var leftBoundIsForward;
        var EMin = null;
        if (ClipperLib2.IntPoint.op_Equality(E.Prev.Bot, E.Prev.Top))
          E = E.Next;
        for (; ; ) {
          E = this.FindNextLocMin(E);
          if (E === EMin)
            break;
          else if (EMin === null)
            EMin = E;
          var locMin = new ClipperLib2.LocalMinima();
          locMin.Next = null;
          locMin.Y = E.Bot.Y;
          if (E.Dx < E.Prev.Dx) {
            locMin.LeftBound = E.Prev;
            locMin.RightBound = E;
            leftBoundIsForward = false;
          } else {
            locMin.LeftBound = E;
            locMin.RightBound = E.Prev;
            leftBoundIsForward = true;
          }
          locMin.LeftBound.Side = ClipperLib2.EdgeSide.esLeft;
          locMin.RightBound.Side = ClipperLib2.EdgeSide.esRight;
          if (!Closed)
            locMin.LeftBound.WindDelta = 0;
          else if (locMin.LeftBound.Next === locMin.RightBound)
            locMin.LeftBound.WindDelta = -1;
          else
            locMin.LeftBound.WindDelta = 1;
          locMin.RightBound.WindDelta = -locMin.LeftBound.WindDelta;
          E = this.ProcessBound(locMin.LeftBound, leftBoundIsForward);
          if (E.OutIdx === ClipperLib2.ClipperBase.Skip)
            E = this.ProcessBound(E, leftBoundIsForward);
          var E2 = this.ProcessBound(locMin.RightBound, !leftBoundIsForward);
          if (E2.OutIdx === ClipperLib2.ClipperBase.Skip) E2 = this.ProcessBound(E2, !leftBoundIsForward);
          if (locMin.LeftBound.OutIdx === ClipperLib2.ClipperBase.Skip)
            locMin.LeftBound = null;
          else if (locMin.RightBound.OutIdx === ClipperLib2.ClipperBase.Skip)
            locMin.RightBound = null;
          this.InsertLocalMinima(locMin);
          if (!leftBoundIsForward)
            E = E2;
        }
        return true;
      };
      ClipperLib2.ClipperBase.prototype.AddPaths = function(ppg, polyType, closed) {
        var result = false;
        for (var i = 0, ilen = ppg.length; i < ilen; ++i)
          if (this.AddPath(ppg[i], polyType, closed))
            result = true;
        return result;
      };
      ClipperLib2.ClipperBase.prototype.Pt2IsBetweenPt1AndPt3 = function(pt1, pt2, pt3) {
        if (ClipperLib2.IntPoint.op_Equality(pt1, pt3) || ClipperLib2.IntPoint.op_Equality(pt1, pt2) || ClipperLib2.IntPoint.op_Equality(pt3, pt2))
          return false;
        else if (pt1.X !== pt3.X)
          return pt2.X > pt1.X === pt2.X < pt3.X;
        else
          return pt2.Y > pt1.Y === pt2.Y < pt3.Y;
      };
      ClipperLib2.ClipperBase.prototype.RemoveEdge = function(e) {
        e.Prev.Next = e.Next;
        e.Next.Prev = e.Prev;
        var result = e.Next;
        e.Prev = null;
        return result;
      };
      ClipperLib2.ClipperBase.prototype.SetDx = function(e) {
        e.Delta.X = e.Top.X - e.Bot.X;
        e.Delta.Y = e.Top.Y - e.Bot.Y;
        if (e.Delta.Y === 0) e.Dx = ClipperLib2.ClipperBase.horizontal;
        else e.Dx = e.Delta.X / e.Delta.Y;
      };
      ClipperLib2.ClipperBase.prototype.InsertLocalMinima = function(newLm) {
        if (this.m_MinimaList === null) {
          this.m_MinimaList = newLm;
        } else if (newLm.Y >= this.m_MinimaList.Y) {
          newLm.Next = this.m_MinimaList;
          this.m_MinimaList = newLm;
        } else {
          var tmpLm = this.m_MinimaList;
          while (tmpLm.Next !== null && newLm.Y < tmpLm.Next.Y)
            tmpLm = tmpLm.Next;
          newLm.Next = tmpLm.Next;
          tmpLm.Next = newLm;
        }
      };
      ClipperLib2.ClipperBase.prototype.PopLocalMinima = function(Y, current) {
        current.v = this.m_CurrentLM;
        if (this.m_CurrentLM !== null && this.m_CurrentLM.Y === Y) {
          this.m_CurrentLM = this.m_CurrentLM.Next;
          return true;
        }
        return false;
      };
      ClipperLib2.ClipperBase.prototype.ReverseHorizontal = function(e) {
        var tmp = e.Top.X;
        e.Top.X = e.Bot.X;
        e.Bot.X = tmp;
        if (ClipperLib2.use_xyz) {
          tmp = e.Top.Z;
          e.Top.Z = e.Bot.Z;
          e.Bot.Z = tmp;
        }
      };
      ClipperLib2.ClipperBase.prototype.Reset = function() {
        this.m_CurrentLM = this.m_MinimaList;
        if (this.m_CurrentLM === null)
          return;
        this.m_Scanbeam = null;
        var lm = this.m_MinimaList;
        while (lm !== null) {
          this.InsertScanbeam(lm.Y);
          var e = lm.LeftBound;
          if (e !== null) {
            e.Curr.X = e.Bot.X;
            e.Curr.Y = e.Bot.Y;
            if (ClipperLib2.use_xyz) e.Curr.Z = e.Bot.Z;
            e.OutIdx = ClipperLib2.ClipperBase.Unassigned;
          }
          e = lm.RightBound;
          if (e !== null) {
            e.Curr.X = e.Bot.X;
            e.Curr.Y = e.Bot.Y;
            if (ClipperLib2.use_xyz) e.Curr.Z = e.Bot.Z;
            e.OutIdx = ClipperLib2.ClipperBase.Unassigned;
          }
          lm = lm.Next;
        }
        this.m_ActiveEdges = null;
      };
      ClipperLib2.ClipperBase.prototype.InsertScanbeam = function(Y) {
        if (this.m_Scanbeam === null) {
          this.m_Scanbeam = new ClipperLib2.Scanbeam();
          this.m_Scanbeam.Next = null;
          this.m_Scanbeam.Y = Y;
        } else if (Y > this.m_Scanbeam.Y) {
          var newSb = new ClipperLib2.Scanbeam();
          newSb.Y = Y;
          newSb.Next = this.m_Scanbeam;
          this.m_Scanbeam = newSb;
        } else {
          var sb2 = this.m_Scanbeam;
          while (sb2.Next !== null && Y <= sb2.Next.Y) {
            sb2 = sb2.Next;
          }
          if (Y === sb2.Y) {
            return;
          }
          var newSb1 = new ClipperLib2.Scanbeam();
          newSb1.Y = Y;
          newSb1.Next = sb2.Next;
          sb2.Next = newSb1;
        }
      };
      ClipperLib2.ClipperBase.prototype.PopScanbeam = function(Y) {
        if (this.m_Scanbeam === null) {
          Y.v = 0;
          return false;
        }
        Y.v = this.m_Scanbeam.Y;
        this.m_Scanbeam = this.m_Scanbeam.Next;
        return true;
      };
      ClipperLib2.ClipperBase.prototype.LocalMinimaPending = function() {
        return this.m_CurrentLM !== null;
      };
      ClipperLib2.ClipperBase.prototype.CreateOutRec = function() {
        var result = new ClipperLib2.OutRec();
        result.Idx = ClipperLib2.ClipperBase.Unassigned;
        result.IsHole = false;
        result.IsOpen = false;
        result.FirstLeft = null;
        result.Pts = null;
        result.BottomPt = null;
        result.PolyNode = null;
        this.m_PolyOuts.push(result);
        result.Idx = this.m_PolyOuts.length - 1;
        return result;
      };
      ClipperLib2.ClipperBase.prototype.DisposeOutRec = function(index) {
        var outRec = this.m_PolyOuts[index];
        outRec.Pts = null;
        outRec = null;
        this.m_PolyOuts[index] = null;
      };
      ClipperLib2.ClipperBase.prototype.UpdateEdgeIntoAEL = function(e) {
        if (e.NextInLML === null) {
          ClipperLib2.Error("UpdateEdgeIntoAEL: invalid call");
        }
        var AelPrev = e.PrevInAEL;
        var AelNext = e.NextInAEL;
        e.NextInLML.OutIdx = e.OutIdx;
        if (AelPrev !== null) {
          AelPrev.NextInAEL = e.NextInLML;
        } else {
          this.m_ActiveEdges = e.NextInLML;
        }
        if (AelNext !== null) {
          AelNext.PrevInAEL = e.NextInLML;
        }
        e.NextInLML.Side = e.Side;
        e.NextInLML.WindDelta = e.WindDelta;
        e.NextInLML.WindCnt = e.WindCnt;
        e.NextInLML.WindCnt2 = e.WindCnt2;
        e = e.NextInLML;
        e.Curr.X = e.Bot.X;
        e.Curr.Y = e.Bot.Y;
        e.PrevInAEL = AelPrev;
        e.NextInAEL = AelNext;
        if (!ClipperLib2.ClipperBase.IsHorizontal(e)) {
          this.InsertScanbeam(e.Top.Y);
        }
        return e;
      };
      ClipperLib2.ClipperBase.prototype.SwapPositionsInAEL = function(edge1, edge2) {
        if (edge1.NextInAEL === edge1.PrevInAEL || edge2.NextInAEL === edge2.PrevInAEL) {
          return;
        }
        if (edge1.NextInAEL === edge2) {
          var next = edge2.NextInAEL;
          if (next !== null) {
            next.PrevInAEL = edge1;
          }
          var prev = edge1.PrevInAEL;
          if (prev !== null) {
            prev.NextInAEL = edge2;
          }
          edge2.PrevInAEL = prev;
          edge2.NextInAEL = edge1;
          edge1.PrevInAEL = edge2;
          edge1.NextInAEL = next;
        } else if (edge2.NextInAEL === edge1) {
          var next1 = edge1.NextInAEL;
          if (next1 !== null) {
            next1.PrevInAEL = edge2;
          }
          var prev1 = edge2.PrevInAEL;
          if (prev1 !== null) {
            prev1.NextInAEL = edge1;
          }
          edge1.PrevInAEL = prev1;
          edge1.NextInAEL = edge2;
          edge2.PrevInAEL = edge1;
          edge2.NextInAEL = next1;
        } else {
          var next2 = edge1.NextInAEL;
          var prev2 = edge1.PrevInAEL;
          edge1.NextInAEL = edge2.NextInAEL;
          if (edge1.NextInAEL !== null) {
            edge1.NextInAEL.PrevInAEL = edge1;
          }
          edge1.PrevInAEL = edge2.PrevInAEL;
          if (edge1.PrevInAEL !== null) {
            edge1.PrevInAEL.NextInAEL = edge1;
          }
          edge2.NextInAEL = next2;
          if (edge2.NextInAEL !== null) {
            edge2.NextInAEL.PrevInAEL = edge2;
          }
          edge2.PrevInAEL = prev2;
          if (edge2.PrevInAEL !== null) {
            edge2.PrevInAEL.NextInAEL = edge2;
          }
        }
        if (edge1.PrevInAEL === null) {
          this.m_ActiveEdges = edge1;
        } else {
          if (edge2.PrevInAEL === null) {
            this.m_ActiveEdges = edge2;
          }
        }
      };
      ClipperLib2.ClipperBase.prototype.DeleteFromAEL = function(e) {
        var AelPrev = e.PrevInAEL;
        var AelNext = e.NextInAEL;
        if (AelPrev === null && AelNext === null && e !== this.m_ActiveEdges) {
          return;
        }
        if (AelPrev !== null) {
          AelPrev.NextInAEL = AelNext;
        } else {
          this.m_ActiveEdges = AelNext;
        }
        if (AelNext !== null) {
          AelNext.PrevInAEL = AelPrev;
        }
        e.NextInAEL = null;
        e.PrevInAEL = null;
      };
      ClipperLib2.Clipper = function(InitOptions) {
        if (typeof InitOptions === "undefined") InitOptions = 0;
        this.m_PolyOuts = null;
        this.m_ClipType = ClipperLib2.ClipType.ctIntersection;
        this.m_Scanbeam = null;
        this.m_Maxima = null;
        this.m_ActiveEdges = null;
        this.m_SortedEdges = null;
        this.m_IntersectList = null;
        this.m_IntersectNodeComparer = null;
        this.m_ExecuteLocked = false;
        this.m_ClipFillType = ClipperLib2.PolyFillType.pftEvenOdd;
        this.m_SubjFillType = ClipperLib2.PolyFillType.pftEvenOdd;
        this.m_Joins = null;
        this.m_GhostJoins = null;
        this.m_UsingPolyTree = false;
        this.ReverseSolution = false;
        this.StrictlySimple = false;
        ClipperLib2.ClipperBase.call(this);
        this.m_Scanbeam = null;
        this.m_Maxima = null;
        this.m_ActiveEdges = null;
        this.m_SortedEdges = null;
        this.m_IntersectList = new Array();
        this.m_IntersectNodeComparer = ClipperLib2.MyIntersectNodeSort.Compare;
        this.m_ExecuteLocked = false;
        this.m_UsingPolyTree = false;
        this.m_PolyOuts = new Array();
        this.m_Joins = new Array();
        this.m_GhostJoins = new Array();
        this.ReverseSolution = (1 & InitOptions) !== 0;
        this.StrictlySimple = (2 & InitOptions) !== 0;
        this.PreserveCollinear = (4 & InitOptions) !== 0;
        if (ClipperLib2.use_xyz) {
          this.ZFillFunction = null;
        }
      };
      ClipperLib2.Clipper.ioReverseSolution = 1;
      ClipperLib2.Clipper.ioStrictlySimple = 2;
      ClipperLib2.Clipper.ioPreserveCollinear = 4;
      ClipperLib2.Clipper.prototype.Clear = function() {
        if (this.m_edges.length === 0)
          return;
        this.DisposeAllPolyPts();
        ClipperLib2.ClipperBase.prototype.Clear.call(this);
      };
      ClipperLib2.Clipper.prototype.InsertMaxima = function(X2) {
        var newMax = new ClipperLib2.Maxima();
        newMax.X = X2;
        if (this.m_Maxima === null) {
          this.m_Maxima = newMax;
          this.m_Maxima.Next = null;
          this.m_Maxima.Prev = null;
        } else if (X2 < this.m_Maxima.X) {
          newMax.Next = this.m_Maxima;
          newMax.Prev = null;
          this.m_Maxima = newMax;
        } else {
          var m = this.m_Maxima;
          while (m.Next !== null && X2 >= m.Next.X) {
            m = m.Next;
          }
          if (X2 === m.X) {
            return;
          }
          newMax.Next = m.Next;
          newMax.Prev = m;
          if (m.Next !== null) {
            m.Next.Prev = newMax;
          }
          m.Next = newMax;
        }
      };
      ClipperLib2.Clipper.prototype.Execute = function() {
        var a = arguments, alen = a.length, ispolytree = a[1] instanceof ClipperLib2.PolyTree;
        if (alen === 4 && !ispolytree) {
          var clipType = a[0], solution = a[1], subjFillType = a[2], clipFillType = a[3];
          if (this.m_ExecuteLocked)
            return false;
          if (this.m_HasOpenPaths)
            ClipperLib2.Error("Error: PolyTree struct is needed for open path clipping.");
          this.m_ExecuteLocked = true;
          ClipperLib2.Clear(solution);
          this.m_SubjFillType = subjFillType;
          this.m_ClipFillType = clipFillType;
          this.m_ClipType = clipType;
          this.m_UsingPolyTree = false;
          try {
            var succeeded = this.ExecuteInternal();
            if (succeeded) this.BuildResult(solution);
          } finally {
            this.DisposeAllPolyPts();
            this.m_ExecuteLocked = false;
          }
          return succeeded;
        } else if (alen === 4 && ispolytree) {
          var clipType = a[0], polytree = a[1], subjFillType = a[2], clipFillType = a[3];
          if (this.m_ExecuteLocked)
            return false;
          this.m_ExecuteLocked = true;
          this.m_SubjFillType = subjFillType;
          this.m_ClipFillType = clipFillType;
          this.m_ClipType = clipType;
          this.m_UsingPolyTree = true;
          try {
            var succeeded = this.ExecuteInternal();
            if (succeeded) this.BuildResult2(polytree);
          } finally {
            this.DisposeAllPolyPts();
            this.m_ExecuteLocked = false;
          }
          return succeeded;
        } else if (alen === 2 && !ispolytree) {
          var clipType = a[0], solution = a[1];
          return this.Execute(clipType, solution, ClipperLib2.PolyFillType.pftEvenOdd, ClipperLib2.PolyFillType.pftEvenOdd);
        } else if (alen === 2 && ispolytree) {
          var clipType = a[0], polytree = a[1];
          return this.Execute(clipType, polytree, ClipperLib2.PolyFillType.pftEvenOdd, ClipperLib2.PolyFillType.pftEvenOdd);
        }
      };
      ClipperLib2.Clipper.prototype.FixHoleLinkage = function(outRec) {
        if (outRec.FirstLeft === null || outRec.IsHole !== outRec.FirstLeft.IsHole && outRec.FirstLeft.Pts !== null)
          return;
        var orfl = outRec.FirstLeft;
        while (orfl !== null && (orfl.IsHole === outRec.IsHole || orfl.Pts === null))
          orfl = orfl.FirstLeft;
        outRec.FirstLeft = orfl;
      };
      ClipperLib2.Clipper.prototype.ExecuteInternal = function() {
        try {
          this.Reset();
          this.m_SortedEdges = null;
          this.m_Maxima = null;
          var botY = {}, topY = {};
          if (!this.PopScanbeam(botY)) {
            return false;
          }
          this.InsertLocalMinimaIntoAEL(botY.v);
          while (this.PopScanbeam(topY) || this.LocalMinimaPending()) {
            this.ProcessHorizontals();
            this.m_GhostJoins.length = 0;
            if (!this.ProcessIntersections(topY.v)) {
              return false;
            }
            this.ProcessEdgesAtTopOfScanbeam(topY.v);
            botY.v = topY.v;
            this.InsertLocalMinimaIntoAEL(botY.v);
          }
          var outRec, i, ilen;
          for (i = 0, ilen = this.m_PolyOuts.length; i < ilen; i++) {
            outRec = this.m_PolyOuts[i];
            if (outRec.Pts === null || outRec.IsOpen) continue;
            if ((outRec.IsHole ^ this.ReverseSolution) == this.Area$1(outRec) > 0)
              this.ReversePolyPtLinks(outRec.Pts);
          }
          this.JoinCommonEdges();
          for (i = 0, ilen = this.m_PolyOuts.length; i < ilen; i++) {
            outRec = this.m_PolyOuts[i];
            if (outRec.Pts === null)
              continue;
            else if (outRec.IsOpen)
              this.FixupOutPolyline(outRec);
            else
              this.FixupOutPolygon(outRec);
          }
          if (this.StrictlySimple) this.DoSimplePolygons();
          return true;
        } finally {
          this.m_Joins.length = 0;
          this.m_GhostJoins.length = 0;
        }
      };
      ClipperLib2.Clipper.prototype.DisposeAllPolyPts = function() {
        for (var i = 0, ilen = this.m_PolyOuts.length; i < ilen; ++i)
          this.DisposeOutRec(i);
        ClipperLib2.Clear(this.m_PolyOuts);
      };
      ClipperLib2.Clipper.prototype.AddJoin = function(Op1, Op2, OffPt) {
        var j = new ClipperLib2.Join();
        j.OutPt1 = Op1;
        j.OutPt2 = Op2;
        j.OffPt.X = OffPt.X;
        j.OffPt.Y = OffPt.Y;
        if (ClipperLib2.use_xyz) j.OffPt.Z = OffPt.Z;
        this.m_Joins.push(j);
      };
      ClipperLib2.Clipper.prototype.AddGhostJoin = function(Op, OffPt) {
        var j = new ClipperLib2.Join();
        j.OutPt1 = Op;
        j.OffPt.X = OffPt.X;
        j.OffPt.Y = OffPt.Y;
        if (ClipperLib2.use_xyz) j.OffPt.Z = OffPt.Z;
        this.m_GhostJoins.push(j);
      };
      ClipperLib2.Clipper.prototype.SetZ = function(pt, e1, e2) {
        if (this.ZFillFunction !== null) {
          if (pt.Z !== 0 || this.ZFillFunction === null) return;
          else if (ClipperLib2.IntPoint.op_Equality(pt, e1.Bot)) pt.Z = e1.Bot.Z;
          else if (ClipperLib2.IntPoint.op_Equality(pt, e1.Top)) pt.Z = e1.Top.Z;
          else if (ClipperLib2.IntPoint.op_Equality(pt, e2.Bot)) pt.Z = e2.Bot.Z;
          else if (ClipperLib2.IntPoint.op_Equality(pt, e2.Top)) pt.Z = e2.Top.Z;
          else this.ZFillFunction(e1.Bot, e1.Top, e2.Bot, e2.Top, pt);
        }
      };
      ClipperLib2.Clipper.prototype.InsertLocalMinimaIntoAEL = function(botY) {
        var lm = {};
        var lb;
        var rb;
        while (this.PopLocalMinima(botY, lm)) {
          lb = lm.v.LeftBound;
          rb = lm.v.RightBound;
          var Op1 = null;
          if (lb === null) {
            this.InsertEdgeIntoAEL(rb, null);
            this.SetWindingCount(rb);
            if (this.IsContributing(rb))
              Op1 = this.AddOutPt(rb, rb.Bot);
          } else if (rb === null) {
            this.InsertEdgeIntoAEL(lb, null);
            this.SetWindingCount(lb);
            if (this.IsContributing(lb))
              Op1 = this.AddOutPt(lb, lb.Bot);
            this.InsertScanbeam(lb.Top.Y);
          } else {
            this.InsertEdgeIntoAEL(lb, null);
            this.InsertEdgeIntoAEL(rb, lb);
            this.SetWindingCount(lb);
            rb.WindCnt = lb.WindCnt;
            rb.WindCnt2 = lb.WindCnt2;
            if (this.IsContributing(lb))
              Op1 = this.AddLocalMinPoly(lb, rb, lb.Bot);
            this.InsertScanbeam(lb.Top.Y);
          }
          if (rb !== null) {
            if (ClipperLib2.ClipperBase.IsHorizontal(rb)) {
              if (rb.NextInLML !== null) {
                this.InsertScanbeam(rb.NextInLML.Top.Y);
              }
              this.AddEdgeToSEL(rb);
            } else {
              this.InsertScanbeam(rb.Top.Y);
            }
          }
          if (lb === null || rb === null) continue;
          if (Op1 !== null && ClipperLib2.ClipperBase.IsHorizontal(rb) && this.m_GhostJoins.length > 0 && rb.WindDelta !== 0) {
            for (var i = 0, ilen = this.m_GhostJoins.length; i < ilen; i++) {
              var j = this.m_GhostJoins[i];
              if (this.HorzSegmentsOverlap(j.OutPt1.Pt.X, j.OffPt.X, rb.Bot.X, rb.Top.X))
                this.AddJoin(j.OutPt1, Op1, j.OffPt);
            }
          }
          if (lb.OutIdx >= 0 && lb.PrevInAEL !== null && lb.PrevInAEL.Curr.X === lb.Bot.X && lb.PrevInAEL.OutIdx >= 0 && ClipperLib2.ClipperBase.SlopesEqual5(lb.PrevInAEL.Curr, lb.PrevInAEL.Top, lb.Curr, lb.Top, this.m_UseFullRange) && lb.WindDelta !== 0 && lb.PrevInAEL.WindDelta !== 0) {
            var Op2 = this.AddOutPt(lb.PrevInAEL, lb.Bot);
            this.AddJoin(Op1, Op2, lb.Top);
          }
          if (lb.NextInAEL !== rb) {
            if (rb.OutIdx >= 0 && rb.PrevInAEL.OutIdx >= 0 && ClipperLib2.ClipperBase.SlopesEqual5(rb.PrevInAEL.Curr, rb.PrevInAEL.Top, rb.Curr, rb.Top, this.m_UseFullRange) && rb.WindDelta !== 0 && rb.PrevInAEL.WindDelta !== 0) {
              var Op2 = this.AddOutPt(rb.PrevInAEL, rb.Bot);
              this.AddJoin(Op1, Op2, rb.Top);
            }
            var e = lb.NextInAEL;
            if (e !== null)
              while (e !== rb) {
                this.IntersectEdges(rb, e, lb.Curr);
                e = e.NextInAEL;
              }
          }
        }
      };
      ClipperLib2.Clipper.prototype.InsertEdgeIntoAEL = function(edge, startEdge) {
        if (this.m_ActiveEdges === null) {
          edge.PrevInAEL = null;
          edge.NextInAEL = null;
          this.m_ActiveEdges = edge;
        } else if (startEdge === null && this.E2InsertsBeforeE1(this.m_ActiveEdges, edge)) {
          edge.PrevInAEL = null;
          edge.NextInAEL = this.m_ActiveEdges;
          this.m_ActiveEdges.PrevInAEL = edge;
          this.m_ActiveEdges = edge;
        } else {
          if (startEdge === null)
            startEdge = this.m_ActiveEdges;
          while (startEdge.NextInAEL !== null && !this.E2InsertsBeforeE1(startEdge.NextInAEL, edge))
            startEdge = startEdge.NextInAEL;
          edge.NextInAEL = startEdge.NextInAEL;
          if (startEdge.NextInAEL !== null)
            startEdge.NextInAEL.PrevInAEL = edge;
          edge.PrevInAEL = startEdge;
          startEdge.NextInAEL = edge;
        }
      };
      ClipperLib2.Clipper.prototype.E2InsertsBeforeE1 = function(e1, e2) {
        if (e2.Curr.X === e1.Curr.X) {
          if (e2.Top.Y > e1.Top.Y)
            return e2.Top.X < ClipperLib2.Clipper.TopX(e1, e2.Top.Y);
          else
            return e1.Top.X > ClipperLib2.Clipper.TopX(e2, e1.Top.Y);
        } else
          return e2.Curr.X < e1.Curr.X;
      };
      ClipperLib2.Clipper.prototype.IsEvenOddFillType = function(edge) {
        if (edge.PolyTyp === ClipperLib2.PolyType.ptSubject)
          return this.m_SubjFillType === ClipperLib2.PolyFillType.pftEvenOdd;
        else
          return this.m_ClipFillType === ClipperLib2.PolyFillType.pftEvenOdd;
      };
      ClipperLib2.Clipper.prototype.IsEvenOddAltFillType = function(edge) {
        if (edge.PolyTyp === ClipperLib2.PolyType.ptSubject)
          return this.m_ClipFillType === ClipperLib2.PolyFillType.pftEvenOdd;
        else
          return this.m_SubjFillType === ClipperLib2.PolyFillType.pftEvenOdd;
      };
      ClipperLib2.Clipper.prototype.IsContributing = function(edge) {
        var pft, pft2;
        if (edge.PolyTyp === ClipperLib2.PolyType.ptSubject) {
          pft = this.m_SubjFillType;
          pft2 = this.m_ClipFillType;
        } else {
          pft = this.m_ClipFillType;
          pft2 = this.m_SubjFillType;
        }
        switch (pft) {
          case ClipperLib2.PolyFillType.pftEvenOdd:
            if (edge.WindDelta === 0 && edge.WindCnt !== 1)
              return false;
            break;
          case ClipperLib2.PolyFillType.pftNonZero:
            if (Math.abs(edge.WindCnt) !== 1)
              return false;
            break;
          case ClipperLib2.PolyFillType.pftPositive:
            if (edge.WindCnt !== 1)
              return false;
            break;
          default:
            if (edge.WindCnt !== -1)
              return false;
            break;
        }
        switch (this.m_ClipType) {
          case ClipperLib2.ClipType.ctIntersection:
            switch (pft2) {
              case ClipperLib2.PolyFillType.pftEvenOdd:
              case ClipperLib2.PolyFillType.pftNonZero:
                return edge.WindCnt2 !== 0;
              case ClipperLib2.PolyFillType.pftPositive:
                return edge.WindCnt2 > 0;
              default:
                return edge.WindCnt2 < 0;
            }
          case ClipperLib2.ClipType.ctUnion:
            switch (pft2) {
              case ClipperLib2.PolyFillType.pftEvenOdd:
              case ClipperLib2.PolyFillType.pftNonZero:
                return edge.WindCnt2 === 0;
              case ClipperLib2.PolyFillType.pftPositive:
                return edge.WindCnt2 <= 0;
              default:
                return edge.WindCnt2 >= 0;
            }
          case ClipperLib2.ClipType.ctDifference:
            if (edge.PolyTyp === ClipperLib2.PolyType.ptSubject)
              switch (pft2) {
                case ClipperLib2.PolyFillType.pftEvenOdd:
                case ClipperLib2.PolyFillType.pftNonZero:
                  return edge.WindCnt2 === 0;
                case ClipperLib2.PolyFillType.pftPositive:
                  return edge.WindCnt2 <= 0;
                default:
                  return edge.WindCnt2 >= 0;
              }
            else
              switch (pft2) {
                case ClipperLib2.PolyFillType.pftEvenOdd:
                case ClipperLib2.PolyFillType.pftNonZero:
                  return edge.WindCnt2 !== 0;
                case ClipperLib2.PolyFillType.pftPositive:
                  return edge.WindCnt2 > 0;
                default:
                  return edge.WindCnt2 < 0;
              }
          case ClipperLib2.ClipType.ctXor:
            if (edge.WindDelta === 0)
              switch (pft2) {
                case ClipperLib2.PolyFillType.pftEvenOdd:
                case ClipperLib2.PolyFillType.pftNonZero:
                  return edge.WindCnt2 === 0;
                case ClipperLib2.PolyFillType.pftPositive:
                  return edge.WindCnt2 <= 0;
                default:
                  return edge.WindCnt2 >= 0;
              }
            else
              return true;
        }
        return true;
      };
      ClipperLib2.Clipper.prototype.SetWindingCount = function(edge) {
        var e = edge.PrevInAEL;
        while (e !== null && (e.PolyTyp !== edge.PolyTyp || e.WindDelta === 0))
          e = e.PrevInAEL;
        if (e === null) {
          var pft = edge.PolyTyp === ClipperLib2.PolyType.ptSubject ? this.m_SubjFillType : this.m_ClipFillType;
          if (edge.WindDelta === 0) {
            edge.WindCnt = pft === ClipperLib2.PolyFillType.pftNegative ? -1 : 1;
          } else {
            edge.WindCnt = edge.WindDelta;
          }
          edge.WindCnt2 = 0;
          e = this.m_ActiveEdges;
        } else if (edge.WindDelta === 0 && this.m_ClipType !== ClipperLib2.ClipType.ctUnion) {
          edge.WindCnt = 1;
          edge.WindCnt2 = e.WindCnt2;
          e = e.NextInAEL;
        } else if (this.IsEvenOddFillType(edge)) {
          if (edge.WindDelta === 0) {
            var Inside = true;
            var e2 = e.PrevInAEL;
            while (e2 !== null) {
              if (e2.PolyTyp === e.PolyTyp && e2.WindDelta !== 0)
                Inside = !Inside;
              e2 = e2.PrevInAEL;
            }
            edge.WindCnt = Inside ? 0 : 1;
          } else {
            edge.WindCnt = edge.WindDelta;
          }
          edge.WindCnt2 = e.WindCnt2;
          e = e.NextInAEL;
        } else {
          if (e.WindCnt * e.WindDelta < 0) {
            if (Math.abs(e.WindCnt) > 1) {
              if (e.WindDelta * edge.WindDelta < 0)
                edge.WindCnt = e.WindCnt;
              else
                edge.WindCnt = e.WindCnt + edge.WindDelta;
            } else
              edge.WindCnt = edge.WindDelta === 0 ? 1 : edge.WindDelta;
          } else {
            if (edge.WindDelta === 0)
              edge.WindCnt = e.WindCnt < 0 ? e.WindCnt - 1 : e.WindCnt + 1;
            else if (e.WindDelta * edge.WindDelta < 0)
              edge.WindCnt = e.WindCnt;
            else
              edge.WindCnt = e.WindCnt + edge.WindDelta;
          }
          edge.WindCnt2 = e.WindCnt2;
          e = e.NextInAEL;
        }
        if (this.IsEvenOddAltFillType(edge)) {
          while (e !== edge) {
            if (e.WindDelta !== 0)
              edge.WindCnt2 = edge.WindCnt2 === 0 ? 1 : 0;
            e = e.NextInAEL;
          }
        } else {
          while (e !== edge) {
            edge.WindCnt2 += e.WindDelta;
            e = e.NextInAEL;
          }
        }
      };
      ClipperLib2.Clipper.prototype.AddEdgeToSEL = function(edge) {
        if (this.m_SortedEdges === null) {
          this.m_SortedEdges = edge;
          edge.PrevInSEL = null;
          edge.NextInSEL = null;
        } else {
          edge.NextInSEL = this.m_SortedEdges;
          edge.PrevInSEL = null;
          this.m_SortedEdges.PrevInSEL = edge;
          this.m_SortedEdges = edge;
        }
      };
      ClipperLib2.Clipper.prototype.PopEdgeFromSEL = function(e) {
        e.v = this.m_SortedEdges;
        if (e.v === null) {
          return false;
        }
        var oldE = e.v;
        this.m_SortedEdges = e.v.NextInSEL;
        if (this.m_SortedEdges !== null) {
          this.m_SortedEdges.PrevInSEL = null;
        }
        oldE.NextInSEL = null;
        oldE.PrevInSEL = null;
        return true;
      };
      ClipperLib2.Clipper.prototype.CopyAELToSEL = function() {
        var e = this.m_ActiveEdges;
        this.m_SortedEdges = e;
        while (e !== null) {
          e.PrevInSEL = e.PrevInAEL;
          e.NextInSEL = e.NextInAEL;
          e = e.NextInAEL;
        }
      };
      ClipperLib2.Clipper.prototype.SwapPositionsInSEL = function(edge1, edge2) {
        if (edge1.NextInSEL === null && edge1.PrevInSEL === null)
          return;
        if (edge2.NextInSEL === null && edge2.PrevInSEL === null)
          return;
        if (edge1.NextInSEL === edge2) {
          var next = edge2.NextInSEL;
          if (next !== null)
            next.PrevInSEL = edge1;
          var prev = edge1.PrevInSEL;
          if (prev !== null)
            prev.NextInSEL = edge2;
          edge2.PrevInSEL = prev;
          edge2.NextInSEL = edge1;
          edge1.PrevInSEL = edge2;
          edge1.NextInSEL = next;
        } else if (edge2.NextInSEL === edge1) {
          var next = edge1.NextInSEL;
          if (next !== null)
            next.PrevInSEL = edge2;
          var prev = edge2.PrevInSEL;
          if (prev !== null)
            prev.NextInSEL = edge1;
          edge1.PrevInSEL = prev;
          edge1.NextInSEL = edge2;
          edge2.PrevInSEL = edge1;
          edge2.NextInSEL = next;
        } else {
          var next = edge1.NextInSEL;
          var prev = edge1.PrevInSEL;
          edge1.NextInSEL = edge2.NextInSEL;
          if (edge1.NextInSEL !== null)
            edge1.NextInSEL.PrevInSEL = edge1;
          edge1.PrevInSEL = edge2.PrevInSEL;
          if (edge1.PrevInSEL !== null)
            edge1.PrevInSEL.NextInSEL = edge1;
          edge2.NextInSEL = next;
          if (edge2.NextInSEL !== null)
            edge2.NextInSEL.PrevInSEL = edge2;
          edge2.PrevInSEL = prev;
          if (edge2.PrevInSEL !== null)
            edge2.PrevInSEL.NextInSEL = edge2;
        }
        if (edge1.PrevInSEL === null)
          this.m_SortedEdges = edge1;
        else if (edge2.PrevInSEL === null)
          this.m_SortedEdges = edge2;
      };
      ClipperLib2.Clipper.prototype.AddLocalMaxPoly = function(e1, e2, pt) {
        this.AddOutPt(e1, pt);
        if (e2.WindDelta === 0) this.AddOutPt(e2, pt);
        if (e1.OutIdx === e2.OutIdx) {
          e1.OutIdx = -1;
          e2.OutIdx = -1;
        } else if (e1.OutIdx < e2.OutIdx)
          this.AppendPolygon(e1, e2);
        else
          this.AppendPolygon(e2, e1);
      };
      ClipperLib2.Clipper.prototype.AddLocalMinPoly = function(e1, e2, pt) {
        var result;
        var e, prevE;
        if (ClipperLib2.ClipperBase.IsHorizontal(e2) || e1.Dx > e2.Dx) {
          result = this.AddOutPt(e1, pt);
          e2.OutIdx = e1.OutIdx;
          e1.Side = ClipperLib2.EdgeSide.esLeft;
          e2.Side = ClipperLib2.EdgeSide.esRight;
          e = e1;
          if (e.PrevInAEL === e2)
            prevE = e2.PrevInAEL;
          else
            prevE = e.PrevInAEL;
        } else {
          result = this.AddOutPt(e2, pt);
          e1.OutIdx = e2.OutIdx;
          e1.Side = ClipperLib2.EdgeSide.esRight;
          e2.Side = ClipperLib2.EdgeSide.esLeft;
          e = e2;
          if (e.PrevInAEL === e1)
            prevE = e1.PrevInAEL;
          else
            prevE = e.PrevInAEL;
        }
        if (prevE !== null && prevE.OutIdx >= 0 && prevE.Top.Y < pt.Y && e.Top.Y < pt.Y) {
          var xPrev = ClipperLib2.Clipper.TopX(prevE, pt.Y);
          var xE = ClipperLib2.Clipper.TopX(e, pt.Y);
          if (xPrev === xE && e.WindDelta !== 0 && prevE.WindDelta !== 0 && ClipperLib2.ClipperBase.SlopesEqual5(new ClipperLib2.IntPoint2(xPrev, pt.Y), prevE.Top, new ClipperLib2.IntPoint2(xE, pt.Y), e.Top, this.m_UseFullRange)) {
            var outPt = this.AddOutPt(prevE, pt);
            this.AddJoin(result, outPt, e.Top);
          }
        }
        return result;
      };
      ClipperLib2.Clipper.prototype.AddOutPt = function(e, pt) {
        if (e.OutIdx < 0) {
          var outRec = this.CreateOutRec();
          outRec.IsOpen = e.WindDelta === 0;
          var newOp = new ClipperLib2.OutPt();
          outRec.Pts = newOp;
          newOp.Idx = outRec.Idx;
          newOp.Pt.X = pt.X;
          newOp.Pt.Y = pt.Y;
          if (ClipperLib2.use_xyz) newOp.Pt.Z = pt.Z;
          newOp.Next = newOp;
          newOp.Prev = newOp;
          if (!outRec.IsOpen)
            this.SetHoleState(e, outRec);
          e.OutIdx = outRec.Idx;
          return newOp;
        } else {
          var outRec = this.m_PolyOuts[e.OutIdx];
          var op = outRec.Pts;
          var ToFront = e.Side === ClipperLib2.EdgeSide.esLeft;
          if (ToFront && ClipperLib2.IntPoint.op_Equality(pt, op.Pt))
            return op;
          else if (!ToFront && ClipperLib2.IntPoint.op_Equality(pt, op.Prev.Pt))
            return op.Prev;
          var newOp = new ClipperLib2.OutPt();
          newOp.Idx = outRec.Idx;
          newOp.Pt.X = pt.X;
          newOp.Pt.Y = pt.Y;
          if (ClipperLib2.use_xyz) newOp.Pt.Z = pt.Z;
          newOp.Next = op;
          newOp.Prev = op.Prev;
          newOp.Prev.Next = newOp;
          op.Prev = newOp;
          if (ToFront)
            outRec.Pts = newOp;
          return newOp;
        }
      };
      ClipperLib2.Clipper.prototype.GetLastOutPt = function(e) {
        var outRec = this.m_PolyOuts[e.OutIdx];
        if (e.Side === ClipperLib2.EdgeSide.esLeft) {
          return outRec.Pts;
        } else {
          return outRec.Pts.Prev;
        }
      };
      ClipperLib2.Clipper.prototype.SwapPoints = function(pt1, pt2) {
        var tmp = new ClipperLib2.IntPoint1(pt1.Value);
        pt1.Value.X = pt2.Value.X;
        pt1.Value.Y = pt2.Value.Y;
        if (ClipperLib2.use_xyz) pt1.Value.Z = pt2.Value.Z;
        pt2.Value.X = tmp.X;
        pt2.Value.Y = tmp.Y;
        if (ClipperLib2.use_xyz) pt2.Value.Z = tmp.Z;
      };
      ClipperLib2.Clipper.prototype.HorzSegmentsOverlap = function(seg1a, seg1b, seg2a, seg2b) {
        var tmp;
        if (seg1a > seg1b) {
          tmp = seg1a;
          seg1a = seg1b;
          seg1b = tmp;
        }
        if (seg2a > seg2b) {
          tmp = seg2a;
          seg2a = seg2b;
          seg2b = tmp;
        }
        return seg1a < seg2b && seg2a < seg1b;
      };
      ClipperLib2.Clipper.prototype.SetHoleState = function(e, outRec) {
        var e2 = e.PrevInAEL;
        var eTmp = null;
        while (e2 !== null) {
          if (e2.OutIdx >= 0 && e2.WindDelta !== 0) {
            if (eTmp === null)
              eTmp = e2;
            else if (eTmp.OutIdx === e2.OutIdx)
              eTmp = null;
          }
          e2 = e2.PrevInAEL;
        }
        if (eTmp === null) {
          outRec.FirstLeft = null;
          outRec.IsHole = false;
        } else {
          outRec.FirstLeft = this.m_PolyOuts[eTmp.OutIdx];
          outRec.IsHole = !outRec.FirstLeft.IsHole;
        }
      };
      ClipperLib2.Clipper.prototype.GetDx = function(pt1, pt2) {
        if (pt1.Y === pt2.Y)
          return ClipperLib2.ClipperBase.horizontal;
        else
          return (pt2.X - pt1.X) / (pt2.Y - pt1.Y);
      };
      ClipperLib2.Clipper.prototype.FirstIsBottomPt = function(btmPt1, btmPt2) {
        var p = btmPt1.Prev;
        while (ClipperLib2.IntPoint.op_Equality(p.Pt, btmPt1.Pt) && p !== btmPt1)
          p = p.Prev;
        var dx1p = Math.abs(this.GetDx(btmPt1.Pt, p.Pt));
        p = btmPt1.Next;
        while (ClipperLib2.IntPoint.op_Equality(p.Pt, btmPt1.Pt) && p !== btmPt1)
          p = p.Next;
        var dx1n = Math.abs(this.GetDx(btmPt1.Pt, p.Pt));
        p = btmPt2.Prev;
        while (ClipperLib2.IntPoint.op_Equality(p.Pt, btmPt2.Pt) && p !== btmPt2)
          p = p.Prev;
        var dx2p = Math.abs(this.GetDx(btmPt2.Pt, p.Pt));
        p = btmPt2.Next;
        while (ClipperLib2.IntPoint.op_Equality(p.Pt, btmPt2.Pt) && p !== btmPt2)
          p = p.Next;
        var dx2n = Math.abs(this.GetDx(btmPt2.Pt, p.Pt));
        if (Math.max(dx1p, dx1n) === Math.max(dx2p, dx2n) && Math.min(dx1p, dx1n) === Math.min(dx2p, dx2n)) {
          return this.Area(btmPt1) > 0;
        } else {
          return dx1p >= dx2p && dx1p >= dx2n || dx1n >= dx2p && dx1n >= dx2n;
        }
      };
      ClipperLib2.Clipper.prototype.GetBottomPt = function(pp) {
        var dups = null;
        var p = pp.Next;
        while (p !== pp) {
          if (p.Pt.Y > pp.Pt.Y) {
            pp = p;
            dups = null;
          } else if (p.Pt.Y === pp.Pt.Y && p.Pt.X <= pp.Pt.X) {
            if (p.Pt.X < pp.Pt.X) {
              dups = null;
              pp = p;
            } else {
              if (p.Next !== pp && p.Prev !== pp)
                dups = p;
            }
          }
          p = p.Next;
        }
        if (dups !== null) {
          while (dups !== p) {
            if (!this.FirstIsBottomPt(p, dups))
              pp = dups;
            dups = dups.Next;
            while (ClipperLib2.IntPoint.op_Inequality(dups.Pt, pp.Pt))
              dups = dups.Next;
          }
        }
        return pp;
      };
      ClipperLib2.Clipper.prototype.GetLowermostRec = function(outRec1, outRec2) {
        if (outRec1.BottomPt === null)
          outRec1.BottomPt = this.GetBottomPt(outRec1.Pts);
        if (outRec2.BottomPt === null)
          outRec2.BottomPt = this.GetBottomPt(outRec2.Pts);
        var bPt1 = outRec1.BottomPt;
        var bPt2 = outRec2.BottomPt;
        if (bPt1.Pt.Y > bPt2.Pt.Y)
          return outRec1;
        else if (bPt1.Pt.Y < bPt2.Pt.Y)
          return outRec2;
        else if (bPt1.Pt.X < bPt2.Pt.X)
          return outRec1;
        else if (bPt1.Pt.X > bPt2.Pt.X)
          return outRec2;
        else if (bPt1.Next === bPt1)
          return outRec2;
        else if (bPt2.Next === bPt2)
          return outRec1;
        else if (this.FirstIsBottomPt(bPt1, bPt2))
          return outRec1;
        else
          return outRec2;
      };
      ClipperLib2.Clipper.prototype.OutRec1RightOfOutRec2 = function(outRec1, outRec2) {
        do {
          outRec1 = outRec1.FirstLeft;
          if (outRec1 === outRec2)
            return true;
        } while (outRec1 !== null);
        return false;
      };
      ClipperLib2.Clipper.prototype.GetOutRec = function(idx) {
        var outrec = this.m_PolyOuts[idx];
        while (outrec !== this.m_PolyOuts[outrec.Idx])
          outrec = this.m_PolyOuts[outrec.Idx];
        return outrec;
      };
      ClipperLib2.Clipper.prototype.AppendPolygon = function(e1, e2) {
        var outRec1 = this.m_PolyOuts[e1.OutIdx];
        var outRec2 = this.m_PolyOuts[e2.OutIdx];
        var holeStateRec;
        if (this.OutRec1RightOfOutRec2(outRec1, outRec2))
          holeStateRec = outRec2;
        else if (this.OutRec1RightOfOutRec2(outRec2, outRec1))
          holeStateRec = outRec1;
        else
          holeStateRec = this.GetLowermostRec(outRec1, outRec2);
        var p1_lft = outRec1.Pts;
        var p1_rt = p1_lft.Prev;
        var p2_lft = outRec2.Pts;
        var p2_rt = p2_lft.Prev;
        if (e1.Side === ClipperLib2.EdgeSide.esLeft) {
          if (e2.Side === ClipperLib2.EdgeSide.esLeft) {
            this.ReversePolyPtLinks(p2_lft);
            p2_lft.Next = p1_lft;
            p1_lft.Prev = p2_lft;
            p1_rt.Next = p2_rt;
            p2_rt.Prev = p1_rt;
            outRec1.Pts = p2_rt;
          } else {
            p2_rt.Next = p1_lft;
            p1_lft.Prev = p2_rt;
            p2_lft.Prev = p1_rt;
            p1_rt.Next = p2_lft;
            outRec1.Pts = p2_lft;
          }
        } else {
          if (e2.Side === ClipperLib2.EdgeSide.esRight) {
            this.ReversePolyPtLinks(p2_lft);
            p1_rt.Next = p2_rt;
            p2_rt.Prev = p1_rt;
            p2_lft.Next = p1_lft;
            p1_lft.Prev = p2_lft;
          } else {
            p1_rt.Next = p2_lft;
            p2_lft.Prev = p1_rt;
            p1_lft.Prev = p2_rt;
            p2_rt.Next = p1_lft;
          }
        }
        outRec1.BottomPt = null;
        if (holeStateRec === outRec2) {
          if (outRec2.FirstLeft !== outRec1)
            outRec1.FirstLeft = outRec2.FirstLeft;
          outRec1.IsHole = outRec2.IsHole;
        }
        outRec2.Pts = null;
        outRec2.BottomPt = null;
        outRec2.FirstLeft = outRec1;
        var OKIdx = e1.OutIdx;
        var ObsoleteIdx = e2.OutIdx;
        e1.OutIdx = -1;
        e2.OutIdx = -1;
        var e = this.m_ActiveEdges;
        while (e !== null) {
          if (e.OutIdx === ObsoleteIdx) {
            e.OutIdx = OKIdx;
            e.Side = e1.Side;
            break;
          }
          e = e.NextInAEL;
        }
        outRec2.Idx = outRec1.Idx;
      };
      ClipperLib2.Clipper.prototype.ReversePolyPtLinks = function(pp) {
        if (pp === null)
          return;
        var pp1;
        var pp2;
        pp1 = pp;
        do {
          pp2 = pp1.Next;
          pp1.Next = pp1.Prev;
          pp1.Prev = pp2;
          pp1 = pp2;
        } while (pp1 !== pp);
      };
      ClipperLib2.Clipper.SwapSides = function(edge1, edge2) {
        var side = edge1.Side;
        edge1.Side = edge2.Side;
        edge2.Side = side;
      };
      ClipperLib2.Clipper.SwapPolyIndexes = function(edge1, edge2) {
        var outIdx = edge1.OutIdx;
        edge1.OutIdx = edge2.OutIdx;
        edge2.OutIdx = outIdx;
      };
      ClipperLib2.Clipper.prototype.IntersectEdges = function(e1, e2, pt) {
        var e1Contributing = e1.OutIdx >= 0;
        var e2Contributing = e2.OutIdx >= 0;
        if (ClipperLib2.use_xyz)
          this.SetZ(pt, e1, e2);
        if (ClipperLib2.use_lines) {
          if (e1.WindDelta === 0 || e2.WindDelta === 0) {
            if (e1.WindDelta === 0 && e2.WindDelta === 0) return;
            else if (e1.PolyTyp === e2.PolyTyp && e1.WindDelta !== e2.WindDelta && this.m_ClipType === ClipperLib2.ClipType.ctUnion) {
              if (e1.WindDelta === 0) {
                if (e2Contributing) {
                  this.AddOutPt(e1, pt);
                  if (e1Contributing)
                    e1.OutIdx = -1;
                }
              } else {
                if (e1Contributing) {
                  this.AddOutPt(e2, pt);
                  if (e2Contributing)
                    e2.OutIdx = -1;
                }
              }
            } else if (e1.PolyTyp !== e2.PolyTyp) {
              if (e1.WindDelta === 0 && Math.abs(e2.WindCnt) === 1 && (this.m_ClipType !== ClipperLib2.ClipType.ctUnion || e2.WindCnt2 === 0)) {
                this.AddOutPt(e1, pt);
                if (e1Contributing)
                  e1.OutIdx = -1;
              } else if (e2.WindDelta === 0 && Math.abs(e1.WindCnt) === 1 && (this.m_ClipType !== ClipperLib2.ClipType.ctUnion || e1.WindCnt2 === 0)) {
                this.AddOutPt(e2, pt);
                if (e2Contributing)
                  e2.OutIdx = -1;
              }
            }
            return;
          }
        }
        if (e1.PolyTyp === e2.PolyTyp) {
          if (this.IsEvenOddFillType(e1)) {
            var oldE1WindCnt = e1.WindCnt;
            e1.WindCnt = e2.WindCnt;
            e2.WindCnt = oldE1WindCnt;
          } else {
            if (e1.WindCnt + e2.WindDelta === 0)
              e1.WindCnt = -e1.WindCnt;
            else
              e1.WindCnt += e2.WindDelta;
            if (e2.WindCnt - e1.WindDelta === 0)
              e2.WindCnt = -e2.WindCnt;
            else
              e2.WindCnt -= e1.WindDelta;
          }
        } else {
          if (!this.IsEvenOddFillType(e2))
            e1.WindCnt2 += e2.WindDelta;
          else
            e1.WindCnt2 = e1.WindCnt2 === 0 ? 1 : 0;
          if (!this.IsEvenOddFillType(e1))
            e2.WindCnt2 -= e1.WindDelta;
          else
            e2.WindCnt2 = e2.WindCnt2 === 0 ? 1 : 0;
        }
        var e1FillType, e2FillType, e1FillType2, e2FillType2;
        if (e1.PolyTyp === ClipperLib2.PolyType.ptSubject) {
          e1FillType = this.m_SubjFillType;
          e1FillType2 = this.m_ClipFillType;
        } else {
          e1FillType = this.m_ClipFillType;
          e1FillType2 = this.m_SubjFillType;
        }
        if (e2.PolyTyp === ClipperLib2.PolyType.ptSubject) {
          e2FillType = this.m_SubjFillType;
          e2FillType2 = this.m_ClipFillType;
        } else {
          e2FillType = this.m_ClipFillType;
          e2FillType2 = this.m_SubjFillType;
        }
        var e1Wc, e2Wc;
        switch (e1FillType) {
          case ClipperLib2.PolyFillType.pftPositive:
            e1Wc = e1.WindCnt;
            break;
          case ClipperLib2.PolyFillType.pftNegative:
            e1Wc = -e1.WindCnt;
            break;
          default:
            e1Wc = Math.abs(e1.WindCnt);
            break;
        }
        switch (e2FillType) {
          case ClipperLib2.PolyFillType.pftPositive:
            e2Wc = e2.WindCnt;
            break;
          case ClipperLib2.PolyFillType.pftNegative:
            e2Wc = -e2.WindCnt;
            break;
          default:
            e2Wc = Math.abs(e2.WindCnt);
            break;
        }
        if (e1Contributing && e2Contributing) {
          if (e1Wc !== 0 && e1Wc !== 1 || e2Wc !== 0 && e2Wc !== 1 || e1.PolyTyp !== e2.PolyTyp && this.m_ClipType !== ClipperLib2.ClipType.ctXor) {
            this.AddLocalMaxPoly(e1, e2, pt);
          } else {
            this.AddOutPt(e1, pt);
            this.AddOutPt(e2, pt);
            ClipperLib2.Clipper.SwapSides(e1, e2);
            ClipperLib2.Clipper.SwapPolyIndexes(e1, e2);
          }
        } else if (e1Contributing) {
          if (e2Wc === 0 || e2Wc === 1) {
            this.AddOutPt(e1, pt);
            ClipperLib2.Clipper.SwapSides(e1, e2);
            ClipperLib2.Clipper.SwapPolyIndexes(e1, e2);
          }
        } else if (e2Contributing) {
          if (e1Wc === 0 || e1Wc === 1) {
            this.AddOutPt(e2, pt);
            ClipperLib2.Clipper.SwapSides(e1, e2);
            ClipperLib2.Clipper.SwapPolyIndexes(e1, e2);
          }
        } else if ((e1Wc === 0 || e1Wc === 1) && (e2Wc === 0 || e2Wc === 1)) {
          var e1Wc2, e2Wc2;
          switch (e1FillType2) {
            case ClipperLib2.PolyFillType.pftPositive:
              e1Wc2 = e1.WindCnt2;
              break;
            case ClipperLib2.PolyFillType.pftNegative:
              e1Wc2 = -e1.WindCnt2;
              break;
            default:
              e1Wc2 = Math.abs(e1.WindCnt2);
              break;
          }
          switch (e2FillType2) {
            case ClipperLib2.PolyFillType.pftPositive:
              e2Wc2 = e2.WindCnt2;
              break;
            case ClipperLib2.PolyFillType.pftNegative:
              e2Wc2 = -e2.WindCnt2;
              break;
            default:
              e2Wc2 = Math.abs(e2.WindCnt2);
              break;
          }
          if (e1.PolyTyp !== e2.PolyTyp) {
            this.AddLocalMinPoly(e1, e2, pt);
          } else if (e1Wc === 1 && e2Wc === 1)
            switch (this.m_ClipType) {
              case ClipperLib2.ClipType.ctIntersection:
                if (e1Wc2 > 0 && e2Wc2 > 0)
                  this.AddLocalMinPoly(e1, e2, pt);
                break;
              case ClipperLib2.ClipType.ctUnion:
                if (e1Wc2 <= 0 && e2Wc2 <= 0)
                  this.AddLocalMinPoly(e1, e2, pt);
                break;
              case ClipperLib2.ClipType.ctDifference:
                if (e1.PolyTyp === ClipperLib2.PolyType.ptClip && e1Wc2 > 0 && e2Wc2 > 0 || e1.PolyTyp === ClipperLib2.PolyType.ptSubject && e1Wc2 <= 0 && e2Wc2 <= 0)
                  this.AddLocalMinPoly(e1, e2, pt);
                break;
              case ClipperLib2.ClipType.ctXor:
                this.AddLocalMinPoly(e1, e2, pt);
                break;
            }
          else
            ClipperLib2.Clipper.SwapSides(e1, e2);
        }
      };
      ClipperLib2.Clipper.prototype.DeleteFromSEL = function(e) {
        var SelPrev = e.PrevInSEL;
        var SelNext = e.NextInSEL;
        if (SelPrev === null && SelNext === null && e !== this.m_SortedEdges)
          return;
        if (SelPrev !== null)
          SelPrev.NextInSEL = SelNext;
        else
          this.m_SortedEdges = SelNext;
        if (SelNext !== null)
          SelNext.PrevInSEL = SelPrev;
        e.NextInSEL = null;
        e.PrevInSEL = null;
      };
      ClipperLib2.Clipper.prototype.ProcessHorizontals = function() {
        var horzEdge = {};
        while (this.PopEdgeFromSEL(horzEdge)) {
          this.ProcessHorizontal(horzEdge.v);
        }
      };
      ClipperLib2.Clipper.prototype.GetHorzDirection = function(HorzEdge, $var) {
        if (HorzEdge.Bot.X < HorzEdge.Top.X) {
          $var.Left = HorzEdge.Bot.X;
          $var.Right = HorzEdge.Top.X;
          $var.Dir = ClipperLib2.Direction.dLeftToRight;
        } else {
          $var.Left = HorzEdge.Top.X;
          $var.Right = HorzEdge.Bot.X;
          $var.Dir = ClipperLib2.Direction.dRightToLeft;
        }
      };
      ClipperLib2.Clipper.prototype.ProcessHorizontal = function(horzEdge) {
        var $var = {
          Dir: null,
          Left: null,
          Right: null
        };
        this.GetHorzDirection(horzEdge, $var);
        var dir = $var.Dir;
        var horzLeft = $var.Left;
        var horzRight = $var.Right;
        var IsOpen = horzEdge.WindDelta === 0;
        var eLastHorz = horzEdge, eMaxPair = null;
        while (eLastHorz.NextInLML !== null && ClipperLib2.ClipperBase.IsHorizontal(eLastHorz.NextInLML))
          eLastHorz = eLastHorz.NextInLML;
        if (eLastHorz.NextInLML === null)
          eMaxPair = this.GetMaximaPair(eLastHorz);
        var currMax = this.m_Maxima;
        if (currMax !== null) {
          if (dir === ClipperLib2.Direction.dLeftToRight) {
            while (currMax !== null && currMax.X <= horzEdge.Bot.X) {
              currMax = currMax.Next;
            }
            if (currMax !== null && currMax.X >= eLastHorz.Top.X) {
              currMax = null;
            }
          } else {
            while (currMax.Next !== null && currMax.Next.X < horzEdge.Bot.X) {
              currMax = currMax.Next;
            }
            if (currMax.X <= eLastHorz.Top.X) {
              currMax = null;
            }
          }
        }
        var op1 = null;
        for (; ; ) {
          var IsLastHorz = horzEdge === eLastHorz;
          var e = this.GetNextInAEL(horzEdge, dir);
          while (e !== null) {
            if (currMax !== null) {
              if (dir === ClipperLib2.Direction.dLeftToRight) {
                while (currMax !== null && currMax.X < e.Curr.X) {
                  if (horzEdge.OutIdx >= 0 && !IsOpen) {
                    this.AddOutPt(horzEdge, new ClipperLib2.IntPoint2(currMax.X, horzEdge.Bot.Y));
                  }
                  currMax = currMax.Next;
                }
              } else {
                while (currMax !== null && currMax.X > e.Curr.X) {
                  if (horzEdge.OutIdx >= 0 && !IsOpen) {
                    this.AddOutPt(horzEdge, new ClipperLib2.IntPoint2(currMax.X, horzEdge.Bot.Y));
                  }
                  currMax = currMax.Prev;
                }
              }
            }
            if (dir === ClipperLib2.Direction.dLeftToRight && e.Curr.X > horzRight || dir === ClipperLib2.Direction.dRightToLeft && e.Curr.X < horzLeft) {
              break;
            }
            if (e.Curr.X === horzEdge.Top.X && horzEdge.NextInLML !== null && e.Dx < horzEdge.NextInLML.Dx)
              break;
            if (horzEdge.OutIdx >= 0 && !IsOpen) {
              if (ClipperLib2.use_xyz) {
                if (dir === ClipperLib2.Direction.dLeftToRight)
                  this.SetZ(e.Curr, horzEdge, e);
                else this.SetZ(e.Curr, e, horzEdge);
              }
              op1 = this.AddOutPt(horzEdge, e.Curr);
              var eNextHorz = this.m_SortedEdges;
              while (eNextHorz !== null) {
                if (eNextHorz.OutIdx >= 0 && this.HorzSegmentsOverlap(horzEdge.Bot.X, horzEdge.Top.X, eNextHorz.Bot.X, eNextHorz.Top.X)) {
                  var op2 = this.GetLastOutPt(eNextHorz);
                  this.AddJoin(op2, op1, eNextHorz.Top);
                }
                eNextHorz = eNextHorz.NextInSEL;
              }
              this.AddGhostJoin(op1, horzEdge.Bot);
            }
            if (e === eMaxPair && IsLastHorz) {
              if (horzEdge.OutIdx >= 0) {
                this.AddLocalMaxPoly(horzEdge, eMaxPair, horzEdge.Top);
              }
              this.DeleteFromAEL(horzEdge);
              this.DeleteFromAEL(eMaxPair);
              return;
            }
            if (dir === ClipperLib2.Direction.dLeftToRight) {
              var Pt = new ClipperLib2.IntPoint2(e.Curr.X, horzEdge.Curr.Y);
              this.IntersectEdges(horzEdge, e, Pt);
            } else {
              var Pt = new ClipperLib2.IntPoint2(e.Curr.X, horzEdge.Curr.Y);
              this.IntersectEdges(e, horzEdge, Pt);
            }
            var eNext = this.GetNextInAEL(e, dir);
            this.SwapPositionsInAEL(horzEdge, e);
            e = eNext;
          }
          if (horzEdge.NextInLML === null || !ClipperLib2.ClipperBase.IsHorizontal(horzEdge.NextInLML)) {
            break;
          }
          horzEdge = this.UpdateEdgeIntoAEL(horzEdge);
          if (horzEdge.OutIdx >= 0) {
            this.AddOutPt(horzEdge, horzEdge.Bot);
          }
          $var = {
            Dir: dir,
            Left: horzLeft,
            Right: horzRight
          };
          this.GetHorzDirection(horzEdge, $var);
          dir = $var.Dir;
          horzLeft = $var.Left;
          horzRight = $var.Right;
        }
        if (horzEdge.OutIdx >= 0 && op1 === null) {
          op1 = this.GetLastOutPt(horzEdge);
          var eNextHorz = this.m_SortedEdges;
          while (eNextHorz !== null) {
            if (eNextHorz.OutIdx >= 0 && this.HorzSegmentsOverlap(horzEdge.Bot.X, horzEdge.Top.X, eNextHorz.Bot.X, eNextHorz.Top.X)) {
              var op2 = this.GetLastOutPt(eNextHorz);
              this.AddJoin(op2, op1, eNextHorz.Top);
            }
            eNextHorz = eNextHorz.NextInSEL;
          }
          this.AddGhostJoin(op1, horzEdge.Top);
        }
        if (horzEdge.NextInLML !== null) {
          if (horzEdge.OutIdx >= 0) {
            op1 = this.AddOutPt(horzEdge, horzEdge.Top);
            horzEdge = this.UpdateEdgeIntoAEL(horzEdge);
            if (horzEdge.WindDelta === 0) {
              return;
            }
            var ePrev = horzEdge.PrevInAEL;
            var eNext = horzEdge.NextInAEL;
            if (ePrev !== null && ePrev.Curr.X === horzEdge.Bot.X && ePrev.Curr.Y === horzEdge.Bot.Y && ePrev.WindDelta === 0 && (ePrev.OutIdx >= 0 && ePrev.Curr.Y > ePrev.Top.Y && ClipperLib2.ClipperBase.SlopesEqual3(horzEdge, ePrev, this.m_UseFullRange))) {
              var op2 = this.AddOutPt(ePrev, horzEdge.Bot);
              this.AddJoin(op1, op2, horzEdge.Top);
            } else if (eNext !== null && eNext.Curr.X === horzEdge.Bot.X && eNext.Curr.Y === horzEdge.Bot.Y && eNext.WindDelta !== 0 && eNext.OutIdx >= 0 && eNext.Curr.Y > eNext.Top.Y && ClipperLib2.ClipperBase.SlopesEqual3(horzEdge, eNext, this.m_UseFullRange)) {
              var op2 = this.AddOutPt(eNext, horzEdge.Bot);
              this.AddJoin(op1, op2, horzEdge.Top);
            }
          } else {
            horzEdge = this.UpdateEdgeIntoAEL(horzEdge);
          }
        } else {
          if (horzEdge.OutIdx >= 0) {
            this.AddOutPt(horzEdge, horzEdge.Top);
          }
          this.DeleteFromAEL(horzEdge);
        }
      };
      ClipperLib2.Clipper.prototype.GetNextInAEL = function(e, Direction) {
        return Direction === ClipperLib2.Direction.dLeftToRight ? e.NextInAEL : e.PrevInAEL;
      };
      ClipperLib2.Clipper.prototype.IsMinima = function(e) {
        return e !== null && e.Prev.NextInLML !== e && e.Next.NextInLML !== e;
      };
      ClipperLib2.Clipper.prototype.IsMaxima = function(e, Y) {
        return e !== null && e.Top.Y === Y && e.NextInLML === null;
      };
      ClipperLib2.Clipper.prototype.IsIntermediate = function(e, Y) {
        return e.Top.Y === Y && e.NextInLML !== null;
      };
      ClipperLib2.Clipper.prototype.GetMaximaPair = function(e) {
        if (ClipperLib2.IntPoint.op_Equality(e.Next.Top, e.Top) && e.Next.NextInLML === null) {
          return e.Next;
        } else {
          if (ClipperLib2.IntPoint.op_Equality(e.Prev.Top, e.Top) && e.Prev.NextInLML === null) {
            return e.Prev;
          } else {
            return null;
          }
        }
      };
      ClipperLib2.Clipper.prototype.GetMaximaPairEx = function(e) {
        var result = this.GetMaximaPair(e);
        if (result === null || result.OutIdx === ClipperLib2.ClipperBase.Skip || result.NextInAEL === result.PrevInAEL && !ClipperLib2.ClipperBase.IsHorizontal(result)) {
          return null;
        }
        return result;
      };
      ClipperLib2.Clipper.prototype.ProcessIntersections = function(topY) {
        if (this.m_ActiveEdges === null)
          return true;
        try {
          this.BuildIntersectList(topY);
          if (this.m_IntersectList.length === 0)
            return true;
          if (this.m_IntersectList.length === 1 || this.FixupIntersectionOrder())
            this.ProcessIntersectList();
          else
            return false;
        } catch ($$e2) {
          this.m_SortedEdges = null;
          this.m_IntersectList.length = 0;
          ClipperLib2.Error("ProcessIntersections error");
        }
        this.m_SortedEdges = null;
        return true;
      };
      ClipperLib2.Clipper.prototype.BuildIntersectList = function(topY) {
        if (this.m_ActiveEdges === null)
          return;
        var e = this.m_ActiveEdges;
        this.m_SortedEdges = e;
        while (e !== null) {
          e.PrevInSEL = e.PrevInAEL;
          e.NextInSEL = e.NextInAEL;
          e.Curr.X = ClipperLib2.Clipper.TopX(e, topY);
          e = e.NextInAEL;
        }
        var isModified = true;
        while (isModified && this.m_SortedEdges !== null) {
          isModified = false;
          e = this.m_SortedEdges;
          while (e.NextInSEL !== null) {
            var eNext = e.NextInSEL;
            var pt = new ClipperLib2.IntPoint0();
            if (e.Curr.X > eNext.Curr.X) {
              this.IntersectPoint(e, eNext, pt);
              if (pt.Y < topY) {
                pt = new ClipperLib2.IntPoint2(ClipperLib2.Clipper.TopX(e, topY), topY);
              }
              var newNode = new ClipperLib2.IntersectNode();
              newNode.Edge1 = e;
              newNode.Edge2 = eNext;
              newNode.Pt.X = pt.X;
              newNode.Pt.Y = pt.Y;
              if (ClipperLib2.use_xyz) newNode.Pt.Z = pt.Z;
              this.m_IntersectList.push(newNode);
              this.SwapPositionsInSEL(e, eNext);
              isModified = true;
            } else
              e = eNext;
          }
          if (e.PrevInSEL !== null)
            e.PrevInSEL.NextInSEL = null;
          else
            break;
        }
        this.m_SortedEdges = null;
      };
      ClipperLib2.Clipper.prototype.EdgesAdjacent = function(inode) {
        return inode.Edge1.NextInSEL === inode.Edge2 || inode.Edge1.PrevInSEL === inode.Edge2;
      };
      ClipperLib2.Clipper.IntersectNodeSort = function(node1, node2) {
        return node2.Pt.Y - node1.Pt.Y;
      };
      ClipperLib2.Clipper.prototype.FixupIntersectionOrder = function() {
        this.m_IntersectList.sort(this.m_IntersectNodeComparer);
        this.CopyAELToSEL();
        var cnt = this.m_IntersectList.length;
        for (var i = 0; i < cnt; i++) {
          if (!this.EdgesAdjacent(this.m_IntersectList[i])) {
            var j = i + 1;
            while (j < cnt && !this.EdgesAdjacent(this.m_IntersectList[j]))
              j++;
            if (j === cnt)
              return false;
            var tmp = this.m_IntersectList[i];
            this.m_IntersectList[i] = this.m_IntersectList[j];
            this.m_IntersectList[j] = tmp;
          }
          this.SwapPositionsInSEL(this.m_IntersectList[i].Edge1, this.m_IntersectList[i].Edge2);
        }
        return true;
      };
      ClipperLib2.Clipper.prototype.ProcessIntersectList = function() {
        for (var i = 0, ilen = this.m_IntersectList.length; i < ilen; i++) {
          var iNode = this.m_IntersectList[i];
          this.IntersectEdges(iNode.Edge1, iNode.Edge2, iNode.Pt);
          this.SwapPositionsInAEL(iNode.Edge1, iNode.Edge2);
        }
        this.m_IntersectList.length = 0;
      };
      var R1 = function(a) {
        return a < 0 ? Math.ceil(a - 0.5) : Math.round(a);
      };
      var R2 = function(a) {
        return a < 0 ? Math.ceil(a - 0.5) : Math.floor(a + 0.5);
      };
      var R3 = function(a) {
        return a < 0 ? -Math.round(Math.abs(a)) : Math.round(a);
      };
      var R4 = function(a) {
        if (a < 0) {
          a -= 0.5;
          return a < -2147483648 ? Math.ceil(a) : a | 0;
        } else {
          a += 0.5;
          return a > 2147483647 ? Math.floor(a) : a | 0;
        }
      };
      if (browser.msie) ClipperLib2.Clipper.Round = R1;
      else if (browser.chromium) ClipperLib2.Clipper.Round = R3;
      else if (browser.safari) ClipperLib2.Clipper.Round = R4;
      else ClipperLib2.Clipper.Round = R2;
      ClipperLib2.Clipper.TopX = function(edge, currentY) {
        if (currentY === edge.Top.Y)
          return edge.Top.X;
        return edge.Bot.X + ClipperLib2.Clipper.Round(edge.Dx * (currentY - edge.Bot.Y));
      };
      ClipperLib2.Clipper.prototype.IntersectPoint = function(edge1, edge2, ip) {
        ip.X = 0;
        ip.Y = 0;
        var b1, b2;
        if (edge1.Dx === edge2.Dx) {
          ip.Y = edge1.Curr.Y;
          ip.X = ClipperLib2.Clipper.TopX(edge1, ip.Y);
          return;
        }
        if (edge1.Delta.X === 0) {
          ip.X = edge1.Bot.X;
          if (ClipperLib2.ClipperBase.IsHorizontal(edge2)) {
            ip.Y = edge2.Bot.Y;
          } else {
            b2 = edge2.Bot.Y - edge2.Bot.X / edge2.Dx;
            ip.Y = ClipperLib2.Clipper.Round(ip.X / edge2.Dx + b2);
          }
        } else if (edge2.Delta.X === 0) {
          ip.X = edge2.Bot.X;
          if (ClipperLib2.ClipperBase.IsHorizontal(edge1)) {
            ip.Y = edge1.Bot.Y;
          } else {
            b1 = edge1.Bot.Y - edge1.Bot.X / edge1.Dx;
            ip.Y = ClipperLib2.Clipper.Round(ip.X / edge1.Dx + b1);
          }
        } else {
          b1 = edge1.Bot.X - edge1.Bot.Y * edge1.Dx;
          b2 = edge2.Bot.X - edge2.Bot.Y * edge2.Dx;
          var q = (b2 - b1) / (edge1.Dx - edge2.Dx);
          ip.Y = ClipperLib2.Clipper.Round(q);
          if (Math.abs(edge1.Dx) < Math.abs(edge2.Dx))
            ip.X = ClipperLib2.Clipper.Round(edge1.Dx * q + b1);
          else
            ip.X = ClipperLib2.Clipper.Round(edge2.Dx * q + b2);
        }
        if (ip.Y < edge1.Top.Y || ip.Y < edge2.Top.Y) {
          if (edge1.Top.Y > edge2.Top.Y) {
            ip.Y = edge1.Top.Y;
            ip.X = ClipperLib2.Clipper.TopX(edge2, edge1.Top.Y);
            return ip.X < edge1.Top.X;
          } else
            ip.Y = edge2.Top.Y;
          if (Math.abs(edge1.Dx) < Math.abs(edge2.Dx))
            ip.X = ClipperLib2.Clipper.TopX(edge1, ip.Y);
          else
            ip.X = ClipperLib2.Clipper.TopX(edge2, ip.Y);
        }
        if (ip.Y > edge1.Curr.Y) {
          ip.Y = edge1.Curr.Y;
          if (Math.abs(edge1.Dx) > Math.abs(edge2.Dx))
            ip.X = ClipperLib2.Clipper.TopX(edge2, ip.Y);
          else
            ip.X = ClipperLib2.Clipper.TopX(edge1, ip.Y);
        }
      };
      ClipperLib2.Clipper.prototype.ProcessEdgesAtTopOfScanbeam = function(topY) {
        var e = this.m_ActiveEdges;
        while (e !== null) {
          var IsMaximaEdge = this.IsMaxima(e, topY);
          if (IsMaximaEdge) {
            var eMaxPair = this.GetMaximaPairEx(e);
            IsMaximaEdge = eMaxPair === null || !ClipperLib2.ClipperBase.IsHorizontal(eMaxPair);
          }
          if (IsMaximaEdge) {
            if (this.StrictlySimple) {
              this.InsertMaxima(e.Top.X);
            }
            var ePrev = e.PrevInAEL;
            this.DoMaxima(e);
            if (ePrev === null)
              e = this.m_ActiveEdges;
            else
              e = ePrev.NextInAEL;
          } else {
            if (this.IsIntermediate(e, topY) && ClipperLib2.ClipperBase.IsHorizontal(e.NextInLML)) {
              e = this.UpdateEdgeIntoAEL(e);
              if (e.OutIdx >= 0)
                this.AddOutPt(e, e.Bot);
              this.AddEdgeToSEL(e);
            } else {
              e.Curr.X = ClipperLib2.Clipper.TopX(e, topY);
              e.Curr.Y = topY;
            }
            if (ClipperLib2.use_xyz) {
              if (e.Top.Y === topY) e.Curr.Z = e.Top.Z;
              else if (e.Bot.Y === topY) e.Curr.Z = e.Bot.Z;
              else e.Curr.Z = 0;
            }
            if (this.StrictlySimple) {
              var ePrev = e.PrevInAEL;
              if (e.OutIdx >= 0 && e.WindDelta !== 0 && ePrev !== null && ePrev.OutIdx >= 0 && ePrev.Curr.X === e.Curr.X && ePrev.WindDelta !== 0) {
                var ip = new ClipperLib2.IntPoint1(e.Curr);
                if (ClipperLib2.use_xyz) {
                  this.SetZ(ip, ePrev, e);
                }
                var op = this.AddOutPt(ePrev, ip);
                var op2 = this.AddOutPt(e, ip);
                this.AddJoin(op, op2, ip);
              }
            }
            e = e.NextInAEL;
          }
        }
        this.ProcessHorizontals();
        this.m_Maxima = null;
        e = this.m_ActiveEdges;
        while (e !== null) {
          if (this.IsIntermediate(e, topY)) {
            var op = null;
            if (e.OutIdx >= 0)
              op = this.AddOutPt(e, e.Top);
            e = this.UpdateEdgeIntoAEL(e);
            var ePrev = e.PrevInAEL;
            var eNext = e.NextInAEL;
            if (ePrev !== null && ePrev.Curr.X === e.Bot.X && ePrev.Curr.Y === e.Bot.Y && op !== null && ePrev.OutIdx >= 0 && ePrev.Curr.Y === ePrev.Top.Y && ClipperLib2.ClipperBase.SlopesEqual5(e.Curr, e.Top, ePrev.Curr, ePrev.Top, this.m_UseFullRange) && e.WindDelta !== 0 && ePrev.WindDelta !== 0) {
              var op2 = this.AddOutPt(ePrev2, e.Bot);
              this.AddJoin(op, op2, e.Top);
            } else if (eNext !== null && eNext.Curr.X === e.Bot.X && eNext.Curr.Y === e.Bot.Y && op !== null && eNext.OutIdx >= 0 && eNext.Curr.Y === eNext.Top.Y && ClipperLib2.ClipperBase.SlopesEqual5(e.Curr, e.Top, eNext.Curr, eNext.Top, this.m_UseFullRange) && e.WindDelta !== 0 && eNext.WindDelta !== 0) {
              var op2 = this.AddOutPt(eNext, e.Bot);
              this.AddJoin(op, op2, e.Top);
            }
          }
          e = e.NextInAEL;
        }
      };
      ClipperLib2.Clipper.prototype.DoMaxima = function(e) {
        var eMaxPair = this.GetMaximaPairEx(e);
        if (eMaxPair === null) {
          if (e.OutIdx >= 0)
            this.AddOutPt(e, e.Top);
          this.DeleteFromAEL(e);
          return;
        }
        var eNext = e.NextInAEL;
        while (eNext !== null && eNext !== eMaxPair) {
          this.IntersectEdges(e, eNext, e.Top);
          this.SwapPositionsInAEL(e, eNext);
          eNext = e.NextInAEL;
        }
        if (e.OutIdx === -1 && eMaxPair.OutIdx === -1) {
          this.DeleteFromAEL(e);
          this.DeleteFromAEL(eMaxPair);
        } else if (e.OutIdx >= 0 && eMaxPair.OutIdx >= 0) {
          if (e.OutIdx >= 0) this.AddLocalMaxPoly(e, eMaxPair, e.Top);
          this.DeleteFromAEL(e);
          this.DeleteFromAEL(eMaxPair);
        } else if (ClipperLib2.use_lines && e.WindDelta === 0) {
          if (e.OutIdx >= 0) {
            this.AddOutPt(e, e.Top);
            e.OutIdx = ClipperLib2.ClipperBase.Unassigned;
          }
          this.DeleteFromAEL(e);
          if (eMaxPair.OutIdx >= 0) {
            this.AddOutPt(eMaxPair, e.Top);
            eMaxPair.OutIdx = ClipperLib2.ClipperBase.Unassigned;
          }
          this.DeleteFromAEL(eMaxPair);
        } else
          ClipperLib2.Error("DoMaxima error");
      };
      ClipperLib2.Clipper.ReversePaths = function(polys) {
        for (var i = 0, len = polys.length; i < len; i++)
          polys[i].reverse();
      };
      ClipperLib2.Clipper.Orientation = function(poly) {
        return ClipperLib2.Clipper.Area(poly) >= 0;
      };
      ClipperLib2.Clipper.prototype.PointCount = function(pts) {
        if (pts === null)
          return 0;
        var result = 0;
        var p = pts;
        do {
          result++;
          p = p.Next;
        } while (p !== pts);
        return result;
      };
      ClipperLib2.Clipper.prototype.BuildResult = function(polyg) {
        ClipperLib2.Clear(polyg);
        for (var i = 0, ilen = this.m_PolyOuts.length; i < ilen; i++) {
          var outRec = this.m_PolyOuts[i];
          if (outRec.Pts === null)
            continue;
          var p = outRec.Pts.Prev;
          var cnt = this.PointCount(p);
          if (cnt < 2)
            continue;
          var pg = new Array(cnt);
          for (var j = 0; j < cnt; j++) {
            pg[j] = p.Pt;
            p = p.Prev;
          }
          polyg.push(pg);
        }
      };
      ClipperLib2.Clipper.prototype.BuildResult2 = function(polytree) {
        polytree.Clear();
        for (var i = 0, ilen = this.m_PolyOuts.length; i < ilen; i++) {
          var outRec = this.m_PolyOuts[i];
          var cnt = this.PointCount(outRec.Pts);
          if (outRec.IsOpen && cnt < 2 || !outRec.IsOpen && cnt < 3)
            continue;
          this.FixHoleLinkage(outRec);
          var pn = new ClipperLib2.PolyNode();
          polytree.m_AllPolys.push(pn);
          outRec.PolyNode = pn;
          pn.m_polygon.length = cnt;
          var op = outRec.Pts.Prev;
          for (var j = 0; j < cnt; j++) {
            pn.m_polygon[j] = op.Pt;
            op = op.Prev;
          }
        }
        for (var i = 0, ilen = this.m_PolyOuts.length; i < ilen; i++) {
          var outRec = this.m_PolyOuts[i];
          if (outRec.PolyNode === null)
            continue;
          else if (outRec.IsOpen) {
            outRec.PolyNode.IsOpen = true;
            polytree.AddChild(outRec.PolyNode);
          } else if (outRec.FirstLeft !== null && outRec.FirstLeft.PolyNode !== null)
            outRec.FirstLeft.PolyNode.AddChild(outRec.PolyNode);
          else
            polytree.AddChild(outRec.PolyNode);
        }
      };
      ClipperLib2.Clipper.prototype.FixupOutPolyline = function(outRec) {
        var pp = outRec.Pts;
        var lastPP = pp.Prev;
        while (pp !== lastPP) {
          pp = pp.Next;
          if (ClipperLib2.IntPoint.op_Equality(pp.Pt, pp.Prev.Pt)) {
            if (pp === lastPP) {
              lastPP = pp.Prev;
            }
            var tmpPP = pp.Prev;
            tmpPP.Next = pp.Next;
            pp.Next.Prev = tmpPP;
            pp = tmpPP;
          }
        }
        if (pp === pp.Prev) {
          outRec.Pts = null;
        }
      };
      ClipperLib2.Clipper.prototype.FixupOutPolygon = function(outRec) {
        var lastOK = null;
        outRec.BottomPt = null;
        var pp = outRec.Pts;
        var preserveCol = this.PreserveCollinear || this.StrictlySimple;
        for (; ; ) {
          if (pp.Prev === pp || pp.Prev === pp.Next) {
            outRec.Pts = null;
            return;
          }
          if (ClipperLib2.IntPoint.op_Equality(pp.Pt, pp.Next.Pt) || ClipperLib2.IntPoint.op_Equality(pp.Pt, pp.Prev.Pt) || ClipperLib2.ClipperBase.SlopesEqual4(pp.Prev.Pt, pp.Pt, pp.Next.Pt, this.m_UseFullRange) && (!preserveCol || !this.Pt2IsBetweenPt1AndPt3(pp.Prev.Pt, pp.Pt, pp.Next.Pt))) {
            lastOK = null;
            pp.Prev.Next = pp.Next;
            pp.Next.Prev = pp.Prev;
            pp = pp.Prev;
          } else if (pp === lastOK)
            break;
          else {
            if (lastOK === null)
              lastOK = pp;
            pp = pp.Next;
          }
        }
        outRec.Pts = pp;
      };
      ClipperLib2.Clipper.prototype.DupOutPt = function(outPt, InsertAfter) {
        var result = new ClipperLib2.OutPt();
        result.Pt.X = outPt.Pt.X;
        result.Pt.Y = outPt.Pt.Y;
        if (ClipperLib2.use_xyz) result.Pt.Z = outPt.Pt.Z;
        result.Idx = outPt.Idx;
        if (InsertAfter) {
          result.Next = outPt.Next;
          result.Prev = outPt;
          outPt.Next.Prev = result;
          outPt.Next = result;
        } else {
          result.Prev = outPt.Prev;
          result.Next = outPt;
          outPt.Prev.Next = result;
          outPt.Prev = result;
        }
        return result;
      };
      ClipperLib2.Clipper.prototype.GetOverlap = function(a1, a2, b1, b2, $val) {
        if (a1 < a2) {
          if (b1 < b2) {
            $val.Left = Math.max(a1, b1);
            $val.Right = Math.min(a2, b2);
          } else {
            $val.Left = Math.max(a1, b2);
            $val.Right = Math.min(a2, b1);
          }
        } else {
          if (b1 < b2) {
            $val.Left = Math.max(a2, b1);
            $val.Right = Math.min(a1, b2);
          } else {
            $val.Left = Math.max(a2, b2);
            $val.Right = Math.min(a1, b1);
          }
        }
        return $val.Left < $val.Right;
      };
      ClipperLib2.Clipper.prototype.JoinHorz = function(op1, op1b, op2, op2b, Pt, DiscardLeft) {
        var Dir1 = op1.Pt.X > op1b.Pt.X ? ClipperLib2.Direction.dRightToLeft : ClipperLib2.Direction.dLeftToRight;
        var Dir2 = op2.Pt.X > op2b.Pt.X ? ClipperLib2.Direction.dRightToLeft : ClipperLib2.Direction.dLeftToRight;
        if (Dir1 === Dir2)
          return false;
        if (Dir1 === ClipperLib2.Direction.dLeftToRight) {
          while (op1.Next.Pt.X <= Pt.X && op1.Next.Pt.X >= op1.Pt.X && op1.Next.Pt.Y === Pt.Y)
            op1 = op1.Next;
          if (DiscardLeft && op1.Pt.X !== Pt.X)
            op1 = op1.Next;
          op1b = this.DupOutPt(op1, !DiscardLeft);
          if (ClipperLib2.IntPoint.op_Inequality(op1b.Pt, Pt)) {
            op1 = op1b;
            op1.Pt.X = Pt.X;
            op1.Pt.Y = Pt.Y;
            if (ClipperLib2.use_xyz) op1.Pt.Z = Pt.Z;
            op1b = this.DupOutPt(op1, !DiscardLeft);
          }
        } else {
          while (op1.Next.Pt.X >= Pt.X && op1.Next.Pt.X <= op1.Pt.X && op1.Next.Pt.Y === Pt.Y)
            op1 = op1.Next;
          if (!DiscardLeft && op1.Pt.X !== Pt.X)
            op1 = op1.Next;
          op1b = this.DupOutPt(op1, DiscardLeft);
          if (ClipperLib2.IntPoint.op_Inequality(op1b.Pt, Pt)) {
            op1 = op1b;
            op1.Pt.X = Pt.X;
            op1.Pt.Y = Pt.Y;
            if (ClipperLib2.use_xyz) op1.Pt.Z = Pt.Z;
            op1b = this.DupOutPt(op1, DiscardLeft);
          }
        }
        if (Dir2 === ClipperLib2.Direction.dLeftToRight) {
          while (op2.Next.Pt.X <= Pt.X && op2.Next.Pt.X >= op2.Pt.X && op2.Next.Pt.Y === Pt.Y)
            op2 = op2.Next;
          if (DiscardLeft && op2.Pt.X !== Pt.X)
            op2 = op2.Next;
          op2b = this.DupOutPt(op2, !DiscardLeft);
          if (ClipperLib2.IntPoint.op_Inequality(op2b.Pt, Pt)) {
            op2 = op2b;
            op2.Pt.X = Pt.X;
            op2.Pt.Y = Pt.Y;
            if (ClipperLib2.use_xyz) op2.Pt.Z = Pt.Z;
            op2b = this.DupOutPt(op2, !DiscardLeft);
          }
        } else {
          while (op2.Next.Pt.X >= Pt.X && op2.Next.Pt.X <= op2.Pt.X && op2.Next.Pt.Y === Pt.Y)
            op2 = op2.Next;
          if (!DiscardLeft && op2.Pt.X !== Pt.X)
            op2 = op2.Next;
          op2b = this.DupOutPt(op2, DiscardLeft);
          if (ClipperLib2.IntPoint.op_Inequality(op2b.Pt, Pt)) {
            op2 = op2b;
            op2.Pt.X = Pt.X;
            op2.Pt.Y = Pt.Y;
            if (ClipperLib2.use_xyz) op2.Pt.Z = Pt.Z;
            op2b = this.DupOutPt(op2, DiscardLeft);
          }
        }
        if (Dir1 === ClipperLib2.Direction.dLeftToRight === DiscardLeft) {
          op1.Prev = op2;
          op2.Next = op1;
          op1b.Next = op2b;
          op2b.Prev = op1b;
        } else {
          op1.Next = op2;
          op2.Prev = op1;
          op1b.Prev = op2b;
          op2b.Next = op1b;
        }
        return true;
      };
      ClipperLib2.Clipper.prototype.JoinPoints = function(j, outRec1, outRec2) {
        var op1 = j.OutPt1, op1b = new ClipperLib2.OutPt();
        var op2 = j.OutPt2, op2b = new ClipperLib2.OutPt();
        var isHorizontal = j.OutPt1.Pt.Y === j.OffPt.Y;
        if (isHorizontal && ClipperLib2.IntPoint.op_Equality(j.OffPt, j.OutPt1.Pt) && ClipperLib2.IntPoint.op_Equality(j.OffPt, j.OutPt2.Pt)) {
          if (outRec1 !== outRec2) return false;
          op1b = j.OutPt1.Next;
          while (op1b !== op1 && ClipperLib2.IntPoint.op_Equality(op1b.Pt, j.OffPt))
            op1b = op1b.Next;
          var reverse1 = op1b.Pt.Y > j.OffPt.Y;
          op2b = j.OutPt2.Next;
          while (op2b !== op2 && ClipperLib2.IntPoint.op_Equality(op2b.Pt, j.OffPt))
            op2b = op2b.Next;
          var reverse2 = op2b.Pt.Y > j.OffPt.Y;
          if (reverse1 === reverse2)
            return false;
          if (reverse1) {
            op1b = this.DupOutPt(op1, false);
            op2b = this.DupOutPt(op2, true);
            op1.Prev = op2;
            op2.Next = op1;
            op1b.Next = op2b;
            op2b.Prev = op1b;
            j.OutPt1 = op1;
            j.OutPt2 = op1b;
            return true;
          } else {
            op1b = this.DupOutPt(op1, true);
            op2b = this.DupOutPt(op2, false);
            op1.Next = op2;
            op2.Prev = op1;
            op1b.Prev = op2b;
            op2b.Next = op1b;
            j.OutPt1 = op1;
            j.OutPt2 = op1b;
            return true;
          }
        } else if (isHorizontal) {
          op1b = op1;
          while (op1.Prev.Pt.Y === op1.Pt.Y && op1.Prev !== op1b && op1.Prev !== op2)
            op1 = op1.Prev;
          while (op1b.Next.Pt.Y === op1b.Pt.Y && op1b.Next !== op1 && op1b.Next !== op2)
            op1b = op1b.Next;
          if (op1b.Next === op1 || op1b.Next === op2)
            return false;
          op2b = op2;
          while (op2.Prev.Pt.Y === op2.Pt.Y && op2.Prev !== op2b && op2.Prev !== op1b)
            op2 = op2.Prev;
          while (op2b.Next.Pt.Y === op2b.Pt.Y && op2b.Next !== op2 && op2b.Next !== op1)
            op2b = op2b.Next;
          if (op2b.Next === op2 || op2b.Next === op1)
            return false;
          var $val = {
            Left: null,
            Right: null
          };
          if (!this.GetOverlap(op1.Pt.X, op1b.Pt.X, op2.Pt.X, op2b.Pt.X, $val))
            return false;
          var Left = $val.Left;
          var Right = $val.Right;
          var Pt = new ClipperLib2.IntPoint0();
          var DiscardLeftSide;
          if (op1.Pt.X >= Left && op1.Pt.X <= Right) {
            Pt.X = op1.Pt.X;
            Pt.Y = op1.Pt.Y;
            if (ClipperLib2.use_xyz) Pt.Z = op1.Pt.Z;
            DiscardLeftSide = op1.Pt.X > op1b.Pt.X;
          } else if (op2.Pt.X >= Left && op2.Pt.X <= Right) {
            Pt.X = op2.Pt.X;
            Pt.Y = op2.Pt.Y;
            if (ClipperLib2.use_xyz) Pt.Z = op2.Pt.Z;
            DiscardLeftSide = op2.Pt.X > op2b.Pt.X;
          } else if (op1b.Pt.X >= Left && op1b.Pt.X <= Right) {
            Pt.X = op1b.Pt.X;
            Pt.Y = op1b.Pt.Y;
            if (ClipperLib2.use_xyz) Pt.Z = op1b.Pt.Z;
            DiscardLeftSide = op1b.Pt.X > op1.Pt.X;
          } else {
            Pt.X = op2b.Pt.X;
            Pt.Y = op2b.Pt.Y;
            if (ClipperLib2.use_xyz) Pt.Z = op2b.Pt.Z;
            DiscardLeftSide = op2b.Pt.X > op2.Pt.X;
          }
          j.OutPt1 = op1;
          j.OutPt2 = op2;
          return this.JoinHorz(op1, op1b, op2, op2b, Pt, DiscardLeftSide);
        } else {
          op1b = op1.Next;
          while (ClipperLib2.IntPoint.op_Equality(op1b.Pt, op1.Pt) && op1b !== op1)
            op1b = op1b.Next;
          var Reverse1 = op1b.Pt.Y > op1.Pt.Y || !ClipperLib2.ClipperBase.SlopesEqual4(op1.Pt, op1b.Pt, j.OffPt, this.m_UseFullRange);
          if (Reverse1) {
            op1b = op1.Prev;
            while (ClipperLib2.IntPoint.op_Equality(op1b.Pt, op1.Pt) && op1b !== op1)
              op1b = op1b.Prev;
            if (op1b.Pt.Y > op1.Pt.Y || !ClipperLib2.ClipperBase.SlopesEqual4(op1.Pt, op1b.Pt, j.OffPt, this.m_UseFullRange))
              return false;
          }
          op2b = op2.Next;
          while (ClipperLib2.IntPoint.op_Equality(op2b.Pt, op2.Pt) && op2b !== op2)
            op2b = op2b.Next;
          var Reverse2 = op2b.Pt.Y > op2.Pt.Y || !ClipperLib2.ClipperBase.SlopesEqual4(op2.Pt, op2b.Pt, j.OffPt, this.m_UseFullRange);
          if (Reverse2) {
            op2b = op2.Prev;
            while (ClipperLib2.IntPoint.op_Equality(op2b.Pt, op2.Pt) && op2b !== op2)
              op2b = op2b.Prev;
            if (op2b.Pt.Y > op2.Pt.Y || !ClipperLib2.ClipperBase.SlopesEqual4(op2.Pt, op2b.Pt, j.OffPt, this.m_UseFullRange))
              return false;
          }
          if (op1b === op1 || op2b === op2 || op1b === op2b || outRec1 === outRec2 && Reverse1 === Reverse2)
            return false;
          if (Reverse1) {
            op1b = this.DupOutPt(op1, false);
            op2b = this.DupOutPt(op2, true);
            op1.Prev = op2;
            op2.Next = op1;
            op1b.Next = op2b;
            op2b.Prev = op1b;
            j.OutPt1 = op1;
            j.OutPt2 = op1b;
            return true;
          } else {
            op1b = this.DupOutPt(op1, true);
            op2b = this.DupOutPt(op2, false);
            op1.Next = op2;
            op2.Prev = op1;
            op1b.Prev = op2b;
            op2b.Next = op1b;
            j.OutPt1 = op1;
            j.OutPt2 = op1b;
            return true;
          }
        }
      };
      ClipperLib2.Clipper.GetBounds = function(paths) {
        var i = 0, cnt = paths.length;
        while (i < cnt && paths[i].length === 0) i++;
        if (i === cnt) return new ClipperLib2.IntRect(0, 0, 0, 0);
        var result = new ClipperLib2.IntRect();
        result.left = paths[i][0].X;
        result.right = result.left;
        result.top = paths[i][0].Y;
        result.bottom = result.top;
        for (; i < cnt; i++)
          for (var j = 0, jlen = paths[i].length; j < jlen; j++) {
            if (paths[i][j].X < result.left) result.left = paths[i][j].X;
            else if (paths[i][j].X > result.right) result.right = paths[i][j].X;
            if (paths[i][j].Y < result.top) result.top = paths[i][j].Y;
            else if (paths[i][j].Y > result.bottom) result.bottom = paths[i][j].Y;
          }
        return result;
      };
      ClipperLib2.Clipper.prototype.GetBounds2 = function(ops) {
        var opStart = ops;
        var result = new ClipperLib2.IntRect();
        result.left = ops.Pt.X;
        result.right = ops.Pt.X;
        result.top = ops.Pt.Y;
        result.bottom = ops.Pt.Y;
        ops = ops.Next;
        while (ops !== opStart) {
          if (ops.Pt.X < result.left)
            result.left = ops.Pt.X;
          if (ops.Pt.X > result.right)
            result.right = ops.Pt.X;
          if (ops.Pt.Y < result.top)
            result.top = ops.Pt.Y;
          if (ops.Pt.Y > result.bottom)
            result.bottom = ops.Pt.Y;
          ops = ops.Next;
        }
        return result;
      };
      ClipperLib2.Clipper.PointInPolygon = function(pt, path) {
        var result = 0, cnt = path.length;
        if (cnt < 3)
          return 0;
        var ip = path[0];
        for (var i = 1; i <= cnt; ++i) {
          var ipNext = i === cnt ? path[0] : path[i];
          if (ipNext.Y === pt.Y) {
            if (ipNext.X === pt.X || ip.Y === pt.Y && ipNext.X > pt.X === ip.X < pt.X)
              return -1;
          }
          if (ip.Y < pt.Y !== ipNext.Y < pt.Y) {
            if (ip.X >= pt.X) {
              if (ipNext.X > pt.X)
                result = 1 - result;
              else {
                var d = (ip.X - pt.X) * (ipNext.Y - pt.Y) - (ipNext.X - pt.X) * (ip.Y - pt.Y);
                if (d === 0)
                  return -1;
                else if (d > 0 === ipNext.Y > ip.Y)
                  result = 1 - result;
              }
            } else {
              if (ipNext.X > pt.X) {
                var d = (ip.X - pt.X) * (ipNext.Y - pt.Y) - (ipNext.X - pt.X) * (ip.Y - pt.Y);
                if (d === 0)
                  return -1;
                else if (d > 0 === ipNext.Y > ip.Y)
                  result = 1 - result;
              }
            }
          }
          ip = ipNext;
        }
        return result;
      };
      ClipperLib2.Clipper.prototype.PointInPolygon = function(pt, op) {
        var result = 0;
        var startOp = op;
        var ptx = pt.X, pty = pt.Y;
        var poly0x = op.Pt.X, poly0y = op.Pt.Y;
        do {
          op = op.Next;
          var poly1x = op.Pt.X, poly1y = op.Pt.Y;
          if (poly1y === pty) {
            if (poly1x === ptx || poly0y === pty && poly1x > ptx === poly0x < ptx)
              return -1;
          }
          if (poly0y < pty !== poly1y < pty) {
            if (poly0x >= ptx) {
              if (poly1x > ptx)
                result = 1 - result;
              else {
                var d = (poly0x - ptx) * (poly1y - pty) - (poly1x - ptx) * (poly0y - pty);
                if (d === 0)
                  return -1;
                if (d > 0 === poly1y > poly0y)
                  result = 1 - result;
              }
            } else {
              if (poly1x > ptx) {
                var d = (poly0x - ptx) * (poly1y - pty) - (poly1x - ptx) * (poly0y - pty);
                if (d === 0)
                  return -1;
                if (d > 0 === poly1y > poly0y)
                  result = 1 - result;
              }
            }
          }
          poly0x = poly1x;
          poly0y = poly1y;
        } while (startOp !== op);
        return result;
      };
      ClipperLib2.Clipper.prototype.Poly2ContainsPoly1 = function(outPt1, outPt2) {
        var op = outPt1;
        do {
          var res = this.PointInPolygon(op.Pt, outPt2);
          if (res >= 0)
            return res > 0;
          op = op.Next;
        } while (op !== outPt1);
        return true;
      };
      ClipperLib2.Clipper.prototype.FixupFirstLefts1 = function(OldOutRec, NewOutRec) {
        var outRec, firstLeft;
        for (var i = 0, ilen = this.m_PolyOuts.length; i < ilen; i++) {
          outRec = this.m_PolyOuts[i];
          firstLeft = ClipperLib2.Clipper.ParseFirstLeft(outRec.FirstLeft);
          if (outRec.Pts !== null && firstLeft === OldOutRec) {
            if (this.Poly2ContainsPoly1(outRec.Pts, NewOutRec.Pts))
              outRec.FirstLeft = NewOutRec;
          }
        }
      };
      ClipperLib2.Clipper.prototype.FixupFirstLefts2 = function(innerOutRec, outerOutRec) {
        var orfl = outerOutRec.FirstLeft;
        var outRec, firstLeft;
        for (var i = 0, ilen = this.m_PolyOuts.length; i < ilen; i++) {
          outRec = this.m_PolyOuts[i];
          if (outRec.Pts === null || outRec === outerOutRec || outRec === innerOutRec)
            continue;
          firstLeft = ClipperLib2.Clipper.ParseFirstLeft(outRec.FirstLeft);
          if (firstLeft !== orfl && firstLeft !== innerOutRec && firstLeft !== outerOutRec)
            continue;
          if (this.Poly2ContainsPoly1(outRec.Pts, innerOutRec.Pts))
            outRec.FirstLeft = innerOutRec;
          else if (this.Poly2ContainsPoly1(outRec.Pts, outerOutRec.Pts))
            outRec.FirstLeft = outerOutRec;
          else if (outRec.FirstLeft === innerOutRec || outRec.FirstLeft === outerOutRec)
            outRec.FirstLeft = orfl;
        }
      };
      ClipperLib2.Clipper.prototype.FixupFirstLefts3 = function(OldOutRec, NewOutRec) {
        var outRec;
        var firstLeft;
        for (var i = 0, ilen = this.m_PolyOuts.length; i < ilen; i++) {
          outRec = this.m_PolyOuts[i];
          firstLeft = ClipperLib2.Clipper.ParseFirstLeft(outRec.FirstLeft);
          if (outRec.Pts !== null && firstLeft === OldOutRec)
            outRec.FirstLeft = NewOutRec;
        }
      };
      ClipperLib2.Clipper.ParseFirstLeft = function(FirstLeft) {
        while (FirstLeft !== null && FirstLeft.Pts === null)
          FirstLeft = FirstLeft.FirstLeft;
        return FirstLeft;
      };
      ClipperLib2.Clipper.prototype.JoinCommonEdges = function() {
        for (var i = 0, ilen = this.m_Joins.length; i < ilen; i++) {
          var join2 = this.m_Joins[i];
          var outRec1 = this.GetOutRec(join2.OutPt1.Idx);
          var outRec2 = this.GetOutRec(join2.OutPt2.Idx);
          if (outRec1.Pts === null || outRec2.Pts === null)
            continue;
          if (outRec1.IsOpen || outRec2.IsOpen) {
            continue;
          }
          var holeStateRec;
          if (outRec1 === outRec2)
            holeStateRec = outRec1;
          else if (this.OutRec1RightOfOutRec2(outRec1, outRec2))
            holeStateRec = outRec2;
          else if (this.OutRec1RightOfOutRec2(outRec2, outRec1))
            holeStateRec = outRec1;
          else
            holeStateRec = this.GetLowermostRec(outRec1, outRec2);
          if (!this.JoinPoints(join2, outRec1, outRec2)) continue;
          if (outRec1 === outRec2) {
            outRec1.Pts = join2.OutPt1;
            outRec1.BottomPt = null;
            outRec2 = this.CreateOutRec();
            outRec2.Pts = join2.OutPt2;
            this.UpdateOutPtIdxs(outRec2);
            if (this.Poly2ContainsPoly1(outRec2.Pts, outRec1.Pts)) {
              outRec2.IsHole = !outRec1.IsHole;
              outRec2.FirstLeft = outRec1;
              if (this.m_UsingPolyTree)
                this.FixupFirstLefts2(outRec2, outRec1);
              if ((outRec2.IsHole ^ this.ReverseSolution) == this.Area$1(outRec2) > 0)
                this.ReversePolyPtLinks(outRec2.Pts);
            } else if (this.Poly2ContainsPoly1(outRec1.Pts, outRec2.Pts)) {
              outRec2.IsHole = outRec1.IsHole;
              outRec1.IsHole = !outRec2.IsHole;
              outRec2.FirstLeft = outRec1.FirstLeft;
              outRec1.FirstLeft = outRec2;
              if (this.m_UsingPolyTree)
                this.FixupFirstLefts2(outRec1, outRec2);
              if ((outRec1.IsHole ^ this.ReverseSolution) == this.Area$1(outRec1) > 0)
                this.ReversePolyPtLinks(outRec1.Pts);
            } else {
              outRec2.IsHole = outRec1.IsHole;
              outRec2.FirstLeft = outRec1.FirstLeft;
              if (this.m_UsingPolyTree)
                this.FixupFirstLefts1(outRec1, outRec2);
            }
          } else {
            outRec2.Pts = null;
            outRec2.BottomPt = null;
            outRec2.Idx = outRec1.Idx;
            outRec1.IsHole = holeStateRec.IsHole;
            if (holeStateRec === outRec2)
              outRec1.FirstLeft = outRec2.FirstLeft;
            outRec2.FirstLeft = outRec1;
            if (this.m_UsingPolyTree)
              this.FixupFirstLefts3(outRec2, outRec1);
          }
        }
      };
      ClipperLib2.Clipper.prototype.UpdateOutPtIdxs = function(outrec) {
        var op = outrec.Pts;
        do {
          op.Idx = outrec.Idx;
          op = op.Prev;
        } while (op !== outrec.Pts);
      };
      ClipperLib2.Clipper.prototype.DoSimplePolygons = function() {
        var i = 0;
        while (i < this.m_PolyOuts.length) {
          var outrec = this.m_PolyOuts[i++];
          var op = outrec.Pts;
          if (op === null || outrec.IsOpen)
            continue;
          do {
            var op2 = op.Next;
            while (op2 !== outrec.Pts) {
              if (ClipperLib2.IntPoint.op_Equality(op.Pt, op2.Pt) && op2.Next !== op && op2.Prev !== op) {
                var op3 = op.Prev;
                var op4 = op2.Prev;
                op.Prev = op4;
                op4.Next = op;
                op2.Prev = op3;
                op3.Next = op2;
                outrec.Pts = op;
                var outrec2 = this.CreateOutRec();
                outrec2.Pts = op2;
                this.UpdateOutPtIdxs(outrec2);
                if (this.Poly2ContainsPoly1(outrec2.Pts, outrec.Pts)) {
                  outrec2.IsHole = !outrec.IsHole;
                  outrec2.FirstLeft = outrec;
                  if (this.m_UsingPolyTree) this.FixupFirstLefts2(outrec2, outrec);
                } else if (this.Poly2ContainsPoly1(outrec.Pts, outrec2.Pts)) {
                  outrec2.IsHole = outrec.IsHole;
                  outrec.IsHole = !outrec2.IsHole;
                  outrec2.FirstLeft = outrec.FirstLeft;
                  outrec.FirstLeft = outrec2;
                  if (this.m_UsingPolyTree) this.FixupFirstLefts2(outrec, outrec2);
                } else {
                  outrec2.IsHole = outrec.IsHole;
                  outrec2.FirstLeft = outrec.FirstLeft;
                  if (this.m_UsingPolyTree) this.FixupFirstLefts1(outrec, outrec2);
                }
                op2 = op;
              }
              op2 = op2.Next;
            }
            op = op.Next;
          } while (op !== outrec.Pts);
        }
      };
      ClipperLib2.Clipper.Area = function(poly) {
        if (!Array.isArray(poly))
          return 0;
        var cnt = poly.length;
        if (cnt < 3)
          return 0;
        var a = 0;
        for (var i = 0, j = cnt - 1; i < cnt; ++i) {
          a += (poly[j].X + poly[i].X) * (poly[j].Y - poly[i].Y);
          j = i;
        }
        return -a * 0.5;
      };
      ClipperLib2.Clipper.prototype.Area = function(op) {
        var opFirst = op;
        if (op === null) return 0;
        var a = 0;
        do {
          a = a + (op.Prev.Pt.X + op.Pt.X) * (op.Prev.Pt.Y - op.Pt.Y);
          op = op.Next;
        } while (op !== opFirst);
        return a * 0.5;
      };
      ClipperLib2.Clipper.prototype.Area$1 = function(outRec) {
        return this.Area(outRec.Pts);
      };
      ClipperLib2.Clipper.SimplifyPolygon = function(poly, fillType) {
        var result = new Array();
        var c = new ClipperLib2.Clipper(0);
        c.StrictlySimple = true;
        c.AddPath(poly, ClipperLib2.PolyType.ptSubject, true);
        c.Execute(ClipperLib2.ClipType.ctUnion, result, fillType, fillType);
        return result;
      };
      ClipperLib2.Clipper.SimplifyPolygons = function(polys, fillType) {
        if (typeof fillType === "undefined") fillType = ClipperLib2.PolyFillType.pftEvenOdd;
        var result = new Array();
        var c = new ClipperLib2.Clipper(0);
        c.StrictlySimple = true;
        c.AddPaths(polys, ClipperLib2.PolyType.ptSubject, true);
        c.Execute(ClipperLib2.ClipType.ctUnion, result, fillType, fillType);
        return result;
      };
      ClipperLib2.Clipper.DistanceSqrd = function(pt1, pt2) {
        var dx = pt1.X - pt2.X;
        var dy = pt1.Y - pt2.Y;
        return dx * dx + dy * dy;
      };
      ClipperLib2.Clipper.DistanceFromLineSqrd = function(pt, ln1, ln2) {
        var A = ln1.Y - ln2.Y;
        var B = ln2.X - ln1.X;
        var C = A * ln1.X + B * ln1.Y;
        C = A * pt.X + B * pt.Y - C;
        return C * C / (A * A + B * B);
      };
      ClipperLib2.Clipper.SlopesNearCollinear = function(pt1, pt2, pt3, distSqrd) {
        if (Math.abs(pt1.X - pt2.X) > Math.abs(pt1.Y - pt2.Y)) {
          if (pt1.X > pt2.X === pt1.X < pt3.X)
            return ClipperLib2.Clipper.DistanceFromLineSqrd(pt1, pt2, pt3) < distSqrd;
          else if (pt2.X > pt1.X === pt2.X < pt3.X)
            return ClipperLib2.Clipper.DistanceFromLineSqrd(pt2, pt1, pt3) < distSqrd;
          else
            return ClipperLib2.Clipper.DistanceFromLineSqrd(pt3, pt1, pt2) < distSqrd;
        } else {
          if (pt1.Y > pt2.Y === pt1.Y < pt3.Y)
            return ClipperLib2.Clipper.DistanceFromLineSqrd(pt1, pt2, pt3) < distSqrd;
          else if (pt2.Y > pt1.Y === pt2.Y < pt3.Y)
            return ClipperLib2.Clipper.DistanceFromLineSqrd(pt2, pt1, pt3) < distSqrd;
          else
            return ClipperLib2.Clipper.DistanceFromLineSqrd(pt3, pt1, pt2) < distSqrd;
        }
      };
      ClipperLib2.Clipper.PointsAreClose = function(pt1, pt2, distSqrd) {
        var dx = pt1.X - pt2.X;
        var dy = pt1.Y - pt2.Y;
        return dx * dx + dy * dy <= distSqrd;
      };
      ClipperLib2.Clipper.ExcludeOp = function(op) {
        var result = op.Prev;
        result.Next = op.Next;
        op.Next.Prev = result;
        result.Idx = 0;
        return result;
      };
      ClipperLib2.Clipper.CleanPolygon = function(path, distance) {
        if (typeof distance === "undefined") distance = 1.415;
        var cnt = path.length;
        if (cnt === 0)
          return new Array();
        var outPts = new Array(cnt);
        for (var i = 0; i < cnt; ++i)
          outPts[i] = new ClipperLib2.OutPt();
        for (var i = 0; i < cnt; ++i) {
          outPts[i].Pt = path[i];
          outPts[i].Next = outPts[(i + 1) % cnt];
          outPts[i].Next.Prev = outPts[i];
          outPts[i].Idx = 0;
        }
        var distSqrd = distance * distance;
        var op = outPts[0];
        while (op.Idx === 0 && op.Next !== op.Prev) {
          if (ClipperLib2.Clipper.PointsAreClose(op.Pt, op.Prev.Pt, distSqrd)) {
            op = ClipperLib2.Clipper.ExcludeOp(op);
            cnt--;
          } else if (ClipperLib2.Clipper.PointsAreClose(op.Prev.Pt, op.Next.Pt, distSqrd)) {
            ClipperLib2.Clipper.ExcludeOp(op.Next);
            op = ClipperLib2.Clipper.ExcludeOp(op);
            cnt -= 2;
          } else if (ClipperLib2.Clipper.SlopesNearCollinear(op.Prev.Pt, op.Pt, op.Next.Pt, distSqrd)) {
            op = ClipperLib2.Clipper.ExcludeOp(op);
            cnt--;
          } else {
            op.Idx = 1;
            op = op.Next;
          }
        }
        if (cnt < 3)
          cnt = 0;
        var result = new Array(cnt);
        for (var i = 0; i < cnt; ++i) {
          result[i] = new ClipperLib2.IntPoint1(op.Pt);
          op = op.Next;
        }
        outPts = null;
        return result;
      };
      ClipperLib2.Clipper.CleanPolygons = function(polys, distance) {
        var result = new Array(polys.length);
        for (var i = 0, ilen = polys.length; i < ilen; i++)
          result[i] = ClipperLib2.Clipper.CleanPolygon(polys[i], distance);
        return result;
      };
      ClipperLib2.Clipper.Minkowski = function(pattern, path, IsSum, IsClosed) {
        var delta = IsClosed ? 1 : 0;
        var polyCnt = pattern.length;
        var pathCnt = path.length;
        var result = new Array();
        if (IsSum)
          for (var i = 0; i < pathCnt; i++) {
            var p = new Array(polyCnt);
            for (var j = 0, jlen = pattern.length, ip = pattern[j]; j < jlen; j++, ip = pattern[j])
              p[j] = new ClipperLib2.IntPoint2(path[i].X + ip.X, path[i].Y + ip.Y);
            result.push(p);
          }
        else
          for (var i = 0; i < pathCnt; i++) {
            var p = new Array(polyCnt);
            for (var j = 0, jlen = pattern.length, ip = pattern[j]; j < jlen; j++, ip = pattern[j])
              p[j] = new ClipperLib2.IntPoint2(path[i].X - ip.X, path[i].Y - ip.Y);
            result.push(p);
          }
        var quads = new Array();
        for (var i = 0; i < pathCnt - 1 + delta; i++)
          for (var j = 0; j < polyCnt; j++) {
            var quad = new Array();
            quad.push(result[i % pathCnt][j % polyCnt]);
            quad.push(result[(i + 1) % pathCnt][j % polyCnt]);
            quad.push(result[(i + 1) % pathCnt][(j + 1) % polyCnt]);
            quad.push(result[i % pathCnt][(j + 1) % polyCnt]);
            if (!ClipperLib2.Clipper.Orientation(quad))
              quad.reverse();
            quads.push(quad);
          }
        return quads;
      };
      ClipperLib2.Clipper.MinkowskiSum = function(pattern, path_or_paths, pathIsClosed) {
        if (!(path_or_paths[0] instanceof Array)) {
          var path = path_or_paths;
          var paths = ClipperLib2.Clipper.Minkowski(pattern, path, true, pathIsClosed);
          var c = new ClipperLib2.Clipper();
          c.AddPaths(paths, ClipperLib2.PolyType.ptSubject, true);
          c.Execute(ClipperLib2.ClipType.ctUnion, paths, ClipperLib2.PolyFillType.pftNonZero, ClipperLib2.PolyFillType.pftNonZero);
          return paths;
        } else {
          var paths = path_or_paths;
          var solution = new ClipperLib2.Paths();
          var c = new ClipperLib2.Clipper();
          for (var i = 0; i < paths.length; ++i) {
            var tmp = ClipperLib2.Clipper.Minkowski(pattern, paths[i], true, pathIsClosed);
            c.AddPaths(tmp, ClipperLib2.PolyType.ptSubject, true);
            if (pathIsClosed) {
              var path = ClipperLib2.Clipper.TranslatePath(paths[i], pattern[0]);
              c.AddPath(path, ClipperLib2.PolyType.ptClip, true);
            }
          }
          c.Execute(
            ClipperLib2.ClipType.ctUnion,
            solution,
            ClipperLib2.PolyFillType.pftNonZero,
            ClipperLib2.PolyFillType.pftNonZero
          );
          return solution;
        }
      };
      ClipperLib2.Clipper.TranslatePath = function(path, delta) {
        var outPath = new ClipperLib2.Path();
        for (var i = 0; i < path.length; i++)
          outPath.push(new ClipperLib2.IntPoint2(path[i].X + delta.X, path[i].Y + delta.Y));
        return outPath;
      };
      ClipperLib2.Clipper.MinkowskiDiff = function(poly1, poly2) {
        var paths = ClipperLib2.Clipper.Minkowski(poly1, poly2, false, true);
        var c = new ClipperLib2.Clipper();
        c.AddPaths(paths, ClipperLib2.PolyType.ptSubject, true);
        c.Execute(ClipperLib2.ClipType.ctUnion, paths, ClipperLib2.PolyFillType.pftNonZero, ClipperLib2.PolyFillType.pftNonZero);
        return paths;
      };
      ClipperLib2.Clipper.PolyTreeToPaths = function(polytree) {
        var result = new Array();
        ClipperLib2.Clipper.AddPolyNodeToPaths(polytree, ClipperLib2.Clipper.NodeType.ntAny, result);
        return result;
      };
      ClipperLib2.Clipper.AddPolyNodeToPaths = function(polynode, nt, paths) {
        var match = true;
        switch (nt) {
          case ClipperLib2.Clipper.NodeType.ntOpen:
            return;
          case ClipperLib2.Clipper.NodeType.ntClosed:
            match = !polynode.IsOpen;
            break;
          default:
            break;
        }
        if (polynode.m_polygon.length > 0 && match)
          paths.push(polynode.m_polygon);
        for (var $i3 = 0, $t3 = polynode.Childs(), $l3 = $t3.length, pn = $t3[$i3]; $i3 < $l3; $i3++, pn = $t3[$i3])
          ClipperLib2.Clipper.AddPolyNodeToPaths(pn, nt, paths);
      };
      ClipperLib2.Clipper.OpenPathsFromPolyTree = function(polytree) {
        var result = new ClipperLib2.Paths();
        for (var i = 0, ilen = polytree.ChildCount(); i < ilen; i++)
          if (polytree.Childs()[i].IsOpen)
            result.push(polytree.Childs()[i].m_polygon);
        return result;
      };
      ClipperLib2.Clipper.ClosedPathsFromPolyTree = function(polytree) {
        var result = new ClipperLib2.Paths();
        ClipperLib2.Clipper.AddPolyNodeToPaths(polytree, ClipperLib2.Clipper.NodeType.ntClosed, result);
        return result;
      };
      Inherit(ClipperLib2.Clipper, ClipperLib2.ClipperBase);
      ClipperLib2.Clipper.NodeType = {
        ntAny: 0,
        ntOpen: 1,
        ntClosed: 2
      };
      ClipperLib2.ClipperOffset = function(miterLimit, arcTolerance) {
        if (typeof miterLimit === "undefined") miterLimit = 2;
        if (typeof arcTolerance === "undefined") arcTolerance = ClipperLib2.ClipperOffset.def_arc_tolerance;
        this.m_destPolys = new ClipperLib2.Paths();
        this.m_srcPoly = new ClipperLib2.Path();
        this.m_destPoly = new ClipperLib2.Path();
        this.m_normals = new Array();
        this.m_delta = 0;
        this.m_sinA = 0;
        this.m_sin = 0;
        this.m_cos = 0;
        this.m_miterLim = 0;
        this.m_StepsPerRad = 0;
        this.m_lowest = new ClipperLib2.IntPoint0();
        this.m_polyNodes = new ClipperLib2.PolyNode();
        this.MiterLimit = miterLimit;
        this.ArcTolerance = arcTolerance;
        this.m_lowest.X = -1;
      };
      ClipperLib2.ClipperOffset.two_pi = 6.28318530717959;
      ClipperLib2.ClipperOffset.def_arc_tolerance = 0.25;
      ClipperLib2.ClipperOffset.prototype.Clear = function() {
        ClipperLib2.Clear(this.m_polyNodes.Childs());
        this.m_lowest.X = -1;
      };
      ClipperLib2.ClipperOffset.Round = ClipperLib2.Clipper.Round;
      ClipperLib2.ClipperOffset.prototype.AddPath = function(path, joinType, endType) {
        var highI = path.length - 1;
        if (highI < 0)
          return;
        var newNode = new ClipperLib2.PolyNode();
        newNode.m_jointype = joinType;
        newNode.m_endtype = endType;
        if (endType === ClipperLib2.EndType.etClosedLine || endType === ClipperLib2.EndType.etClosedPolygon)
          while (highI > 0 && ClipperLib2.IntPoint.op_Equality(path[0], path[highI]))
            highI--;
        newNode.m_polygon.push(path[0]);
        var j = 0, k = 0;
        for (var i = 1; i <= highI; i++)
          if (ClipperLib2.IntPoint.op_Inequality(newNode.m_polygon[j], path[i])) {
            j++;
            newNode.m_polygon.push(path[i]);
            if (path[i].Y > newNode.m_polygon[k].Y || path[i].Y === newNode.m_polygon[k].Y && path[i].X < newNode.m_polygon[k].X)
              k = j;
          }
        if (endType === ClipperLib2.EndType.etClosedPolygon && j < 2) return;
        this.m_polyNodes.AddChild(newNode);
        if (endType !== ClipperLib2.EndType.etClosedPolygon)
          return;
        if (this.m_lowest.X < 0)
          this.m_lowest = new ClipperLib2.IntPoint2(this.m_polyNodes.ChildCount() - 1, k);
        else {
          var ip = this.m_polyNodes.Childs()[this.m_lowest.X].m_polygon[this.m_lowest.Y];
          if (newNode.m_polygon[k].Y > ip.Y || newNode.m_polygon[k].Y === ip.Y && newNode.m_polygon[k].X < ip.X)
            this.m_lowest = new ClipperLib2.IntPoint2(this.m_polyNodes.ChildCount() - 1, k);
        }
      };
      ClipperLib2.ClipperOffset.prototype.AddPaths = function(paths, joinType, endType) {
        for (var i = 0, ilen = paths.length; i < ilen; i++)
          this.AddPath(paths[i], joinType, endType);
      };
      ClipperLib2.ClipperOffset.prototype.FixOrientations = function() {
        if (this.m_lowest.X >= 0 && !ClipperLib2.Clipper.Orientation(this.m_polyNodes.Childs()[this.m_lowest.X].m_polygon)) {
          for (var i = 0; i < this.m_polyNodes.ChildCount(); i++) {
            var node = this.m_polyNodes.Childs()[i];
            if (node.m_endtype === ClipperLib2.EndType.etClosedPolygon || node.m_endtype === ClipperLib2.EndType.etClosedLine && ClipperLib2.Clipper.Orientation(node.m_polygon))
              node.m_polygon.reverse();
          }
        } else {
          for (var i = 0; i < this.m_polyNodes.ChildCount(); i++) {
            var node = this.m_polyNodes.Childs()[i];
            if (node.m_endtype === ClipperLib2.EndType.etClosedLine && !ClipperLib2.Clipper.Orientation(node.m_polygon))
              node.m_polygon.reverse();
          }
        }
      };
      ClipperLib2.ClipperOffset.GetUnitNormal = function(pt1, pt2) {
        var dx = pt2.X - pt1.X;
        var dy = pt2.Y - pt1.Y;
        if (dx === 0 && dy === 0)
          return new ClipperLib2.DoublePoint2(0, 0);
        var f = 1 / Math.sqrt(dx * dx + dy * dy);
        dx *= f;
        dy *= f;
        return new ClipperLib2.DoublePoint2(dy, -dx);
      };
      ClipperLib2.ClipperOffset.prototype.DoOffset = function(delta) {
        this.m_destPolys = new Array();
        this.m_delta = delta;
        if (ClipperLib2.ClipperBase.near_zero(delta)) {
          for (var i = 0; i < this.m_polyNodes.ChildCount(); i++) {
            var node = this.m_polyNodes.Childs()[i];
            if (node.m_endtype === ClipperLib2.EndType.etClosedPolygon)
              this.m_destPolys.push(node.m_polygon);
          }
          return;
        }
        if (this.MiterLimit > 2)
          this.m_miterLim = 2 / (this.MiterLimit * this.MiterLimit);
        else
          this.m_miterLim = 0.5;
        var y;
        if (this.ArcTolerance <= 0)
          y = ClipperLib2.ClipperOffset.def_arc_tolerance;
        else if (this.ArcTolerance > Math.abs(delta) * ClipperLib2.ClipperOffset.def_arc_tolerance)
          y = Math.abs(delta) * ClipperLib2.ClipperOffset.def_arc_tolerance;
        else
          y = this.ArcTolerance;
        var steps = 3.14159265358979 / Math.acos(1 - y / Math.abs(delta));
        this.m_sin = Math.sin(ClipperLib2.ClipperOffset.two_pi / steps);
        this.m_cos = Math.cos(ClipperLib2.ClipperOffset.two_pi / steps);
        this.m_StepsPerRad = steps / ClipperLib2.ClipperOffset.two_pi;
        if (delta < 0)
          this.m_sin = -this.m_sin;
        for (var i = 0; i < this.m_polyNodes.ChildCount(); i++) {
          var node = this.m_polyNodes.Childs()[i];
          this.m_srcPoly = node.m_polygon;
          var len = this.m_srcPoly.length;
          if (len === 0 || delta <= 0 && (len < 3 || node.m_endtype !== ClipperLib2.EndType.etClosedPolygon))
            continue;
          this.m_destPoly = new Array();
          if (len === 1) {
            if (node.m_jointype === ClipperLib2.JoinType.jtRound) {
              var X2 = 1, Y = 0;
              for (var j = 1; j <= steps; j++) {
                this.m_destPoly.push(new ClipperLib2.IntPoint2(ClipperLib2.ClipperOffset.Round(this.m_srcPoly[0].X + X2 * delta), ClipperLib2.ClipperOffset.Round(this.m_srcPoly[0].Y + Y * delta)));
                var X22 = X2;
                X2 = X2 * this.m_cos - this.m_sin * Y;
                Y = X22 * this.m_sin + Y * this.m_cos;
              }
            } else {
              var X2 = -1, Y = -1;
              for (var j = 0; j < 4; ++j) {
                this.m_destPoly.push(new ClipperLib2.IntPoint2(ClipperLib2.ClipperOffset.Round(this.m_srcPoly[0].X + X2 * delta), ClipperLib2.ClipperOffset.Round(this.m_srcPoly[0].Y + Y * delta)));
                if (X2 < 0)
                  X2 = 1;
                else if (Y < 0)
                  Y = 1;
                else
                  X2 = -1;
              }
            }
            this.m_destPolys.push(this.m_destPoly);
            continue;
          }
          this.m_normals.length = 0;
          for (var j = 0; j < len - 1; j++)
            this.m_normals.push(ClipperLib2.ClipperOffset.GetUnitNormal(this.m_srcPoly[j], this.m_srcPoly[j + 1]));
          if (node.m_endtype === ClipperLib2.EndType.etClosedLine || node.m_endtype === ClipperLib2.EndType.etClosedPolygon)
            this.m_normals.push(ClipperLib2.ClipperOffset.GetUnitNormal(this.m_srcPoly[len - 1], this.m_srcPoly[0]));
          else
            this.m_normals.push(new ClipperLib2.DoublePoint1(this.m_normals[len - 2]));
          if (node.m_endtype === ClipperLib2.EndType.etClosedPolygon) {
            var k = len - 1;
            for (var j = 0; j < len; j++)
              k = this.OffsetPoint(j, k, node.m_jointype);
            this.m_destPolys.push(this.m_destPoly);
          } else if (node.m_endtype === ClipperLib2.EndType.etClosedLine) {
            var k = len - 1;
            for (var j = 0; j < len; j++)
              k = this.OffsetPoint(j, k, node.m_jointype);
            this.m_destPolys.push(this.m_destPoly);
            this.m_destPoly = new Array();
            var n2 = this.m_normals[len - 1];
            for (var j = len - 1; j > 0; j--)
              this.m_normals[j] = new ClipperLib2.DoublePoint2(-this.m_normals[j - 1].X, -this.m_normals[j - 1].Y);
            this.m_normals[0] = new ClipperLib2.DoublePoint2(-n2.X, -n2.Y);
            k = 0;
            for (var j = len - 1; j >= 0; j--)
              k = this.OffsetPoint(j, k, node.m_jointype);
            this.m_destPolys.push(this.m_destPoly);
          } else {
            var k = 0;
            for (var j = 1; j < len - 1; ++j)
              k = this.OffsetPoint(j, k, node.m_jointype);
            var pt1;
            if (node.m_endtype === ClipperLib2.EndType.etOpenButt) {
              var j = len - 1;
              pt1 = new ClipperLib2.IntPoint2(ClipperLib2.ClipperOffset.Round(this.m_srcPoly[j].X + this.m_normals[j].X * delta), ClipperLib2.ClipperOffset.Round(this.m_srcPoly[j].Y + this.m_normals[j].Y * delta));
              this.m_destPoly.push(pt1);
              pt1 = new ClipperLib2.IntPoint2(ClipperLib2.ClipperOffset.Round(this.m_srcPoly[j].X - this.m_normals[j].X * delta), ClipperLib2.ClipperOffset.Round(this.m_srcPoly[j].Y - this.m_normals[j].Y * delta));
              this.m_destPoly.push(pt1);
            } else {
              var j = len - 1;
              k = len - 2;
              this.m_sinA = 0;
              this.m_normals[j] = new ClipperLib2.DoublePoint2(-this.m_normals[j].X, -this.m_normals[j].Y);
              if (node.m_endtype === ClipperLib2.EndType.etOpenSquare)
                this.DoSquare(j, k);
              else
                this.DoRound(j, k);
            }
            for (var j = len - 1; j > 0; j--)
              this.m_normals[j] = new ClipperLib2.DoublePoint2(-this.m_normals[j - 1].X, -this.m_normals[j - 1].Y);
            this.m_normals[0] = new ClipperLib2.DoublePoint2(-this.m_normals[1].X, -this.m_normals[1].Y);
            k = len - 1;
            for (var j = k - 1; j > 0; --j)
              k = this.OffsetPoint(j, k, node.m_jointype);
            if (node.m_endtype === ClipperLib2.EndType.etOpenButt) {
              pt1 = new ClipperLib2.IntPoint2(ClipperLib2.ClipperOffset.Round(this.m_srcPoly[0].X - this.m_normals[0].X * delta), ClipperLib2.ClipperOffset.Round(this.m_srcPoly[0].Y - this.m_normals[0].Y * delta));
              this.m_destPoly.push(pt1);
              pt1 = new ClipperLib2.IntPoint2(ClipperLib2.ClipperOffset.Round(this.m_srcPoly[0].X + this.m_normals[0].X * delta), ClipperLib2.ClipperOffset.Round(this.m_srcPoly[0].Y + this.m_normals[0].Y * delta));
              this.m_destPoly.push(pt1);
            } else {
              k = 1;
              this.m_sinA = 0;
              if (node.m_endtype === ClipperLib2.EndType.etOpenSquare)
                this.DoSquare(0, 1);
              else
                this.DoRound(0, 1);
            }
            this.m_destPolys.push(this.m_destPoly);
          }
        }
      };
      ClipperLib2.ClipperOffset.prototype.Execute = function() {
        var a = arguments, ispolytree = a[0] instanceof ClipperLib2.PolyTree;
        if (!ispolytree) {
          var solution = a[0], delta = a[1];
          ClipperLib2.Clear(solution);
          this.FixOrientations();
          this.DoOffset(delta);
          var clpr = new ClipperLib2.Clipper(0);
          clpr.AddPaths(this.m_destPolys, ClipperLib2.PolyType.ptSubject, true);
          if (delta > 0) {
            clpr.Execute(ClipperLib2.ClipType.ctUnion, solution, ClipperLib2.PolyFillType.pftPositive, ClipperLib2.PolyFillType.pftPositive);
          } else {
            var r = ClipperLib2.Clipper.GetBounds(this.m_destPolys);
            var outer = new ClipperLib2.Path();
            outer.push(new ClipperLib2.IntPoint2(r.left - 10, r.bottom + 10));
            outer.push(new ClipperLib2.IntPoint2(r.right + 10, r.bottom + 10));
            outer.push(new ClipperLib2.IntPoint2(r.right + 10, r.top - 10));
            outer.push(new ClipperLib2.IntPoint2(r.left - 10, r.top - 10));
            clpr.AddPath(outer, ClipperLib2.PolyType.ptSubject, true);
            clpr.ReverseSolution = true;
            clpr.Execute(ClipperLib2.ClipType.ctUnion, solution, ClipperLib2.PolyFillType.pftNegative, ClipperLib2.PolyFillType.pftNegative);
            if (solution.length > 0)
              solution.splice(0, 1);
          }
        } else {
          var solution = a[0], delta = a[1];
          solution.Clear();
          this.FixOrientations();
          this.DoOffset(delta);
          var clpr = new ClipperLib2.Clipper(0);
          clpr.AddPaths(this.m_destPolys, ClipperLib2.PolyType.ptSubject, true);
          if (delta > 0) {
            clpr.Execute(ClipperLib2.ClipType.ctUnion, solution, ClipperLib2.PolyFillType.pftPositive, ClipperLib2.PolyFillType.pftPositive);
          } else {
            var r = ClipperLib2.Clipper.GetBounds(this.m_destPolys);
            var outer = new ClipperLib2.Path();
            outer.push(new ClipperLib2.IntPoint2(r.left - 10, r.bottom + 10));
            outer.push(new ClipperLib2.IntPoint2(r.right + 10, r.bottom + 10));
            outer.push(new ClipperLib2.IntPoint2(r.right + 10, r.top - 10));
            outer.push(new ClipperLib2.IntPoint2(r.left - 10, r.top - 10));
            clpr.AddPath(outer, ClipperLib2.PolyType.ptSubject, true);
            clpr.ReverseSolution = true;
            clpr.Execute(ClipperLib2.ClipType.ctUnion, solution, ClipperLib2.PolyFillType.pftNegative, ClipperLib2.PolyFillType.pftNegative);
            if (solution.ChildCount() === 1 && solution.Childs()[0].ChildCount() > 0) {
              var outerNode = solution.Childs()[0];
              solution.Childs()[0] = outerNode.Childs()[0];
              solution.Childs()[0].m_Parent = solution;
              for (var i = 1; i < outerNode.ChildCount(); i++)
                solution.AddChild(outerNode.Childs()[i]);
            } else
              solution.Clear();
          }
        }
      };
      ClipperLib2.ClipperOffset.prototype.OffsetPoint = function(j, k, jointype) {
        this.m_sinA = this.m_normals[k].X * this.m_normals[j].Y - this.m_normals[j].X * this.m_normals[k].Y;
        if (Math.abs(this.m_sinA * this.m_delta) < 1) {
          var cosA = this.m_normals[k].X * this.m_normals[j].X + this.m_normals[j].Y * this.m_normals[k].Y;
          if (cosA > 0) {
            this.m_destPoly.push(new ClipperLib2.IntPoint2(
              ClipperLib2.ClipperOffset.Round(this.m_srcPoly[j].X + this.m_normals[k].X * this.m_delta),
              ClipperLib2.ClipperOffset.Round(this.m_srcPoly[j].Y + this.m_normals[k].Y * this.m_delta)
            ));
            return k;
          }
        } else if (this.m_sinA > 1)
          this.m_sinA = 1;
        else if (this.m_sinA < -1)
          this.m_sinA = -1;
        if (this.m_sinA * this.m_delta < 0) {
          this.m_destPoly.push(new ClipperLib2.IntPoint2(
            ClipperLib2.ClipperOffset.Round(this.m_srcPoly[j].X + this.m_normals[k].X * this.m_delta),
            ClipperLib2.ClipperOffset.Round(this.m_srcPoly[j].Y + this.m_normals[k].Y * this.m_delta)
          ));
          this.m_destPoly.push(new ClipperLib2.IntPoint1(this.m_srcPoly[j]));
          this.m_destPoly.push(new ClipperLib2.IntPoint2(
            ClipperLib2.ClipperOffset.Round(this.m_srcPoly[j].X + this.m_normals[j].X * this.m_delta),
            ClipperLib2.ClipperOffset.Round(this.m_srcPoly[j].Y + this.m_normals[j].Y * this.m_delta)
          ));
        } else
          switch (jointype) {
            case ClipperLib2.JoinType.jtMiter: {
              var r = 1 + (this.m_normals[j].X * this.m_normals[k].X + this.m_normals[j].Y * this.m_normals[k].Y);
              if (r >= this.m_miterLim)
                this.DoMiter(j, k, r);
              else
                this.DoSquare(j, k);
              break;
            }
            case ClipperLib2.JoinType.jtSquare:
              this.DoSquare(j, k);
              break;
            case ClipperLib2.JoinType.jtRound:
              this.DoRound(j, k);
              break;
          }
        k = j;
        return k;
      };
      ClipperLib2.ClipperOffset.prototype.DoSquare = function(j, k) {
        var dx = Math.tan(Math.atan2(
          this.m_sinA,
          this.m_normals[k].X * this.m_normals[j].X + this.m_normals[k].Y * this.m_normals[j].Y
        ) / 4);
        this.m_destPoly.push(new ClipperLib2.IntPoint2(
          ClipperLib2.ClipperOffset.Round(this.m_srcPoly[j].X + this.m_delta * (this.m_normals[k].X - this.m_normals[k].Y * dx)),
          ClipperLib2.ClipperOffset.Round(this.m_srcPoly[j].Y + this.m_delta * (this.m_normals[k].Y + this.m_normals[k].X * dx))
        ));
        this.m_destPoly.push(new ClipperLib2.IntPoint2(
          ClipperLib2.ClipperOffset.Round(this.m_srcPoly[j].X + this.m_delta * (this.m_normals[j].X + this.m_normals[j].Y * dx)),
          ClipperLib2.ClipperOffset.Round(this.m_srcPoly[j].Y + this.m_delta * (this.m_normals[j].Y - this.m_normals[j].X * dx))
        ));
      };
      ClipperLib2.ClipperOffset.prototype.DoMiter = function(j, k, r) {
        var q = this.m_delta / r;
        this.m_destPoly.push(new ClipperLib2.IntPoint2(
          ClipperLib2.ClipperOffset.Round(this.m_srcPoly[j].X + (this.m_normals[k].X + this.m_normals[j].X) * q),
          ClipperLib2.ClipperOffset.Round(this.m_srcPoly[j].Y + (this.m_normals[k].Y + this.m_normals[j].Y) * q)
        ));
      };
      ClipperLib2.ClipperOffset.prototype.DoRound = function(j, k) {
        var a = Math.atan2(
          this.m_sinA,
          this.m_normals[k].X * this.m_normals[j].X + this.m_normals[k].Y * this.m_normals[j].Y
        );
        var steps = Math.max(ClipperLib2.Cast_Int32(ClipperLib2.ClipperOffset.Round(this.m_StepsPerRad * Math.abs(a))), 1);
        var X2 = this.m_normals[k].X, Y = this.m_normals[k].Y, X22;
        for (var i = 0; i < steps; ++i) {
          this.m_destPoly.push(new ClipperLib2.IntPoint2(
            ClipperLib2.ClipperOffset.Round(this.m_srcPoly[j].X + X2 * this.m_delta),
            ClipperLib2.ClipperOffset.Round(this.m_srcPoly[j].Y + Y * this.m_delta)
          ));
          X22 = X2;
          X2 = X2 * this.m_cos - this.m_sin * Y;
          Y = X22 * this.m_sin + Y * this.m_cos;
        }
        this.m_destPoly.push(new ClipperLib2.IntPoint2(
          ClipperLib2.ClipperOffset.Round(this.m_srcPoly[j].X + this.m_normals[j].X * this.m_delta),
          ClipperLib2.ClipperOffset.Round(this.m_srcPoly[j].Y + this.m_normals[j].Y * this.m_delta)
        ));
      };
      ClipperLib2.Error = function(message) {
        try {
          throw new Error(message);
        } catch (err) {
          alert(err.message);
        }
      };
      ClipperLib2.JS = {};
      ClipperLib2.JS.AreaOfPolygon = function(poly, scale) {
        if (!scale) scale = 1;
        return ClipperLib2.Clipper.Area(poly) / (scale * scale);
      };
      ClipperLib2.JS.AreaOfPolygons = function(poly, scale) {
        if (!scale) scale = 1;
        var area = 0;
        for (var i = 0; i < poly.length; i++) {
          area += ClipperLib2.Clipper.Area(poly[i]);
        }
        return area / (scale * scale);
      };
      ClipperLib2.JS.BoundsOfPath = function(path, scale) {
        return ClipperLib2.JS.BoundsOfPaths([path], scale);
      };
      ClipperLib2.JS.BoundsOfPaths = function(paths, scale) {
        if (!scale) scale = 1;
        var bounds = ClipperLib2.Clipper.GetBounds(paths);
        bounds.left /= scale;
        bounds.bottom /= scale;
        bounds.right /= scale;
        bounds.top /= scale;
        return bounds;
      };
      ClipperLib2.JS.Clean = function(polygon, delta) {
        if (!(polygon instanceof Array)) return [];
        var isPolygons = polygon[0] instanceof Array;
        var polygon = ClipperLib2.JS.Clone(polygon);
        if (typeof delta !== "number" || delta === null) {
          ClipperLib2.Error("Delta is not a number in Clean().");
          return polygon;
        }
        if (polygon.length === 0 || polygon.length === 1 && polygon[0].length === 0 || delta < 0) return polygon;
        if (!isPolygons) polygon = [polygon];
        var k_length = polygon.length;
        var len, poly, result, d, p, j, i;
        var results = [];
        for (var k = 0; k < k_length; k++) {
          poly = polygon[k];
          len = poly.length;
          if (len === 0) continue;
          else if (len < 3) {
            result = poly;
            results.push(result);
            continue;
          }
          result = poly;
          d = delta * delta;
          p = poly[0];
          j = 1;
          for (i = 1; i < len; i++) {
            if ((poly[i].X - p.X) * (poly[i].X - p.X) + (poly[i].Y - p.Y) * (poly[i].Y - p.Y) <= d)
              continue;
            result[j] = poly[i];
            p = poly[i];
            j++;
          }
          p = poly[j - 1];
          if ((poly[0].X - p.X) * (poly[0].X - p.X) + (poly[0].Y - p.Y) * (poly[0].Y - p.Y) <= d)
            j--;
          if (j < len)
            result.splice(j, len - j);
          if (result.length) results.push(result);
        }
        if (!isPolygons && results.length) results = results[0];
        else if (!isPolygons && results.length === 0) results = [];
        else if (isPolygons && results.length === 0) results = [
          []
        ];
        return results;
      };
      ClipperLib2.JS.Clone = function(polygon) {
        if (!(polygon instanceof Array)) return [];
        if (polygon.length === 0) return [];
        else if (polygon.length === 1 && polygon[0].length === 0) return [
          []
        ];
        var isPolygons = polygon[0] instanceof Array;
        if (!isPolygons) polygon = [polygon];
        var len = polygon.length, plen, i, j, result;
        var results = new Array(len);
        for (i = 0; i < len; i++) {
          plen = polygon[i].length;
          result = new Array(plen);
          for (j = 0; j < plen; j++) {
            result[j] = {
              X: polygon[i][j].X,
              Y: polygon[i][j].Y
            };
          }
          results[i] = result;
        }
        if (!isPolygons) results = results[0];
        return results;
      };
      ClipperLib2.JS.Lighten = function(polygon, tolerance) {
        if (!(polygon instanceof Array)) return [];
        if (typeof tolerance !== "number" || tolerance === null) {
          ClipperLib2.Error("Tolerance is not a number in Lighten().");
          return ClipperLib2.JS.Clone(polygon);
        }
        if (polygon.length === 0 || polygon.length === 1 && polygon[0].length === 0 || tolerance < 0) {
          return ClipperLib2.JS.Clone(polygon);
        }
        var isPolygons = polygon[0] instanceof Array;
        if (!isPolygons) polygon = [polygon];
        var i, j, poly, k, poly2, plen, A, B, P, d, rem, addlast;
        var bxax, byay, l, ax, ay;
        var len = polygon.length;
        var toleranceSq = tolerance * tolerance;
        var results = [];
        for (i = 0; i < len; i++) {
          poly = polygon[i];
          plen = poly.length;
          if (plen === 0) continue;
          for (k = 0; k < 1e6; k++) {
            poly2 = [];
            plen = poly.length;
            if (poly[plen - 1].X !== poly[0].X || poly[plen - 1].Y !== poly[0].Y) {
              addlast = 1;
              poly.push(
                {
                  X: poly[0].X,
                  Y: poly[0].Y
                }
              );
              plen = poly.length;
            } else addlast = 0;
            rem = [];
            for (j = 0; j < plen - 2; j++) {
              A = poly[j];
              P = poly[j + 1];
              B = poly[j + 2];
              ax = A.X;
              ay = A.Y;
              bxax = B.X - ax;
              byay = B.Y - ay;
              if (bxax !== 0 || byay !== 0) {
                l = ((P.X - ax) * bxax + (P.Y - ay) * byay) / (bxax * bxax + byay * byay);
                if (l > 1) {
                  ax = B.X;
                  ay = B.Y;
                } else if (l > 0) {
                  ax += bxax * l;
                  ay += byay * l;
                }
              }
              bxax = P.X - ax;
              byay = P.Y - ay;
              d = bxax * bxax + byay * byay;
              if (d <= toleranceSq) {
                rem[j + 1] = 1;
                j++;
              }
            }
            poly2.push(
              {
                X: poly[0].X,
                Y: poly[0].Y
              }
            );
            for (j = 1; j < plen - 1; j++)
              if (!rem[j]) poly2.push(
                {
                  X: poly[j].X,
                  Y: poly[j].Y
                }
              );
            poly2.push(
              {
                X: poly[plen - 1].X,
                Y: poly[plen - 1].Y
              }
            );
            if (addlast) poly.pop();
            if (!rem.length) break;
            else poly = poly2;
          }
          plen = poly2.length;
          if (poly2[plen - 1].X === poly2[0].X && poly2[plen - 1].Y === poly2[0].Y) {
            poly2.pop();
          }
          if (poly2.length > 2)
            results.push(poly2);
        }
        if (!isPolygons) {
          results = results[0];
        }
        if (typeof results === "undefined") {
          results = [];
        }
        return results;
      };
      ClipperLib2.JS.PerimeterOfPath = function(path, closed, scale) {
        if (typeof path === "undefined") return 0;
        var sqrt = Math.sqrt;
        var perimeter = 0;
        var p1, p2, p1x = 0, p1y = 0, p2x = 0, p2y = 0;
        var j = path.length;
        if (j < 2) return 0;
        if (closed) {
          path[j] = path[0];
          j++;
        }
        while (--j) {
          p1 = path[j];
          p1x = p1.X;
          p1y = p1.Y;
          p2 = path[j - 1];
          p2x = p2.X;
          p2y = p2.Y;
          perimeter += sqrt((p1x - p2x) * (p1x - p2x) + (p1y - p2y) * (p1y - p2y));
        }
        if (closed) path.pop();
        return perimeter / scale;
      };
      ClipperLib2.JS.PerimeterOfPaths = function(paths, closed, scale) {
        if (!scale) scale = 1;
        var perimeter = 0;
        for (var i = 0; i < paths.length; i++) {
          perimeter += ClipperLib2.JS.PerimeterOfPath(paths[i], closed, scale);
        }
        return perimeter;
      };
      ClipperLib2.JS.ScaleDownPath = function(path, scale) {
        var i, p;
        if (!scale) scale = 1;
        i = path.length;
        while (i--) {
          p = path[i];
          p.X = p.X / scale;
          p.Y = p.Y / scale;
        }
      };
      ClipperLib2.JS.ScaleDownPaths = function(paths, scale) {
        var i, j, p;
        if (!scale) scale = 1;
        i = paths.length;
        while (i--) {
          j = paths[i].length;
          while (j--) {
            p = paths[i][j];
            p.X = p.X / scale;
            p.Y = p.Y / scale;
          }
        }
      };
      ClipperLib2.JS.ScaleUpPath = function(path, scale) {
        var i, p, round = Math.round;
        if (!scale) scale = 1;
        i = path.length;
        while (i--) {
          p = path[i];
          p.X = round(p.X * scale);
          p.Y = round(p.Y * scale);
        }
      };
      ClipperLib2.JS.ScaleUpPaths = function(paths, scale) {
        var i, j, p, round = Math.round;
        if (!scale) scale = 1;
        i = paths.length;
        while (i--) {
          j = paths[i].length;
          while (j--) {
            p = paths[i][j];
            p.X = round(p.X * scale);
            p.Y = round(p.Y * scale);
          }
        }
      };
      ClipperLib2.ExPolygons = function() {
        return [];
      };
      ClipperLib2.ExPolygon = function() {
        this.outer = null;
        this.holes = null;
      };
      ClipperLib2.JS.AddOuterPolyNodeToExPolygons = function(polynode, expolygons) {
        var ep = new ClipperLib2.ExPolygon();
        ep.outer = polynode.Contour();
        var childs = polynode.Childs();
        var ilen = childs.length;
        ep.holes = new Array(ilen);
        var node, n2, i, j, childs2, jlen;
        for (i = 0; i < ilen; i++) {
          node = childs[i];
          ep.holes[i] = node.Contour();
          for (j = 0, childs2 = node.Childs(), jlen = childs2.length; j < jlen; j++) {
            n2 = childs2[j];
            ClipperLib2.JS.AddOuterPolyNodeToExPolygons(n2, expolygons);
          }
        }
        expolygons.push(ep);
      };
      ClipperLib2.JS.ExPolygonsToPaths = function(expolygons) {
        var a, i, alen, ilen;
        var paths = new ClipperLib2.Paths();
        for (a = 0, alen = expolygons.length; a < alen; a++) {
          paths.push(expolygons[a].outer);
          for (i = 0, ilen = expolygons[a].holes.length; i < ilen; i++) {
            paths.push(expolygons[a].holes[i]);
          }
        }
        return paths;
      };
      ClipperLib2.JS.PolyTreeToExPolygons = function(polytree) {
        var expolygons = new ClipperLib2.ExPolygons();
        var node, i, childs, ilen;
        for (i = 0, childs = polytree.Childs(), ilen = childs.length; i < ilen; i++) {
          node = childs[i];
          ClipperLib2.JS.AddOuterPolyNodeToExPolygons(node, expolygons);
        }
        return expolygons;
      };
    })();
  }
});

// packages/lang/dist/node/fonts.js
import { readFileSync } from "node:fs";
import { join } from "node:path";

// node_modules/unicode-trie/lib/zlib/node.js
import { deflateRawSync, inflateRawSync } from "node:zlib";

// node_modules/unicode-trie/swap.js
var isBigEndian = new Uint8Array(new Uint32Array([305419896]).buffer)[0] === 18;
var swap = (b, n2, m) => {
  let i = b[n2];
  b[n2] = b[m];
  b[m] = i;
};
var swap32 = (array) => {
  const len = array.length;
  for (let i = 0; i < len; i += 4) {
    swap(array, i, i + 3);
    swap(array, i + 1, i + 2);
  }
};
var swap32LE = (array) => {
  if (isBigEndian) {
    swap32(array);
  }
};

// node_modules/unicode-trie/index.js
var SHIFT_1 = 6 + 5;
var SHIFT_2 = 5;
var SHIFT_1_2 = SHIFT_1 - SHIFT_2;
var OMITTED_BMP_INDEX_1_LENGTH = 65536 >> SHIFT_1;
var INDEX_2_BLOCK_LENGTH = 1 << SHIFT_1_2;
var INDEX_2_MASK = INDEX_2_BLOCK_LENGTH - 1;
var INDEX_SHIFT = 2;
var DATA_BLOCK_LENGTH = 1 << SHIFT_2;
var DATA_MASK = DATA_BLOCK_LENGTH - 1;
var LSCP_INDEX_2_OFFSET = 65536 >> SHIFT_2;
var LSCP_INDEX_2_LENGTH = 1024 >> SHIFT_2;
var INDEX_2_BMP_LENGTH = LSCP_INDEX_2_OFFSET + LSCP_INDEX_2_LENGTH;
var UTF8_2B_INDEX_2_OFFSET = INDEX_2_BMP_LENGTH;
var UTF8_2B_INDEX_2_LENGTH = 2048 >> 6;
var INDEX_1_OFFSET = UTF8_2B_INDEX_2_OFFSET + UTF8_2B_INDEX_2_LENGTH;
var DATA_GRANULARITY = 1 << INDEX_SHIFT;
var UnicodeTrie = class {
  constructor(data) {
    const isBuffer = typeof data.readUInt32BE === "function" && typeof data.slice === "function";
    if (isBuffer || data instanceof Uint8Array) {
      let uncompressedLength;
      if (isBuffer) {
        this.highStart = data.readUInt32LE(0);
        this.errorValue = data.readUInt32LE(4);
        uncompressedLength = data.readUInt32LE(8);
        data = data.slice(12);
      } else {
        const view = new DataView(data.buffer);
        this.highStart = view.getUint32(0, true);
        this.errorValue = view.getUint32(4, true);
        uncompressedLength = view.getUint32(8, true);
        data = data.subarray(12);
      }
      data = inflateRawSync(data);
      swap32LE(data);
      this.data = new Uint32Array(data.buffer, data.byteOffset, data.byteLength / 4);
    } else {
      ({ data: this.data, highStart: this.highStart, errorValue: this.errorValue } = data);
    }
  }
  get(codePoint) {
    let index;
    if (codePoint < 0 || codePoint > 1114111) {
      return this.errorValue;
    }
    if (codePoint < 55296 || codePoint > 56319 && codePoint <= 65535) {
      index = (this.data[codePoint >> SHIFT_2] << INDEX_SHIFT) + (codePoint & DATA_MASK);
      return this.data[index];
    }
    if (codePoint <= 65535) {
      index = (this.data[LSCP_INDEX_2_OFFSET + (codePoint - 55296 >> SHIFT_2)] << INDEX_SHIFT) + (codePoint & DATA_MASK);
      return this.data[index];
    }
    if (codePoint < this.highStart) {
      index = this.data[INDEX_1_OFFSET - OMITTED_BMP_INDEX_1_LENGTH + (codePoint >> SHIFT_1)];
      index = this.data[index + (codePoint >> SHIFT_2 & INDEX_2_MASK)];
      index = (index << INDEX_SHIFT) + (codePoint & DATA_MASK);
      return this.data[index];
    }
    return this.data[this.data.length - DATA_GRANULARITY];
  }
};

// node_modules/unicode-properties/data.js
var data_default = {
  categories: ["Cc", "Zs", "Po", "Sc", "Ps", "Pe", "Sm", "Pd", "Nd", "Lu", "Sk", "Pc", "Ll", "So", "Lo", "Pi", "Cf", "No", "Pf", "Lt", "Lm", "Mn", "Me", "Mc", "Nl", "Zl", "Zp", "Cs", "Co", "Cn"],
  combiningClasses: ["Not_Reordered", "Above", "Above_Right", "Below", "Attached_Above_Right", "Attached_Below", "Overlay", "Iota_Subscript", "Double_Below", "Double_Above", "Below_Right", "Above_Left", "CCC10", "CCC11", "CCC12", "CCC13", "CCC14", "CCC15", "CCC16", "CCC17", "CCC18", "CCC19", "CCC20", "CCC21", "CCC22", "CCC23", "CCC24", "CCC25", "CCC30", "CCC31", "CCC32", "CCC27", "CCC28", "CCC29", "CCC33", "CCC34", "CCC35", "CCC36", "Nukta", "Virama", "CCC84", "CCC91", "CCC103", "CCC107", "CCC118", "CCC122", "CCC129", "CCC130", "CCC132", "Attached_Above", "Below_Left", "Left", "Kana_Voicing", "CCC26", "Right"],
  scripts: ["Common", "Latin", "Bopomofo", "Inherited", "Greek", "Coptic", "Cyrillic", "Armenian", "Hebrew", "Arabic", "Syriac", "Thaana", "Nko", "Samaritan", "Mandaic", "Devanagari", "Bengali", "Gurmukhi", "Gujarati", "Oriya", "Tamil", "Telugu", "Kannada", "Malayalam", "Sinhala", "Thai", "Lao", "Tibetan", "Myanmar", "Georgian", "Hangul", "Ethiopic", "Cherokee", "Canadian_Aboriginal", "Ogham", "Runic", "Tagalog", "Hanunoo", "Buhid", "Tagbanwa", "Khmer", "Mongolian", "Limbu", "Tai_Le", "New_Tai_Lue", "Buginese", "Tai_Tham", "Balinese", "Sundanese", "Batak", "Lepcha", "Ol_Chiki", "Braille", "Glagolitic", "Tifinagh", "Han", "Hiragana", "Katakana", "Yi", "Lisu", "Vai", "Bamum", "Syloti_Nagri", "Phags_Pa", "Saurashtra", "Kayah_Li", "Rejang", "Javanese", "Cham", "Tai_Viet", "Meetei_Mayek", "null", "Linear_B", "Lycian", "Carian", "Old_Italic", "Gothic", "Old_Permic", "Ugaritic", "Old_Persian", "Deseret", "Shavian", "Osmanya", "Osage", "Elbasan", "Caucasian_Albanian", "Linear_A", "Cypriot", "Imperial_Aramaic", "Palmyrene", "Nabataean", "Hatran", "Phoenician", "Lydian", "Meroitic_Hieroglyphs", "Meroitic_Cursive", "Kharoshthi", "Old_South_Arabian", "Old_North_Arabian", "Manichaean", "Avestan", "Inscriptional_Parthian", "Inscriptional_Pahlavi", "Psalter_Pahlavi", "Old_Turkic", "Old_Hungarian", "Hanifi_Rohingya", "Old_Sogdian", "Sogdian", "Elymaic", "Brahmi", "Kaithi", "Sora_Sompeng", "Chakma", "Mahajani", "Sharada", "Khojki", "Multani", "Khudawadi", "Grantha", "Newa", "Tirhuta", "Siddham", "Modi", "Takri", "Ahom", "Dogra", "Warang_Citi", "Nandinagari", "Zanabazar_Square", "Soyombo", "Pau_Cin_Hau", "Bhaiksuki", "Marchen", "Masaram_Gondi", "Gunjala_Gondi", "Makasar", "Cuneiform", "Egyptian_Hieroglyphs", "Anatolian_Hieroglyphs", "Mro", "Bassa_Vah", "Pahawh_Hmong", "Medefaidrin", "Miao", "Tangut", "Nushu", "Duployan", "SignWriting", "Nyiakeng_Puachue_Hmong", "Wancho", "Mende_Kikakui", "Adlam", "Unknown"],
  eaw: ["N", "Na", "A", "W", "H", "F"]
};

// node_modules/unicode-properties/data.base64.trie.js
var data_base64_trie_default = "AAARAAAAAABwfgEA7Z0NnCR3Wed/9V7dVd1d3TO9u8hxqd0QM4sJbFiQRYk8ASGrFzDxQDkjWkscnY+Ez7UgJycvVrIi/1MRFBUUTyvgaYVMIogvrUSpDYIor8uCARGpmSUYcYFA9FBQuX91VU9XV1d1V093Tw/nzny+n//78zz/l3r+VdXdVZfIwOUy8CgZeJwMfL8M/JAM/HcZ+DEZ+AkZeIUMvEoGXisDv8Hr/zav/zu8/h/KwJ/IwDtl4H0y8BEZ+KgMhDJwvww8IAP/LANQAF0BLAU4pAC2AqwpwDEFOKEApADfqgDXKcAzFOB7FeAHFOBmBdhQgI4CvFABXqoApxXgZxTgNQrwegV4owLcoQBvVYC3cVmBArxbAd6jAOcU4OMKcF4B/kEBHlSAr3AZkgoYKrCiAg9VgSMq8AgVeLQKfIcMfJMKPEkFvl0FvlMFnqEC36sCP6ACN6vA81Xgx1XgVhX4aRV4tQq8TgU8FfBV4C4V+AMV+FMVeJcKvJfL+DCX8Tdcxqe4jAsq8I8q8BUVkDSgogFNDXiIBhzWgMs14FEa8DgNeKIGfKsGXKcBz9CA79WAmzTguRrwAg14sQb8hAa8Qottf5UG/LIG/HqS/i0NuEsD/kAD3qYB79CAv9SADyXlf60BoQbcrwEPaMA/awB0QNMBQwdWUjw0h0sTjibhVTpwuQ48Pkk/NgmfqAPX6sB36MB3J3yPDjxHB26aExs60NGBFyW8TAd+Sgd+Tgd+WQd+XQd+i9t6O7fzLdzGP9KBMzrwFzpwVgfO6cDHdWArkXefDnxWB/5JB/5NB8QKUK0AjQrQrgAPqwCXVYArK8CxCnCiAlAFOFmJxzbi+grwXyvAjRXgpgrw3Arwggrw4gpwK5f30xXg5yvAr1QArwL4FWCzAvxeBbi7AvxZBXhPBXh/BfirCvCJCvCpCnChAnyhEh9/af4lkydUgUoVaFaBh1SBw1XgsipwZRV4bBW4ugo8pQo8rQo8swo8uwqsV4HnVYEXVoGXVoGXV4FXVoFfqgL/m7f/P1Vgswq8tQq8rQq8owq8pwqcqwIfrwLbVeAzCV+sAl/mcv6tCvx7FVANoGYALQP4OiPOP2wAtgEcNYArDOB4wuNT8WsM4CkG8DQDeKYBPNsA1g3geYmMHzWAlxjATxrAzxrALxrArxnAbxrAmwzgdw2gawCBAbzLAN7P5XyEy/nEBD5THea+JO+CATyYU57lKwYgmUDVBJomcNCM7e1ziQk83ATWTOCYCZxI8UQTuNYEnm4C32kCzzIBxwQ2Ejom8CITcE2AmfF6ezXX8dqEX03Fs7yB6/S5zjdzXV0TCEzgjAn8mQm81wTex+V9wATuNYGPmwMfEHLd93PdD5jAl0zgqyag1YBaDWjX4vjDasBlNeBoDbgq4XgtbpPlm2sXuchFpuFbagP/sWxbLnKRi1zkIhe5yEUu8rXDU2vA02vAM/YR/60GPLsG/EAN2ODXjJ0JvJCfC7+0Ft87fDm/Dn0lvw79pYRfqwG/WQM2a/G9kLfUgD+qAW+vAX9eA/6yBnyoBvx1DdiuAffVgM9G16k14Es14KvR9WwdqNeBdh14WB24rA4crQNX1YHH14Fr6sC1deA76sB314HvrwM31YHn1oEX1IEX14HTdeAVdeBVdeA1Ca+vA2+sD99fu8hFLnKRiyyWO+rA79aB368P7tMviz+pL5d3XuQiFykkfb78viT94TrwsTrwt5nyT6fSV9fi4/tzdeD/1oF/r8efU0eIDaDaGKQn0WgA36jG8YNJu4c1gMMN4GgDuKoBnGgAlJH51Abw9AbwXQ3g+xrADzaA5zaAFzSAFzeA043l+59/tWJe0gTubgL/ysMntICXtIC7W8A/toDHrADOCuDxMOShvQo4q4DHw3AVsNrA9W3g1W3AawMfbgPmAeC6A8DP8vC9BwAcBK44CNzMw00eXojShwC3CgRVAAZABuBGYTX+nDAKt5MwzRETeE7CTSbwRnO0znkTkGqD9JNrwOka8A4eSnXgycl1gSfMl3ckMr8SrcVGHH9qY7jOSxqxTXc3Ru2+yEUucpGL7A3/umQfDG15PMFavv5lX/8tm59pAL/QAH61Eaff0Bjwmw1gswH8XiM+V/izBvCeBnCuAdzbAD7eGJV3np9j/kMD+HwD+FID+GoD0CygYQErFvBQC7jUAh6RjP2jLeCEFc8FWcBJC7jeAp5hAd9jAc+xgA0LuNkCXpAzXy+2JvMyC/gpC/i5nPa/bAG/YgG3WcDtFvAWC/ijpN4ZC/gLCzibavcxC9iygL+3gC9YwL9Ea7gJ6E3AagKHmnE9uwlc3gQe1QQe3QS+qQk8qQl8exP4zuZA3vc0Y5wkb6MJ3NwEfrQJvKgJuE3gFc1yc/mqnHqvbQK/0QR+K6fsribwB02g2wTe3gT+nNf5QBM41wQ+3gS2msDfN4EHuC3/nJybyy1AbwFWCzjUAuwWcFlrIPPKFvDYFvD4FnBNC/i2qKwFfHcL+P7WqA0/1AJ+uAU8Pyn78RbwshbwUzl1I36uBbymBbw+KX9jC/jtFvA7LeAPW8DbW8A7W8D7kvKPtIBPFMiKuI/r/0ym/Ist4MstQFzJb1NdAeorwIEV4D+vAEdWgEesAFetAI9bAZ64Aly7AnxbQfs0N6wA37UCfN8K8IMrwHNXgB9JtfufK8BLV4CXrwCvXAFeswK8voTc3tiMqXfHCvDWFeBte8yfZGx65wrwvhXgIyvAJ8a0u69kn6flsyvL54sL6ts0fHllPgiru9P/S7XZqawCzVXgISkbHrYKHFkFHrEKPHIV+MZV4FtWgafu0s5JPH0V+K5V4Psy8n9wNebmVeBHVoEfS5X/xCrwiv/g/K8Fy//5Bc33PPmV1fg72EXck3zH+7ZVwF8FNqfgzq+B/v/+6oC3rQLBKvDuPbQ7/b38LB9cjcOPJuEnV4G/WwU+m6QfXAW+kiC1R2Ub7YGslTbw0Jw6l7aBR7SBR7WBx7aBq9vAU9rA09rA5W3gmW3g2W1gvQ38cBt4QnvQ5uuTNs9vAw9vAy9M2ry0Dby8DbyyDfxiG3DbAEvulb62DZxuA7/B6/421/s7M/KHbeCPk/BMG3h3G/hgTj/3Kx9tA+EYe+9vA5/lY/tPU/bp39qAeGD5/ZtE9UA+zcT2hxwADh8A1vagL8cOACcOAJTS9ZgDwMkxuq8/ADzrAOAcADYOAJ0DwIuS+j9RwuZXJJ8X9I/TVx8AXncA8A7Ex79/ALjzQPx7pLdy+7oHgLcnct91AHj/AeALJvDhA8Df5OiLfu/yqQNx+JkDwBeT+JcPAOLBOF49CLQOjv5OZiXJe+hB4NKDwNGDwLGDsc2Rrd+YanP5wTivn776IPCUg8P+7NWpfj7tIPDMg4O+Pzupu34Q+OGDA/ufn9LxP5L4yw4CP5nE07J/lvfjFw5OHvP9xLK/j7cofvXg/9/9S/OGg8VlT9gH9i2TN40Zm73gd/eBP8ja9MdTjskTasvvwyzccxD4yxTZ8g8dLOav9sH8zcqyv0+yTP72IJb/J0OHDCvFoUzahoy1JH4sCU/0ywUZJMogSQbJMkiRQaoM0mSQLoMqMqgqg1LyjqWI8x6Ok3tC3Bcr6c/1kPGsXvhwOHtCrP9Yov/Ysqd+X/zZK/f/h2b5fzr0neP+EPQklLHRy9dxPYANrKED4EW9davDhY6N3rGj9+odk3QwWQdL6jtJ2157McqP27/6nA52Vgd7MK5rwcbJXNYK8qepp+NYYflaD2cHO8NaKlzLSRfVS8uI9Y+2t4fqnkziJ3fS04ZrJeVMo2ctp35R+7WC+oN+jtexNqYPg/Eb388i/bsNp+n/5LCozJlQJxs/mdMmr15Rm6I6Ze0ua19enYhOjj2dDFH561Lt8+PZtTBdOL91km/npDH5Wg6LKFpXRWNSXl+ef56GWdvPRmeP9XkTQSmu76EnYZSnJ2V6inT+cPz6XPQMyIT59o7KoYSBrmKd07Bh+/OHfGw4GaI8Nyc/wksomz+OIIdsnUn2h0lY1Kafh4L8dBvKpHE7NuyEkfj0Y+3iJFw4O2G0Llw+t/10/7zb7eU7OwBWr072/NxN1kVU1q/TJy4fhH0djJ97zkokc1x5Wl8WNgcmycnTO2xPkY0nS4UeHwNvF2GxTccyOvJtDXAS707C3fDupePMRJAKd8fJfRJuILD9Hk5CL403JyzbvkWGu227bLtnDyO/GeLkntDfI0LueUJYBThLBz07TqTs3Ug4FN+DOuUDhzNk8665Pb9eun4eefJ6sm6P47fw8LbbgTM8b+t2QHgTcPhNwDVvAk69CbiFp29LOMPztniecAcgnAAOR6EFXHMHcCqJ93VF8VveNPn+m9DZMybrtnpMdQ9RcEcAovBYCivhUG8txPGNmMP+eG65A/Ztd8A+c0fS1k30Wkm6s1Si87uydZ3wDjjYhGNvwnHvgOPdASfg0CYcZ3Nnn3AcH/apgvE4NRQXbIFEWyDJFki2BVJsgVRbIM0WSLcFqtgCVW2BUnPQJ7HJ3Vz6GO4vkrEZsybj9Z2zdvtzI3gx/fyo7qlMvVjfFPOXtjE5doQOSLB2RXQMkeCCIhm3bcbhMjjsg075cZgXP5XKy8YP57QrCqNxT3xWWv/y19tsOPsWfwpG96aSCK5AoiuQ5AokuwIprkCqK5DmCqS7AlVcgaquQHC5r1463HcUcioJBS9hAy7f4wZ4g3sCUV2+l0Z4fOwWAj9ehuD6R/Ly8gvq9W33uO/ZLVH7gB+3C4f7jD59u4Mdn1nety3kM9tF+JEychfRl6JznBL09uDsnpoX76f7bN0BW9iEfXhz3HlVoW2hkKaLkPu65ZDoP7OZpLspsnbm2Z1iazOV7uycg/bPR4fbTmOf3ztHBywhFEgMBZJCgeRQICUUSA0F0kKB9FCgSihQNRQIoWAhFLxdjwvECB8Quz161zliZyw710MF6WmZ1LZfPnQtVmTTPZtJXjeFP8RAxqDP6TS2N0f05V6LptrmjcmwjUO6BYgkQiQJIskQSYFIKkTSIJIOkSoQqQqRUu0PRXwSIrsXIvsqRHYOInsQImtCZIC4kdSJ6lrAkUE/7Uhvj8TeyL48sn3M5he1m8SktlldRfGIezaT/G6KpH8j9mfy++ntzdF64+a6yN4x51m2SKItkmSLJNsiKbZIqi2SZouk2yJVbJGqtkipuUnriNLl7yuQ6Cd0k3RnItl6ZduVkTWuvKjuTl/u2Uzyuin8EfL7ndRPzS+Nn6cSY9u3caA3ml8Se/8SiSSTSAqJpJJIGomkk0gVEqlKIoFECyQeKqFjtI99fY7owxG7PeJ0Zyx9uUXpaZnUNqtrrE33bCZ53VS//CEG9g76nE472eM3h77s0fwiO4d0C45IoiOS5IgkOyIpjkiqI5LmiKQ7IlUckaqOSHDEjaj9OUdkZx2RPeiI7JOOyO51RPZVR2Sl15nL9wc3sSsK8xiuP5xfpm4/ns3Lq1ekJy+/DKP97Sb4O/H88u5I2k3Nf57stIyS4y+4fD92+X7s8v3Y5fuxy/djl+/HLt+PXb4fu3w/dkUyXJGtuyLbuoXvuS7fc/M51AvzdHl8jXncrgFRujOWuF1xelpmbd+XMehTJ+mHn9O/bqrfMdm0N+F49sQ74R25M3ccRut2huzpz6/H92OP78ce3489vh97fD/2+H7s8f3Y4/uxx/djL9qPx9phCZ7IRE9kkicyOROHJ24g4L484L474PtQjJXkFRPJHpeelmnaF9Xt9zng+3Gc1830a0Asw8+ku4M2E+Y33a64TtZWv0d/fgO+Gwd8Pw74fhzw/Tjg+3HA9+OA78cB348Dvh8Hyfxm+zgNId8nYro94rzOWLJ1yrRZCNubMb10N4U/RGxfN9PHVP0dGaM+blhn99h5ka2dF9mV50X28PMi+1gossvOi+zDocgydQe6o/kM+f4b8v035PtvyPffkO+/Id9/Q77/hnz/Dfn+G4pkhCJbD0W2tSWycyHfg0O+B4d8Dw75HhzyPTjWszF2biIgdXvE8c5cSI/LvGSmZU9Tr4wdQ/aeHz1m+2MU4+8Ql/k5dUYp2n8hkQiJJEgkQyIFEqmQSINEOiSqQKIqJMqxZcrPXyOivi4VPxNP8eQ7Y/LGP/r8v1CmF7e/6c5hhuRbgi2RaEsk2RLJtkSKLZFqS6TZEum2RBVboqodjXM0rgVjS1KnRz+ezktTlD8Lk3Tm42fiKU7fGXN+M5XfGenrqA3x5wv0xjuHSWT013XvClHq/cskkUISqSSRRhLpJFGFJKpSal1ndTk9NlJYM7CRChNu8mOGdOwgOBKJjkSSI5HsSKQ4EqmORJojke5IVHEkqjoSnXUk9gVHYs1TErvqlMRuOCWxHzklsZ/n6bfw9NkodCQ20JkOT0ehDUdaS4XdhM5YojGbVGdWsuvfecedcM7fye2M7L4rCTOcv3OYXn53EL804fxmPCf9dK4NOfILiMejfP1FENuQu56G111B2XD70XUc/b4tTT8/z1e5fG/bP3QT/Ax5eT7cd2zGZec3Y0badwSX75su3zddvm+6fN90+b7p8n3T5fumy/dNl++brkRw+bjlU9bWbLmfKeumyMrIo0hWnq4y+Dk2F+i+acfmKcavm5G/0cOTTu4Leten0uj34bP5nuTsGdFnWR7fJ9N575U6SyVYMuE+oHedlpOXl5/XbrftZ9W/6P7tRu6i56mnk58X7MD3ugmIocSkUGJyKDEllJgaSkwLJaaHEquEEquGEjNCibVDiV0SSuxoKLHjocSuDiV2bSixG0KJ3RhKbD2U2PaWNHwPe/Z+bZSi6NoN8sl9wcAeJ5cdm+UTsOXOPmMDtmzNRRbJOqgX7gU2SF4bPheXO/uG5LsbES1HDlYcOVh15GBiu3H3Klwud1ry2/kxn5r82dnQuQOXNx/8mE9t7oxTGf0Bn/f54PeY9l5RyOdoWrLt4rTfY1r9UDpLxk/opuJ5dCfgZ+ITuG8ziVspvEz6UGzjZanv1SgkQiEJCslQSIFCKhTSoJAOhSpQqAql8HMeAQoToTAJCpOhMAUKU6EwDQrTobAKFFaFMuZzXcXqsbPGlX54YqdsgJ+i9zsNwVZItBWSbIVkWyHFVki1FdJshXRboYqtUNUuth+20tlHeMvRO+6Yym3Tn4M9sm/99mI7F7Xnl/Q3pHSWRqzfT9HNMJo/an+6brZ9wlNuB13mg9ZH/TEpG5m0FSH0vuGj9O7gyqT0/lVSSCOFdFKoQgpVSSE4Smcu7JzfjCkrg8v94zJZlD1F/tvl/t/l/t/l/t/l/t/l/t/l/t/l/t/l/t/l/j+uwzJ2bfTAkvF43xYG3yc9vuY9ftzEpH5nwPejiIAfi8uni4Afv4Mwn9754X2bmfrj2wzXy5KUXzaenXPTdV8IuF8IuF8IuF8IuFcIuF8IuF8IuF8IuF8IuF8IxpxvzNgeQW/OivAKy3b8S+r39unfU+aSLseb4/Naxc/QRcj91J7xzs1EZ9YOP5XfzSHJv+/usfKz8xUqJIYKSaFCcqiQEiqkhgppoUJ6qFAlVKga8n0gVKwxbJTjMh/huh+HRZSQM3Q9ofoJXUDtLIluyo60Pan8T98NfHozVd5rK0AlESpJUEmGSgpUUqGSBpV0qFSBSlWoVKjb3i+8axO22oWt+gndFH6mzIf96btjJu35qjUEqZ0l052AP4FUvXcN37ugXv+GEHrfwlZ7n7LLvTM0tfevkUo6qVQhlaqkUkbOjr2Co5LoqCQ5KsmOSoqjkuqopDkq6Y5KFUelqqMSHLWzR3gFWD3KPONl3HrZ68+osjqhWmOZtN7T+1Z0ne0EJfauTD7QjdsVgN6zUAdE7bJ5O2V2uqybsq3gnHWpz7obkPd8qKDk8+nmjZtDuTrT9zvYZbu9evbfosd56LjIOxfMLb8djn1XnOdNaDcvKLLh9gR/cOzj9oFtUf6eP0fTGaqX/5y17PPNxpHfbuc6taDdoHwx+veL/X0ZReHi+z+pf5Pqvm4C828/bFe2v69LnrfoJOH1qfQ07Ufb5Y/L6LyPa19u/gbt8+ahrP296yPoUzCQigQdJ/i+H6MPEX8OoONFPP7q6En6veezj6atHZCKD/LeDeCDO/qG0UfaIRUOeFH0bPeh/Dj+rIR03WOJbWuZ/EkcS8KsvHHouf2K5yWvvyMIAIv3t3gdKDqYCjANYDrAKgCrRnVi+44N9W8NXtQ+ev59//n4U7WPz+d2sRenr89xaCJWKq6XqD8N09xbHns+3j9/zu7jQU4Z3jxMNi9d38nIyTmfn8X+wfdKT/belYDe+xIGeYO0k6T7OCN5ei89LCteLydzGHyfVc/RyXbqxKGdvBNhuP1Avz1kV/Y6xUnpy9p9LId0/5xU+2M7cuw4768A9lGAfQxgH9LBtnWwDwPsUwD7R4DJAthHoldoCmD36mBf0sEOVsAeVwETo2NvDYG0hkBeQ6CsIVDXEGhrCPQ1BJU1BNU1BMYaAnMNQW0NwXEbwbqNwDmCYOswgtLtbQQ1e7R9xKkjCLYP8yuD5JxOS+o95wiC84cRCHrv+E/6nVk/eu99G1k2RhiM7UaGYyXieUwqz1tbszBsv57E9ZJ2FNm2ezvKoadCPadMz6mb1zYvvygvux6K5OWvnWId42QX9ans+Izr27j8MvLLjs249KzMU37ZMZt17Ga1azlMOn7755b9cHe+wUyY5Kfy29owx+jeW8qM2SJ17/X871UfJq+dvDVkFsR3w6zn1iUYuXbRwTQdTNfBKjpYVQczdDBTB6vpYHUdrKGDWTpYUwdr6WArOtiqDtbWc66FZpSXey60BKLrvHmPgbCb/mXXyLz7Ou0anZe+3dqRrj9Lv/LtGfUD09bL1p21v2XnoWyb3fhHM6HIT47rd1GdrG+dZHOR7VnfPIndjnPeHOfNwXB8tv1t1v1kFnnpfpRpt9vxHSdr3HqZ5GeK6pRpW+RPxq3rSXLTdufVNQviZedxnuO/yDVYNI7T2jNuDMbVGSV7fVEqLLvnR/espOi+FsAU5N8rNlC+Xm4/lzW/cdu8c+n+WO3ddeTgvdb54bxsctWNpZI3zqN9nDXcy+v/ZerOW6vz93fjjp/5+9d5jMkkWeP9R97+tqgxHP1cZrl6PPXkvqH3XTrVWRrx552T3nlcFBa9V3bSd276n5vGbXf73sH5hREbBWTq2v6AJC/3O5nRczMGnPXABuk9fH7HOOLvcRbYn8oP1M5SGXe/LFA9BCW+Y1rY/tObe/L8h3HM8ryKeZT339m4LLLfaRmEo993GY1P4kROPNu+n550zpUn35viuzEnMvZk7bKn/H5O+d/gj+OCurEn7KWuSXbsh/GZ12cG095fy7ZfhQ4TVorIPg8mOsIFNdj5bG1y2Ncxqd6JVLzXTrygBtIFNZAvqIFyQQ3UC2qgXVAD/YIaVC6oQTWy42a6Czc7t+Nm8nEz3Y733vSnPWJ5Xg49e4wLatC+oAaXRDKSfu30s3/eaGqdfUl/jm527+ph4voYzUvo9Pp/hdbZl8Tj7OEKrU/+nngdOntGpG9ezyJLHX+iCSaZYLIJpphgpY/Hve77rP5j3kzr72Zdk++VNpZG9PluZp2oJphmgukmWMUEq5pgxjTrZ0qM5DPRS3SwozrYcR3sah3sWh3sBj3We8AEO2iCHTLBHmKCfZ0J9lAT7D+ZYA8zwf6zCXaJCWabYIdNsCMm2KUm2MMju5c5vnMao8tMsK83wS43wdZMsKMm2CNMsG8wwa4wwa40wR5pgj3KBDtmgl1lgj3aBDs+j3m7Qlse8fG1XBsmjc8FtbMvKH/+uDd6iriO+7z54y1I7u4Y7u/GvqHM/DhaZ8F4BVg9XK2zZDy4PTv6zCRPcDUSXY0kVyPZ1UhxNVJdjTRXI93VqOJqVHU12mkzr+uwPgFOJr/bnjbsxPdE8OYUVvl7KVFdeDPo323oxSR2eHxM9wGipwWSpwWypwWKpwWqpwWapwW6pwUVTwuqnhYInhbAu9yP0axcJs03cP0C8UoQ1539d7Hz+p1tmd9jF32eMFn++D535ty/os85xn3+MSHsr508eXP2RRPpjZeXmrPOCIHWx0/FOwj+bnM4nVdn7nQT/IQovjFEpo/nAHYWYA8C7JMAuxdgX0Xq9z/x7+aK9+qQ76HLxRpioj/SuwmdJdGdjvs3AX3yb/6gWxECdBKhkwSdZOikQCcVOmnQSYdOFehUhV78vK0weqf1PCh8J7OVopMKe++IFmydRFsnydZJtnVSbJ1UWyfN1km3darYOlXtyH69s2D8UTYG9D5b0C2Q3pkj/hR0QfeXeF5SCtKtpbyTYOh8XvdTdOHoneXx7s3Ehm7GLj8nP0nffzcc3Zqa+FzIExydREcnydFJdnRSHJ1URyfN0Ul3dKo4OlWdnOOzL6f43SBemfeITPE+kNH2kR0u92HLxy+gm5CfLnOMjOopY8vOc1oFl/tfl/tfl/tfl/tfl/tfl/tfl/tfl/tfl/tfNzW/bjSnaWZ+B8+4dbCRopN618vgfTWevmTW/EEYseEPl635xe3SbfX5X7tmGej34PFjPCLgfrw8XQTcl8d0E6yEqNxL6CK4v/xz7Se+b2PG8t3oLvt9i718PlV8jZR9XsVoPTednnQeVvC+jL1iuvW3aLqpNZ4Xt7JrWwh0EgOdpEAnOdBJCXRSA520QCc90KkS6FQNxpy/jjv3KMM834W0SNm7tSHUP7pU7tfDpTLFZwvyhHIjJ09a0OcpwhxlaZlwr8kbt11/7jOznHF7xJS+I4QzQu4eIXSA2+6Kw1Icm6LugB1dBfnp8qL4RB1z4/rZmMc53Vz7Mx3971LOLGvWviz4nHl6mw7BFgb3Hzfgz8Twd/my9L93V3wfceIzRAvof/4T6zmR8KyEst8hHNiXtXeYZ6UY5Nu97zNl654oocdKfkN9Yue31BEDeYeGdEyc7yUfazt+OHn23iqsFIcyaRurWEvix5LwRL9cWAWJqyBpFSSvgpRVkLoK0lZB+iqosgqqroJS8o6liPMeg5N7QtwXK+nP9VjFs3rhY+DsCbH+Y4n+Yztja/X+bVg7cQvHtE4pol+NlK27SPq/Zvmg1Fka6eNuUp15lqf1xsfPoWR+ozW2sZMXlVvYiGY3w0aPsnvI8DMx49/n7ZRVOlOxmzbLkp2WN6vs3Y7XvNovarxH10rhb0HK/ma9DbBLAHYUYMcBdjXArgXYDQC7EWDr0eelIpgtgpEI5ohgLk97PB3wdCiCbQlgggh2WAS7hqdPiWC38PRtPH0mKhfBtgUwUQQ7IoI9iaefI4LdytNv4Ol7onIRLNO3ib/7POciOOsiEF0EqovguIvAuRXBqVsRPOfWOM9I8teTsq1b4vKisu1b4rZGIrePlKHfPsslicw0kXz71lhHlrQ9x+P+sIhtF+xBFwwu7+uUCC7YuWzbkmOa+7vaPu7ePAdrjG/cu99/9+k/r75HdBzuNan+U6WzdGaZP8fx99IvjeqvdJaJ6FSY6lSY4VTYcacy5j2kBTa7s3OjWwkm1QlvrQS5tnh8/hfCUX+EPP0BX4PLINZtIeTzsEyy4zG5jSWGlUAKK4ERVoJ2WAnWw4K5zfW31ZNLxlkodrWzVGhJJPMrUJVEqpJEVZJ7b0Ct9t6wpVGVdKpShaq9/2LfVD05V0blO3vKyPlOtbNUJh2fHq+zTKbZ+73q7L9XD/j63S8s0955jdes8zGJsNrJJV0+rt68SOvI2peOw1gMvb3UsEQYTILBZBjMgMHaMNg6DLYlGGxbMBjsqO7C2IgQbYNJtsFk22CKbTDVNphhG6xtGwxkdJbGhLUkksEkMphMBlMSVDKYQQZrk8HWySh3Pj0Ox+jMjbS8vP44BlMdgxmOwdqOwdYdg8Hl62UBiC5fby5fby5fby5fgy5fg25mvFzDgsdt3Qty9wfDQsDXwjIJF0ymzy/eMtjZ0GD9cjE0mBQaTA4NpoR8fYQG00KD6aHBKqHBqiFfLyFfL6HBLgkNdjQ02PHQYFeHBrs2HMznehTfNpi9bTDaNpizbTCXpz2eDng63DbY1pbBhG2DHd422DU8fWrbYLfw9G08fSYq3zbY9pbBxG2DHdk22JN4+jnbBruVp9/A0/dE5dsGO79lMGnbYJduG+zJPH3TtsFO8/QbefodUfm2wT4eGuwfQoN9JbJ/y2AP3TLYN2wZ7Ju3DPZftgx245bBnrvF1z/MDmD6O/T8ZiqepVd2c1L/Cj9pPyCuU5xeFDv2RTa9N7ZxxPYLmyJMJsFkMkymwGQGTNaGydZhsi3BZGdhjvdpMK2JjPV5ka17i2ib7Lgd9cu0QGZnrxHJZAaZrE0mg2N2JrBRos6MXOHDGV0fomMy1TGZ4Zis7Zhs3enZaxVSZn9z+frcDwzbZBXi8bqLoD/Gnskkz2SyZzLFM5nhmaztmWzdM9nWbSZDwNfMvMg7BwhMJgUmkwOTKQFflwFfl4HJ1gOTbZ3h8x3y9TEPxp6j8/WTZspzJjE0mRSaTA5NpoR8vYZ8vYZ8vYYTfFcZUOssnVn7MJbayf3Drux39g9j1qhdY6pdY4ZdY8ftGlu3a2zrcI2Bap3lcqU/xITxFqhGItVIohrJVCOFaqRSjTSqkU41qlCNqlQrvF8n2gKTbIHJtsAUW2CqLTDNFphuC6xiC6xqC8ywBda2BXaJLbCjtsCO2wK72hbYtbbAbrAFdqMtsHVbYDgiMPuIwOiIwJwjAnN52uPpgKfDIwI7awvsnC2wD9kC247qRzY4tc5eIzo1Jjk1Jjs1pjg1pjo1Zjg11nZq7BKnxtadGjvr1Fiv/sT9k/uEufA8P+bKFM9LhQNEt8YMt8babo2tuzUGt2aNUGSvx/u0KMr4h6DWRVDzk7CzBPxyfHYTQc0qZGTfrjEpqDE5qDElqDE1qDEtqDE9qLFKUGPVoMaMoMbaQY1dEtTY0aDGjgc1dnVQY9cGNXZDUGM3BjW2HtTY1pkaEwJ+XAf8uA74cR3w4zrgx3XAj+uAH9cBP64DflwHxcd1ubn47CbCmp/QRciPj72nm8LPkORHdr4vstVKcFPxmGn6HbXfOZ+od2ZmnH9GnUTUSUKdZNRJQZ1U1ElDnXTUqYI6VVEfM4+P9AdEupaKn0O3IN+H/bnNmJX7BbtOol0nya6TbNdJseuk2nXS7Drpdp0qdp2qdjQOdStDJ9HRLTW3VO/Mj/dvgupWQjn/5tT9hC6cemfJdFP4JejC+dzdOXKsDD6c92+m2u0cf4JTJ9Gpk+TUSXbqpDh1Up06aU6ddKdOFadOVadOKbnD8nvfU5OYBInJkJgCiamQmAaJ6ZBYBRKrQmIGJNaGxC6BxI5CYschsashsWshsRsgsRshsXVIbEuQprvmcPkxPQ92L6ubwk+Ryvvc3XDfv5nkWwXE544et6WIfnlevUltJzFd+2L/HfDjcHn4COrdFH4+3E8En8v9vbIQ1EkM6iQFdZKDOilBndSgTlpQJz2oUyWoUzUY4/9DfnzFdHvEeZ2xDNrmp6dlUtusrqI6TrCJkPuNOK+b4Kfigz7GcvLT4efuHupT8djl7xn5/cjoeqRfyJCsCeWTQKOzD+im8CeQ1Pv85nDeBzZz5FpZBDRIRIMkNEhGgxQ0SEWDNDRIR4MqaFAVDUrGxtoJ8Si/J9NeOt0UfgHdVJhXvwv785uwP7CZkmvF4fj1ItgNEu0GSXaDZLtBit0g1W6QZjdItxtUsRtUtRvF/oQanX1EN4U/xMDebkG9Lujzm6APbIIa1gLJ2jxsn9PoLJluCn8C6XpdOJ/fTOJWiqnubwpOg0SnQZLTINlpkOI0SHUapDkN0p0GVZwGVZ0x69FWrOmZwr9OPN/jfmr/4MPlvnQQ9uM5fP5uuNznuuPnS3C5v3W5v3W5v3W5v3W5v3W5v3W5v3W5v3W5v3XHzc+MeNy+vWKg00/RTfBz8jN5nx85hxM87m897m897m897m897m897m897m897m897m+9Bhleg7W9BoPH/fiADQTcZyyXbgq/BF0E3K8G3K8GjdFjLWycXDLOMhFC7u9C7u9C7u9C7u9C7u9C7u9C7u9C7u9C7u/CBhlhg7XDBrskbLCjYYMdDxvs6rDBrg0b7IawwW4MG9N/FhZG51TWeHbOKyfUm41uCn+Igf5+XneYBzYTGdaOrEX5nlyiMYrsLEVnwfiwH9jM0dstsNMazwOTn5lFVgdk+QV0E9J5nX1Ckc3jSPrywCbIslJ0MumYPV2HCY7VWTpjz4/4MTqJsvVmpwuX+5QiYjuKyrtwue+J5VgjlJwvwbVIdC2SXItk1yLFtUh1LdJci3TXooprUTWuwyTXYrJrMcW1mOpaTHMtprsWq7gWq7oWM1yLtV2LXeJa7KhrseOuxa52LXata7EbXIvd6Fps3bWG9wmP2xrTmQsDuf6uiNt2J9Tr5sbLjHnAj9Ui0uWT6s6Gn8uwnf5OmI33+OBmHHJf1CORO2m9BRaJgUVSYJEcWKQEFqmBRVpgkR5YVAksqgbWmPuH/BjPI102rt786I4Q6/V7xPF+mR+HD2zu2Fc0PqFFYmiRFFokhxYpoUVqaJEWWqSHFlVCi6rhmPGZFTQ7c8RP6CZYPcbof8xpkR07LbIrTovs+tMiWzstsutOi+zK0yK74bTIHn5aZJ90Yz7miuxeV2SXnRbZV12RfdgV2TlXZGcTHnRFFsmDK25M4FCGSfUns5uxd0ULdrOzP8i3UbKbgWw3A8VuBqrdDDS7Geh2M6jYzaA6oawoX7SbwSS5eXX66bLt0vXES5uBemlxeTqdpi9fT+np60qT159sH/pl6b7063zIbgbbdjNoHx7E77WbwTm7GXwkCSPOpuoetZvB8TFjEc9hdPxlmWadllsnC4OanX1DbI87kXH9cZqdfcNezN9evB9nrI/l+9Ky6J1vN0l0myS5TZLdJiluk1S3SZrbJN1tUsVtUtVtju7vLt873WmP1bzx53bMgx15Z/1RprAz4MfSUrnKL6Zp5bCRwcsQ1ynZfyFokhg0SQqaJAdNUoImqUGTtKBJetCkStCkahCvByNosvWgybbPNNmnzjTZp8802f1nmuwzZ5psYWO56DmbdT2HzZNLxlkmQthkYthkUthkcthkSthkathkWthkethklbDJqmGTGWGTmWGT1cImq4dN1gibzAqbrBk2WStsspWwyVYzshA2rSHyxh+tzr5h1DY/KevuG8at5djeNN7UXNHycF3L23k39V7s6WmuaHWWyl7at6vx2SfvXN8ts8rKvq96Uv3rWp2lkrXHaXX2DXnjNS8508ob1N+A0/LhfMiH07Iyz/ocfy20CBb1zLx56F+0jTu43R5O4O8wVB786U6dITJzl2Xc87Ijdp4vOOZZ2wt7pmFG3zLmfjfs4lmYi4GP2Q5790xMAWBln59oAqwGsDrAGgCzANYEWAtgKwBbRc7zEZflL0qum3k9OzJPjpiEE/p/co9wFsT87YnHZdH698v4jfYnvS7S6yS7ZorWULl1lT/mk8Z+urmZx/zkyyvqd5m+T6ozfR9nP36mmcfselhsf772j6dF2Lm3/vvYHo3VOD1fy/1cZL+m0bOzbgSARIAkgGSAFIBUgDSAdIAqAFUB2u/14LY2loy/j5iXbWX6PM349OPWCDNdO+XYXpRfllmvabyv9wuZVF6WaXUV1V3ENZ3X6iydIXse7RfT8grp+0mvRaLXIslrkey1SPFapHot0rwW6V6LKl6Lql5r9PPb2JbZr6ODVme5PNpPIwQtEoMWSUGL5KBFStAiNWiRFrRID1pUCVpUDXLGI+7LIYStztLpX3uHLSaFLSaHLaaELaaGLaaFLaaHLVYJW6wathjC5/uFlJk/rJzcJzjL4bifz7lNYGXk8yoBKyRihSSskIwVUrBCKlZIwwrpWKEKVqiKldH1hRWrxxx82Nfie4bOC2BSEt4ngCliuftq0X2qc9zmswB7ME4f6reL9Ebyphm7Xb8nCdgoM+aUjKGQyI3s/sjQPa5lv7swra8fT9s2jT3j+pOVnSWvrKj9buwvIy+v/TRzU7bNvMZ2hndTjozzJD2L1D8NwrGYXbbP3vM2F/3Z1oR77Eu4hz83/fOSsdu25oztgQ1BB4sQdTBJB5N1MEUHU3UwTQfTdbCKDlaN6iFmaPz05P2Qs9K3ad7ysmtiXvLNTLwMu9U1s8+Y87qfao1qg/7vxs6yYzuOMvJ3O4670TlPduO/y4xZ2XqLYJG6FzFWRbL3Wn8Zu/LSA67PYfnrYJlr0ZzzXMxjDne7dubRh7ntC4vccxYsfzfHatlxKFp3i9jXzRzZ0/RpWecV8zxf2OvzqnnN37L1z6pnEeu5r3cR/jdP7rTrbppzxkX1Yd6yZ10fk47HWY/VWY/7C2pnYSxL/zTjt5s287Z/Xr5kCfZX59H3ZXwvv8+k75gvmg34S2XW8btfD5fCYP6Qtuf/AQ==";

// node_modules/unicode-properties/binaryTrie.browser.js
function fromBase64(b64) {
  const binary = atob(b64);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}
function getBinaryTrie() {
  return fromBase64(data_base64_trie_default);
}

// node_modules/unicode-properties/index.js
var trie = new UnicodeTrie(getBinaryTrie());
var log2 = Math.log2 || ((n2) => Math.log(n2) / Math.LN2);
var bits = (n2) => log2(n2) + 1 | 0;
var CATEGORY_BITS = bits(data_default.categories.length - 1);
var COMBINING_BITS = bits(data_default.combiningClasses.length - 1);
var SCRIPT_BITS = bits(data_default.scripts.length - 1);
var EAW_BITS = bits(data_default.eaw.length - 1);
var NUMBER_BITS = 10;
var CATEGORY_SHIFT = COMBINING_BITS + SCRIPT_BITS + EAW_BITS + NUMBER_BITS;
var COMBINING_SHIFT = SCRIPT_BITS + EAW_BITS + NUMBER_BITS;
var SCRIPT_SHIFT = EAW_BITS + NUMBER_BITS;
var CATEGORY_MASK = (1 << CATEGORY_BITS) - 1;
var COMBINING_MASK = (1 << COMBINING_BITS) - 1;
var SCRIPT_MASK = (1 << SCRIPT_BITS) - 1;
var EAW_MASK = (1 << EAW_BITS) - 1;
var NUMBER_MASK = (1 << NUMBER_BITS) - 1;
function getCategory(codePoint) {
  const val = trie.get(codePoint);
  return data_default.categories[val >> CATEGORY_SHIFT & CATEGORY_MASK];
}
function getCombiningClass(codePoint) {
  const val = trie.get(codePoint);
  return data_default.combiningClasses[val >> COMBINING_SHIFT & COMBINING_MASK];
}
function getScript(codePoint) {
  const val = trie.get(codePoint);
  return data_default.scripts[val >> SCRIPT_SHIFT & SCRIPT_MASK];
}
function isDigit(codePoint) {
  return getCategory(codePoint) === "Nd";
}
function isMark(codePoint) {
  const category = getCategory(codePoint);
  return category === "Mn" || category === "Me" || category === "Mc";
}

// node_modules/fontkit/dist/node/shapers/DefaultShaper.js
var GlyphIterator = class {
  constructor(glyphs, options) {
    this.glyphs = glyphs;
    this.reset(options);
  }
  reset(options = {}, index = 0, markFilteringSet = null) {
    this.options = options;
    this.flags = options.flags || {};
    this.markAttachmentType = options.markAttachmentType || 0;
    this.markFilteringSet = markFilteringSet;
    this.index = index;
  }
  get cur() {
    return this.glyphs[this.index] || null;
  }
  shouldIgnore(glyph) {
    if (this.flags.useMarkFilteringSet && glyph.isMark) return !this.markFilteringSet?.has(glyph.id);
    return this.flags.ignoreMarks && glyph.isMark || this.flags.ignoreBaseGlyphs && glyph.isBase || this.flags.ignoreLigatures && glyph.isLigature || this.markAttachmentType && glyph.isMark && glyph.markAttachmentType !== this.markAttachmentType;
  }
  move(dir) {
    this.index += dir;
    while (0 <= this.index && this.index < this.glyphs.length && this.shouldIgnore(this.glyphs[this.index])) this.index += dir;
    if (0 > this.index || this.index >= this.glyphs.length) return null;
    return this.glyphs[this.index];
  }
  next() {
    return this.move(1);
  }
  prev() {
    return this.move(-1);
  }
  peek(count = 1) {
    let idx = this.index;
    let res = this.increment(count);
    this.index = idx;
    return res;
  }
  peekIndex(count = 1) {
    let idx = this.index;
    this.increment(count);
    let res = this.index;
    this.index = idx;
    return res;
  }
  increment(count = 1) {
    let dir = count < 0 ? -1 : 1;
    count = Math.abs(count);
    while (count--) this.move(dir);
    return this.glyphs[this.index];
  }
};
var UNICODE_SCRIPTS = {
  Caucasian_Albanian: "aghb",
  Arabic: "arab",
  Imperial_Aramaic: "armi",
  Armenian: "armn",
  Avestan: "avst",
  Balinese: "bali",
  Bamum: "bamu",
  Bassa_Vah: "bass",
  Batak: "batk",
  Bengali: ["bng2", "beng"],
  Bopomofo: "bopo",
  Brahmi: "brah",
  Braille: "brai",
  Buginese: "bugi",
  Buhid: "buhd",
  Chakma: "cakm",
  Canadian_Aboriginal: "cans",
  Carian: "cari",
  Cham: "cham",
  Cherokee: "cher",
  Coptic: "copt",
  Cypriot: "cprt",
  Cyrillic: "cyrl",
  Devanagari: ["dev2", "deva"],
  Deseret: "dsrt",
  Duployan: "dupl",
  Egyptian_Hieroglyphs: "egyp",
  Elbasan: "elba",
  Ethiopic: "ethi",
  Georgian: "geor",
  Glagolitic: "glag",
  Gothic: "goth",
  Grantha: "gran",
  Greek: "grek",
  Gujarati: ["gjr2", "gujr"],
  Gurmukhi: ["gur2", "guru"],
  Hangul: "hang",
  Han: "hani",
  Hanunoo: "hano",
  Hebrew: "hebr",
  Hiragana: "hira",
  Pahawh_Hmong: "hmng",
  Katakana_Or_Hiragana: "hrkt",
  Old_Italic: "ital",
  Javanese: "java",
  Kayah_Li: "kali",
  Katakana: "kana",
  Kharoshthi: "khar",
  Khmer: "khmr",
  Khojki: "khoj",
  Kannada: ["knd2", "knda"],
  Kaithi: "kthi",
  Tai_Tham: "lana",
  Lao: "lao ",
  Latin: "latn",
  Lepcha: "lepc",
  Limbu: "limb",
  Linear_A: "lina",
  Linear_B: "linb",
  Lisu: "lisu",
  Lycian: "lyci",
  Lydian: "lydi",
  Mahajani: "mahj",
  Mandaic: "mand",
  Manichaean: "mani",
  Mende_Kikakui: "mend",
  Meroitic_Cursive: "merc",
  Meroitic_Hieroglyphs: "mero",
  Malayalam: ["mlm2", "mlym"],
  Modi: "modi",
  Mongolian: "mong",
  Mro: "mroo",
  Meetei_Mayek: "mtei",
  Myanmar: ["mym2", "mymr"],
  Old_North_Arabian: "narb",
  Nabataean: "nbat",
  Nko: "nko ",
  Ogham: "ogam",
  Ol_Chiki: "olck",
  Old_Turkic: "orkh",
  Oriya: ["ory2", "orya"],
  Osmanya: "osma",
  Palmyrene: "palm",
  Pau_Cin_Hau: "pauc",
  Old_Permic: "perm",
  Phags_Pa: "phag",
  Inscriptional_Pahlavi: "phli",
  Psalter_Pahlavi: "phlp",
  Phoenician: "phnx",
  Miao: "plrd",
  Inscriptional_Parthian: "prti",
  Rejang: "rjng",
  Runic: "runr",
  Samaritan: "samr",
  Old_South_Arabian: "sarb",
  Saurashtra: "saur",
  Shavian: "shaw",
  Sharada: "shrd",
  Siddham: "sidd",
  Khudawadi: "sind",
  Sinhala: "sinh",
  Sora_Sompeng: "sora",
  Sundanese: "sund",
  Syloti_Nagri: "sylo",
  Syriac: "syrc",
  Tagbanwa: "tagb",
  Takri: "takr",
  Tai_Le: "tale",
  New_Tai_Lue: "talu",
  Tamil: ["tml2", "taml"],
  Tai_Viet: "tavt",
  Telugu: ["tel2", "telu"],
  Tifinagh: "tfng",
  Tagalog: "tglg",
  Thaana: "thaa",
  Thai: "thai",
  Tibetan: "tibt",
  Tirhuta: "tirh",
  Ugaritic: "ugar",
  Vai: "vai ",
  Warang_Citi: "wara",
  Old_Persian: "xpeo",
  Cuneiform: "xsux",
  Yi: "yi  ",
  Inherited: "zinh",
  Common: "zyyy",
  Unknown: "zzzz"
};
var OPENTYPE_SCRIPTS = {};
for (let script in UNICODE_SCRIPTS) {
  let tag = UNICODE_SCRIPTS[script];
  if (Array.isArray(tag)) for (let t of tag) OPENTYPE_SCRIPTS[t] = script;
  else OPENTYPE_SCRIPTS[tag] = script;
}
function fromOpenType(tag) {
  return OPENTYPE_SCRIPTS[tag];
}
function forString(string) {
  let len = string.length;
  let idx = 0;
  while (idx < len) {
    let code = string.charCodeAt(idx++);
    if (55296 <= code && code <= 56319 && idx < len) {
      let next = string.charCodeAt(idx);
      if (56320 <= next && next <= 57343) {
        idx++;
        code = ((code & 1023) << 10) + (next & 1023) + 65536;
      }
    }
    let script = getScript(code);
    if (script !== "Common" && script !== "Inherited" && script !== "Unknown") return UNICODE_SCRIPTS[script];
  }
  return UNICODE_SCRIPTS.Unknown;
}
function forCodePoints(codePoints) {
  for (let i = 0; i < codePoints.length; i++) {
    let codePoint = codePoints[i];
    let script = getScript(codePoint);
    if (script !== "Common" && script !== "Inherited" && script !== "Unknown") return UNICODE_SCRIPTS[script];
  }
  return UNICODE_SCRIPTS.Unknown;
}
var RTL = {
  arab: true,
  hebr: true,
  syrc: true,
  thaa: true,
  cprt: true,
  khar: true,
  phnx: true,
  "nko ": true,
  lydi: true,
  avst: true,
  armi: true,
  phli: true,
  prti: true,
  sarb: true,
  orkh: true,
  samr: true,
  mand: true,
  merc: true,
  mero: true,
  mani: true,
  mend: true,
  nbat: true,
  narb: true,
  palm: true,
  phlp: true
};
function direction(script) {
  if (RTL[script]) return "rtl";
  return "ltr";
}
var DEFAULT_SCRIPTS = [
  "DFLT",
  "dflt",
  "latn"
];
var MAX_NESTING_LEVEL = 64;
var OTProcessor = class {
  constructor(font, table) {
    this.font = font;
    this.table = table;
    this.script = null;
    this.scriptTag = null;
    this.language = null;
    this.languageTag = null;
    this.features = {};
    this.lookups = {};
    let variationCoords = font._variationProcessor ? font._variationProcessor.normalizedCoords : font.fvar ? new Array(font.fvar.axis.length).fill(0) : null;
    this.variationsIndex = variationCoords ? this.findVariationsIndex(variationCoords) : -1;
    this.selectScript();
    this.glyphs = [];
    this.positions = [];
    this.ligatureID = 1;
    this.currentFeature = null;
  }
  findScript(script) {
    if (this.table.scriptList == null) return null;
    if (!Array.isArray(script)) script = [script];
    for (let s of script) for (let entry of this.table.scriptList) if (entry.tag === s) return entry;
    return null;
  }
  selectScript(script, language, direction$1) {
    let changed = false;
    let entry;
    if (!this.script || script !== this.scriptTag) {
      entry = this.findScript(script);
      if (!entry) entry = this.findScript(DEFAULT_SCRIPTS);
      if (!entry) return this.scriptTag;
      this.scriptTag = entry.tag;
      this.script = entry.script;
      this.language = null;
      this.languageTag = null;
      changed = true;
    }
    if (!direction$1 || direction$1 !== this.direction) this.direction = direction$1 || direction(script);
    if (language && language.length < 4) language += " ".repeat(4 - language.length);
    if (!language || language !== this.languageTag) {
      this.language = null;
      for (let lang of this.script.langSysRecords) if (lang.tag === language) {
        this.language = lang.langSys;
        this.languageTag = lang.tag;
        break;
      }
      if (!this.language) {
        this.language = this.script.defaultLangSys;
        this.languageTag = null;
      }
      changed = true;
    }
    if (changed) {
      this.features = {};
      if (this.language) for (let featureIndex of this.language.featureIndexes) {
        let record = this.table.featureList[featureIndex];
        let substituteFeature = this.substituteFeatureForVariations(featureIndex);
        this.features[record.tag] = substituteFeature || record.feature;
      }
    }
    return this.scriptTag;
  }
  lookupsForFeatures(userFeatures = [], exclude) {
    let lookups = [];
    for (let tag of userFeatures) {
      let feature2 = this.features[tag];
      if (!feature2) continue;
      for (let lookupIndex of new Set(feature2.lookupListIndexes)) {
        if (exclude && exclude.indexOf(lookupIndex) !== -1) continue;
        lookups.push({
          feature: tag,
          index: lookupIndex,
          lookup: this.table.lookupList.get(lookupIndex)
        });
      }
    }
    lookups.sort((a, b) => a.index - b.index);
    return lookups;
  }
  substituteFeatureForVariations(featureIndex) {
    if (this.variationsIndex === -1) return null;
    let substitutions = this.table.featureVariations.featureVariationRecords[this.variationsIndex].featureTableSubstitution.substitutions;
    for (let substitution of substitutions) if (substitution.featureIndex === featureIndex) return substitution.alternateFeatureTable;
    return null;
  }
  findVariationsIndex(coords) {
    let variations = this.table.featureVariations;
    if (!variations) return -1;
    let records = variations.featureVariationRecords;
    for (let i = 0; i < records.length; i++) {
      let conditions = records[i].conditionSet.conditionTable;
      if (this.variationConditionsMatch(conditions, coords)) return i;
    }
    return -1;
  }
  variationConditionsMatch(conditions, coords) {
    return conditions.every((condition) => {
      let coord = condition.axisIndex < coords.length ? coords[condition.axisIndex] : 0;
      return condition.filterRangeMinValue <= coord && coord <= condition.filterRangeMaxValue;
    });
  }
  applyFeatures(featureTags, glyphs, advances, userFeatures) {
    this.userFeatures = userFeatures;
    let lookups = this.lookupsForFeatures(featureTags);
    this.applyLookups(lookups, glyphs, advances);
  }
  applyLookups(lookups, glyphs, positions) {
    this.glyphs = glyphs;
    this.positions = positions;
    this.glyphIterator = new GlyphIterator(glyphs);
    for (let { feature: feature2, lookup } of lookups) {
      this.currentFeature = feature2;
      let direction2 = this.isReverseLookup(lookup) ? -1 : 1;
      let startIndex = direction2 === -1 ? glyphs.length - 1 : 0;
      this.glyphIterator.reset(lookup.flags, startIndex, this.getMarkFilteringSet(lookup));
      while (this.glyphIterator.index >= 0 && this.glyphIterator.index < glyphs.length) {
        if (feature2 in this.glyphIterator.cur.features) {
          for (let table of lookup.subTables) if (this.applyLookup(lookup.lookupType, table)) break;
        }
        this.glyphIterator.move(direction2);
      }
    }
  }
  applyLookup(lookup, table) {
    throw new Error("applyLookup must be implemented by subclasses");
  }
  isReverseLookup(lookup) {
    return false;
  }
  applyLookupList(lookupRecords, inputLength) {
    let budget = this.lookupBudget;
    let options = this.glyphIterator.options;
    let markFilteringSet = this.glyphIterator.markFilteringSet;
    let glyphIndex = this.glyphIterator.index;
    let end = this.glyphIterator.peekIndex(inputLength - 1) + 1;
    for (let lookupRecord of lookupRecords) {
      if (budget.depth >= MAX_NESTING_LEVEL || budget.ops <= 0) break;
      budget.ops--;
      this.glyphIterator.reset(options, glyphIndex, markFilteringSet);
      this.glyphIterator.increment(lookupRecord.sequenceIndex);
      let index = this.glyphIterator.index;
      let lookup = this.table.lookupList.get(lookupRecord.lookupListIndex);
      this.glyphIterator.reset(lookup.flags, index, this.getMarkFilteringSet(lookup));
      let length = this.glyphs.length;
      budget.depth++;
      try {
        for (let table of lookup.subTables) {
          if (budget.ops <= 0) break;
          budget.ops--;
          if (this.applyLookup(lookup.lookupType, table)) break;
        }
      } finally {
        budget.depth--;
      }
      end = Math.max(end + this.glyphs.length - length, index);
    }
    this.glyphIterator.reset(options, end - 1, markFilteringSet);
    return true;
  }
  getMarkFilteringSet(lookup) {
    if (!lookup.flags.flags.useMarkFilteringSet) return null;
    let coverage = this.font.GDEF?.markGlyphSetsDef?.coverage?.[lookup.markFilteringSet];
    if (!coverage) return null;
    let cache2 = this._coverageSetCache ??= /* @__PURE__ */ new Map();
    let set = cache2.get(coverage);
    if (!set) {
      set = /* @__PURE__ */ new Set();
      if (coverage.glyphs) for (let id of coverage.glyphs) set.add(id);
      else if (coverage.rangeRecords) for (let { start, end } of coverage.rangeRecords) for (let id = start; id <= end; id++) set.add(id);
      cache2.set(coverage, set);
    }
    return set;
  }
  coverageIndex(coverage, glyph) {
    if (glyph == null) glyph = this.glyphIterator.cur.id;
    switch (coverage.version) {
      case 1:
        return coverage.glyphs.indexOf(glyph);
      case 2:
        for (let range2 of coverage.rangeRecords) if (range2.start <= glyph && glyph <= range2.end) return range2.startCoverageIndex + glyph - range2.start;
    }
    return -1;
  }
  match(sequenceIndex, sequence, fn, matched) {
    let pos = this.glyphIterator.index;
    let glyph = this.glyphIterator.increment(sequenceIndex);
    let idx = 0;
    while (idx < sequence.length && glyph && fn(sequence[idx], glyph)) {
      if (matched) matched.push(this.glyphIterator.index);
      idx++;
      glyph = this.glyphIterator.next();
    }
    this.glyphIterator.index = pos;
    if (idx < sequence.length) return false;
    return matched || true;
  }
  sequenceMatches(sequenceIndex, sequence) {
    return this.match(sequenceIndex, sequence, (component, glyph) => component === glyph.id);
  }
  sequenceMatchIndices(sequenceIndex, sequence) {
    return this.match(sequenceIndex, sequence, (component, glyph) => {
      if (!(this.currentFeature in glyph.features)) return false;
      return component === glyph.id;
    }, []);
  }
  coverageSequenceMatches(sequenceIndex, sequence) {
    return this.match(sequenceIndex, sequence, (coverage, glyph) => this.coverageIndex(coverage, glyph.id) >= 0);
  }
  getClassID(glyph, classDef) {
    switch (classDef.version) {
      case 1:
        let i = glyph - classDef.startGlyph;
        if (i >= 0 && i < classDef.classValueArray.length) return classDef.classValueArray[i];
        break;
      case 2:
        for (let range2 of classDef.classRangeRecord) if (range2.start <= glyph && glyph <= range2.end) return range2.class;
    }
    return 0;
  }
  classSequenceMatches(sequenceIndex, sequence, classDef) {
    return this.match(sequenceIndex, sequence, (classID, glyph) => classID === this.getClassID(glyph.id, classDef));
  }
  applyContext(table) {
    let index, set;
    switch (table.version) {
      case 1:
        index = this.coverageIndex(table.coverage);
        if (index === -1) return false;
        set = table.ruleSets[index];
        for (let rule of set) if (this.sequenceMatches(1, rule.input)) return this.applyLookupList(rule.lookupRecords, rule.glyphCount);
        break;
      case 2:
        if (this.coverageIndex(table.coverage) === -1) return false;
        index = this.getClassID(this.glyphIterator.cur.id, table.classDef);
        if (index === -1) return false;
        set = table.classSet[index];
        for (let rule of set) if (this.classSequenceMatches(1, rule.classes, table.classDef)) return this.applyLookupList(rule.lookupRecords, rule.glyphCount);
        break;
      case 3:
        if (this.coverageSequenceMatches(0, table.coverages)) return this.applyLookupList(table.lookupRecords, table.glyphCount);
    }
    return false;
  }
  applyChainingContext(table) {
    let index;
    switch (table.version) {
      case 1:
        index = this.coverageIndex(table.coverage);
        if (index === -1) return false;
        let set = table.chainRuleSets[index];
        for (let rule of set) if (this.sequenceMatches(-rule.backtrack.length, [...rule.backtrack].reverse()) && this.sequenceMatches(1, rule.input) && this.sequenceMatches(1 + rule.input.length, rule.lookahead)) return this.applyLookupList(rule.lookupRecords, rule.inputGlyphCount);
        break;
      case 2:
        if (this.coverageIndex(table.coverage) === -1) return false;
        index = this.getClassID(this.glyphIterator.cur.id, table.inputClassDef);
        let rules = table.chainClassSet[index];
        if (!rules) return false;
        for (let rule of rules) if (this.classSequenceMatches(-rule.backtrack.length, [...rule.backtrack].reverse(), table.backtrackClassDef) && this.classSequenceMatches(1, rule.input, table.inputClassDef) && this.classSequenceMatches(1 + rule.input.length, rule.lookahead, table.lookaheadClassDef)) return this.applyLookupList(rule.lookupRecords, rule.inputGlyphCount);
        break;
      case 3:
        if (this.coverageSequenceMatches(-table.backtrackGlyphCount, [...table.backtrackCoverage].reverse()) && this.coverageSequenceMatches(0, table.inputCoverage) && this.coverageSequenceMatches(table.inputGlyphCount, table.lookaheadCoverage)) return this.applyLookupList(table.lookupRecords, table.inputGlyphCount);
    }
    return false;
  }
};
var GlyphInfo = class GlyphInfo2 {
  constructor(font, id, codePoints = [], features2) {
    this._font = font;
    this.codePoints = codePoints;
    this.id = id;
    this.features = {};
    if (Array.isArray(features2)) for (let i = 0; i < features2.length; i++) {
      let feature2 = features2[i];
      this.features[feature2] = true;
    }
    else if (typeof features2 === "object") Object.assign(this.features, features2);
    this.ligatureID = null;
    this.ligatureComponent = null;
    this.isLigated = false;
    this.cursiveAttachment = null;
    this.markAttachment = null;
    this.shaperInfo = null;
    this.substituted = false;
    this.isMultiplied = false;
  }
  get id() {
    return this._id;
  }
  set id(id) {
    this._id = id;
    this.substituted = true;
    let GDEF = this._font.GDEF;
    if (GDEF && GDEF.glyphClassDef) {
      let classID = OTProcessor.prototype.getClassID(id, GDEF.glyphClassDef);
      this.isBase = classID === 1;
      this.isLigature = classID === 2;
      this.isMark = classID === 3;
      this.markAttachmentType = GDEF.markAttachClassDef ? OTProcessor.prototype.getClassID(id, GDEF.markAttachClassDef) : 0;
    } else {
      this.isMark = this.codePoints.length > 0 && this.codePoints.every(isMark);
      this.isBase = !this.isMark;
      this.isLigature = this.codePoints.length > 1;
      this.markAttachmentType = 0;
    }
  }
  copy() {
    return new GlyphInfo2(this._font, this.id, this.codePoints, this.features);
  }
};
var VARIATION_FEATURES = ["rvrn"];
var COMMON_FEATURES = [
  "ccmp",
  "locl",
  "rlig",
  "mark",
  "mkmk"
];
var FRACTIONAL_FEATURES = [
  "frac",
  "numr",
  "dnom"
];
var HORIZONTAL_FEATURES = [
  "calt",
  "clig",
  "liga",
  "rclt",
  "curs",
  "kern"
];
var DIRECTIONAL_FEATURES = {
  ltr: ["ltra", "ltrm"],
  rtl: ["rtla", "rtlm"]
};
var DefaultShaper = class {
  static scripts = ["latn", "DFLT"];
  static zeroMarkWidths = "AFTER_GPOS";
  static plan(plan, glyphs, features2) {
    this.planPreprocessing(plan);
    this.planFeatures(plan);
    this.planPostprocessing(plan, features2);
    plan.assignGlobalFeatures(glyphs);
    this.assignFeatures(plan, glyphs);
  }
  static planPreprocessing(plan) {
    plan.add({
      global: [...VARIATION_FEATURES, ...DIRECTIONAL_FEATURES[plan.direction]],
      local: FRACTIONAL_FEATURES
    });
  }
  static planFeatures(plan) {
  }
  static planPostprocessing(plan, userFeatures) {
    plan.add([...COMMON_FEATURES, ...HORIZONTAL_FEATURES]);
    plan.setFeatureOverrides(userFeatures);
  }
  static reorderMarks(characters, start, end) {
  }
  static assignFeatures(plan, glyphs) {
    composeGlyphs(this, plan.font, glyphs);
    for (let i = 0; i < glyphs.length; i++) {
      let glyph = glyphs[i];
      if (glyph.codePoints[0] === 8260) {
        let start = i;
        let end = i + 1;
        while (start > 0 && isDigit(glyphs[start - 1].codePoints[0])) {
          glyphs[start - 1].features.numr = true;
          glyphs[start - 1].features.frac = true;
          start--;
        }
        while (end < glyphs.length && isDigit(glyphs[end].codePoints[0])) {
          glyphs[end].features.dnom = true;
          glyphs[end].features.frac = true;
          end++;
        }
        glyph.features.frac = true;
        i = end - 1;
      }
    }
  }
};
function composeGlyphs(shaper, font, glyphs) {
  let i = 0;
  while (i < glyphs.length) {
    if (glyphs[i].codePoints.length !== 1 || isMark(glyphs[i].codePoints[0])) {
      i++;
      continue;
    }
    let end = i + 1;
    while (end < glyphs.length && glyphs[end].codePoints.length === 1 && isMark(glyphs[end].codePoints[0])) end++;
    let input = [];
    for (let j = i; j < end; j++) input.push(glyphs[j].codePoints[0]);
    let composed = composeCodePoints(shaper, font, input);
    if (composed.length !== input.length || composed.some((cp, index) => cp !== input[index])) {
      let features2 = glyphs[i].features;
      let replacement = composed.map((cp) => new GlyphInfo(font, font.glyphForCodePoint(cp).id, [cp], features2));
      glyphs.splice(i, end - i, ...replacement);
    }
    i += composed.length;
  }
}
function composeCodePoints(shaper, font, codePoints) {
  if (codePoints.length === 1 && font.hasGlyphForCodePoint(codePoints[0])) return codePoints;
  let hasGlyph = (part) => font.hasGlyphForCodePoint(part.codePoint);
  let decomposed = [];
  for (let cp of codePoints) {
    let parts = Array.from(String.fromCodePoint(cp).normalize("NFD"), (c) => normalizationChar(c.codePointAt(0)));
    if (!parts.every(hasGlyph)) {
      parts = recompose(font, parts);
      if (!parts.every(hasGlyph)) parts = [normalizationChar(cp)];
    }
    decomposed.push(...parts);
  }
  for (let start = 0; start < decomposed.length; start++) if (decomposed[start].combiningClass > 0) {
    let end = start + 1;
    while (end < decomposed.length && decomposed[end].combiningClass > 0) end++;
    let marks = decomposed.slice(start, end).sort((a, b) => a.combiningClass - b.combiningClass);
    decomposed.splice(start, marks.length, ...marks);
    shaper.reorderMarks(decomposed, start, end);
    start = end;
  }
  return recompose(font, decomposed).map((part) => part.codePoint);
}
function recompose(font, characters) {
  let result = [];
  let starter = 0;
  let lastClass = 0;
  for (let character of characters) {
    let { codePoint, combiningClass } = character;
    if (result.length > 0 && isMark(codePoint) && (lastClass === 0 || lastClass < combiningClass)) {
      let composite = Array.from(String.fromCodePoint(result[starter].codePoint, codePoint).normalize("NFC"), (c) => c.codePointAt(0));
      if (composite.length === 1 && font.hasGlyphForCodePoint(composite[0])) {
        result[starter].codePoint = composite[0];
        continue;
      }
    }
    if (combiningClass === 0) starter = result.length;
    result.push(character);
    lastClass = combiningClass;
  }
  return result;
}
var COMBINING_CLASSES = {
  Not_Reordered: 0,
  Overlay: 1,
  Nukta: 7,
  Kana_Voicing: 8,
  Virama: 9,
  Attached_Below_Left: 200,
  Attached_Below: 202,
  Attached_Above: 214,
  Attached_Above_Right: 216,
  Below_Left: 218,
  Below: 220,
  Below_Right: 222,
  Left: 224,
  Right: 226,
  Above_Left: 228,
  Above: 230,
  Above_Right: 232,
  Double_Below: 233,
  Double_Above: 234,
  Iota_Subscript: 240
};
var MODIFIED_COMBINING_CLASSES = {
  10: 22,
  11: 15,
  12: 16,
  13: 17,
  14: 23,
  15: 18,
  16: 19,
  17: 20,
  18: 21,
  19: 14,
  20: 24,
  21: 12,
  22: 25,
  23: 13,
  24: 10,
  25: 11,
  27: 28,
  28: 29,
  29: 30,
  30: 31,
  31: 32,
  32: 33,
  33: 27,
  84: 4,
  91: 5,
  103: 3,
  130: 132,
  132: 131
};
var MODIFIED_COMBINING_CLASSES_BY_CODE_POINT = {
  6752: 254,
  4038: 254,
  3897: 127
};
function normalizationChar(codePoint) {
  let name = getCombiningClass(codePoint);
  let combiningClass = name.startsWith("CCC") ? Number(name.slice(3)) : COMBINING_CLASSES[name];
  return {
    codePoint,
    combiningClass: MODIFIED_COMBINING_CLASSES_BY_CODE_POINT[codePoint] ?? MODIFIED_COMBINING_CLASSES[combiningClass] ?? combiningClass
  };
}
var SHAPERS = /* @__PURE__ */ new Map();
registerShaper(DefaultShaper);
function registerShaper(shaper, scripts = shaper.scripts) {
  for (let script of scripts) SHAPERS.set(script, shaper);
}
function choose(script) {
  if (!Array.isArray(script)) script = [script];
  for (let s of script) {
    let shaper = SHAPERS.get(s);
    if (shaper) return shaper;
  }
  return DefaultShaper;
}

// node_modules/restructure/src/DecodeStream.js
var ENCODING_MAPPING = {
  utf16le: "utf-16le",
  ucs2: "utf-16le",
  utf16be: "utf-16be"
};
var DecodeStream = class {
  constructor(buffer) {
    this.buffer = buffer;
    this.view = new DataView(buffer.buffer, buffer.byteOffset, buffer.byteLength);
    this.pos = 0;
    this.length = this.buffer.length;
  }
  readString(length, encoding = "ascii") {
    encoding = ENCODING_MAPPING[encoding] || encoding;
    let buf = this.readBuffer(length);
    try {
      let decoder = new TextDecoder(encoding);
      return decoder.decode(buf);
    } catch (err) {
      return buf;
    }
  }
  readBuffer(length) {
    return this.buffer.slice(this.pos, this.pos += length);
  }
  readUInt24BE() {
    return (this.readUInt16BE() << 8) + this.readUInt8();
  }
  readUInt24LE() {
    return this.readUInt16LE() + (this.readUInt8() << 16);
  }
  readInt24BE() {
    return (this.readInt16BE() << 8) + this.readUInt8();
  }
  readInt24LE() {
    return this.readUInt16LE() + (this.readInt8() << 16);
  }
};
DecodeStream.TYPES = {
  UInt8: 1,
  UInt16: 2,
  UInt24: 3,
  UInt32: 4,
  Int8: 1,
  Int16: 2,
  Int24: 3,
  Int32: 4,
  Float: 4,
  Double: 8
};
for (let key of Object.getOwnPropertyNames(DataView.prototype)) {
  if (key.slice(0, 3) === "get") {
    let type = key.slice(3).replace("Ui", "UI");
    if (type === "Float32") {
      type = "Float";
    } else if (type === "Float64") {
      type = "Double";
    }
    let bytes = DecodeStream.TYPES[type];
    DecodeStream.prototype["read" + type + (bytes === 1 ? "" : "BE")] = function() {
      const ret = this.view[key](this.pos, false);
      this.pos += bytes;
      return ret;
    };
    if (bytes !== 1) {
      DecodeStream.prototype["read" + type + "LE"] = function() {
        const ret = this.view[key](this.pos, true);
        this.pos += bytes;
        return ret;
      };
    }
  }
}

// node_modules/restructure/src/EncodeStream.js
var textEncoder = new TextEncoder();
var isBigEndian2 = new Uint8Array(new Uint16Array([4660]).buffer)[0] == 18;
var EncodeStream = class {
  constructor(buffer) {
    this.buffer = buffer;
    this.view = new DataView(this.buffer.buffer, this.buffer.byteOffset, this.buffer.byteLength);
    this.pos = 0;
  }
  writeBuffer(buffer) {
    this.buffer.set(buffer, this.pos);
    this.pos += buffer.length;
  }
  writeString(string, encoding = "ascii") {
    let buf;
    switch (encoding) {
      case "utf16le":
      case "utf16-le":
      case "ucs2":
        buf = stringToUtf16(string, isBigEndian2);
        break;
      case "utf16be":
      case "utf16-be":
        buf = stringToUtf16(string, !isBigEndian2);
        break;
      case "utf8":
        buf = textEncoder.encode(string);
        break;
      case "ascii":
        buf = stringToAscii(string);
        break;
      default:
        throw new Error(`Unsupported encoding: ${encoding}`);
    }
    this.writeBuffer(buf);
  }
  writeUInt24BE(val) {
    this.buffer[this.pos++] = val >>> 16 & 255;
    this.buffer[this.pos++] = val >>> 8 & 255;
    this.buffer[this.pos++] = val & 255;
  }
  writeUInt24LE(val) {
    this.buffer[this.pos++] = val & 255;
    this.buffer[this.pos++] = val >>> 8 & 255;
    this.buffer[this.pos++] = val >>> 16 & 255;
  }
  writeInt24BE(val) {
    if (val >= 0) {
      this.writeUInt24BE(val);
    } else {
      this.writeUInt24BE(val + 16777215 + 1);
    }
  }
  writeInt24LE(val) {
    if (val >= 0) {
      this.writeUInt24LE(val);
    } else {
      this.writeUInt24LE(val + 16777215 + 1);
    }
  }
  fill(val, length) {
    if (length < this.buffer.length) {
      this.buffer.fill(val, this.pos, this.pos + length);
      this.pos += length;
    } else {
      const buf = new Uint8Array(length);
      buf.fill(val);
      this.writeBuffer(buf);
    }
  }
};
function stringToUtf16(string, swap3) {
  let buf = new Uint16Array(string.length);
  for (let i = 0; i < string.length; i++) {
    let code = string.charCodeAt(i);
    if (swap3) {
      code = code >> 8 | (code & 255) << 8;
    }
    buf[i] = code;
  }
  return new Uint8Array(buf.buffer);
}
function stringToAscii(string) {
  let buf = new Uint8Array(string.length);
  for (let i = 0; i < string.length; i++) {
    buf[i] = string.charCodeAt(i);
  }
  return buf;
}
for (let key of Object.getOwnPropertyNames(DataView.prototype)) {
  if (key.slice(0, 3) === "set") {
    let type = key.slice(3).replace("Ui", "UI");
    if (type === "Float32") {
      type = "Float";
    } else if (type === "Float64") {
      type = "Double";
    }
    let bytes = DecodeStream.TYPES[type];
    EncodeStream.prototype["write" + type + (bytes === 1 ? "" : "BE")] = function(value) {
      this.view[key](this.pos, value, false);
      this.pos += bytes;
    };
    if (bytes !== 1) {
      EncodeStream.prototype["write" + type + "LE"] = function(value) {
        this.view[key](this.pos, value, true);
        this.pos += bytes;
      };
    }
  }
}

// node_modules/restructure/src/Base.js
var Base = class {
  fromBuffer(buffer) {
    let stream = new DecodeStream(buffer);
    return this.decode(stream);
  }
  toBuffer(value) {
    let size = this.size(value);
    let buffer = new Uint8Array(size);
    let stream = new EncodeStream(buffer);
    this.encode(stream, value);
    return buffer;
  }
};

// node_modules/restructure/src/Number.js
var NumberT = class extends Base {
  constructor(type, endian = "BE") {
    super();
    this.type = type;
    this.endian = endian;
    this.fn = this.type;
    if (this.type[this.type.length - 1] !== "8") {
      this.fn += this.endian;
    }
  }
  size() {
    return DecodeStream.TYPES[this.type];
  }
  decode(stream) {
    return stream[`read${this.fn}`]();
  }
  encode(stream, val) {
    return stream[`write${this.fn}`](val);
  }
};
var uint8 = new NumberT("UInt8");
var uint16be = new NumberT("UInt16", "BE");
var uint16 = uint16be;
var uint16le = new NumberT("UInt16", "LE");
var uint24be = new NumberT("UInt24", "BE");
var uint24 = uint24be;
var uint24le = new NumberT("UInt24", "LE");
var uint32be = new NumberT("UInt32", "BE");
var uint32 = uint32be;
var uint32le = new NumberT("UInt32", "LE");
var int8 = new NumberT("Int8");
var int16be = new NumberT("Int16", "BE");
var int16 = int16be;
var int16le = new NumberT("Int16", "LE");
var int24be = new NumberT("Int24", "BE");
var int24le = new NumberT("Int24", "LE");
var int32be = new NumberT("Int32", "BE");
var int32 = int32be;
var int32le = new NumberT("Int32", "LE");
var floatbe = new NumberT("Float", "BE");
var floatle = new NumberT("Float", "LE");
var doublebe = new NumberT("Double", "BE");
var doublele = new NumberT("Double", "LE");
var Fixed = class extends NumberT {
  constructor(size, endian, fracBits = size >> 1) {
    super(`Int${size}`, endian);
    this._point = 1 << fracBits;
  }
  decode(stream) {
    return super.decode(stream) / this._point;
  }
  encode(stream, val) {
    return super.encode(stream, val * this._point | 0);
  }
};
var fixed16be = new Fixed(16, "BE");
var fixed16 = fixed16be;
var fixed16le = new Fixed(16, "LE");
var fixed32be = new Fixed(32, "BE");
var fixed32 = fixed32be;
var fixed32le = new Fixed(32, "LE");

// node_modules/restructure/src/utils.js
function resolveLength(length, stream, parent) {
  let res;
  if (typeof length === "number") {
    res = length;
  } else if (typeof length === "function") {
    res = length.call(parent, parent);
  } else if (parent && typeof length === "string") {
    res = parent[length];
  } else if (stream && length instanceof NumberT) {
    res = length.decode(stream);
  }
  if (isNaN(res)) {
    throw new Error("Not a fixed size");
  }
  return res;
}
var PropertyDescriptor = class {
  constructor(opts = {}) {
    this.enumerable = true;
    this.configurable = true;
    for (let key in opts) {
      const val = opts[key];
      this[key] = val;
    }
  }
};

// node_modules/restructure/src/Array.js
var ArrayT = class extends Base {
  constructor(type, length, lengthType = "count") {
    super();
    this.type = type;
    this.length = length;
    this.lengthType = lengthType;
  }
  decode(stream, parent) {
    let length;
    const { pos } = stream;
    const res = [];
    let ctx = parent;
    if (this.length != null) {
      length = resolveLength(this.length, stream, parent);
    }
    if (this.length instanceof NumberT) {
      Object.defineProperties(res, {
        parent: { value: parent },
        _startOffset: { value: pos },
        _currentOffset: { value: 0, writable: true },
        _length: { value: length }
      });
      ctx = res;
    }
    if (length == null || this.lengthType === "bytes") {
      const target = length != null ? stream.pos + length : (parent != null ? parent._length : void 0) ? parent._startOffset + parent._length : stream.length;
      while (stream.pos < target) {
        res.push(this.type.decode(stream, ctx));
      }
    } else {
      for (let i = 0, end = length; i < end; i++) {
        res.push(this.type.decode(stream, ctx));
      }
    }
    return res;
  }
  size(array, ctx, includePointers = true) {
    if (!array) {
      return this.type.size(null, ctx) * resolveLength(this.length, null, ctx);
    }
    let size = 0;
    if (this.length instanceof NumberT) {
      size += this.length.size();
      ctx = { parent: ctx, pointerSize: 0 };
    }
    for (let item of array) {
      size += this.type.size(item, ctx);
    }
    if (ctx && includePointers && this.length instanceof NumberT) {
      size += ctx.pointerSize;
    }
    return size;
  }
  encode(stream, array, parent) {
    let ctx = parent;
    if (this.length instanceof NumberT) {
      ctx = {
        pointers: [],
        startOffset: stream.pos,
        parent
      };
      ctx.pointerOffset = stream.pos + this.size(array, ctx, false);
      this.length.encode(stream, array.length);
    }
    for (let item of array) {
      this.type.encode(stream, item, ctx);
    }
    if (this.length instanceof NumberT) {
      let i = 0;
      while (i < ctx.pointers.length) {
        const ptr2 = ctx.pointers[i++];
        ptr2.type.encode(stream, ptr2.val, ptr2.parent);
      }
    }
  }
};

// node_modules/restructure/src/LazyArray.js
var LazyArray = class extends ArrayT {
  decode(stream, parent) {
    const { pos } = stream;
    const length = resolveLength(this.length, stream, parent);
    if (this.length instanceof NumberT) {
      parent = {
        parent,
        _startOffset: pos,
        _currentOffset: 0,
        _length: length
      };
    }
    const res = new LazyArrayValue(this.type, length, stream, parent);
    stream.pos += length * this.type.size(null, parent);
    return res;
  }
  size(val, ctx) {
    if (val instanceof LazyArrayValue) {
      val = val.toArray();
    }
    return super.size(val, ctx);
  }
  encode(stream, val, ctx) {
    if (val instanceof LazyArrayValue) {
      val = val.toArray();
    }
    return super.encode(stream, val, ctx);
  }
};
var LazyArrayValue = class {
  constructor(type, length, stream, ctx) {
    this.type = type;
    this.length = length;
    this.stream = stream;
    this.ctx = ctx;
    this.base = this.stream.pos;
    this.items = [];
  }
  get(index) {
    if (index < 0 || index >= this.length) {
      return void 0;
    }
    if (this.items[index] == null) {
      const { pos } = this.stream;
      this.stream.pos = this.base + this.type.size(null, this.ctx) * index;
      this.items[index] = this.type.decode(this.stream, this.ctx);
      this.stream.pos = pos;
    }
    return this.items[index];
  }
  toArray() {
    const result = [];
    for (let i = 0, end = this.length; i < end; i++) {
      result.push(this.get(i));
    }
    return result;
  }
};

// node_modules/restructure/src/Bitfield.js
var Bitfield = class extends Base {
  constructor(type, flags = []) {
    super();
    this.type = type;
    this.flags = flags;
  }
  decode(stream) {
    const val = this.type.decode(stream);
    const res = {};
    for (let i = 0; i < this.flags.length; i++) {
      const flag = this.flags[i];
      if (flag != null) {
        res[flag] = !!(val & 1 << i);
      }
    }
    return res;
  }
  size() {
    return this.type.size();
  }
  encode(stream, keys) {
    let val = 0;
    for (let i = 0; i < this.flags.length; i++) {
      const flag = this.flags[i];
      if (flag != null) {
        if (keys[flag]) {
          val |= 1 << i;
        }
      }
    }
    return this.type.encode(stream, val);
  }
};

// node_modules/restructure/src/Buffer.js
var BufferT = class extends Base {
  constructor(length) {
    super();
    this.length = length;
  }
  decode(stream, parent) {
    const length = resolveLength(this.length, stream, parent);
    return stream.readBuffer(length);
  }
  size(val, parent) {
    if (!val) {
      return resolveLength(this.length, null, parent);
    }
    let len = val.length;
    if (this.length instanceof NumberT) {
      len += this.length.size();
    }
    return len;
  }
  encode(stream, buf, parent) {
    if (this.length instanceof NumberT) {
      this.length.encode(stream, buf.length);
    }
    return stream.writeBuffer(buf);
  }
};

// node_modules/restructure/src/Optional.js
var Optional = class extends Base {
  constructor(type, condition = true) {
    super();
    this.type = type;
    this.condition = condition;
  }
  decode(stream, parent) {
    let { condition } = this;
    if (typeof condition === "function") {
      condition = condition.call(parent, parent);
    }
    if (condition) {
      return this.type.decode(stream, parent);
    }
  }
  size(val, parent) {
    let { condition } = this;
    if (typeof condition === "function") {
      condition = condition.call(parent, parent);
    }
    if (condition) {
      return this.type.size(val, parent);
    } else {
      return 0;
    }
  }
  encode(stream, val, parent) {
    let { condition } = this;
    if (typeof condition === "function") {
      condition = condition.call(parent, parent);
    }
    if (condition) {
      return this.type.encode(stream, val, parent);
    }
  }
};

// node_modules/restructure/src/Reserved.js
var Reserved = class extends Base {
  constructor(type, count = 1) {
    super();
    this.type = type;
    this.count = count;
  }
  decode(stream, parent) {
    stream.pos += this.size(null, parent);
    return void 0;
  }
  size(data, parent) {
    const count = resolveLength(this.count, null, parent);
    return this.type.size() * count;
  }
  encode(stream, val, parent) {
    return stream.fill(0, this.size(val, parent));
  }
};

// node_modules/restructure/src/String.js
var StringT = class extends Base {
  constructor(length, encoding = "ascii") {
    super();
    this.length = length;
    this.encoding = encoding;
  }
  decode(stream, parent) {
    let length, pos;
    let { encoding } = this;
    if (typeof encoding === "function") {
      encoding = encoding.call(parent, parent) || "ascii";
    }
    let width = encodingWidth(encoding);
    if (this.length != null) {
      length = resolveLength(this.length, stream, parent);
    } else {
      let buffer;
      ({ buffer, length, pos } = stream);
      while (pos < length - width + 1 && (buffer[pos] !== 0 || width === 2 && buffer[pos + 1] !== 0)) {
        pos += width;
      }
      length = pos - stream.pos;
    }
    const string = stream.readString(length, encoding);
    if (this.length == null && stream.pos < stream.length) {
      stream.pos += width;
    }
    return string;
  }
  size(val, parent) {
    if (val === void 0 || val === null) {
      return resolveLength(this.length, null, parent);
    }
    let { encoding } = this;
    if (typeof encoding === "function") {
      encoding = encoding.call(parent != null ? parent.val : void 0, parent != null ? parent.val : void 0) || "ascii";
    }
    if (encoding === "utf16be") {
      encoding = "utf16le";
    }
    let size = byteLength(val, encoding);
    if (this.length instanceof NumberT) {
      size += this.length.size();
    }
    if (this.length == null) {
      size += encodingWidth(encoding);
    }
    return size;
  }
  encode(stream, val, parent) {
    let { encoding } = this;
    if (typeof encoding === "function") {
      encoding = encoding.call(parent != null ? parent.val : void 0, parent != null ? parent.val : void 0) || "ascii";
    }
    if (this.length instanceof NumberT) {
      this.length.encode(stream, byteLength(val, encoding));
    }
    stream.writeString(val, encoding);
    if (this.length == null) {
      return encodingWidth(encoding) == 2 ? stream.writeUInt16LE(0) : stream.writeUInt8(0);
    }
  }
};
function encodingWidth(encoding) {
  switch (encoding) {
    case "ascii":
    case "utf8":
      return 1;
    case "utf16le":
    case "utf16-le":
    case "utf-16be":
    case "utf-16le":
    case "utf16be":
    case "utf16-be":
    case "ucs2":
      return 2;
    default:
      return 1;
  }
}
function byteLength(string, encoding) {
  switch (encoding) {
    case "ascii":
      return string.length;
    case "utf8":
      let len = 0;
      for (let i = 0; i < string.length; i++) {
        let c = string.charCodeAt(i);
        if (c >= 55296 && c <= 56319 && i < string.length - 1) {
          let c2 = string.charCodeAt(++i);
          if ((c2 & 64512) === 56320) {
            c = ((c & 1023) << 10) + (c2 & 1023) + 65536;
          } else {
            i--;
          }
        }
        if ((c & 4294967168) === 0) {
          len++;
        } else if ((c & 4294965248) === 0) {
          len += 2;
        } else if ((c & 4294901760) === 0) {
          len += 3;
        } else if ((c & 4292870144) === 0) {
          len += 4;
        }
      }
      return len;
    case "utf16le":
    case "utf16-le":
    case "utf16be":
    case "utf16-be":
    case "ucs2":
      return string.length * 2;
    default:
      throw new Error("Unknown encoding " + encoding);
  }
}

// node_modules/restructure/src/Struct.js
var Struct = class extends Base {
  constructor(fields = {}) {
    super();
    this.fields = fields;
  }
  decode(stream, parent, length = 0) {
    const res = this._setup(stream, parent, length);
    this._parseFields(stream, res, this.fields);
    if (this.process != null) {
      this.process.call(res, stream);
    }
    return res;
  }
  _setup(stream, parent, length) {
    const res = {};
    Object.defineProperties(res, {
      parent: { value: parent },
      _startOffset: { value: stream.pos },
      _currentOffset: { value: 0, writable: true },
      _length: { value: length }
    });
    return res;
  }
  _parseFields(stream, res, fields) {
    for (let key in fields) {
      var val;
      const type = fields[key];
      if (typeof type === "function") {
        val = type.call(res, res);
      } else {
        val = type.decode(stream, res);
      }
      if (val !== void 0) {
        if (val instanceof PropertyDescriptor) {
          Object.defineProperty(res, key, val);
        } else {
          res[key] = val;
        }
      }
      res._currentOffset = stream.pos - res._startOffset;
    }
  }
  size(val, parent, includePointers = true) {
    if (val == null) {
      val = {};
    }
    const ctx = {
      parent,
      val,
      pointerSize: 0
    };
    if (this.preEncode != null) {
      this.preEncode.call(val);
    }
    let size = 0;
    for (let key in this.fields) {
      const type = this.fields[key];
      if (type.size != null) {
        size += type.size(val[key], ctx);
      }
    }
    if (includePointers) {
      size += ctx.pointerSize;
    }
    return size;
  }
  encode(stream, val, parent) {
    let type;
    if (this.preEncode != null) {
      this.preEncode.call(val, stream);
    }
    const ctx = {
      pointers: [],
      startOffset: stream.pos,
      parent,
      val,
      pointerSize: 0
    };
    ctx.pointerOffset = stream.pos + this.size(val, ctx, false);
    for (let key in this.fields) {
      type = this.fields[key];
      if (type.encode != null) {
        type.encode(stream, val[key], ctx);
      }
    }
    let i = 0;
    while (i < ctx.pointers.length) {
      const ptr2 = ctx.pointers[i++];
      ptr2.type.encode(stream, ptr2.val, ptr2.parent);
    }
  }
};

// node_modules/restructure/src/VersionedStruct.js
var getPath = (object, pathArray) => {
  return pathArray.reduce((prevObj, key) => prevObj && prevObj[key], object);
};
var VersionedStruct = class _VersionedStruct extends Struct {
  constructor(type, versions2 = {}) {
    super();
    this.type = type;
    this.versions = versions2;
    if (typeof type === "string") {
      this.versionPath = type.split(".");
    }
  }
  decode(stream, parent, length = 0) {
    const res = this._setup(stream, parent, length);
    if (typeof this.type === "string") {
      res.version = getPath(parent, this.versionPath);
    } else {
      res.version = this.type.decode(stream);
    }
    if (this.versions.header) {
      this._parseFields(stream, res, this.versions.header);
    }
    const fields = this.versions[res.version];
    if (fields == null) {
      throw new Error(`Unknown version ${res.version}`);
    }
    if (fields instanceof _VersionedStruct) {
      return fields.decode(stream, parent);
    }
    this._parseFields(stream, res, fields);
    if (this.process != null) {
      this.process.call(res, stream);
    }
    return res;
  }
  size(val, parent, includePointers = true) {
    let key, type;
    if (!val) {
      throw new Error("Not a fixed size");
    }
    if (this.preEncode != null) {
      this.preEncode.call(val);
    }
    const ctx = {
      parent,
      val,
      pointerSize: 0
    };
    let size = 0;
    if (typeof this.type !== "string") {
      size += this.type.size(val.version, ctx);
    }
    if (this.versions.header) {
      for (key in this.versions.header) {
        type = this.versions.header[key];
        if (type.size != null) {
          size += type.size(val[key], ctx);
        }
      }
    }
    const fields = this.versions[val.version];
    if (fields == null) {
      throw new Error(`Unknown version ${val.version}`);
    }
    for (key in fields) {
      type = fields[key];
      if (type.size != null) {
        size += type.size(val[key], ctx);
      }
    }
    if (includePointers) {
      size += ctx.pointerSize;
    }
    return size;
  }
  encode(stream, val, parent) {
    let key, type;
    if (this.preEncode != null) {
      this.preEncode.call(val, stream);
    }
    const ctx = {
      pointers: [],
      startOffset: stream.pos,
      parent,
      val,
      pointerSize: 0
    };
    ctx.pointerOffset = stream.pos + this.size(val, ctx, false);
    if (typeof this.type !== "string") {
      this.type.encode(stream, val.version);
    }
    if (this.versions.header) {
      for (key in this.versions.header) {
        type = this.versions.header[key];
        if (type.encode != null) {
          type.encode(stream, val[key], ctx);
        }
      }
    }
    const fields = this.versions[val.version];
    for (key in fields) {
      type = fields[key];
      if (type.encode != null) {
        type.encode(stream, val[key], ctx);
      }
    }
    let i = 0;
    while (i < ctx.pointers.length) {
      const ptr2 = ctx.pointers[i++];
      ptr2.type.encode(stream, ptr2.val, ptr2.parent);
    }
  }
};

// node_modules/restructure/src/Pointer.js
var Pointer = class extends Base {
  constructor(offsetType, type, options = {}) {
    super();
    this.offsetType = offsetType;
    this.type = type;
    this.options = options;
    if (this.type === "void") {
      this.type = null;
    }
    if (this.options.type == null) {
      this.options.type = "local";
    }
    if (this.options.allowNull == null) {
      this.options.allowNull = true;
    }
    if (this.options.nullValue == null) {
      this.options.nullValue = 0;
    }
    if (this.options.lazy == null) {
      this.options.lazy = false;
    }
    if (this.options.relativeTo) {
      if (typeof this.options.relativeTo !== "function") {
        throw new Error("relativeTo option must be a function");
      }
      this.relativeToGetter = options.relativeTo;
    }
  }
  decode(stream, ctx) {
    const offset = this.offsetType.decode(stream, ctx);
    if (offset === this.options.nullValue && this.options.allowNull) {
      return null;
    }
    let relative;
    switch (this.options.type) {
      case "local":
        relative = ctx._startOffset;
        break;
      case "immediate":
        relative = stream.pos - this.offsetType.size();
        break;
      case "parent":
        relative = ctx.parent._startOffset;
        break;
      default:
        var c = ctx;
        while (c.parent) {
          c = c.parent;
        }
        relative = c._startOffset || 0;
    }
    if (this.options.relativeTo) {
      relative += this.relativeToGetter(ctx);
    }
    const ptr2 = offset + relative;
    if (this.type != null) {
      let val = null;
      const decodeValue = () => {
        if (val != null) {
          return val;
        }
        const { pos } = stream;
        stream.pos = ptr2;
        val = this.type.decode(stream, ctx);
        stream.pos = pos;
        return val;
      };
      if (this.options.lazy) {
        return new PropertyDescriptor({
          get: decodeValue
        });
      }
      return decodeValue();
    } else {
      return ptr2;
    }
  }
  size(val, ctx) {
    const parent = ctx;
    switch (this.options.type) {
      case "local":
      case "immediate":
        break;
      case "parent":
        ctx = ctx.parent;
        break;
      default:
        while (ctx.parent) {
          ctx = ctx.parent;
        }
    }
    let { type } = this;
    if (type == null) {
      if (!(val instanceof VoidPointer)) {
        throw new Error("Must be a VoidPointer");
      }
      ({ type } = val);
      val = val.value;
    }
    if (val && ctx) {
      let size = type.size(val, parent);
      ctx.pointerSize += size;
    }
    return this.offsetType.size();
  }
  encode(stream, val, ctx) {
    let relative;
    const parent = ctx;
    if (val == null) {
      this.offsetType.encode(stream, this.options.nullValue);
      return;
    }
    switch (this.options.type) {
      case "local":
        relative = ctx.startOffset;
        break;
      case "immediate":
        relative = stream.pos + this.offsetType.size(val, parent);
        break;
      case "parent":
        ctx = ctx.parent;
        relative = ctx.startOffset;
        break;
      default:
        relative = 0;
        while (ctx.parent) {
          ctx = ctx.parent;
        }
    }
    if (this.options.relativeTo) {
      relative += this.relativeToGetter(parent.val);
    }
    this.offsetType.encode(stream, ctx.pointerOffset - relative);
    let { type } = this;
    if (type == null) {
      if (!(val instanceof VoidPointer)) {
        throw new Error("Must be a VoidPointer");
      }
      ({ type } = val);
      val = val.value;
    }
    ctx.pointers.push({
      type,
      val,
      parent
    });
    return ctx.pointerOffset += type.size(val, parent);
  }
};
var VoidPointer = class {
  constructor(type, value) {
    this.type = type;
    this.value = value;
  }
};

// node_modules/fontkit/dist/node/core.js
var formats = [];
function registerFormat(format) {
  formats.push(format);
}
function create(buffer, postscriptName) {
  for (let i = 0; i < formats.length; i++) {
    let format = formats[i];
    if (format.probe(buffer)) {
      let font = new format(new DecodeStream(buffer));
      if (postscriptName) return font.getFont(postscriptName);
      return font;
    }
  }
  throw new Error("Unknown font format");
}
var defaultLanguage = "en";

// node_modules/fontkit/dist/node/chunks/utils-CFg_hN5E.js
function binarySearch(arr, cmp) {
  let min = 0;
  let max = arr.length - 1;
  while (min <= max) {
    let mid = min + max >> 1;
    let res = cmp(arr[mid]);
    if (res < 0) max = mid - 1;
    else if (res > 0) min = mid + 1;
    else return mid;
  }
  return -1;
}
function range(index, end) {
  let range2 = [];
  while (index < end) range2.push(index++);
  return range2;
}
var asciiDecoder = new TextDecoder("ascii");
function decodeBase64(b64) {
  const binary = atob(b64);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) out[i] = binary.charCodeAt(i);
  return out;
}
var Version16Dot16 = class {
  fromBuffer(buffer) {
    let stream = new DecodeStream(buffer);
    return this.decode(stream);
  }
  toBuffer(value) {
    let size = this.size(value);
    let buffer = new Uint8Array(size);
    let stream = new EncodeStream(buffer);
    this.encode(stream, value);
    return buffer;
  }
  size() {
    return 4;
  }
  decode(stream) {
    return stream.readUInt16BE() + (stream.readUInt16BE() >> 12) / 10;
  }
  encode(stream, val) {
    let major = Math.trunc(val);
    let minor = (val - major) * 10;
    stream.writeUInt16BE(major);
    return stream.writeUInt16BE(minor << 12);
  }
};
var version16Dot16 = new Version16Dot16();

// node_modules/fontkit/dist/node/formats/TTFFont.js
function cache(Class, members) {
  for (let [key, mode] of Object.entries(members)) {
    let descriptor = Object.getOwnPropertyDescriptor(Class.prototype, key);
    if (mode !== "once" && mode !== "key") throw new TypeError(`Unknown cache mode for ${key}: ${mode}`);
    if (!descriptor || !descriptor.get && typeof descriptor.value !== "function") throw new TypeError(`Cannot cache ${key}: expected an own getter or method`);
    if (descriptor.get) {
      if (mode !== "once") throw new TypeError(`Cannot cache getter ${key} by argument`);
      let get = descriptor.get;
      descriptor.get = function() {
        let value = get.call(this);
        Object.defineProperty(this, key, { value });
        return value;
      };
    } else {
      let fn = descriptor.value;
      descriptor = {
        configurable: descriptor.configurable,
        enumerable: descriptor.enumerable,
        get() {
          let memoized;
          if (mode === "once") {
            let computed = false;
            let value;
            memoized = function() {
              if (!computed) {
                value = fn.call(this);
                computed = true;
              }
              return value;
            };
          } else {
            let values = /* @__PURE__ */ new Map();
            memoized = function(arg) {
              let value = values.get(arg);
              if (value !== void 0 || values.has(arg)) return value;
              value = fn.call(this, arg);
              values.set(arg, value);
              return value;
            };
          }
          Object.defineProperty(this, key, { value: memoized });
          return memoized;
        }
      };
    }
    Object.defineProperty(Class.prototype, key, descriptor);
  }
}
var SubHeader = new Struct({
  firstCode: uint16,
  entryCount: uint16,
  idDelta: int16,
  idRangeOffset: uint16
});
var CmapGroup = new Struct({
  startCharCode: uint32,
  endCharCode: uint32,
  glyphID: uint32
});
var UnicodeValueRange = new Struct({
  startUnicodeValue: uint24,
  additionalCount: uint8
});
var UVSMapping = new Struct({
  unicodeValue: uint24,
  glyphID: uint16
});
var DefaultUVS = new ArrayT(UnicodeValueRange, uint32);
var NonDefaultUVS = new ArrayT(UVSMapping, uint32);
var VarSelectorRecord = new Struct({
  varSelector: uint24,
  defaultUVS: new Pointer(uint32, DefaultUVS, { type: "parent" }),
  nonDefaultUVS: new Pointer(uint32, NonDefaultUVS, { type: "parent" })
});
var CmapSubtable = new VersionedStruct(uint16, {
  0: {
    length: uint16,
    language: uint16,
    codeMap: new LazyArray(uint8, 256)
  },
  2: {
    length: uint16,
    language: uint16,
    subHeaderKeys: new ArrayT(uint16, 256),
    subHeaderCount: (t) => Math.max.apply(Math, t.subHeaderKeys),
    subHeaders: new LazyArray(SubHeader, "subHeaderCount"),
    glyphIndexArray: new LazyArray(uint16, "subHeaderCount")
  },
  4: {
    length: uint16,
    language: uint16,
    segCountX2: uint16,
    segCount: (t) => t.segCountX2 >> 1,
    searchRange: uint16,
    entrySelector: uint16,
    rangeShift: uint16,
    endCode: new LazyArray(uint16, "segCount"),
    reservedPad: new Reserved(uint16),
    startCode: new LazyArray(uint16, "segCount"),
    idDelta: new LazyArray(int16, "segCount"),
    idRangeOffset: new LazyArray(uint16, "segCount"),
    glyphIndexArray: new LazyArray(uint16, (t) => (t.length - t._currentOffset) / 2)
  },
  6: {
    length: uint16,
    language: uint16,
    firstCode: uint16,
    entryCount: uint16,
    glyphIndices: new LazyArray(uint16, "entryCount")
  },
  8: {
    reserved: new Reserved(uint16),
    length: uint32,
    language: uint16,
    is32: new LazyArray(uint8, 8192),
    nGroups: uint32,
    groups: new LazyArray(CmapGroup, "nGroups")
  },
  10: {
    reserved: new Reserved(uint16),
    length: uint32,
    language: uint32,
    firstCode: uint32,
    entryCount: uint32,
    glyphIndices: new LazyArray(uint16, "entryCount")
  },
  12: {
    reserved: new Reserved(uint16),
    length: uint32,
    language: uint32,
    nGroups: uint32,
    groups: new LazyArray(CmapGroup, "nGroups")
  },
  13: {
    reserved: new Reserved(uint16),
    length: uint32,
    language: uint32,
    nGroups: uint32,
    groups: new LazyArray(CmapGroup, "nGroups")
  },
  14: {
    length: uint32,
    numRecords: uint32,
    varSelectors: new LazyArray(VarSelectorRecord, "numRecords")
  }
});
var CmapEntry = new Struct({
  platformID: uint16,
  encodingID: uint16,
  table: new Pointer(uint32, CmapSubtable, {
    type: "parent",
    lazy: true
  })
});
var cmap_default = new Struct({
  version: uint16,
  numSubtables: uint16,
  tables: new ArrayT(CmapEntry, "numSubtables")
});
var head_default = new Struct({
  version: int32,
  revision: int32,
  checkSumAdjustment: uint32,
  magicNumber: uint32,
  flags: uint16,
  unitsPerEm: uint16,
  created: new ArrayT(int32, 2),
  modified: new ArrayT(int32, 2),
  xMin: int16,
  yMin: int16,
  xMax: int16,
  yMax: int16,
  macStyle: new Bitfield(uint16, [
    "bold",
    "italic",
    "underline",
    "outline",
    "shadow",
    "condensed",
    "extended"
  ]),
  lowestRecPPEM: uint16,
  fontDirectionHint: int16,
  indexToLocFormat: int16,
  glyphDataFormat: int16
});
var hhea_default = new Struct({
  version: int32,
  ascent: int16,
  descent: int16,
  lineGap: int16,
  advanceWidthMax: uint16,
  minLeftSideBearing: int16,
  minRightSideBearing: int16,
  xMaxExtent: int16,
  caretSlopeRise: int16,
  caretSlopeRun: int16,
  caretOffset: int16,
  reserved: new Reserved(int16, 4),
  metricDataFormat: int16,
  numberOfMetrics: uint16
});
var HmtxEntry = new Struct({
  advance: uint16,
  bearing: int16
});
var hmtx_default = new Struct({
  metrics: new LazyArray(HmtxEntry, (t) => t.parent.hhea.numberOfMetrics),
  bearings: new LazyArray(int16, (t) => t.parent.maxp.numGlyphs - t.parent.hhea.numberOfMetrics)
});
var maxp_default = new Struct({
  version: version16Dot16,
  numGlyphs: uint16,
  maxPoints: uint16,
  maxContours: uint16,
  maxComponentPoints: uint16,
  maxComponentContours: uint16,
  maxZones: uint16,
  maxTwilightPoints: uint16,
  maxStorage: uint16,
  maxFunctionDefs: uint16,
  maxInstructionDefs: uint16,
  maxStackElements: uint16,
  maxSizeOfInstructions: uint16,
  maxComponentElements: uint16,
  maxComponentDepth: uint16
});
function getEncoding(platformID, encodingID, languageID = 0) {
  if (platformID === 1 && MAC_LANGUAGE_ENCODINGS[languageID]) return MAC_LANGUAGE_ENCODINGS[languageID];
  return ENCODINGS[platformID][encodingID];
}
var SINGLE_BYTE_ENCODINGS = /* @__PURE__ */ new Set([
  "x-mac-roman",
  "x-mac-cyrillic",
  "iso-8859-6",
  "iso-8859-8"
]);
var MAC_ENCODINGS = {
  "x-mac-croatian": "\xC4\xC5\xC7\xC9\xD1\xD6\xDC\xE1\xE0\xE2\xE4\xE3\xE5\xE7\xE9\xE8\xEA\xEB\xED\xEC\xEE\xEF\xF1\xF3\xF2\xF4\xF6\xF5\xFA\xF9\xFB\xFC\u2020\xB0\xA2\xA3\xA7\u2022\xB6\xDF\xAE\u0160\u2122\xB4\xA8\u2260\u017D\xD8\u221E\xB1\u2264\u2265\u2206\xB5\u2202\u2211\u220F\u0161\u222B\xAA\xBA\u03A9\u017E\xF8\xBF\xA1\xAC\u221A\u0192\u2248\u0106\xAB\u010C\u2026\xA0\xC0\xC3\xD5\u0152\u0153\u0110\u2014\u201C\u201D\u2018\u2019\xF7\u25CA\uF8FF\xA9\u2044\u20AC\u2039\u203A\xC6\xBB\u2013\xB7\u201A\u201E\u2030\xC2\u0107\xC1\u010D\xC8\xCD\xCE\xCF\xCC\xD3\xD4\u0111\xD2\xDA\xDB\xD9\u0131\u02C6\u02DC\xAF\u03C0\xCB\u02DA\xB8\xCA\xE6\u02C7",
  "x-mac-gaelic": "\xC4\xC5\xC7\xC9\xD1\xD6\xDC\xE1\xE0\xE2\xE4\xE3\xE5\xE7\xE9\xE8\xEA\xEB\xED\xEC\xEE\xEF\xF1\xF3\xF2\xF4\xF6\xF5\xFA\xF9\xFB\xFC\u2020\xB0\xA2\xA3\xA7\u2022\xB6\xDF\xAE\xA9\u2122\xB4\xA8\u2260\xC6\xD8\u1E02\xB1\u2264\u2265\u1E03\u010A\u010B\u1E0A\u1E0B\u1E1E\u1E1F\u0120\u0121\u1E40\xE6\xF8\u1E41\u1E56\u1E57\u027C\u0192\u017F\u1E60\xAB\xBB\u2026\xA0\xC0\xC3\xD5\u0152\u0153\u2013\u2014\u201C\u201D\u2018\u2019\u1E61\u1E9B\xFF\u0178\u1E6A\u20AC\u2039\u203A\u0176\u0177\u1E6B\xB7\u1EF2\u1EF3\u204A\xC2\xCA\xC1\xCB\xC8\xCD\xCE\xCF\xCC\xD3\xD4\u2663\xD2\xDA\xDB\xD9\u0131\xDD\xFD\u0174\u0175\u1E84\u1E85\u1E80\u1E81\u1E82\u1E83",
  "x-mac-greek": "\xC4\xB9\xB2\xC9\xB3\xD6\xDC\u0385\xE0\xE2\xE4\u0384\xA8\xE7\xE9\xE8\xEA\xEB\xA3\u2122\xEE\xEF\u2022\xBD\u2030\xF4\xF6\xA6\u20AC\xF9\xFB\xFC\u2020\u0393\u0394\u0398\u039B\u039E\u03A0\xDF\xAE\xA9\u03A3\u03AA\xA7\u2260\xB0\xB7\u0391\xB1\u2264\u2265\xA5\u0392\u0395\u0396\u0397\u0399\u039A\u039C\u03A6\u03AB\u03A8\u03A9\u03AC\u039D\xAC\u039F\u03A1\u2248\u03A4\xAB\xBB\u2026\xA0\u03A5\u03A7\u0386\u0388\u0153\u2013\u2015\u201C\u201D\u2018\u2019\xF7\u0389\u038A\u038C\u038E\u03AD\u03AE\u03AF\u03CC\u038F\u03CD\u03B1\u03B2\u03C8\u03B4\u03B5\u03C6\u03B3\u03B7\u03B9\u03BE\u03BA\u03BB\u03BC\u03BD\u03BF\u03C0\u03CE\u03C1\u03C3\u03C4\u03B8\u03C9\u03C2\u03C7\u03C5\u03B6\u03CA\u03CB\u0390\u03B0\xAD",
  "x-mac-icelandic": "\xC4\xC5\xC7\xC9\xD1\xD6\xDC\xE1\xE0\xE2\xE4\xE3\xE5\xE7\xE9\xE8\xEA\xEB\xED\xEC\xEE\xEF\xF1\xF3\xF2\xF4\xF6\xF5\xFA\xF9\xFB\xFC\xDD\xB0\xA2\xA3\xA7\u2022\xB6\xDF\xAE\xA9\u2122\xB4\xA8\u2260\xC6\xD8\u221E\xB1\u2264\u2265\xA5\xB5\u2202\u2211\u220F\u03C0\u222B\xAA\xBA\u03A9\xE6\xF8\xBF\xA1\xAC\u221A\u0192\u2248\u2206\xAB\xBB\u2026\xA0\xC0\xC3\xD5\u0152\u0153\u2013\u2014\u201C\u201D\u2018\u2019\xF7\u25CA\xFF\u0178\u2044\u20AC\xD0\xF0\xDE\xFE\xFD\xB7\u201A\u201E\u2030\xC2\xCA\xC1\xCB\xC8\xCD\xCE\xCF\xCC\xD3\xD4\uF8FF\xD2\xDA\xDB\xD9\u0131\u02C6\u02DC\xAF\u02D8\u02D9\u02DA\xB8\u02DD\u02DB\u02C7",
  "x-mac-inuit": "\u1403\u1404\u1405\u1406\u140A\u140B\u1431\u1432\u1433\u1434\u1438\u1439\u1449\u144E\u144F\u1450\u1451\u1455\u1456\u1466\u146D\u146E\u146F\u1470\u1472\u1473\u1483\u148B\u148C\u148D\u148E\u1490\u1491\xB0\u14A1\u14A5\u14A6\u2022\xB6\u14A7\xAE\xA9\u2122\u14A8\u14AA\u14AB\u14BB\u14C2\u14C3\u14C4\u14C5\u14C7\u14C8\u14D0\u14EF\u14F0\u14F1\u14F2\u14F4\u14F5\u1505\u14D5\u14D6\u14D7\u14D8\u14DA\u14DB\u14EA\u1528\u1529\u152A\u152B\u152D\u2026\xA0\u152E\u153E\u1555\u1556\u1557\u2013\u2014\u201C\u201D\u2018\u2019\u1558\u1559\u155A\u155D\u1546\u1547\u1548\u1549\u154B\u154C\u1550\u157F\u1580\u1581\u1582\u1583\u1584\u1585\u158F\u1590\u1591\u1592\u1593\u1594\u1595\u1671\u1672\u1673\u1674\u1675\u1676\u1596\u15A0\u15A1\u15A2\u15A3\u15A4\u15A5\u15A6\u157C\u0141\u0142",
  "x-mac-ce": "\xC4\u0100\u0101\xC9\u0104\xD6\xDC\xE1\u0105\u010C\xE4\u010D\u0106\u0107\xE9\u0179\u017A\u010E\xED\u010F\u0112\u0113\u0116\xF3\u0117\xF4\xF6\xF5\xFA\u011A\u011B\xFC\u2020\xB0\u0118\xA3\xA7\u2022\xB6\xDF\xAE\xA9\u2122\u0119\xA8\u2260\u0123\u012E\u012F\u012A\u2264\u2265\u012B\u0136\u2202\u2211\u0142\u013B\u013C\u013D\u013E\u0139\u013A\u0145\u0146\u0143\xAC\u221A\u0144\u0147\u2206\xAB\xBB\u2026\xA0\u0148\u0150\xD5\u0151\u014C\u2013\u2014\u201C\u201D\u2018\u2019\xF7\u25CA\u014D\u0154\u0155\u0158\u2039\u203A\u0159\u0156\u0157\u0160\u201A\u201E\u0161\u015A\u015B\xC1\u0164\u0165\xCD\u017D\u017E\u016A\xD3\xD4\u016B\u016E\xDA\u016F\u0170\u0171\u0172\u0173\xDD\xFD\u0137\u017B\u0141\u017C\u0122\u02C7",
  "x-mac-romanian": "\xC4\xC5\xC7\xC9\xD1\xD6\xDC\xE1\xE0\xE2\xE4\xE3\xE5\xE7\xE9\xE8\xEA\xEB\xED\xEC\xEE\xEF\xF1\xF3\xF2\xF4\xF6\xF5\xFA\xF9\xFB\xFC\u2020\xB0\xA2\xA3\xA7\u2022\xB6\xDF\xAE\xA9\u2122\xB4\xA8\u2260\u0102\u0218\u221E\xB1\u2264\u2265\xA5\xB5\u2202\u2211\u220F\u03C0\u222B\xAA\xBA\u03A9\u0103\u0219\xBF\xA1\xAC\u221A\u0192\u2248\u2206\xAB\xBB\u2026\xA0\xC0\xC3\xD5\u0152\u0153\u2013\u2014\u201C\u201D\u2018\u2019\xF7\u25CA\xFF\u0178\u2044\u20AC\u2039\u203A\u021A\u021B\u2021\xB7\u201A\u201E\u2030\xC2\xCA\xC1\xCB\xC8\xCD\xCE\xCF\xCC\xD3\xD4\uF8FF\xD2\xDA\xDB\xD9\u0131\u02C6\u02DC\xAF\u02D8\u02D9\u02DA\xB8\u02DD\u02DB\u02C7",
  "x-mac-turkish": "\xC4\xC5\xC7\xC9\xD1\xD6\xDC\xE1\xE0\xE2\xE4\xE3\xE5\xE7\xE9\xE8\xEA\xEB\xED\xEC\xEE\xEF\xF1\xF3\xF2\xF4\xF6\xF5\xFA\xF9\xFB\xFC\u2020\xB0\xA2\xA3\xA7\u2022\xB6\xDF\xAE\xA9\u2122\xB4\xA8\u2260\xC6\xD8\u221E\xB1\u2264\u2265\xA5\xB5\u2202\u2211\u220F\u03C0\u222B\xAA\xBA\u03A9\xE6\xF8\xBF\xA1\xAC\u221A\u0192\u2248\u2206\xAB\xBB\u2026\xA0\xC0\xC3\xD5\u0152\u0153\u2013\u2014\u201C\u201D\u2018\u2019\xF7\u25CA\xFF\u0178\u011E\u011F\u0130\u0131\u015E\u015F\u2021\xB7\u201A\u201E\u2030\xC2\xCA\xC1\xCB\xC8\xCD\xCE\xCF\xCC\xD3\xD4\uF8FF\xD2\xDA\xDB\xD9\uF8A0\u02C6\u02DC\xAF\u02D8\u02D9\u02DA\xB8\u02DD\u02DB\u02C7"
};
var encodingCache = /* @__PURE__ */ new Map();
function getEncodingMapping(encoding) {
  let cached = encodingCache.get(encoding);
  if (cached) return cached;
  let mapping = MAC_ENCODINGS[encoding];
  if (mapping) {
    let res = /* @__PURE__ */ new Map();
    for (let i = 0; i < mapping.length; i++) res.set(mapping.charCodeAt(i), 128 + i);
    encodingCache.set(encoding, res);
    return res;
  }
  if (SINGLE_BYTE_ENCODINGS.has(encoding)) {
    let decoder = new TextDecoder(encoding);
    let mapping2 = /* @__PURE__ */ new Uint8Array(128);
    for (let i = 0; i < 128; i++) mapping2[i] = 128 + i;
    let res = /* @__PURE__ */ new Map();
    let s = decoder.decode(mapping2);
    for (let i = 0; i < 128; i++) res.set(s.charCodeAt(i), 128 + i);
    encodingCache.set(encoding, res);
    return res;
  }
}
var ENCODINGS = [
  [
    "utf-16be",
    "utf-16be",
    "utf-16be",
    "utf-16be",
    "utf-16be",
    "utf-16be",
    "utf-16be"
  ],
  [
    "x-mac-roman",
    "shift-jis",
    "big5",
    "euc-kr",
    "iso-8859-6",
    "iso-8859-8",
    "x-mac-greek",
    "x-mac-cyrillic",
    "x-mac-symbol",
    "x-mac-devanagari",
    "x-mac-gurmukhi",
    "x-mac-gujarati",
    "Oriya",
    "Bengali",
    "Tamil",
    "Telugu",
    "Kannada",
    "Malayalam",
    "Sinhalese",
    "Burmese",
    "Khmer",
    "iso-8859-11",
    "Laotian",
    "Georgian",
    "Armenian",
    "gbk",
    "Tibetan",
    "Mongolian",
    "Geez",
    "x-mac-ce",
    "Vietnamese",
    "Sindhi"
  ],
  [
    "ascii",
    null,
    "iso-8859-1"
  ],
  [
    "utf-16be",
    "utf-16be",
    "shift-jis",
    "gb18030",
    "big5",
    "euc-kr",
    "johab",
    null,
    null,
    null,
    "utf-16be"
  ]
];
var MAC_LANGUAGE_ENCODINGS = {
  15: "x-mac-icelandic",
  17: "x-mac-turkish",
  18: "x-mac-croatian",
  24: "x-mac-ce",
  25: "x-mac-ce",
  26: "x-mac-ce",
  27: "x-mac-ce",
  28: "x-mac-ce",
  30: "x-mac-icelandic",
  37: "x-mac-romanian",
  38: "x-mac-ce",
  39: "x-mac-ce",
  40: "x-mac-ce",
  143: "x-mac-inuit",
  146: "x-mac-gaelic"
};
var LANGUAGES = [
  [],
  {
    0: "en",
    30: "fo",
    60: "ks",
    90: "rw",
    1: "fr",
    31: "fa",
    61: "ku",
    91: "rn",
    2: "de",
    32: "ru",
    62: "sd",
    92: "ny",
    3: "it",
    33: "zh",
    63: "bo",
    93: "mg",
    4: "nl",
    34: "nl-BE",
    64: "ne",
    94: "eo",
    5: "sv",
    35: "ga",
    65: "sa",
    128: "cy",
    6: "es",
    36: "sq",
    66: "mr",
    129: "eu",
    7: "da",
    37: "ro",
    67: "bn",
    130: "ca",
    8: "pt",
    38: "cz",
    68: "as",
    131: "la",
    9: "no",
    39: "sk",
    69: "gu",
    132: "qu",
    10: "he",
    40: "si",
    70: "pa",
    133: "gn",
    11: "ja",
    41: "yi",
    71: "or",
    134: "ay",
    12: "ar",
    42: "sr",
    72: "ml",
    135: "tt",
    13: "fi",
    43: "mk",
    73: "kn",
    136: "ug",
    14: "el",
    44: "bg",
    74: "ta",
    137: "dz",
    15: "is",
    45: "uk",
    75: "te",
    138: "jv",
    16: "mt",
    46: "be",
    76: "si",
    139: "su",
    17: "tr",
    47: "uz",
    77: "my",
    140: "gl",
    18: "hr",
    48: "kk",
    78: "km",
    141: "af",
    19: "zh-Hant",
    49: "az-Cyrl",
    79: "lo",
    142: "br",
    20: "ur",
    50: "az-Arab",
    80: "vi",
    143: "iu",
    21: "hi",
    51: "hy",
    81: "id",
    144: "gd",
    22: "th",
    52: "ka",
    82: "tl",
    145: "gv",
    23: "ko",
    53: "mo",
    83: "ms",
    146: "ga",
    24: "lt",
    54: "ky",
    84: "ms-Arab",
    147: "to",
    25: "pl",
    55: "tg",
    85: "am",
    148: "el-polyton",
    26: "hu",
    56: "tk",
    86: "ti",
    149: "kl",
    27: "es",
    57: "mn-CN",
    87: "om",
    150: "az",
    28: "lv",
    58: "mn",
    88: "so",
    151: "nn",
    29: "se",
    59: "ps",
    89: "sw"
  },
  [],
  {
    1078: "af",
    16393: "en-IN",
    1159: "rw",
    1074: "tn",
    1052: "sq",
    6153: "en-IE",
    1089: "sw",
    1115: "si",
    1156: "gsw",
    8201: "en-JM",
    1111: "kok",
    1051: "sk",
    1118: "am",
    17417: "en-MY",
    1042: "ko",
    1060: "sl",
    5121: "ar-DZ",
    5129: "en-NZ",
    1088: "ky",
    11274: "es-AR",
    15361: "ar-BH",
    13321: "en-PH",
    1108: "lo",
    16394: "es-BO",
    3073: "ar",
    18441: "en-SG",
    1062: "lv",
    13322: "es-CL",
    2049: "ar-IQ",
    7177: "en-ZA",
    1063: "lt",
    9226: "es-CO",
    11265: "ar-JO",
    11273: "en-TT",
    2094: "dsb",
    5130: "es-CR",
    13313: "ar-KW",
    2057: "en-GB",
    1134: "lb",
    7178: "es-DO",
    12289: "ar-LB",
    1033: "en",
    1071: "mk",
    12298: "es-EC",
    4097: "ar-LY",
    12297: "en-ZW",
    2110: "ms-BN",
    17418: "es-SV",
    6145: "ary",
    1061: "et",
    1086: "ms",
    4106: "es-GT",
    8193: "ar-OM",
    1080: "fo",
    1100: "ml",
    18442: "es-HN",
    16385: "ar-QA",
    1124: "fil",
    1082: "mt",
    2058: "es-MX",
    1025: "ar-SA",
    1035: "fi",
    1153: "mi",
    19466: "es-NI",
    10241: "ar-SY",
    2060: "fr-BE",
    1146: "arn",
    6154: "es-PA",
    7169: "aeb",
    3084: "fr-CA",
    1102: "mr",
    15370: "es-PY",
    14337: "ar-AE",
    1036: "fr",
    1148: "moh",
    10250: "es-PE",
    9217: "ar-YE",
    5132: "fr-LU",
    1104: "mn",
    20490: "es-PR",
    1067: "hy",
    6156: "fr-MC",
    2128: "mn-CN",
    3082: "es",
    1101: "as",
    4108: "fr-CH",
    1121: "ne",
    1034: "es",
    2092: "az-Cyrl",
    1122: "fy",
    1044: "nb",
    21514: "es-US",
    1068: "az",
    1110: "gl",
    2068: "nn",
    14346: "es-UY",
    1133: "ba",
    1079: "ka",
    1154: "oc",
    8202: "es-VE",
    1069: "eu",
    3079: "de-AT",
    1096: "or",
    2077: "sv-FI",
    1059: "be",
    1031: "de",
    1123: "ps",
    1053: "sv",
    2117: "bn",
    5127: "de-LI",
    1045: "pl",
    1114: "syr",
    1093: "bn-IN",
    4103: "de-LU",
    1046: "pt",
    1064: "tg",
    8218: "bs-Cyrl",
    2055: "de-CH",
    2070: "pt-PT",
    2143: "tzm",
    5146: "bs",
    1032: "el",
    1094: "pa",
    1097: "ta",
    1150: "br",
    1135: "kl",
    1131: "qu-BO",
    1092: "tt",
    1026: "bg",
    1095: "gu",
    2155: "qu-EC",
    1098: "te",
    1027: "ca",
    1128: "ha",
    3179: "qu",
    1054: "th",
    3076: "zh-HK",
    1037: "he",
    1048: "ro",
    1105: "bo",
    5124: "zh-MO",
    1081: "hi",
    1047: "rm",
    1055: "tr",
    2052: "zh",
    1038: "hu",
    1049: "ru",
    1090: "tk",
    4100: "zh-SG",
    1039: "is",
    9275: "smn",
    1152: "ug",
    1028: "zh-TW",
    1136: "ig",
    4155: "smj-NO",
    1058: "uk",
    1155: "co",
    1057: "id",
    5179: "smj",
    1070: "hsb",
    1050: "hr",
    1117: "iu",
    3131: "se-FI",
    1056: "ur",
    4122: "hr-BA",
    2141: "iu-Latn",
    1083: "se",
    2115: "uz-Cyrl",
    1029: "cs",
    2108: "ga",
    2107: "se-SE",
    1091: "uz",
    1030: "da",
    1076: "xh",
    8251: "sms",
    1066: "vi",
    1164: "prs",
    1077: "zu",
    6203: "sma-NO",
    1106: "cy",
    1125: "dv",
    1040: "it",
    7227: "sms",
    1160: "wo",
    2067: "nl-BE",
    2064: "it-CH",
    1103: "sa",
    1157: "sah",
    1043: "nl",
    1041: "ja",
    7194: "sr-Cyrl-BA",
    1144: "ii",
    3081: "en-AU",
    1099: "kn",
    3098: "sr",
    1130: "yo",
    10249: "en-BZ",
    1087: "kk",
    6170: "sr-Latn-BA",
    4105: "en-CA",
    1107: "km",
    2074: "sr-Latn",
    9225: "en-029",
    1158: "quc",
    1132: "nso"
  }
];
var NameRecord = new Struct({
  platformID: uint16,
  encodingID: uint16,
  languageID: uint16,
  nameID: uint16,
  length: uint16,
  string: new Pointer(uint16, new StringT("length", (t) => getEncoding(t.platformID, t.encodingID, t.languageID)), {
    type: "parent",
    relativeTo: (ctx) => ctx.parent.stringOffset,
    allowNull: false
  })
});
var LangTagRecord = new Struct({
  length: uint16,
  tag: new Pointer(uint16, new StringT("length", "utf16be"), {
    type: "parent",
    relativeTo: (ctx) => ctx.stringOffset
  })
});
var NameTable = new VersionedStruct(uint16, {
  0: {
    count: uint16,
    stringOffset: uint16,
    records: new ArrayT(NameRecord, "count")
  },
  1: {
    count: uint16,
    stringOffset: uint16,
    records: new ArrayT(NameRecord, "count"),
    langTagCount: uint16,
    langTags: new ArrayT(LangTagRecord, "langTagCount")
  }
});
var NAMES = [
  "copyright",
  "fontFamily",
  "fontSubfamily",
  "uniqueSubfamily",
  "fullName",
  "version",
  "postscriptName",
  "trademark",
  "manufacturer",
  "designer",
  "description",
  "vendorURL",
  "designerURL",
  "license",
  "licenseURL",
  null,
  "preferredFamily",
  "preferredSubfamily",
  "compatibleFull",
  "sampleText",
  "postscriptCIDFontName",
  "wwsFamilyName",
  "wwsSubfamilyName"
];
NameTable.process = function(stream) {
  let records = {};
  for (let record of this.records) {
    let language = LANGUAGES[record.platformID][record.languageID];
    if (language == null && this.langTags != null && record.languageID >= 32768) language = this.langTags[record.languageID - 32768].tag;
    if (language == null) language = record.platformID + "-" + record.languageID;
    let key = record.nameID >= 256 ? "fontFeatures" : NAMES[record.nameID] || record.nameID;
    let addRecord = (key2, record2) => {
      if (records[key2] == null) records[key2] = {};
      let obj = records[key2];
      if (key2 === "fontFeatures") obj = obj[record2.nameID] || (obj[record2.nameID] = {});
      if (typeof record2.string === "string" || typeof obj[language] !== "string") obj[language] = record2.string;
    };
    addRecord(key, record);
    if (record.nameID == 2 || record.nameID == 17) addRecord("fontFeatures", record);
  }
  this.records = records;
};
NameTable.preEncode = function() {
  if (Array.isArray(this.records)) return;
  this.version = 0;
  let records = [];
  for (let key in this.records) {
    let val = this.records[key];
    if (key === "fontFeatures") continue;
    records.push({
      platformID: 3,
      encodingID: 1,
      languageID: 1033,
      nameID: NAMES.indexOf(key),
      length: val.en.length * 2,
      string: val.en
    });
    if (key === "postscriptName") records.push({
      platformID: 1,
      encodingID: 0,
      languageID: 0,
      nameID: NAMES.indexOf(key),
      length: val.en.length,
      string: val.en
    });
  }
  this.records = records;
  this.count = records.length;
  this.stringOffset = NameTable.size(this, null, false);
};
var OS2 = new VersionedStruct(uint16, {
  header: {
    xAvgCharWidth: int16,
    usWeightClass: uint16,
    usWidthClass: uint16,
    fsType: new Bitfield(uint16, [
      null,
      "noEmbedding",
      "viewOnly",
      "editable",
      null,
      null,
      null,
      null,
      "noSubsetting",
      "bitmapOnly"
    ]),
    ySubscriptXSize: int16,
    ySubscriptYSize: int16,
    ySubscriptXOffset: int16,
    ySubscriptYOffset: int16,
    ySuperscriptXSize: int16,
    ySuperscriptYSize: int16,
    ySuperscriptXOffset: int16,
    ySuperscriptYOffset: int16,
    yStrikeoutSize: int16,
    yStrikeoutPosition: int16,
    sFamilyClass: int16,
    panose: new ArrayT(uint8, 10),
    ulCharRange: new ArrayT(uint32, 4),
    vendorID: new StringT(4),
    fsSelection: new Bitfield(uint16, [
      "italic",
      "underscore",
      "negative",
      "outlined",
      "strikeout",
      "bold",
      "regular",
      "useTypoMetrics",
      "wws",
      "oblique"
    ]),
    usFirstCharIndex: uint16,
    usLastCharIndex: uint16
  },
  0: {},
  1: {
    typoAscender: int16,
    typoDescender: int16,
    typoLineGap: int16,
    winAscent: uint16,
    winDescent: uint16,
    codePageRange: new ArrayT(uint32, 2)
  },
  2: {
    typoAscender: int16,
    typoDescender: int16,
    typoLineGap: int16,
    winAscent: uint16,
    winDescent: uint16,
    codePageRange: new ArrayT(uint32, 2),
    xHeight: int16,
    capHeight: int16,
    defaultChar: uint16,
    breakChar: uint16,
    maxContent: uint16
  },
  5: {
    typoAscender: int16,
    typoDescender: int16,
    typoLineGap: int16,
    winAscent: uint16,
    winDescent: uint16,
    codePageRange: new ArrayT(uint32, 2),
    xHeight: int16,
    capHeight: int16,
    defaultChar: uint16,
    breakChar: uint16,
    maxContent: uint16,
    usLowerOpticalPointSize: uint16,
    usUpperOpticalPointSize: uint16
  }
});
var versions = OS2.versions;
versions[3] = versions[4] = versions[2];
var post_default = new VersionedStruct(version16Dot16, {
  header: {
    italicAngle: fixed32,
    underlinePosition: int16,
    underlineThickness: int16,
    isFixedPitch: uint32,
    minMemType42: uint32,
    maxMemType42: uint32,
    minMemType1: uint32,
    maxMemType1: uint32
  },
  1: {},
  2: {
    numberOfGlyphs: uint16,
    glyphNameIndex: new ArrayT(uint16, "numberOfGlyphs"),
    names: new ArrayT(new StringT(uint8))
  },
  2.5: {
    numberOfGlyphs: uint16,
    offsets: new ArrayT(uint8, "numberOfGlyphs")
  },
  3: {},
  4: { map: new ArrayT(uint32, (t) => t.parent.maxp.numGlyphs) }
});
var cvt_default = new Struct({ controlValues: new ArrayT(int16) });
var fpgm_default = new Struct({ instructions: new ArrayT(uint8) });
var loca = new VersionedStruct("head.indexToLocFormat", {
  0: { offsets: new ArrayT(uint16) },
  1: { offsets: new ArrayT(uint32) }
});
loca.process = function() {
  if (this.version === 0 && !this._processed) {
    for (let i = 0; i < this.offsets.length; i++) this.offsets[i] <<= 1;
    this._processed = true;
  }
};
loca.preEncode = function() {
  if (this.version === 0 && this._processed !== false) {
    for (let i = 0; i < this.offsets.length; i++) this.offsets[i] >>>= 1;
    this._processed = false;
  }
};
var prep_default = new Struct({ controlValueProgram: new ArrayT(uint8) });
var glyf_default = new ArrayT(new BufferT());
var CFFIndex = class {
  constructor(type) {
    this.type = type;
  }
  getCFFVersion(ctx) {
    while (ctx && !ctx.hdrSize) ctx = ctx.parent;
    return ctx ? ctx.version : -1;
  }
  decode(stream, parent) {
    let count = this.getCFFVersion(parent) >= 2 ? stream.readUInt32BE() : stream.readUInt16BE();
    if (count === 0) return [];
    let offSize = stream.readUInt8();
    let offsetType;
    if (offSize === 1) offsetType = uint8;
    else if (offSize === 2) offsetType = uint16;
    else if (offSize === 3) offsetType = uint24;
    else if (offSize === 4) offsetType = uint32;
    else throw new Error(`Bad offset size in CFFIndex: ${offSize} ${stream.pos}`);
    let ret = [];
    let startPos = stream.pos + (count + 1) * offSize - 1;
    let start = offsetType.decode(stream);
    for (let i = 0; i < count; i++) {
      let end = offsetType.decode(stream);
      if (this.type != null) {
        let pos = stream.pos;
        stream.pos = startPos + start;
        parent.length = end - start;
        ret.push(this.type.decode(stream, parent));
        stream.pos = pos;
      } else ret.push({
        offset: startPos + start,
        length: end - start
      });
      start = end;
    }
    stream.pos = startPos + start;
    return ret;
  }
  size(arr, parent) {
    let size = 2;
    if (arr.length === 0) return size;
    let type = this.type || new BufferT();
    let offset = 1;
    for (let i = 0; i < arr.length; i++) {
      let item = arr[i];
      offset += type.size(item, parent);
    }
    let offsetType;
    if (offset <= 255) offsetType = uint8;
    else if (offset <= 65535) offsetType = uint16;
    else if (offset <= 16777215) offsetType = uint24;
    else if (offset <= 4294967295) offsetType = uint32;
    else throw new Error("Bad offset in CFFIndex");
    size += 1 + offsetType.size() * (arr.length + 1);
    size += offset - 1;
    return size;
  }
  encode(stream, arr, parent) {
    stream.writeUInt16BE(arr.length);
    if (arr.length === 0) return;
    let type = this.type || new BufferT();
    let sizes = [];
    let offset = 1;
    for (let item of arr) {
      let s = type.size(item, parent);
      sizes.push(s);
      offset += s;
    }
    let offsetType;
    if (offset <= 255) offsetType = uint8;
    else if (offset <= 65535) offsetType = uint16;
    else if (offset <= 16777215) offsetType = uint24;
    else if (offset <= 4294967295) offsetType = uint32;
    else throw new Error("Bad offset in CFFIndex");
    stream.writeUInt8(offsetType.size());
    offset = 1;
    offsetType.encode(stream, offset);
    for (let size of sizes) {
      offset += size;
      offsetType.encode(stream, offset);
    }
    for (let item of arr) type.encode(stream, item, parent);
  }
};
var FLOAT_EOF = 15;
var FLOAT_LOOKUP = [
  "0",
  "1",
  "2",
  "3",
  "4",
  "5",
  "6",
  "7",
  "8",
  "9",
  ".",
  "E",
  "E-",
  null,
  "-"
];
var FLOAT_ENCODE_LOOKUP = {
  ".": 10,
  E: 11,
  "E-": 12,
  "-": 14
};
var CFFOperand = class {
  static decode(stream, value) {
    if (32 <= value && value <= 246) return value - 139;
    if (247 <= value && value <= 250) return (value - 247) * 256 + stream.readUInt8() + 108;
    if (251 <= value && value <= 254) return -(value - 251) * 256 - stream.readUInt8() - 108;
    if (value === 28) return stream.readInt16BE();
    if (value === 29) return stream.readInt32BE();
    if (value === 30) {
      let str = "";
      while (true) {
        let b = stream.readUInt8();
        let n1 = b >> 4;
        if (n1 === FLOAT_EOF) break;
        str += FLOAT_LOOKUP[n1];
        let n2 = b & 15;
        if (n2 === FLOAT_EOF) break;
        str += FLOAT_LOOKUP[n2];
      }
      return parseFloat(str);
    }
    return null;
  }
  static size(value) {
    if (value.forceLarge) value = 32768;
    if ((value | 0) !== value) {
      let str = "" + value;
      return 1 + Math.ceil((str.length + 1) / 2);
    } else if (-107 <= value && value <= 107) return 1;
    else if (108 <= value && value <= 1131 || -1131 <= value && value <= -108) return 2;
    else if (-32768 <= value && value <= 32767) return 3;
    else return 5;
  }
  static encode(stream, value) {
    let val = Number(value);
    if (value.forceLarge) {
      stream.writeUInt8(29);
      return stream.writeInt32BE(val);
    } else if ((val | 0) !== val) {
      stream.writeUInt8(30);
      let str = "" + val;
      for (let i = 0; i < str.length; i += 2) {
        let c1 = str[i];
        let n1 = FLOAT_ENCODE_LOOKUP[c1] || +c1;
        if (i === str.length - 1) var n2 = FLOAT_EOF;
        else {
          let c2 = str[i + 1];
          var n2 = FLOAT_ENCODE_LOOKUP[c2] || +c2;
        }
        stream.writeUInt8(n1 << 4 | n2 & 15);
      }
      if (n2 !== FLOAT_EOF) return stream.writeUInt8(240);
    } else if (-107 <= val && val <= 107) return stream.writeUInt8(val + 139);
    else if (108 <= val && val <= 1131) {
      val -= 108;
      stream.writeUInt8((val >> 8) + 247);
      return stream.writeUInt8(val & 255);
    } else if (-1131 <= val && val <= -108) {
      val = -val - 108;
      stream.writeUInt8((val >> 8) + 251);
      return stream.writeUInt8(val & 255);
    } else if (-32768 <= val && val <= 32767) {
      stream.writeUInt8(28);
      return stream.writeInt16BE(val);
    } else {
      stream.writeUInt8(29);
      return stream.writeInt32BE(val);
    }
  }
};
function equalsDefault(value, defaultValue) {
  if (value === defaultValue) return true;
  if (!Array.isArray(value) || !Array.isArray(defaultValue) || value.length !== defaultValue.length) return false;
  for (let i = 0; i < value.length; i++) if (value[i] !== defaultValue[i]) return false;
  return true;
}
var CFFDict = class {
  constructor(ops = []) {
    this.ops = ops;
    this.fields = {};
    for (let field of ops) {
      let key = Array.isArray(field[0]) ? field[0][0] << 8 | field[0][1] : field[0];
      this.fields[key] = field;
    }
  }
  decodeOperands(type, stream, ret, operands) {
    if (Array.isArray(type)) return operands.map((op, i) => this.decodeOperands(type[i], stream, ret, [op]));
    else if (type.decode != null) return type.decode(stream, ret, operands);
    else switch (type) {
      case "number":
      case "offset":
      case "sid":
        return operands[0];
      case "boolean":
        return !!operands[0];
      default:
        return operands;
    }
  }
  encodeOperands(type, stream, ctx, operands) {
    if (Array.isArray(type)) return operands.map((op, i) => this.encodeOperands(type[i], stream, ctx, op)[0]);
    else if (type.encode != null) return type.encode(stream, operands, ctx);
    else if (typeof operands === "number") return [operands];
    else if (typeof operands === "boolean") return [+operands];
    else if (Array.isArray(operands)) return operands;
    else return [operands];
  }
  decode(stream, parent) {
    let end = stream.pos + parent.length;
    let ret = {};
    let operands = [];
    Object.defineProperties(ret, {
      parent: { value: parent },
      _startOffset: { value: stream.pos }
    });
    for (let key in this.fields) {
      let field = this.fields[key];
      ret[field[1]] = field[3];
    }
    while (stream.pos < end) {
      let b = stream.readUInt8();
      if (b < 28) {
        if (b === 12) b = b << 8 | stream.readUInt8();
        let field = this.fields[b];
        if (!field) throw new Error(`Unknown operator ${b}`);
        let val = this.decodeOperands(field[2], stream, ret, operands);
        if (val != null) {
          if (val instanceof PropertyDescriptor) Object.defineProperty(ret, field[1], val);
          else ret[field[1]] = val;
        }
        operands = [];
      } else operands.push(CFFOperand.decode(stream, b));
    }
    return ret;
  }
  size(dict, parent, includePointers = true) {
    let ctx = {
      parent,
      val: dict,
      pointerSize: 0,
      startOffset: parent.startOffset || 0
    };
    let len = 0;
    for (let k in this.fields) {
      let field = this.fields[k];
      let val = dict[field[1]];
      if (val == null || equalsDefault(val, field[3])) continue;
      let operands = this.encodeOperands(field[2], null, ctx, val);
      for (let op of operands) len += CFFOperand.size(op);
      let key = Array.isArray(field[0]) ? field[0] : [field[0]];
      len += key.length;
    }
    if (includePointers) len += ctx.pointerSize;
    return len;
  }
  encode(stream, dict, parent) {
    let ctx = {
      pointers: [],
      startOffset: stream.pos,
      parent,
      val: dict,
      pointerSize: 0
    };
    ctx.pointerOffset = stream.pos + this.size(dict, ctx, false);
    for (let field of this.ops) {
      let val = dict[field[1]];
      if (val == null || equalsDefault(val, field[3])) continue;
      let operands = this.encodeOperands(field[2], stream, ctx, val);
      for (let op of operands) CFFOperand.encode(stream, op);
      let key = Array.isArray(field[0]) ? field[0] : [field[0]];
      for (let op of key) stream.writeUInt8(op);
    }
    let i = 0;
    while (i < ctx.pointers.length) {
      let ptr2 = ctx.pointers[i++];
      ptr2.type.encode(stream, ptr2.val, ptr2.parent);
    }
  }
};
var CFFPointer = class extends Pointer {
  constructor(type, options = {}) {
    if (options.type == null) options.type = "global";
    super(null, type, options);
  }
  decode(stream, parent, operands) {
    this.offsetType = { decode: () => operands[0] };
    return super.decode(stream, parent, operands);
  }
  encode(stream, value, ctx) {
    if (!stream) {
      this.offsetType = { size: () => 0 };
      this.size(value, ctx);
      return [new Ptr(0)];
    }
    let ptr2 = null;
    this.offsetType = { encode: (stream2, val) => ptr2 = val };
    super.encode(stream, value, ctx);
    return [new Ptr(ptr2)];
  }
};
var Ptr = class {
  constructor(val) {
    this.val = val;
    this.forceLarge = true;
  }
  valueOf() {
    return this.val;
  }
};
var CFFBlendOp = class {
  static decode(stream, parent, operands) {
    let numBlends = operands.pop();
    while (operands.length > numBlends) operands.pop();
  }
};
var CFFPrivateDict_default = new CFFDict([
  [
    6,
    "BlueValues",
    "delta",
    null
  ],
  [
    7,
    "OtherBlues",
    "delta",
    null
  ],
  [
    8,
    "FamilyBlues",
    "delta",
    null
  ],
  [
    9,
    "FamilyOtherBlues",
    "delta",
    null
  ],
  [
    [12, 9],
    "BlueScale",
    "number",
    0.039625
  ],
  [
    [12, 10],
    "BlueShift",
    "number",
    7
  ],
  [
    [12, 11],
    "BlueFuzz",
    "number",
    1
  ],
  [
    10,
    "StdHW",
    "number",
    null
  ],
  [
    11,
    "StdVW",
    "number",
    null
  ],
  [
    [12, 12],
    "StemSnapH",
    "delta",
    null
  ],
  [
    [12, 13],
    "StemSnapV",
    "delta",
    null
  ],
  [
    [12, 14],
    "ForceBold",
    "boolean",
    false
  ],
  [
    [12, 17],
    "LanguageGroup",
    "number",
    0
  ],
  [
    [12, 18],
    "ExpansionFactor",
    "number",
    0.06
  ],
  [
    [12, 19],
    "initialRandomSeed",
    "number",
    0
  ],
  [
    20,
    "defaultWidthX",
    "number",
    0
  ],
  [
    21,
    "nominalWidthX",
    "number",
    0
  ],
  [
    22,
    "vsindex",
    "number",
    0
  ],
  [
    23,
    "blend",
    CFFBlendOp,
    null
  ],
  [
    19,
    "Subrs",
    new CFFPointer(new CFFIndex(), { type: "local" }),
    null
  ]
]);
var CFFStandardStrings_default = [
  ".notdef",
  "space",
  "exclam",
  "quotedbl",
  "numbersign",
  "dollar",
  "percent",
  "ampersand",
  "quoteright",
  "parenleft",
  "parenright",
  "asterisk",
  "plus",
  "comma",
  "hyphen",
  "period",
  "slash",
  "zero",
  "one",
  "two",
  "three",
  "four",
  "five",
  "six",
  "seven",
  "eight",
  "nine",
  "colon",
  "semicolon",
  "less",
  "equal",
  "greater",
  "question",
  "at",
  "A",
  "B",
  "C",
  "D",
  "E",
  "F",
  "G",
  "H",
  "I",
  "J",
  "K",
  "L",
  "M",
  "N",
  "O",
  "P",
  "Q",
  "R",
  "S",
  "T",
  "U",
  "V",
  "W",
  "X",
  "Y",
  "Z",
  "bracketleft",
  "backslash",
  "bracketright",
  "asciicircum",
  "underscore",
  "quoteleft",
  "a",
  "b",
  "c",
  "d",
  "e",
  "f",
  "g",
  "h",
  "i",
  "j",
  "k",
  "l",
  "m",
  "n",
  "o",
  "p",
  "q",
  "r",
  "s",
  "t",
  "u",
  "v",
  "w",
  "x",
  "y",
  "z",
  "braceleft",
  "bar",
  "braceright",
  "asciitilde",
  "exclamdown",
  "cent",
  "sterling",
  "fraction",
  "yen",
  "florin",
  "section",
  "currency",
  "quotesingle",
  "quotedblleft",
  "guillemotleft",
  "guilsinglleft",
  "guilsinglright",
  "fi",
  "fl",
  "endash",
  "dagger",
  "daggerdbl",
  "periodcentered",
  "paragraph",
  "bullet",
  "quotesinglbase",
  "quotedblbase",
  "quotedblright",
  "guillemotright",
  "ellipsis",
  "perthousand",
  "questiondown",
  "grave",
  "acute",
  "circumflex",
  "tilde",
  "macron",
  "breve",
  "dotaccent",
  "dieresis",
  "ring",
  "cedilla",
  "hungarumlaut",
  "ogonek",
  "caron",
  "emdash",
  "AE",
  "ordfeminine",
  "Lslash",
  "Oslash",
  "OE",
  "ordmasculine",
  "ae",
  "dotlessi",
  "lslash",
  "oslash",
  "oe",
  "germandbls",
  "onesuperior",
  "logicalnot",
  "mu",
  "trademark",
  "Eth",
  "onehalf",
  "plusminus",
  "Thorn",
  "onequarter",
  "divide",
  "brokenbar",
  "degree",
  "thorn",
  "threequarters",
  "twosuperior",
  "registered",
  "minus",
  "eth",
  "multiply",
  "threesuperior",
  "copyright",
  "Aacute",
  "Acircumflex",
  "Adieresis",
  "Agrave",
  "Aring",
  "Atilde",
  "Ccedilla",
  "Eacute",
  "Ecircumflex",
  "Edieresis",
  "Egrave",
  "Iacute",
  "Icircumflex",
  "Idieresis",
  "Igrave",
  "Ntilde",
  "Oacute",
  "Ocircumflex",
  "Odieresis",
  "Ograve",
  "Otilde",
  "Scaron",
  "Uacute",
  "Ucircumflex",
  "Udieresis",
  "Ugrave",
  "Yacute",
  "Ydieresis",
  "Zcaron",
  "aacute",
  "acircumflex",
  "adieresis",
  "agrave",
  "aring",
  "atilde",
  "ccedilla",
  "eacute",
  "ecircumflex",
  "edieresis",
  "egrave",
  "iacute",
  "icircumflex",
  "idieresis",
  "igrave",
  "ntilde",
  "oacute",
  "ocircumflex",
  "odieresis",
  "ograve",
  "otilde",
  "scaron",
  "uacute",
  "ucircumflex",
  "udieresis",
  "ugrave",
  "yacute",
  "ydieresis",
  "zcaron",
  "exclamsmall",
  "Hungarumlautsmall",
  "dollaroldstyle",
  "dollarsuperior",
  "ampersandsmall",
  "Acutesmall",
  "parenleftsuperior",
  "parenrightsuperior",
  "twodotenleader",
  "onedotenleader",
  "zerooldstyle",
  "oneoldstyle",
  "twooldstyle",
  "threeoldstyle",
  "fouroldstyle",
  "fiveoldstyle",
  "sixoldstyle",
  "sevenoldstyle",
  "eightoldstyle",
  "nineoldstyle",
  "commasuperior",
  "threequartersemdash",
  "periodsuperior",
  "questionsmall",
  "asuperior",
  "bsuperior",
  "centsuperior",
  "dsuperior",
  "esuperior",
  "isuperior",
  "lsuperior",
  "msuperior",
  "nsuperior",
  "osuperior",
  "rsuperior",
  "ssuperior",
  "tsuperior",
  "ff",
  "ffi",
  "ffl",
  "parenleftinferior",
  "parenrightinferior",
  "Circumflexsmall",
  "hyphensuperior",
  "Gravesmall",
  "Asmall",
  "Bsmall",
  "Csmall",
  "Dsmall",
  "Esmall",
  "Fsmall",
  "Gsmall",
  "Hsmall",
  "Ismall",
  "Jsmall",
  "Ksmall",
  "Lsmall",
  "Msmall",
  "Nsmall",
  "Osmall",
  "Psmall",
  "Qsmall",
  "Rsmall",
  "Ssmall",
  "Tsmall",
  "Usmall",
  "Vsmall",
  "Wsmall",
  "Xsmall",
  "Ysmall",
  "Zsmall",
  "colonmonetary",
  "onefitted",
  "rupiah",
  "Tildesmall",
  "exclamdownsmall",
  "centoldstyle",
  "Lslashsmall",
  "Scaronsmall",
  "Zcaronsmall",
  "Dieresissmall",
  "Brevesmall",
  "Caronsmall",
  "Dotaccentsmall",
  "Macronsmall",
  "figuredash",
  "hypheninferior",
  "Ogoneksmall",
  "Ringsmall",
  "Cedillasmall",
  "questiondownsmall",
  "oneeighth",
  "threeeighths",
  "fiveeighths",
  "seveneighths",
  "onethird",
  "twothirds",
  "zerosuperior",
  "foursuperior",
  "fivesuperior",
  "sixsuperior",
  "sevensuperior",
  "eightsuperior",
  "ninesuperior",
  "zeroinferior",
  "oneinferior",
  "twoinferior",
  "threeinferior",
  "fourinferior",
  "fiveinferior",
  "sixinferior",
  "seveninferior",
  "eightinferior",
  "nineinferior",
  "centinferior",
  "dollarinferior",
  "periodinferior",
  "commainferior",
  "Agravesmall",
  "Aacutesmall",
  "Acircumflexsmall",
  "Atildesmall",
  "Adieresissmall",
  "Aringsmall",
  "AEsmall",
  "Ccedillasmall",
  "Egravesmall",
  "Eacutesmall",
  "Ecircumflexsmall",
  "Edieresissmall",
  "Igravesmall",
  "Iacutesmall",
  "Icircumflexsmall",
  "Idieresissmall",
  "Ethsmall",
  "Ntildesmall",
  "Ogravesmall",
  "Oacutesmall",
  "Ocircumflexsmall",
  "Otildesmall",
  "Odieresissmall",
  "OEsmall",
  "Oslashsmall",
  "Ugravesmall",
  "Uacutesmall",
  "Ucircumflexsmall",
  "Udieresissmall",
  "Yacutesmall",
  "Thornsmall",
  "Ydieresissmall",
  "001.000",
  "001.001",
  "001.002",
  "001.003",
  "Black",
  "Bold",
  "Book",
  "Light",
  "Medium",
  "Regular",
  "Roman",
  "Semibold"
];
var StandardEncoding = [
  "",
  "",
  "",
  "",
  "",
  "",
  "",
  "",
  "",
  "",
  "",
  "",
  "",
  "",
  "",
  "",
  "",
  "",
  "",
  "",
  "",
  "",
  "",
  "",
  "",
  "",
  "",
  "",
  "",
  "",
  "",
  "",
  "space",
  "exclam",
  "quotedbl",
  "numbersign",
  "dollar",
  "percent",
  "ampersand",
  "quoteright",
  "parenleft",
  "parenright",
  "asterisk",
  "plus",
  "comma",
  "hyphen",
  "period",
  "slash",
  "zero",
  "one",
  "two",
  "three",
  "four",
  "five",
  "six",
  "seven",
  "eight",
  "nine",
  "colon",
  "semicolon",
  "less",
  "equal",
  "greater",
  "question",
  "at",
  "A",
  "B",
  "C",
  "D",
  "E",
  "F",
  "G",
  "H",
  "I",
  "J",
  "K",
  "L",
  "M",
  "N",
  "O",
  "P",
  "Q",
  "R",
  "S",
  "T",
  "U",
  "V",
  "W",
  "X",
  "Y",
  "Z",
  "bracketleft",
  "backslash",
  "bracketright",
  "asciicircum",
  "underscore",
  "quoteleft",
  "a",
  "b",
  "c",
  "d",
  "e",
  "f",
  "g",
  "h",
  "i",
  "j",
  "k",
  "l",
  "m",
  "n",
  "o",
  "p",
  "q",
  "r",
  "s",
  "t",
  "u",
  "v",
  "w",
  "x",
  "y",
  "z",
  "braceleft",
  "bar",
  "braceright",
  "asciitilde",
  "",
  "",
  "",
  "",
  "",
  "",
  "",
  "",
  "",
  "",
  "",
  "",
  "",
  "",
  "",
  "",
  "",
  "",
  "",
  "",
  "",
  "",
  "",
  "",
  "",
  "",
  "",
  "",
  "",
  "",
  "",
  "",
  "",
  "",
  "exclamdown",
  "cent",
  "sterling",
  "fraction",
  "yen",
  "florin",
  "section",
  "currency",
  "quotesingle",
  "quotedblleft",
  "guillemotleft",
  "guilsinglleft",
  "guilsinglright",
  "fi",
  "fl",
  "",
  "endash",
  "dagger",
  "daggerdbl",
  "periodcentered",
  "",
  "paragraph",
  "bullet",
  "quotesinglbase",
  "quotedblbase",
  "quotedblright",
  "guillemotright",
  "ellipsis",
  "perthousand",
  "",
  "questiondown",
  "",
  "grave",
  "acute",
  "circumflex",
  "tilde",
  "macron",
  "breve",
  "dotaccent",
  "dieresis",
  "",
  "ring",
  "cedilla",
  "",
  "hungarumlaut",
  "ogonek",
  "caron",
  "emdash",
  "",
  "",
  "",
  "",
  "",
  "",
  "",
  "",
  "",
  "",
  "",
  "",
  "",
  "",
  "",
  "",
  "AE",
  "",
  "ordfeminine",
  "",
  "",
  "",
  "",
  "Lslash",
  "Oslash",
  "OE",
  "ordmasculine",
  "",
  "",
  "",
  "",
  "",
  "ae",
  "",
  "",
  "",
  "dotlessi",
  "",
  "",
  "lslash",
  "oslash",
  "oe",
  "germandbls"
];
var ExpertEncoding = [
  "",
  "",
  "",
  "",
  "",
  "",
  "",
  "",
  "",
  "",
  "",
  "",
  "",
  "",
  "",
  "",
  "",
  "",
  "",
  "",
  "",
  "",
  "",
  "",
  "",
  "",
  "",
  "",
  "",
  "",
  "",
  "",
  "space",
  "exclamsmall",
  "Hungarumlautsmall",
  "",
  "dollaroldstyle",
  "dollarsuperior",
  "ampersandsmall",
  "Acutesmall",
  "parenleftsuperior",
  "parenrightsuperior",
  "twodotenleader",
  "onedotenleader",
  "comma",
  "hyphen",
  "period",
  "fraction",
  "zerooldstyle",
  "oneoldstyle",
  "twooldstyle",
  "threeoldstyle",
  "fouroldstyle",
  "fiveoldstyle",
  "sixoldstyle",
  "sevenoldstyle",
  "eightoldstyle",
  "nineoldstyle",
  "colon",
  "semicolon",
  "commasuperior",
  "threequartersemdash",
  "periodsuperior",
  "questionsmall",
  "",
  "asuperior",
  "bsuperior",
  "centsuperior",
  "dsuperior",
  "esuperior",
  "",
  "",
  "isuperior",
  "",
  "",
  "lsuperior",
  "msuperior",
  "nsuperior",
  "osuperior",
  "",
  "",
  "rsuperior",
  "ssuperior",
  "tsuperior",
  "",
  "ff",
  "fi",
  "fl",
  "ffi",
  "ffl",
  "parenleftinferior",
  "",
  "parenrightinferior",
  "Circumflexsmall",
  "hyphensuperior",
  "Gravesmall",
  "Asmall",
  "Bsmall",
  "Csmall",
  "Dsmall",
  "Esmall",
  "Fsmall",
  "Gsmall",
  "Hsmall",
  "Ismall",
  "Jsmall",
  "Ksmall",
  "Lsmall",
  "Msmall",
  "Nsmall",
  "Osmall",
  "Psmall",
  "Qsmall",
  "Rsmall",
  "Ssmall",
  "Tsmall",
  "Usmall",
  "Vsmall",
  "Wsmall",
  "Xsmall",
  "Ysmall",
  "Zsmall",
  "colonmonetary",
  "onefitted",
  "rupiah",
  "Tildesmall",
  "",
  "",
  "",
  "",
  "",
  "",
  "",
  "",
  "",
  "",
  "",
  "",
  "",
  "",
  "",
  "",
  "",
  "",
  "",
  "",
  "",
  "",
  "",
  "",
  "",
  "",
  "",
  "",
  "",
  "",
  "",
  "",
  "",
  "",
  "exclamdownsmall",
  "centoldstyle",
  "Lslashsmall",
  "",
  "",
  "Scaronsmall",
  "Zcaronsmall",
  "Dieresissmall",
  "Brevesmall",
  "Caronsmall",
  "",
  "Dotaccentsmall",
  "",
  "",
  "Macronsmall",
  "",
  "",
  "figuredash",
  "hypheninferior",
  "",
  "",
  "Ogoneksmall",
  "Ringsmall",
  "Cedillasmall",
  "",
  "",
  "",
  "onequarter",
  "onehalf",
  "threequarters",
  "questiondownsmall",
  "oneeighth",
  "threeeighths",
  "fiveeighths",
  "seveneighths",
  "onethird",
  "twothirds",
  "",
  "",
  "zerosuperior",
  "onesuperior",
  "twosuperior",
  "threesuperior",
  "foursuperior",
  "fivesuperior",
  "sixsuperior",
  "sevensuperior",
  "eightsuperior",
  "ninesuperior",
  "zeroinferior",
  "oneinferior",
  "twoinferior",
  "threeinferior",
  "fourinferior",
  "fiveinferior",
  "sixinferior",
  "seveninferior",
  "eightinferior",
  "nineinferior",
  "centinferior",
  "dollarinferior",
  "periodinferior",
  "commainferior",
  "Agravesmall",
  "Aacutesmall",
  "Acircumflexsmall",
  "Atildesmall",
  "Adieresissmall",
  "Aringsmall",
  "AEsmall",
  "Ccedillasmall",
  "Egravesmall",
  "Eacutesmall",
  "Ecircumflexsmall",
  "Edieresissmall",
  "Igravesmall",
  "Iacutesmall",
  "Icircumflexsmall",
  "Idieresissmall",
  "Ethsmall",
  "Ntildesmall",
  "Ogravesmall",
  "Oacutesmall",
  "Ocircumflexsmall",
  "Otildesmall",
  "Odieresissmall",
  "OEsmall",
  "Oslashsmall",
  "Ugravesmall",
  "Uacutesmall",
  "Ucircumflexsmall",
  "Udieresissmall",
  "Yacutesmall",
  "Thornsmall",
  "Ydieresissmall"
];
var ISOAdobeCharset = [
  ".notdef",
  "space",
  "exclam",
  "quotedbl",
  "numbersign",
  "dollar",
  "percent",
  "ampersand",
  "quoteright",
  "parenleft",
  "parenright",
  "asterisk",
  "plus",
  "comma",
  "hyphen",
  "period",
  "slash",
  "zero",
  "one",
  "two",
  "three",
  "four",
  "five",
  "six",
  "seven",
  "eight",
  "nine",
  "colon",
  "semicolon",
  "less",
  "equal",
  "greater",
  "question",
  "at",
  "A",
  "B",
  "C",
  "D",
  "E",
  "F",
  "G",
  "H",
  "I",
  "J",
  "K",
  "L",
  "M",
  "N",
  "O",
  "P",
  "Q",
  "R",
  "S",
  "T",
  "U",
  "V",
  "W",
  "X",
  "Y",
  "Z",
  "bracketleft",
  "backslash",
  "bracketright",
  "asciicircum",
  "underscore",
  "quoteleft",
  "a",
  "b",
  "c",
  "d",
  "e",
  "f",
  "g",
  "h",
  "i",
  "j",
  "k",
  "l",
  "m",
  "n",
  "o",
  "p",
  "q",
  "r",
  "s",
  "t",
  "u",
  "v",
  "w",
  "x",
  "y",
  "z",
  "braceleft",
  "bar",
  "braceright",
  "asciitilde",
  "exclamdown",
  "cent",
  "sterling",
  "fraction",
  "yen",
  "florin",
  "section",
  "currency",
  "quotesingle",
  "quotedblleft",
  "guillemotleft",
  "guilsinglleft",
  "guilsinglright",
  "fi",
  "fl",
  "endash",
  "dagger",
  "daggerdbl",
  "periodcentered",
  "paragraph",
  "bullet",
  "quotesinglbase",
  "quotedblbase",
  "quotedblright",
  "guillemotright",
  "ellipsis",
  "perthousand",
  "questiondown",
  "grave",
  "acute",
  "circumflex",
  "tilde",
  "macron",
  "breve",
  "dotaccent",
  "dieresis",
  "ring",
  "cedilla",
  "hungarumlaut",
  "ogonek",
  "caron",
  "emdash",
  "AE",
  "ordfeminine",
  "Lslash",
  "Oslash",
  "OE",
  "ordmasculine",
  "ae",
  "dotlessi",
  "lslash",
  "oslash",
  "oe",
  "germandbls",
  "onesuperior",
  "logicalnot",
  "mu",
  "trademark",
  "Eth",
  "onehalf",
  "plusminus",
  "Thorn",
  "onequarter",
  "divide",
  "brokenbar",
  "degree",
  "thorn",
  "threequarters",
  "twosuperior",
  "registered",
  "minus",
  "eth",
  "multiply",
  "threesuperior",
  "copyright",
  "Aacute",
  "Acircumflex",
  "Adieresis",
  "Agrave",
  "Aring",
  "Atilde",
  "Ccedilla",
  "Eacute",
  "Ecircumflex",
  "Edieresis",
  "Egrave",
  "Iacute",
  "Icircumflex",
  "Idieresis",
  "Igrave",
  "Ntilde",
  "Oacute",
  "Ocircumflex",
  "Odieresis",
  "Ograve",
  "Otilde",
  "Scaron",
  "Uacute",
  "Ucircumflex",
  "Udieresis",
  "Ugrave",
  "Yacute",
  "Ydieresis",
  "Zcaron",
  "aacute",
  "acircumflex",
  "adieresis",
  "agrave",
  "aring",
  "atilde",
  "ccedilla",
  "eacute",
  "ecircumflex",
  "edieresis",
  "egrave",
  "iacute",
  "icircumflex",
  "idieresis",
  "igrave",
  "ntilde",
  "oacute",
  "ocircumflex",
  "odieresis",
  "ograve",
  "otilde",
  "scaron",
  "uacute",
  "ucircumflex",
  "udieresis",
  "ugrave",
  "yacute",
  "ydieresis",
  "zcaron"
];
var ExpertCharset = [
  ".notdef",
  "space",
  "exclamsmall",
  "Hungarumlautsmall",
  "dollaroldstyle",
  "dollarsuperior",
  "ampersandsmall",
  "Acutesmall",
  "parenleftsuperior",
  "parenrightsuperior",
  "twodotenleader",
  "onedotenleader",
  "comma",
  "hyphen",
  "period",
  "fraction",
  "zerooldstyle",
  "oneoldstyle",
  "twooldstyle",
  "threeoldstyle",
  "fouroldstyle",
  "fiveoldstyle",
  "sixoldstyle",
  "sevenoldstyle",
  "eightoldstyle",
  "nineoldstyle",
  "colon",
  "semicolon",
  "commasuperior",
  "threequartersemdash",
  "periodsuperior",
  "questionsmall",
  "asuperior",
  "bsuperior",
  "centsuperior",
  "dsuperior",
  "esuperior",
  "isuperior",
  "lsuperior",
  "msuperior",
  "nsuperior",
  "osuperior",
  "rsuperior",
  "ssuperior",
  "tsuperior",
  "ff",
  "fi",
  "fl",
  "ffi",
  "ffl",
  "parenleftinferior",
  "parenrightinferior",
  "Circumflexsmall",
  "hyphensuperior",
  "Gravesmall",
  "Asmall",
  "Bsmall",
  "Csmall",
  "Dsmall",
  "Esmall",
  "Fsmall",
  "Gsmall",
  "Hsmall",
  "Ismall",
  "Jsmall",
  "Ksmall",
  "Lsmall",
  "Msmall",
  "Nsmall",
  "Osmall",
  "Psmall",
  "Qsmall",
  "Rsmall",
  "Ssmall",
  "Tsmall",
  "Usmall",
  "Vsmall",
  "Wsmall",
  "Xsmall",
  "Ysmall",
  "Zsmall",
  "colonmonetary",
  "onefitted",
  "rupiah",
  "Tildesmall",
  "exclamdownsmall",
  "centoldstyle",
  "Lslashsmall",
  "Scaronsmall",
  "Zcaronsmall",
  "Dieresissmall",
  "Brevesmall",
  "Caronsmall",
  "Dotaccentsmall",
  "Macronsmall",
  "figuredash",
  "hypheninferior",
  "Ogoneksmall",
  "Ringsmall",
  "Cedillasmall",
  "onequarter",
  "onehalf",
  "threequarters",
  "questiondownsmall",
  "oneeighth",
  "threeeighths",
  "fiveeighths",
  "seveneighths",
  "onethird",
  "twothirds",
  "zerosuperior",
  "onesuperior",
  "twosuperior",
  "threesuperior",
  "foursuperior",
  "fivesuperior",
  "sixsuperior",
  "sevensuperior",
  "eightsuperior",
  "ninesuperior",
  "zeroinferior",
  "oneinferior",
  "twoinferior",
  "threeinferior",
  "fourinferior",
  "fiveinferior",
  "sixinferior",
  "seveninferior",
  "eightinferior",
  "nineinferior",
  "centinferior",
  "dollarinferior",
  "periodinferior",
  "commainferior",
  "Agravesmall",
  "Aacutesmall",
  "Acircumflexsmall",
  "Atildesmall",
  "Adieresissmall",
  "Aringsmall",
  "AEsmall",
  "Ccedillasmall",
  "Egravesmall",
  "Eacutesmall",
  "Ecircumflexsmall",
  "Edieresissmall",
  "Igravesmall",
  "Iacutesmall",
  "Icircumflexsmall",
  "Idieresissmall",
  "Ethsmall",
  "Ntildesmall",
  "Ogravesmall",
  "Oacutesmall",
  "Ocircumflexsmall",
  "Otildesmall",
  "Odieresissmall",
  "OEsmall",
  "Oslashsmall",
  "Ugravesmall",
  "Uacutesmall",
  "Ucircumflexsmall",
  "Udieresissmall",
  "Yacutesmall",
  "Thornsmall",
  "Ydieresissmall"
];
var ExpertSubsetCharset = [
  ".notdef",
  "space",
  "dollaroldstyle",
  "dollarsuperior",
  "parenleftsuperior",
  "parenrightsuperior",
  "twodotenleader",
  "onedotenleader",
  "comma",
  "hyphen",
  "period",
  "fraction",
  "zerooldstyle",
  "oneoldstyle",
  "twooldstyle",
  "threeoldstyle",
  "fouroldstyle",
  "fiveoldstyle",
  "sixoldstyle",
  "sevenoldstyle",
  "eightoldstyle",
  "nineoldstyle",
  "colon",
  "semicolon",
  "commasuperior",
  "threequartersemdash",
  "periodsuperior",
  "asuperior",
  "bsuperior",
  "centsuperior",
  "dsuperior",
  "esuperior",
  "isuperior",
  "lsuperior",
  "msuperior",
  "nsuperior",
  "osuperior",
  "rsuperior",
  "ssuperior",
  "tsuperior",
  "ff",
  "fi",
  "fl",
  "ffi",
  "ffl",
  "parenleftinferior",
  "parenrightinferior",
  "hyphensuperior",
  "colonmonetary",
  "onefitted",
  "rupiah",
  "centoldstyle",
  "figuredash",
  "hypheninferior",
  "onequarter",
  "onehalf",
  "threequarters",
  "oneeighth",
  "threeeighths",
  "fiveeighths",
  "seveneighths",
  "onethird",
  "twothirds",
  "zerosuperior",
  "onesuperior",
  "twosuperior",
  "threesuperior",
  "foursuperior",
  "fivesuperior",
  "sixsuperior",
  "sevensuperior",
  "eightsuperior",
  "ninesuperior",
  "zeroinferior",
  "oneinferior",
  "twoinferior",
  "threeinferior",
  "fourinferior",
  "fiveinferior",
  "sixinferior",
  "seveninferior",
  "eightinferior",
  "nineinferior",
  "centinferior",
  "dollarinferior",
  "periodinferior",
  "commainferior"
];
var LangSysTable = new Struct({
  reserved: new Reserved(uint16),
  reqFeatureIndex: uint16,
  featureCount: uint16,
  featureIndexes: new ArrayT(uint16, "featureCount")
});
var LangSysRecord = new Struct({
  tag: new StringT(4),
  langSys: new Pointer(uint16, LangSysTable, { type: "parent" })
});
var Script = new Struct({
  defaultLangSys: new Pointer(uint16, LangSysTable),
  count: uint16,
  langSysRecords: new ArrayT(LangSysRecord, "count")
});
var ScriptRecord = new Struct({
  tag: new StringT(4),
  script: new Pointer(uint16, Script, { type: "parent" })
});
var ScriptList = new ArrayT(ScriptRecord, uint16);
var FeatureParams = new Struct({
  version: uint16,
  nameID: uint16
});
var Feature = new Struct({
  featureParams: new Pointer(uint16, FeatureParams),
  lookupCount: uint16,
  lookupListIndexes: new ArrayT(uint16, "lookupCount")
});
var FeatureRecord = new Struct({
  tag: new StringT(4),
  feature: new Pointer(uint16, Feature, { type: "parent" })
});
var FeatureList = new ArrayT(FeatureRecord, uint16);
var LookupFlags = new Struct({
  markAttachmentType: uint8,
  flags: new Bitfield(uint8, [
    "rightToLeft",
    "ignoreBaseGlyphs",
    "ignoreLigatures",
    "ignoreMarks",
    "useMarkFilteringSet"
  ])
});
function LookupList(SubTable) {
  let Lookup = new Struct({
    lookupType: uint16,
    flags: LookupFlags,
    subTableCount: uint16,
    subTables: new ArrayT(new Pointer(uint16, SubTable), "subTableCount"),
    markFilteringSet: new Optional(uint16, (t) => t.flags.flags.useMarkFilteringSet)
  });
  return new LazyArray(new Pointer(uint16, Lookup), uint16);
}
var RangeRecord = new Struct({
  start: uint16,
  end: uint16,
  startCoverageIndex: uint16
});
var Coverage = new VersionedStruct(uint16, {
  1: {
    glyphCount: uint16,
    glyphs: new ArrayT(uint16, "glyphCount")
  },
  2: {
    rangeCount: uint16,
    rangeRecords: new ArrayT(RangeRecord, "rangeCount")
  }
});
var ClassRangeRecord = new Struct({
  start: uint16,
  end: uint16,
  class: uint16
});
var ClassDef = new VersionedStruct(uint16, {
  1: {
    startGlyph: uint16,
    glyphCount: uint16,
    classValueArray: new ArrayT(uint16, "glyphCount")
  },
  2: {
    classRangeCount: uint16,
    classRangeRecord: new ArrayT(ClassRangeRecord, "classRangeCount")
  }
});
var Device = new Struct({
  a: uint16,
  b: uint16,
  deltaFormat: uint16
});
var LookupRecord = new Struct({
  sequenceIndex: uint16,
  lookupListIndex: uint16
});
var Rule = new Struct({
  glyphCount: uint16,
  lookupCount: uint16,
  input: new ArrayT(uint16, (t) => t.glyphCount - 1),
  lookupRecords: new ArrayT(LookupRecord, "lookupCount")
});
var RuleSet = new ArrayT(new Pointer(uint16, Rule), uint16);
var ClassRule = new Struct({
  glyphCount: uint16,
  lookupCount: uint16,
  classes: new ArrayT(uint16, (t) => t.glyphCount - 1),
  lookupRecords: new ArrayT(LookupRecord, "lookupCount")
});
var ClassSet = new ArrayT(new Pointer(uint16, ClassRule), uint16);
var Context = new VersionedStruct(uint16, {
  1: {
    coverage: new Pointer(uint16, Coverage),
    ruleSetCount: uint16,
    ruleSets: new ArrayT(new Pointer(uint16, RuleSet), "ruleSetCount")
  },
  2: {
    coverage: new Pointer(uint16, Coverage),
    classDef: new Pointer(uint16, ClassDef),
    classSetCnt: uint16,
    classSet: new ArrayT(new Pointer(uint16, ClassSet), "classSetCnt")
  },
  3: {
    glyphCount: uint16,
    lookupCount: uint16,
    coverages: new ArrayT(new Pointer(uint16, Coverage), "glyphCount"),
    lookupRecords: new ArrayT(LookupRecord, "lookupCount")
  }
});
var ChainRule = new Struct({
  backtrackGlyphCount: uint16,
  backtrack: new ArrayT(uint16, "backtrackGlyphCount"),
  inputGlyphCount: uint16,
  input: new ArrayT(uint16, (t) => t.inputGlyphCount - 1),
  lookaheadGlyphCount: uint16,
  lookahead: new ArrayT(uint16, "lookaheadGlyphCount"),
  lookupCount: uint16,
  lookupRecords: new ArrayT(LookupRecord, "lookupCount")
});
var ChainRuleSet = new ArrayT(new Pointer(uint16, ChainRule), uint16);
var ChainingContext = new VersionedStruct(uint16, {
  1: {
    coverage: new Pointer(uint16, Coverage),
    chainCount: uint16,
    chainRuleSets: new ArrayT(new Pointer(uint16, ChainRuleSet), "chainCount")
  },
  2: {
    coverage: new Pointer(uint16, Coverage),
    backtrackClassDef: new Pointer(uint16, ClassDef),
    inputClassDef: new Pointer(uint16, ClassDef),
    lookaheadClassDef: new Pointer(uint16, ClassDef),
    chainCount: uint16,
    chainClassSet: new ArrayT(new Pointer(uint16, ChainRuleSet), "chainCount")
  },
  3: {
    backtrackGlyphCount: uint16,
    backtrackCoverage: new ArrayT(new Pointer(uint16, Coverage), "backtrackGlyphCount"),
    inputGlyphCount: uint16,
    inputCoverage: new ArrayT(new Pointer(uint16, Coverage), "inputGlyphCount"),
    lookaheadGlyphCount: uint16,
    lookaheadCoverage: new ArrayT(new Pointer(uint16, Coverage), "lookaheadGlyphCount"),
    lookupCount: uint16,
    lookupRecords: new ArrayT(LookupRecord, "lookupCount")
  }
});
var F2DOT14 = new Fixed(16, "BE", 14);
var RegionAxisCoordinates = new Struct({
  startCoord: F2DOT14,
  peakCoord: F2DOT14,
  endCoord: F2DOT14
});
var VariationRegionList = new Struct({
  axisCount: uint16,
  regionCount: uint16,
  variationRegions: new ArrayT(new ArrayT(RegionAxisCoordinates, "axisCount"), "regionCount")
});
var DeltaSet = new Struct({
  shortDeltas: new ArrayT(int16, (t) => t.parent.shortDeltaCount),
  regionDeltas: new ArrayT(int8, (t) => t.parent.regionIndexCount - t.parent.shortDeltaCount),
  deltas: (t) => t.shortDeltas.concat(t.regionDeltas)
});
var ItemVariationData = new Struct({
  itemCount: uint16,
  shortDeltaCount: uint16,
  regionIndexCount: uint16,
  regionIndexes: new ArrayT(uint16, "regionIndexCount"),
  deltaSets: new ArrayT(DeltaSet, "itemCount")
});
var ItemVariationStore = new Struct({
  format: uint16,
  variationRegionList: new Pointer(uint32, VariationRegionList),
  variationDataCount: uint16,
  itemVariationData: new ArrayT(new Pointer(uint32, ItemVariationData), "variationDataCount")
});
var ConditionTable = new VersionedStruct(uint16, { 1: {
  axisIndex: uint16,
  filterRangeMinValue: F2DOT14,
  filterRangeMaxValue: F2DOT14
} });
var ConditionSet = new Struct({
  conditionCount: uint16,
  conditionTable: new ArrayT(new Pointer(uint32, ConditionTable), "conditionCount")
});
var FeatureTableSubstitutionRecord = new Struct({
  featureIndex: uint16,
  alternateFeatureTable: new Pointer(uint32, Feature, { type: "parent" })
});
var FeatureTableSubstitution = new Struct({
  version: fixed32,
  substitutionCount: uint16,
  substitutions: new ArrayT(FeatureTableSubstitutionRecord, "substitutionCount")
});
var FeatureVariationRecord = new Struct({
  conditionSet: new Pointer(uint32, ConditionSet, { type: "parent" }),
  featureTableSubstitution: new Pointer(uint32, FeatureTableSubstitution, { type: "parent" })
});
var FeatureVariations = new Struct({
  majorVersion: uint16,
  minorVersion: uint16,
  featureVariationRecordCount: uint32,
  featureVariationRecords: new ArrayT(FeatureVariationRecord, "featureVariationRecordCount")
});
var PredefinedOp = class {
  constructor(predefinedOps, type) {
    this.predefinedOps = predefinedOps;
    this.type = type;
  }
  decode(stream, parent, operands) {
    if (this.predefinedOps[operands[0]]) return this.predefinedOps[operands[0]];
    return this.type.decode(stream, parent, operands);
  }
  size(value, ctx) {
    return this.type.size(value, ctx);
  }
  encode(stream, value, ctx) {
    let index = this.predefinedOps.indexOf(value);
    if (index !== -1) return index;
    return this.type.encode(stream, value, ctx);
  }
};
var CFFEncodingVersion = class extends NumberT {
  constructor() {
    super("UInt8");
  }
  decode(stream) {
    return uint8.decode(stream) & 127;
  }
};
var Range1 = new Struct({
  first: uint16,
  nLeft: uint8
});
var Range2 = new Struct({
  first: uint16,
  nLeft: uint16
});
var CFFCustomEncoding = new VersionedStruct(new CFFEncodingVersion(), {
  0: {
    nCodes: uint8,
    codes: new ArrayT(uint8, "nCodes")
  },
  1: {
    nRanges: uint8,
    ranges: new ArrayT(Range1, "nRanges")
  }
});
var CFFEncoding = new PredefinedOp([StandardEncoding, ExpertEncoding], new CFFPointer(CFFCustomEncoding, { lazy: true }));
var RangeArray = class extends ArrayT {
  decode(stream, parent) {
    let length = resolveLength(this.length, stream, parent);
    let count = 0;
    let res = [];
    while (count < length) {
      let range2 = this.type.decode(stream, parent);
      range2.offset = count;
      count += range2.nLeft + 1;
      res.push(range2);
    }
    return res;
  }
};
var CFFCustomCharset = new VersionedStruct(uint8, {
  0: { glyphs: new ArrayT(uint16, (t) => t.parent.CharStrings.length - 1) },
  1: { ranges: new RangeArray(Range1, (t) => t.parent.CharStrings.length - 1) },
  2: { ranges: new RangeArray(Range2, (t) => t.parent.CharStrings.length - 1) }
});
var CFFCharset = new PredefinedOp([
  ISOAdobeCharset,
  ExpertCharset,
  ExpertSubsetCharset
], new CFFPointer(CFFCustomCharset, { lazy: true }));
var FDRange3 = new Struct({
  first: uint16,
  fd: uint8
});
var FDRange4 = new Struct({
  first: uint32,
  fd: uint16
});
var FDSelect = new VersionedStruct(uint8, {
  0: { fds: new ArrayT(uint8, (t) => t.parent.CharStrings.length) },
  3: {
    nRanges: uint16,
    ranges: new ArrayT(FDRange3, "nRanges"),
    sentinel: uint16
  },
  4: {
    nRanges: uint32,
    ranges: new ArrayT(FDRange4, "nRanges"),
    sentinel: uint32
  }
});
var ptr = new CFFPointer(CFFPrivateDict_default);
var CFFPrivateOp = class {
  decode(stream, parent, operands) {
    parent.length = operands[0];
    return ptr.decode(stream, parent, [operands[1]]);
  }
  size(dict, ctx) {
    return [CFFPrivateDict_default.size(dict, ctx, false), ptr.size(dict, ctx)[0]];
  }
  encode(stream, dict, ctx) {
    return [CFFPrivateDict_default.size(dict, ctx, false), ptr.encode(stream, dict, ctx)[0]];
  }
};
var FontDict = new CFFDict([
  [
    18,
    "Private",
    new CFFPrivateOp(),
    null
  ],
  [
    [12, 38],
    "FontName",
    "sid",
    null
  ],
  [
    [12, 7],
    "FontMatrix",
    "array",
    [
      1e-3,
      0,
      0,
      1e-3,
      0,
      0
    ]
  ],
  [
    [12, 5],
    "PaintType",
    "number",
    0
  ]
]);
var CFFTopDict = new CFFDict([
  [
    [12, 30],
    "ROS",
    [
      "sid",
      "sid",
      "number"
    ],
    null
  ],
  [
    0,
    "version",
    "sid",
    null
  ],
  [
    1,
    "Notice",
    "sid",
    null
  ],
  [
    [12, 0],
    "Copyright",
    "sid",
    null
  ],
  [
    2,
    "FullName",
    "sid",
    null
  ],
  [
    3,
    "FamilyName",
    "sid",
    null
  ],
  [
    4,
    "Weight",
    "sid",
    null
  ],
  [
    [12, 1],
    "isFixedPitch",
    "boolean",
    false
  ],
  [
    [12, 2],
    "ItalicAngle",
    "number",
    0
  ],
  [
    [12, 3],
    "UnderlinePosition",
    "number",
    -100
  ],
  [
    [12, 4],
    "UnderlineThickness",
    "number",
    50
  ],
  [
    [12, 5],
    "PaintType",
    "number",
    0
  ],
  [
    [12, 6],
    "CharstringType",
    "number",
    2
  ],
  [
    [12, 7],
    "FontMatrix",
    "array",
    [
      1e-3,
      0,
      0,
      1e-3,
      0,
      0
    ]
  ],
  [
    13,
    "UniqueID",
    "number",
    null
  ],
  [
    5,
    "FontBBox",
    "array",
    [
      0,
      0,
      0,
      0
    ]
  ],
  [
    [12, 8],
    "StrokeWidth",
    "number",
    0
  ],
  [
    14,
    "XUID",
    "array",
    null
  ],
  [
    15,
    "charset",
    CFFCharset,
    ISOAdobeCharset
  ],
  [
    16,
    "Encoding",
    CFFEncoding,
    StandardEncoding
  ],
  [
    17,
    "CharStrings",
    new CFFPointer(new CFFIndex()),
    null
  ],
  [
    18,
    "Private",
    new CFFPrivateOp(),
    null
  ],
  [
    [12, 20],
    "SyntheticBase",
    "number",
    null
  ],
  [
    [12, 21],
    "PostScript",
    "sid",
    null
  ],
  [
    [12, 22],
    "BaseFontName",
    "sid",
    null
  ],
  [
    [12, 23],
    "BaseFontBlend",
    "delta",
    null
  ],
  [
    [12, 31],
    "CIDFontVersion",
    "number",
    0
  ],
  [
    [12, 32],
    "CIDFontRevision",
    "number",
    0
  ],
  [
    [12, 33],
    "CIDFontType",
    "number",
    0
  ],
  [
    [12, 34],
    "CIDCount",
    "number",
    8720
  ],
  [
    [12, 35],
    "UIDBase",
    "number",
    null
  ],
  [
    [12, 37],
    "FDSelect",
    new CFFPointer(FDSelect, { lazy: true }),
    null
  ],
  [
    [12, 36],
    "FDArray",
    new CFFPointer(new CFFIndex(FontDict)),
    null
  ],
  [
    [12, 38],
    "FontName",
    "sid",
    null
  ]
]);
var VariationStore = new Struct({
  length: uint16,
  itemVariationStore: ItemVariationStore
});
var CFF2TopDict = new CFFDict([
  [
    [12, 7],
    "FontMatrix",
    "array",
    [
      1e-3,
      0,
      0,
      1e-3,
      0,
      0
    ]
  ],
  [
    17,
    "CharStrings",
    new CFFPointer(new CFFIndex()),
    null
  ],
  [
    [12, 37],
    "FDSelect",
    new CFFPointer(FDSelect, { lazy: true }),
    null
  ],
  [
    [12, 36],
    "FDArray",
    new CFFPointer(new CFFIndex(FontDict)),
    null
  ],
  [
    24,
    "vstore",
    new CFFPointer(VariationStore),
    null
  ],
  [
    25,
    "maxstack",
    "number",
    193
  ]
]);
var CFFTop = new VersionedStruct(fixed16, {
  1: {
    hdrSize: uint8,
    offSize: uint8,
    nameIndex: new CFFIndex(new StringT("length")),
    topDictIndex: new CFFIndex(CFFTopDict),
    stringIndex: new CFFIndex(new StringT("length")),
    globalSubrIndex: new CFFIndex()
  },
  2: {
    hdrSize: uint8,
    length: uint16,
    topDict: CFF2TopDict,
    globalSubrIndex: new CFFIndex()
  }
});
var CFFFont = class CFFFont2 {
  constructor(stream) {
    this.stream = stream;
    this.decode();
  }
  static decode(stream) {
    return new CFFFont2(stream);
  }
  decode() {
    this.stream.pos;
    let top = CFFTop.decode(this.stream);
    for (let key in top) {
      let val = top[key];
      this[key] = val;
    }
    if (this.version < 2) {
      if (this.topDictIndex.length !== 1) throw new Error("Only a single font is allowed in CFF");
      this.topDict = this.topDictIndex[0];
    }
    this.isCIDFont = this.topDict.ROS != null;
    return this;
  }
  string(sid) {
    if (this.version >= 2) return null;
    if (sid < CFFStandardStrings_default.length) return CFFStandardStrings_default[sid];
    return this.stringIndex[sid - CFFStandardStrings_default.length];
  }
  get postscriptName() {
    if (this.version < 2) return this.nameIndex[0];
    return null;
  }
  get fullName() {
    return this.string(this.topDict.FullName);
  }
  get familyName() {
    return this.string(this.topDict.FamilyName);
  }
  getCharString(glyph) {
    this.stream.pos = this.topDict.CharStrings[glyph].offset;
    return this.stream.readBuffer(this.topDict.CharStrings[glyph].length);
  }
  getGlyphName(gid) {
    if (this.version >= 2) return null;
    if (this.isCIDFont) return null;
    let { charset } = this.topDict;
    if (Array.isArray(charset)) return charset[gid];
    if (gid === 0) return ".notdef";
    gid -= 1;
    switch (charset.version) {
      case 0:
        return this.string(charset.glyphs[gid]);
      case 1:
      case 2:
        for (let i = 0; i < charset.ranges.length; i++) {
          let range2 = charset.ranges[i];
          if (range2.offset <= gid && gid <= range2.offset + range2.nLeft) return this.string(range2.first + (gid - range2.offset));
        }
    }
    return null;
  }
  fdForGlyph(gid) {
    if (!this.topDict.FDSelect) return null;
    switch (this.topDict.FDSelect.version) {
      case 0:
        return this.topDict.FDSelect.fds[gid];
      case 3:
      case 4:
        let { ranges } = this.topDict.FDSelect;
        let low = 0;
        let high = ranges.length - 1;
        while (low <= high) {
          let mid = low + high >> 1;
          if (gid < ranges[mid].first) high = mid - 1;
          else if (mid < high && gid >= ranges[mid + 1].first) low = mid + 1;
          else return ranges[mid].fd;
        }
      default:
        throw new Error(`Unknown FDSelect version: ${this.topDict.FDSelect.version}`);
    }
  }
  privateDictForGlyph(gid) {
    if (this.topDict.FDSelect) {
      let fd = this.fdForGlyph(gid);
      if (this.topDict.FDArray[fd]) return this.topDict.FDArray[fd].Private;
      return null;
    }
    if (this.version < 2) return this.topDict.Private;
    return this.topDict.FDArray[0].Private;
  }
};
var VerticalOrigin = new Struct({
  glyphIndex: uint16,
  vertOriginY: int16
});
var VORG_default = new Struct({
  majorVersion: uint16,
  minorVersion: uint16,
  defaultVertOriginY: int16,
  numVertOriginYMetrics: uint16,
  metrics: new ArrayT(VerticalOrigin, "numVertOriginYMetrics")
});
var BigMetrics = new Struct({
  height: uint8,
  width: uint8,
  horiBearingX: int8,
  horiBearingY: int8,
  horiAdvance: uint8,
  vertBearingX: int8,
  vertBearingY: int8,
  vertAdvance: uint8
});
var SmallMetrics = new Struct({
  height: uint8,
  width: uint8,
  bearingX: int8,
  bearingY: int8,
  advance: uint8
});
var EBDTComponent = new Struct({
  glyph: uint16,
  xOffset: int8,
  yOffset: int8
});
var ByteAligned = class {
};
var BitAligned = class {
};
new VersionedStruct("version", {
  1: {
    metrics: SmallMetrics,
    data: ByteAligned
  },
  2: {
    metrics: SmallMetrics,
    data: BitAligned
  },
  5: { data: BitAligned },
  6: {
    metrics: BigMetrics,
    data: ByteAligned
  },
  7: {
    metrics: BigMetrics,
    data: BitAligned
  },
  8: {
    metrics: SmallMetrics,
    pad: new Reserved(uint8),
    numComponents: uint16,
    components: new ArrayT(EBDTComponent, "numComponents")
  },
  9: {
    metrics: BigMetrics,
    pad: new Reserved(uint8),
    numComponents: uint16,
    components: new ArrayT(EBDTComponent, "numComponents")
  },
  17: {
    metrics: SmallMetrics,
    dataLen: uint32,
    data: new BufferT("dataLen")
  },
  18: {
    metrics: BigMetrics,
    dataLen: uint32,
    data: new BufferT("dataLen")
  },
  19: {
    dataLen: uint32,
    data: new BufferT("dataLen")
  }
});
var SBitLineMetrics = new Struct({
  ascender: int8,
  descender: int8,
  widthMax: uint8,
  caretSlopeNumerator: int8,
  caretSlopeDenominator: int8,
  caretOffset: int8,
  minOriginSB: int8,
  minAdvanceSB: int8,
  maxBeforeBL: int8,
  minAfterBL: int8,
  pad: new Reserved(int8, 2)
});
var CodeOffsetPair = new Struct({
  glyphCode: uint16,
  offset: uint16
});
var IndexSubtable = new VersionedStruct(uint16, {
  header: {
    imageFormat: uint16,
    imageDataOffset: uint32
  },
  1: { offsetArray: new ArrayT(uint32, (t) => t.parent.lastGlyphIndex - t.parent.firstGlyphIndex + 1) },
  2: {
    imageSize: uint32,
    bigMetrics: BigMetrics
  },
  3: { offsetArray: new ArrayT(uint16, (t) => t.parent.lastGlyphIndex - t.parent.firstGlyphIndex + 1) },
  4: {
    numGlyphs: uint32,
    glyphArray: new ArrayT(CodeOffsetPair, (t) => t.numGlyphs + 1)
  },
  5: {
    imageSize: uint32,
    bigMetrics: BigMetrics,
    numGlyphs: uint32,
    glyphCodeArray: new ArrayT(uint16, "numGlyphs")
  }
});
var IndexSubtableArray = new Struct({
  firstGlyphIndex: uint16,
  lastGlyphIndex: uint16,
  subtable: new Pointer(uint32, IndexSubtable)
});
var BitmapSizeTable = new Struct({
  indexSubTableArray: new Pointer(uint32, new ArrayT(IndexSubtableArray, 1), { type: "parent" }),
  indexTablesSize: uint32,
  numberOfIndexSubTables: uint32,
  colorRef: uint32,
  hori: SBitLineMetrics,
  vert: SBitLineMetrics,
  startGlyphIndex: uint16,
  endGlyphIndex: uint16,
  ppemX: uint8,
  ppemY: uint8,
  bitDepth: uint8,
  flags: new Bitfield(uint8, ["horizontal", "vertical"])
});
var EBLC_default = new Struct({
  version: uint32,
  numSizes: uint32,
  sizes: new ArrayT(BitmapSizeTable, "numSizes")
});
var ImageTable = new Struct({
  ppem: uint16,
  resolution: uint16,
  imageOffsets: new ArrayT(new Pointer(uint32, "void"), (t) => t.parent.parent.maxp.numGlyphs + 1)
});
var sbix_default = new Struct({
  version: uint16,
  flags: new Bitfield(uint16, ["renderOutlines"]),
  numImgTables: uint32,
  imageTables: new ArrayT(new Pointer(uint32, ImageTable), "numImgTables")
});
var LayerRecord = new Struct({
  gid: uint16,
  paletteIndex: uint16
});
var BaseGlyphRecord = new Struct({
  gid: uint16,
  firstLayerIndex: uint16,
  numLayers: uint16
});
var COLR_default = new Struct({
  version: uint16,
  numBaseGlyphRecords: uint16,
  baseGlyphRecord: new Pointer(uint32, new ArrayT(BaseGlyphRecord, "numBaseGlyphRecords")),
  layerRecords: new Pointer(uint32, new ArrayT(LayerRecord, "numLayerRecords"), { lazy: true }),
  numLayerRecords: uint16
});
var ColorRecord = new Struct({
  blue: uint8,
  green: uint8,
  red: uint8,
  alpha: uint8
});
var CPAL_default = new VersionedStruct(uint16, {
  header: {
    numPaletteEntries: uint16,
    numPalettes: uint16,
    numColorRecords: uint16,
    colorRecords: new Pointer(uint32, new ArrayT(ColorRecord, "numColorRecords")),
    colorRecordIndices: new ArrayT(uint16, "numPalettes")
  },
  0: {},
  1: {
    offsetPaletteTypeArray: new Pointer(uint32, new ArrayT(uint32, "numPalettes")),
    offsetPaletteLabelArray: new Pointer(uint32, new ArrayT(uint16, "numPalettes")),
    offsetPaletteEntryLabelArray: new Pointer(uint32, new ArrayT(uint16, "numPaletteEntries"))
  }
});
var BaseCoord = new VersionedStruct(uint16, {
  1: { coordinate: int16 },
  2: {
    coordinate: int16,
    referenceGlyph: uint16,
    baseCoordPoint: uint16
  },
  3: {
    coordinate: int16,
    deviceTable: new Pointer(uint16, Device)
  }
});
var BaseValues = new Struct({
  defaultIndex: uint16,
  baseCoordCount: uint16,
  baseCoords: new ArrayT(new Pointer(uint16, BaseCoord), "baseCoordCount")
});
var FeatMinMaxRecord = new Struct({
  tag: new StringT(4),
  minCoord: new Pointer(uint16, BaseCoord, { type: "parent" }),
  maxCoord: new Pointer(uint16, BaseCoord, { type: "parent" })
});
var MinMax = new Struct({
  minCoord: new Pointer(uint16, BaseCoord),
  maxCoord: new Pointer(uint16, BaseCoord),
  featMinMaxCount: uint16,
  featMinMaxRecords: new ArrayT(FeatMinMaxRecord, "featMinMaxCount")
});
var BaseLangSysRecord = new Struct({
  tag: new StringT(4),
  minMax: new Pointer(uint16, MinMax, { type: "parent" })
});
var BaseScript = new Struct({
  baseValues: new Pointer(uint16, BaseValues),
  defaultMinMax: new Pointer(uint16, MinMax),
  baseLangSysCount: uint16,
  baseLangSysRecords: new ArrayT(BaseLangSysRecord, "baseLangSysCount")
});
var BaseScriptRecord = new Struct({
  tag: new StringT(4),
  script: new Pointer(uint16, BaseScript, { type: "parent" })
});
var BaseScriptList = new ArrayT(BaseScriptRecord, uint16);
var BaseTagList = new ArrayT(new StringT(4), uint16);
var Axis$1 = new Struct({
  baseTagList: new Pointer(uint16, BaseTagList),
  baseScriptList: new Pointer(uint16, BaseScriptList)
});
var BASE_default = new VersionedStruct(uint32, {
  header: {
    horizAxis: new Pointer(uint16, Axis$1),
    vertAxis: new Pointer(uint16, Axis$1)
  },
  65536: {},
  65537: { itemVariationStore: new Pointer(uint32, ItemVariationStore) }
});
var AttachPoint = new ArrayT(uint16, uint16);
var AttachList = new Struct({
  coverage: new Pointer(uint16, Coverage),
  glyphCount: uint16,
  attachPoints: new ArrayT(new Pointer(uint16, AttachPoint), "glyphCount")
});
var CaretValue = new VersionedStruct(uint16, {
  1: { coordinate: int16 },
  2: { caretValuePoint: uint16 },
  3: {
    coordinate: int16,
    deviceTable: new Pointer(uint16, Device)
  }
});
var LigGlyph = new ArrayT(new Pointer(uint16, CaretValue), uint16);
var LigCaretList = new Struct({
  coverage: new Pointer(uint16, Coverage),
  ligGlyphCount: uint16,
  ligGlyphs: new ArrayT(new Pointer(uint16, LigGlyph), "ligGlyphCount")
});
var MarkGlyphSetsDef = new Struct({
  markSetTableFormat: uint16,
  markSetCount: uint16,
  coverage: new ArrayT(new Pointer(uint32, Coverage), "markSetCount")
});
var GDEF_default = new VersionedStruct(uint32, {
  header: {
    glyphClassDef: new Pointer(uint16, ClassDef),
    attachList: new Pointer(uint16, AttachList),
    ligCaretList: new Pointer(uint16, LigCaretList),
    markAttachClassDef: new Pointer(uint16, ClassDef)
  },
  65536: {},
  65538: { markGlyphSetsDef: new Pointer(uint16, MarkGlyphSetsDef) },
  65539: {
    markGlyphSetsDef: new Pointer(uint16, MarkGlyphSetsDef),
    itemVariationStore: new Pointer(uint32, ItemVariationStore)
  }
});
var ValueFormat = new Bitfield(uint16, [
  "xPlacement",
  "yPlacement",
  "xAdvance",
  "yAdvance",
  "xPlaDevice",
  "yPlaDevice",
  "xAdvDevice",
  "yAdvDevice"
]);
var types = {
  xPlacement: int16,
  yPlacement: int16,
  xAdvance: int16,
  yAdvance: int16,
  xPlaDevice: new Pointer(uint16, Device, {
    type: "global",
    relativeTo: (ctx) => ctx.rel
  }),
  yPlaDevice: new Pointer(uint16, Device, {
    type: "global",
    relativeTo: (ctx) => ctx.rel
  }),
  xAdvDevice: new Pointer(uint16, Device, {
    type: "global",
    relativeTo: (ctx) => ctx.rel
  }),
  yAdvDevice: new Pointer(uint16, Device, {
    type: "global",
    relativeTo: (ctx) => ctx.rel
  })
};
var ValueRecord$1 = class {
  constructor(key = "valueFormat", inPairSet = false) {
    this.key = key;
    this.inPairSet = inPairSet;
  }
  buildStruct(parent) {
    let struct = parent;
    while (!struct[this.key] && struct.parent) struct = struct.parent;
    if (!struct[this.key]) return;
    let fields = {};
    let offsetBase = this.inPairSet ? parent.parent : struct;
    fields.rel = () => offsetBase._startOffset;
    let format = struct[this.key];
    for (let key in format) if (format[key]) fields[key] = types[key];
    return new Struct(fields);
  }
  size(val, ctx) {
    return this.buildStruct(ctx).size(val, ctx);
  }
  decode(stream, parent) {
    let res = this.buildStruct(parent).decode(stream, parent);
    delete res.rel;
    return res;
  }
};
var PairValueRecord = new Struct({
  secondGlyph: uint16,
  value1: new ValueRecord$1("valueFormat1", true),
  value2: new ValueRecord$1("valueFormat2", true)
});
var PairSet = new ArrayT(PairValueRecord, uint16);
var Class2Record = new Struct({
  value1: new ValueRecord$1("valueFormat1"),
  value2: new ValueRecord$1("valueFormat2")
});
var Anchor = new VersionedStruct(uint16, {
  1: {
    xCoordinate: int16,
    yCoordinate: int16
  },
  2: {
    xCoordinate: int16,
    yCoordinate: int16,
    anchorPoint: uint16
  },
  3: {
    xCoordinate: int16,
    yCoordinate: int16,
    xDeviceTable: new Pointer(uint16, Device),
    yDeviceTable: new Pointer(uint16, Device)
  }
});
var EntryExitRecord = new Struct({
  entryAnchor: new Pointer(uint16, Anchor, { type: "parent" }),
  exitAnchor: new Pointer(uint16, Anchor, { type: "parent" })
});
var MarkRecord = new Struct({
  class: uint16,
  markAnchor: new Pointer(uint16, Anchor, { type: "parent" })
});
var MarkArray = new ArrayT(MarkRecord, uint16);
var BaseRecord = new ArrayT(new Pointer(uint16, Anchor), (t) => t.parent.classCount);
var BaseArray = new ArrayT(BaseRecord, uint16);
var ComponentRecord = new ArrayT(new Pointer(uint16, Anchor), (t) => t.parent.parent.classCount);
var LigatureAttach = new ArrayT(ComponentRecord, uint16);
var LigatureArray = new ArrayT(new Pointer(uint16, LigatureAttach), uint16);
var GPOSLookup = new VersionedStruct("lookupType", {
  1: new VersionedStruct(uint16, {
    1: {
      coverage: new Pointer(uint16, Coverage),
      valueFormat: ValueFormat,
      value: new ValueRecord$1()
    },
    2: {
      coverage: new Pointer(uint16, Coverage),
      valueFormat: ValueFormat,
      valueCount: uint16,
      values: new LazyArray(new ValueRecord$1(), "valueCount")
    }
  }),
  2: new VersionedStruct(uint16, {
    1: {
      coverage: new Pointer(uint16, Coverage),
      valueFormat1: ValueFormat,
      valueFormat2: ValueFormat,
      pairSetCount: uint16,
      pairSets: new LazyArray(new Pointer(uint16, PairSet), "pairSetCount")
    },
    2: {
      coverage: new Pointer(uint16, Coverage),
      valueFormat1: ValueFormat,
      valueFormat2: ValueFormat,
      classDef1: new Pointer(uint16, ClassDef),
      classDef2: new Pointer(uint16, ClassDef),
      class1Count: uint16,
      class2Count: uint16,
      classRecords: new LazyArray(new LazyArray(Class2Record, "class2Count"), "class1Count")
    }
  }),
  3: {
    format: uint16,
    coverage: new Pointer(uint16, Coverage),
    entryExitCount: uint16,
    entryExitRecords: new ArrayT(EntryExitRecord, "entryExitCount")
  },
  4: {
    format: uint16,
    markCoverage: new Pointer(uint16, Coverage),
    baseCoverage: new Pointer(uint16, Coverage),
    classCount: uint16,
    markArray: new Pointer(uint16, MarkArray),
    baseArray: new Pointer(uint16, BaseArray)
  },
  5: {
    format: uint16,
    markCoverage: new Pointer(uint16, Coverage),
    ligatureCoverage: new Pointer(uint16, Coverage),
    classCount: uint16,
    markArray: new Pointer(uint16, MarkArray),
    ligatureArray: new Pointer(uint16, LigatureArray)
  },
  6: {
    format: uint16,
    mark1Coverage: new Pointer(uint16, Coverage),
    mark2Coverage: new Pointer(uint16, Coverage),
    classCount: uint16,
    mark1Array: new Pointer(uint16, MarkArray),
    mark2Array: new Pointer(uint16, BaseArray)
  },
  7: Context,
  8: ChainingContext,
  9: {
    posFormat: uint16,
    lookupType: uint16,
    extension: new Pointer(uint32, null)
  }
});
GPOSLookup.versions[9].extension.type = GPOSLookup;
var GPOS_default = new VersionedStruct(uint32, {
  header: {
    scriptList: new Pointer(uint16, ScriptList),
    featureList: new Pointer(uint16, FeatureList),
    lookupList: new Pointer(uint16, new LookupList(GPOSLookup))
  },
  65536: {},
  65537: { featureVariations: new Pointer(uint32, FeatureVariations) }
});
var Sequence = new ArrayT(uint16, uint16);
var AlternateSet = Sequence;
var Ligature = new Struct({
  glyph: uint16,
  compCount: uint16,
  components: new ArrayT(uint16, (t) => t.compCount - 1)
});
var LigatureSet = new ArrayT(new Pointer(uint16, Ligature), uint16);
var GSUBLookup = new VersionedStruct("lookupType", {
  1: new VersionedStruct(uint16, {
    1: {
      coverage: new Pointer(uint16, Coverage),
      deltaGlyphID: int16
    },
    2: {
      coverage: new Pointer(uint16, Coverage),
      glyphCount: uint16,
      substitute: new LazyArray(uint16, "glyphCount")
    }
  }),
  2: {
    substFormat: uint16,
    coverage: new Pointer(uint16, Coverage),
    count: uint16,
    sequences: new LazyArray(new Pointer(uint16, Sequence), "count")
  },
  3: {
    substFormat: uint16,
    coverage: new Pointer(uint16, Coverage),
    count: uint16,
    alternateSet: new LazyArray(new Pointer(uint16, AlternateSet), "count")
  },
  4: {
    substFormat: uint16,
    coverage: new Pointer(uint16, Coverage),
    count: uint16,
    ligatureSets: new LazyArray(new Pointer(uint16, LigatureSet), "count")
  },
  5: Context,
  6: ChainingContext,
  7: {
    substFormat: uint16,
    lookupType: uint16,
    extension: new Pointer(uint32, null)
  },
  8: {
    substFormat: uint16,
    coverage: new Pointer(uint16, Coverage),
    backtrackGlyphCount: uint16,
    backtrackCoverage: new ArrayT(new Pointer(uint16, Coverage), "backtrackGlyphCount"),
    lookaheadGlyphCount: uint16,
    lookaheadCoverage: new ArrayT(new Pointer(uint16, Coverage), "lookaheadGlyphCount"),
    glyphCount: uint16,
    substitute: new LazyArray(uint16, "glyphCount")
  }
});
GSUBLookup.versions[7].extension.type = GSUBLookup;
var GSUB_default = new VersionedStruct(uint32, {
  header: {
    scriptList: new Pointer(uint16, ScriptList),
    featureList: new Pointer(uint16, FeatureList),
    lookupList: new Pointer(uint16, new LookupList(GSUBLookup))
  },
  65536: {},
  65537: { featureVariations: new Pointer(uint32, FeatureVariations) }
});
var JstfGSUBModList = new ArrayT(uint16, uint16);
var JstfPriority = new Struct({
  shrinkageEnableGSUB: new Pointer(uint16, JstfGSUBModList),
  shrinkageDisableGSUB: new Pointer(uint16, JstfGSUBModList),
  shrinkageEnableGPOS: new Pointer(uint16, JstfGSUBModList),
  shrinkageDisableGPOS: new Pointer(uint16, JstfGSUBModList),
  shrinkageJstfMax: new Pointer(uint16, new LookupList(GPOSLookup)),
  extensionEnableGSUB: new Pointer(uint16, JstfGSUBModList),
  extensionDisableGSUB: new Pointer(uint16, JstfGSUBModList),
  extensionEnableGPOS: new Pointer(uint16, JstfGSUBModList),
  extensionDisableGPOS: new Pointer(uint16, JstfGSUBModList),
  extensionJstfMax: new Pointer(uint16, new LookupList(GPOSLookup))
});
var JstfLangSys = new ArrayT(new Pointer(uint16, JstfPriority), uint16);
var JstfLangSysRecord = new Struct({
  tag: new StringT(4),
  jstfLangSys: new Pointer(uint16, JstfLangSys)
});
var JstfScript = new Struct({
  extenderGlyphs: new Pointer(uint16, new ArrayT(uint16, uint16)),
  defaultLangSys: new Pointer(uint16, JstfLangSys),
  langSysCount: uint16,
  langSysRecords: new ArrayT(JstfLangSysRecord, "langSysCount")
});
var JstfScriptRecord = new Struct({
  tag: new StringT(4),
  script: new Pointer(uint16, JstfScript, { type: "parent" })
});
var JSTF_default = new Struct({
  version: uint32,
  scriptCount: uint16,
  scriptList: new ArrayT(JstfScriptRecord, "scriptCount")
});
var AxisRecord = new Struct({
  axisTag: new StringT(4),
  axisNameID: uint16,
  axisOrdering: uint16
});
var AxisValue = new VersionedStruct(uint16, {
  1: {
    axisIndex: uint16,
    flags: uint16,
    valueNameID: uint16,
    value: fixed32
  },
  2: {
    axisIndex: uint16,
    flags: uint16,
    valueNameID: uint16,
    nominalValue: fixed32,
    rangeMinValue: fixed32,
    rangeMaxValue: fixed32
  },
  3: {
    axisIndex: uint16,
    flags: uint16,
    valueNameID: uint16,
    value: fixed32,
    linkedValue: fixed32
  },
  4: {
    axisCount: uint16,
    flags: uint16,
    valueNameID: uint16,
    axisValues: new ArrayT(new Struct({
      axisIndex: uint16,
      value: fixed32
    }), "axisCount")
  }
});
var AxisValueArray = new Struct({ axisValues: new ArrayT(new Pointer(uint16, AxisValue), (parent) => parent.parent.axisValueCount) });
var STATStruct = class extends VersionedStruct {
  decode(stream, parent) {
    let value = super.decode(stream, parent);
    value.axisValues = value.offsetToAxisValueOffsets.axisValues;
    delete value.offsetToAxisValueOffsets;
    return value;
  }
  encode(stream, value, parent) {
    value.offsetToAxisValueOffsets = { axisValues: value.axisValues };
    delete value.axisValues;
    return super.encode(stream, value, parent);
  }
};
var STAT_default = new STATStruct(uint32, {
  header: {
    designAxisSize: uint16,
    designAxisCount: uint16,
    designAxes: new Pointer(uint32, new ArrayT(AxisRecord, "designAxisCount")),
    axisValueCount: uint16,
    offsetToAxisValueOffsets: new Pointer(uint32, AxisValueArray)
  },
  65536: {},
  65537: { elidedFallbackNameID: uint16 },
  65538: { elidedFallbackNameID: uint16 }
});
var VariableSizeNumber = class {
  constructor(size) {
    this._size = size;
  }
  decode(stream, parent) {
    switch (this.size(0, parent)) {
      case 1:
        return stream.readUInt8();
      case 2:
        return stream.readUInt16BE();
      case 3:
        return stream.readUInt24BE();
      case 4:
        return stream.readUInt32BE();
    }
  }
  size(val, parent) {
    return resolveLength(this._size, null, parent);
  }
};
var MapDataEntry = new Struct({
  entry: new VariableSizeNumber((t) => ((t.parent.entryFormat & 48) >> 4) + 1),
  outerIndex: (t) => t.entry >> (t.parent.entryFormat & 15) + 1,
  innerIndex: (t) => t.entry & (1 << (t.parent.entryFormat & 15) + 1) - 1
});
var DeltaSetIndexMap = new Struct({
  entryFormat: uint16,
  mapCount: uint16,
  mapData: new ArrayT(MapDataEntry, "mapCount")
});
var HVAR_default = new Struct({
  majorVersion: uint16,
  minorVersion: uint16,
  itemVariationStore: new Pointer(uint32, ItemVariationStore),
  advanceWidthMapping: new Pointer(uint32, DeltaSetIndexMap),
  LSBMapping: new Pointer(uint32, DeltaSetIndexMap),
  RSBMapping: new Pointer(uint32, DeltaSetIndexMap)
});
var ValueRecord = new Struct({
  valueTag: new StringT(4),
  deltaSetOuterIndex: uint16,
  deltaSetInnerIndex: uint16
});
var MVAR = new Struct({
  majorVersion: uint16,
  minorVersion: uint16,
  reserved: uint16,
  valueRecordSize: uint16,
  valueRecordCount: uint16,
  itemVariationStore: new Pointer(uint16, ItemVariationStore),
  valueRecords: new ArrayT(ValueRecord, "valueRecordCount")
});
var VVAR_default = new Struct({
  majorVersion: uint16,
  minorVersion: uint16,
  itemVariationStore: new Pointer(uint32, ItemVariationStore),
  advanceHeightMapping: new Pointer(uint32, DeltaSetIndexMap),
  TSBMapping: new Pointer(uint32, DeltaSetIndexMap),
  BSBMapping: new Pointer(uint32, DeltaSetIndexMap),
  verticalOriginMapping: new Pointer(uint32, DeltaSetIndexMap)
});
var Signature = new Struct({
  format: uint32,
  length: uint32,
  offset: uint32
});
var SignatureBlock = new Struct({
  reserved: new Reserved(uint16, 2),
  cbSignature: uint32,
  signature: new BufferT("cbSignature")
});
var DSIG_default = new Struct({
  ulVersion: uint32,
  usNumSigs: uint16,
  usFlag: uint16,
  signatures: new ArrayT(Signature, "usNumSigs"),
  signatureBlocks: new ArrayT(SignatureBlock, "usNumSigs")
});
var GaspRange = new Struct({
  rangeMaxPPEM: uint16,
  rangeGaspBehavior: new Bitfield(uint16, [
    "grayscale",
    "gridfit",
    "symmetricSmoothing",
    "symmetricGridfit"
  ])
});
var gasp_default = new Struct({
  version: uint16,
  numRanges: uint16,
  gaspRanges: new ArrayT(GaspRange, "numRanges")
});
var DeviceRecord = new Struct({
  pixelSize: uint8,
  maximumWidth: uint8,
  widths: new ArrayT(uint8, (t) => t.parent.parent.maxp.numGlyphs),
  padding: new Reserved(uint8, (t) => Math.max(0, t.parent.sizeDeviceRecord - t._currentOffset))
});
var hdmx_default = new Struct({
  version: uint16,
  numRecords: int16,
  sizeDeviceRecord: int32,
  records: new ArrayT(DeviceRecord, "numRecords")
});
var KernPair = new Struct({
  left: uint16,
  right: uint16,
  value: int16
});
var ClassTable$1 = new Struct({
  firstGlyph: uint16,
  nGlyphs: uint16,
  offsets: new ArrayT(uint16, "nGlyphs"),
  max: (t) => t.offsets.length && Math.max.apply(Math, t.offsets)
});
var Kern2Array = new Struct({
  off: (t) => t._startOffset - t.parent.parent._startOffset,
  len: (t) => ((t.parent.leftTable.max - t.off) / t.parent.rowWidth + 1) * (t.parent.rowWidth / 2),
  values: new LazyArray(int16, "len")
});
var KernSubtable = new VersionedStruct("format", {
  0: {
    nPairs: uint16,
    searchRange: uint16,
    entrySelector: uint16,
    rangeShift: uint16,
    pairs: new ArrayT(KernPair, "nPairs")
  },
  2: {
    rowWidth: uint16,
    leftTable: new Pointer(uint16, ClassTable$1, { type: "parent" }),
    rightTable: new Pointer(uint16, ClassTable$1, { type: "parent" }),
    array: new Pointer(uint16, Kern2Array, { type: "parent" })
  },
  3: {
    glyphCount: uint16,
    kernValueCount: uint8,
    leftClassCount: uint8,
    rightClassCount: uint8,
    flags: uint8,
    kernValue: new ArrayT(int16, "kernValueCount"),
    leftClass: new ArrayT(uint8, "glyphCount"),
    rightClass: new ArrayT(uint8, "glyphCount"),
    kernIndex: new ArrayT(uint8, (t) => t.leftClassCount * t.rightClassCount)
  }
});
var KernTable = new VersionedStruct("version", {
  0: {
    subVersion: uint16,
    length: uint16,
    format: uint8,
    coverage: new Bitfield(uint8, [
      "horizontal",
      "minimum",
      "crossStream",
      "override"
    ]),
    subtable: KernSubtable,
    padding: new Reserved(uint8, (t) => t.length - t._currentOffset)
  },
  1: {
    length: uint32,
    coverage: new Bitfield(uint8, [
      null,
      null,
      null,
      null,
      null,
      "variation",
      "crossStream",
      "vertical"
    ]),
    format: uint8,
    tupleIndex: uint16,
    subtable: KernSubtable,
    padding: new Reserved(uint8, (t) => t.length - t._currentOffset)
  }
});
var kern_default = new VersionedStruct(uint16, {
  0: {
    nTables: uint16,
    tables: new ArrayT(KernTable, "nTables")
  },
  1: {
    reserved: new Reserved(uint16),
    nTables: uint32,
    tables: new ArrayT(KernTable, "nTables")
  }
});
var LTSH_default = new Struct({
  version: uint16,
  numGlyphs: uint16,
  yPels: new ArrayT(uint8, "numGlyphs")
});
var PCLT_default = new Struct({
  version: uint16,
  fontNumber: uint32,
  pitch: uint16,
  xHeight: uint16,
  style: uint16,
  typeFamily: uint16,
  capHeight: uint16,
  symbolSet: uint16,
  typeface: new StringT(16),
  characterComplement: new StringT(8),
  fileName: new StringT(6),
  strokeWeight: new StringT(1),
  widthType: new StringT(1),
  serifStyle: uint8,
  reserved: new Reserved(uint8)
});
var Ratio = new Struct({
  bCharSet: uint8,
  xRatio: uint8,
  yStartRatio: uint8,
  yEndRatio: uint8
});
var vTable = new Struct({
  yPelHeight: uint16,
  yMax: int16,
  yMin: int16
});
var VdmxGroup = new Struct({
  recs: uint16,
  startsz: uint8,
  endsz: uint8,
  entries: new ArrayT(vTable, "recs")
});
var VDMX_default = new Struct({
  version: uint16,
  numRecs: uint16,
  numRatios: uint16,
  ratioRanges: new ArrayT(Ratio, "numRatios"),
  offsets: new ArrayT(uint16, "numRatios"),
  groups: new ArrayT(VdmxGroup, "numRecs")
});
var vhea_default = new Struct({
  version: version16Dot16,
  ascent: int16,
  descent: int16,
  lineGap: int16,
  advanceHeightMax: int16,
  minTopSideBearing: int16,
  minBottomSideBearing: int16,
  yMaxExtent: int16,
  caretSlopeRise: int16,
  caretSlopeRun: int16,
  caretOffset: int16,
  reserved: new Reserved(int16, 4),
  metricDataFormat: int16,
  numberOfMetrics: uint16
});
var VmtxEntry = new Struct({
  advance: uint16,
  bearing: int16
});
var vmtx_default = new Struct({
  metrics: new LazyArray(VmtxEntry, (t) => t.parent.vhea.numberOfMetrics),
  bearings: new LazyArray(int16, (t) => t.parent.maxp.numGlyphs - t.parent.vhea.numberOfMetrics)
});
var shortFrac$1 = new Fixed(16, "BE", 14);
var Correspondence = new Struct({
  fromCoord: shortFrac$1,
  toCoord: shortFrac$1
});
var Segment = new Struct({
  pairCount: uint16,
  correspondence: new ArrayT(Correspondence, "pairCount")
});
var avar_default = new Struct({
  version: fixed32,
  axisCount: uint32,
  segment: new ArrayT(Segment, "axisCount")
});
var UnboundedArrayAccessor = class {
  constructor(type, stream, parent) {
    this.type = type;
    this.stream = stream;
    this.parent = parent;
    this.base = this.stream.pos;
    this._items = [];
  }
  getItem(index) {
    let size = this.type.size(null, this.parent);
    let offset = this.base + size * index;
    if (index < 0 || offset + size > this.stream.length) return null;
    if (this._items[index] == null) {
      let pos = this.stream.pos;
      this.stream.pos = offset;
      this._items[index] = this.type.decode(this.stream, this.parent);
      this.stream.pos = pos;
    }
    return this._items[index];
  }
  inspect() {
    return `[UnboundedArray ${this.type.constructor.name}]`;
  }
};
var UnboundedArray = class extends ArrayT {
  constructor(type) {
    super(type, 0);
  }
  decode(stream, parent) {
    return new UnboundedArrayAccessor(this.type, stream, parent);
  }
};
var LookupTable = function(ValueType = uint16) {
  class Shadow {
    constructor(type) {
      this.type = type;
    }
    decode(stream, ctx) {
      ctx = ctx.parent.parent;
      return this.type.decode(stream, ctx);
    }
    size(val, ctx) {
      ctx = ctx.parent.parent;
      return this.type.size(val, ctx);
    }
    encode(stream, val, ctx) {
      ctx = ctx.parent.parent;
      return this.type.encode(stream, val, ctx);
    }
  }
  ValueType = new Shadow(ValueType);
  let BinarySearchHeader = new Struct({
    unitSize: uint16,
    nUnits: uint16,
    searchRange: uint16,
    entrySelector: uint16,
    rangeShift: uint16
  });
  let LookupSegmentSingle = new Struct({
    lastGlyph: uint16,
    firstGlyph: uint16,
    value: ValueType
  });
  let LookupSegmentArray = new Struct({
    lastGlyph: uint16,
    firstGlyph: uint16,
    values: new Pointer(uint16, new ArrayT(ValueType, (t) => t.lastGlyph - t.firstGlyph + 1), { type: "parent" })
  });
  let LookupSingle = new Struct({
    glyph: uint16,
    value: ValueType
  });
  return new VersionedStruct(uint16, {
    0: { values: new UnboundedArray(ValueType) },
    2: {
      binarySearchHeader: BinarySearchHeader,
      segments: new ArrayT(LookupSegmentSingle, (t) => t.binarySearchHeader.nUnits)
    },
    4: {
      binarySearchHeader: BinarySearchHeader,
      segments: new ArrayT(LookupSegmentArray, (t) => t.binarySearchHeader.nUnits)
    },
    6: {
      binarySearchHeader: BinarySearchHeader,
      segments: new ArrayT(LookupSingle, (t) => t.binarySearchHeader.nUnits)
    },
    8: {
      firstGlyph: uint16,
      count: uint16,
      values: new ArrayT(ValueType, "count")
    }
  });
};
function StateTable(entryData = {}, lookupType = uint16) {
  let entry = Object.assign({
    newState: uint16,
    flags: uint16
  }, entryData);
  let Entry = new Struct(entry);
  let StateArray = new UnboundedArray(new ArrayT(uint16, (t) => t.nClasses));
  return new Struct({
    nClasses: uint32,
    classTable: new Pointer(uint32, new LookupTable(lookupType)),
    stateArray: new Pointer(uint32, StateArray),
    entryTable: new Pointer(uint32, new UnboundedArray(Entry))
  });
}
function StateTable1(entryData = {}, lookupType = uint16) {
  let ClassLookupTable = new Struct({
    version() {
      return 8;
    },
    firstGlyph: uint16,
    values: new ArrayT(uint8, uint16)
  });
  let entry = Object.assign({
    newStateOffset: uint16,
    newState: (t) => (t.newStateOffset - (t.parent.stateArray.base - t.parent._startOffset)) / t.parent.nClasses,
    flags: uint16
  }, entryData);
  let Entry = new Struct(entry);
  let StateArray = new UnboundedArray(new ArrayT(uint8, (t) => t.nClasses));
  return new Struct({
    nClasses: uint16,
    classTable: new Pointer(uint16, ClassLookupTable),
    stateArray: new Pointer(uint16, StateArray),
    entryTable: new Pointer(uint16, new UnboundedArray(Entry))
  });
}
var BslnSubtable = new VersionedStruct("format", {
  0: { deltas: new ArrayT(int16, 32) },
  1: {
    deltas: new ArrayT(int16, 32),
    mappingData: new LookupTable(uint16)
  },
  2: {
    standardGlyph: uint16,
    controlPoints: new ArrayT(uint16, 32)
  },
  3: {
    standardGlyph: uint16,
    controlPoints: new ArrayT(uint16, 32),
    mappingData: new LookupTable(uint16)
  }
});
var bsln_default = new Struct({
  version: fixed32,
  format: uint16,
  defaultBaseline: uint16,
  subtable: BslnSubtable
});
var Setting = new Struct({
  setting: uint16,
  nameIndex: int16,
  name: (t) => t.parent.parent.parent.name.records.fontFeatures[t.nameIndex]
});
var FeatureName = new Struct({
  feature: uint16,
  nSettings: uint16,
  settingTable: new Pointer(uint32, new ArrayT(Setting, "nSettings"), { type: "parent" }),
  featureFlags: new Bitfield(uint8, [
    null,
    null,
    null,
    null,
    null,
    null,
    "hasDefault",
    "exclusive"
  ]),
  defaultSetting: uint8,
  nameIndex: int16,
  name: (t) => t.parent.parent.name.records.fontFeatures[t.nameIndex]
});
var feat_default = new Struct({
  version: fixed32,
  featureNameCount: uint16,
  reserved1: new Reserved(uint16),
  reserved2: new Reserved(uint32),
  featureNames: new ArrayT(FeatureName, "featureNameCount")
});
var Axis = new Struct({
  axisTag: new StringT(4),
  minValue: fixed32,
  defaultValue: fixed32,
  maxValue: fixed32,
  flags: uint16,
  nameID: uint16,
  name: (t) => t.parent.parent.name.records.fontFeatures[t.nameID]
});
var Instance = new Struct({
  nameID: uint16,
  name: (t) => t.parent.parent.name.records.fontFeatures[t.nameID],
  flags: uint16,
  coord: new ArrayT(fixed32, (t) => t.parent.axisCount),
  postscriptNameID: new Optional(uint16, (t) => t.parent.instanceSize - t._currentOffset > 0)
});
var fvar_default = new Struct({
  version: fixed32,
  offsetToData: uint16,
  countSizePairs: uint16,
  axisCount: uint16,
  axisSize: uint16,
  instanceCount: uint16,
  instanceSize: uint16,
  axis: new ArrayT(Axis, "axisCount"),
  instance: new ArrayT(Instance, "instanceCount")
});
var shortFrac = new Fixed(16, "BE", 14);
var Offset = class {
  static decode(stream, parent) {
    return parent.flags ? stream.readUInt32BE() : stream.readUInt16BE() * 2;
  }
};
var gvar = new Struct({
  version: uint16,
  reserved: new Reserved(uint16),
  axisCount: uint16,
  globalCoordCount: uint16,
  globalCoords: new Pointer(uint32, new ArrayT(new ArrayT(shortFrac, "axisCount"), "globalCoordCount")),
  glyphCount: uint16,
  flags: uint16,
  offsetToData: uint32,
  offsets: new ArrayT(new Pointer(Offset, "void", {
    relativeTo: (ctx) => ctx.offsetToData,
    allowNull: false
  }), (t) => t.glyphCount + 1)
});
var ClassTable = new Struct({
  length: uint16,
  coverage: uint16,
  subFeatureFlags: uint32,
  stateTable: new StateTable1()
});
var WidthDeltaRecord = new Struct({
  justClass: uint32,
  beforeGrowLimit: fixed32,
  beforeShrinkLimit: fixed32,
  afterGrowLimit: fixed32,
  afterShrinkLimit: fixed32,
  growFlags: uint16,
  shrinkFlags: uint16
});
var WidthDeltaCluster = new ArrayT(WidthDeltaRecord, uint32);
var ActionData = new VersionedStruct("actionType", {
  0: {
    lowerLimit: fixed32,
    upperLimit: fixed32,
    order: uint16,
    glyphs: new ArrayT(uint16, uint16)
  },
  1: { addGlyph: uint16 },
  2: {
    substThreshold: fixed32,
    addGlyph: uint16,
    substGlyph: uint16
  },
  3: {},
  4: {
    variationAxis: uint32,
    minimumLimit: fixed32,
    noStretchValue: fixed32,
    maximumLimit: fixed32
  },
  5: {
    flags: uint16,
    glyph: uint16
  }
});
var Action = new Struct({
  actionClass: uint16,
  actionType: uint16,
  actionLength: uint32,
  actionData: ActionData,
  padding: new Reserved(uint8, (t) => t.actionLength - t._currentOffset)
});
var PostcompensationAction = new ArrayT(Action, uint32);
var PostCompensationTable = new Struct({ lookupTable: new LookupTable(new Pointer(uint16, PostcompensationAction)) });
var JustificationTable = new Struct({
  classTable: new Pointer(uint16, ClassTable, { type: "parent" }),
  wdcOffset: uint16,
  postCompensationTable: new Pointer(uint16, PostCompensationTable, { type: "parent" }),
  widthDeltaClusters: new LookupTable(new Pointer(uint16, WidthDeltaCluster, {
    type: "parent",
    relativeTo: (ctx) => ctx.wdcOffset
  }))
});
var just_default = new Struct({
  version: uint32,
  format: uint16,
  horizontal: new Pointer(uint16, JustificationTable),
  vertical: new Pointer(uint16, JustificationTable)
});
var LigatureData = { action: uint16 };
var ContextualData = {
  markIndex: uint16,
  currentIndex: uint16
};
var InsertionData = {
  currentInsertIndex: uint16,
  markedInsertIndex: uint16
};
var SubstitutionTable = new Struct({ items: new UnboundedArray(new Pointer(uint32, new LookupTable())) });
var SubtableData = new VersionedStruct("type", {
  0: { stateTable: new StateTable() },
  1: {
    stateTable: new StateTable(ContextualData),
    substitutionTable: new Pointer(uint32, SubstitutionTable)
  },
  2: {
    stateTable: new StateTable(LigatureData),
    ligatureActions: new Pointer(uint32, new UnboundedArray(uint32)),
    components: new Pointer(uint32, new UnboundedArray(uint16)),
    ligatureList: new Pointer(uint32, new UnboundedArray(uint16))
  },
  4: { lookupTable: new LookupTable() },
  5: {
    stateTable: new StateTable(InsertionData),
    insertionActions: new Pointer(uint32, new UnboundedArray(uint16))
  }
});
var Subtable = new Struct({
  length: uint32,
  coverage: uint24,
  type: uint8,
  subFeatureFlags: uint32,
  table: SubtableData,
  padding: new Reserved(uint8, (t) => t.length - t._currentOffset)
});
var FeatureEntry = new Struct({
  featureType: uint16,
  featureSetting: uint16,
  enableFlags: uint32,
  disableFlags: uint32
});
var MorxChain = new Struct({
  defaultFlags: uint32,
  chainLength: uint32,
  nFeatureEntries: uint32,
  nSubtables: uint32,
  features: new ArrayT(FeatureEntry, "nFeatureEntries"),
  subtables: new ArrayT(Subtable, "nSubtables")
});
var morx_default = new Struct({
  version: uint16,
  unused: new Reserved(uint16),
  nChains: uint32,
  chains: new ArrayT(MorxChain, "nChains")
});
var OpticalBounds = new Struct({
  left: int16,
  top: int16,
  right: int16,
  bottom: int16
});
var opbd_default = new Struct({
  version: fixed32,
  format: uint16,
  lookupTable: new LookupTable(OpticalBounds)
});
var tables = {};
tables.cmap = cmap_default;
tables.head = head_default;
tables.hhea = hhea_default;
tables.hmtx = hmtx_default;
tables.maxp = maxp_default;
tables.name = NameTable;
tables["OS/2"] = OS2;
tables.post = post_default;
tables.fpgm = fpgm_default;
tables.loca = loca;
tables.prep = prep_default;
tables["cvt "] = cvt_default;
tables.glyf = glyf_default;
tables["CFF "] = CFFFont;
tables["CFF2"] = CFFFont;
tables.VORG = VORG_default;
tables.EBLC = EBLC_default;
tables.CBLC = tables.EBLC;
tables.sbix = sbix_default;
tables.COLR = COLR_default;
tables.CPAL = CPAL_default;
tables.BASE = BASE_default;
tables.GDEF = GDEF_default;
tables.GPOS = GPOS_default;
tables.GSUB = GSUB_default;
tables.JSTF = JSTF_default;
tables.STAT = STAT_default;
tables.HVAR = HVAR_default;
tables.MVAR = MVAR;
tables.VVAR = VVAR_default;
tables.DSIG = DSIG_default;
tables.gasp = gasp_default;
tables.hdmx = hdmx_default;
tables.kern = kern_default;
tables.LTSH = LTSH_default;
tables.PCLT = PCLT_default;
tables.VDMX = VDMX_default;
tables.vhea = vhea_default;
tables.vmtx = vmtx_default;
tables.avar = avar_default;
tables.bsln = bsln_default;
tables.feat = feat_default;
tables.fvar = fvar_default;
tables.gvar = gvar;
tables.just = just_default;
tables.morx = morx_default;
tables.opbd = opbd_default;
var TableEntry = new Struct({
  tag: new StringT(4),
  checkSum: uint32,
  offset: new Pointer(uint32, "void", { type: "global" }),
  length: uint32
});
var Directory = new Struct({
  tag: new StringT(4),
  numTables: uint16,
  searchRange: uint16,
  entrySelector: uint16,
  rangeShift: uint16,
  tables: new ArrayT(TableEntry, "numTables")
});
Directory.process = function() {
  let tables2 = {};
  for (let table of this.tables) tables2[table.tag] = table;
  this.tables = tables2;
};
Directory.preEncode = function() {
  if (!Array.isArray(this.tables)) {
    let tables$1 = [];
    for (let tag in this.tables) {
      let table = this.tables[tag];
      if (table) tables$1.push({
        tag,
        checkSum: 0,
        offset: new VoidPointer(tables[tag], table),
        length: tables[tag].size(table)
      });
    }
    this.tables = tables$1;
  }
  this.tag = "true";
  this.numTables = this.tables.length;
  let maxExponentFor2 = Math.floor(Math.log(this.numTables) / Math.LN2);
  let maxPowerOf2 = Math.pow(2, maxExponentFor2);
  this.searchRange = maxPowerOf2 * 16;
  this.entrySelector = Math.log(maxPowerOf2) / Math.LN2;
  this.rangeShift = this.numTables * 16 - this.searchRange;
};
function appendRange(codes, start, end) {
  if (codes.length) start = Math.max(start, codes[codes.length - 1] + 1);
  end = Math.min(end, 1114111);
  for (let code = start; code <= end; code++) codes.push(code);
}
var CmapProcessor = class {
  constructor(cmapTable, fontPage = 0) {
    this.encoding = null;
    this.cmap = this.findSubtable(cmapTable, [[3, 0]]);
    this.symbolPUA = this.cmap !== null && fontPage === 0;
    if (!this.cmap) this.cmap = this.findSubtable(cmapTable, [
      [3, 10],
      [0, 6],
      [0, 4],
      [3, 1],
      [0, 3],
      [0, 2],
      [0, 1],
      [0, 0]
    ]);
    if (!this.cmap) for (let cmap of cmapTable.tables) {
      let mapping = getEncodingMapping(getEncoding(cmap.platformID, cmap.encodingID, cmap.table.language - 1));
      if (mapping) {
        this.cmap = cmap.table;
        this.encoding = mapping;
      }
    }
    if (!this.cmap) throw new Error("Could not find a supported cmap table");
    this.uvs = this.findSubtable(cmapTable, [[0, 5]]);
    if (this.uvs && this.uvs.version !== 14) this.uvs = null;
  }
  findSubtable(cmapTable, pairs) {
    for (let [platformID, encodingID] of pairs) for (let cmap of cmapTable.tables) if (cmap.platformID === platformID && cmap.encodingID === encodingID) return cmap.table;
    return null;
  }
  lookup(codepoint, variationSelector) {
    if (this.encoding) {
      if (codepoint >= 128) {
        codepoint = this.encoding.get(codepoint);
        if (!codepoint) return 0;
      }
    } else if (variationSelector) {
      let gid2 = this.getVariationSelector(codepoint, variationSelector);
      if (gid2) return gid2;
    }
    let gid = this._lookupCode(codepoint);
    if (gid === 0 && this.symbolPUA && codepoint <= 255) gid = this._lookupCode(61440 + codepoint);
    return gid;
  }
  _lookupCode(codepoint) {
    let cmap = this.cmap;
    switch (cmap.version) {
      case 0:
        return cmap.codeMap.get(codepoint) || 0;
      case 4: {
        let min = 0;
        let max = cmap.segCount - 1;
        while (min <= max) {
          let mid = min + max >> 1;
          if (codepoint < cmap.startCode.get(mid)) max = mid - 1;
          else if (codepoint > cmap.endCode.get(mid)) min = mid + 1;
          else {
            let rangeOffset = cmap.idRangeOffset.get(mid);
            let gid;
            if (rangeOffset === 0) gid = codepoint + cmap.idDelta.get(mid);
            else {
              let index = rangeOffset / 2 + (codepoint - cmap.startCode.get(mid)) - (cmap.segCount - mid);
              gid = cmap.glyphIndexArray.get(index) || 0;
              if (gid !== 0) gid += cmap.idDelta.get(mid);
            }
            return gid & 65535;
          }
        }
        return 0;
      }
      case 8:
        throw new Error("TODO: cmap format 8");
      case 6:
      case 10:
        return cmap.glyphIndices.get(codepoint - cmap.firstCode) || 0;
      case 12:
      case 13: {
        let min = 0;
        let max = cmap.nGroups - 1;
        while (min <= max) {
          let mid = min + max >> 1;
          let group = cmap.groups.get(mid);
          if (codepoint < group.startCharCode) max = mid - 1;
          else if (codepoint > group.endCharCode) min = mid + 1;
          else if (cmap.version === 12) return group.glyphID + (codepoint - group.startCharCode);
          else return group.glyphID;
        }
        return 0;
      }
      case 14:
        throw new Error("TODO: cmap format 14");
      default:
        throw new Error(`Unknown cmap format ${cmap.version}`);
    }
  }
  getVariationSelector(codepoint, variationSelector) {
    if (!this.uvs) return 0;
    let selectors = this.uvs.varSelectors.toArray();
    let i = binarySearch(selectors, (x) => variationSelector - x.varSelector);
    if (i === -1) return 0;
    let sel = selectors[i];
    if (sel.defaultUVS && binarySearch(sel.defaultUVS, (x) => codepoint < x.startUnicodeValue ? -1 : codepoint > x.startUnicodeValue + x.additionalCount ? 1 : 0) !== -1) return 0;
    if (sel.nonDefaultUVS) {
      i = binarySearch(sel.nonDefaultUVS, (x) => codepoint - x.unicodeValue);
      if (i !== -1) return sel.nonDefaultUVS[i].glyphID;
    }
    return 0;
  }
  getCharacterSet() {
    return this._getCodes().filter((code) => this._lookupCode(code) !== 0);
  }
  _getCodes() {
    let cmap = this.cmap;
    switch (cmap.version) {
      case 0:
        return range(0, cmap.codeMap.length);
      case 4: {
        let res = [];
        for (let i = 0; i < cmap.segCount; i++) appendRange(res, cmap.startCode.get(i), cmap.endCode.get(i));
        return res;
      }
      case 8:
        throw new Error("TODO: cmap format 8");
      case 6:
      case 10:
        return range(cmap.firstCode, cmap.firstCode + cmap.glyphIndices.length);
      case 12:
      case 13: {
        let res = [];
        for (let i = 0; i < cmap.nGroups; i++) {
          let group = cmap.groups.get(i);
          appendRange(res, group.startCharCode, group.endCharCode);
        }
        return res;
      }
      case 14:
        throw new Error("TODO: cmap format 14");
      default:
        throw new Error(`Unknown cmap format ${cmap.version}`);
    }
  }
  codePointsForGlyph(gid) {
    let cmap = this.cmap;
    switch (cmap.version) {
      case 0: {
        let res = [];
        for (let i = 0; i < 256; i++) if (cmap.codeMap.get(i) === gid) res.push(i);
        return res;
      }
      case 4: {
        let res = [];
        let next = 0;
        for (let i = 0; i < cmap.segCount; i++) {
          let end = cmap.endCode.get(i);
          let start = cmap.startCode.get(i);
          let rangeOffset = cmap.idRangeOffset.get(i);
          let delta = cmap.idDelta.get(i);
          for (let c = Math.max(start, next); c <= end; c++) {
            let g = 0;
            if (rangeOffset === 0) g = c + delta;
            else {
              let index = rangeOffset / 2 + (c - start) - (cmap.segCount - i);
              g = cmap.glyphIndexArray.get(index) || 0;
              if (g !== 0) g += delta;
            }
            if ((g & 65535) === gid) res.push(c);
          }
          if (start <= end) next = Math.max(next, end + 1);
        }
        return res;
      }
      case 6:
      case 10: {
        let res = [];
        for (let i = 0; i < cmap.glyphIndices.length; i++) if (cmap.glyphIndices.get(i) === gid) res.push(cmap.firstCode + i);
        return res;
      }
      case 12: {
        let res = [];
        for (let group of cmap.groups.toArray()) if (gid >= group.glyphID && gid <= group.glyphID + (group.endCharCode - group.startCharCode)) res.push(group.startCharCode + (gid - group.glyphID));
        return res;
      }
      case 13: {
        let res = [];
        for (let i = 0; i < cmap.nGroups; i++) {
          let group = cmap.groups.get(i);
          if (gid === group.glyphID) appendRange(res, group.startCharCode, group.endCharCode);
        }
        return res;
      }
      default:
        throw new Error(`Unknown cmap format ${cmap.version}`);
    }
  }
};
cache(CmapProcessor, {
  getCharacterSet: "once",
  codePointsForGlyph: "key"
});
var KernProcessor = class {
  constructor(font) {
    this.kern = font.kern;
  }
  process(glyphs, positions) {
    for (let glyphIndex = 0; glyphIndex < glyphs.length - 1; glyphIndex++) {
      let left = glyphs[glyphIndex].id;
      let right = glyphs[glyphIndex + 1].id;
      positions[glyphIndex].xAdvance += this.getKerning(left, right);
    }
  }
  getKerning(left, right) {
    let res = 0;
    for (let table of this.kern.tables) {
      if (table.coverage.crossStream) continue;
      switch (table.version) {
        case 0:
          if (!table.coverage.horizontal) continue;
          break;
        case 1:
          if (table.coverage.vertical || table.coverage.variation) continue;
          break;
        default:
          throw new Error(`Unsupported kerning table version ${table.version}`);
      }
      let val = 0;
      let s = table.subtable;
      switch (table.format) {
        case 0:
          let pairIdx = binarySearch(s.pairs, function(pair) {
            return left - pair.left || right - pair.right;
          });
          if (pairIdx >= 0) val = s.pairs[pairIdx].value;
          break;
        case 2:
          let leftOffset = 0, rightOffset = 0;
          if (left >= s.leftTable.firstGlyph && left < s.leftTable.firstGlyph + s.leftTable.nGlyphs) leftOffset = s.leftTable.offsets[left - s.leftTable.firstGlyph];
          else leftOffset = s.array.off;
          if (right >= s.rightTable.firstGlyph && right < s.rightTable.firstGlyph + s.rightTable.nGlyphs) rightOffset = s.rightTable.offsets[right - s.rightTable.firstGlyph];
          let index = (leftOffset + rightOffset - s.array.off) / 2;
          val = s.array.values.get(index);
          break;
        case 3:
          if (left >= s.glyphCount || right >= s.glyphCount) return 0;
          val = s.kernValue[s.kernIndex[s.leftClass[left] * s.rightClassCount + s.rightClass[right]]];
          break;
        default:
          throw new Error(`Unsupported kerning sub-table format ${table.format}`);
      }
      if (table.coverage.override) res = val;
      else res += val;
    }
    return res;
  }
};
var BBox = class BBox2 {
  constructor(minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity) {
    this.minX = minX;
    this.minY = minY;
    this.maxX = maxX;
    this.maxY = maxY;
  }
  /**
  * The width of the bounding box
  * @type {number}
  */
  get width() {
    return this.maxX - this.minX;
  }
  /**
  * The height of the bounding box
  * @type {number}
  */
  get height() {
    return this.maxY - this.minY;
  }
  addPoint(x, y) {
    if (Math.abs(x) !== Infinity) {
      if (x < this.minX) this.minX = x;
      if (x > this.maxX) this.maxX = x;
    }
    if (Math.abs(y) !== Infinity) {
      if (y < this.minY) this.minY = y;
      if (y > this.maxY) this.maxY = y;
    }
  }
  copy() {
    return new BBox2(this.minX, this.minY, this.maxX, this.maxY);
  }
};
var UnicodeLayoutEngine = class {
  constructor(font) {
    this.font = font;
  }
  /**
  * Positions marks on the glyphs in logical order. With `direction` 'rtl',
  * the offsets are for the glyphs once they're reversed, when marks are
  * drawn before their base.
  */
  positionGlyphs(glyphs, positions, direction2 = "ltr") {
    let clusterStart = 0;
    while (clusterStart < glyphs.length) {
      let clusterEnd = clusterStart;
      while (clusterEnd + 1 < glyphs.length && glyphs[clusterEnd + 1].isMark) clusterEnd++;
      if (clusterEnd > clusterStart && !glyphs[clusterStart].isMark) this.positionCluster(glyphs, positions, clusterStart, clusterEnd, direction2);
      clusterStart = clusterEnd + 1;
    }
    return positions;
  }
  positionCluster(glyphs, positions, clusterStart, clusterEnd, direction2) {
    let base = glyphs[clusterStart];
    let { minY, maxY } = base.cbox;
    let width = base.advanceWidth;
    let baseBox = new BBox(0, minY, width, maxY);
    let components = base.codePoints.length;
    if (components > 1) {
      baseBox.minX = Math.trunc((components - 1) * width / components);
      baseBox.maxX = baseBox.minX + Math.trunc(width / components);
    }
    let forward = direction2 !== "rtl";
    let xOffset = forward ? -positions[clusterStart].xAdvance : 0;
    let yOffset = 0;
    let yGap = Math.trunc(this.font.unitsPerEm / 16);
    let clusterBox = null;
    let lastClass = null;
    for (let index = clusterStart + 1; index <= clusterEnd; index++) {
      let mark = glyphs[index];
      let markBox = mark.cbox;
      let position = positions[index];
      let combiningClass = this.getCombiningClass(mark.codePoints[0]);
      if (combiningClass !== "Not_Reordered") {
        if (combiningClass !== lastClass) {
          clusterBox = baseBox.copy();
          lastClass = combiningClass;
        }
        position.xOffset = position.yOffset = 0;
        switch (combiningClass) {
          case "Double_Above":
          case "Double_Below":
            position.xOffset = clusterBox.maxX - Math.trunc(markBox.width / 2) - markBox.minX;
            break;
          case "Attached_Below_Left":
          case "Below_Left":
          case "Above_Left":
            position.xOffset = clusterBox.minX - markBox.minX;
            break;
          case "Attached_Above_Right":
          case "Below_Right":
          case "Above_Right":
            position.xOffset = clusterBox.maxX - markBox.maxX;
            break;
          default:
            position.xOffset = clusterBox.minX + Math.trunc((clusterBox.width - markBox.width) / 2) - markBox.minX;
        }
        switch (combiningClass) {
          case "Double_Below":
          case "Below_Left":
          case "Below":
          case "Below_Right":
            clusterBox.minY -= yGap;
          case "Attached_Below_Left":
          case "Attached_Below":
            position.yOffset = clusterBox.minY - markBox.maxY;
            if (position.yOffset > 0) {
              clusterBox.minY -= position.yOffset;
              position.yOffset = 0;
            }
            clusterBox.minY -= markBox.height;
            break;
          case "Double_Above":
          case "Above_Left":
          case "Above":
          case "Above_Right":
            clusterBox.maxY += yGap;
          case "Attached_Above":
          case "Attached_Above_Right":
            position.yOffset = clusterBox.maxY - markBox.minY;
            if (position.yOffset < 0) {
              let correction = -Math.trunc(position.yOffset / 2);
              clusterBox.maxY += correction;
              position.yOffset += correction;
            }
            clusterBox.maxY += markBox.height;
        }
        position.xAdvance = position.yAdvance = 0;
        position.xOffset += xOffset;
        position.yOffset += yOffset;
      } else if (forward) {
        xOffset -= position.xAdvance;
        yOffset -= position.yAdvance;
      } else {
        xOffset += position.xAdvance;
        yOffset += position.yAdvance;
      }
    }
  }
  getCombiningClass(codePoint) {
    let combiningClass = getCombiningClass(codePoint);
    if ((codePoint & -256) === 3584) {
      if (combiningClass === "Not_Reordered") switch (codePoint) {
        case 3633:
        case 3636:
        case 3637:
        case 3638:
        case 3639:
        case 3655:
        case 3660:
        case 3661:
        case 3662:
          return "Above_Right";
        case 3761:
        case 3764:
        case 3765:
        case 3766:
        case 3767:
        case 3771:
        case 3788:
        case 3789:
          return "Above";
        case 3772:
          return "Below";
      }
      else if (codePoint === 3642) return "Below_Right";
    }
    switch (combiningClass) {
      case "CCC10":
      case "CCC11":
      case "CCC12":
      case "CCC13":
      case "CCC14":
      case "CCC15":
      case "CCC16":
      case "CCC17":
      case "CCC18":
      case "CCC20":
      case "CCC22":
        return "Below";
      case "CCC23":
        return "Attached_Above";
      case "CCC24":
        return "Above_Right";
      case "CCC25":
      case "CCC19":
        return "Above_Left";
      case "CCC26":
        return "Above";
      case "CCC21":
        break;
      case "CCC27":
      case "CCC28":
      case "CCC30":
      case "CCC31":
      case "CCC33":
      case "CCC34":
      case "CCC35":
      case "CCC36":
        return "Above";
      case "CCC29":
      case "CCC32":
        return "Below";
      case "CCC103":
        return "Below_Right";
      case "CCC107":
        return "Above_Right";
      case "CCC118":
        return "Below";
      case "CCC122":
        return "Above";
      case "CCC129":
      case "CCC132":
        return "Below";
      case "CCC130":
        return "Above";
    }
    return combiningClass;
  }
};
var GlyphRun = class {
  constructor(glyphs, features2, script, language, direction$1) {
    this.glyphs = glyphs;
    this.positions = null;
    this.glyphInfos = null;
    this.script = script;
    this.language = language || null;
    this.direction = direction$1 || direction(script);
    this.features = {};
    if (Array.isArray(features2)) for (let tag of features2) this.features[tag] = true;
    else if (typeof features2 === "object") this.features = features2;
  }
  /**
  * The total advance width of the run.
  * @type {number}
  */
  get advanceWidth() {
    let width = 0;
    for (let position of this.positions) width += position.xAdvance;
    return width;
  }
  /**
  * The total advance height of the run.
  * @type {number}
  */
  get advanceHeight() {
    let height = 0;
    for (let position of this.positions) height += position.yAdvance;
    return height;
  }
  /**
  * The bounding box containing all glyphs in the run.
  * @type {BBox}
  */
  get bbox() {
    let bbox = new BBox();
    let x = 0;
    let y = 0;
    for (let index = 0; index < this.glyphs.length; index++) {
      let glyph = this.glyphs[index];
      let p = this.positions[index];
      let b = glyph.bbox;
      bbox.addPoint(b.minX + x + p.xOffset, b.minY + y + p.yOffset);
      bbox.addPoint(b.maxX + x + p.xOffset, b.maxY + y + p.yOffset);
      x += p.xAdvance;
      y += p.yAdvance;
    }
    return bbox;
  }
};
var GlyphPosition = class {
  constructor(xAdvance = 0, yAdvance = 0, xOffset = 0, yOffset = 0) {
    this.xAdvance = xAdvance;
    this.yAdvance = yAdvance;
    this.xOffset = xOffset;
    this.yOffset = yOffset;
  }
};
var features = {
  allTypographicFeatures: {
    code: 0,
    exclusive: false,
    allTypeFeatures: 0
  },
  ligatures: {
    code: 1,
    exclusive: false,
    requiredLigatures: 0,
    commonLigatures: 2,
    rareLigatures: 4,
    rebusPictures: 8,
    diphthongLigatures: 10,
    squaredLigatures: 12,
    abbrevSquaredLigatures: 14,
    symbolLigatures: 16,
    contextualLigatures: 18,
    historicalLigatures: 20
  },
  cursiveConnection: {
    code: 2,
    exclusive: true,
    unconnected: 0,
    partiallyConnected: 1,
    cursive: 2
  },
  letterCase: {
    code: 3,
    exclusive: true
  },
  verticalSubstitution: {
    code: 4,
    exclusive: false,
    substituteVerticalForms: 0
  },
  linguisticRearrangement: {
    code: 5,
    exclusive: false,
    linguisticRearrangement: 0
  },
  numberSpacing: {
    code: 6,
    exclusive: true,
    monospacedNumbers: 0,
    proportionalNumbers: 1,
    thirdWidthNumbers: 2,
    quarterWidthNumbers: 3
  },
  smartSwash: {
    code: 8,
    exclusive: false,
    wordInitialSwashes: 0,
    wordFinalSwashes: 2,
    nonFinalSwashes: 8
  },
  diacritics: {
    code: 9,
    exclusive: true,
    showDiacritics: 0,
    hideDiacritics: 1,
    decomposeDiacritics: 2
  },
  verticalPosition: {
    code: 10,
    exclusive: true,
    normalPosition: 0,
    superiors: 1,
    inferiors: 2,
    ordinals: 3,
    scientificInferiors: 4
  },
  fractions: {
    code: 11,
    exclusive: true,
    noFractions: 0,
    verticalFractions: 1,
    diagonalFractions: 2
  },
  overlappingCharacters: {
    code: 13,
    exclusive: false,
    preventOverlap: 0
  },
  typographicExtras: {
    code: 14,
    exclusive: false,
    slashedZero: 4
  },
  mathematicalExtras: {
    code: 15,
    exclusive: false,
    mathematicalGreek: 10
  },
  ornamentSets: {
    code: 16,
    exclusive: true,
    noOrnaments: 0,
    dingbats: 1,
    piCharacters: 2,
    fleurons: 3,
    decorativeBorders: 4,
    internationalSymbols: 5,
    mathSymbols: 6
  },
  characterAlternatives: {
    code: 17,
    exclusive: true,
    noAlternates: 0
  },
  designComplexity: {
    code: 18,
    exclusive: true,
    designLevel1: 0,
    designLevel2: 1,
    designLevel3: 2,
    designLevel4: 3,
    designLevel5: 4
  },
  styleOptions: {
    code: 19,
    exclusive: true,
    noStyleOptions: 0,
    displayText: 1,
    engravedText: 2,
    illuminatedCaps: 3,
    titlingCaps: 4,
    tallCaps: 5
  },
  characterShape: {
    code: 20,
    exclusive: true,
    traditionalCharacters: 0,
    simplifiedCharacters: 1,
    JIS1978Characters: 2,
    JIS1983Characters: 3,
    JIS1990Characters: 4,
    traditionalAltOne: 5,
    traditionalAltTwo: 6,
    traditionalAltThree: 7,
    traditionalAltFour: 8,
    traditionalAltFive: 9,
    expertCharacters: 10,
    JIS2004Characters: 11,
    hojoCharacters: 12,
    NLCCharacters: 13,
    traditionalNamesCharacters: 14
  },
  numberCase: {
    code: 21,
    exclusive: true,
    lowerCaseNumbers: 0,
    upperCaseNumbers: 1
  },
  textSpacing: {
    code: 22,
    exclusive: true,
    proportionalText: 0,
    monospacedText: 1,
    halfWidthText: 2,
    thirdWidthText: 3,
    quarterWidthText: 4,
    altProportionalText: 5,
    altHalfWidthText: 6
  },
  transliteration: {
    code: 23,
    exclusive: true,
    noTransliteration: 0
  },
  annotation: {
    code: 24,
    exclusive: true,
    noAnnotation: 0,
    boxAnnotation: 1,
    roundedBoxAnnotation: 2,
    circleAnnotation: 3,
    invertedCircleAnnotation: 4,
    parenthesisAnnotation: 5,
    periodAnnotation: 6,
    romanNumeralAnnotation: 7,
    diamondAnnotation: 8,
    invertedBoxAnnotation: 9,
    invertedRoundedBoxAnnotation: 10
  },
  kanaSpacing: {
    code: 25,
    exclusive: true,
    fullWidthKana: 0,
    proportionalKana: 1
  },
  ideographicSpacing: {
    code: 26,
    exclusive: true,
    fullWidthIdeographs: 0,
    proportionalIdeographs: 1,
    halfWidthIdeographs: 2
  },
  unicodeDecomposition: {
    code: 27,
    exclusive: false,
    canonicalComposition: 0,
    compatibilityComposition: 2,
    transcodingComposition: 4
  },
  rubyKana: {
    code: 28,
    exclusive: false,
    rubyKana: 2
  },
  CJKSymbolAlternatives: {
    code: 29,
    exclusive: true,
    noCJKSymbolAlternatives: 0,
    CJKSymbolAltOne: 1,
    CJKSymbolAltTwo: 2,
    CJKSymbolAltThree: 3,
    CJKSymbolAltFour: 4,
    CJKSymbolAltFive: 5
  },
  ideographicAlternatives: {
    code: 30,
    exclusive: true,
    noIdeographicAlternatives: 0,
    ideographicAltOne: 1,
    ideographicAltTwo: 2,
    ideographicAltThree: 3,
    ideographicAltFour: 4,
    ideographicAltFive: 5
  },
  CJKVerticalRomanPlacement: {
    code: 31,
    exclusive: true,
    CJKVerticalRomanCentered: 0,
    CJKVerticalRomanHBaseline: 1
  },
  italicCJKRoman: {
    code: 32,
    exclusive: false,
    CJKItalicRoman: 2
  },
  caseSensitiveLayout: {
    code: 33,
    exclusive: false,
    caseSensitiveLayout: 0,
    caseSensitiveSpacing: 2
  },
  alternateKana: {
    code: 34,
    exclusive: false,
    alternateHorizKana: 0,
    alternateVertKana: 2
  },
  stylisticAlternatives: {
    code: 35,
    exclusive: false,
    noStylisticAlternates: 0,
    stylisticAltOne: 2,
    stylisticAltTwo: 4,
    stylisticAltThree: 6,
    stylisticAltFour: 8,
    stylisticAltFive: 10,
    stylisticAltSix: 12,
    stylisticAltSeven: 14,
    stylisticAltEight: 16,
    stylisticAltNine: 18,
    stylisticAltTen: 20,
    stylisticAltEleven: 22,
    stylisticAltTwelve: 24,
    stylisticAltThirteen: 26,
    stylisticAltFourteen: 28,
    stylisticAltFifteen: 30,
    stylisticAltSixteen: 32,
    stylisticAltSeventeen: 34,
    stylisticAltEighteen: 36,
    stylisticAltNineteen: 38,
    stylisticAltTwenty: 40
  },
  contextualAlternates: {
    code: 36,
    exclusive: false,
    contextualAlternates: 0,
    swashAlternates: 2,
    contextualSwashAlternates: 4
  },
  lowerCase: {
    code: 37,
    exclusive: true,
    defaultLowerCase: 0,
    lowerCaseSmallCaps: 1,
    lowerCasePetiteCaps: 2
  },
  upperCase: {
    code: 38,
    exclusive: true,
    defaultUpperCase: 0,
    upperCaseSmallCaps: 1,
    upperCasePetiteCaps: 2
  },
  languageTag: {
    code: 39,
    exclusive: true
  },
  CJKRomanSpacing: {
    code: 103,
    exclusive: true,
    halfWidthCJKRoman: 0,
    proportionalCJKRoman: 1,
    defaultCJKRoman: 2,
    fullWidthCJKRoman: 3
  }
};
var feature = (name, selector) => [features[name].code, features[name][selector]];
var OTMapping = {
  rlig: feature("ligatures", "requiredLigatures"),
  clig: feature("ligatures", "contextualLigatures"),
  dlig: feature("ligatures", "rareLigatures"),
  hlig: feature("ligatures", "historicalLigatures"),
  liga: feature("ligatures", "commonLigatures"),
  hist: feature("ligatures", "historicalLigatures"),
  smcp: feature("lowerCase", "lowerCaseSmallCaps"),
  pcap: feature("lowerCase", "lowerCasePetiteCaps"),
  frac: feature("fractions", "diagonalFractions"),
  dnom: feature("fractions", "diagonalFractions"),
  numr: feature("fractions", "diagonalFractions"),
  afrc: feature("fractions", "verticalFractions"),
  case: feature("caseSensitiveLayout", "caseSensitiveLayout"),
  ccmp: feature("unicodeDecomposition", "canonicalComposition"),
  cpct: feature("CJKVerticalRomanPlacement", "CJKVerticalRomanCentered"),
  valt: feature("CJKVerticalRomanPlacement", "CJKVerticalRomanCentered"),
  swsh: feature("contextualAlternates", "swashAlternates"),
  cswh: feature("contextualAlternates", "contextualSwashAlternates"),
  curs: feature("cursiveConnection", "cursive"),
  c2pc: feature("upperCase", "upperCasePetiteCaps"),
  c2sc: feature("upperCase", "upperCaseSmallCaps"),
  init: feature("smartSwash", "wordInitialSwashes"),
  fin2: feature("smartSwash", "wordFinalSwashes"),
  medi: feature("smartSwash", "nonFinalSwashes"),
  med2: feature("smartSwash", "nonFinalSwashes"),
  fin3: feature("smartSwash", "wordFinalSwashes"),
  fina: feature("smartSwash", "wordFinalSwashes"),
  pkna: feature("kanaSpacing", "proportionalKana"),
  half: feature("textSpacing", "halfWidthText"),
  halt: feature("textSpacing", "altHalfWidthText"),
  hkna: feature("alternateKana", "alternateHorizKana"),
  vkna: feature("alternateKana", "alternateVertKana"),
  ital: feature("italicCJKRoman", "CJKItalicRoman"),
  lnum: feature("numberCase", "upperCaseNumbers"),
  onum: feature("numberCase", "lowerCaseNumbers"),
  mgrk: feature("mathematicalExtras", "mathematicalGreek"),
  calt: feature("contextualAlternates", "contextualAlternates"),
  vrt2: feature("verticalSubstitution", "substituteVerticalForms"),
  vert: feature("verticalSubstitution", "substituteVerticalForms"),
  tnum: feature("numberSpacing", "monospacedNumbers"),
  pnum: feature("numberSpacing", "proportionalNumbers"),
  sups: feature("verticalPosition", "superiors"),
  subs: feature("verticalPosition", "inferiors"),
  ordn: feature("verticalPosition", "ordinals"),
  pwid: feature("textSpacing", "proportionalText"),
  hwid: feature("textSpacing", "halfWidthText"),
  qwid: feature("textSpacing", "quarterWidthText"),
  twid: feature("textSpacing", "thirdWidthText"),
  fwid: feature("textSpacing", "proportionalText"),
  palt: feature("textSpacing", "altProportionalText"),
  trad: feature("characterShape", "traditionalCharacters"),
  smpl: feature("characterShape", "simplifiedCharacters"),
  jp78: feature("characterShape", "JIS1978Characters"),
  jp83: feature("characterShape", "JIS1983Characters"),
  jp90: feature("characterShape", "JIS1990Characters"),
  jp04: feature("characterShape", "JIS2004Characters"),
  expt: feature("characterShape", "expertCharacters"),
  hojo: feature("characterShape", "hojoCharacters"),
  nlck: feature("characterShape", "NLCCharacters"),
  tnam: feature("characterShape", "traditionalNamesCharacters"),
  ruby: feature("rubyKana", "rubyKana"),
  titl: feature("styleOptions", "titlingCaps"),
  zero: feature("typographicExtras", "slashedZero"),
  ss01: feature("stylisticAlternatives", "stylisticAltOne"),
  ss02: feature("stylisticAlternatives", "stylisticAltTwo"),
  ss03: feature("stylisticAlternatives", "stylisticAltThree"),
  ss04: feature("stylisticAlternatives", "stylisticAltFour"),
  ss05: feature("stylisticAlternatives", "stylisticAltFive"),
  ss06: feature("stylisticAlternatives", "stylisticAltSix"),
  ss07: feature("stylisticAlternatives", "stylisticAltSeven"),
  ss08: feature("stylisticAlternatives", "stylisticAltEight"),
  ss09: feature("stylisticAlternatives", "stylisticAltNine"),
  ss10: feature("stylisticAlternatives", "stylisticAltTen"),
  ss11: feature("stylisticAlternatives", "stylisticAltEleven"),
  ss12: feature("stylisticAlternatives", "stylisticAltTwelve"),
  ss13: feature("stylisticAlternatives", "stylisticAltThirteen"),
  ss14: feature("stylisticAlternatives", "stylisticAltFourteen"),
  ss15: feature("stylisticAlternatives", "stylisticAltFifteen"),
  ss16: feature("stylisticAlternatives", "stylisticAltSixteen"),
  ss17: feature("stylisticAlternatives", "stylisticAltSeventeen"),
  ss18: feature("stylisticAlternatives", "stylisticAltEighteen"),
  ss19: feature("stylisticAlternatives", "stylisticAltNineteen"),
  ss20: feature("stylisticAlternatives", "stylisticAltTwenty")
};
for (let i = 1; i <= 99; i++) OTMapping[`cv${`00${i}`.slice(-2)}`] = [features.characterAlternatives.code, i];
var AATMapping = {};
for (let ot in OTMapping) {
  let aat = OTMapping[ot];
  if (AATMapping[aat[0]] == null) AATMapping[aat[0]] = {};
  AATMapping[aat[0]][aat[1]] = ot;
}
function mapOTToAAT(features2) {
  let res = {};
  for (let k in features2) {
    let r;
    if (r = OTMapping[k]) {
      if (res[r[0]] == null) res[r[0]] = {};
      res[r[0]][r[1]] = features2[k];
    }
  }
  return res;
}
function mapFeatureStrings(f) {
  let [type, setting] = f;
  if (isNaN(type)) var typeCode = features[type] && features[type].code;
  else var typeCode = type;
  if (isNaN(setting)) var settingCode = features[type] && features[type][setting];
  else var settingCode = setting;
  return [typeCode, settingCode];
}
function mapAATToOT(features2) {
  let res = {};
  if (Array.isArray(features2)) for (let k = 0; k < features2.length; k++) {
    let r;
    let f = mapFeatureStrings(features2[k]);
    if (r = AATMapping[f[0]] && AATMapping[f[0]][f[1]]) res[r] = true;
  }
  else if (typeof features2 === "object") for (let type in features2) {
    let feature2 = features2[type];
    for (let setting in feature2) {
      let r;
      let f = mapFeatureStrings([type, setting]);
      if (feature2[setting] && (r = AATMapping[f[0]] && AATMapping[f[0]][f[1]])) res[r] = true;
    }
  }
  return Object.keys(res);
}
var AATLookupTable = class {
  constructor(table) {
    this.table = table;
  }
  lookup(glyph) {
    switch (this.table.version) {
      case 0:
        return this.table.values.getItem(glyph);
      case 2:
      case 4: {
        let min = 0;
        let max = this.table.binarySearchHeader.nUnits - 1;
        while (min <= max) {
          var mid = min + max >> 1;
          var seg = this.table.segments[mid];
          if (seg.firstGlyph === 65535) return null;
          if (glyph < seg.firstGlyph) max = mid - 1;
          else if (glyph > seg.lastGlyph) min = mid + 1;
          else if (this.table.version === 2) return seg.value;
          else return seg.values[glyph - seg.firstGlyph];
        }
        return null;
      }
      case 6: {
        let min = 0;
        let max = this.table.binarySearchHeader.nUnits - 1;
        while (min <= max) {
          var mid = min + max >> 1;
          var seg = this.table.segments[mid];
          if (seg.glyph === 65535) return null;
          if (glyph < seg.glyph) max = mid - 1;
          else if (glyph > seg.glyph) min = mid + 1;
          else return seg.value;
        }
        return null;
      }
      case 8:
        return this.table.values[glyph - this.table.firstGlyph];
      default:
        throw new Error(`Unknown lookup table format: ${this.table.version}`);
    }
  }
  glyphsForValue(classValue) {
    let res = [];
    switch (this.table.version) {
      case 2:
      case 4:
        for (let segment of this.table.segments) if (this.table.version === 2 && segment.value === classValue) res.push(...range(segment.firstGlyph, segment.lastGlyph + 1));
        else for (let index = 0; index < segment.values.length; index++) if (segment.values[index] === classValue) res.push(segment.firstGlyph + index);
        break;
      case 6:
        for (let segment of this.table.segments) if (segment.value === classValue) res.push(segment.glyph);
        break;
      case 8:
        for (let i = 0; i < this.table.values.length; i++) if (this.table.values[i] === classValue) res.push(this.table.firstGlyph + i);
        break;
      default:
        throw new Error(`Unknown lookup table format: ${this.table.version}`);
    }
    return res;
  }
};
cache(AATLookupTable, { glyphsForValue: "key" });
var START_OF_TEXT_STATE = 0;
var END_OF_TEXT_CLASS = 0;
var OUT_OF_BOUNDS_CLASS = 1;
var DELETED_GLYPH_CLASS = 2;
var DONT_ADVANCE$1 = 16384;
var AATStateMachine = class {
  constructor(stateTable) {
    this.stateTable = stateTable;
    this.lookupTable = new AATLookupTable(stateTable.classTable);
  }
  /**
  * Runs the state machine over the glyphs. processEntry may return a new
  * index, e.g. after inserting glyphs. Transitions that don't advance use up
  * limits.ops; once it runs out, the machine advances anyway.
  */
  process(glyphs, reverse, processEntry, limits = { ops: Infinity }) {
    let currentState = START_OF_TEXT_STATE;
    let index = reverse ? glyphs.length - 1 : 0;
    let dir = reverse ? -1 : 1;
    while (dir === 1 && index <= glyphs.length || dir === -1 && index >= -1) {
      let glyph = null;
      let classCode = OUT_OF_BOUNDS_CLASS;
      let shouldAdvance = true;
      if (index === glyphs.length || index === -1) classCode = END_OF_TEXT_CLASS;
      else {
        glyph = glyphs[index];
        if (glyph.id === 65535) classCode = DELETED_GLYPH_CLASS;
        else {
          classCode = this.lookupTable.lookup(glyph.id);
          if (classCode == null) classCode = OUT_OF_BOUNDS_CLASS;
        }
      }
      let entryIndex = this.stateTable.stateArray.getItem(currentState)[classCode];
      let entry = this.stateTable.entryTable.getItem(entryIndex);
      if (classCode === END_OF_TEXT_CLASS) processEntry(null, entry, index);
      else if (classCode !== DELETED_GLYPH_CLASS) {
        let newIndex = processEntry(glyph, entry, index);
        if (newIndex != null) index = newIndex;
        shouldAdvance = !(entry.flags & DONT_ADVANCE$1) || limits.ops-- <= 0;
      }
      currentState = entry.newState;
      if (shouldAdvance) index += dir;
    }
    return glyphs;
  }
  /**
  * Performs a depth-first traversal of the glyph strings
  * represented by the state machine.
  */
  traverse(opts, state = 0, visited = /* @__PURE__ */ new Set()) {
    if (visited.has(state)) return;
    visited.add(state);
    let { nClasses, stateArray, entryTable } = this.stateTable;
    let row = stateArray.getItem(state);
    for (let classCode = 4; classCode < nClasses; classCode++) {
      let entryIndex = row[classCode];
      let entry = entryTable.getItem(entryIndex);
      for (let glyph of this.lookupTable.glyphsForValue(classCode)) {
        if (opts.enter) opts.enter(glyph, entry);
        if (entry.newState !== 0) this.traverse(opts, entry.newState, visited);
        if (opts.exit) opts.exit(glyph, entry);
      }
    }
  }
};
var MARK_FIRST = 32768;
var MARK_LAST = 8192;
var VERB = 15;
var VERB_LENGTH = [
  0,
  1,
  1,
  2,
  2,
  2,
  2,
  2,
  3,
  3,
  3,
  3,
  4,
  4,
  4,
  4
];
var SET_MARK = 32768;
var SET_COMPONENT = 32768;
var PERFORM_ACTION = 8192;
var LAST_MASK = 2147483648;
var STORE_MASK = 1073741824;
var OFFSET_MASK = 1073741823;
var REVERSE_DIRECTION = 4194304;
var CURRENT_INSERT_BEFORE = 2048;
var MARKED_INSERT_BEFORE = 1024;
var CURRENT_INSERT_COUNT = 992;
var MARKED_INSERT_COUNT = 31;
var DONT_ADVANCE = 16384;
var MAX_OPS_FACTOR$1 = 4096;
var MAX_OPS_MIN$1 = 65536;
var MAX_LEN_FACTOR$1 = 256;
var MAX_LEN_MIN$1 = 65536;
var AATMorxProcessor = class {
  constructor(font) {
    this.processIndicRearragement = this.processIndicRearragement.bind(this);
    this.processContextualSubstitution = this.processContextualSubstitution.bind(this);
    this.processLigature = this.processLigature.bind(this);
    this.processNoncontextualSubstitutions = this.processNoncontextualSubstitutions.bind(this);
    this.processGlyphInsertion = this.processGlyphInsertion.bind(this);
    this.font = font;
    this.morx = font.morx;
    this.inputCache = null;
  }
  process(glyphs, features2 = {}) {
    this.limits = {
      ops: Math.max(glyphs.length * MAX_OPS_FACTOR$1, MAX_OPS_MIN$1),
      len: Math.max(glyphs.length * MAX_LEN_FACTOR$1, MAX_LEN_MIN$1)
    };
    for (let chain of this.morx.chains) {
      let flags = chain.defaultFlags;
      for (let feature2 of chain.features) {
        let f;
        if (f = features2[feature2.featureType]) {
          if (f[feature2.featureSetting]) {
            flags &= feature2.disableFlags;
            flags |= feature2.enableFlags;
          } else if (f[feature2.featureSetting] === false) {
            flags |= ~feature2.disableFlags;
            flags &= ~feature2.enableFlags;
          }
        }
      }
      for (let subtable of chain.subtables) if (subtable.subFeatureFlags & flags) this.processSubtable(subtable, glyphs);
    }
    let index = glyphs.length - 1;
    while (index >= 0) {
      if (glyphs[index].id === 65535) glyphs.splice(index, 1);
      index--;
    }
    return glyphs;
  }
  processSubtable(subtable, glyphs) {
    this.subtable = subtable;
    this.glyphs = glyphs;
    if (this.subtable.type === 4) {
      this.processNoncontextualSubstitutions(this.subtable, this.glyphs);
      return;
    }
    let reverse = !!(this.subtable.coverage & REVERSE_DIRECTION);
    this.ligatureStack = [];
    this.markedGlyph = reverse ? glyphs.length - 1 : 0;
    this.firstGlyph = null;
    this.lastGlyph = null;
    this.markedIndex = 0;
    this.markSet = false;
    let stateMachine4 = this.getStateMachine(subtable);
    let process = this.getProcessor();
    return stateMachine4.process(this.glyphs, reverse, process, this.limits);
  }
  getStateMachine(subtable) {
    return new AATStateMachine(subtable.table.stateTable);
  }
  getProcessor() {
    switch (this.subtable.type) {
      case 0:
        return this.processIndicRearragement;
      case 1:
        return this.processContextualSubstitution;
      case 2:
        return this.processLigature;
      case 4:
        return this.processNoncontextualSubstitutions;
      case 5:
        return this.processGlyphInsertion;
      default:
        throw new Error(`Invalid morx subtable type: ${this.subtable.type}`);
    }
  }
  processIndicRearragement(glyph, entry, index) {
    if (entry.flags & MARK_FIRST) this.firstGlyph = index;
    if (entry.flags & MARK_LAST) this.lastGlyph = Math.min(index, this.glyphs.length - 1);
    let verb = entry.flags & VERB;
    let firstGlyph = this.firstGlyph === null ? 0 : this.firstGlyph;
    if (this.lastGlyph !== null && this.lastGlyph - firstGlyph + 1 >= VERB_LENGTH[verb]) reorderGlyphs(this.glyphs, verb, firstGlyph, this.lastGlyph);
  }
  processContextualSubstitution(glyph, entry, index) {
    if (glyph === null) {
      if (!this.markSet) return;
      index = Math.max(0, Math.min(index, this.glyphs.length - 1));
    }
    let subsitutions = this.subtable.table.substitutionTable.items;
    if (entry.markIndex !== 65535) {
      let lookupTable = new AATLookupTable(subsitutions.getItem(entry.markIndex));
      glyph = this.glyphs[this.markedGlyph];
      var gid = lookupTable.lookup(glyph.id);
      if (gid) this.glyphs[this.markedGlyph] = this.font.getGlyph(gid, glyph.codePoints);
    }
    if (entry.currentIndex !== 65535) {
      let lookupTable = new AATLookupTable(subsitutions.getItem(entry.currentIndex));
      glyph = this.glyphs[index];
      var gid = lookupTable.lookup(glyph.id);
      if (gid) this.glyphs[index] = this.font.getGlyph(gid, glyph.codePoints);
    }
    if (entry.flags & SET_MARK) {
      this.markedGlyph = index;
      this.markSet = true;
    }
  }
  processLigature(glyph, entry, index) {
    if (glyph === null) return;
    if (entry.flags & SET_COMPONENT) this.ligatureStack.push(index);
    if (entry.flags & PERFORM_ACTION && this.ligatureStack.length > 0) {
      let actions = this.subtable.table.ligatureActions;
      let components = this.subtable.table.components;
      let ligatureList = this.subtable.table.ligatureList;
      let actionIndex = entry.action;
      let last = false;
      let ligatureIndex = 0;
      let codePoints = [];
      let ligatureGlyphs = [];
      let popped = [];
      while (!last) {
        if (this.ligatureStack.length === 0) return;
        let componentGlyph = this.ligatureStack.pop();
        popped.push(componentGlyph);
        codePoints.unshift(...this.glyphs[componentGlyph].codePoints);
        let action = actions.getItem(actionIndex++);
        if (action == null) break;
        last = !!(action & LAST_MASK);
        let store = !!(action & STORE_MASK);
        let offset = (action & OFFSET_MASK) << 2 >> 2;
        offset += this.glyphs[componentGlyph].id;
        let component = components.getItem(offset);
        if (component == null) break;
        ligatureIndex += component;
        if (last || store) {
          let ligatureEntry = ligatureList.getItem(ligatureIndex);
          if (ligatureEntry == null) break;
          for (let i = 0; i < popped.length - 1; i++) this.glyphs[popped[i]] = this.font.getGlyph(65535);
          this.glyphs[componentGlyph] = this.font.getGlyph(ligatureEntry, codePoints);
          ligatureGlyphs.push(componentGlyph);
          ligatureIndex = 0;
          codePoints = [];
          popped = [];
        }
      }
      this.ligatureStack.push(...popped.reverse());
      this.ligatureStack.push(...ligatureGlyphs);
    }
  }
  processNoncontextualSubstitutions(subtable, glyphs, index) {
    let lookupTable = new AATLookupTable(subtable.table.lookupTable);
    for (index = 0; index < glyphs.length; index++) {
      let glyph = glyphs[index];
      if (glyph.id !== 65535) {
        let gid = lookupTable.lookup(glyph.id);
        if (gid) glyphs[index] = this.font.getGlyph(gid, glyph.codePoints);
      }
    }
  }
  _insertGlyphs(glyphIndex, insertionActionIndex, count, isBefore) {
    let limits = this.limits;
    if (count === 0 || (limits.ops -= count) <= 0 || this.glyphs.length + count > limits.len) return -1;
    let insertions = [];
    while (count--) {
      let gid = this.subtable.table.insertionActions.getItem(insertionActionIndex++);
      insertions.push(this.font.getGlyph(gid));
    }
    if (!isBefore && glyphIndex < this.glyphs.length) glyphIndex++;
    this.glyphs.splice(glyphIndex, 0, ...insertions);
    return glyphIndex;
  }
  processGlyphInsertion(glyph, entry, index) {
    if (glyph === null) return;
    let reverse = !!(this.subtable.coverage & REVERSE_DIRECTION);
    let markLocation = index;
    if (entry.markedInsertIndex !== 65535) {
      let count = entry.flags & MARKED_INSERT_COUNT;
      let isBefore = !!(entry.flags & MARKED_INSERT_BEFORE);
      let position = this._insertGlyphs(this.markedIndex, entry.markedInsertIndex, count, isBefore);
      if (position !== -1 && (!reverse || position <= index)) index += count;
    }
    if (entry.flags & SET_MARK) this.markedIndex = markLocation;
    if (entry.currentInsertIndex !== 65535) {
      let count = (entry.flags & CURRENT_INSERT_COUNT) >>> 5;
      let isBefore = !!(entry.flags & CURRENT_INSERT_BEFORE);
      if (this._insertGlyphs(index, entry.currentInsertIndex, count, isBefore) !== -1 && !reverse && !(entry.flags & DONT_ADVANCE)) index += count;
    }
    return index;
  }
  getSupportedFeatures() {
    let features2 = [];
    for (let chain of this.morx.chains) for (let feature2 of chain.features) features2.push([feature2.featureType, feature2.featureSetting]);
    return features2;
  }
  generateInputs(gid) {
    if (!this.inputCache) this.generateInputCache();
    return this.inputCache[gid] || [];
  }
  generateInputCache() {
    this.inputCache = {};
    for (let chain of this.morx.chains) {
      let flags = chain.defaultFlags;
      for (let subtable of chain.subtables) if (subtable.subFeatureFlags & flags) this.generateInputsForSubtable(subtable);
    }
  }
  generateInputsForSubtable(subtable) {
    if (subtable.type !== 2) return;
    if (!!(subtable.coverage & REVERSE_DIRECTION)) throw new Error("Reverse subtable, not supported.");
    this.subtable = subtable;
    this.ligatureStack = [];
    let stateMachine4 = this.getStateMachine(subtable);
    let process = this.getProcessor();
    let input = [];
    let stack = [];
    this.glyphs = [];
    stateMachine4.traverse({
      enter: (glyph, entry) => {
        let glyphs = this.glyphs;
        stack.push({
          glyphs: glyphs.slice(),
          ligatureStack: this.ligatureStack.slice()
        });
        let g = this.font.getGlyph(glyph);
        input.push(g);
        glyphs.push(input[input.length - 1]);
        process(glyphs[glyphs.length - 1], entry, glyphs.length - 1);
        let count = 0;
        let found = 0;
        for (let i = 0; i < glyphs.length && count <= 1; i++) if (glyphs[i].id !== 65535) {
          count++;
          found = glyphs[i].id;
        }
        if (count === 1) {
          let result = input.map((g2) => g2.id);
          let cache2 = this.inputCache[found];
          if (cache2) cache2.push(result);
          else this.inputCache[found] = [result];
        }
      },
      exit: () => {
        ({ glyphs: this.glyphs, ligatureStack: this.ligatureStack } = stack.pop());
        input.pop();
      }
    });
  }
};
cache(AATMorxProcessor, { getStateMachine: "key" });
function swap2(glyphs, rangeA, rangeB, reverseA = false, reverseB = false) {
  let end = glyphs.splice(rangeB[0] - (rangeB[1] - 1), rangeB[1]);
  if (reverseB) end.reverse();
  let start = glyphs.splice(rangeA[0], rangeA[1], ...end);
  if (reverseA) start.reverse();
  glyphs.splice(rangeB[0] - (rangeA[1] - 1), 0, ...start);
  return glyphs;
}
function reorderGlyphs(glyphs, verb, firstGlyph, lastGlyph) {
  lastGlyph - firstGlyph + 1;
  switch (verb) {
    case 0:
      return glyphs;
    case 1:
      return swap2(glyphs, [firstGlyph, 1], [lastGlyph, 0]);
    case 2:
      return swap2(glyphs, [firstGlyph, 0], [lastGlyph, 1]);
    case 3:
      return swap2(glyphs, [firstGlyph, 1], [lastGlyph, 1]);
    case 4:
      return swap2(glyphs, [firstGlyph, 2], [lastGlyph, 0]);
    case 5:
      return swap2(glyphs, [firstGlyph, 2], [lastGlyph, 0], true, false);
    case 6:
      return swap2(glyphs, [firstGlyph, 0], [lastGlyph, 2]);
    case 7:
      return swap2(glyphs, [firstGlyph, 0], [lastGlyph, 2], false, true);
    case 8:
      return swap2(glyphs, [firstGlyph, 1], [lastGlyph, 2]);
    case 9:
      return swap2(glyphs, [firstGlyph, 1], [lastGlyph, 2], false, true);
    case 10:
      return swap2(glyphs, [firstGlyph, 2], [lastGlyph, 1]);
    case 11:
      return swap2(glyphs, [firstGlyph, 2], [lastGlyph, 1], true, false);
    case 12:
      return swap2(glyphs, [firstGlyph, 2], [lastGlyph, 2]);
    case 13:
      return swap2(glyphs, [firstGlyph, 2], [lastGlyph, 2], true, false);
    case 14:
      return swap2(glyphs, [firstGlyph, 2], [lastGlyph, 2], false, true);
    case 15:
      return swap2(glyphs, [firstGlyph, 2], [lastGlyph, 2], true, true);
    default:
      throw new Error(`Unknown verb: ${verb}`);
  }
}
var AATLayoutEngine = class {
  constructor(font) {
    this.font = font;
    this.morxProcessor = new AATMorxProcessor(font);
    this.fallbackPosition = false;
  }
  substitute(glyphRun) {
    if (glyphRun.direction === "rtl") glyphRun.glyphs.reverse();
    this.morxProcessor.process(glyphRun.glyphs, mapOTToAAT(glyphRun.features));
  }
  getAvailableFeatures(script, language) {
    return mapAATToOT(this.morxProcessor.getSupportedFeatures());
  }
  stringsForGlyph(gid) {
    let glyphStrings = this.morxProcessor.generateInputs(gid);
    let result = /* @__PURE__ */ new Set();
    for (let glyphs of glyphStrings) this._addStrings(glyphs, 0, result, "");
    return result;
  }
  _addStrings(glyphs, index, strings, string) {
    let codePoints = this.font._cmapProcessor.codePointsForGlyph(glyphs[index]);
    for (let codePoint of codePoints) {
      let s = string + String.fromCodePoint(codePoint);
      if (index < glyphs.length - 1) this._addStrings(glyphs, index + 1, strings, s);
      else strings.add(s);
    }
  }
};
var ShapingPlan = class {
  constructor(font, script, direction2) {
    this.font = font;
    this.script = script;
    this.direction = direction2;
    this.stages = [];
    this.globalFeatures = {};
    this.allFeatures = {};
    this.userFeatures = null;
  }
  /**
  * Adds the given features to the last stage.
  * Features that have already been added keep their stage, but become
  * global if added globally, e.g. by user overrides.
  */
  _addFeatures(features2, global) {
    let stageIndex = this.stages.length - 1;
    let stage = this.stages[stageIndex];
    for (let feature2 of features2) {
      if (this.allFeatures[feature2] == null) {
        stage.push(feature2);
        this.allFeatures[feature2] = stageIndex;
      }
      if (global) this.globalFeatures[feature2] = true;
    }
  }
  /**
  * Add features to the last stage
  */
  add(arg, global = true) {
    if (this.stages.length === 0) this.stages.push([]);
    if (typeof arg === "string") arg = [arg];
    if (Array.isArray(arg)) this._addFeatures(arg, global);
    else if (typeof arg === "object") {
      this._addFeatures(arg.global || [], true);
      this._addFeatures(arg.local || [], false);
    } else throw new Error("Unsupported argument to ShapingPlan#add");
  }
  /**
  * Add a new stage
  */
  addStage(arg, global) {
    if (typeof arg === "function") this.stages.push(arg, []);
    else {
      this.stages.push([]);
      this.add(arg, global);
    }
  }
  setFeatureOverrides(features2) {
    if (Array.isArray(features2)) this.add(features2);
    else if (typeof features2 === "object") {
      this.userFeatures = features2;
      for (let tag in features2) if (features2[tag]) this.add(tag);
      else if (this.allFeatures[tag] != null) {
        let stage = this.stages[this.allFeatures[tag]];
        stage.splice(stage.indexOf(tag), 1);
        delete this.allFeatures[tag];
        delete this.globalFeatures[tag];
      }
    }
  }
  /**
  * Assigns the global features to the given glyphs
  */
  assignGlobalFeatures(glyphs) {
    for (let glyph of glyphs) for (let feature2 in this.globalFeatures) glyph.features[feature2] = true;
  }
  /**
  * Executes the planned stages using the given OTProcessor
  */
  process(processor, glyphs, positions) {
    for (let stage of this.stages) if (typeof stage === "function") {
      if (!positions) stage(this.font, glyphs, this);
    } else if (stage.length > 0) processor.applyFeatures(stage, glyphs, positions, this.userFeatures);
  }
};
var MAX_LEN_FACTOR = 256;
var MAX_LEN_MIN = 65536;
var GSUBProcessor = class extends OTProcessor {
  maxLength = Infinity;
  resetLimits(length) {
    this.maxLength = Math.max(length * MAX_LEN_FACTOR, MAX_LEN_MIN);
  }
  isReverseLookup(lookup) {
    return lookup.lookupType === 8;
  }
  applyLookup(lookupType, table) {
    switch (lookupType) {
      case 1: {
        let index = this.coverageIndex(table.coverage);
        if (index === -1) return false;
        let glyph = this.glyphIterator.cur;
        switch (table.version) {
          case 1:
            glyph.id = glyph.id + table.deltaGlyphID & 65535;
            break;
          case 2:
            glyph.id = table.substitute.get(index);
        }
        return true;
      }
      case 2: {
        let index = this.coverageIndex(table.coverage);
        if (index !== -1) {
          let sequence = table.sequences.get(index);
          if (this.glyphs.length + sequence.length - 1 > this.maxLength) return false;
          if (sequence.length === 0) {
            this.glyphs.splice(this.glyphIterator.index, 1);
            this.glyphIterator.index--;
            return true;
          }
          this.glyphIterator.cur.id = sequence[0];
          this.glyphIterator.cur.ligatureComponent = 0;
          let features2 = this.glyphIterator.cur.features;
          let curGlyph = this.glyphIterator.cur;
          let replacement = sequence.slice(1).map((gid, i) => {
            let glyph = new GlyphInfo(this.font, gid, void 0, features2);
            glyph.shaperInfo = curGlyph.shaperInfo;
            glyph.isLigated = curGlyph.isLigated;
            glyph.ligatureComponent = i + 1;
            glyph.substituted = true;
            glyph.isMultiplied = true;
            return glyph;
          });
          this.glyphs.splice(this.glyphIterator.index + 1, 0, ...replacement);
          this.glyphIterator.index += replacement.length;
          return true;
        }
        return false;
      }
      case 3: {
        let index = this.coverageIndex(table.coverage);
        if (index !== -1) {
          let alt = this.userFeatures && this.userFeatures[this.currentFeature];
          let userIndex = Number.isInteger(alt) && alt > 0 ? alt - 1 : 0;
          let alternates = table.alternateSet.get(index);
          if (userIndex >= alternates.length) userIndex = 0;
          this.glyphIterator.cur.id = alternates[userIndex];
          return true;
        }
        return false;
      }
      case 4: {
        let index = this.coverageIndex(table.coverage);
        if (index === -1) return false;
        for (let ligature of table.ligatureSets.get(index)) {
          let matched = this.sequenceMatchIndices(1, ligature.components);
          if (!matched) continue;
          let curGlyph = this.glyphIterator.cur;
          let characters = curGlyph.codePoints.slice();
          for (let index2 of matched) characters.push(...this.glyphs[index2].codePoints);
          let ligatureGlyph = new GlyphInfo(this.font, ligature.glyph, characters, curGlyph.features);
          ligatureGlyph.shaperInfo = curGlyph.shaperInfo;
          ligatureGlyph.isLigated = true;
          ligatureGlyph.substituted = true;
          let isMarkLigature = curGlyph.isMark;
          for (let i = 0; i < matched.length && isMarkLigature; i++) isMarkLigature = this.glyphs[matched[i]].isMark;
          ligatureGlyph.ligatureID = isMarkLigature ? null : this.ligatureID++;
          let lastLigID = curGlyph.ligatureID;
          let lastNumComps = curGlyph.codePoints.length;
          let curComps = lastNumComps;
          let idx = this.glyphIterator.index + 1;
          for (let matchIndex of matched) {
            if (isMarkLigature) idx = matchIndex;
            else while (idx < matchIndex) {
              var ligatureComponent = curComps - lastNumComps + Math.min(this.glyphs[idx].ligatureComponent || 1, lastNumComps);
              this.glyphs[idx].ligatureID = ligatureGlyph.ligatureID;
              this.glyphs[idx].ligatureComponent = ligatureComponent;
              idx++;
            }
            lastLigID = this.glyphs[idx].ligatureID;
            lastNumComps = this.glyphs[idx].codePoints.length;
            curComps += lastNumComps;
            idx++;
          }
          if (lastLigID && !isMarkLigature) for (let i = idx; i < this.glyphs.length; i++) if (this.glyphs[i].ligatureID === lastLigID) {
            var ligatureComponent = curComps - lastNumComps + Math.min(this.glyphs[i].ligatureComponent || 1, lastNumComps);
            this.glyphs[i].ligatureComponent = ligatureComponent;
          } else break;
          for (let i = matched.length - 1; i >= 0; i--) this.glyphs.splice(matched[i], 1);
          this.glyphs[this.glyphIterator.index] = ligatureGlyph;
          return true;
        }
        return false;
      }
      case 5:
        return this.applyContext(table);
      case 6:
        return this.applyChainingContext(table);
      case 7:
        return this.applyLookup(table.lookupType, table.extension);
      case 8: {
        let index = this.coverageIndex(table.coverage);
        if (index === -1) return false;
        if (this.coverageSequenceMatches(-table.backtrackGlyphCount, table.backtrackCoverage) && this.coverageSequenceMatches(1, table.lookaheadCoverage)) {
          this.glyphIterator.cur.id = table.substitute.get(index);
          return true;
        }
        return false;
      }
      default:
        throw new Error(`GSUB lookupType ${lookupType} is not supported`);
    }
  }
};
var GPOSProcessor = class extends OTProcessor {
  applyPositionValue(sequenceIndex, value) {
    let position = this.positions[this.glyphIterator.peekIndex(sequenceIndex)];
    if (value.xAdvance != null) position.xAdvance += value.xAdvance;
    if (value.yAdvance != null) position.yAdvance += value.yAdvance;
    if (value.xPlacement != null) position.xOffset += value.xPlacement;
    if (value.yPlacement != null) position.yOffset += value.yPlacement;
    position.xOffset += this.getVariationDelta(value.xPlaDevice);
    position.yOffset += this.getVariationDelta(value.yPlaDevice);
    position.xAdvance += this.getVariationDelta(value.xAdvDevice);
    position.yAdvance += this.getVariationDelta(value.yAdvDevice);
  }
  applyLookup(lookupType, table) {
    switch (lookupType) {
      case 1: {
        let index = this.coverageIndex(table.coverage);
        if (index === -1) return false;
        switch (table.version) {
          case 1:
            this.applyPositionValue(0, table.value);
            break;
          case 2:
            this.applyPositionValue(0, table.values.get(index));
        }
        return true;
      }
      case 2: {
        let nextGlyph = this.glyphIterator.peek();
        if (!nextGlyph) return false;
        let index = this.coverageIndex(table.coverage);
        if (index === -1) return false;
        switch (table.version) {
          case 1:
            let set = table.pairSets.get(index);
            for (let pair2 of set) if (pair2.secondGlyph === nextGlyph.id) {
              this.applyPositionValue(0, pair2.value1);
              this.applyPositionValue(1, pair2.value2);
              return true;
            }
            return false;
          case 2:
            let class1 = this.getClassID(this.glyphIterator.cur.id, table.classDef1);
            let class2 = this.getClassID(nextGlyph.id, table.classDef2);
            if (class1 === -1 || class2 === -1) return false;
            var pair = table.classRecords.get(class1).get(class2);
            this.applyPositionValue(0, pair.value1);
            this.applyPositionValue(1, pair.value2);
            return true;
        }
      }
      case 3: {
        let nextIndex = this.glyphIterator.peekIndex();
        let nextGlyph = this.glyphs[nextIndex];
        if (!nextGlyph) return false;
        let curRecord = table.entryExitRecords[this.coverageIndex(table.coverage)];
        if (!curRecord || !curRecord.exitAnchor) return false;
        let nextRecord = table.entryExitRecords[this.coverageIndex(table.coverage, nextGlyph.id)];
        if (!nextRecord || !nextRecord.entryAnchor) return false;
        let entry = this.getAnchor(nextRecord.entryAnchor);
        let exit = this.getAnchor(curRecord.exitAnchor);
        let cur = this.positions[this.glyphIterator.index];
        let next = this.positions[nextIndex];
        let d;
        switch (this.direction) {
          case "ltr":
            cur.xAdvance = exit.x + cur.xOffset;
            d = entry.x + next.xOffset;
            next.xAdvance -= d;
            next.xOffset -= d;
            break;
          case "rtl":
            d = exit.x + cur.xOffset;
            cur.xAdvance -= d;
            cur.xOffset -= d;
            next.xAdvance = entry.x + next.xOffset;
        }
        if (this.glyphIterator.flags.rightToLeft) {
          this.glyphIterator.cur.cursiveAttachment = nextIndex;
          cur.yOffset = entry.y - exit.y;
        } else {
          nextGlyph.cursiveAttachment = this.glyphIterator.index;
          cur.yOffset = exit.y - entry.y;
        }
        return true;
      }
      case 4: {
        let markIndex = this.coverageIndex(table.markCoverage);
        if (markIndex === -1) return false;
        let baseGlyphIndex = this.glyphIterator.index;
        while (--baseGlyphIndex >= 0 && (this.glyphs[baseGlyphIndex].isMark || this.glyphs[baseGlyphIndex].ligatureComponent > 0)) ;
        if (baseGlyphIndex < 0) return false;
        let baseIndex = this.coverageIndex(table.baseCoverage, this.glyphs[baseGlyphIndex].id);
        if (baseIndex === -1) return false;
        let markRecord = table.markArray[markIndex];
        let baseAnchor = table.baseArray[baseIndex][markRecord.class];
        this.applyAnchor(markRecord, baseAnchor, baseGlyphIndex);
        return true;
      }
      case 5: {
        let markIndex = this.coverageIndex(table.markCoverage);
        if (markIndex === -1) return false;
        let baseGlyphIndex = this.glyphIterator.index;
        while (--baseGlyphIndex >= 0 && this.glyphs[baseGlyphIndex].isMark) ;
        if (baseGlyphIndex < 0) return false;
        let ligIndex = this.coverageIndex(table.ligatureCoverage, this.glyphs[baseGlyphIndex].id);
        if (ligIndex === -1) return false;
        let ligAttach = table.ligatureArray[ligIndex];
        let markGlyph = this.glyphIterator.cur;
        let ligGlyph = this.glyphs[baseGlyphIndex];
        let compIndex = ligGlyph.ligatureID && ligGlyph.ligatureID === markGlyph.ligatureID && markGlyph.ligatureComponent > 0 ? Math.min(markGlyph.ligatureComponent, ligGlyph.codePoints.length) - 1 : ligGlyph.codePoints.length - 1;
        let markRecord = table.markArray[markIndex];
        let baseAnchor = ligAttach[compIndex][markRecord.class];
        this.applyAnchor(markRecord, baseAnchor, baseGlyphIndex);
        return true;
      }
      case 6: {
        let mark1Index = this.coverageIndex(table.mark1Coverage);
        if (mark1Index === -1) return false;
        let prevIndex = this.glyphIterator.peekIndex(-1);
        let prev = this.glyphs[prevIndex];
        if (!prev || !prev.isMark) return false;
        let cur = this.glyphIterator.cur;
        let good = false;
        if (cur.ligatureID === prev.ligatureID) {
          if (!cur.ligatureID) good = true;
          else if (cur.ligatureComponent === prev.ligatureComponent) good = true;
        } else if (cur.ligatureID && !cur.ligatureComponent || prev.ligatureID && !prev.ligatureComponent) good = true;
        if (!good) return false;
        let mark2Index = this.coverageIndex(table.mark2Coverage, prev.id);
        if (mark2Index === -1) return false;
        let markRecord = table.mark1Array[mark1Index];
        let baseAnchor = table.mark2Array[mark2Index][markRecord.class];
        this.applyAnchor(markRecord, baseAnchor, prevIndex);
        return true;
      }
      case 7:
        return this.applyContext(table);
      case 8:
        return this.applyChainingContext(table);
      case 9:
        return this.applyLookup(table.lookupType, table.extension);
      default:
        throw new Error(`Unsupported GPOS table: ${lookupType}`);
    }
  }
  applyAnchor(markRecord, baseAnchor, baseGlyphIndex) {
    if (!baseAnchor || !markRecord.markAnchor) return;
    let baseCoords = this.getAnchor(baseAnchor);
    let markCoords = this.getAnchor(markRecord.markAnchor);
    this.positions[baseGlyphIndex];
    let markPos = this.positions[this.glyphIterator.index];
    markPos.xOffset = baseCoords.x - markCoords.x;
    markPos.yOffset = baseCoords.y - markCoords.y;
    this.glyphIterator.cur.markAttachment = baseGlyphIndex;
  }
  getAnchor(anchor) {
    let x = anchor.xCoordinate;
    let y = anchor.yCoordinate;
    x += this.getVariationDelta(anchor.xDeviceTable);
    y += this.getVariationDelta(anchor.yDeviceTable);
    return {
      x,
      y
    };
  }
  getVariationDelta(device) {
    let variationProcessor = this.font._variationProcessor;
    let variationStore = this.font.GDEF && this.font.GDEF.itemVariationStore;
    return device && variationProcessor && variationStore ? Math.round(variationProcessor.getDelta(variationStore, device.a, device.b)) : 0;
  }
  fixAttachments(glyphs, positions) {
    this.glyphs = glyphs;
    this.positions = positions;
    for (let i = 0; i < glyphs.length; i++) this.fixCursiveAttachment(i);
    this.fixMarkAttachment();
  }
  fixCursiveAttachment(i) {
    let glyph = this.glyphs[i];
    if (glyph.cursiveAttachment != null) {
      let j = glyph.cursiveAttachment;
      glyph.cursiveAttachment = null;
      this.fixCursiveAttachment(j);
      this.positions[i].yOffset += this.positions[j].yOffset;
    }
  }
  fixMarkAttachment() {
    for (let i = 0; i < this.glyphs.length; i++) {
      let glyph = this.glyphs[i];
      if (glyph.markAttachment != null) {
        let j = glyph.markAttachment;
        this.positions[i].xOffset += this.positions[j].xOffset;
        this.positions[i].yOffset += this.positions[j].yOffset;
        if (this.direction === "ltr") for (let k = j; k < i; k++) {
          this.positions[i].xOffset -= this.positions[k].xAdvance;
          this.positions[i].yOffset -= this.positions[k].yAdvance;
        }
        else for (let k = j + 1; k < i + 1; k++) {
          this.positions[i].xOffset += this.positions[k].xAdvance;
          this.positions[i].yOffset += this.positions[k].yAdvance;
        }
      }
    }
  }
};
var MAX_OPS_FACTOR = 4096;
var MAX_OPS_MIN = 65536;
var OTLayoutEngine = class {
  constructor(font) {
    this.font = font;
    this.glyphInfos = null;
    this.plan = null;
    this.GSUBProcessor = null;
    this.GPOSProcessor = null;
    this.fallbackPosition = true;
    if (font.GSUB) this.GSUBProcessor = new GSUBProcessor(font, font.GSUB);
    if (font.GPOS) this.GPOSProcessor = new GPOSProcessor(font, font.GPOS);
  }
  setup(glyphRun) {
    let budget = {
      ops: Math.max(glyphRun.glyphs.length * MAX_OPS_FACTOR, MAX_OPS_MIN),
      depth: 0
    };
    this.glyphInfos = glyphRun.glyphs.map((glyph) => new GlyphInfo(this.font, glyph.id, [...glyph.codePoints]));
    let script = null;
    if (this.GPOSProcessor) {
      this.GPOSProcessor.lookupBudget = budget;
      script = this.GPOSProcessor.selectScript(glyphRun.script, glyphRun.language, glyphRun.direction);
    }
    if (this.GSUBProcessor) {
      this.GSUBProcessor.lookupBudget = budget;
      script = this.GSUBProcessor.selectScript(glyphRun.script, glyphRun.language, glyphRun.direction);
    }
    let shaperScript = script || glyphRun.script;
    this.shaper = choose(shaperScript);
    this.plan = new ShapingPlan(this.font, shaperScript, glyphRun.direction);
    this.shaper.plan(this.plan, this.glyphInfos, glyphRun.features);
    glyphRun.features = {
      ...Object.fromEntries(Object.keys(this.plan.allFeatures).map((k) => [k, true])),
      ...glyphRun.features
    };
  }
  substitute(glyphRun) {
    if (this.GSUBProcessor) {
      this.GSUBProcessor.resetLimits(this.glyphInfos.length);
      this.plan.process(this.GSUBProcessor, this.glyphInfos);
    }
    glyphRun.glyphs = this.glyphInfos.map((glyphInfo) => this.font.getGlyph(glyphInfo.id, glyphInfo.codePoints));
    glyphRun.glyphInfos = this.glyphInfos;
  }
  position(glyphRun) {
    if (this.shaper.zeroMarkWidths === "BEFORE_GPOS") this.zeroMarkAdvances(glyphRun.positions);
    if (this.GPOSProcessor) this.plan.process(this.GPOSProcessor, this.glyphInfos, glyphRun.positions);
    if (this.shaper.zeroMarkWidths === "AFTER_GPOS") this.zeroMarkAdvances(glyphRun.positions);
    if (this.GPOSProcessor) this.GPOSProcessor.fixAttachments(this.glyphInfos, glyphRun.positions);
    if (glyphRun.direction === "rtl") {
      glyphRun.glyphs.reverse();
      glyphRun.positions.reverse();
      glyphRun.glyphInfos.reverse();
    }
    return this.GPOSProcessor && this.GPOSProcessor.features;
  }
  zeroMarkAdvances(positions) {
    for (let i = 0; i < this.glyphInfos.length; i++) if (this.glyphInfos[i].isMark) {
      positions[i].xAdvance = 0;
      positions[i].yAdvance = 0;
    }
  }
  cleanup() {
    this.glyphInfos = null;
    this.plan = null;
    this.shaper = null;
  }
  getAvailableFeatures(script, language) {
    let features2 = [];
    if (this.GSUBProcessor) {
      this.GSUBProcessor.selectScript(script, language);
      features2.push(...Object.keys(this.GSUBProcessor.features));
    }
    if (this.GPOSProcessor) {
      this.GPOSProcessor.selectScript(script, language);
      features2.push(...Object.keys(this.GPOSProcessor.features));
    }
    return features2;
  }
};
var LayoutEngine = class {
  constructor(font) {
    this.font = font;
    this.unicodeLayoutEngine = null;
    this.kernProcessor = null;
    if (this.font.morx) this.engine = new AATLayoutEngine(this.font);
    else if (this.font.GSUB || this.font.GPOS) this.engine = new OTLayoutEngine(this.font);
  }
  layout(string, features2, script, language, direction2) {
    if (typeof features2 === "string") {
      direction2 = language;
      language = script;
      script = features2;
      features2 = [];
    }
    if (typeof string === "string") {
      if (script == null) script = forString(string);
      var glyphs = this.font.glyphsForString(string);
    } else {
      if (script == null) {
        let codePoints = [];
        for (let glyph of string) codePoints.push(...glyph.codePoints);
        script = forCodePoints(codePoints);
      }
      var glyphs = string;
    }
    let glyphRun = new GlyphRun(glyphs, features2, script, language, direction2);
    if (glyphs.length === 0) {
      glyphRun.positions = [];
      return glyphRun;
    }
    if (this.engine && this.engine.setup) this.engine.setup(glyphRun);
    this.substitute(glyphRun);
    this.position(glyphRun);
    this.hideDefaultIgnorables(glyphRun.glyphs, glyphRun.positions);
    if (this.engine && this.engine.cleanup) this.engine.cleanup();
    return glyphRun;
  }
  substitute(glyphRun) {
    if (this.engine && this.engine.substitute) this.engine.substitute(glyphRun);
  }
  position(glyphRun) {
    glyphRun.positions = glyphRun.glyphs.map((glyph) => new GlyphPosition(glyph.advanceWidth));
    let positioned = null;
    if (this.engine && this.engine.position) positioned = this.engine.position(glyphRun);
    if (!positioned && (!this.engine || this.engine.fallbackPosition)) {
      if (!this.unicodeLayoutEngine) this.unicodeLayoutEngine = new UnicodeLayoutEngine(this.font);
      this.unicodeLayoutEngine.positionGlyphs(glyphRun.glyphs, glyphRun.positions, this.engine ? "ltr" : glyphRun.direction);
    }
    if (!this.engine && glyphRun.direction === "rtl") {
      glyphRun.glyphs.reverse();
      glyphRun.positions.reverse();
    }
    if ((!positioned || !positioned.kern) && glyphRun.features.kern !== false && this.font.kern) {
      if (!this.kernProcessor) this.kernProcessor = new KernProcessor(this.font);
      this.kernProcessor.process(glyphRun.glyphs, glyphRun.positions);
      glyphRun.features.kern = true;
    }
  }
  hideDefaultIgnorables(glyphs, positions) {
    let space = this.font.glyphForCodePoint(32);
    for (let i = 0; i < glyphs.length; i++) {
      let glyph = glyphs[i];
      let codePoint = glyph.codePoints[0];
      if (this.isDefaultIgnorable(codePoint) && glyph.id === this.font.glyphForCodePoint(codePoint).id) {
        glyphs[i] = space;
        positions[i].xAdvance = 0;
        positions[i].yAdvance = 0;
      }
    }
  }
  isDefaultIgnorable(ch) {
    let plane = ch >> 16;
    if (plane === 0) switch (ch >> 8) {
      case 0:
        return ch === 173;
      case 3:
        return ch === 847;
      case 6:
        return ch === 1564;
      case 23:
        return 6068 <= ch && ch <= 6069;
      case 24:
        return 6155 <= ch && ch <= 6158;
      case 32:
        return 8203 <= ch && ch <= 8207 || 8234 <= ch && ch <= 8238 || 8288 <= ch && ch <= 8303;
      case 254:
        return 65024 <= ch && ch <= 65039 || ch === 65279;
      case 255:
        return 65520 <= ch && ch <= 65528;
      default:
        return false;
    }
    else switch (plane) {
      case 1:
        return 113824 <= ch && ch <= 113827 || 119155 <= ch && ch <= 119162;
      case 14:
        return 917504 <= ch && ch <= 921599;
      default:
        return false;
    }
  }
  getAvailableFeatures(script, language) {
    let features2 = [];
    if (this.engine) features2.push(...this.engine.getAvailableFeatures(script, language));
    if (this.font.kern && features2.indexOf("kern") === -1) features2.push("kern");
    return features2;
  }
  stringsForGlyph(gid) {
    let result = /* @__PURE__ */ new Set();
    let codePoints = this.font._cmapProcessor.codePointsForGlyph(gid);
    for (let codePoint of codePoints) result.add(String.fromCodePoint(codePoint));
    if (this.engine && this.engine.stringsForGlyph) for (let string of this.engine.stringsForGlyph(gid)) result.add(string);
    return Array.from(result);
  }
};
var SVG_COMMANDS = {
  moveTo: "M",
  lineTo: "L",
  quadraticCurveTo: "Q",
  bezierCurveTo: "C",
  closePath: "Z"
};
var Path = class Path2 {
  constructor() {
    this.commands = [];
    this._bbox = null;
    this._cbox = null;
  }
  /**
  * Compiles the path to a JavaScript function that can be applied with
  * a graphics context in order to render the path.
  * @return {string}
  */
  toFunction() {
    return (ctx) => {
      this.commands.forEach((c) => {
        return ctx[c.command].apply(ctx, c.args);
      });
    };
  }
  /**
  * Converts the path to an SVG path data string
  * @return {string}
  */
  toSVG() {
    return this.commands.map((c) => {
      let args = c.args.map((arg) => Math.round(arg * 100) / 100);
      return `${SVG_COMMANDS[c.command]}${args.join(" ")}`;
    }).join("");
  }
  /**
  * Gets the "control box" of a path.
  * This is like the bounding box, but it includes all points including
  * control points of bezier segments and is much faster to compute than
  * the real bounding box.
  * @type {BBox}
  */
  get cbox() {
    if (!this._cbox) {
      let cbox = new BBox();
      for (let command of this.commands) for (let i = 0; i < command.args.length; i += 2) cbox.addPoint(command.args[i], command.args[i + 1]);
      if (this.commands.length === 0) {
        cbox.minX = 0;
        cbox.minY = 0;
        cbox.maxX = 0;
        cbox.maxY = 0;
      }
      this._cbox = Object.freeze(cbox);
    }
    return this._cbox;
  }
  /**
  * Gets the exact bounding box of the path by evaluating curve segments.
  * Slower to compute than the control box, but more accurate.
  * @type {BBox}
  */
  get bbox() {
    if (this._bbox) return this._bbox;
    let bbox = new BBox();
    let cx = 0, cy = 0;
    let f = (t) => Math.pow(1 - t, 3) * p0[i] + 3 * Math.pow(1 - t, 2) * t * p1[i] + 3 * (1 - t) * Math.pow(t, 2) * p2[i] + Math.pow(t, 3) * p3[i];
    for (let c of this.commands) switch (c.command) {
      case "moveTo":
      case "lineTo":
        let [x, y] = c.args;
        bbox.addPoint(x, y);
        cx = x;
        cy = y;
        break;
      case "quadraticCurveTo": {
        let [qx, qy, x2, y2] = c.args;
        bbox.addPoint(x2, y2);
        bbox.addPoint(quadraticExtremum(cx, qx, x2), quadraticExtremum(cy, qy, y2));
        cx = x2;
        cy = y2;
        break;
      }
      case "bezierCurveTo":
        var [cp1x, cp1y, cp2x, cp2y, p3x, p3y] = c.args;
        bbox.addPoint(p3x, p3y);
        var p0 = [cx, cy];
        var p1 = [cp1x, cp1y];
        var p2 = [cp2x, cp2y];
        var p3 = [p3x, p3y];
        for (var i = 0; i <= 1; i++) {
          let b = 6 * p0[i] - 12 * p1[i] + 6 * p2[i];
          let a = -3 * p0[i] + 9 * p1[i] - 9 * p2[i] + 3 * p3[i];
          c = 3 * p1[i] - 3 * p0[i];
          if (a === 0) {
            if (b === 0) continue;
            let t = -c / b;
            if (0 < t && t < 1) {
              if (i === 0) bbox.addPoint(f(t), bbox.maxY);
              else if (i === 1) bbox.addPoint(bbox.maxX, f(t));
            }
            continue;
          }
          let b2ac = Math.pow(b, 2) - 4 * c * a;
          if (b2ac < 0) continue;
          let t1 = (-b + Math.sqrt(b2ac)) / (2 * a);
          if (0 < t1 && t1 < 1) {
            if (i === 0) bbox.addPoint(f(t1), bbox.maxY);
            else if (i === 1) bbox.addPoint(bbox.maxX, f(t1));
          }
          let t2 = (-b - Math.sqrt(b2ac)) / (2 * a);
          if (0 < t2 && t2 < 1) {
            if (i === 0) bbox.addPoint(f(t2), bbox.maxY);
            else if (i === 1) bbox.addPoint(bbox.maxX, f(t2));
          }
        }
        cx = p3x;
        cy = p3y;
    }
    if (this.commands.length === 0) {
      bbox.minX = 0;
      bbox.minY = 0;
      bbox.maxX = 0;
      bbox.maxY = 0;
    }
    return this._bbox = Object.freeze(bbox);
  }
  /**
  * Applies a mapping function to each point in the path.
  * @param {function} fn
  * @return {Path}
  */
  mapPoints(fn) {
    let path = new Path2();
    for (let c of this.commands) {
      let args = [];
      for (let i = 0; i < c.args.length; i += 2) {
        let [x, y] = fn(c.args[i], c.args[i + 1]);
        args.push(x, y);
      }
      path[c.command](...args);
    }
    return path;
  }
  /**
  * Transforms the path by the given matrix.
  */
  transform(m0, m1, m2, m3, m4, m5) {
    return this.mapPoints((x, y) => {
      return [m0 * x + m2 * y + m4, m1 * x + m3 * y + m5];
    });
  }
  /**
  * Translates the path by the given offset.
  */
  translate(x, y) {
    return this.transform(1, 0, 0, 1, x, y);
  }
  /**
  * Rotates the path by the given angle (in radians).
  */
  rotate(angle) {
    let cos = Math.cos(angle);
    let sin = Math.sin(angle);
    return this.transform(cos, sin, -sin, cos, 0, 0);
  }
  /**
  * Scales the path.
  */
  scale(scaleX, scaleY = scaleX) {
    return this.transform(scaleX, 0, 0, scaleY, 0, 0);
  }
};
function quadraticExtremum(start, control, end) {
  let t = (start - control) / (start - 2 * control + end);
  return 0 < t && t < 1 ? start + t * (control - start) : end;
}
for (let command of [
  "moveTo",
  "lineTo",
  "quadraticCurveTo",
  "bezierCurveTo",
  "closePath"
]) Path.prototype[command] = function(...args) {
  this._bbox = this._cbox = null;
  this.commands.push({
    command,
    args
  });
  return this;
};
var StandardNames_default = [
  ".notdef",
  ".null",
  "nonmarkingreturn",
  "space",
  "exclam",
  "quotedbl",
  "numbersign",
  "dollar",
  "percent",
  "ampersand",
  "quotesingle",
  "parenleft",
  "parenright",
  "asterisk",
  "plus",
  "comma",
  "hyphen",
  "period",
  "slash",
  "zero",
  "one",
  "two",
  "three",
  "four",
  "five",
  "six",
  "seven",
  "eight",
  "nine",
  "colon",
  "semicolon",
  "less",
  "equal",
  "greater",
  "question",
  "at",
  "A",
  "B",
  "C",
  "D",
  "E",
  "F",
  "G",
  "H",
  "I",
  "J",
  "K",
  "L",
  "M",
  "N",
  "O",
  "P",
  "Q",
  "R",
  "S",
  "T",
  "U",
  "V",
  "W",
  "X",
  "Y",
  "Z",
  "bracketleft",
  "backslash",
  "bracketright",
  "asciicircum",
  "underscore",
  "grave",
  "a",
  "b",
  "c",
  "d",
  "e",
  "f",
  "g",
  "h",
  "i",
  "j",
  "k",
  "l",
  "m",
  "n",
  "o",
  "p",
  "q",
  "r",
  "s",
  "t",
  "u",
  "v",
  "w",
  "x",
  "y",
  "z",
  "braceleft",
  "bar",
  "braceright",
  "asciitilde",
  "Adieresis",
  "Aring",
  "Ccedilla",
  "Eacute",
  "Ntilde",
  "Odieresis",
  "Udieresis",
  "aacute",
  "agrave",
  "acircumflex",
  "adieresis",
  "atilde",
  "aring",
  "ccedilla",
  "eacute",
  "egrave",
  "ecircumflex",
  "edieresis",
  "iacute",
  "igrave",
  "icircumflex",
  "idieresis",
  "ntilde",
  "oacute",
  "ograve",
  "ocircumflex",
  "odieresis",
  "otilde",
  "uacute",
  "ugrave",
  "ucircumflex",
  "udieresis",
  "dagger",
  "degree",
  "cent",
  "sterling",
  "section",
  "bullet",
  "paragraph",
  "germandbls",
  "registered",
  "copyright",
  "trademark",
  "acute",
  "dieresis",
  "notequal",
  "AE",
  "Oslash",
  "infinity",
  "plusminus",
  "lessequal",
  "greaterequal",
  "yen",
  "mu",
  "partialdiff",
  "summation",
  "product",
  "pi",
  "integral",
  "ordfeminine",
  "ordmasculine",
  "Omega",
  "ae",
  "oslash",
  "questiondown",
  "exclamdown",
  "logicalnot",
  "radical",
  "florin",
  "approxequal",
  "Delta",
  "guillemotleft",
  "guillemotright",
  "ellipsis",
  "nonbreakingspace",
  "Agrave",
  "Atilde",
  "Otilde",
  "OE",
  "oe",
  "endash",
  "emdash",
  "quotedblleft",
  "quotedblright",
  "quoteleft",
  "quoteright",
  "divide",
  "lozenge",
  "ydieresis",
  "Ydieresis",
  "fraction",
  "currency",
  "guilsinglleft",
  "guilsinglright",
  "fi",
  "fl",
  "daggerdbl",
  "periodcentered",
  "quotesinglbase",
  "quotedblbase",
  "perthousand",
  "Acircumflex",
  "Ecircumflex",
  "Aacute",
  "Edieresis",
  "Egrave",
  "Iacute",
  "Icircumflex",
  "Idieresis",
  "Igrave",
  "Oacute",
  "Ocircumflex",
  "apple",
  "Ograve",
  "Uacute",
  "Ucircumflex",
  "Ugrave",
  "dotlessi",
  "circumflex",
  "tilde",
  "macron",
  "breve",
  "dotaccent",
  "ring",
  "cedilla",
  "hungarumlaut",
  "ogonek",
  "caron",
  "Lslash",
  "lslash",
  "Scaron",
  "scaron",
  "Zcaron",
  "zcaron",
  "brokenbar",
  "Eth",
  "eth",
  "Yacute",
  "yacute",
  "Thorn",
  "thorn",
  "minus",
  "multiply",
  "onesuperior",
  "twosuperior",
  "threesuperior",
  "onehalf",
  "onequarter",
  "threequarters",
  "franc",
  "Gbreve",
  "gbreve",
  "Idotaccent",
  "Scedilla",
  "scedilla",
  "Cacute",
  "cacute",
  "Ccaron",
  "ccaron",
  "dcroat"
];
var Glyph = class {
  constructor(id, codePoints, font) {
    this.id = id;
    this.codePoints = codePoints;
    this._font = font;
    this.isMark = this.codePoints.length > 0 && this.codePoints.every(isMark);
    this.isLigature = this.codePoints.length > 1;
  }
  _getPath() {
    return new Path();
  }
  _getCBox() {
    return this.path.cbox;
  }
  _getBBox() {
    return this.path.bbox;
  }
  _getTableMetrics(table) {
    if (this.id < table.metrics.length) return table.metrics.get(this.id);
    let metric = table.metrics.get(table.metrics.length - 1);
    return {
      advance: metric ? metric.advance : 0,
      bearing: table.bearings.get(this.id - table.metrics.length) || 0
    };
  }
  _getMetrics(cbox) {
    if (this._metrics) return this._metrics;
    let { advance: advanceWidth, bearing: leftBearing } = this._getTableMetrics(this._font.hmtx);
    if (this._font.vmtx) var { advance: advanceHeight, bearing: topBearing } = this._getTableMetrics(this._font.vmtx);
    else {
      if (typeof cbox === "undefined" || cbox === null) ({ cbox } = this);
      var advanceHeight = Math.abs(this._font.ascent - this._font.descent);
      var topBearing = this._font.ascent - cbox.maxY;
    }
    if (this._font._variationProcessor && this._font.HVAR) advanceWidth += this._font._variationProcessor.getAdvanceAdjustment(this.id, this._font.HVAR);
    return this._metrics = {
      advanceWidth,
      advanceHeight,
      leftBearing,
      topBearing
    };
  }
  /**
  * The glyph’s control box.
  * This is often the same as the bounding box, but is faster to compute.
  * Because of the way bezier curves are defined, some of the control points
  * can be outside of the bounding box. Where `bbox` takes this into account,
  * `cbox` does not. Thus, cbox is less accurate, but faster to compute.
  * See [here](http://www.freetype.org/freetype2/docs/glyphs/glyphs-6.html#section-2)
  * for a more detailed description.
  *
  * @type {BBox}
  */
  get cbox() {
    return this._getCBox();
  }
  /**
  * The glyph’s bounding box, i.e. the rectangle that encloses the
  * glyph outline as tightly as possible.
  * @type {BBox}
  */
  get bbox() {
    return this._getBBox();
  }
  /**
  * A vector Path object representing the glyph outline.
  * @type {Path}
  */
  get path() {
    return this._getPath();
  }
  /**
  * Returns a path scaled to the given font size.
  * @param {number} size
  * @return {Path}
  */
  getScaledPath(size) {
    let scale = 1 / this._font.unitsPerEm * size;
    return this.path.scale(scale);
  }
  /**
  * The glyph's advance width.
  * @type {number}
  */
  get advanceWidth() {
    return this._getMetrics().advanceWidth;
  }
  /**
  * The glyph's advance height.
  * @type {number}
  */
  get advanceHeight() {
    if (this._font._variationProcessor && this._font.vmtx && this._font.VVAR) {
      let { advance } = this._getTableMetrics(this._font.vmtx);
      return advance + this._font._variationProcessor.getAdvanceAdjustment(this.id, this._font.VVAR);
    }
    return this._getMetrics().advanceHeight;
  }
  get ligatureCaretPositions() {
  }
  _getName() {
    let { post } = this._font;
    if (!post) return null;
    switch (post.version) {
      case 1:
        return StandardNames_default[this.id];
      case 2:
        let id = post.glyphNameIndex[this.id];
        if (id < StandardNames_default.length) return StandardNames_default[id];
        return post.names[id - StandardNames_default.length];
      case 2.5:
        return StandardNames_default[this.id + post.offsets[this.id]];
      case 4:
        return String.fromCharCode(post.map[this.id]);
    }
  }
  /**
  * The glyph's name
  * @type {string}
  */
  get name() {
    return this._getName();
  }
  /**
  * Renders the glyph to the given graphics context, at the specified font size.
  * @param {CanvasRenderingContext2d} ctx
  * @param {number} size
  */
  render(ctx, size) {
    ctx.save();
    let scale = 1 / this._font.head.unitsPerEm * size;
    ctx.scale(scale, scale);
    this.path.toFunction()(ctx);
    ctx.fill();
    ctx.restore();
  }
};
cache(Glyph, {
  cbox: "once",
  bbox: "once",
  path: "once",
  advanceWidth: "once",
  advanceHeight: "once",
  name: "once"
});
var GlyfHeader = new Struct({
  numberOfContours: int16,
  xMin: int16,
  yMin: int16,
  xMax: int16,
  yMax: int16
});
var ON_CURVE$1 = 1;
var X_SHORT_VECTOR$1 = 2;
var Y_SHORT_VECTOR$1 = 4;
var REPEAT$1 = 8;
var SAME_X$1 = 16;
var SAME_Y$1 = 32;
var ARG_1_AND_2_ARE_WORDS = 1;
var WE_HAVE_A_SCALE = 8;
var MORE_COMPONENTS = 32;
var WE_HAVE_AN_X_AND_Y_SCALE = 64;
var WE_HAVE_A_TWO_BY_TWO = 128;
var WE_HAVE_INSTRUCTIONS = 256;
var Point$1 = class Point$12 {
  constructor(onCurve, endContour, x = 0, y = 0) {
    this.onCurve = onCurve;
    this.endContour = endContour;
    this.x = x;
    this.y = y;
  }
  copy() {
    return new Point$12(this.onCurve, this.endContour, this.x, this.y);
  }
};
var Component = class {
  constructor(glyphID, dx, dy) {
    this.glyphID = glyphID;
    this.dx = dx;
    this.dy = dy;
    this.pos = 0;
    this.scaleX = this.scaleY = 1;
    this.scale01 = this.scale10 = 0;
  }
};
var TTFGlyph = class extends Glyph {
  type = "TTF";
  _getCBox(internal) {
    if (this._font._variationProcessor && !internal) return this.path.cbox;
    let glyfPos = this._font.loca.offsets[this.id];
    if (glyfPos === this._font.loca.offsets[this.id + 1]) return Object.freeze(new BBox(0, 0, 0, 0));
    let stream = this._font._getTableStream("glyf");
    stream.pos += glyfPos;
    let glyph = GlyfHeader.decode(stream);
    let cbox = new BBox(glyph.xMin, glyph.yMin, glyph.xMax, glyph.yMax);
    return Object.freeze(cbox);
  }
  _parseGlyphCoord(stream, prev, short, same) {
    if (short) {
      var val = stream.readUInt8();
      if (!same) val = -val;
      val += prev;
    } else if (same) var val = prev;
    else var val = prev + stream.readInt16BE();
    return val;
  }
  _decode() {
    let glyfPos = this._font.loca.offsets[this.id];
    if (glyfPos === this._font.loca.offsets[this.id + 1]) {
      if (!this._font._variationProcessor) return null;
      let glyph2 = {
        numberOfContours: 0,
        xMin: 0,
        yMin: 0,
        xMax: 0,
        yMax: 0
      };
      this._applyVariation(glyph2);
      return glyph2;
    }
    let stream = this._font._getTableStream("glyf");
    stream.pos += glyfPos;
    let startPos = stream.pos;
    let glyph = GlyfHeader.decode(stream);
    if (glyph.numberOfContours > 0) this._decodeSimple(glyph, stream);
    else if (glyph.numberOfContours < 0) this._decodeComposite(glyph, stream, startPos);
    else if (this._font._variationProcessor) this._applyVariation(glyph);
    return glyph;
  }
  _decodeSimple(glyph, stream) {
    glyph.points = [];
    let endPtsOfContours = new ArrayT(uint16, glyph.numberOfContours).decode(stream);
    glyph.instructions = new ArrayT(uint8, uint16).decode(stream);
    let flags = [];
    let numCoords = endPtsOfContours[endPtsOfContours.length - 1] + 1;
    while (flags.length < numCoords) {
      var flag = stream.readUInt8();
      flags.push(flag);
      if (flag & REPEAT$1) {
        let count = stream.readUInt8();
        for (let j = 0; j < count; j++) flags.push(flag);
      }
    }
    for (var i = 0; i < flags.length; i++) {
      var flag = flags[i];
      let point = new Point$1(!!(flag & ON_CURVE$1), endPtsOfContours.indexOf(i) >= 0, 0, 0);
      glyph.points.push(point);
    }
    let px = 0;
    for (var i = 0; i < flags.length; i++) {
      var flag = flags[i];
      glyph.points[i].x = px = this._parseGlyphCoord(stream, px, flag & X_SHORT_VECTOR$1, flag & SAME_X$1);
    }
    let py = 0;
    for (var i = 0; i < flags.length; i++) {
      var flag = flags[i];
      glyph.points[i].y = py = this._parseGlyphCoord(stream, py, flag & Y_SHORT_VECTOR$1, flag & SAME_Y$1);
    }
    if (this._font._variationProcessor) this._applyVariation(glyph);
  }
  _decodeComposite(glyph, stream, offset = 0) {
    glyph.components = [];
    let haveInstructions = false;
    let flags = MORE_COMPONENTS;
    while (flags & MORE_COMPONENTS) {
      flags = stream.readUInt16BE();
      let gPos = stream.pos - offset;
      let glyphID = stream.readUInt16BE();
      if (!haveInstructions) haveInstructions = (flags & WE_HAVE_INSTRUCTIONS) !== 0;
      if (flags & ARG_1_AND_2_ARE_WORDS) {
        var dx = stream.readInt16BE();
        var dy = stream.readInt16BE();
      } else {
        var dx = stream.readInt8();
        var dy = stream.readInt8();
      }
      var component = new Component(glyphID, dx, dy);
      component.pos = gPos;
      if (flags & WE_HAVE_A_SCALE) component.scaleX = component.scaleY = (stream.readUInt8() << 24 | stream.readUInt8() << 16) / 1073741824;
      else if (flags & WE_HAVE_AN_X_AND_Y_SCALE) {
        component.scaleX = (stream.readUInt8() << 24 | stream.readUInt8() << 16) / 1073741824;
        component.scaleY = (stream.readUInt8() << 24 | stream.readUInt8() << 16) / 1073741824;
      } else if (flags & WE_HAVE_A_TWO_BY_TWO) {
        component.scaleX = (stream.readUInt8() << 24 | stream.readUInt8() << 16) / 1073741824;
        component.scale01 = (stream.readUInt8() << 24 | stream.readUInt8() << 16) / 1073741824;
        component.scale10 = (stream.readUInt8() << 24 | stream.readUInt8() << 16) / 1073741824;
        component.scaleY = (stream.readUInt8() << 24 | stream.readUInt8() << 16) / 1073741824;
      }
      glyph.components.push(component);
    }
    if (this._font._variationProcessor) this._applyVariation(glyph);
    return haveInstructions;
  }
  _applyVariation(glyph) {
    if (glyph.numberOfContours > 0) {
      let points = glyph.points.slice();
      points.push(...this._getPhantomPoints(glyph));
      this._font._variationProcessor.transformPoints(this.id, points);
      glyph.phantomPoints = points.slice(-4);
      for (let point of glyph.points) {
        point.x = Math.round(point.x);
        point.y = Math.round(point.y);
      }
    } else if (glyph.numberOfContours < 0) {
      let points = [];
      for (let j = 0; j < glyph.components.length; j++) {
        var component = glyph.components[j];
        points.push(new Point$1(true, true, component.dx, component.dy));
      }
      points.push(...this._getPhantomPoints(glyph));
      this._font._variationProcessor.transformPoints(this.id, points);
      glyph.phantomPoints = points.splice(-4, 4);
      for (let i = 0; i < points.length; i++) {
        let point = points[i];
        glyph.components[i].dx = Math.round(point.x);
        glyph.components[i].dy = Math.round(point.y);
      }
    } else {
      let points = this._getPhantomPoints(glyph);
      this._font._variationProcessor.transformPoints(this.id, points);
      glyph.phantomPoints = points;
    }
  }
  _getPhantomPoints(glyph) {
    let cbox = this._getCBox(true);
    if (this._metrics == null) this._metrics = Glyph.prototype._getMetrics.call(this, cbox);
    if (!this._defaultMetrics) this._defaultMetrics = Object.assign({}, this._metrics);
    let { advanceWidth, advanceHeight, leftBearing, topBearing } = this._defaultMetrics;
    return [
      new Point$1(false, true, glyph.xMin - leftBearing, 0),
      new Point$1(false, true, glyph.xMin - leftBearing + advanceWidth, 0),
      new Point$1(false, true, 0, glyph.yMax + topBearing),
      new Point$1(false, true, 0, glyph.yMax + topBearing - advanceHeight)
    ];
  }
  _getContours() {
    let glyph = this._decode();
    if (!glyph) return [];
    let points = [];
    if (glyph.numberOfContours < 0) for (let component of glyph.components) {
      let contours2 = this._font.getGlyph(component.glyphID)._getContours();
      for (let i = 0; i < contours2.length; i++) {
        let contour = contours2[i];
        for (let j = 0; j < contour.length; j++) {
          let point2 = contour[j];
          let x = point2.x * component.scaleX + point2.y * component.scale10 + component.dx;
          let y = point2.y * component.scaleY + point2.x * component.scale01 + component.dy;
          points.push(new Point$1(point2.onCurve, point2.endContour, x, y));
        }
      }
    }
    else points = glyph.points || [];
    if (glyph.phantomPoints && !this._font.directory.tables.HVAR) {
      let [left, right, top, bottom] = glyph.phantomPoints;
      this._metrics.advanceWidth = Math.round(right.x - left.x);
      this._metrics.advanceHeight = Math.round(top.y - bottom.y);
      this._metrics.leftBearing = Math.round(glyph.xMin - left.x);
      this._metrics.topBearing = Math.round(top.y - glyph.yMax);
    }
    let contours = [];
    let cur = [];
    for (let k = 0; k < points.length; k++) {
      var point = points[k];
      cur.push(point);
      if (point.endContour) {
        contours.push(cur);
        cur = [];
      }
    }
    return contours;
  }
  _getMetrics() {
    if (this._metrics) return this._metrics;
    let cbox = this._getCBox(true);
    super._getMetrics(cbox);
    if (this._font._variationProcessor && !this._font.HVAR) this.path;
    return this._metrics;
  }
  _getPath() {
    let contours = this._getContours();
    let path = new Path();
    for (let i = 0; i < contours.length; i++) {
      let contour = contours[i];
      let firstPt = contour[0];
      let lastPt = contour[contour.length - 1];
      let start = 0;
      if (firstPt.onCurve) {
        var curvePt = null;
        start = 1;
      } else {
        if (lastPt.onCurve) firstPt = lastPt;
        else firstPt = new Point$1(true, false, (firstPt.x + lastPt.x) / 2, (firstPt.y + lastPt.y) / 2);
        var curvePt = firstPt;
      }
      path.moveTo(firstPt.x, firstPt.y);
      for (let j = start; j < contour.length; j++) {
        let pt = contour[j];
        let prevPt = j === 0 ? firstPt : contour[j - 1];
        if (prevPt.onCurve && pt.onCurve) path.lineTo(pt.x, pt.y);
        else if (prevPt.onCurve && !pt.onCurve) var curvePt = pt;
        else if (!prevPt.onCurve && !pt.onCurve) {
          let midX = (prevPt.x + pt.x) / 2;
          let midY = (prevPt.y + pt.y) / 2;
          path.quadraticCurveTo(prevPt.x, prevPt.y, midX, midY);
          var curvePt = pt;
        } else if (!prevPt.onCurve && pt.onCurve) {
          path.quadraticCurveTo(curvePt.x, curvePt.y, pt.x, pt.y);
          var curvePt = null;
        } else throw new Error("Unknown TTF path state");
      }
      if (curvePt) path.quadraticCurveTo(curvePt.x, curvePt.y, firstPt.x, firstPt.y);
      path.closePath();
    }
    return path;
  }
};
var CFFGlyph = class extends Glyph {
  type = "CFF";
  _getName() {
    if (this._font.CFF2) return super._getName();
    return this._font["CFF "].getGlyphName(this.id);
  }
  bias(s) {
    if (s.length < 1240) return 107;
    else if (s.length < 33900) return 1131;
    else return 32768;
  }
  _getPath() {
    let cff = this._font.CFF2 || this._font["CFF "];
    let { stream } = cff;
    let str = cff.topDict.CharStrings[this.id];
    let end = str.offset + str.length;
    stream.pos = str.offset;
    let path = new Path();
    let stack = [];
    let trans = [];
    let width = null;
    let nStems = 0;
    let x = 0, y = 0;
    let usedGsubrs;
    let usedSubrs;
    let open2 = false;
    this._usedGsubrs = usedGsubrs = {};
    this._usedSubrs = usedSubrs = {};
    let gsubrs = cff.globalSubrIndex || [];
    let gsubrsBias = this.bias(gsubrs);
    let privateDict = cff.privateDictForGlyph(this.id) || {};
    let subrs = privateDict.Subrs || [];
    let subrsBias = this.bias(subrs);
    let vstore = cff.topDict.vstore && cff.topDict.vstore.itemVariationStore;
    let vsindex = privateDict.vsindex;
    let variationProcessor = this._font._variationProcessor;
    function checkWidth() {
      if (width == null) width = stack.shift() + privateDict.nominalWidthX;
    }
    function parseStems() {
      if (stack.length % 2 !== 0) checkWidth();
      nStems += stack.length >> 1;
      return stack.length = 0;
    }
    function moveTo(x2, y2) {
      if (open2) path.closePath();
      path.moveTo(x2, y2);
      open2 = true;
    }
    let parse = function(depth) {
      if (depth > 10) throw new Error("CFF subroutine nesting too deep");
      while (stream.pos < end) {
        let op = stream.readUInt8();
        if (op < 32) {
          let index, subr, phase;
          let a, b, idx;
          let c1x, c1y, c2x, c2y, c3x, c3y;
          let c4x, c4y, c5x, c5y, c6x, c6y;
          let pts;
          switch (op) {
            case 1:
            case 3:
            case 18:
            case 23:
              parseStems();
              break;
            case 4:
              if (stack.length > 1) checkWidth();
              y += stack.shift();
              moveTo(x, y);
              break;
            case 5:
              while (stack.length >= 2) {
                x += stack.shift();
                y += stack.shift();
                path.lineTo(x, y);
              }
              break;
            case 6:
            case 7:
              phase = op === 6;
              while (stack.length >= 1) {
                if (phase) x += stack.shift();
                else y += stack.shift();
                path.lineTo(x, y);
                phase = !phase;
              }
              break;
            case 8:
              while (stack.length > 0) {
                c1x = x + stack.shift();
                c1y = y + stack.shift();
                c2x = c1x + stack.shift();
                c2y = c1y + stack.shift();
                x = c2x + stack.shift();
                y = c2y + stack.shift();
                path.bezierCurveTo(c1x, c1y, c2x, c2y, x, y);
              }
              break;
            case 10:
              index = stack.pop() + subrsBias;
              subr = subrs[index];
              if (subr) {
                usedSubrs[index] = true;
                let p = stream.pos;
                let e = end;
                stream.pos = subr.offset;
                end = subr.offset + subr.length;
                parse(depth + 1);
                stream.pos = p;
                end = e;
              }
              break;
            case 11:
              if (cff.version >= 2) break;
              return;
            case 14:
              if (cff.version >= 2) break;
              if (stack.length > 0) checkWidth();
              if (open2) {
                path.closePath();
                open2 = false;
              }
              break;
            case 15:
              if (cff.version < 2) throw new Error("vsindex operator not supported in CFF v1");
              vsindex = stack.pop();
              break;
            case 16: {
              if (cff.version < 2) throw new Error("blend operator not supported in CFF v1");
              if (!variationProcessor) throw new Error("blend operator in non-variation font");
              let blendVector = variationProcessor.getBlendVector(vstore, vsindex);
              let numBlends = stack.pop();
              let numOperands = numBlends * blendVector.length;
              let delta = stack.length - numOperands;
              let base = delta - numBlends;
              for (let i = 0; i < numBlends; i++) {
                let sum = stack[base + i];
                for (let j = 0; j < blendVector.length; j++) sum += blendVector[j] * stack[delta++];
                stack[base + i] = sum;
              }
              while (numOperands--) stack.pop();
              break;
            }
            case 19:
            case 20:
              parseStems();
              stream.pos += nStems + 7 >> 3;
              break;
            case 21:
              if (stack.length > 2) checkWidth();
              x += stack.shift();
              y += stack.shift();
              moveTo(x, y);
              break;
            case 22:
              if (stack.length > 1) checkWidth();
              x += stack.shift();
              moveTo(x, y);
              break;
            case 24:
              while (stack.length >= 8) {
                c1x = x + stack.shift();
                c1y = y + stack.shift();
                c2x = c1x + stack.shift();
                c2y = c1y + stack.shift();
                x = c2x + stack.shift();
                y = c2y + stack.shift();
                path.bezierCurveTo(c1x, c1y, c2x, c2y, x, y);
              }
              x += stack.shift();
              y += stack.shift();
              path.lineTo(x, y);
              break;
            case 25:
              while (stack.length >= 8) {
                x += stack.shift();
                y += stack.shift();
                path.lineTo(x, y);
              }
              c1x = x + stack.shift();
              c1y = y + stack.shift();
              c2x = c1x + stack.shift();
              c2y = c1y + stack.shift();
              x = c2x + stack.shift();
              y = c2y + stack.shift();
              path.bezierCurveTo(c1x, c1y, c2x, c2y, x, y);
              break;
            case 26:
              if (stack.length % 2) x += stack.shift();
              while (stack.length >= 4) {
                c1x = x;
                c1y = y + stack.shift();
                c2x = c1x + stack.shift();
                c2y = c1y + stack.shift();
                x = c2x;
                y = c2y + stack.shift();
                path.bezierCurveTo(c1x, c1y, c2x, c2y, x, y);
              }
              break;
            case 27:
              if (stack.length % 2) y += stack.shift();
              while (stack.length >= 4) {
                c1x = x + stack.shift();
                c1y = y;
                c2x = c1x + stack.shift();
                c2y = c1y + stack.shift();
                x = c2x + stack.shift();
                y = c2y;
                path.bezierCurveTo(c1x, c1y, c2x, c2y, x, y);
              }
              break;
            case 28:
              stack.push(stream.readInt16BE());
              break;
            case 29:
              index = stack.pop() + gsubrsBias;
              subr = gsubrs[index];
              if (subr) {
                usedGsubrs[index] = true;
                let p = stream.pos;
                let e = end;
                stream.pos = subr.offset;
                end = subr.offset + subr.length;
                parse(depth + 1);
                stream.pos = p;
                end = e;
              }
              break;
            case 30:
            case 31:
              phase = op === 31;
              while (stack.length >= 4) {
                if (phase) {
                  c1x = x + stack.shift();
                  c1y = y;
                  c2x = c1x + stack.shift();
                  c2y = c1y + stack.shift();
                  y = c2y + stack.shift();
                  x = c2x + (stack.length === 1 ? stack.shift() : 0);
                } else {
                  c1x = x;
                  c1y = y + stack.shift();
                  c2x = c1x + stack.shift();
                  c2y = c1y + stack.shift();
                  x = c2x + stack.shift();
                  y = c2y + (stack.length === 1 ? stack.shift() : 0);
                }
                path.bezierCurveTo(c1x, c1y, c2x, c2y, x, y);
                phase = !phase;
              }
              break;
            case 12:
              op = stream.readUInt8();
              switch (op) {
                case 3:
                  a = stack.pop();
                  b = stack.pop();
                  stack.push(a && b ? 1 : 0);
                  break;
                case 4:
                  a = stack.pop();
                  b = stack.pop();
                  stack.push(a || b ? 1 : 0);
                  break;
                case 5:
                  a = stack.pop();
                  stack.push(a ? 0 : 1);
                  break;
                case 9:
                  a = stack.pop();
                  stack.push(Math.abs(a));
                  break;
                case 10:
                  a = stack.pop();
                  b = stack.pop();
                  stack.push(a + b);
                  break;
                case 11:
                  b = stack.pop();
                  a = stack.pop();
                  stack.push(a - b);
                  break;
                case 12:
                  b = stack.pop();
                  a = stack.pop();
                  stack.push(a / b);
                  break;
                case 14:
                  a = stack.pop();
                  stack.push(-a);
                  break;
                case 15:
                  a = stack.pop();
                  b = stack.pop();
                  stack.push(a === b ? 1 : 0);
                  break;
                case 18:
                  stack.pop();
                  break;
                case 20:
                  idx = stack.pop();
                  trans[idx] = stack.pop();
                  break;
                case 21:
                  idx = stack.pop();
                  stack.push(trans[idx] || 0);
                  break;
                case 22:
                  let v2 = stack.pop();
                  let v1 = stack.pop();
                  let s2 = stack.pop();
                  let s1 = stack.pop();
                  stack.push(v1 <= v2 ? s1 : s2);
                  break;
                case 23:
                  stack.push(Math.random());
                  break;
                case 24:
                  a = stack.pop();
                  b = stack.pop();
                  stack.push(a * b);
                  break;
                case 26:
                  a = stack.pop();
                  stack.push(Math.sqrt(a));
                  break;
                case 27:
                  a = stack.pop();
                  stack.push(a, a);
                  break;
                case 28:
                  b = stack.pop();
                  a = stack.pop();
                  stack.push(b, a);
                  break;
                case 29:
                  idx = stack.pop();
                  if (idx < 0) idx = 0;
                  else if (idx > stack.length - 1) idx = stack.length - 1;
                  stack.push(stack[stack.length - 1 - idx]);
                  break;
                case 30:
                  let j = stack.pop();
                  let n2 = Math.min(stack.pop(), stack.length);
                  if (n2 > 0) {
                    let top = stack.splice(stack.length - n2, n2);
                    let shift = (j % n2 + n2) % n2;
                    stack.push(...top.slice(n2 - shift), ...top.slice(0, n2 - shift));
                  }
                  break;
                case 34:
                  c1x = x + stack.shift();
                  c1y = y;
                  c2x = c1x + stack.shift();
                  c2y = c1y + stack.shift();
                  c3x = c2x + stack.shift();
                  c3y = c2y;
                  c4x = c3x + stack.shift();
                  c4y = c3y;
                  c5x = c4x + stack.shift();
                  c5y = y;
                  c6x = c5x + stack.shift();
                  c6y = c5y;
                  x = c6x;
                  y = c6y;
                  path.bezierCurveTo(c1x, c1y, c2x, c2y, c3x, c3y);
                  path.bezierCurveTo(c4x, c4y, c5x, c5y, c6x, c6y);
                  break;
                case 35:
                  pts = [];
                  for (let i = 0; i <= 5; i++) {
                    x += stack.shift();
                    y += stack.shift();
                    pts.push(x, y);
                  }
                  path.bezierCurveTo(...pts.slice(0, 6));
                  path.bezierCurveTo(...pts.slice(6));
                  stack.shift();
                  break;
                case 36:
                  c1x = x + stack.shift();
                  c1y = y + stack.shift();
                  c2x = c1x + stack.shift();
                  c2y = c1y + stack.shift();
                  c3x = c2x + stack.shift();
                  c3y = c2y;
                  c4x = c3x + stack.shift();
                  c4y = c3y;
                  c5x = c4x + stack.shift();
                  c5y = c4y + stack.shift();
                  c6x = c5x + stack.shift();
                  c6y = y;
                  x = c6x;
                  y = c6y;
                  path.bezierCurveTo(c1x, c1y, c2x, c2y, c3x, c3y);
                  path.bezierCurveTo(c4x, c4y, c5x, c5y, c6x, c6y);
                  break;
                case 37:
                  let startx = x;
                  let starty = y;
                  pts = [];
                  for (let i = 0; i <= 4; i++) {
                    x += stack.shift();
                    y += stack.shift();
                    pts.push(x, y);
                  }
                  if (Math.abs(x - startx) > Math.abs(y - starty)) {
                    x += stack.shift();
                    y = starty;
                  } else {
                    x = startx;
                    y += stack.shift();
                  }
                  pts.push(x, y);
                  path.bezierCurveTo(...pts.slice(0, 6));
                  path.bezierCurveTo(...pts.slice(6));
                  break;
                default:
                  throw new Error(`Unknown op: 12 ${op}`);
              }
              break;
            default:
              throw new Error(`Unknown op: ${op}`);
          }
        } else if (op < 247) stack.push(op - 139);
        else if (op < 251) {
          var b1 = stream.readUInt8();
          stack.push((op - 247) * 256 + b1 + 108);
        } else if (op < 255) {
          var b1 = stream.readUInt8();
          stack.push(-(op - 251) * 256 - b1 - 108);
        } else stack.push(stream.readInt32BE() / 65536);
      }
    };
    parse(0);
    if (open2) path.closePath();
    return path;
  }
};
var SBIXImage = new Struct({
  originX: uint16,
  originY: uint16,
  type: new StringT(4),
  data: new BufferT((t) => t.parent.buflen - t._currentOffset)
});
var SBIXGlyph = class extends TTFGlyph {
  type = "SBIX";
  /**
  * Returns an object representing a glyph image at the given point size.
  * The object has a data property with a Buffer containing the actual image data,
  * along with the image type, and origin.
  *
  * @param {number} size
  * @return {object}
  */
  getImageForSize(size) {
    for (let i = 0; i < this._font.sbix.imageTables.length; i++) {
      var table = this._font.sbix.imageTables[i];
      if (table.ppem >= size) break;
    }
    let offsets = table.imageOffsets;
    let start = offsets[this.id];
    let end = offsets[this.id + 1];
    if (start === end) return null;
    this._font.stream.pos = start;
    return SBIXImage.decode(this._font.stream, { buflen: end - start });
  }
  render(ctx, size) {
    let img = this.getImageForSize(size);
    if (img != null) {
      let scale = size / this._font.unitsPerEm;
      ctx.image(img.data, {
        height: size,
        x: img.originX,
        y: (this.bbox.minY - img.originY) * scale
      });
    }
    if (this._font.sbix.flags.renderOutlines) super.render(ctx, size);
  }
};
var COLRLayer = class {
  constructor(glyph, color) {
    this.glyph = glyph;
    this.color = color;
  }
};
var COLRGlyph = class extends Glyph {
  type = "COLR";
  _getBBox() {
    let bbox = new BBox();
    for (let i = 0; i < this.layers.length; i++) {
      let b = this.layers[i].glyph.bbox;
      bbox.addPoint(b.minX, b.minY);
      bbox.addPoint(b.maxX, b.maxY);
    }
    return bbox;
  }
  /**
  * Returns an array of objects containing the glyph and color for
  * each layer in the composite color glyph.
  * @type {object[]}
  */
  get layers() {
    let cpal = this._font.CPAL;
    let colr = this._font.COLR;
    let low = 0;
    let high = colr.baseGlyphRecord.length - 1;
    while (low <= high) {
      let mid = low + high >> 1;
      var rec = colr.baseGlyphRecord[mid];
      if (this.id < rec.gid) high = mid - 1;
      else if (this.id > rec.gid) low = mid + 1;
      else {
        var baseLayer = rec;
        break;
      }
    }
    if (baseLayer == null) {
      var g = this._font._getBaseGlyph(this.id);
      var color = {
        red: 0,
        green: 0,
        blue: 0,
        alpha: 255
      };
      return [new COLRLayer(g, color)];
    }
    let layers = [];
    for (let i = baseLayer.firstLayerIndex; i < baseLayer.firstLayerIndex + baseLayer.numLayers; i++) {
      var rec = colr.layerRecords[i];
      var color = cpal.colorRecords[rec.paletteIndex];
      var g = this._font._getBaseGlyph(rec.gid);
      layers.push(new COLRLayer(g, color));
    }
    return layers;
  }
  render(ctx, size) {
    for (let { glyph, color } of this.layers) {
      ctx.fillColor([
        color.red,
        color.green,
        color.blue
      ], color.alpha / 255 * 100);
      glyph.render(ctx, size);
    }
  }
};
var TUPLES_SHARE_POINT_NUMBERS = 32768;
var TUPLE_COUNT_MASK = 4095;
var EMBEDDED_TUPLE_COORD = 32768;
var INTERMEDIATE_TUPLE = 16384;
var PRIVATE_POINT_NUMBERS = 8192;
var TUPLE_INDEX_MASK = 4095;
var POINTS_ARE_WORDS = 128;
var POINT_RUN_COUNT_MASK = 127;
var DELTAS_ARE_ZERO = 128;
var DELTAS_ARE_WORDS = 64;
var DELTA_RUN_COUNT_MASK = 63;
var GlyphVariationProcessor = class {
  constructor(font, coords) {
    this.font = font;
    this.normalizedCoords = this.normalizeCoords(coords);
    this.blendVectors = /* @__PURE__ */ new Map();
  }
  normalizeCoords(coords) {
    let normalized = [];
    for (var i = 0; i < this.font.fvar.axis.length; i++) {
      let axis = this.font.fvar.axis[i];
      if (coords[i] < axis.defaultValue) normalized.push(round16Dot16((coords[i] - axis.defaultValue) / (axis.defaultValue - axis.minValue)));
      else if (coords[i] > axis.defaultValue) normalized.push(round16Dot16((coords[i] - axis.defaultValue) / (axis.maxValue - axis.defaultValue)));
      else normalized.push(0);
    }
    if (this.font.avar) for (var i = 0; i < this.font.avar.segment.length; i++) {
      let segment = this.font.avar.segment[i];
      for (let j = 0; j < segment.correspondence.length; j++) {
        let pair = segment.correspondence[j];
        if (j >= 1 && normalized[i] < pair.fromCoord) {
          let prev = segment.correspondence[j - 1];
          normalized[i] = round16Dot16((normalized[i] - prev.fromCoord) * (pair.toCoord - prev.toCoord) / (pair.fromCoord - prev.fromCoord) + prev.toCoord);
          break;
        }
      }
    }
    return normalized.map((value) => (value * 65536 + 2 >> 2) / 16384);
  }
  transformPoints(gid, glyphPoints) {
    if (!this.font.fvar || !this.font.gvar) return;
    let { gvar: gvar2 } = this.font;
    if (gid >= gvar2.glyphCount) return;
    let offset = gvar2.offsets[gid];
    if (offset === gvar2.offsets[gid + 1]) return;
    let stream = this.font._getTableStream("gvar");
    stream.pos = offset;
    if (stream.pos >= stream.length) return;
    let tupleCount = stream.readUInt16BE();
    let offsetToData = offset + stream.readUInt16BE();
    if (tupleCount & TUPLES_SHARE_POINT_NUMBERS) {
      var here = stream.pos;
      stream.pos = offsetToData;
      var sharedPoints = decodePoints(stream);
      offsetToData = stream.pos;
      stream.pos = here;
    }
    let origPoints = glyphPoints.map((pt) => pt.copy());
    tupleCount &= TUPLE_COUNT_MASK;
    for (let i = 0; i < tupleCount; i++) {
      let tupleDataSize = stream.readUInt16BE();
      let tupleIndex = stream.readUInt16BE();
      if (tupleIndex & EMBEDDED_TUPLE_COORD) {
        var tupleCoords = [];
        for (let a = 0; a < gvar2.axisCount; a++) tupleCoords.push(stream.readInt16BE() / 16384);
      } else {
        if ((tupleIndex & TUPLE_INDEX_MASK) >= gvar2.globalCoordCount) throw new Error("Invalid gvar table");
        var tupleCoords = gvar2.globalCoords[tupleIndex & TUPLE_INDEX_MASK];
      }
      if (tupleIndex & INTERMEDIATE_TUPLE) {
        var startCoords = [];
        for (let a = 0; a < gvar2.axisCount; a++) startCoords.push(stream.readInt16BE() / 16384);
        var endCoords = [];
        for (let a = 0; a < gvar2.axisCount; a++) endCoords.push(stream.readInt16BE() / 16384);
      }
      let factor = this.tupleFactor(tupleIndex, tupleCoords, startCoords, endCoords);
      if (factor === 0) {
        offsetToData += tupleDataSize;
        continue;
      }
      var here = stream.pos;
      stream.pos = offsetToData;
      if (tupleIndex & PRIVATE_POINT_NUMBERS) var points = decodePoints(stream);
      else var points = sharedPoints;
      let nPoints = points.length === 0 ? glyphPoints.length : points.length;
      let xDeltas = decodeDeltas(stream, nPoints);
      let yDeltas = decodeDeltas(stream, nPoints);
      if (points.length === 0) for (let i2 = 0; i2 < glyphPoints.length; i2++) {
        var point = glyphPoints[i2];
        point.x += xDeltas[i2] * factor;
        point.y += yDeltas[i2] * factor;
      }
      else {
        let outPoints = origPoints.map((pt) => pt.copy());
        let hasDelta = glyphPoints.map(() => false);
        for (let i2 = 0; i2 < points.length; i2++) {
          let idx = points[i2];
          if (idx < glyphPoints.length) {
            let point2 = outPoints[idx];
            hasDelta[idx] = true;
            point2.x += xDeltas[i2] * factor;
            point2.y += yDeltas[i2] * factor;
          }
        }
        this.interpolateMissingDeltas(outPoints, origPoints, hasDelta);
        for (let i2 = 0; i2 < glyphPoints.length; i2++) {
          let deltaX = outPoints[i2].x - origPoints[i2].x;
          let deltaY = outPoints[i2].y - origPoints[i2].y;
          glyphPoints[i2].x += deltaX;
          glyphPoints[i2].y += deltaY;
        }
      }
      offsetToData += tupleDataSize;
      stream.pos = here;
    }
  }
  tupleFactor(tupleIndex, tupleCoords, startCoords, endCoords) {
    let normalized = this.normalizedCoords;
    let { gvar: gvar2 } = this.font;
    let factor = 1;
    for (let i = 0; i < gvar2.axisCount; i++) {
      if (tupleCoords[i] === 0) continue;
      if (normalized[i] === 0) return 0;
      if (normalized[i] === tupleCoords[i]) continue;
      if ((tupleIndex & INTERMEDIATE_TUPLE) === 0) {
        if (normalized[i] < Math.min(0, tupleCoords[i]) || normalized[i] > Math.max(0, tupleCoords[i])) return 0;
        factor = factor * normalized[i] / tupleCoords[i];
      } else if (normalized[i] < startCoords[i] || normalized[i] > endCoords[i]) return 0;
      else if (normalized[i] < tupleCoords[i]) factor = factor * (normalized[i] - startCoords[i]) / (tupleCoords[i] - startCoords[i]);
      else factor = factor * (endCoords[i] - normalized[i]) / (endCoords[i] - tupleCoords[i]);
    }
    return factor;
  }
  interpolateMissingDeltas(points, inPoints, hasDelta) {
    if (points.length === 0) return;
    let point = 0;
    while (point < points.length) {
      let firstPoint = point;
      let endPoint = point;
      let pt = points[endPoint];
      while (!pt.endContour) pt = points[++endPoint];
      while (point <= endPoint && !hasDelta[point]) point++;
      if (point > endPoint) continue;
      let firstDelta = point;
      let curDelta = point;
      point++;
      while (point <= endPoint) {
        if (hasDelta[point]) {
          this.deltaInterpolate(curDelta + 1, point - 1, curDelta, point, inPoints, points);
          curDelta = point;
        }
        point++;
      }
      if (curDelta === firstDelta) this.deltaShift(firstPoint, endPoint, curDelta, inPoints, points);
      else {
        this.deltaInterpolate(curDelta + 1, endPoint, curDelta, firstDelta, inPoints, points);
        if (firstDelta > 0) this.deltaInterpolate(firstPoint, firstDelta - 1, curDelta, firstDelta, inPoints, points);
      }
      point = endPoint + 1;
    }
  }
  deltaInterpolate(p1, p2, ref1, ref2, inPoints, outPoints) {
    if (p1 > p2) return;
    let iterable = ["x", "y"];
    for (let i = 0; i < iterable.length; i++) {
      let k = iterable[i];
      if (inPoints[ref1][k] > inPoints[ref2][k]) {
        var p = ref1;
        ref1 = ref2;
        ref2 = p;
      }
      let in1 = inPoints[ref1][k];
      let in2 = inPoints[ref2][k];
      let out1 = outPoints[ref1][k];
      let out2 = outPoints[ref2][k];
      if (in1 !== in2 || out1 === out2) {
        let scale = in1 === in2 ? 0 : (out2 - out1) / (in2 - in1);
        for (let p3 = p1; p3 <= p2; p3++) {
          let out = inPoints[p3][k];
          if (out <= in1) out += out1 - in1;
          else if (out >= in2) out += out2 - in2;
          else out = out1 + (out - in1) * scale;
          outPoints[p3][k] = out;
        }
      }
    }
  }
  deltaShift(p1, p2, ref, inPoints, outPoints) {
    let deltaX = outPoints[ref].x - inPoints[ref].x;
    let deltaY = outPoints[ref].y - inPoints[ref].y;
    if (deltaX === 0 && deltaY === 0) return;
    for (let p = p1; p <= p2; p++) if (p !== ref) {
      outPoints[p].x += deltaX;
      outPoints[p].y += deltaY;
    }
  }
  getAdvanceAdjustment(gid, table) {
    let outerIndex, innerIndex;
    let mapping = table.advanceWidthMapping || table.advanceHeightMapping;
    if (mapping) {
      let idx = Math.min(gid, mapping.mapCount - 1);
      ({ outerIndex, innerIndex } = mapping.mapData[idx]);
    } else {
      outerIndex = 0;
      innerIndex = gid;
    }
    return Math.round(this.getDelta(table.itemVariationStore, outerIndex, innerIndex));
  }
  getDelta(itemStore, outerIndex, innerIndex) {
    if (outerIndex >= itemStore.itemVariationData.length) return 0;
    let varData = itemStore.itemVariationData[outerIndex];
    if (innerIndex >= varData.deltaSets.length) return 0;
    let deltaSet = varData.deltaSets[innerIndex];
    let blendVector = this.getBlendVector(itemStore, outerIndex);
    let netAdjustment = 0;
    for (let master = 0; master < varData.regionIndexCount; master++) netAdjustment += deltaSet.deltas[master] * blendVector[master];
    return netAdjustment;
  }
  getBlendVector(itemStore, outerIndex) {
    let varData = itemStore.itemVariationData[outerIndex];
    if (this.blendVectors.has(varData)) return this.blendVectors.get(varData);
    let normalizedCoords = this.normalizedCoords;
    let blendVector = [];
    for (let master = 0; master < varData.regionIndexCount; master++) {
      let scalar = 1;
      let regionIndex = varData.regionIndexes[master];
      let axes = itemStore.variationRegionList.variationRegions[regionIndex];
      for (let j = 0; j < axes.length; j++) {
        let axis = axes[j];
        let axisScalar;
        if (axis.startCoord > axis.peakCoord || axis.peakCoord > axis.endCoord) axisScalar = 1;
        else if (axis.startCoord < 0 && axis.endCoord > 0 && axis.peakCoord !== 0) axisScalar = 1;
        else if (axis.peakCoord === 0) axisScalar = 1;
        else if (normalizedCoords[j] < axis.startCoord || normalizedCoords[j] > axis.endCoord) axisScalar = 0;
        else if (normalizedCoords[j] === axis.peakCoord) axisScalar = 1;
        else if (normalizedCoords[j] < axis.peakCoord) axisScalar = (normalizedCoords[j] - axis.startCoord + Number.EPSILON) / (axis.peakCoord - axis.startCoord + Number.EPSILON);
        else axisScalar = (axis.endCoord - normalizedCoords[j] + Number.EPSILON) / (axis.endCoord - axis.peakCoord + Number.EPSILON);
        scalar *= axisScalar;
      }
      blendVector[master] = scalar;
    }
    this.blendVectors.set(varData, blendVector);
    return blendVector;
  }
};
function decodePoints(stream) {
  let count = stream.readUInt8();
  if (count & POINTS_ARE_WORDS) count = (count & POINT_RUN_COUNT_MASK) << 8 | stream.readUInt8();
  let points = new Uint16Array(count);
  let i = 0;
  let point = 0;
  while (i < count) {
    let run = stream.readUInt8();
    let runCount = (run & POINT_RUN_COUNT_MASK) + 1;
    let fn = run & POINTS_ARE_WORDS ? stream.readUInt16BE : stream.readUInt8;
    for (let j = 0; j < runCount && i < count; j++) {
      point += fn.call(stream);
      points[i++] = point;
    }
  }
  return points;
}
function decodeDeltas(stream, count) {
  let i = 0;
  let deltas = new Int16Array(count);
  while (i < count) {
    let run = stream.readUInt8();
    let runCount = (run & DELTA_RUN_COUNT_MASK) + 1;
    if (run & DELTAS_ARE_ZERO) i += runCount;
    else {
      let fn = run & DELTAS_ARE_WORDS ? stream.readInt16BE : stream.readInt8;
      for (let j = 0; j < runCount && i < count; j++) deltas[i++] = fn.call(stream);
    }
  }
  return deltas;
}
function round16Dot16(value) {
  return Math.sign(value) * Math.round(Math.abs(value) * 65536) / 65536;
}
Promise.resolve();
var Subset = class {
  constructor(font) {
    this.font = font;
    this.glyphs = [];
    this.mapping = {};
    this.includeGlyph(0);
  }
  includeGlyph(glyph) {
    if (typeof glyph === "object") glyph = glyph.id;
    if (this.mapping[glyph] == null) {
      this.glyphs.push(glyph);
      this.mapping[glyph] = this.glyphs.length - 1;
    }
    return this.mapping[glyph];
  }
};
var ON_CURVE = 1;
var X_SHORT_VECTOR = 2;
var Y_SHORT_VECTOR = 4;
var REPEAT = 8;
var SAME_X = 16;
var SAME_Y = 32;
var Point = class {
  static size(val) {
    return val >= 0 && val <= 255 ? 1 : 2;
  }
  static encode(stream, value) {
    if (value >= 0 && value <= 255) stream.writeUInt8(value);
    else stream.writeInt16BE(value);
  }
};
var Glyf = new Struct({
  numberOfContours: int16,
  xMin: int16,
  yMin: int16,
  xMax: int16,
  yMax: int16,
  endPtsOfContours: new ArrayT(uint16, "numberOfContours"),
  instructions: new ArrayT(uint8, uint16),
  flags: new ArrayT(uint8, 0),
  xPoints: new ArrayT(Point, 0),
  yPoints: new ArrayT(Point, 0)
});
var TTFGlyphEncoder = class {
  encodeSimple(path, instructions = []) {
    let endPtsOfContours = [];
    let xPoints = [];
    let yPoints = [];
    let flags = [];
    let same = 0;
    let lastX = 0, lastY = 0, lastFlag = 0;
    let pointCount = 0;
    for (let i = 0; i < path.commands.length; i++) {
      let c = path.commands[i];
      for (let j = 0; j < c.args.length; j += 2) {
        let x = c.args[j];
        let y = c.args[j + 1];
        let flag = 0;
        if (c.command === "quadraticCurveTo" && j === 2) {
          let next = path.commands[i + 1];
          if (next && next.command === "quadraticCurveTo") {
            let midX = (lastX + next.args[0]) / 2;
            let midY = (lastY + next.args[1]) / 2;
            if (x === midX && y === midY) continue;
          }
        }
        if (!(c.command === "quadraticCurveTo" && j === 0)) flag |= ON_CURVE;
        flag = this._encodePoint(x, lastX, xPoints, flag, X_SHORT_VECTOR, SAME_X);
        flag = this._encodePoint(y, lastY, yPoints, flag, Y_SHORT_VECTOR, SAME_Y);
        if (flag === lastFlag && same < 255) {
          flags[flags.length - 1] |= REPEAT;
          same++;
        } else {
          if (same > 0) {
            flags.push(same);
            same = 0;
          }
          flags.push(flag);
          lastFlag = flag;
        }
        lastX = x;
        lastY = y;
        pointCount++;
      }
      if (c.command === "closePath") endPtsOfContours.push(pointCount - 1);
    }
    if (same > 0) flags.push(same);
    if (path.commands.length > 1 && path.commands[path.commands.length - 1].command !== "closePath") endPtsOfContours.push(pointCount - 1);
    let bbox = path.cbox;
    let glyf = {
      numberOfContours: endPtsOfContours.length,
      xMin: bbox.minX,
      yMin: bbox.minY,
      xMax: bbox.maxX,
      yMax: bbox.maxY,
      endPtsOfContours,
      instructions,
      flags,
      xPoints,
      yPoints
    };
    let size = Glyf.size(glyf);
    let tail = 4 - size % 4;
    let stream = new EncodeStream(new Uint8Array(size + tail));
    Glyf.encode(stream, glyf);
    if (tail !== 0) stream.fill(0, tail);
    return stream.buffer;
  }
  _encodePoint(value, last, points, flag, shortFlag, sameFlag) {
    let diff = value - last;
    if (value === last) flag |= sameFlag;
    else {
      if (-255 <= diff && diff <= 255) {
        flag |= shortFlag;
        if (diff < 0) diff = -diff;
        else flag |= sameFlag;
      }
      points.push(diff);
    }
    return flag;
  }
};
var TTFSubset = class extends Subset {
  constructor(font) {
    super(font);
    this.glyphEncoder = new TTFGlyphEncoder();
  }
  _addGlyph(gid) {
    let glyph = this.font.getGlyph(gid);
    let glyf = glyph._decode();
    let curOffset = this.font.loca.offsets[gid];
    let nextOffset = this.font.loca.offsets[gid + 1];
    let stream = this.font._getTableStream("glyf");
    stream.pos += curOffset;
    let buffer = stream.readBuffer(nextOffset - curOffset);
    let bearing = glyph._getMetrics().leftBearing;
    if (glyf && this.font._variationProcessor) {
      let { path } = glyph;
      if (glyf.numberOfContours === 0) {
        buffer = /* @__PURE__ */ new Uint8Array(0);
        bearing = glyph._getMetrics().leftBearing;
      } else {
        buffer = this.glyphEncoder.encodeSimple(path, glyf.instructions);
        bearing = path.cbox.minX;
      }
    } else if (glyf && glyf.numberOfContours < 0) {
      buffer = new Uint8Array(buffer);
      let view = new DataView(buffer.buffer);
      for (let component of glyf.components) {
        gid = this.includeGlyph(component.glyphID);
        view.setUint16(component.pos, gid);
      }
    }
    this.glyf.push(buffer);
    this.loca.offsets.push(this.offset);
    this.hmtx.metrics.push({
      advance: glyph.advanceWidth,
      bearing
    });
    this.offset += buffer.length;
    return this.glyf.length - 1;
  }
  encode() {
    this.glyf = [];
    this.offset = 0;
    this.loca = {
      offsets: [],
      version: this.font.loca.version
    };
    this.hmtx = {
      metrics: [],
      bearings: []
    };
    let i = 0;
    while (i < this.glyphs.length) this._addGlyph(this.glyphs[i++]);
    let maxp = { ...this.font.maxp };
    maxp.numGlyphs = this.glyf.length;
    this.loca.offsets.push(this.offset);
    let head = { ...this.font.head };
    head.indexToLocFormat = this.loca.version;
    let hhea = { ...this.font.hhea };
    hhea.numberOfMetrics = this.hmtx.metrics.length;
    return Directory.toBuffer({ tables: {
      head,
      hhea,
      loca: this.loca,
      maxp,
      "cvt ": this.font["cvt "],
      prep: this.font.prep,
      glyf: this.glyf,
      hmtx: this.hmtx,
      fpgm: this.font.fpgm
    } });
  }
};
var CFFSubset = class extends Subset {
  constructor(font) {
    super(font);
    this.cff = this.font["CFF "];
    if (!this.cff) throw new Error("Not a CFF Font");
  }
  subsetCharstrings() {
    this.charstrings = [];
    let gsubrs = {};
    for (let gid of this.glyphs) {
      this.charstrings.push(this.cff.getCharString(gid));
      let glyph = this.font.getGlyph(gid);
      glyph.path;
      for (let subr in glyph._usedGsubrs) gsubrs[subr] = true;
    }
    this.gsubrs = this.subsetSubrs(this.cff.globalSubrIndex, gsubrs);
  }
  subsetSubrs(subrs, used) {
    let res = [];
    for (let i = 0; i < subrs.length; i++) {
      let subr = subrs[i];
      if (used[i]) {
        this.cff.stream.pos = subr.offset;
        res.push(this.cff.stream.readBuffer(subr.length));
      } else res.push(new Uint8Array([11]));
    }
    return res;
  }
  subsetFontdict(topDict) {
    topDict.FDArray = [];
    topDict.FDSelect = {
      version: 0,
      fds: []
    };
    let used_fds = {};
    let used_subrs = [];
    let fd_select = {};
    for (let gid of this.glyphs) {
      let fd = this.cff.fdForGlyph(gid);
      if (fd == null) continue;
      if (!used_fds[fd]) {
        topDict.FDArray.push(Object.assign({}, this.cff.topDict.FDArray[fd]));
        used_subrs.push({});
        fd_select[fd] = topDict.FDArray.length - 1;
      }
      used_fds[fd] = true;
      topDict.FDSelect.fds.push(fd_select[fd]);
      let glyph = this.font.getGlyph(gid);
      glyph.path;
      for (let subr in glyph._usedSubrs) used_subrs[fd_select[fd]][subr] = true;
    }
    for (let i = 0; i < topDict.FDArray.length; i++) {
      let dict = topDict.FDArray[i];
      delete dict.FontName;
      if (dict.Private && dict.Private.Subrs) {
        dict.Private = Object.assign({}, dict.Private);
        dict.Private.Subrs = this.subsetSubrs(dict.Private.Subrs, used_subrs[i]);
      }
    }
  }
  createCIDFontdict(topDict) {
    let used_subrs = {};
    for (let gid of this.glyphs) {
      let glyph = this.font.getGlyph(gid);
      glyph.path;
      for (let subr in glyph._usedSubrs) used_subrs[subr] = true;
    }
    let privateDict = Object.assign({}, this.cff.topDict.Private);
    if (this.cff.topDict.Private && this.cff.topDict.Private.Subrs) privateDict.Subrs = this.subsetSubrs(this.cff.topDict.Private.Subrs, used_subrs);
    topDict.FDArray = [{ Private: privateDict }];
    return topDict.FDSelect = {
      version: 3,
      nRanges: 1,
      ranges: [{
        first: 0,
        fd: 0
      }],
      sentinel: this.charstrings.length
    };
  }
  addString(string) {
    if (!string) return null;
    if (!this.strings) this.strings = [];
    this.strings.push(string);
    return CFFStandardStrings_default.length + this.strings.length - 1;
  }
  encode() {
    this.subsetCharstrings();
    let charset = {
      version: this.charstrings.length > 255 ? 2 : 1,
      ranges: [{
        first: 1,
        nLeft: this.charstrings.length - 2
      }]
    };
    let topDict = Object.assign({}, this.cff.topDict);
    topDict.Private = null;
    topDict.charset = charset;
    topDict.Encoding = null;
    topDict.CharStrings = this.charstrings;
    for (let key of [
      "version",
      "Notice",
      "Copyright",
      "FullName",
      "FamilyName",
      "Weight",
      "PostScript",
      "BaseFontName",
      "FontName"
    ]) topDict[key] = this.addString(this.cff.string(topDict[key]));
    topDict.ROS = [
      this.addString("Adobe"),
      this.addString("Identity"),
      0
    ];
    topDict.CIDCount = this.charstrings.length;
    if (this.cff.isCIDFont) this.subsetFontdict(topDict);
    else this.createCIDFontdict(topDict);
    let top = {
      version: 1,
      hdrSize: this.cff.hdrSize,
      offSize: 4,
      header: this.cff.header,
      nameIndex: [this.cff.postscriptName],
      topDictIndex: [topDict],
      stringIndex: this.strings,
      globalSubrIndex: this.gsubrs
    };
    return CFFTop.toBuffer(top);
  }
};
var TTFFont = class {
  type = "TTF";
  static probe(buffer) {
    let format = asciiDecoder.decode(buffer.slice(0, 4));
    return format === "true" || format === "OTTO" || format === String.fromCharCode(0, 1, 0, 0);
  }
  constructor(stream, variationCoords = null) {
    this.defaultLanguage = null;
    this.stream = stream;
    this.variationCoords = variationCoords;
    this._directoryPos = this.stream.pos;
    this._tables = {};
    this._glyphs = {};
    this._glyphsByCharacters = {};
    this._decodeDirectory();
    for (let tag in this.directory.tables) {
      let table = this.directory.tables[tag];
      if (tables[tag] && table.length > 0) Object.defineProperty(this, tag, { get: this._getTable.bind(this, table) });
    }
  }
  setDefaultLanguage(lang = null) {
    this.defaultLanguage = lang;
  }
  _getTable(table) {
    if (!(table.tag in this._tables)) try {
      this._tables[table.tag] = this._decodeTable(table);
    } catch (e) {
    }
    return this._tables[table.tag];
  }
  _getTableStream(tag) {
    let table = this.directory.tables[tag];
    if (table) {
      this.stream.pos = table.offset;
      return this.stream;
    }
    return null;
  }
  _decodeDirectory() {
    return this.directory = Directory.decode(this.stream, { _startOffset: 0 });
  }
  _decodeTable(table) {
    let pos = this.stream.pos;
    let stream = this._getTableStream(table.tag);
    let result = tables[table.tag].decode(stream, this, table.length);
    this.stream.pos = pos;
    return result;
  }
  _getMetrics() {
    let { "OS/2": os2, hhea, post } = this;
    let deltas = this._metricsVariationAdjustments;
    let vary = (value, valueTag) => value + (deltas[valueTag] ?? 0);
    let { ascent, descent, lineGap } = os2?.fsSelection.useTypoMetrics ? {
      ascent: os2.typoAscender,
      descent: os2.typoDescender,
      lineGap: os2.typoLineGap
    } : hhea;
    ascent = Math.abs(vary(ascent, "hasc"));
    return {
      ascent,
      descent: -Math.abs(vary(descent, "hdsc")),
      lineGap: vary(lineGap, "hlgp"),
      capHeight: os2 ? vary(os2.capHeight, "cpht") : ascent,
      xHeight: os2 ? vary(os2.xHeight, "xhgt") : 0,
      underlinePosition: post ? vary(post.underlinePosition, "undo") : 0,
      underlineThickness: post ? vary(post.underlineThickness, "unds") : 0
    };
  }
  /**
  * Gets a string from the font's `name` table
  * `lang` is a BCP-47 language code.
  * @return {string}
  */
  getName(key, lang = this.defaultLanguage || defaultLanguage) {
    let record = this.name && this.name.records[key];
    if (record) return record[lang] || record[this.defaultLanguage] || record[defaultLanguage] || record["en"] || record[Object.keys(record)[0]] || null;
    return null;
  }
  /**
  * The unique PostScript name for this font, e.g. "Helvetica-Bold"
  * Returns null if the name is missing or cannot be decoded.
  * @type {string|null}
  */
  get postscriptName() {
    let name = this.getName("postscriptName");
    return typeof name === "string" ? name : null;
  }
  /**
  * The font's full name, e.g. "Helvetica Bold"
  * @type {string}
  */
  get fullName() {
    return this.getName("fullName");
  }
  /**
  * The font's family name, e.g. "Helvetica"
  * @type {string}
  */
  get familyName() {
    return this.getName("fontFamily");
  }
  /**
  * The font's sub-family, e.g. "Bold".
  * @type {string}
  */
  get subfamilyName() {
    return this.getName("fontSubfamily");
  }
  /**
  * The font's copyright information
  * @type {string}
  */
  get copyright() {
    return this.getName("copyright");
  }
  /**
  * The font's version number
  * @type {string}
  */
  get version() {
    return this.getName("version");
  }
  /**
  * The font’s [ascender](https://en.wikipedia.org/wiki/Ascender_(typography))
  * @type {number}
  */
  get ascent() {
    return this._getMetrics().ascent;
  }
  /**
  * The font’s [descender](https://en.wikipedia.org/wiki/Descender)
  * @type {number}
  */
  get descent() {
    return this._getMetrics().descent;
  }
  /**
  * The amount of space that should be included between lines
  * @type {number}
  */
  get lineGap() {
    return this._getMetrics().lineGap;
  }
  /**
  * The offset from the normal underline position that should be used
  * @type {number}
  */
  get underlinePosition() {
    return this._getMetrics().underlinePosition;
  }
  /**
  * The weight of the underline that should be used
  * @type {number}
  */
  get underlineThickness() {
    return this._getMetrics().underlineThickness;
  }
  /**
  * If this is an italic font, the angle the cursor should be drawn at to match the font design
  * @type {number}
  */
  get italicAngle() {
    return this.post.italicAngle;
  }
  /**
  * The height of capital letters above the baseline.
  * See [here](https://en.wikipedia.org/wiki/Cap_height) for more details.
  * @type {number}
  */
  get capHeight() {
    return this._getMetrics().capHeight;
  }
  /**
  * The height of lower case letters in the font.
  * See [here](https://en.wikipedia.org/wiki/X-height) for more details.
  * @type {number}
  */
  get xHeight() {
    return this._getMetrics().xHeight;
  }
  /**
  * The number of glyphs in the font.
  * @type {number}
  */
  get numGlyphs() {
    return this.maxp.numGlyphs;
  }
  /**
  * The size of the font’s internal coordinate grid
  * @type {number}
  */
  get unitsPerEm() {
    return this.head.unitsPerEm;
  }
  /**
  * The font’s bounding box, i.e. the box that encloses all glyphs in the font.
  * @type {BBox}
  */
  get bbox() {
    return Object.freeze(new BBox(this.head.xMin, this.head.yMin, this.head.xMax, this.head.yMax));
  }
  get _cmapProcessor() {
    return new CmapProcessor(this.cmap, this._getFontPage());
  }
  _getFontPage() {
    if (this["OS/2"]?.version !== 0) return 0;
    let stream = this._getTableStream("OS/2");
    stream.pos += 62;
    return stream.readUInt16BE() & 65280;
  }
  /**
  * An array of all of the unicode code points supported by the font.
  * @type {number[]}
  */
  get characterSet() {
    return this._cmapProcessor.getCharacterSet();
  }
  /**
  * Returns whether there is glyph in the font for the given unicode code point.
  *
  * @param {number} codePoint
  * @return {boolean}
  */
  hasGlyphForCodePoint(codePoint) {
    return !!this._cmapProcessor.lookup(codePoint);
  }
  /**
  * Maps a single unicode code point to a Glyph object.
  * Does not perform any advanced substitutions (there is no context to do so).
  *
  * @param {number} codePoint
  * @return {Glyph}
  */
  glyphForCodePoint(codePoint) {
    return this.getGlyph(this._cmapProcessor.lookup(codePoint), [codePoint]);
  }
  /**
  * Returns an array of Glyph objects for the given string.
  * This is only a one-to-one mapping from characters to glyphs.
  * For most uses, you should use font.layout (described below), which
  * provides a much more advanced mapping supporting AAT and OpenType shaping.
  *
  * @param {string} string
  * @return {Glyph[]}
  */
  glyphsForString(string) {
    let glyphs = [];
    let len = string.length;
    let idx = 0;
    let last = -1;
    let state = -1;
    while (idx <= len) {
      let code = 0;
      let nextState = 0;
      if (idx < len) {
        code = string.charCodeAt(idx++);
        if (55296 <= code && code <= 56319 && idx < len) {
          let next = string.charCodeAt(idx);
          if (56320 <= next && next <= 57343) {
            idx++;
            code = ((code & 1023) << 10) + (next & 1023) + 65536;
          }
        }
        nextState = 65024 <= code && code <= 65039 || 917760 <= code && code <= 917999 ? 1 : 0;
      } else idx++;
      if (state === 0 && nextState === 1) glyphs.push(this.getGlyph(this._cmapProcessor.lookup(last, code), [last, code]));
      else if (state === 0 && nextState === 0) glyphs.push(this.glyphForCodePoint(last));
      last = code;
      state = nextState;
    }
    return glyphs;
  }
  get _layoutEngine() {
    return new LayoutEngine(this);
  }
  /**
  * Returns a GlyphRun object, which includes an array of Glyphs and GlyphPositions for the given string.
  *
  * @param {string} string
  * @param {string[]} [userFeatures]
  * @param {string} [script]
  * @param {string} [language]
  * @param {string} [direction]
  * @return {GlyphRun}
  */
  layout(string, userFeatures, script, language, direction2) {
    return this._layoutEngine.layout(string, userFeatures, script, language, direction2);
  }
  /**
  * Returns an array of strings that map to the given glyph id.
  * @param {number} gid - glyph id
  */
  stringsForGlyph(gid) {
    return this._layoutEngine.stringsForGlyph(gid);
  }
  /**
  * An array of all [OpenType feature tags](https://www.microsoft.com/typography/otspec/featuretags.htm)
  * (or mapped AAT tags) supported by the font.
  * The features parameter is an array of OpenType feature tags to be applied in addition to the default set.
  * If this is an AAT font, the OpenType feature tags are mapped to AAT features.
  *
  * @type {string[]}
  */
  get availableFeatures() {
    return this._layoutEngine.getAvailableFeatures();
  }
  getAvailableFeatures(script, language) {
    return this._layoutEngine.getAvailableFeatures(script, language);
  }
  _getBaseGlyph(glyph) {
    if (!this._glyphs[glyph]) {
      if (this.directory.tables.glyf) this._glyphs[glyph] = new TTFGlyph(glyph, [], this);
      else if (this.directory.tables["CFF "] || this.directory.tables.CFF2) this._glyphs[glyph] = new CFFGlyph(glyph, [], this);
    }
    return this._glyphs[glyph] || null;
  }
  /**
  * Returns a glyph object for the given glyph id.
  * You can pass the array of code points this glyph represents for
  * your use later, and it will be stored in the glyph object.
  *
  * @param {number} glyph
  * @param {number[]} characters
  * @return {Glyph}
  */
  getGlyph(glyph, characters = []) {
    if (!this._glyphs[glyph]) {
      if (this.directory.tables.sbix) this._glyphs[glyph] = new SBIXGlyph(glyph, [], this);
      else if (this.directory.tables.COLR && this.directory.tables.CPAL) this._glyphs[glyph] = new COLRGlyph(glyph, [], this);
      else this._getBaseGlyph(glyph);
    }
    let base = this._glyphs[glyph] || null;
    return base && characters.length > 0 ? this._getGlyphForCharacters(base, characters) : base;
  }
  _getGlyphForCharacters(base, characters) {
    let key = base.id + ":" + characters.join(",");
    if (!this._glyphsByCharacters[key]) this._glyphsByCharacters[key] = new base.constructor(base.id, characters, this);
    return this._glyphsByCharacters[key];
  }
  /**
  * Returns a Subset for this font.
  * @return {Subset}
  */
  createSubset() {
    if (this.directory.tables["CFF "]) return new CFFSubset(this);
    return new TTFSubset(this);
  }
  /**
  * Returns an object describing the available variation axes
  * that this font supports. Keys are setting tags, and values
  * contain the axis name, range, and default value.
  *
  * @type {object}
  */
  get variationAxes() {
    let res = {};
    if (!this.fvar) return res;
    for (let axis of this.fvar.axis) res[axis.axisTag.trim()] = {
      name: axis.name.en,
      min: axis.minValue,
      default: axis.defaultValue,
      max: axis.maxValue
    };
    return res;
  }
  /**
  * Returns an object describing the named variation instances
  * that the font designer has specified. Keys are variation names
  * and values are the variation settings for this instance.
  *
  * @type {object}
  */
  get namedVariations() {
    let res = {};
    if (!this.fvar) return res;
    for (let instance of this.fvar.instance) {
      let settings = {};
      for (let i = 0; i < this.fvar.axis.length; i++) {
        let axis = this.fvar.axis[i];
        settings[axis.axisTag.trim()] = instance.coord[i];
      }
      res[instance.name.en] = settings;
    }
    return res;
  }
  /**
  * Returns a new font with the given variation settings applied.
  * Settings can either be an instance name, or an object containing
  * variation tags as specified by the `variationAxes` property.
  *
  * @param {object} settings
  * @return {TTFFont}
  */
  getVariation(settings) {
    if (!(this.directory.tables.fvar && (this.directory.tables.gvar && this.directory.tables.glyf || this.directory.tables.CFF2))) throw new Error("Variations require a font with the fvar, gvar and glyf, or CFF2 tables.");
    if (typeof settings === "string") settings = this.namedVariations[settings];
    if (typeof settings !== "object") throw new Error("Variation settings must be either a variation name or settings object.");
    let coords = this.fvar.axis.map((axis, i) => {
      let axisTag = axis.axisTag.trim();
      if (axisTag in settings) return Math.max(axis.minValue, Math.min(axis.maxValue, settings[axisTag]));
      else return axis.defaultValue;
    });
    let font = this._createVariation(coords);
    font._tables = this._tables;
    return font;
  }
  /**
  * Creates the font `getVariation` returns: this font, read again from the
  * same data, at the given coordinates. A subclass whose data is not an
  * sfnt at `_directoryPos` — a WOFF2, which decompresses it — overrides this.
  *
  * @private
  */
  _createVariation(coords) {
    let stream = new DecodeStream(this.stream.buffer);
    stream.pos = this._directoryPos;
    return new this.constructor(stream, coords);
  }
  get _variationProcessor() {
    if (!this.fvar) return null;
    let variationCoords = this.variationCoords;
    if (!variationCoords && !this.CFF2) return null;
    if (!variationCoords) variationCoords = this.fvar.axis.map((axis) => axis.defaultValue);
    return new GlyphVariationProcessor(this, variationCoords);
  }
  /**
  * Returns the metrics variation adjustments for this font.
  *
  * @see {@link https://learn.microsoft.com/en-us/typography/opentype/spec/mvar}
  *
  * @return {Object<string, number>} An object where the keys are value tags and the values are the corresponding adjustments.
  */
  get _metricsVariationAdjustments() {
    if (!this.MVAR || !this._variationProcessor) return {};
    let deltas = {};
    for (let record of this.MVAR.valueRecords) {
      let valueTag = record.valueTag;
      deltas[valueTag] = Math.round(this._variationProcessor.getDelta(this.MVAR.itemVariationStore, record.deltaSetOuterIndex, record.deltaSetInnerIndex));
    }
    return deltas;
  }
  getFont(name) {
    return this.getVariation(name);
  }
};
cache(TTFFont, {
  bbox: "once",
  _cmapProcessor: "once",
  characterSet: "once",
  _layoutEngine: "once",
  variationAxes: "once",
  namedVariations: "once",
  _variationProcessor: "once",
  _metricsVariationAdjustments: "once",
  _getMetrics: "once"
});

// node_modules/fontkit/dist/node/chunks/node-jGnRPW43.js
import { brotliDecompressSync, inflateRawSync as inflateRawSync2 } from "node:zlib";
function inflateSync(buffer) {
  return inflateRawSync2(buffer);
}

// node_modules/fontkit/dist/node/formats/WOFFFont.js
var WOFFDirectoryEntry = new Struct({
  tag: new StringT(4),
  offset: new Pointer(uint32, "void", { type: "global" }),
  compLength: uint32,
  length: uint32,
  origChecksum: uint32
});
var WOFFDirectory = new Struct({
  tag: new StringT(4),
  flavor: uint32,
  length: uint32,
  numTables: uint16,
  reserved: new Reserved(uint16),
  totalSfntSize: uint32,
  majorVersion: uint16,
  minorVersion: uint16,
  metaOffset: uint32,
  metaLength: uint32,
  metaOrigLength: uint32,
  privOffset: uint32,
  privLength: uint32,
  tables: new ArrayT(WOFFDirectoryEntry, "numTables")
});
WOFFDirectory.process = function() {
  let tables2 = {};
  for (let table of this.tables) tables2[table.tag] = table;
  this.tables = tables2;
};
var WOFFFont = class extends TTFFont {
  type = "WOFF";
  static probe(buffer) {
    return asciiDecoder.decode(buffer.slice(0, 4)) === "wOFF";
  }
  _decodeDirectory() {
    this.directory = WOFFDirectory.decode(this.stream, { _startOffset: 0 });
  }
  _getTableStream(tag) {
    let table = this.directory.tables[tag];
    if (table) {
      if (table.compLength < table.length) {
        let inflated = this._inflated || (this._inflated = {});
        let buf = inflated[tag];
        if (!buf) {
          this.stream.pos = table.offset + 2;
          let outBuffer = new Uint8Array(table.length);
          buf = inflated[tag] = inflateSync(this.stream.readBuffer(table.compLength - 2), outBuffer);
        }
        return new DecodeStream(buf);
      } else {
        this.stream.pos = table.offset;
        return this.stream;
      }
    }
    return null;
  }
  _createVariation(coords) {
    let font = super._createVariation(coords);
    font._inflated = this._inflated || (this._inflated = {});
    return font;
  }
};

// node_modules/fontkit/dist/node/formats/WOFF2Font.js
var WOFF2Glyph = class extends TTFGlyph {
  type = "WOFF2";
  _decode() {
    let glyph = this._font._transformedGlyphs[this.id];
    if (!glyph || !this._font._variationProcessor) return glyph;
    let varied = Object.assign({}, glyph);
    if (glyph.numberOfContours > 0) varied.points = glyph.points.map((point) => point.copy());
    else if (glyph.numberOfContours < 0) varied.components = glyph.components.map((component) => Object.assign({}, component));
    this._applyVariation(varied);
    return varied;
  }
  _getCBox(internal) {
    if (internal && this._font._variationProcessor) {
      let glyph = this._font._transformedGlyphs[this.id];
      return Object.freeze(new BBox(glyph.xMin, glyph.yMin, glyph.xMax, glyph.yMax));
    }
    return this.path.bbox;
  }
};
var Base128 = { decode(stream) {
  let result = 0;
  let iterable = [
    0,
    1,
    2,
    3,
    4
  ];
  for (let j = 0; j < iterable.length; j++) {
    iterable[j];
    let code = stream.readUInt8();
    if (result & 3758096384) throw new Error("Overflow");
    result = result << 7 | code & 127;
    if ((code & 128) === 0) return result;
  }
  throw new Error("Bad base 128 number");
} };
var knownTags = [
  "cmap",
  "head",
  "hhea",
  "hmtx",
  "maxp",
  "name",
  "OS/2",
  "post",
  "cvt ",
  "fpgm",
  "glyf",
  "loca",
  "prep",
  "CFF ",
  "VORG",
  "EBDT",
  "EBLC",
  "gasp",
  "hdmx",
  "kern",
  "LTSH",
  "PCLT",
  "VDMX",
  "vhea",
  "vmtx",
  "BASE",
  "GDEF",
  "GPOS",
  "GSUB",
  "EBSC",
  "JSTF",
  "MATH",
  "CBDT",
  "CBLC",
  "COLR",
  "CPAL",
  "SVG ",
  "sbix",
  "acnt",
  "avar",
  "bdat",
  "bloc",
  "bsln",
  "cvar",
  "fdsc",
  "feat",
  "fmtx",
  "fvar",
  "gvar",
  "hsty",
  "just",
  "lcar",
  "mort",
  "morx",
  "opbd",
  "prop",
  "trak",
  "Zapf",
  "Silf",
  "Glat",
  "Gloc",
  "Feat",
  "Sill"
];
var WOFF2DirectoryEntry = new Struct({
  flags: uint8,
  customTag: new Optional(new StringT(4), (t) => (t.flags & 63) === 63),
  tag: (t) => t.customTag || knownTags[t.flags & 63],
  length: Base128,
  transformVersion: (t) => t.flags >>> 6 & 3,
  transformed: (t) => t.tag === "glyf" || t.tag === "loca" ? t.transformVersion === 0 : t.transformVersion !== 0,
  transformLength: new Optional(Base128, (t) => t.transformed)
});
var WOFF2Directory = new Struct({
  tag: new StringT(4),
  flavor: uint32,
  length: uint32,
  numTables: uint16,
  reserved: new Reserved(uint16),
  totalSfntSize: uint32,
  totalCompressedSize: uint32,
  majorVersion: uint16,
  minorVersion: uint16,
  metaOffset: uint32,
  metaLength: uint32,
  metaOrigLength: uint32,
  privOffset: uint32,
  privLength: uint32,
  tables: new ArrayT(WOFF2DirectoryEntry, "numTables")
});
WOFF2Directory.process = function() {
  let tables2 = {};
  for (let i = 0; i < this.tables.length; i++) {
    let table = this.tables[i];
    tables2[table.tag] = table;
  }
  return this.tables = tables2;
};
var WOFF2Font = class extends TTFFont {
  type = "WOFF2";
  static probe(buffer) {
    return asciiDecoder.decode(buffer.slice(0, 4)) === "wOF2";
  }
  _decodeDirectory() {
    this.directory = WOFF2Directory.decode(this.stream);
    this._dataPos = this.stream.pos;
  }
  _decompress() {
    if (!this._decompressed) {
      this.stream.pos = this._dataPos;
      let buffer = this.stream.readBuffer(this.directory.totalCompressedSize);
      let decompressedSize = 0;
      for (let tag in this.directory.tables) {
        let entry = this.directory.tables[tag];
        entry.offset = decompressedSize;
        decompressedSize += entry.transformLength != null ? entry.transformLength : entry.length;
      }
      let decompressed = brotliDecompressSync(buffer, decompressedSize);
      if (!decompressed) throw new Error("Error decoding compressed data in WOFF2");
      if (this.directory.tables.fvar) this._file = this.stream;
      this.stream = new DecodeStream(decompressed);
      this._decompressed = true;
    }
  }
  _createVariation(coords) {
    this._decompress();
    let stream = new DecodeStream(this._file.buffer);
    stream.pos = this._directoryPos;
    let font = new this.constructor(stream, coords);
    for (let tag in font.directory.tables) font.directory.tables[tag].offset = this.directory.tables[tag].offset;
    font._file = this._file;
    font.stream = new DecodeStream(this.stream.buffer);
    font._decompressed = true;
    if (this.directory.tables.glyf && this.directory.tables.glyf.transformed) {
      if (!this._transformedGlyphs) this._transformGlyfTable();
      font._transformedGlyphs = this._transformedGlyphs;
    }
    return font;
  }
  _decodeTable(table) {
    this._decompress();
    return super._decodeTable(table);
  }
  _getBaseGlyph(glyph) {
    if (!this._glyphs[glyph]) {
      if (this.directory.tables.glyf && this.directory.tables.glyf.transformed) {
        if (!this._transformedGlyphs) this._transformGlyfTable();
        return this._glyphs[glyph] = new WOFF2Glyph(glyph, [], this);
      } else return super._getBaseGlyph(glyph);
    }
  }
  _transformGlyfTable() {
    this._decompress();
    this.stream.pos = this.directory.tables.glyf.offset;
    let table = GlyfTable.decode(this.stream);
    let glyphs = [];
    let bboxBitmap = table.bboxes.readBuffer(table.numGlyphs + 31 >> 5 << 2);
    for (let index = 0; index < table.numGlyphs; index++) {
      let glyph = {
        xMin: 0,
        yMin: 0,
        xMax: 0,
        yMax: 0
      };
      let nContours = table.nContours.readInt16BE();
      glyph.numberOfContours = nContours;
      if (nContours > 0) {
        let nPoints = [];
        let totalPoints = 0;
        for (let i = 0; i < nContours; i++) {
          let r = read255UInt16(table.nPoints);
          totalPoints += r;
          nPoints.push(totalPoints);
        }
        glyph.points = decodeTriplet(table.flags, table.glyphs, totalPoints);
        for (let i = 0; i < nContours; i++) glyph.points[nPoints[i] - 1].endContour = true;
        read255UInt16(table.glyphs);
      } else if (nContours < 0) {
        if (TTFGlyph.prototype._decodeComposite.call({ _font: {} }, glyph, table.composites)) read255UInt16(table.glyphs);
      }
      if (bboxBitmap[index >> 3] & 128 >> (index & 7)) {
        glyph.xMin = table.bboxes.readInt16BE();
        glyph.yMin = table.bboxes.readInt16BE();
        glyph.xMax = table.bboxes.readInt16BE();
        glyph.yMax = table.bboxes.readInt16BE();
      } else if (nContours > 0) setBBox(glyph);
      glyphs.push(glyph);
    }
    this._transformedGlyphs = glyphs;
  }
};
var Substream = class {
  constructor(length) {
    this.length = length;
    this._buf = new BufferT(length);
  }
  decode(stream, parent) {
    return new DecodeStream(this._buf.decode(stream, parent));
  }
};
var GlyfTable = new Struct({
  version: uint32,
  numGlyphs: uint16,
  indexFormat: uint16,
  nContourStreamSize: uint32,
  nPointsStreamSize: uint32,
  flagStreamSize: uint32,
  glyphStreamSize: uint32,
  compositeStreamSize: uint32,
  bboxStreamSize: uint32,
  instructionStreamSize: uint32,
  nContours: new Substream("nContourStreamSize"),
  nPoints: new Substream("nPointsStreamSize"),
  flags: new Substream("flagStreamSize"),
  glyphs: new Substream("glyphStreamSize"),
  composites: new Substream("compositeStreamSize"),
  bboxes: new Substream("bboxStreamSize"),
  instructions: new Substream("instructionStreamSize")
});
function setBBox(glyph) {
  let xMin = Infinity, yMin = Infinity, xMax = -Infinity, yMax = -Infinity;
  for (let point of glyph.points) {
    if (point.x < xMin) xMin = point.x;
    if (point.x > xMax) xMax = point.x;
    if (point.y < yMin) yMin = point.y;
    if (point.y > yMax) yMax = point.y;
  }
  glyph.xMin = xMin;
  glyph.yMin = yMin;
  glyph.xMax = xMax;
  glyph.yMax = yMax;
}
var WORD_CODE = 253;
var ONE_MORE_BYTE_CODE2 = 254;
var ONE_MORE_BYTE_CODE1 = 255;
var LOWEST_U_CODE = 253;
function read255UInt16(stream) {
  let code = stream.readUInt8();
  if (code === WORD_CODE) return stream.readUInt16BE();
  if (code === ONE_MORE_BYTE_CODE1) return stream.readUInt8() + LOWEST_U_CODE;
  if (code === ONE_MORE_BYTE_CODE2) return stream.readUInt8() + 506;
  return code;
}
function withSign(flag, baseval) {
  return flag & 1 ? baseval : -baseval;
}
function decodeTriplet(flags, glyphs, nPoints) {
  let y;
  let x = y = 0;
  let res = [];
  for (let i = 0; i < nPoints; i++) {
    let dx = 0, dy = 0;
    let flag = flags.readUInt8();
    let onCurve = !(flag >> 7);
    flag &= 127;
    if (flag < 10) {
      dx = 0;
      dy = withSign(flag, ((flag & 14) << 7) + glyphs.readUInt8());
    } else if (flag < 20) {
      dx = withSign(flag, ((flag - 10 & 14) << 7) + glyphs.readUInt8());
      dy = 0;
    } else if (flag < 84) {
      var b0 = flag - 20;
      var b1 = glyphs.readUInt8();
      dx = withSign(flag, 1 + (b0 & 48) + (b1 >> 4));
      dy = withSign(flag >> 1, 1 + ((b0 & 12) << 2) + (b1 & 15));
    } else if (flag < 120) {
      var b0 = flag - 84;
      dx = withSign(flag, 1 + (b0 / 12 << 8) + glyphs.readUInt8());
      dy = withSign(flag >> 1, 1 + (b0 % 12 >> 2 << 8) + glyphs.readUInt8());
    } else if (flag < 124) {
      var b1 = glyphs.readUInt8();
      let b2 = glyphs.readUInt8();
      dx = withSign(flag, (b1 << 4) + (b2 >> 4));
      dy = withSign(flag >> 1, ((b2 & 15) << 8) + glyphs.readUInt8());
    } else {
      dx = withSign(flag, glyphs.readUInt16BE());
      dy = withSign(flag >> 1, glyphs.readUInt16BE());
    }
    x += dx;
    y += dy;
    res.push(new Point$1(onCurve, false, x, y));
  }
  return res;
}

// node_modules/fontkit/dist/node/formats/TrueTypeCollection.js
var TTCHeader = new VersionedStruct(uint32, {
  65536: {
    numFonts: uint32,
    offsets: new ArrayT(uint32, "numFonts")
  },
  131072: {
    numFonts: uint32,
    offsets: new ArrayT(uint32, "numFonts"),
    dsigTag: uint32,
    dsigLength: uint32,
    dsigOffset: uint32
  }
});
var TrueTypeCollection = class {
  type = "TTC";
  static probe(buffer) {
    return asciiDecoder.decode(buffer.slice(0, 4)) === "ttcf";
  }
  constructor(stream) {
    this.stream = stream;
    if (stream.readString(4) !== "ttcf") throw new Error("Not a TrueType collection");
    this.header = TTCHeader.decode(stream);
  }
  getFont(name) {
    for (let offset of this.header.offsets) {
      let stream = new DecodeStream(this.stream.buffer);
      stream.pos = offset;
      let font = new TTFFont(stream);
      if (font.postscriptName === name || font.postscriptName instanceof Uint8Array && name instanceof Uint8Array && font.postscriptName.every((v, i) => name[i] === v)) return font;
    }
    return null;
  }
  get fonts() {
    let fonts = [];
    for (let offset of this.header.offsets) {
      let stream = new DecodeStream(this.stream.buffer);
      stream.pos = offset;
      fonts.push(new TTFFont(stream));
    }
    return fonts;
  }
};

// node_modules/fontkit/dist/node/formats/DFont.js
var DFontName = new StringT(uint8);
new Struct({
  len: uint32,
  buf: new BufferT("len")
});
var Ref = new Struct({
  id: uint16,
  nameOffset: int16,
  attr: uint8,
  dataOffset: uint24,
  handle: uint32
});
var Type = new Struct({
  name: new StringT(4),
  maxTypeIndex: uint16,
  refList: new Pointer(uint16, new ArrayT(Ref, (t) => t.maxTypeIndex + 1), { type: "parent" })
});
var TypeList = new Struct({
  length: uint16,
  types: new ArrayT(Type, (t) => t.length + 1)
});
var DFontMap = new Struct({
  reserved: new Reserved(uint8, 24),
  typeList: new Pointer(uint16, TypeList),
  nameListOffset: new Pointer(uint16, "void")
});
var DFontHeader = new Struct({
  dataOffset: uint32,
  map: new Pointer(uint32, DFontMap),
  dataLength: uint32,
  mapLength: uint32
});
var DFont = class {
  type = "DFont";
  static probe(buffer) {
    let stream = new DecodeStream(buffer);
    try {
      var header = DFontHeader.decode(stream);
    } catch (e) {
      return false;
    }
    for (let type of header.map.typeList.types) if (type.name === "sfnt") return true;
    return false;
  }
  constructor(stream) {
    this.stream = stream;
    this.header = DFontHeader.decode(this.stream);
    for (let type of this.header.map.typeList.types) {
      for (let ref of type.refList) if (ref.nameOffset >= 0) {
        this.stream.pos = ref.nameOffset + this.header.map.nameListOffset;
        ref.name = DFontName.decode(this.stream);
      } else ref.name = null;
      if (type.name === "sfnt") this.sfnt = type;
    }
  }
  getFont(name) {
    if (!this.sfnt) return null;
    for (let ref of this.sfnt.refList) {
      let pos = this.header.dataOffset + ref.dataOffset + 4;
      let stream = new DecodeStream(this.stream.buffer.slice(pos));
      let font = new TTFFont(stream);
      if (font.postscriptName === name || font.postscriptName instanceof Uint8Array && name instanceof Uint8Array && font.postscriptName.every((v, i) => name[i] === v)) return font;
    }
    return null;
  }
  get fonts() {
    let fonts = [];
    for (let ref of this.sfnt.refList) {
      let pos = this.header.dataOffset + ref.dataOffset + 4;
      let stream = new DecodeStream(this.stream.buffer.slice(pos));
      fonts.push(new TTFFont(stream));
    }
    return fonts;
  }
};

// node_modules/dfa/dist/index.js
var INITIAL_STATE = 1;
var FAIL_STATE = 0;
var StateMachine = class {
  constructor(dfa) {
    this.stateTable = dfa.stateTable;
    this.accepting = dfa.accepting;
    this.tags = dfa.tags;
  }
  /**
   * Returns an iterable object that yields pattern matches over the input sequence.
   * Matches are of the form [startIndex, endIndex, tags].
   */
  match(str) {
    let self2 = this;
    return {
      *[Symbol.iterator]() {
        let state = INITIAL_STATE;
        let startRun = null;
        let lastAccepting = null;
        let lastState = null;
        for (let p = 0; p < str.length; p++) {
          let c = str[p];
          lastState = state;
          state = self2.stateTable[state][c];
          if (state === FAIL_STATE) {
            if (startRun != null && lastAccepting != null && lastAccepting >= startRun) {
              yield [startRun, lastAccepting, self2.tags[lastState]];
            }
            state = self2.stateTable[INITIAL_STATE][c];
            startRun = null;
          }
          if (state !== FAIL_STATE && startRun == null) {
            startRun = p;
          }
          if (self2.accepting[state]) {
            lastAccepting = p;
          }
          if (state === FAIL_STATE) {
            state = INITIAL_STATE;
          }
        }
        if (startRun != null && lastAccepting != null && lastAccepting >= startRun) {
          yield [startRun, lastAccepting, self2.tags[state]];
        }
      }
    };
  }
  /**
   * For each match over the input sequence, action functions matching
   * the tag definitions in the input pattern are called with the startIndex,
   * endIndex, and sub-match sequence.
   */
  apply(str, actions) {
    for (let [start, end, tags] of this.match(str)) {
      for (let tag of tags) {
        if (typeof actions[tag] === "function") {
          actions[tag](start, end, str.slice(start, end + 1));
        }
      }
    }
  }
};

// node_modules/fontkit/dist/node/chunks/use-DmLWetWO.js
var use_default = {
  "categories": [
    "O",
    "IND",
    "S",
    "GB",
    "B",
    "FM",
    "CGJ",
    "VMAbv",
    "VMPst",
    "VAbv",
    "VPst",
    "CMBlw",
    "VPre",
    "VBlw",
    "H",
    "VMBlw",
    "CMAbv",
    "MBlw",
    "CS",
    "R",
    "SUB",
    "MPst",
    "MPre",
    "FAbv",
    "FPst",
    "FBlw",
    "null",
    "Sk",
    "SMAbv",
    "SMBlw",
    "VMPre",
    "ZWNJ",
    "ZWJ",
    "WJ",
    "M",
    "VS",
    "N",
    "HN",
    "MAbv"
  ],
  "decompositions": {
    "2507": [2503, 2494],
    "2508": [2503, 2519],
    "2888": [2887, 2902],
    "2891": [2887, 2878],
    "2892": [2887, 2903],
    "3018": [3014, 3006],
    "3019": [3015, 3006],
    "3020": [3014, 3031],
    "3144": [3142, 3158],
    "3264": [3263, 3285],
    "3271": [3270, 3285],
    "3272": [3270, 3286],
    "3274": [3270, 3266],
    "3275": [
      3270,
      3266,
      3285
    ],
    "3402": [3398, 3390],
    "3403": [3399, 3390],
    "3404": [3398, 3415],
    "3546": [3545, 3530],
    "3548": [3545, 3535],
    "3549": [
      3545,
      3535,
      3530
    ],
    "3550": [3545, 3551],
    "3635": [3661, 3634],
    "3763": [3789, 3762],
    "3955": [3953, 3954],
    "3957": [3953, 3956],
    "3958": [4018, 3968],
    "3959": [
      4018,
      3953,
      3968
    ],
    "3960": [4019, 3968],
    "3961": [
      4019,
      3953,
      3968
    ],
    "3969": [3953, 3968],
    "6971": [6970, 6965],
    "6973": [6972, 6965],
    "6976": [6974, 6965],
    "6977": [6975, 6965],
    "6979": [6978, 6965],
    "69934": [69937, 69927],
    "69935": [69938, 69927],
    "70475": [70471, 70462],
    "70476": [70471, 70487],
    "70843": [70841, 70842],
    "70844": [70841, 70832],
    "70846": [70841, 70845],
    "71098": [71096, 71087],
    "71099": [71097, 71087]
  },
  "stateTable": [
    [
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
      0,
      0,
      0,
      0,
      0,
      0,
      0
    ],
    [
      2,
      2,
      3,
      4,
      4,
      5,
      0,
      6,
      7,
      8,
      9,
      10,
      11,
      12,
      13,
      14,
      15,
      16,
      0,
      17,
      18,
      11,
      19,
      20,
      21,
      22,
      0,
      23,
      0,
      0,
      24,
      0,
      0,
      2,
      0,
      0,
      25,
      0,
      26
    ],
    [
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
      0,
      0,
      0,
      27,
      0,
      0,
      0
    ],
    [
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
      28,
      29,
      0,
      0,
      0,
      0,
      0,
      28,
      0,
      0,
      0
    ],
    [
      0,
      0,
      0,
      0,
      0,
      30,
      0,
      31,
      32,
      33,
      34,
      35,
      36,
      37,
      38,
      39,
      40,
      41,
      0,
      0,
      42,
      36,
      43,
      44,
      45,
      46,
      0,
      47,
      0,
      0,
      48,
      0,
      0,
      0,
      0,
      40,
      0,
      0,
      49
    ],
    [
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
      0,
      0,
      0,
      0,
      0,
      0,
      0
    ],
    [
      0,
      0,
      0,
      0,
      0,
      5,
      0,
      6,
      7,
      0,
      0,
      0,
      0,
      0,
      0,
      14,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      20,
      21,
      22,
      0,
      50,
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
      0
    ],
    [
      0,
      0,
      0,
      0,
      0,
      5,
      0,
      0,
      7,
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
      20,
      21,
      22,
      0,
      50,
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
      0
    ],
    [
      0,
      0,
      0,
      0,
      0,
      5,
      0,
      6,
      7,
      8,
      9,
      0,
      0,
      12,
      0,
      14,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      20,
      21,
      22,
      0,
      50,
      0,
      0,
      24,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0
    ],
    [
      0,
      0,
      0,
      0,
      0,
      5,
      0,
      6,
      7,
      0,
      9,
      0,
      0,
      0,
      0,
      14,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      20,
      21,
      22,
      0,
      50,
      0,
      0,
      24,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0
    ],
    [
      0,
      0,
      0,
      0,
      0,
      5,
      0,
      6,
      7,
      8,
      9,
      10,
      11,
      12,
      13,
      14,
      0,
      16,
      0,
      0,
      18,
      11,
      19,
      20,
      21,
      22,
      0,
      23,
      0,
      0,
      24,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      26
    ],
    [
      0,
      0,
      0,
      0,
      0,
      5,
      0,
      6,
      7,
      8,
      9,
      0,
      11,
      12,
      0,
      14,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      20,
      21,
      22,
      0,
      50,
      0,
      0,
      24,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0
    ],
    [
      0,
      0,
      0,
      0,
      0,
      5,
      0,
      6,
      7,
      0,
      9,
      0,
      0,
      12,
      0,
      14,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      20,
      21,
      22,
      0,
      50,
      0,
      0,
      24,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0
    ],
    [
      0,
      0,
      0,
      0,
      18,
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
      0,
      0
    ],
    [
      0,
      0,
      0,
      0,
      0,
      5,
      0,
      0,
      7,
      0,
      0,
      0,
      0,
      0,
      0,
      14,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      20,
      21,
      22,
      0,
      50,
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
      0
    ],
    [
      0,
      0,
      0,
      0,
      0,
      5,
      0,
      6,
      7,
      8,
      9,
      10,
      11,
      12,
      13,
      14,
      15,
      16,
      0,
      0,
      18,
      11,
      19,
      20,
      21,
      22,
      0,
      23,
      0,
      0,
      24,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      26
    ],
    [
      0,
      0,
      0,
      0,
      0,
      5,
      0,
      6,
      7,
      8,
      9,
      0,
      11,
      12,
      0,
      14,
      0,
      0,
      0,
      0,
      0,
      11,
      0,
      20,
      21,
      22,
      0,
      50,
      0,
      0,
      24,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0
    ],
    [
      0,
      0,
      0,
      4,
      4,
      5,
      0,
      6,
      7,
      8,
      9,
      10,
      11,
      12,
      13,
      14,
      15,
      16,
      0,
      0,
      18,
      11,
      19,
      20,
      21,
      22,
      0,
      23,
      0,
      0,
      24,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      26
    ],
    [
      0,
      0,
      0,
      0,
      0,
      5,
      0,
      6,
      7,
      8,
      9,
      51,
      11,
      12,
      13,
      14,
      51,
      16,
      0,
      0,
      18,
      11,
      19,
      20,
      21,
      22,
      0,
      23,
      0,
      0,
      24,
      0,
      0,
      0,
      0,
      52,
      0,
      0,
      26
    ],
    [
      0,
      0,
      0,
      0,
      0,
      5,
      0,
      6,
      7,
      8,
      9,
      0,
      11,
      12,
      0,
      14,
      0,
      16,
      0,
      0,
      0,
      11,
      0,
      20,
      21,
      22,
      0,
      50,
      0,
      0,
      24,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      26
    ],
    [
      0,
      0,
      0,
      0,
      0,
      5,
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
      0,
      20,
      21,
      22,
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
      0
    ],
    [
      0,
      0,
      0,
      0,
      0,
      5,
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
      0,
      0,
      21,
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
      0
    ],
    [
      0,
      0,
      0,
      0,
      0,
      5,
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
      0,
      0,
      21,
      22,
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
      0
    ],
    [
      0,
      0,
      0,
      0,
      18,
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
      0,
      0
    ],
    [
      0,
      0,
      0,
      0,
      0,
      5,
      0,
      6,
      7,
      0,
      0,
      0,
      0,
      0,
      0,
      14,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      20,
      21,
      22,
      0,
      50,
      0,
      0,
      24,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0
    ],
    [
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
      0,
      0,
      0,
      53,
      0,
      54,
      0
    ],
    [
      0,
      0,
      0,
      0,
      0,
      5,
      0,
      6,
      7,
      8,
      9,
      0,
      11,
      12,
      0,
      14,
      0,
      16,
      0,
      0,
      0,
      11,
      0,
      20,
      21,
      22,
      0,
      50,
      0,
      0,
      24,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0
    ],
    [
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
      0,
      0,
      0,
      0,
      0,
      0,
      0
    ],
    [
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
      28,
      29,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0
    ],
    [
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
      29,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0
    ],
    [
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
      0,
      0,
      0,
      0,
      0,
      0,
      0
    ],
    [
      0,
      0,
      0,
      0,
      0,
      30,
      0,
      31,
      32,
      0,
      0,
      0,
      0,
      0,
      0,
      39,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      44,
      45,
      46,
      0,
      55,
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
      0
    ],
    [
      0,
      0,
      0,
      0,
      0,
      30,
      0,
      0,
      32,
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
      44,
      45,
      46,
      0,
      55,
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
      0
    ],
    [
      0,
      0,
      0,
      0,
      0,
      30,
      0,
      31,
      32,
      33,
      34,
      0,
      0,
      37,
      0,
      39,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      44,
      45,
      46,
      0,
      55,
      0,
      0,
      48,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0
    ],
    [
      0,
      0,
      0,
      0,
      0,
      30,
      0,
      31,
      32,
      0,
      34,
      0,
      0,
      0,
      0,
      39,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      44,
      45,
      46,
      0,
      55,
      0,
      0,
      48,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0
    ],
    [
      0,
      0,
      0,
      0,
      0,
      30,
      0,
      31,
      32,
      33,
      34,
      35,
      36,
      37,
      38,
      39,
      0,
      41,
      0,
      0,
      42,
      36,
      43,
      44,
      45,
      46,
      0,
      47,
      0,
      0,
      48,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      49
    ],
    [
      0,
      0,
      0,
      0,
      0,
      30,
      0,
      31,
      32,
      33,
      34,
      0,
      36,
      37,
      0,
      39,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      44,
      45,
      46,
      0,
      55,
      0,
      0,
      48,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0
    ],
    [
      0,
      0,
      0,
      0,
      0,
      30,
      0,
      31,
      32,
      0,
      34,
      0,
      0,
      37,
      0,
      39,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      44,
      45,
      46,
      0,
      55,
      0,
      0,
      48,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0
    ],
    [
      0,
      0,
      0,
      0,
      42,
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
      0,
      0
    ],
    [
      0,
      0,
      0,
      0,
      0,
      30,
      0,
      0,
      32,
      0,
      0,
      0,
      0,
      0,
      0,
      39,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      44,
      45,
      46,
      0,
      55,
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
      0
    ],
    [
      0,
      0,
      0,
      0,
      0,
      30,
      0,
      31,
      32,
      33,
      34,
      35,
      36,
      37,
      38,
      39,
      40,
      41,
      0,
      0,
      42,
      36,
      43,
      44,
      45,
      46,
      0,
      47,
      0,
      0,
      48,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      49
    ],
    [
      0,
      0,
      0,
      0,
      0,
      30,
      0,
      31,
      32,
      33,
      34,
      0,
      36,
      37,
      0,
      39,
      0,
      0,
      0,
      0,
      0,
      36,
      0,
      44,
      45,
      46,
      0,
      55,
      0,
      0,
      48,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0
    ],
    [
      0,
      0,
      0,
      0,
      0,
      30,
      0,
      31,
      32,
      33,
      34,
      56,
      36,
      37,
      38,
      39,
      56,
      41,
      0,
      0,
      42,
      36,
      43,
      44,
      45,
      46,
      0,
      47,
      0,
      0,
      48,
      0,
      0,
      0,
      0,
      57,
      0,
      0,
      49
    ],
    [
      0,
      0,
      0,
      0,
      0,
      30,
      0,
      31,
      32,
      33,
      34,
      0,
      36,
      37,
      0,
      39,
      0,
      41,
      0,
      0,
      0,
      36,
      0,
      44,
      45,
      46,
      0,
      55,
      0,
      0,
      48,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      49
    ],
    [
      0,
      0,
      0,
      0,
      0,
      30,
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
      0,
      44,
      45,
      46,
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
      0
    ],
    [
      0,
      0,
      0,
      0,
      0,
      30,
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
      0,
      0,
      45,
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
      0
    ],
    [
      0,
      0,
      0,
      0,
      0,
      30,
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
      0,
      0,
      45,
      46,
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
      0
    ],
    [
      0,
      0,
      0,
      0,
      42,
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
      0,
      0
    ],
    [
      0,
      0,
      0,
      0,
      0,
      30,
      0,
      31,
      32,
      0,
      0,
      0,
      0,
      0,
      0,
      39,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      44,
      45,
      46,
      0,
      55,
      0,
      0,
      48,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0
    ],
    [
      0,
      0,
      0,
      0,
      0,
      30,
      0,
      31,
      32,
      33,
      34,
      0,
      36,
      37,
      0,
      39,
      0,
      41,
      0,
      0,
      0,
      36,
      0,
      44,
      45,
      46,
      0,
      55,
      0,
      0,
      48,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0
    ],
    [
      0,
      0,
      0,
      0,
      58,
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
      0,
      0
    ],
    [
      0,
      0,
      0,
      0,
      0,
      5,
      0,
      6,
      7,
      8,
      9,
      51,
      11,
      12,
      13,
      14,
      0,
      16,
      0,
      0,
      18,
      11,
      19,
      20,
      21,
      22,
      0,
      23,
      0,
      0,
      24,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      26
    ],
    [
      0,
      0,
      0,
      0,
      0,
      5,
      0,
      6,
      7,
      8,
      9,
      51,
      11,
      12,
      13,
      14,
      51,
      16,
      0,
      0,
      18,
      11,
      19,
      20,
      21,
      22,
      0,
      23,
      0,
      0,
      24,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      26
    ],
    [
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
      0,
      0,
      0,
      0,
      0,
      54,
      0
    ],
    [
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
      0,
      0,
      0,
      0,
      59,
      0,
      0
    ],
    [
      0,
      0,
      0,
      0,
      60,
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
      0,
      0
    ],
    [
      0,
      0,
      0,
      0,
      0,
      30,
      0,
      31,
      32,
      33,
      34,
      56,
      36,
      37,
      38,
      39,
      0,
      41,
      0,
      0,
      42,
      36,
      43,
      44,
      45,
      46,
      0,
      47,
      0,
      0,
      48,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      49
    ],
    [
      0,
      0,
      0,
      0,
      0,
      30,
      0,
      31,
      32,
      33,
      34,
      56,
      36,
      37,
      38,
      39,
      56,
      41,
      0,
      0,
      42,
      36,
      43,
      44,
      45,
      46,
      0,
      47,
      0,
      0,
      48,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      49
    ],
    [
      0,
      0,
      0,
      0,
      0,
      5,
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
      0,
      20,
      21,
      22,
      0,
      50,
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
      0
    ],
    [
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
      0,
      0,
      0,
      53,
      0,
      54,
      0
    ],
    [
      0,
      0,
      0,
      0,
      0,
      30,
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
      0,
      44,
      45,
      46,
      0,
      55,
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
      0
    ]
  ],
  "accepting": [
    false,
    true,
    true,
    true,
    true,
    true,
    true,
    true,
    true,
    true,
    true,
    true,
    true,
    false,
    true,
    true,
    true,
    true,
    true,
    true,
    true,
    true,
    true,
    false,
    true,
    true,
    true,
    true,
    true,
    true,
    true,
    true,
    true,
    true,
    true,
    true,
    true,
    true,
    true,
    true,
    true,
    true,
    true,
    true,
    true,
    true,
    true,
    true,
    true,
    true,
    false,
    true,
    true,
    true,
    true,
    true,
    true,
    true,
    true,
    true,
    true
  ],
  "tags": [
    [],
    ["broken_cluster"],
    ["independent_cluster"],
    ["symbol_cluster"],
    ["standard_cluster"],
    ["broken_cluster"],
    ["broken_cluster"],
    ["broken_cluster"],
    ["broken_cluster"],
    ["broken_cluster"],
    ["broken_cluster"],
    ["broken_cluster"],
    ["broken_cluster"],
    [],
    ["broken_cluster"],
    ["broken_cluster"],
    ["broken_cluster"],
    ["broken_cluster"],
    ["broken_cluster"],
    ["broken_cluster"],
    ["broken_cluster"],
    ["broken_cluster"],
    ["broken_cluster"],
    [],
    ["broken_cluster"],
    ["numeral_cluster"],
    ["broken_cluster"],
    ["independent_cluster"],
    ["symbol_cluster"],
    ["symbol_cluster"],
    ["standard_cluster"],
    ["standard_cluster"],
    ["standard_cluster"],
    ["standard_cluster"],
    ["standard_cluster"],
    ["standard_cluster"],
    ["standard_cluster"],
    ["standard_cluster"],
    ["virama_terminated_cluster"],
    ["standard_cluster"],
    ["standard_cluster"],
    ["standard_cluster"],
    ["standard_cluster"],
    ["standard_cluster"],
    ["standard_cluster"],
    ["standard_cluster"],
    ["standard_cluster"],
    ["sakot_terminated_cluster"],
    ["standard_cluster"],
    ["standard_cluster"],
    [],
    ["broken_cluster"],
    ["broken_cluster"],
    ["numeral_cluster"],
    ["number_joiner_terminated_cluster"],
    ["sakot_terminated_cluster"],
    ["standard_cluster"],
    ["standard_cluster"],
    ["broken_cluster"],
    ["numeral_cluster"],
    ["standard_cluster"]
  ]
};

// node_modules/fontkit/dist/node/shapers/UniversalShaper.js
var use_trie_base64_default = "AAACAAAAAAAQugAA7Zx7qGVVHcc/9+69z36c+2x0Rh3fL8ZH6uRAmEMoKhSjUImU+UdjDxsybLCioRIHKRw1SQxxItKJqEmG6YlWhJZ/qJgWjElppZWRaJYpiUwG0Tmdtbhrfq2991r7de445wdf9mvttX7P9d57dQDHBXBKAGcGcF4AGwK4OIDL1L2zGzhuDGBTAJsD2FKQbmsA2yz3bwzg1gC2B7AjgG8F8N0A7gngPoUHjfQ/D+CxAH4bwDOW/J4O4NkAVgfwouJttXq+2sCrA373DvgihCSEhRBWhnBkCCeGcFoI60JYH8L5IVwYwrtCeG8I7w/hIyFsDmFLCFsHeWwb5HFLCNtDuDOEnSHsDuHuEO4N4YEQHgnhVyH8LoQ/h/DcII+XBnnsHeRBBHEE8xGsiuCoCI6P4NRoxPu6CM6O4Dx1vSGCiyO4LIKNEWyK4GMRfEo9vzaCz0dwcwS3RfDVaEn2b0T76qIudkfwvYbzNPEjkfd9ETwYwS8j+HUET0cjeZ+N4MUIXo3gPyX89How14OVPVjdG71/XA9O6sHaHpyl7p3bg7f34J09uLQ30u0Ql/fggz34aA8+0YPP9uBz6p2b1PFLg7y/0oMbjHK/3oNdvWLevl/y3AU/7sH9A94fHvC+Z8D7k0qu4bOnevCXHvx9wPsr6t5rPZiOIY5hNi7P/+AYjohHeR4dw5oYTo9hXQxnqLLWx3CqyuutKu0QFxjnJi6K4ZIYLhXPL89Jr/FhVfZaQ29F6dc2oN9hHh+K4aoYro5hS+ye/1ah39MsabbFcEsM2+ORv+0w8p8t0MfOGHbHcHcM9+bY0Rb/D8RLcj0aw+Mx/D6GZ1RZw/O/qvPHS+zRhH4nmOBAxCR+JphgggkmmGCCCSZ4PeCMeGlO4AaH9P8wxq7/FOPYLzi8/+8YgmQ0D9NPYEUCKxM4IoET1P03JrAuGaVfn8A5CbwtgXeo5+9JYGMCm9T15gS2JLA1yS93mG5bwfMJJphgggnaxZljxrjln2CCCdpB2/H9xQRuT0brQnck8E1Lf/LbyWhtf3h+j3h+3zLof/5tZoSZWbhwgEdnyrF1Fn4m0jK3dL5mDjbOwY45eGIO9qpna+Zh0/xSui3zsGPQd/9jAkensDGFHemoL39Hb3R8RF2b6GewY2oJG7L/T3NTBruM+y8Mrk/pw5V92DU4vjA4njIz/vZn3CiLlwcTeFj56Z4EnlD2Go4Tn0v829Pd6nhahfh8qUJ5tjrB9v4rCbyW7JtO87u7oLzpFNIUFtMl2YbpDknh8HR0fWy6lP7kdF8+XOsrV1vmyfem1P7sLSmsT+H8FDakcHEK707hKfX8fSlckcJVKVytnn86hetSuDGFW1O43cj7zhR2prBrcO8HKfwkhftTeDiFPRYehuPwJ1P4k3o23E/zfAovW9Lq9P9KYSpbuk4zWMzg0Gx0fUw22lsyfH5SBmuzfJ0N05+V2XWWp/dzM7ggg4syuCSDSzO4XJW9KRvFjKvdNmfwyQyuyeC6DK7P4GaDn9sGcn05g69lcFcG3zFkK8MPC+R+LIGfZuNpc/J0/VAJP8uprmxSB+Mo/xfZvvnuUbr/TQZ/yOrx6SrHMwVxJ8u/q2O/XI5wleFAkf/5rFu+i/ZR7VTz5i9no+PeDOhDrz+6nukvpT2ob5dNPz8ptsvVtv+XoWwvmctes1X90fHIPpzQ3z/8Tuq/7PnJFvuW5fuQpW+73OBa79zQIS+n9/e9d00F/s8ssavG0IffbMTxcH/n+j6c0x/F/xnm3lmVrq/4u6gPl/RH+24v68MHLD5SFDtrHPZyVsWQ9yv7+94z964+n8AV8ZLsH1fHz/ThrniJ/+ONd65Vaa7vw82WvG/tw3bPOBk3DgumWA40ZWBaXJtp9DEwnoeOkPmRc69tWh4an5CmwPA7CW2ract70+IYKWhy8a22fSFoOf+mqTduBmqQiy0PpNi3xcyBRFM5WA4k+TDrvP2dbH0Geb6/UFWfsfWlqthX6m9/0mFXceeat4/um45D0/Z59VIZXu+UN+4wnzdhl6r61zzFBhKP8U/TSAE1Jfi/6+H5jDrOCqQCmcCc8a6Wcd7QWWrk5cqfTl9lnEgNvQSGbRLHvBDp5LUvyt5FlGNLr8nFvppmFOT1nGMdklnu5ckky/bVUVk86+faJ8yxnRl/RWUXyVKFZ1/7lp2j7EuOfSXp+JXXcyLdPMXk4o9l7+RhaJcFFYd6/Lvo2Ya52rfIJj48N2XfqvGrbZoKG5v1c1NUN36nHNrhULSTCwbYj+pnX/umNernMpKxb9OJyV9V+04L+apS7NCW2+TI03mRzPKeLV1eObb7rj5kUiZ8QLalM8L+M572J6d9zqMqctjmYMvmJsxYTtS1b/z58Fslnn31EJb0l7HU1WlBeywpNWKzyKfM51XjuYjK2mRdF5g2dunL2+Tqyr55aTXJ+roN+9riX5LktY5936BQheKK7XHT8VcF2h6hxYayH11W/67IqePM8b+LTduMV01yrsQ2b+Jjzyq8NW1L1zwRvLjya4vZTLTbZr08a6SZyUGRP/jqVPNRZa5vHLFXZJvUuCfnnmz9Yk3TJXmnYlyhxxaxelZ3P4LUJ+JY1Wer6NAlb199p2osXhY/Jkl9Yxx95M9Lj+hj1pmfnTaOss+a16dt2n7Taq7KPC6QT642bhOSZi3+I/1KQvchUhGnsyLObOUf5AE807eBIn+aFrbPG0cV+bttH0xZXbUcYGtLZ1VbafOXeeUzc+rewcBKVUctepYt96UFJe2B7CPK54uCj8zoU8k8EgvMvKTsVXS7aPRFdD62chOl19BzfUq/q+03jv0INh8f99poWZw3oafpluRoQ0dV2xd5Ly3oBzZdvg1m+T46arp8X2pC/3RcfhlviHbD1nfNG4NpxEb9pfsewzZ4lep/RQb0HE5kiRHZDmtb+crfFhXVgV3Ui0ELPuCjU9M3ZH9DQ/bVTDpEYd44lzhU5RNZ3pd1ve/+hqbjpq7vVS236vsS5jxVXf6knZYD2vSB1KgbM1FPtemXuo9+kKpfhzgsZ5y02rIullfPm3Ftq+Nt8z+xMf8jvwGIavi1r//lUVm/te0+ramjVWPYs7aQMyaU8wo2W+t2uo36qGweyQWHA0eoYx58xw7jspMJM4ZtdYyO5TkjXdt+I+fq9VHXPy5rblhsnSe7rIPM+YJVBThSITL2duWV7VM/5/l4Xao7tjbrlynVr7IhNuZ85P2k4D3bXjbbPc1vbKyHJka54/gWy9Z/LKOjgKON6yAHrvaR82G+9vWZf3G575u3bCt93hvSMQ4y+lAVmyLGn11S7JCmiGxz1rZ7Pvm5vFc2d2472srx4auuHE3Ol/rwU9SnKLNZkX3z3msCNjnbKKeor1VVt0X5tcVv3TRt6nMc5VaxZRP2bluGruUto3Hawqf8Nn3Xh49gjP4j+4h19deE/rugsrK60H9Xdq6i76ZtU2XtIW9ckJdn2XxZ3vtVZagytijShU9ePuOxMuqy3unC37vWh41M+1TlrapcbdWhZfI2ZYe8fLr2A19+x4HlwKdLuXVoOdQNTda3Ml/ftHoeV+4Ls617uHxbVQfmHLeeY6+qe9f3mpbBtz217dfrEgfnfLuShznHOT0tf5X1BZPy1lt9kVdOXt/JFhMmbHuQzTUDX/ldINct5VqmuQ50iOf3mlr2ca7VSixY1uzlfiz9TcHQj481/jVRtd9b1V+L7J165l0VrmXY9j+kQqezlv3QLmSWs8qBF+2rVfUv7di0Ds35DLM9CY31vSbjJDWO2g7Sbnnv6XouNmTpiqrof0b4XpbTbiYe36ib+du+iTf37U2pvNv6TrINkv2Z42rCdY6hiFzmJGzPytLmlVOUTo8d2+hf2/iYLtGZbd7Ipwx5jxxdd0XS/2Qfu2is3UR5bY2dqtBymT+oM4a12a/OWLgrmfOoi3mStmzctk+3nb+LPkLLN9hF34LodPM58w+UXLcFTQtqn53ca4fD3lGXvkTTc/Ztx2ebawv7Cw9dl+kjpzlm0fsUu4gXOYbJ24+d97132bhe0vE10cU44IRl8C9X238B5Z7nOVW/2frttjm2ccHmV7Zvv/Uz/d03HmXY5htc9377lOMCaZOuyy/6p2RRHIfqf0crhC9p6L3r2lZV5+dsY8ymdRDiR02WWdVmcp1F/hdhzvhfZl59GzvwQAGvdXXh835RfDTtCz6IS+pfjX5B/7iuj1b9/xoF103bUpaVl6Yv/q8n5/5kPV3nf6h4/n9Lll20VkVJOh9qw2996n25bqh9rW/YTZOtnvHxIbO+9/n2sq6suo9hfqs1I+SdEzK7ttl147st2TXZ/oMgZXYZw1aF5Lnuf+Hz4tbH103505pjwbr2r6LTJslH1+Y/vMraRBlPTZRfF5oW1brpiQ7/pJKy1eXftON0hfeLYt7WV5Rx7st/F3ZyqcdkDCeGbKEh2wzdUmj5R4ENtn+INY1IlSP7I4kayy0K5H3zqe+79LOK5LfVy5LnFTk41BNazgXLXFRY0B7l+XwX9VHRfw/MuXcZ07HF96u2EU3IYZJvv9A17zr/Yix6Piv2OWSe/XhXP2rTp/LqG5NS42iea1nN+Zw5o75oyn983+9Kd2YsFv3nnZz+Y1P6KUNg+deGS6yPcw21ib5qW/3fNtd+xrWONeVgt6kO1hjzqM1xjCvJvSq+ezC62p/QxR4Vl/y7knk57vco0oe8Nw5qSm4XffroXp+3PXdhk6PpPOrmuRzjom4eTcZnW7HepN7q8tKkf/iWW4e3Iv66oi79q0r5TfFf9f029JdXTl09l6Vtg2+f8tvIu8geVaiqH+TRfwE=";
var { categories, decompositions } = use_default;
var trie2 = new UnicodeTrie(decodeBase64(use_trie_base64_default));
var stateMachine = new StateMachine(use_default);
var POST_BASE_CATEGORIES = /* @__PURE__ */ new Set([
  "FAbv",
  "FBlw",
  "FPst",
  "FM",
  "MAbv",
  "MBlw",
  "MPst",
  "MPre",
  "VAbv",
  "VBlw",
  "VPst",
  "VPre",
  "VMAbv",
  "VMBlw",
  "VMPst",
  "VMPre"
]);
var UniversalShaper = class extends DefaultShaper {
  static scripts = [
    "bali",
    "batk",
    "brah",
    "bugi",
    "buhd",
    "cakm",
    "cham",
    "dupl",
    "egyp",
    "gran",
    "hano",
    "java",
    "kthi",
    "kali",
    "khar",
    "khoj",
    "sind",
    "lepc",
    "limb",
    "mahj",
    "mtei",
    "modi",
    "hmng",
    "rjng",
    "saur",
    "shrd",
    "sidd",
    "sund",
    "sylo",
    "tglg",
    "tagb",
    "tale",
    "lana",
    "tavt",
    "takr",
    "tibt",
    "tfng",
    "tirh"
  ];
  static zeroMarkWidths = "BEFORE_GPOS";
  static planFeatures(plan) {
    plan.addStage(setupSyllables);
    plan.addStage([
      "locl",
      "ccmp",
      "nukt",
      "akhn"
    ]);
    plan.addStage(clearSubstitutionFlags);
    plan.addStage(["rphf"], false);
    plan.addStage(recordRphf);
    plan.addStage(clearSubstitutionFlags);
    plan.addStage(["pref"]);
    plan.addStage(recordPref);
    plan.addStage([
      "rkrf",
      "abvf",
      "blwf",
      "half",
      "pstf",
      "vatu",
      "cjct"
    ]);
    plan.addStage(reorder);
    plan.addStage([
      "abvs",
      "blws",
      "pres",
      "psts",
      "dist",
      "abvm",
      "blwm"
    ]);
  }
  static assignFeatures(plan, glyphs) {
    for (let i = glyphs.length - 1; i >= 0; i--) {
      let codepoint = glyphs[i].codePoints[0];
      if (decompositions[codepoint]) {
        let decomposed = decompositions[codepoint].map((c) => {
          let g = plan.font.glyphForCodePoint(c);
          return new GlyphInfo(plan.font, g.id, [c], glyphs[i].features);
        });
        glyphs.splice(i, 1, ...decomposed);
      }
    }
  }
};
function useCategory(glyph) {
  return trie2.get(glyph.codePoints[0]);
}
var USEInfo = class {
  constructor(category, syllableType, syllable) {
    this.category = category;
    this.syllableType = syllableType;
    this.syllable = syllable;
  }
};
function setupSyllables(font, glyphs) {
  let syllable = 0;
  let last = 0;
  for (let [start, end, tags] of stateMachine.match(glyphs.map(useCategory))) {
    if (start > last) {
      ++syllable;
      for (let i = last; i < start; i++) glyphs[i].shaperInfo = new USEInfo("O", "non_cluster", syllable);
    }
    ++syllable;
    for (let i = start; i <= end; i++) glyphs[i].shaperInfo = new USEInfo(categories[useCategory(glyphs[i])], tags[0], syllable);
    let limit = glyphs[start].shaperInfo.category === "R" ? 1 : Math.min(3, end - start);
    for (let i = start; i < start + limit; i++) glyphs[i].features.rphf = true;
    last = end + 1;
  }
  if (last < glyphs.length) {
    ++syllable;
    for (let i = last; i < glyphs.length; i++) glyphs[i].shaperInfo = new USEInfo("O", "non_cluster", syllable);
  }
}
function clearSubstitutionFlags(font, glyphs) {
  for (let glyph of glyphs) glyph.substituted = false;
}
function recordRphf(font, glyphs) {
  for (let glyph of glyphs) if (glyph.substituted && glyph.features.rphf) glyph.shaperInfo.category = "R";
}
function recordPref(font, glyphs) {
  for (let glyph of glyphs) if (glyph.substituted) glyph.shaperInfo.category = "VPre";
}
function reorder(font, glyphs) {
  let dottedCircle = font.glyphForCodePoint(9676).id;
  for (let start = 0, end = nextSyllable(glyphs, 0); start < glyphs.length; start = end, end = nextSyllable(glyphs, start)) {
    let i, j;
    let info = glyphs[start].shaperInfo;
    let type = info.syllableType;
    if (type !== "virama_terminated_cluster" && type !== "sakot_terminated_cluster" && type !== "standard_cluster" && type !== "broken_cluster") continue;
    if (type === "broken_cluster" && dottedCircle) {
      let g = new GlyphInfo(font, dottedCircle, [9676]);
      g.shaperInfo = new USEInfo("GB", info.syllableType, info.syllable);
      for (i = start; i < end && glyphs[i].shaperInfo.category === "R"; i++) ;
      glyphs.splice(i, 0, g);
      end++;
    }
    if (info.category === "R" && end - start > 1) for (i = start + 1; i < end; i++) {
      let isPostBase = POST_BASE_CATEGORIES.has(glyphs[i].shaperInfo.category) || isHalant(glyphs[i]);
      if (isPostBase || i === end - 1) {
        if (isPostBase) i--;
        let repha = glyphs[start];
        for (let k = start; k < i; k++) glyphs[k] = glyphs[k + 1];
        glyphs[i] = repha;
        break;
      }
    }
    for (i = start, j = end; i < end; i++) {
      info = glyphs[i].shaperInfo;
      if (isBase(info) || isHalant(glyphs[i])) j = isHalant(glyphs[i]) ? i + 1 : i;
      else if ((info.category === "VPre" || info.category === "VMPre") && !glyphs[i].isMultiplied && j < i) glyphs.splice(j, 1, glyphs[i], ...glyphs.splice(j, i - j));
    }
  }
}
function nextSyllable(glyphs, start) {
  if (start >= glyphs.length) return start;
  let syllable = glyphs[start].shaperInfo.syllable;
  while (++start < glyphs.length && glyphs[start].shaperInfo.syllable === syllable) ;
  return start;
}
function isHalant(glyph) {
  return glyph.shaperInfo.category === "H" && !glyph.isLigated;
}
function isBase(info) {
  return info.category === "B" || info.category === "GB";
}

// node_modules/fontkit/dist/node/shapers/ArabicShaper.js
var trie3 = new UnicodeTrie(decodeBase64("APABAAAAAAAAOAAA7Zo/TBsxFIe/ew4kpO0EA0u3jowMDIxBqip1qcSCBBsTA1PFxFS2TkgdysjIyMjSqepYqVLVkZGxI2JBgigOsiw7dxf7Li15P+mTnTh+fs9+9v1RtgTeC2wL7Aps2c//S/lR4Fjgk8BngVOBM4FzgQuBS4ErgW8CP5x+PwX+2M9DrgVubP2vLW+dduV5ci/w1bJg4JWBZTN7v9pi1cBrG++bOYpbURRFURRFURRFUZT5Y/j+Z03ffyiKoiiKoihKo3xZGrHSEL+X4GUfBn04eSy/9+GuP2rbeAFvgb0enPVG9Tb41WtuPtcNbAaeYwYG3tV4vvlgYCfxeWjPwH7ExoGBwzl53hr/v+DomcY7kOIJlWqeVURw20P1XOpYu8ajEyh9Qn3q4vb7l+T65Mboz1WV+HIwzdy2gfHqVeII5dW4HaeMKcc+MBXGceXG7H6Xoi6wELC/aJm0/lVzwjg2/X6Lif6PVTc/c+V12dyE2svGrapZ77vU3Iv1Lzvr6+Se+9vQtS3mVxGwUwTWtQlNk8OFNyd+jvl2Q/Pna9Z3xoXnl+9jLv9mvU9C915dS5v7OHU/T4qvSds5bVU9I1KUa81kSj9jZ0nhlcaZC6l4TyglZ7A/XlFyjobspKoTOMdD/vl1//qTotg85si72Bq0zTiutjUp76pSdx1y52iqcp5foWtFTN2M48b0AA=="));
var FEATURES = [
  "isol",
  "fina",
  "fin2",
  "fin3",
  "medi",
  "med2",
  "init"
];
var MODIFIER_COMBINING_MARKS = /* @__PURE__ */ new Set([
  1620,
  1621,
  1624,
  1756,
  1763,
  1767,
  1768,
  2250,
  2251,
  2253,
  2254,
  2255,
  2259,
  2291
]);
var ShapingClasses = {
  Non_Joining: 0,
  Left_Joining: 1,
  Right_Joining: 2,
  Dual_Joining: 3,
  Join_Causing: 3,
  ALAPH: 4,
  "DALATH RISH": 5,
  Transparent: 6
};
var ISOL = "isol";
var FINA = "fina";
var FIN2 = "fin2";
var FIN3 = "fin3";
var MEDI = "medi";
var MED2 = "med2";
var INIT = "init";
var NONE = null;
var STATE_TABLE = [
  [
    [
      NONE,
      NONE,
      0
    ],
    [
      NONE,
      ISOL,
      2
    ],
    [
      NONE,
      ISOL,
      1
    ],
    [
      NONE,
      ISOL,
      2
    ],
    [
      NONE,
      ISOL,
      1
    ],
    [
      NONE,
      ISOL,
      6
    ]
  ],
  [
    [
      NONE,
      NONE,
      0
    ],
    [
      NONE,
      ISOL,
      2
    ],
    [
      NONE,
      ISOL,
      1
    ],
    [
      NONE,
      ISOL,
      2
    ],
    [
      NONE,
      FIN2,
      5
    ],
    [
      NONE,
      ISOL,
      6
    ]
  ],
  [
    [
      NONE,
      NONE,
      0
    ],
    [
      NONE,
      ISOL,
      2
    ],
    [
      INIT,
      FINA,
      1
    ],
    [
      INIT,
      FINA,
      3
    ],
    [
      INIT,
      FINA,
      4
    ],
    [
      INIT,
      FINA,
      6
    ]
  ],
  [
    [
      NONE,
      NONE,
      0
    ],
    [
      NONE,
      ISOL,
      2
    ],
    [
      MEDI,
      FINA,
      1
    ],
    [
      MEDI,
      FINA,
      3
    ],
    [
      MEDI,
      FINA,
      4
    ],
    [
      MEDI,
      FINA,
      6
    ]
  ],
  [
    [
      NONE,
      NONE,
      0
    ],
    [
      NONE,
      ISOL,
      2
    ],
    [
      MED2,
      ISOL,
      1
    ],
    [
      MED2,
      ISOL,
      2
    ],
    [
      MED2,
      FIN2,
      5
    ],
    [
      MED2,
      ISOL,
      6
    ]
  ],
  [
    [
      NONE,
      NONE,
      0
    ],
    [
      NONE,
      ISOL,
      2
    ],
    [
      ISOL,
      ISOL,
      1
    ],
    [
      ISOL,
      ISOL,
      2
    ],
    [
      ISOL,
      FIN2,
      5
    ],
    [
      ISOL,
      ISOL,
      6
    ]
  ],
  [
    [
      NONE,
      NONE,
      0
    ],
    [
      NONE,
      ISOL,
      2
    ],
    [
      NONE,
      ISOL,
      1
    ],
    [
      NONE,
      ISOL,
      2
    ],
    [
      NONE,
      FIN3,
      5
    ],
    [
      NONE,
      ISOL,
      6
    ]
  ]
];
var ArabicShaper = class extends DefaultShaper {
  static scripts = [
    "arab",
    "mong",
    "syrc",
    "nko ",
    "phag",
    "mand",
    "mani",
    "phlp"
  ];
  static planFeatures(plan) {
    plan.add(["ccmp", "locl"]);
    for (let i = 0; i < FEATURES.length; i++) {
      let feature2 = FEATURES[i];
      plan.addStage(feature2, false);
    }
    plan.addStage("mset");
  }
  static reorderMarks(characters, start, end) {
    let i = start;
    for (let combiningClass of [220, 230]) {
      while (i < end && characters[i].combiningClass < combiningClass) i++;
      if (i === end) break;
      if (characters[i].combiningClass === combiningClass) {
        let j = i;
        while (j < end && characters[j].combiningClass === combiningClass && MODIFIER_COMBINING_MARKS.has(characters[j].codePoint)) j++;
        let marks = characters.splice(i, j - i);
        for (let mark of marks) mark.combiningClass = combiningClass === 220 ? 22 : 26;
        characters.splice(start, 0, ...marks);
        start += marks.length;
        i = j;
      }
    }
  }
  static assignFeatures(plan, glyphs) {
    super.assignFeatures(plan, glyphs);
    let prev = -1;
    let state = 0;
    let actions = [];
    for (let i = 0; i < glyphs.length; i++) {
      let curAction, prevAction;
      var glyph = glyphs[i];
      let type = getShapingClass(glyph.codePoints[0]);
      if (type === ShapingClasses.Transparent) {
        actions[i] = NONE;
        continue;
      }
      [prevAction, curAction, state] = STATE_TABLE[state][type];
      if (prevAction !== NONE && prev !== -1) actions[prev] = prevAction;
      actions[i] = curAction;
      prev = i;
    }
    for (let index = 0; index < glyphs.length; index++) {
      let feature2;
      var glyph = glyphs[index];
      if (feature2 = actions[index]) glyph.features[feature2] = true;
    }
  }
};
function getShapingClass(codePoint) {
  let res = trie3.get(codePoint);
  if (res) return res - 1;
  let category = getCategory(codePoint);
  if (category === "Mn" || category === "Me" || category === "Cf") return ShapingClasses.Transparent;
  return ShapingClasses.Non_Joining;
}

// node_modules/fontkit/dist/node/shapers/IndicShaper.js
var indic_default = {
  "stateTable": [
    [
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
      0,
      0,
      0,
      0
    ],
    [
      0,
      2,
      3,
      4,
      5,
      6,
      7,
      8,
      9,
      0,
      10,
      11,
      11,
      12,
      13,
      14,
      15,
      16,
      17,
      18
    ],
    [
      0,
      0,
      0,
      19,
      20,
      21,
      22,
      23,
      24,
      0,
      25,
      0,
      0,
      26,
      27,
      0,
      0,
      28,
      0,
      24
    ],
    [
      0,
      0,
      0,
      29,
      30,
      31,
      32,
      33,
      34,
      0,
      35,
      0,
      0,
      36,
      37,
      0,
      0,
      38,
      0,
      34
    ],
    [
      0,
      0,
      0,
      39,
      5,
      7,
      7,
      8,
      9,
      0,
      10,
      0,
      0,
      0,
      13,
      0,
      0,
      16,
      0,
      9
    ],
    [
      0,
      40,
      0,
      0,
      0,
      41,
      42,
      0,
      9,
      0,
      10,
      0,
      0,
      0,
      43,
      0,
      40,
      0,
      0,
      9
    ],
    [
      0,
      0,
      0,
      0,
      44,
      45,
      45,
      8,
      9,
      0,
      0,
      0,
      0,
      12,
      44,
      0,
      0,
      0,
      0,
      9
    ],
    [
      0,
      0,
      0,
      0,
      44,
      45,
      45,
      8,
      9,
      0,
      0,
      0,
      0,
      0,
      44,
      0,
      0,
      0,
      0,
      9
    ],
    [
      0,
      0,
      0,
      46,
      47,
      48,
      49,
      50,
      9,
      0,
      10,
      0,
      0,
      0,
      43,
      0,
      0,
      0,
      0,
      9
    ],
    [
      0,
      0,
      0,
      0,
      0,
      51,
      0,
      0,
      52,
      0,
      10,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      52
    ],
    [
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
      53,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0
    ],
    [
      0,
      0,
      0,
      54,
      55,
      56,
      57,
      58,
      59,
      0,
      60,
      0,
      0,
      61,
      62,
      0,
      0,
      63,
      0,
      59
    ],
    [
      0,
      0,
      0,
      4,
      5,
      7,
      7,
      8,
      9,
      0,
      10,
      0,
      0,
      0,
      13,
      0,
      0,
      16,
      0,
      9
    ],
    [
      0,
      64,
      65,
      0,
      0,
      41,
      42,
      0,
      9,
      0,
      10,
      0,
      0,
      0,
      43,
      0,
      64,
      0,
      0,
      9
    ],
    [
      0,
      2,
      3,
      4,
      5,
      6,
      7,
      8,
      9,
      0,
      10,
      11,
      11,
      12,
      13,
      0,
      2,
      16,
      0,
      9
    ],
    [
      0,
      0,
      0,
      19,
      66,
      21,
      22,
      23,
      24,
      0,
      25,
      0,
      0,
      26,
      27,
      0,
      0,
      28,
      0,
      24
    ],
    [
      0,
      0,
      0,
      0,
      67,
      68,
      68,
      8,
      9,
      0,
      10,
      0,
      0,
      0,
      69,
      0,
      0,
      0,
      0,
      9
    ],
    [
      0,
      0,
      0,
      70,
      0,
      71,
      71,
      0,
      72,
      0,
      73,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      72
    ],
    [
      0,
      0,
      0,
      0,
      0,
      51,
      0,
      0,
      52,
      0,
      10,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      52
    ],
    [
      0,
      0,
      0,
      74,
      20,
      75,
      75,
      23,
      24,
      0,
      25,
      0,
      0,
      0,
      27,
      0,
      0,
      28,
      0,
      24
    ],
    [
      0,
      76,
      0,
      0,
      0,
      77,
      78,
      0,
      24,
      0,
      25,
      0,
      0,
      0,
      79,
      0,
      76,
      0,
      0,
      24
    ],
    [
      0,
      0,
      0,
      0,
      80,
      81,
      81,
      23,
      24,
      0,
      0,
      0,
      0,
      26,
      80,
      0,
      0,
      0,
      0,
      24
    ],
    [
      0,
      0,
      0,
      19,
      20,
      21,
      75,
      23,
      24,
      0,
      25,
      0,
      0,
      26,
      27,
      0,
      0,
      28,
      0,
      24
    ],
    [
      0,
      0,
      0,
      82,
      83,
      84,
      85,
      86,
      24,
      0,
      25,
      0,
      0,
      0,
      79,
      0,
      0,
      0,
      0,
      24
    ],
    [
      0,
      0,
      0,
      0,
      0,
      87,
      0,
      0,
      88,
      0,
      25,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      88
    ],
    [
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
      89,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0
    ],
    [
      0,
      0,
      0,
      19,
      20,
      75,
      75,
      23,
      24,
      0,
      25,
      0,
      0,
      0,
      27,
      0,
      0,
      28,
      0,
      24
    ],
    [
      0,
      90,
      91,
      0,
      0,
      77,
      78,
      0,
      24,
      0,
      25,
      0,
      0,
      0,
      79,
      0,
      90,
      0,
      0,
      24
    ],
    [
      0,
      0,
      0,
      0,
      92,
      93,
      93,
      23,
      24,
      0,
      25,
      0,
      0,
      0,
      94,
      0,
      0,
      0,
      0,
      24
    ],
    [
      0,
      0,
      0,
      95,
      30,
      96,
      32,
      33,
      34,
      0,
      35,
      0,
      0,
      0,
      37,
      0,
      0,
      38,
      0,
      34
    ],
    [
      0,
      97,
      0,
      0,
      0,
      98,
      99,
      0,
      34,
      0,
      35,
      0,
      0,
      0,
      100,
      0,
      97,
      0,
      0,
      34
    ],
    [
      0,
      0,
      0,
      0,
      101,
      102,
      102,
      33,
      34,
      0,
      0,
      0,
      0,
      36,
      101,
      0,
      0,
      0,
      0,
      34
    ],
    [
      0,
      0,
      0,
      0,
      101,
      102,
      102,
      33,
      34,
      0,
      0,
      0,
      0,
      0,
      101,
      0,
      0,
      0,
      0,
      34
    ],
    [
      0,
      0,
      0,
      103,
      104,
      105,
      106,
      107,
      34,
      0,
      35,
      0,
      0,
      0,
      100,
      0,
      0,
      0,
      0,
      34
    ],
    [
      0,
      0,
      0,
      0,
      0,
      108,
      0,
      0,
      109,
      0,
      35,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      109
    ],
    [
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
      110,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0
    ],
    [
      0,
      0,
      0,
      29,
      30,
      96,
      32,
      33,
      34,
      0,
      35,
      0,
      0,
      0,
      37,
      0,
      0,
      38,
      0,
      34
    ],
    [
      0,
      111,
      112,
      0,
      0,
      98,
      99,
      0,
      34,
      0,
      35,
      0,
      0,
      0,
      100,
      0,
      111,
      0,
      0,
      34
    ],
    [
      0,
      0,
      0,
      0,
      113,
      114,
      114,
      33,
      34,
      0,
      35,
      0,
      0,
      0,
      115,
      0,
      0,
      0,
      0,
      34
    ],
    [
      0,
      0,
      0,
      0,
      5,
      7,
      7,
      8,
      9,
      0,
      10,
      0,
      0,
      0,
      13,
      0,
      0,
      16,
      0,
      9
    ],
    [
      0,
      0,
      0,
      116,
      117,
      118,
      119,
      8,
      9,
      0,
      10,
      0,
      0,
      120,
      121,
      0,
      0,
      16,
      0,
      9
    ],
    [
      0,
      0,
      0,
      0,
      0,
      122,
      122,
      0,
      9,
      0,
      10,
      0,
      0,
      0,
      43,
      0,
      0,
      0,
      0,
      9
    ],
    [
      0,
      40,
      0,
      123,
      0,
      124,
      124,
      8,
      9,
      0,
      10,
      0,
      0,
      0,
      43,
      0,
      40,
      0,
      0,
      9
    ],
    [
      0,
      125,
      65,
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
      125,
      0,
      0,
      0
    ],
    [
      0,
      40,
      0,
      0,
      0,
      122,
      126,
      0,
      9,
      0,
      10,
      0,
      0,
      0,
      43,
      0,
      40,
      0,
      0,
      9
    ],
    [
      0,
      0,
      0,
      0,
      0,
      127,
      127,
      8,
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
      0
    ],
    [
      0,
      0,
      0,
      0,
      47,
      48,
      49,
      50,
      9,
      0,
      10,
      0,
      0,
      0,
      43,
      0,
      0,
      0,
      0,
      9
    ],
    [
      0,
      0,
      0,
      0,
      0,
      48,
      48,
      50,
      9,
      0,
      10,
      0,
      0,
      0,
      43,
      0,
      0,
      0,
      0,
      9
    ],
    [
      0,
      0,
      0,
      0,
      0,
      128,
      128,
      50,
      9,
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
      9
    ],
    [
      0,
      0,
      0,
      0,
      129,
      128,
      128,
      50,
      9,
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
      9
    ],
    [
      0,
      0,
      0,
      130,
      131,
      132,
      133,
      134,
      9,
      0,
      10,
      0,
      0,
      0,
      43,
      0,
      0,
      0,
      0,
      9
    ],
    [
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
      10,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0
    ],
    [
      0,
      0,
      0,
      0,
      0,
      51,
      0,
      0,
      0,
      0,
      10,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0
    ],
    [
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
      135,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0
    ],
    [
      0,
      0,
      0,
      136,
      55,
      57,
      57,
      58,
      59,
      0,
      60,
      0,
      0,
      0,
      62,
      0,
      0,
      63,
      0,
      59
    ],
    [
      0,
      137,
      0,
      0,
      0,
      138,
      139,
      0,
      59,
      0,
      60,
      0,
      0,
      0,
      140,
      0,
      137,
      0,
      0,
      59
    ],
    [
      0,
      0,
      0,
      0,
      141,
      142,
      142,
      58,
      59,
      0,
      0,
      0,
      0,
      61,
      141,
      0,
      0,
      0,
      0,
      59
    ],
    [
      0,
      0,
      0,
      0,
      141,
      142,
      142,
      58,
      59,
      0,
      0,
      0,
      0,
      0,
      141,
      0,
      0,
      0,
      0,
      59
    ],
    [
      0,
      0,
      0,
      143,
      144,
      145,
      146,
      147,
      59,
      0,
      60,
      0,
      0,
      0,
      140,
      0,
      0,
      0,
      0,
      59
    ],
    [
      0,
      0,
      0,
      0,
      0,
      148,
      0,
      0,
      149,
      0,
      60,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      149
    ],
    [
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
      150,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0
    ],
    [
      0,
      0,
      0,
      54,
      55,
      57,
      57,
      58,
      59,
      0,
      60,
      0,
      0,
      0,
      62,
      0,
      0,
      63,
      0,
      59
    ],
    [
      0,
      151,
      152,
      0,
      0,
      138,
      139,
      0,
      59,
      0,
      60,
      0,
      0,
      0,
      140,
      0,
      151,
      0,
      0,
      59
    ],
    [
      0,
      0,
      0,
      0,
      153,
      154,
      154,
      58,
      59,
      0,
      60,
      0,
      0,
      0,
      155,
      0,
      0,
      0,
      0,
      59
    ],
    [
      0,
      0,
      0,
      156,
      117,
      157,
      158,
      8,
      9,
      0,
      10,
      0,
      0,
      159,
      121,
      0,
      0,
      16,
      0,
      9
    ],
    [
      0,
      0,
      0,
      0,
      0,
      122,
      122,
      0,
      9,
      0,
      10,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      9
    ],
    [
      0,
      76,
      3,
      4,
      5,
      160,
      161,
      8,
      162,
      0,
      163,
      0,
      11,
      12,
      164,
      0,
      76,
      16,
      0,
      162
    ],
    [
      0,
      0,
      0,
      0,
      0,
      41,
      165,
      0,
      9,
      0,
      10,
      0,
      0,
      0,
      43,
      0,
      0,
      0,
      0,
      9
    ],
    [
      0,
      0,
      0,
      0,
      166,
      45,
      45,
      8,
      9,
      0,
      0,
      0,
      0,
      0,
      166,
      0,
      0,
      0,
      0,
      9
    ],
    [
      0,
      125,
      65,
      0,
      0,
      41,
      165,
      0,
      9,
      0,
      10,
      0,
      0,
      0,
      43,
      0,
      125,
      0,
      0,
      9
    ],
    [
      0,
      0,
      0,
      0,
      0,
      71,
      71,
      0,
      72,
      0,
      73,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      72
    ],
    [
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      72,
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
      72
    ],
    [
      0,
      0,
      0,
      0,
      0,
      167,
      0,
      0,
      168,
      0,
      73,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      168
    ],
    [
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
      169,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0
    ],
    [
      0,
      0,
      0,
      0,
      20,
      75,
      75,
      23,
      24,
      0,
      25,
      0,
      0,
      0,
      27,
      0,
      0,
      28,
      0,
      24
    ],
    [
      0,
      0,
      0,
      0,
      80,
      81,
      81,
      23,
      24,
      0,
      0,
      0,
      0,
      0,
      80,
      0,
      0,
      0,
      0,
      24
    ],
    [
      0,
      0,
      0,
      170,
      171,
      172,
      173,
      23,
      24,
      0,
      25,
      0,
      0,
      174,
      175,
      0,
      0,
      28,
      0,
      24
    ],
    [
      0,
      0,
      0,
      0,
      0,
      176,
      176,
      0,
      24,
      0,
      25,
      0,
      0,
      0,
      79,
      0,
      0,
      0,
      0,
      24
    ],
    [
      0,
      76,
      0,
      177,
      0,
      178,
      178,
      23,
      24,
      0,
      25,
      0,
      0,
      0,
      79,
      0,
      76,
      0,
      0,
      24
    ],
    [
      0,
      179,
      91,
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
      179,
      0,
      0,
      0
    ],
    [
      0,
      76,
      0,
      0,
      0,
      176,
      180,
      0,
      24,
      0,
      25,
      0,
      0,
      0,
      79,
      0,
      76,
      0,
      0,
      24
    ],
    [
      0,
      0,
      0,
      0,
      0,
      181,
      181,
      23,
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
      0
    ],
    [
      0,
      0,
      0,
      0,
      83,
      84,
      85,
      86,
      24,
      0,
      25,
      0,
      0,
      0,
      79,
      0,
      0,
      0,
      0,
      24
    ],
    [
      0,
      0,
      0,
      0,
      0,
      84,
      84,
      86,
      24,
      0,
      25,
      0,
      0,
      0,
      79,
      0,
      0,
      0,
      0,
      24
    ],
    [
      0,
      0,
      0,
      0,
      0,
      182,
      182,
      86,
      24,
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
      24
    ],
    [
      0,
      0,
      0,
      0,
      183,
      182,
      182,
      86,
      24,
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
      24
    ],
    [
      0,
      0,
      0,
      184,
      185,
      186,
      187,
      188,
      24,
      0,
      25,
      0,
      0,
      0,
      79,
      0,
      0,
      0,
      0,
      24
    ],
    [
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
      25,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0
    ],
    [
      0,
      0,
      0,
      0,
      0,
      87,
      0,
      0,
      0,
      0,
      25,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0
    ],
    [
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
      189,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0
    ],
    [
      0,
      0,
      0,
      190,
      171,
      191,
      192,
      23,
      24,
      0,
      25,
      0,
      0,
      193,
      175,
      0,
      0,
      28,
      0,
      24
    ],
    [
      0,
      0,
      0,
      0,
      0,
      176,
      176,
      0,
      24,
      0,
      25,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      24
    ],
    [
      0,
      0,
      0,
      0,
      0,
      77,
      194,
      0,
      24,
      0,
      25,
      0,
      0,
      0,
      79,
      0,
      0,
      0,
      0,
      24
    ],
    [
      0,
      0,
      0,
      0,
      195,
      81,
      81,
      23,
      24,
      0,
      0,
      0,
      0,
      0,
      195,
      0,
      0,
      0,
      0,
      24
    ],
    [
      0,
      179,
      91,
      0,
      0,
      77,
      194,
      0,
      24,
      0,
      25,
      0,
      0,
      0,
      79,
      0,
      179,
      0,
      0,
      24
    ],
    [
      0,
      0,
      0,
      0,
      30,
      96,
      32,
      33,
      34,
      0,
      35,
      0,
      0,
      0,
      37,
      0,
      0,
      38,
      0,
      34
    ],
    [
      0,
      0,
      0,
      0,
      101,
      102,
      102,
      33,
      34,
      0,
      0,
      0,
      0,
      0,
      101,
      0,
      0,
      0,
      0,
      34
    ],
    [
      0,
      0,
      0,
      196,
      197,
      198,
      199,
      33,
      34,
      0,
      35,
      0,
      0,
      200,
      201,
      0,
      0,
      38,
      0,
      34
    ],
    [
      0,
      0,
      0,
      0,
      0,
      202,
      202,
      0,
      34,
      0,
      35,
      0,
      0,
      0,
      100,
      0,
      0,
      0,
      0,
      34
    ],
    [
      0,
      97,
      0,
      203,
      0,
      204,
      204,
      33,
      34,
      0,
      35,
      0,
      0,
      0,
      100,
      0,
      97,
      0,
      0,
      34
    ],
    [
      0,
      205,
      112,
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
      205,
      0,
      0,
      0
    ],
    [
      0,
      97,
      0,
      0,
      0,
      202,
      206,
      0,
      34,
      0,
      35,
      0,
      0,
      0,
      100,
      0,
      97,
      0,
      0,
      34
    ],
    [
      0,
      0,
      0,
      0,
      0,
      207,
      207,
      33,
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
      0
    ],
    [
      0,
      0,
      0,
      0,
      104,
      105,
      106,
      107,
      34,
      0,
      35,
      0,
      0,
      0,
      100,
      0,
      0,
      0,
      0,
      34
    ],
    [
      0,
      0,
      0,
      0,
      0,
      105,
      105,
      107,
      34,
      0,
      35,
      0,
      0,
      0,
      100,
      0,
      0,
      0,
      0,
      34
    ],
    [
      0,
      0,
      0,
      0,
      0,
      208,
      208,
      107,
      34,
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
      34
    ],
    [
      0,
      0,
      0,
      0,
      209,
      208,
      208,
      107,
      34,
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
      34
    ],
    [
      0,
      0,
      0,
      210,
      211,
      212,
      213,
      214,
      34,
      0,
      35,
      0,
      0,
      0,
      100,
      0,
      0,
      0,
      0,
      34
    ],
    [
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
      35,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0
    ],
    [
      0,
      0,
      0,
      0,
      0,
      108,
      0,
      0,
      0,
      0,
      35,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0
    ],
    [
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
      215,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0
    ],
    [
      0,
      0,
      0,
      216,
      197,
      217,
      218,
      33,
      34,
      0,
      35,
      0,
      0,
      219,
      201,
      0,
      0,
      38,
      0,
      34
    ],
    [
      0,
      0,
      0,
      0,
      0,
      202,
      202,
      0,
      34,
      0,
      35,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      34
    ],
    [
      0,
      0,
      0,
      0,
      0,
      98,
      220,
      0,
      34,
      0,
      35,
      0,
      0,
      0,
      100,
      0,
      0,
      0,
      0,
      34
    ],
    [
      0,
      0,
      0,
      0,
      221,
      102,
      102,
      33,
      34,
      0,
      0,
      0,
      0,
      0,
      221,
      0,
      0,
      0,
      0,
      34
    ],
    [
      0,
      205,
      112,
      0,
      0,
      98,
      220,
      0,
      34,
      0,
      35,
      0,
      0,
      0,
      100,
      0,
      205,
      0,
      0,
      34
    ],
    [
      0,
      0,
      0,
      222,
      117,
      223,
      223,
      8,
      9,
      0,
      10,
      0,
      0,
      0,
      121,
      0,
      0,
      16,
      0,
      9
    ],
    [
      0,
      224,
      0,
      0,
      0,
      41,
      225,
      0,
      9,
      0,
      10,
      0,
      0,
      0,
      43,
      0,
      224,
      0,
      0,
      9
    ],
    [
      0,
      0,
      0,
      0,
      226,
      45,
      45,
      8,
      9,
      0,
      0,
      0,
      0,
      120,
      226,
      0,
      0,
      0,
      0,
      9
    ],
    [
      0,
      0,
      0,
      116,
      117,
      118,
      223,
      8,
      9,
      0,
      10,
      0,
      0,
      120,
      121,
      0,
      0,
      16,
      0,
      9
    ],
    [
      0,
      0,
      0,
      116,
      117,
      223,
      223,
      8,
      9,
      0,
      10,
      0,
      0,
      0,
      121,
      0,
      0,
      16,
      0,
      9
    ],
    [
      0,
      227,
      65,
      0,
      0,
      41,
      225,
      0,
      9,
      0,
      10,
      0,
      0,
      0,
      43,
      0,
      227,
      0,
      0,
      9
    ],
    [
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      9,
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
      9
    ],
    [
      0,
      40,
      0,
      0,
      0,
      122,
      122,
      0,
      9,
      0,
      10,
      0,
      0,
      0,
      43,
      0,
      40,
      0,
      0,
      9
    ],
    [
      0,
      0,
      0,
      0,
      0,
      45,
      45,
      8,
      9,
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
      9
    ],
    [
      0,
      0,
      0,
      228,
      0,
      229,
      230,
      0,
      9,
      0,
      10,
      0,
      0,
      231,
      0,
      0,
      0,
      0,
      0,
      9
    ],
    [
      0,
      40,
      0,
      123,
      0,
      122,
      122,
      0,
      9,
      0,
      10,
      0,
      0,
      0,
      43,
      0,
      40,
      0,
      0,
      9
    ],
    [
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      8,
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
      0
    ],
    [
      0,
      0,
      0,
      0,
      0,
      232,
      232,
      50,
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
      0
    ],
    [
      0,
      0,
      0,
      0,
      0,
      0,
      233,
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
      0
    ],
    [
      0,
      0,
      0,
      0,
      131,
      132,
      133,
      134,
      9,
      0,
      10,
      0,
      0,
      0,
      43,
      0,
      0,
      0,
      0,
      9
    ],
    [
      0,
      0,
      0,
      0,
      0,
      132,
      132,
      134,
      9,
      0,
      10,
      0,
      0,
      0,
      43,
      0,
      0,
      0,
      0,
      9
    ],
    [
      0,
      0,
      0,
      0,
      0,
      234,
      234,
      134,
      9,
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
      9
    ],
    [
      0,
      0,
      0,
      0,
      235,
      234,
      234,
      134,
      9,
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
      9
    ],
    [
      0,
      0,
      0,
      236,
      237,
      238,
      239,
      240,
      9,
      0,
      10,
      0,
      0,
      0,
      43,
      0,
      0,
      0,
      0,
      9
    ],
    [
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
      0,
      0,
      0,
      0
    ],
    [
      0,
      0,
      0,
      0,
      55,
      57,
      57,
      58,
      59,
      0,
      60,
      0,
      0,
      0,
      62,
      0,
      0,
      63,
      0,
      59
    ],
    [
      0,
      0,
      0,
      241,
      242,
      243,
      244,
      58,
      59,
      0,
      60,
      0,
      0,
      245,
      246,
      0,
      0,
      63,
      0,
      59
    ],
    [
      0,
      0,
      0,
      0,
      0,
      247,
      247,
      0,
      59,
      0,
      60,
      0,
      0,
      0,
      140,
      0,
      0,
      0,
      0,
      59
    ],
    [
      0,
      137,
      0,
      248,
      0,
      249,
      249,
      58,
      59,
      0,
      60,
      0,
      0,
      0,
      140,
      0,
      137,
      0,
      0,
      59
    ],
    [
      0,
      250,
      152,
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
      250,
      0,
      0,
      0
    ],
    [
      0,
      137,
      0,
      0,
      0,
      247,
      251,
      0,
      59,
      0,
      60,
      0,
      0,
      0,
      140,
      0,
      137,
      0,
      0,
      59
    ],
    [
      0,
      0,
      0,
      0,
      0,
      252,
      252,
      58,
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
      0
    ],
    [
      0,
      0,
      0,
      0,
      144,
      145,
      146,
      147,
      59,
      0,
      60,
      0,
      0,
      0,
      140,
      0,
      0,
      0,
      0,
      59
    ],
    [
      0,
      0,
      0,
      0,
      0,
      145,
      145,
      147,
      59,
      0,
      60,
      0,
      0,
      0,
      140,
      0,
      0,
      0,
      0,
      59
    ],
    [
      0,
      0,
      0,
      0,
      0,
      253,
      253,
      147,
      59,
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
      59
    ],
    [
      0,
      0,
      0,
      0,
      254,
      253,
      253,
      147,
      59,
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
      59
    ],
    [
      0,
      0,
      0,
      255,
      256,
      257,
      258,
      259,
      59,
      0,
      60,
      0,
      0,
      0,
      140,
      0,
      0,
      0,
      0,
      59
    ],
    [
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
      60,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0
    ],
    [
      0,
      0,
      0,
      0,
      0,
      148,
      0,
      0,
      0,
      0,
      60,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0
    ],
    [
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
      260,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0
    ],
    [
      0,
      0,
      0,
      261,
      242,
      262,
      263,
      58,
      59,
      0,
      60,
      0,
      0,
      264,
      246,
      0,
      0,
      63,
      0,
      59
    ],
    [
      0,
      0,
      0,
      0,
      0,
      247,
      247,
      0,
      59,
      0,
      60,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      59
    ],
    [
      0,
      0,
      0,
      0,
      0,
      138,
      265,
      0,
      59,
      0,
      60,
      0,
      0,
      0,
      140,
      0,
      0,
      0,
      0,
      59
    ],
    [
      0,
      0,
      0,
      0,
      266,
      142,
      142,
      58,
      59,
      0,
      0,
      0,
      0,
      0,
      266,
      0,
      0,
      0,
      0,
      59
    ],
    [
      0,
      250,
      152,
      0,
      0,
      138,
      265,
      0,
      59,
      0,
      60,
      0,
      0,
      0,
      140,
      0,
      250,
      0,
      0,
      59
    ],
    [
      0,
      0,
      0,
      222,
      117,
      223,
      223,
      8,
      9,
      0,
      10,
      0,
      0,
      0,
      121,
      0,
      0,
      16,
      0,
      9
    ],
    [
      0,
      0,
      0,
      0,
      226,
      45,
      45,
      8,
      9,
      0,
      0,
      0,
      0,
      159,
      226,
      0,
      0,
      0,
      0,
      9
    ],
    [
      0,
      0,
      0,
      156,
      117,
      157,
      223,
      8,
      9,
      0,
      10,
      0,
      0,
      159,
      121,
      0,
      0,
      16,
      0,
      9
    ],
    [
      0,
      0,
      0,
      156,
      117,
      223,
      223,
      8,
      9,
      0,
      10,
      0,
      0,
      0,
      121,
      0,
      0,
      16,
      0,
      9
    ],
    [
      0,
      0,
      0,
      0,
      44,
      267,
      267,
      8,
      162,
      0,
      25,
      0,
      0,
      12,
      268,
      0,
      0,
      0,
      0,
      162
    ],
    [
      0,
      76,
      0,
      177,
      44,
      269,
      269,
      270,
      162,
      0,
      25,
      0,
      0,
      0,
      268,
      0,
      76,
      0,
      0,
      162
    ],
    [
      0,
      0,
      0,
      0,
      0,
      271,
      0,
      0,
      272,
      0,
      163,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      272
    ],
    [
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
      273,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0
    ],
    [
      0,
      274,
      275,
      0,
      0,
      41,
      42,
      0,
      9,
      0,
      10,
      0,
      0,
      0,
      43,
      0,
      274,
      0,
      0,
      9
    ],
    [
      0,
      0,
      0,
      41,
      0,
      124,
      124,
      8,
      9,
      0,
      10,
      0,
      0,
      0,
      43,
      0,
      0,
      0,
      0,
      9
    ],
    [
      0,
      0,
      0,
      0,
      0,
      122,
      276,
      0,
      9,
      0,
      10,
      0,
      0,
      0,
      43,
      0,
      0,
      0,
      0,
      9
    ],
    [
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
      73,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0
    ],
    [
      0,
      0,
      0,
      0,
      0,
      167,
      0,
      0,
      0,
      0,
      73,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0
    ],
    [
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
      277,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0
    ],
    [
      0,
      0,
      0,
      278,
      171,
      279,
      279,
      23,
      24,
      0,
      25,
      0,
      0,
      0,
      175,
      0,
      0,
      28,
      0,
      24
    ],
    [
      0,
      280,
      0,
      0,
      0,
      77,
      281,
      0,
      24,
      0,
      25,
      0,
      0,
      0,
      79,
      0,
      280,
      0,
      0,
      24
    ],
    [
      0,
      0,
      0,
      0,
      282,
      81,
      81,
      23,
      24,
      0,
      0,
      0,
      0,
      174,
      282,
      0,
      0,
      0,
      0,
      24
    ],
    [
      0,
      0,
      0,
      170,
      171,
      172,
      279,
      23,
      24,
      0,
      25,
      0,
      0,
      174,
      175,
      0,
      0,
      28,
      0,
      24
    ],
    [
      0,
      0,
      0,
      170,
      171,
      279,
      279,
      23,
      24,
      0,
      25,
      0,
      0,
      0,
      175,
      0,
      0,
      28,
      0,
      24
    ],
    [
      0,
      283,
      91,
      0,
      0,
      77,
      281,
      0,
      24,
      0,
      25,
      0,
      0,
      0,
      79,
      0,
      283,
      0,
      0,
      24
    ],
    [
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      24,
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
      24
    ],
    [
      0,
      76,
      0,
      0,
      0,
      176,
      176,
      0,
      24,
      0,
      25,
      0,
      0,
      0,
      79,
      0,
      76,
      0,
      0,
      24
    ],
    [
      0,
      0,
      0,
      0,
      0,
      81,
      81,
      23,
      24,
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
      24
    ],
    [
      0,
      0,
      0,
      284,
      0,
      285,
      286,
      0,
      24,
      0,
      25,
      0,
      0,
      287,
      0,
      0,
      0,
      0,
      0,
      24
    ],
    [
      0,
      76,
      0,
      177,
      0,
      176,
      176,
      0,
      24,
      0,
      25,
      0,
      0,
      0,
      79,
      0,
      76,
      0,
      0,
      24
    ],
    [
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      23,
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
      0
    ],
    [
      0,
      0,
      0,
      0,
      0,
      288,
      288,
      86,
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
      0
    ],
    [
      0,
      0,
      0,
      0,
      0,
      0,
      289,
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
      0
    ],
    [
      0,
      0,
      0,
      0,
      185,
      186,
      187,
      188,
      24,
      0,
      25,
      0,
      0,
      0,
      79,
      0,
      0,
      0,
      0,
      24
    ],
    [
      0,
      0,
      0,
      0,
      0,
      186,
      186,
      188,
      24,
      0,
      25,
      0,
      0,
      0,
      79,
      0,
      0,
      0,
      0,
      24
    ],
    [
      0,
      0,
      0,
      0,
      0,
      290,
      290,
      188,
      24,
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
      24
    ],
    [
      0,
      0,
      0,
      0,
      291,
      290,
      290,
      188,
      24,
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
      24
    ],
    [
      0,
      0,
      0,
      292,
      293,
      294,
      295,
      296,
      24,
      0,
      25,
      0,
      0,
      0,
      79,
      0,
      0,
      0,
      0,
      24
    ],
    [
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
      0,
      0,
      0,
      0
    ],
    [
      0,
      0,
      0,
      278,
      171,
      279,
      279,
      23,
      24,
      0,
      25,
      0,
      0,
      0,
      175,
      0,
      0,
      28,
      0,
      24
    ],
    [
      0,
      0,
      0,
      0,
      282,
      81,
      81,
      23,
      24,
      0,
      0,
      0,
      0,
      193,
      282,
      0,
      0,
      0,
      0,
      24
    ],
    [
      0,
      0,
      0,
      190,
      171,
      191,
      279,
      23,
      24,
      0,
      25,
      0,
      0,
      193,
      175,
      0,
      0,
      28,
      0,
      24
    ],
    [
      0,
      0,
      0,
      190,
      171,
      279,
      279,
      23,
      24,
      0,
      25,
      0,
      0,
      0,
      175,
      0,
      0,
      28,
      0,
      24
    ],
    [
      0,
      0,
      0,
      77,
      0,
      178,
      178,
      23,
      24,
      0,
      25,
      0,
      0,
      0,
      79,
      0,
      0,
      0,
      0,
      24
    ],
    [
      0,
      0,
      0,
      0,
      0,
      176,
      297,
      0,
      24,
      0,
      25,
      0,
      0,
      0,
      79,
      0,
      0,
      0,
      0,
      24
    ],
    [
      0,
      0,
      0,
      298,
      197,
      299,
      299,
      33,
      34,
      0,
      35,
      0,
      0,
      0,
      201,
      0,
      0,
      38,
      0,
      34
    ],
    [
      0,
      300,
      0,
      0,
      0,
      98,
      301,
      0,
      34,
      0,
      35,
      0,
      0,
      0,
      100,
      0,
      300,
      0,
      0,
      34
    ],
    [
      0,
      0,
      0,
      0,
      302,
      102,
      102,
      33,
      34,
      0,
      0,
      0,
      0,
      200,
      302,
      0,
      0,
      0,
      0,
      34
    ],
    [
      0,
      0,
      0,
      196,
      197,
      198,
      299,
      33,
      34,
      0,
      35,
      0,
      0,
      200,
      201,
      0,
      0,
      38,
      0,
      34
    ],
    [
      0,
      0,
      0,
      196,
      197,
      299,
      299,
      33,
      34,
      0,
      35,
      0,
      0,
      0,
      201,
      0,
      0,
      38,
      0,
      34
    ],
    [
      0,
      303,
      112,
      0,
      0,
      98,
      301,
      0,
      34,
      0,
      35,
      0,
      0,
      0,
      100,
      0,
      303,
      0,
      0,
      34
    ],
    [
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      34,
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
      34
    ],
    [
      0,
      97,
      0,
      0,
      0,
      202,
      202,
      0,
      34,
      0,
      35,
      0,
      0,
      0,
      100,
      0,
      97,
      0,
      0,
      34
    ],
    [
      0,
      0,
      0,
      0,
      0,
      102,
      102,
      33,
      34,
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
      34
    ],
    [
      0,
      0,
      0,
      304,
      0,
      305,
      306,
      0,
      34,
      0,
      35,
      0,
      0,
      307,
      0,
      0,
      0,
      0,
      0,
      34
    ],
    [
      0,
      97,
      0,
      203,
      0,
      202,
      202,
      0,
      34,
      0,
      35,
      0,
      0,
      0,
      100,
      0,
      97,
      0,
      0,
      34
    ],
    [
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      33,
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
      0
    ],
    [
      0,
      0,
      0,
      0,
      0,
      308,
      308,
      107,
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
      0
    ],
    [
      0,
      0,
      0,
      0,
      0,
      0,
      309,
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
      0
    ],
    [
      0,
      0,
      0,
      0,
      211,
      212,
      213,
      214,
      34,
      0,
      35,
      0,
      0,
      0,
      100,
      0,
      0,
      0,
      0,
      34
    ],
    [
      0,
      0,
      0,
      0,
      0,
      212,
      212,
      214,
      34,
      0,
      35,
      0,
      0,
      0,
      100,
      0,
      0,
      0,
      0,
      34
    ],
    [
      0,
      0,
      0,
      0,
      0,
      310,
      310,
      214,
      34,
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
      34
    ],
    [
      0,
      0,
      0,
      0,
      311,
      310,
      310,
      214,
      34,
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
      34
    ],
    [
      0,
      0,
      0,
      312,
      313,
      314,
      315,
      316,
      34,
      0,
      35,
      0,
      0,
      0,
      100,
      0,
      0,
      0,
      0,
      34
    ],
    [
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
      0,
      0,
      0,
      0
    ],
    [
      0,
      0,
      0,
      298,
      197,
      299,
      299,
      33,
      34,
      0,
      35,
      0,
      0,
      0,
      201,
      0,
      0,
      38,
      0,
      34
    ],
    [
      0,
      0,
      0,
      0,
      302,
      102,
      102,
      33,
      34,
      0,
      0,
      0,
      0,
      219,
      302,
      0,
      0,
      0,
      0,
      34
    ],
    [
      0,
      0,
      0,
      216,
      197,
      217,
      299,
      33,
      34,
      0,
      35,
      0,
      0,
      219,
      201,
      0,
      0,
      38,
      0,
      34
    ],
    [
      0,
      0,
      0,
      216,
      197,
      299,
      299,
      33,
      34,
      0,
      35,
      0,
      0,
      0,
      201,
      0,
      0,
      38,
      0,
      34
    ],
    [
      0,
      0,
      0,
      98,
      0,
      204,
      204,
      33,
      34,
      0,
      35,
      0,
      0,
      0,
      100,
      0,
      0,
      0,
      0,
      34
    ],
    [
      0,
      0,
      0,
      0,
      0,
      202,
      317,
      0,
      34,
      0,
      35,
      0,
      0,
      0,
      100,
      0,
      0,
      0,
      0,
      34
    ],
    [
      0,
      0,
      0,
      0,
      117,
      223,
      223,
      8,
      9,
      0,
      10,
      0,
      0,
      0,
      121,
      0,
      0,
      16,
      0,
      9
    ],
    [
      0,
      0,
      0,
      0,
      226,
      45,
      45,
      8,
      9,
      0,
      0,
      0,
      0,
      0,
      226,
      0,
      0,
      0,
      0,
      9
    ],
    [
      0,
      0,
      0,
      318,
      319,
      320,
      321,
      8,
      9,
      0,
      10,
      0,
      0,
      322,
      323,
      0,
      0,
      16,
      0,
      9
    ],
    [
      0,
      224,
      0,
      324,
      0,
      124,
      124,
      8,
      9,
      0,
      10,
      0,
      0,
      0,
      43,
      0,
      224,
      0,
      0,
      9
    ],
    [
      0,
      224,
      0,
      0,
      0,
      122,
      325,
      0,
      9,
      0,
      10,
      0,
      0,
      0,
      43,
      0,
      224,
      0,
      0,
      9
    ],
    [
      0,
      0,
      0,
      326,
      319,
      327,
      328,
      8,
      9,
      0,
      10,
      0,
      0,
      329,
      323,
      0,
      0,
      16,
      0,
      9
    ],
    [
      0,
      0,
      0,
      65,
      0,
      122,
      122,
      0,
      9,
      0,
      10,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      9
    ],
    [
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      9,
      0,
      0,
      0,
      0,
      231,
      0,
      0,
      0,
      0,
      0,
      9
    ],
    [
      0,
      0,
      0,
      228,
      0,
      229,
      122,
      0,
      9,
      0,
      10,
      0,
      0,
      231,
      0,
      0,
      0,
      0,
      0,
      9
    ],
    [
      0,
      0,
      0,
      228,
      0,
      122,
      122,
      0,
      9,
      0,
      10,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      9
    ],
    [
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      50,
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
      0
    ],
    [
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
      47,
      0,
      0,
      0
    ],
    [
      0,
      0,
      0,
      0,
      0,
      330,
      330,
      134,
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
      0
    ],
    [
      0,
      0,
      0,
      0,
      0,
      0,
      331,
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
      0
    ],
    [
      0,
      0,
      0,
      0,
      237,
      238,
      239,
      240,
      9,
      0,
      10,
      0,
      0,
      0,
      43,
      0,
      0,
      0,
      0,
      9
    ],
    [
      0,
      0,
      0,
      0,
      0,
      238,
      238,
      240,
      9,
      0,
      10,
      0,
      0,
      0,
      43,
      0,
      0,
      0,
      0,
      9
    ],
    [
      0,
      0,
      0,
      0,
      0,
      332,
      332,
      240,
      9,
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
      9
    ],
    [
      0,
      0,
      0,
      0,
      333,
      332,
      332,
      240,
      9,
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
      9
    ],
    [
      0,
      0,
      0,
      334,
      41,
      122,
      335,
      0,
      9,
      0,
      10,
      0,
      0,
      0,
      43,
      0,
      0,
      0,
      0,
      9
    ],
    [
      0,
      0,
      0,
      336,
      242,
      337,
      337,
      58,
      59,
      0,
      60,
      0,
      0,
      0,
      246,
      0,
      0,
      63,
      0,
      59
    ],
    [
      0,
      338,
      0,
      0,
      0,
      138,
      339,
      0,
      59,
      0,
      60,
      0,
      0,
      0,
      140,
      0,
      338,
      0,
      0,
      59
    ],
    [
      0,
      0,
      0,
      0,
      340,
      142,
      142,
      58,
      59,
      0,
      0,
      0,
      0,
      245,
      340,
      0,
      0,
      0,
      0,
      59
    ],
    [
      0,
      0,
      0,
      241,
      242,
      243,
      337,
      58,
      59,
      0,
      60,
      0,
      0,
      245,
      246,
      0,
      0,
      63,
      0,
      59
    ],
    [
      0,
      0,
      0,
      241,
      242,
      337,
      337,
      58,
      59,
      0,
      60,
      0,
      0,
      0,
      246,
      0,
      0,
      63,
      0,
      59
    ],
    [
      0,
      341,
      152,
      0,
      0,
      138,
      339,
      0,
      59,
      0,
      60,
      0,
      0,
      0,
      140,
      0,
      341,
      0,
      0,
      59
    ],
    [
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      59,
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
      59
    ],
    [
      0,
      137,
      0,
      0,
      0,
      247,
      247,
      0,
      59,
      0,
      60,
      0,
      0,
      0,
      140,
      0,
      137,
      0,
      0,
      59
    ],
    [
      0,
      0,
      0,
      0,
      0,
      142,
      142,
      58,
      59,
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
      59
    ],
    [
      0,
      0,
      0,
      342,
      0,
      343,
      344,
      0,
      59,
      0,
      60,
      0,
      0,
      345,
      0,
      0,
      0,
      0,
      0,
      59
    ],
    [
      0,
      137,
      0,
      248,
      0,
      247,
      247,
      0,
      59,
      0,
      60,
      0,
      0,
      0,
      140,
      0,
      137,
      0,
      0,
      59
    ],
    [
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      58,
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
      0
    ],
    [
      0,
      0,
      0,
      0,
      0,
      346,
      346,
      147,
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
      0
    ],
    [
      0,
      0,
      0,
      0,
      0,
      0,
      347,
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
      0
    ],
    [
      0,
      0,
      0,
      0,
      256,
      257,
      258,
      259,
      59,
      0,
      60,
      0,
      0,
      0,
      140,
      0,
      0,
      0,
      0,
      59
    ],
    [
      0,
      0,
      0,
      0,
      0,
      257,
      257,
      259,
      59,
      0,
      60,
      0,
      0,
      0,
      140,
      0,
      0,
      0,
      0,
      59
    ],
    [
      0,
      0,
      0,
      0,
      0,
      348,
      348,
      259,
      59,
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
      59
    ],
    [
      0,
      0,
      0,
      0,
      349,
      348,
      348,
      259,
      59,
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
      59
    ],
    [
      0,
      0,
      0,
      350,
      351,
      352,
      353,
      354,
      59,
      0,
      60,
      0,
      0,
      0,
      140,
      0,
      0,
      0,
      0,
      59
    ],
    [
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
      0,
      0,
      0,
      0
    ],
    [
      0,
      0,
      0,
      336,
      242,
      337,
      337,
      58,
      59,
      0,
      60,
      0,
      0,
      0,
      246,
      0,
      0,
      63,
      0,
      59
    ],
    [
      0,
      0,
      0,
      0,
      340,
      142,
      142,
      58,
      59,
      0,
      0,
      0,
      0,
      264,
      340,
      0,
      0,
      0,
      0,
      59
    ],
    [
      0,
      0,
      0,
      261,
      242,
      262,
      337,
      58,
      59,
      0,
      60,
      0,
      0,
      264,
      246,
      0,
      0,
      63,
      0,
      59
    ],
    [
      0,
      0,
      0,
      261,
      242,
      337,
      337,
      58,
      59,
      0,
      60,
      0,
      0,
      0,
      246,
      0,
      0,
      63,
      0,
      59
    ],
    [
      0,
      0,
      0,
      138,
      0,
      249,
      249,
      58,
      59,
      0,
      60,
      0,
      0,
      0,
      140,
      0,
      0,
      0,
      0,
      59
    ],
    [
      0,
      0,
      0,
      0,
      0,
      247,
      355,
      0,
      59,
      0,
      60,
      0,
      0,
      0,
      140,
      0,
      0,
      0,
      0,
      59
    ],
    [
      0,
      0,
      0,
      0,
      0,
      127,
      127,
      8,
      24,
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
      24
    ],
    [
      0,
      356,
      91,
      0,
      0,
      122,
      126,
      0,
      9,
      0,
      10,
      0,
      0,
      0,
      43,
      0,
      356,
      0,
      0,
      9
    ],
    [
      0,
      0,
      0,
      0,
      0,
      357,
      357,
      270,
      24,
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
      24
    ],
    [
      0,
      0,
      0,
      358,
      359,
      360,
      361,
      362,
      162,
      0,
      163,
      0,
      0,
      0,
      363,
      0,
      0,
      0,
      0,
      162
    ],
    [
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
      163,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0
    ],
    [
      0,
      0,
      0,
      0,
      0,
      271,
      0,
      0,
      0,
      0,
      163,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0
    ],
    [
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
      364,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0
    ],
    [
      0,
      0,
      0,
      365,
      117,
      366,
      367,
      8,
      162,
      0,
      163,
      0,
      0,
      368,
      121,
      0,
      0,
      16,
      0,
      162
    ],
    [
      0,
      0,
      0,
      0,
      0,
      369,
      369,
      0,
      162,
      0,
      163,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      162
    ],
    [
      0,
      0,
      0,
      41,
      0,
      122,
      122,
      0,
      9,
      0,
      10,
      0,
      0,
      0,
      43,
      0,
      0,
      0,
      0,
      9
    ],
    [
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
      0,
      0,
      0,
      0
    ],
    [
      0,
      0,
      0,
      0,
      171,
      279,
      279,
      23,
      24,
      0,
      25,
      0,
      0,
      0,
      175,
      0,
      0,
      28,
      0,
      24
    ],
    [
      0,
      0,
      0,
      0,
      282,
      81,
      81,
      23,
      24,
      0,
      0,
      0,
      0,
      0,
      282,
      0,
      0,
      0,
      0,
      24
    ],
    [
      0,
      0,
      0,
      370,
      371,
      372,
      373,
      23,
      24,
      0,
      25,
      0,
      0,
      374,
      375,
      0,
      0,
      28,
      0,
      24
    ],
    [
      0,
      280,
      0,
      376,
      0,
      178,
      178,
      23,
      24,
      0,
      25,
      0,
      0,
      0,
      79,
      0,
      280,
      0,
      0,
      24
    ],
    [
      0,
      280,
      0,
      0,
      0,
      176,
      377,
      0,
      24,
      0,
      25,
      0,
      0,
      0,
      79,
      0,
      280,
      0,
      0,
      24
    ],
    [
      0,
      0,
      0,
      378,
      371,
      379,
      380,
      23,
      24,
      0,
      25,
      0,
      0,
      381,
      375,
      0,
      0,
      28,
      0,
      24
    ],
    [
      0,
      0,
      0,
      91,
      0,
      176,
      176,
      0,
      24,
      0,
      25,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      24
    ],
    [
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      24,
      0,
      0,
      0,
      0,
      287,
      0,
      0,
      0,
      0,
      0,
      24
    ],
    [
      0,
      0,
      0,
      284,
      0,
      285,
      176,
      0,
      24,
      0,
      25,
      0,
      0,
      287,
      0,
      0,
      0,
      0,
      0,
      24
    ],
    [
      0,
      0,
      0,
      284,
      0,
      176,
      176,
      0,
      24,
      0,
      25,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      24
    ],
    [
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      86,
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
      0
    ],
    [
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
      83,
      0,
      0,
      0
    ],
    [
      0,
      0,
      0,
      0,
      0,
      382,
      382,
      188,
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
      0
    ],
    [
      0,
      0,
      0,
      0,
      0,
      0,
      383,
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
      0
    ],
    [
      0,
      0,
      0,
      0,
      293,
      294,
      295,
      296,
      24,
      0,
      25,
      0,
      0,
      0,
      79,
      0,
      0,
      0,
      0,
      24
    ],
    [
      0,
      0,
      0,
      0,
      0,
      294,
      294,
      296,
      24,
      0,
      25,
      0,
      0,
      0,
      79,
      0,
      0,
      0,
      0,
      24
    ],
    [
      0,
      0,
      0,
      0,
      0,
      384,
      384,
      296,
      24,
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
      24
    ],
    [
      0,
      0,
      0,
      0,
      385,
      384,
      384,
      296,
      24,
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
      24
    ],
    [
      0,
      0,
      0,
      386,
      77,
      176,
      387,
      0,
      24,
      0,
      25,
      0,
      0,
      0,
      79,
      0,
      0,
      0,
      0,
      24
    ],
    [
      0,
      0,
      0,
      77,
      0,
      176,
      176,
      0,
      24,
      0,
      25,
      0,
      0,
      0,
      79,
      0,
      0,
      0,
      0,
      24
    ],
    [
      0,
      0,
      0,
      0,
      197,
      299,
      299,
      33,
      34,
      0,
      35,
      0,
      0,
      0,
      201,
      0,
      0,
      38,
      0,
      34
    ],
    [
      0,
      0,
      0,
      0,
      302,
      102,
      102,
      33,
      34,
      0,
      0,
      0,
      0,
      0,
      302,
      0,
      0,
      0,
      0,
      34
    ],
    [
      0,
      0,
      0,
      388,
      389,
      390,
      391,
      33,
      34,
      0,
      35,
      0,
      0,
      392,
      393,
      0,
      0,
      38,
      0,
      34
    ],
    [
      0,
      300,
      0,
      394,
      0,
      204,
      204,
      33,
      34,
      0,
      35,
      0,
      0,
      0,
      100,
      0,
      300,
      0,
      0,
      34
    ],
    [
      0,
      300,
      0,
      0,
      0,
      202,
      395,
      0,
      34,
      0,
      35,
      0,
      0,
      0,
      100,
      0,
      300,
      0,
      0,
      34
    ],
    [
      0,
      0,
      0,
      396,
      389,
      397,
      398,
      33,
      34,
      0,
      35,
      0,
      0,
      399,
      393,
      0,
      0,
      38,
      0,
      34
    ],
    [
      0,
      0,
      0,
      112,
      0,
      202,
      202,
      0,
      34,
      0,
      35,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      34
    ],
    [
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      34,
      0,
      0,
      0,
      0,
      307,
      0,
      0,
      0,
      0,
      0,
      34
    ],
    [
      0,
      0,
      0,
      304,
      0,
      305,
      202,
      0,
      34,
      0,
      35,
      0,
      0,
      307,
      0,
      0,
      0,
      0,
      0,
      34
    ],
    [
      0,
      0,
      0,
      304,
      0,
      202,
      202,
      0,
      34,
      0,
      35,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      34
    ],
    [
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      107,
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
      0
    ],
    [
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
      104,
      0,
      0,
      0
    ],
    [
      0,
      0,
      0,
      0,
      0,
      400,
      400,
      214,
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
      0
    ],
    [
      0,
      0,
      0,
      0,
      0,
      0,
      401,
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
      0
    ],
    [
      0,
      0,
      0,
      0,
      313,
      314,
      315,
      316,
      34,
      0,
      35,
      0,
      0,
      0,
      100,
      0,
      0,
      0,
      0,
      34
    ],
    [
      0,
      0,
      0,
      0,
      0,
      314,
      314,
      316,
      34,
      0,
      35,
      0,
      0,
      0,
      100,
      0,
      0,
      0,
      0,
      34
    ],
    [
      0,
      0,
      0,
      0,
      0,
      402,
      402,
      316,
      34,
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
      34
    ],
    [
      0,
      0,
      0,
      0,
      403,
      402,
      402,
      316,
      34,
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
      34
    ],
    [
      0,
      0,
      0,
      404,
      98,
      202,
      405,
      0,
      34,
      0,
      35,
      0,
      0,
      0,
      100,
      0,
      0,
      0,
      0,
      34
    ],
    [
      0,
      0,
      0,
      98,
      0,
      202,
      202,
      0,
      34,
      0,
      35,
      0,
      0,
      0,
      100,
      0,
      0,
      0,
      0,
      34
    ],
    [
      0,
      0,
      0,
      406,
      319,
      407,
      407,
      8,
      9,
      0,
      10,
      0,
      0,
      0,
      323,
      0,
      0,
      16,
      0,
      9
    ],
    [
      0,
      408,
      0,
      0,
      0,
      41,
      409,
      0,
      9,
      0,
      10,
      0,
      0,
      0,
      43,
      0,
      408,
      0,
      0,
      9
    ],
    [
      0,
      0,
      0,
      0,
      410,
      45,
      45,
      8,
      9,
      0,
      0,
      0,
      0,
      322,
      410,
      0,
      0,
      0,
      0,
      9
    ],
    [
      0,
      0,
      0,
      318,
      319,
      320,
      407,
      8,
      9,
      0,
      10,
      0,
      0,
      322,
      323,
      0,
      0,
      16,
      0,
      9
    ],
    [
      0,
      0,
      0,
      318,
      319,
      407,
      407,
      8,
      9,
      0,
      10,
      0,
      0,
      0,
      323,
      0,
      0,
      16,
      0,
      9
    ],
    [
      0,
      411,
      65,
      0,
      0,
      41,
      409,
      0,
      9,
      0,
      10,
      0,
      0,
      0,
      43,
      0,
      411,
      0,
      0,
      9
    ],
    [
      0,
      224,
      0,
      0,
      0,
      122,
      122,
      0,
      9,
      0,
      10,
      0,
      0,
      0,
      43,
      0,
      224,
      0,
      0,
      9
    ],
    [
      0,
      224,
      0,
      324,
      0,
      122,
      122,
      0,
      9,
      0,
      10,
      0,
      0,
      0,
      43,
      0,
      224,
      0,
      0,
      9
    ],
    [
      0,
      0,
      0,
      406,
      319,
      407,
      407,
      8,
      9,
      0,
      10,
      0,
      0,
      0,
      323,
      0,
      0,
      16,
      0,
      9
    ],
    [
      0,
      0,
      0,
      0,
      410,
      45,
      45,
      8,
      9,
      0,
      0,
      0,
      0,
      329,
      410,
      0,
      0,
      0,
      0,
      9
    ],
    [
      0,
      0,
      0,
      326,
      319,
      327,
      407,
      8,
      9,
      0,
      10,
      0,
      0,
      329,
      323,
      0,
      0,
      16,
      0,
      9
    ],
    [
      0,
      0,
      0,
      326,
      319,
      407,
      407,
      8,
      9,
      0,
      10,
      0,
      0,
      0,
      323,
      0,
      0,
      16,
      0,
      9
    ],
    [
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      134,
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
      0
    ],
    [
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
      131,
      0,
      0,
      0
    ],
    [
      0,
      0,
      0,
      0,
      0,
      412,
      412,
      240,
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
      0
    ],
    [
      0,
      0,
      0,
      0,
      0,
      0,
      413,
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
      0
    ],
    [
      0,
      0,
      0,
      0,
      41,
      122,
      335,
      0,
      9,
      0,
      10,
      0,
      0,
      0,
      43,
      0,
      0,
      0,
      0,
      9
    ],
    [
      0,
      0,
      0,
      0,
      414,
      0,
      0,
      0,
      9,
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
      9
    ],
    [
      0,
      0,
      0,
      0,
      242,
      337,
      337,
      58,
      59,
      0,
      60,
      0,
      0,
      0,
      246,
      0,
      0,
      63,
      0,
      59
    ],
    [
      0,
      0,
      0,
      0,
      340,
      142,
      142,
      58,
      59,
      0,
      0,
      0,
      0,
      0,
      340,
      0,
      0,
      0,
      0,
      59
    ],
    [
      0,
      0,
      0,
      415,
      416,
      417,
      418,
      58,
      59,
      0,
      60,
      0,
      0,
      419,
      420,
      0,
      0,
      63,
      0,
      59
    ],
    [
      0,
      338,
      0,
      421,
      0,
      249,
      249,
      58,
      59,
      0,
      60,
      0,
      0,
      0,
      140,
      0,
      338,
      0,
      0,
      59
    ],
    [
      0,
      338,
      0,
      0,
      0,
      247,
      422,
      0,
      59,
      0,
      60,
      0,
      0,
      0,
      140,
      0,
      338,
      0,
      0,
      59
    ],
    [
      0,
      0,
      0,
      423,
      416,
      424,
      425,
      58,
      59,
      0,
      60,
      0,
      0,
      426,
      420,
      0,
      0,
      63,
      0,
      59
    ],
    [
      0,
      0,
      0,
      152,
      0,
      247,
      247,
      0,
      59,
      0,
      60,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      59
    ],
    [
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      59,
      0,
      0,
      0,
      0,
      345,
      0,
      0,
      0,
      0,
      0,
      59
    ],
    [
      0,
      0,
      0,
      342,
      0,
      343,
      247,
      0,
      59,
      0,
      60,
      0,
      0,
      345,
      0,
      0,
      0,
      0,
      0,
      59
    ],
    [
      0,
      0,
      0,
      342,
      0,
      247,
      247,
      0,
      59,
      0,
      60,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      59
    ],
    [
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      147,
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
      0
    ],
    [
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
      144,
      0,
      0,
      0
    ],
    [
      0,
      0,
      0,
      0,
      0,
      427,
      427,
      259,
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
      0
    ],
    [
      0,
      0,
      0,
      0,
      0,
      0,
      428,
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
      0
    ],
    [
      0,
      0,
      0,
      0,
      351,
      352,
      353,
      354,
      59,
      0,
      60,
      0,
      0,
      0,
      140,
      0,
      0,
      0,
      0,
      59
    ],
    [
      0,
      0,
      0,
      0,
      0,
      352,
      352,
      354,
      59,
      0,
      60,
      0,
      0,
      0,
      140,
      0,
      0,
      0,
      0,
      59
    ],
    [
      0,
      0,
      0,
      0,
      0,
      429,
      429,
      354,
      59,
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
      59
    ],
    [
      0,
      0,
      0,
      0,
      430,
      429,
      429,
      354,
      59,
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
      59
    ],
    [
      0,
      0,
      0,
      431,
      138,
      247,
      432,
      0,
      59,
      0,
      60,
      0,
      0,
      0,
      140,
      0,
      0,
      0,
      0,
      59
    ],
    [
      0,
      0,
      0,
      138,
      0,
      247,
      247,
      0,
      59,
      0,
      60,
      0,
      0,
      0,
      140,
      0,
      0,
      0,
      0,
      59
    ],
    [
      0,
      0,
      0,
      433,
      117,
      434,
      435,
      8,
      162,
      0,
      163,
      0,
      0,
      436,
      121,
      0,
      0,
      16,
      0,
      162
    ],
    [
      0,
      0,
      0,
      0,
      0,
      181,
      181,
      270,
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
      0
    ],
    [
      0,
      0,
      0,
      0,
      359,
      360,
      361,
      362,
      162,
      0,
      163,
      0,
      0,
      0,
      363,
      0,
      0,
      0,
      0,
      162
    ],
    [
      0,
      0,
      0,
      0,
      0,
      360,
      360,
      362,
      162,
      0,
      163,
      0,
      0,
      0,
      363,
      0,
      0,
      0,
      0,
      162
    ],
    [
      0,
      0,
      0,
      0,
      0,
      437,
      437,
      362,
      162,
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
      162
    ],
    [
      0,
      0,
      0,
      0,
      438,
      437,
      437,
      362,
      162,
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
      162
    ],
    [
      0,
      0,
      0,
      439,
      440,
      441,
      442,
      443,
      162,
      0,
      163,
      0,
      0,
      0,
      363,
      0,
      0,
      0,
      0,
      162
    ],
    [
      0,
      444,
      275,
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
      444,
      0,
      0,
      0
    ],
    [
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
      0,
      0,
      0,
      0
    ],
    [
      0,
      0,
      0,
      445,
      117,
      446,
      446,
      8,
      162,
      0,
      163,
      0,
      0,
      0,
      121,
      0,
      0,
      16,
      0,
      162
    ],
    [
      0,
      0,
      0,
      0,
      226,
      45,
      45,
      8,
      162,
      0,
      0,
      0,
      0,
      368,
      226,
      0,
      0,
      0,
      0,
      162
    ],
    [
      0,
      0,
      0,
      365,
      117,
      366,
      446,
      8,
      162,
      0,
      163,
      0,
      0,
      368,
      121,
      0,
      0,
      16,
      0,
      162
    ],
    [
      0,
      0,
      0,
      365,
      117,
      446,
      446,
      8,
      162,
      0,
      163,
      0,
      0,
      0,
      121,
      0,
      0,
      16,
      0,
      162
    ],
    [
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      162,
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
      162
    ],
    [
      0,
      0,
      0,
      447,
      371,
      448,
      448,
      23,
      24,
      0,
      25,
      0,
      0,
      0,
      375,
      0,
      0,
      28,
      0,
      24
    ],
    [
      0,
      449,
      0,
      0,
      0,
      77,
      450,
      0,
      24,
      0,
      25,
      0,
      0,
      0,
      79,
      0,
      449,
      0,
      0,
      24
    ],
    [
      0,
      0,
      0,
      0,
      451,
      81,
      81,
      23,
      24,
      0,
      0,
      0,
      0,
      374,
      451,
      0,
      0,
      0,
      0,
      24
    ],
    [
      0,
      0,
      0,
      370,
      371,
      372,
      448,
      23,
      24,
      0,
      25,
      0,
      0,
      374,
      375,
      0,
      0,
      28,
      0,
      24
    ],
    [
      0,
      0,
      0,
      370,
      371,
      448,
      448,
      23,
      24,
      0,
      25,
      0,
      0,
      0,
      375,
      0,
      0,
      28,
      0,
      24
    ],
    [
      0,
      452,
      91,
      0,
      0,
      77,
      450,
      0,
      24,
      0,
      25,
      0,
      0,
      0,
      79,
      0,
      452,
      0,
      0,
      24
    ],
    [
      0,
      280,
      0,
      0,
      0,
      176,
      176,
      0,
      24,
      0,
      25,
      0,
      0,
      0,
      79,
      0,
      280,
      0,
      0,
      24
    ],
    [
      0,
      280,
      0,
      376,
      0,
      176,
      176,
      0,
      24,
      0,
      25,
      0,
      0,
      0,
      79,
      0,
      280,
      0,
      0,
      24
    ],
    [
      0,
      0,
      0,
      447,
      371,
      448,
      448,
      23,
      24,
      0,
      25,
      0,
      0,
      0,
      375,
      0,
      0,
      28,
      0,
      24
    ],
    [
      0,
      0,
      0,
      0,
      451,
      81,
      81,
      23,
      24,
      0,
      0,
      0,
      0,
      381,
      451,
      0,
      0,
      0,
      0,
      24
    ],
    [
      0,
      0,
      0,
      378,
      371,
      379,
      448,
      23,
      24,
      0,
      25,
      0,
      0,
      381,
      375,
      0,
      0,
      28,
      0,
      24
    ],
    [
      0,
      0,
      0,
      378,
      371,
      448,
      448,
      23,
      24,
      0,
      25,
      0,
      0,
      0,
      375,
      0,
      0,
      28,
      0,
      24
    ],
    [
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      188,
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
      0
    ],
    [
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
      185,
      0,
      0,
      0
    ],
    [
      0,
      0,
      0,
      0,
      0,
      453,
      453,
      296,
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
      0
    ],
    [
      0,
      0,
      0,
      0,
      0,
      0,
      454,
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
      0
    ],
    [
      0,
      0,
      0,
      0,
      77,
      176,
      387,
      0,
      24,
      0,
      25,
      0,
      0,
      0,
      79,
      0,
      0,
      0,
      0,
      24
    ],
    [
      0,
      0,
      0,
      0,
      455,
      0,
      0,
      0,
      24,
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
      24
    ],
    [
      0,
      0,
      0,
      456,
      389,
      457,
      457,
      33,
      34,
      0,
      35,
      0,
      0,
      0,
      393,
      0,
      0,
      38,
      0,
      34
    ],
    [
      0,
      458,
      0,
      0,
      0,
      98,
      459,
      0,
      34,
      0,
      35,
      0,
      0,
      0,
      100,
      0,
      458,
      0,
      0,
      34
    ],
    [
      0,
      0,
      0,
      0,
      460,
      102,
      102,
      33,
      34,
      0,
      0,
      0,
      0,
      392,
      460,
      0,
      0,
      0,
      0,
      34
    ],
    [
      0,
      0,
      0,
      388,
      389,
      390,
      457,
      33,
      34,
      0,
      35,
      0,
      0,
      392,
      393,
      0,
      0,
      38,
      0,
      34
    ],
    [
      0,
      0,
      0,
      388,
      389,
      457,
      457,
      33,
      34,
      0,
      35,
      0,
      0,
      0,
      393,
      0,
      0,
      38,
      0,
      34
    ],
    [
      0,
      461,
      112,
      0,
      0,
      98,
      459,
      0,
      34,
      0,
      35,
      0,
      0,
      0,
      100,
      0,
      461,
      0,
      0,
      34
    ],
    [
      0,
      300,
      0,
      0,
      0,
      202,
      202,
      0,
      34,
      0,
      35,
      0,
      0,
      0,
      100,
      0,
      300,
      0,
      0,
      34
    ],
    [
      0,
      300,
      0,
      394,
      0,
      202,
      202,
      0,
      34,
      0,
      35,
      0,
      0,
      0,
      100,
      0,
      300,
      0,
      0,
      34
    ],
    [
      0,
      0,
      0,
      456,
      389,
      457,
      457,
      33,
      34,
      0,
      35,
      0,
      0,
      0,
      393,
      0,
      0,
      38,
      0,
      34
    ],
    [
      0,
      0,
      0,
      0,
      460,
      102,
      102,
      33,
      34,
      0,
      0,
      0,
      0,
      399,
      460,
      0,
      0,
      0,
      0,
      34
    ],
    [
      0,
      0,
      0,
      396,
      389,
      397,
      457,
      33,
      34,
      0,
      35,
      0,
      0,
      399,
      393,
      0,
      0,
      38,
      0,
      34
    ],
    [
      0,
      0,
      0,
      396,
      389,
      457,
      457,
      33,
      34,
      0,
      35,
      0,
      0,
      0,
      393,
      0,
      0,
      38,
      0,
      34
    ],
    [
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      214,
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
      0
    ],
    [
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
      211,
      0,
      0,
      0
    ],
    [
      0,
      0,
      0,
      0,
      0,
      462,
      462,
      316,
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
      0
    ],
    [
      0,
      0,
      0,
      0,
      0,
      0,
      463,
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
      0
    ],
    [
      0,
      0,
      0,
      0,
      98,
      202,
      405,
      0,
      34,
      0,
      35,
      0,
      0,
      0,
      100,
      0,
      0,
      0,
      0,
      34
    ],
    [
      0,
      0,
      0,
      0,
      464,
      0,
      0,
      0,
      34,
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
      34
    ],
    [
      0,
      0,
      0,
      0,
      319,
      407,
      407,
      8,
      9,
      0,
      10,
      0,
      0,
      0,
      323,
      0,
      0,
      16,
      0,
      9
    ],
    [
      0,
      0,
      0,
      0,
      410,
      45,
      45,
      8,
      9,
      0,
      0,
      0,
      0,
      0,
      410,
      0,
      0,
      0,
      0,
      9
    ],
    [
      0,
      0,
      0,
      465,
      466,
      467,
      468,
      8,
      9,
      0,
      10,
      0,
      0,
      469,
      470,
      0,
      0,
      16,
      0,
      9
    ],
    [
      0,
      408,
      0,
      471,
      0,
      124,
      124,
      8,
      9,
      0,
      10,
      0,
      0,
      0,
      43,
      0,
      408,
      0,
      0,
      9
    ],
    [
      0,
      408,
      0,
      0,
      0,
      122,
      472,
      0,
      9,
      0,
      10,
      0,
      0,
      0,
      43,
      0,
      408,
      0,
      0,
      9
    ],
    [
      0,
      0,
      0,
      473,
      466,
      474,
      475,
      8,
      9,
      0,
      10,
      0,
      0,
      476,
      470,
      0,
      0,
      16,
      0,
      9
    ],
    [
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      240,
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
      0
    ],
    [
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
      237,
      0,
      0,
      0
    ],
    [
      0,
      0,
      0,
      0,
      0,
      0,
      477,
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
      0
    ],
    [
      0,
      0,
      0,
      478,
      416,
      479,
      479,
      58,
      59,
      0,
      60,
      0,
      0,
      0,
      420,
      0,
      0,
      63,
      0,
      59
    ],
    [
      0,
      480,
      0,
      0,
      0,
      138,
      481,
      0,
      59,
      0,
      60,
      0,
      0,
      0,
      140,
      0,
      480,
      0,
      0,
      59
    ],
    [
      0,
      0,
      0,
      0,
      482,
      142,
      142,
      58,
      59,
      0,
      0,
      0,
      0,
      419,
      482,
      0,
      0,
      0,
      0,
      59
    ],
    [
      0,
      0,
      0,
      415,
      416,
      417,
      479,
      58,
      59,
      0,
      60,
      0,
      0,
      419,
      420,
      0,
      0,
      63,
      0,
      59
    ],
    [
      0,
      0,
      0,
      415,
      416,
      479,
      479,
      58,
      59,
      0,
      60,
      0,
      0,
      0,
      420,
      0,
      0,
      63,
      0,
      59
    ],
    [
      0,
      483,
      152,
      0,
      0,
      138,
      481,
      0,
      59,
      0,
      60,
      0,
      0,
      0,
      140,
      0,
      483,
      0,
      0,
      59
    ],
    [
      0,
      338,
      0,
      0,
      0,
      247,
      247,
      0,
      59,
      0,
      60,
      0,
      0,
      0,
      140,
      0,
      338,
      0,
      0,
      59
    ],
    [
      0,
      338,
      0,
      421,
      0,
      247,
      247,
      0,
      59,
      0,
      60,
      0,
      0,
      0,
      140,
      0,
      338,
      0,
      0,
      59
    ],
    [
      0,
      0,
      0,
      478,
      416,
      479,
      479,
      58,
      59,
      0,
      60,
      0,
      0,
      0,
      420,
      0,
      0,
      63,
      0,
      59
    ],
    [
      0,
      0,
      0,
      0,
      482,
      142,
      142,
      58,
      59,
      0,
      0,
      0,
      0,
      426,
      482,
      0,
      0,
      0,
      0,
      59
    ],
    [
      0,
      0,
      0,
      423,
      416,
      424,
      479,
      58,
      59,
      0,
      60,
      0,
      0,
      426,
      420,
      0,
      0,
      63,
      0,
      59
    ],
    [
      0,
      0,
      0,
      423,
      416,
      479,
      479,
      58,
      59,
      0,
      60,
      0,
      0,
      0,
      420,
      0,
      0,
      63,
      0,
      59
    ],
    [
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      259,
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
      0
    ],
    [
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
      256,
      0,
      0,
      0
    ],
    [
      0,
      0,
      0,
      0,
      0,
      484,
      484,
      354,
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
      0
    ],
    [
      0,
      0,
      0,
      0,
      0,
      0,
      485,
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
      0
    ],
    [
      0,
      0,
      0,
      0,
      138,
      247,
      432,
      0,
      59,
      0,
      60,
      0,
      0,
      0,
      140,
      0,
      0,
      0,
      0,
      59
    ],
    [
      0,
      0,
      0,
      0,
      486,
      0,
      0,
      0,
      59,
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
      59
    ],
    [
      0,
      0,
      0,
      445,
      117,
      446,
      446,
      8,
      162,
      0,
      163,
      0,
      0,
      0,
      121,
      0,
      0,
      16,
      0,
      162
    ],
    [
      0,
      0,
      0,
      0,
      226,
      45,
      45,
      8,
      162,
      0,
      0,
      0,
      0,
      436,
      226,
      0,
      0,
      0,
      0,
      162
    ],
    [
      0,
      0,
      0,
      433,
      117,
      434,
      446,
      8,
      162,
      0,
      163,
      0,
      0,
      436,
      121,
      0,
      0,
      16,
      0,
      162
    ],
    [
      0,
      0,
      0,
      433,
      117,
      446,
      446,
      8,
      162,
      0,
      163,
      0,
      0,
      0,
      121,
      0,
      0,
      16,
      0,
      162
    ],
    [
      0,
      0,
      0,
      0,
      0,
      487,
      487,
      362,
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
      0
    ],
    [
      0,
      0,
      0,
      0,
      0,
      0,
      488,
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
      0
    ],
    [
      0,
      0,
      0,
      0,
      440,
      441,
      442,
      443,
      162,
      0,
      163,
      0,
      0,
      0,
      363,
      0,
      0,
      0,
      0,
      162
    ],
    [
      0,
      0,
      0,
      0,
      0,
      441,
      441,
      443,
      162,
      0,
      163,
      0,
      0,
      0,
      363,
      0,
      0,
      0,
      0,
      162
    ],
    [
      0,
      0,
      0,
      0,
      0,
      489,
      489,
      443,
      162,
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
      162
    ],
    [
      0,
      0,
      0,
      0,
      490,
      489,
      489,
      443,
      162,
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
      162
    ],
    [
      0,
      0,
      0,
      491,
      492,
      493,
      494,
      495,
      162,
      0,
      163,
      0,
      0,
      0,
      363,
      0,
      0,
      0,
      0,
      162
    ],
    [
      0,
      0,
      0,
      496,
      0,
      497,
      498,
      0,
      162,
      0,
      163,
      0,
      0,
      499,
      0,
      0,
      0,
      0,
      0,
      162
    ],
    [
      0,
      0,
      0,
      0,
      117,
      446,
      446,
      8,
      162,
      0,
      163,
      0,
      0,
      0,
      121,
      0,
      0,
      16,
      0,
      162
    ],
    [
      0,
      0,
      0,
      0,
      226,
      45,
      45,
      8,
      162,
      0,
      0,
      0,
      0,
      0,
      226,
      0,
      0,
      0,
      0,
      162
    ],
    [
      0,
      0,
      0,
      0,
      371,
      448,
      448,
      23,
      24,
      0,
      25,
      0,
      0,
      0,
      375,
      0,
      0,
      28,
      0,
      24
    ],
    [
      0,
      0,
      0,
      0,
      451,
      81,
      81,
      23,
      24,
      0,
      0,
      0,
      0,
      0,
      451,
      0,
      0,
      0,
      0,
      24
    ],
    [
      0,
      0,
      0,
      500,
      501,
      502,
      503,
      23,
      24,
      0,
      25,
      0,
      0,
      504,
      505,
      0,
      0,
      28,
      0,
      24
    ],
    [
      0,
      449,
      0,
      506,
      0,
      178,
      178,
      23,
      24,
      0,
      25,
      0,
      0,
      0,
      79,
      0,
      449,
      0,
      0,
      24
    ],
    [
      0,
      449,
      0,
      0,
      0,
      176,
      507,
      0,
      24,
      0,
      25,
      0,
      0,
      0,
      79,
      0,
      449,
      0,
      0,
      24
    ],
    [
      0,
      0,
      0,
      508,
      501,
      509,
      510,
      23,
      24,
      0,
      25,
      0,
      0,
      511,
      505,
      0,
      0,
      28,
      0,
      24
    ],
    [
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      296,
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
      0
    ],
    [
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
      293,
      0,
      0,
      0
    ],
    [
      0,
      0,
      0,
      0,
      0,
      0,
      512,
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
      0
    ],
    [
      0,
      0,
      0,
      0,
      389,
      457,
      457,
      33,
      34,
      0,
      35,
      0,
      0,
      0,
      393,
      0,
      0,
      38,
      0,
      34
    ],
    [
      0,
      0,
      0,
      0,
      460,
      102,
      102,
      33,
      34,
      0,
      0,
      0,
      0,
      0,
      460,
      0,
      0,
      0,
      0,
      34
    ],
    [
      0,
      0,
      0,
      513,
      514,
      515,
      516,
      33,
      34,
      0,
      35,
      0,
      0,
      517,
      518,
      0,
      0,
      38,
      0,
      34
    ],
    [
      0,
      458,
      0,
      519,
      0,
      204,
      204,
      33,
      34,
      0,
      35,
      0,
      0,
      0,
      100,
      0,
      458,
      0,
      0,
      34
    ],
    [
      0,
      458,
      0,
      0,
      0,
      202,
      520,
      0,
      34,
      0,
      35,
      0,
      0,
      0,
      100,
      0,
      458,
      0,
      0,
      34
    ],
    [
      0,
      0,
      0,
      521,
      514,
      522,
      523,
      33,
      34,
      0,
      35,
      0,
      0,
      524,
      518,
      0,
      0,
      38,
      0,
      34
    ],
    [
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      316,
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
      0
    ],
    [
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
      313,
      0,
      0,
      0
    ],
    [
      0,
      0,
      0,
      0,
      0,
      0,
      525,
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
      0
    ],
    [
      0,
      0,
      0,
      526,
      466,
      527,
      527,
      8,
      9,
      0,
      10,
      0,
      0,
      0,
      470,
      0,
      0,
      16,
      0,
      9
    ],
    [
      0,
      528,
      0,
      0,
      0,
      41,
      529,
      0,
      9,
      0,
      10,
      0,
      0,
      0,
      43,
      0,
      528,
      0,
      0,
      9
    ],
    [
      0,
      0,
      0,
      0,
      530,
      45,
      45,
      8,
      9,
      0,
      0,
      0,
      0,
      469,
      530,
      0,
      0,
      0,
      0,
      9
    ],
    [
      0,
      0,
      0,
      465,
      466,
      467,
      527,
      8,
      9,
      0,
      10,
      0,
      0,
      469,
      470,
      0,
      0,
      16,
      0,
      9
    ],
    [
      0,
      0,
      0,
      465,
      466,
      527,
      527,
      8,
      9,
      0,
      10,
      0,
      0,
      0,
      470,
      0,
      0,
      16,
      0,
      9
    ],
    [
      0,
      531,
      65,
      0,
      0,
      41,
      529,
      0,
      9,
      0,
      10,
      0,
      0,
      0,
      43,
      0,
      531,
      0,
      0,
      9
    ],
    [
      0,
      408,
      0,
      0,
      0,
      122,
      122,
      0,
      9,
      0,
      10,
      0,
      0,
      0,
      43,
      0,
      408,
      0,
      0,
      9
    ],
    [
      0,
      408,
      0,
      471,
      0,
      122,
      122,
      0,
      9,
      0,
      10,
      0,
      0,
      0,
      43,
      0,
      408,
      0,
      0,
      9
    ],
    [
      0,
      0,
      0,
      526,
      466,
      527,
      527,
      8,
      9,
      0,
      10,
      0,
      0,
      0,
      470,
      0,
      0,
      16,
      0,
      9
    ],
    [
      0,
      0,
      0,
      0,
      530,
      45,
      45,
      8,
      9,
      0,
      0,
      0,
      0,
      476,
      530,
      0,
      0,
      0,
      0,
      9
    ],
    [
      0,
      0,
      0,
      473,
      466,
      474,
      527,
      8,
      9,
      0,
      10,
      0,
      0,
      476,
      470,
      0,
      0,
      16,
      0,
      9
    ],
    [
      0,
      0,
      0,
      473,
      466,
      527,
      527,
      8,
      9,
      0,
      10,
      0,
      0,
      0,
      470,
      0,
      0,
      16,
      0,
      9
    ],
    [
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
      41,
      0,
      0,
      0
    ],
    [
      0,
      0,
      0,
      0,
      416,
      479,
      479,
      58,
      59,
      0,
      60,
      0,
      0,
      0,
      420,
      0,
      0,
      63,
      0,
      59
    ],
    [
      0,
      0,
      0,
      0,
      482,
      142,
      142,
      58,
      59,
      0,
      0,
      0,
      0,
      0,
      482,
      0,
      0,
      0,
      0,
      59
    ],
    [
      0,
      0,
      0,
      532,
      533,
      534,
      535,
      58,
      59,
      0,
      60,
      0,
      0,
      536,
      537,
      0,
      0,
      63,
      0,
      59
    ],
    [
      0,
      480,
      0,
      538,
      0,
      249,
      249,
      58,
      59,
      0,
      60,
      0,
      0,
      0,
      140,
      0,
      480,
      0,
      0,
      59
    ],
    [
      0,
      480,
      0,
      0,
      0,
      247,
      539,
      0,
      59,
      0,
      60,
      0,
      0,
      0,
      140,
      0,
      480,
      0,
      0,
      59
    ],
    [
      0,
      0,
      0,
      540,
      533,
      541,
      542,
      58,
      59,
      0,
      60,
      0,
      0,
      543,
      537,
      0,
      0,
      63,
      0,
      59
    ],
    [
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      354,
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
      0
    ],
    [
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
      351,
      0,
      0,
      0
    ],
    [
      0,
      0,
      0,
      0,
      0,
      0,
      544,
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
      0
    ],
    [
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      362,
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
      0
    ],
    [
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
      359,
      0,
      0,
      0
    ],
    [
      0,
      0,
      0,
      0,
      0,
      545,
      545,
      443,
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
      0
    ],
    [
      0,
      0,
      0,
      0,
      0,
      0,
      546,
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
      0
    ],
    [
      0,
      0,
      0,
      0,
      492,
      493,
      494,
      495,
      162,
      0,
      163,
      0,
      0,
      0,
      363,
      0,
      0,
      0,
      0,
      162
    ],
    [
      0,
      0,
      0,
      0,
      0,
      493,
      493,
      495,
      162,
      0,
      163,
      0,
      0,
      0,
      363,
      0,
      0,
      0,
      0,
      162
    ],
    [
      0,
      0,
      0,
      0,
      0,
      547,
      547,
      495,
      162,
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
      162
    ],
    [
      0,
      0,
      0,
      0,
      548,
      547,
      547,
      495,
      162,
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
      162
    ],
    [
      0,
      0,
      0,
      549,
      550,
      369,
      551,
      0,
      162,
      0,
      163,
      0,
      0,
      0,
      363,
      0,
      0,
      0,
      0,
      162
    ],
    [
      0,
      0,
      0,
      275,
      0,
      369,
      369,
      0,
      162,
      0,
      163,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      162
    ],
    [
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      162,
      0,
      0,
      0,
      0,
      499,
      0,
      0,
      0,
      0,
      0,
      162
    ],
    [
      0,
      0,
      0,
      496,
      0,
      497,
      369,
      0,
      162,
      0,
      163,
      0,
      0,
      499,
      0,
      0,
      0,
      0,
      0,
      162
    ],
    [
      0,
      0,
      0,
      496,
      0,
      369,
      369,
      0,
      162,
      0,
      163,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      162
    ],
    [
      0,
      0,
      0,
      552,
      501,
      553,
      553,
      23,
      24,
      0,
      25,
      0,
      0,
      0,
      505,
      0,
      0,
      28,
      0,
      24
    ],
    [
      0,
      554,
      0,
      0,
      0,
      77,
      555,
      0,
      24,
      0,
      25,
      0,
      0,
      0,
      79,
      0,
      554,
      0,
      0,
      24
    ],
    [
      0,
      0,
      0,
      0,
      556,
      81,
      81,
      23,
      24,
      0,
      0,
      0,
      0,
      504,
      556,
      0,
      0,
      0,
      0,
      24
    ],
    [
      0,
      0,
      0,
      500,
      501,
      502,
      553,
      23,
      24,
      0,
      25,
      0,
      0,
      504,
      505,
      0,
      0,
      28,
      0,
      24
    ],
    [
      0,
      0,
      0,
      500,
      501,
      553,
      553,
      23,
      24,
      0,
      25,
      0,
      0,
      0,
      505,
      0,
      0,
      28,
      0,
      24
    ],
    [
      0,
      557,
      91,
      0,
      0,
      77,
      555,
      0,
      24,
      0,
      25,
      0,
      0,
      0,
      79,
      0,
      557,
      0,
      0,
      24
    ],
    [
      0,
      449,
      0,
      0,
      0,
      176,
      176,
      0,
      24,
      0,
      25,
      0,
      0,
      0,
      79,
      0,
      449,
      0,
      0,
      24
    ],
    [
      0,
      449,
      0,
      506,
      0,
      176,
      176,
      0,
      24,
      0,
      25,
      0,
      0,
      0,
      79,
      0,
      449,
      0,
      0,
      24
    ],
    [
      0,
      0,
      0,
      552,
      501,
      553,
      553,
      23,
      24,
      0,
      25,
      0,
      0,
      0,
      505,
      0,
      0,
      28,
      0,
      24
    ],
    [
      0,
      0,
      0,
      0,
      556,
      81,
      81,
      23,
      24,
      0,
      0,
      0,
      0,
      511,
      556,
      0,
      0,
      0,
      0,
      24
    ],
    [
      0,
      0,
      0,
      508,
      501,
      509,
      553,
      23,
      24,
      0,
      25,
      0,
      0,
      511,
      505,
      0,
      0,
      28,
      0,
      24
    ],
    [
      0,
      0,
      0,
      508,
      501,
      553,
      553,
      23,
      24,
      0,
      25,
      0,
      0,
      0,
      505,
      0,
      0,
      28,
      0,
      24
    ],
    [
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
      77,
      0,
      0,
      0
    ],
    [
      0,
      0,
      0,
      558,
      514,
      559,
      559,
      33,
      34,
      0,
      35,
      0,
      0,
      0,
      518,
      0,
      0,
      38,
      0,
      34
    ],
    [
      0,
      560,
      0,
      0,
      0,
      98,
      561,
      0,
      34,
      0,
      35,
      0,
      0,
      0,
      100,
      0,
      560,
      0,
      0,
      34
    ],
    [
      0,
      0,
      0,
      0,
      562,
      102,
      102,
      33,
      34,
      0,
      0,
      0,
      0,
      517,
      562,
      0,
      0,
      0,
      0,
      34
    ],
    [
      0,
      0,
      0,
      513,
      514,
      515,
      559,
      33,
      34,
      0,
      35,
      0,
      0,
      517,
      518,
      0,
      0,
      38,
      0,
      34
    ],
    [
      0,
      0,
      0,
      513,
      514,
      559,
      559,
      33,
      34,
      0,
      35,
      0,
      0,
      0,
      518,
      0,
      0,
      38,
      0,
      34
    ],
    [
      0,
      563,
      112,
      0,
      0,
      98,
      561,
      0,
      34,
      0,
      35,
      0,
      0,
      0,
      100,
      0,
      563,
      0,
      0,
      34
    ],
    [
      0,
      458,
      0,
      0,
      0,
      202,
      202,
      0,
      34,
      0,
      35,
      0,
      0,
      0,
      100,
      0,
      458,
      0,
      0,
      34
    ],
    [
      0,
      458,
      0,
      519,
      0,
      202,
      202,
      0,
      34,
      0,
      35,
      0,
      0,
      0,
      100,
      0,
      458,
      0,
      0,
      34
    ],
    [
      0,
      0,
      0,
      558,
      514,
      559,
      559,
      33,
      34,
      0,
      35,
      0,
      0,
      0,
      518,
      0,
      0,
      38,
      0,
      34
    ],
    [
      0,
      0,
      0,
      0,
      562,
      102,
      102,
      33,
      34,
      0,
      0,
      0,
      0,
      524,
      562,
      0,
      0,
      0,
      0,
      34
    ],
    [
      0,
      0,
      0,
      521,
      514,
      522,
      559,
      33,
      34,
      0,
      35,
      0,
      0,
      524,
      518,
      0,
      0,
      38,
      0,
      34
    ],
    [
      0,
      0,
      0,
      521,
      514,
      559,
      559,
      33,
      34,
      0,
      35,
      0,
      0,
      0,
      518,
      0,
      0,
      38,
      0,
      34
    ],
    [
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
      98,
      0,
      0,
      0
    ],
    [
      0,
      0,
      0,
      0,
      466,
      527,
      527,
      8,
      9,
      0,
      10,
      0,
      0,
      0,
      470,
      0,
      0,
      16,
      0,
      9
    ],
    [
      0,
      0,
      0,
      0,
      530,
      45,
      45,
      8,
      9,
      0,
      0,
      0,
      0,
      0,
      530,
      0,
      0,
      0,
      0,
      9
    ],
    [
      0,
      0,
      0,
      564,
      67,
      565,
      566,
      8,
      9,
      0,
      10,
      0,
      0,
      567,
      69,
      0,
      0,
      16,
      0,
      9
    ],
    [
      0,
      528,
      0,
      568,
      0,
      124,
      124,
      8,
      9,
      0,
      10,
      0,
      0,
      0,
      43,
      0,
      528,
      0,
      0,
      9
    ],
    [
      0,
      528,
      0,
      0,
      0,
      122,
      569,
      0,
      9,
      0,
      10,
      0,
      0,
      0,
      43,
      0,
      528,
      0,
      0,
      9
    ],
    [
      0,
      0,
      0,
      570,
      67,
      571,
      572,
      8,
      9,
      0,
      10,
      0,
      0,
      573,
      69,
      0,
      0,
      16,
      0,
      9
    ],
    [
      0,
      0,
      0,
      574,
      533,
      575,
      575,
      58,
      59,
      0,
      60,
      0,
      0,
      0,
      537,
      0,
      0,
      63,
      0,
      59
    ],
    [
      0,
      576,
      0,
      0,
      0,
      138,
      577,
      0,
      59,
      0,
      60,
      0,
      0,
      0,
      140,
      0,
      576,
      0,
      0,
      59
    ],
    [
      0,
      0,
      0,
      0,
      578,
      142,
      142,
      58,
      59,
      0,
      0,
      0,
      0,
      536,
      578,
      0,
      0,
      0,
      0,
      59
    ],
    [
      0,
      0,
      0,
      532,
      533,
      534,
      575,
      58,
      59,
      0,
      60,
      0,
      0,
      536,
      537,
      0,
      0,
      63,
      0,
      59
    ],
    [
      0,
      0,
      0,
      532,
      533,
      575,
      575,
      58,
      59,
      0,
      60,
      0,
      0,
      0,
      537,
      0,
      0,
      63,
      0,
      59
    ],
    [
      0,
      579,
      152,
      0,
      0,
      138,
      577,
      0,
      59,
      0,
      60,
      0,
      0,
      0,
      140,
      0,
      579,
      0,
      0,
      59
    ],
    [
      0,
      480,
      0,
      0,
      0,
      247,
      247,
      0,
      59,
      0,
      60,
      0,
      0,
      0,
      140,
      0,
      480,
      0,
      0,
      59
    ],
    [
      0,
      480,
      0,
      538,
      0,
      247,
      247,
      0,
      59,
      0,
      60,
      0,
      0,
      0,
      140,
      0,
      480,
      0,
      0,
      59
    ],
    [
      0,
      0,
      0,
      574,
      533,
      575,
      575,
      58,
      59,
      0,
      60,
      0,
      0,
      0,
      537,
      0,
      0,
      63,
      0,
      59
    ],
    [
      0,
      0,
      0,
      0,
      578,
      142,
      142,
      58,
      59,
      0,
      0,
      0,
      0,
      543,
      578,
      0,
      0,
      0,
      0,
      59
    ],
    [
      0,
      0,
      0,
      540,
      533,
      541,
      575,
      58,
      59,
      0,
      60,
      0,
      0,
      543,
      537,
      0,
      0,
      63,
      0,
      59
    ],
    [
      0,
      0,
      0,
      540,
      533,
      575,
      575,
      58,
      59,
      0,
      60,
      0,
      0,
      0,
      537,
      0,
      0,
      63,
      0,
      59
    ],
    [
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
      138,
      0,
      0,
      0
    ],
    [
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      443,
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
      0
    ],
    [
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
      440,
      0,
      0,
      0
    ],
    [
      0,
      0,
      0,
      0,
      0,
      580,
      580,
      495,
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
      0
    ],
    [
      0,
      0,
      0,
      0,
      0,
      0,
      581,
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
      0
    ],
    [
      0,
      0,
      0,
      0,
      550,
      369,
      551,
      0,
      162,
      0,
      163,
      0,
      0,
      0,
      363,
      0,
      0,
      0,
      0,
      162
    ],
    [
      0,
      0,
      0,
      0,
      0,
      369,
      369,
      0,
      162,
      0,
      163,
      0,
      0,
      0,
      363,
      0,
      0,
      0,
      0,
      162
    ],
    [
      0,
      0,
      0,
      0,
      582,
      0,
      0,
      0,
      162,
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
      162
    ],
    [
      0,
      0,
      0,
      0,
      501,
      553,
      553,
      23,
      24,
      0,
      25,
      0,
      0,
      0,
      505,
      0,
      0,
      28,
      0,
      24
    ],
    [
      0,
      0,
      0,
      0,
      556,
      81,
      81,
      23,
      24,
      0,
      0,
      0,
      0,
      0,
      556,
      0,
      0,
      0,
      0,
      24
    ],
    [
      0,
      0,
      0,
      583,
      92,
      584,
      585,
      23,
      24,
      0,
      25,
      0,
      0,
      586,
      94,
      0,
      0,
      28,
      0,
      24
    ],
    [
      0,
      554,
      0,
      587,
      0,
      178,
      178,
      23,
      24,
      0,
      25,
      0,
      0,
      0,
      79,
      0,
      554,
      0,
      0,
      24
    ],
    [
      0,
      554,
      0,
      0,
      0,
      176,
      588,
      0,
      24,
      0,
      25,
      0,
      0,
      0,
      79,
      0,
      554,
      0,
      0,
      24
    ],
    [
      0,
      0,
      0,
      589,
      92,
      590,
      591,
      23,
      24,
      0,
      25,
      0,
      0,
      592,
      94,
      0,
      0,
      28,
      0,
      24
    ],
    [
      0,
      0,
      0,
      0,
      514,
      559,
      559,
      33,
      34,
      0,
      35,
      0,
      0,
      0,
      518,
      0,
      0,
      38,
      0,
      34
    ],
    [
      0,
      0,
      0,
      0,
      562,
      102,
      102,
      33,
      34,
      0,
      0,
      0,
      0,
      0,
      562,
      0,
      0,
      0,
      0,
      34
    ],
    [
      0,
      0,
      0,
      593,
      113,
      594,
      595,
      33,
      34,
      0,
      35,
      0,
      0,
      596,
      115,
      0,
      0,
      38,
      0,
      34
    ],
    [
      0,
      560,
      0,
      597,
      0,
      204,
      204,
      33,
      34,
      0,
      35,
      0,
      0,
      0,
      100,
      0,
      560,
      0,
      0,
      34
    ],
    [
      0,
      560,
      0,
      0,
      0,
      202,
      598,
      0,
      34,
      0,
      35,
      0,
      0,
      0,
      100,
      0,
      560,
      0,
      0,
      34
    ],
    [
      0,
      0,
      0,
      599,
      113,
      600,
      601,
      33,
      34,
      0,
      35,
      0,
      0,
      602,
      115,
      0,
      0,
      38,
      0,
      34
    ],
    [
      0,
      0,
      0,
      603,
      67,
      68,
      68,
      8,
      9,
      0,
      10,
      0,
      0,
      0,
      69,
      0,
      0,
      16,
      0,
      9
    ],
    [
      0,
      0,
      0,
      0,
      166,
      45,
      45,
      8,
      9,
      0,
      0,
      0,
      0,
      567,
      166,
      0,
      0,
      0,
      0,
      9
    ],
    [
      0,
      0,
      0,
      564,
      67,
      565,
      68,
      8,
      9,
      0,
      10,
      0,
      0,
      567,
      69,
      0,
      0,
      16,
      0,
      9
    ],
    [
      0,
      0,
      0,
      564,
      67,
      68,
      68,
      8,
      9,
      0,
      10,
      0,
      0,
      0,
      69,
      0,
      0,
      16,
      0,
      9
    ],
    [
      0,
      528,
      0,
      0,
      0,
      122,
      122,
      0,
      9,
      0,
      10,
      0,
      0,
      0,
      43,
      0,
      528,
      0,
      0,
      9
    ],
    [
      0,
      528,
      0,
      568,
      0,
      122,
      122,
      0,
      9,
      0,
      10,
      0,
      0,
      0,
      43,
      0,
      528,
      0,
      0,
      9
    ],
    [
      0,
      0,
      0,
      603,
      67,
      68,
      68,
      8,
      9,
      0,
      10,
      0,
      0,
      0,
      69,
      0,
      0,
      16,
      0,
      9
    ],
    [
      0,
      0,
      0,
      0,
      166,
      45,
      45,
      8,
      9,
      0,
      0,
      0,
      0,
      573,
      166,
      0,
      0,
      0,
      0,
      9
    ],
    [
      0,
      0,
      0,
      570,
      67,
      571,
      68,
      8,
      9,
      0,
      10,
      0,
      0,
      573,
      69,
      0,
      0,
      16,
      0,
      9
    ],
    [
      0,
      0,
      0,
      570,
      67,
      68,
      68,
      8,
      9,
      0,
      10,
      0,
      0,
      0,
      69,
      0,
      0,
      16,
      0,
      9
    ],
    [
      0,
      0,
      0,
      0,
      533,
      575,
      575,
      58,
      59,
      0,
      60,
      0,
      0,
      0,
      537,
      0,
      0,
      63,
      0,
      59
    ],
    [
      0,
      0,
      0,
      0,
      578,
      142,
      142,
      58,
      59,
      0,
      0,
      0,
      0,
      0,
      578,
      0,
      0,
      0,
      0,
      59
    ],
    [
      0,
      0,
      0,
      604,
      153,
      605,
      606,
      58,
      59,
      0,
      60,
      0,
      0,
      607,
      155,
      0,
      0,
      63,
      0,
      59
    ],
    [
      0,
      576,
      0,
      608,
      0,
      249,
      249,
      58,
      59,
      0,
      60,
      0,
      0,
      0,
      140,
      0,
      576,
      0,
      0,
      59
    ],
    [
      0,
      576,
      0,
      0,
      0,
      247,
      609,
      0,
      59,
      0,
      60,
      0,
      0,
      0,
      140,
      0,
      576,
      0,
      0,
      59
    ],
    [
      0,
      0,
      0,
      610,
      153,
      611,
      612,
      58,
      59,
      0,
      60,
      0,
      0,
      613,
      155,
      0,
      0,
      63,
      0,
      59
    ],
    [
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      495,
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
      0
    ],
    [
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
      492,
      0,
      0,
      0
    ],
    [
      0,
      0,
      0,
      0,
      0,
      0,
      614,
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
      0
    ],
    [
      0,
      0,
      0,
      615,
      92,
      93,
      93,
      23,
      24,
      0,
      25,
      0,
      0,
      0,
      94,
      0,
      0,
      28,
      0,
      24
    ],
    [
      0,
      0,
      0,
      0,
      195,
      81,
      81,
      23,
      24,
      0,
      0,
      0,
      0,
      586,
      195,
      0,
      0,
      0,
      0,
      24
    ],
    [
      0,
      0,
      0,
      583,
      92,
      584,
      93,
      23,
      24,
      0,
      25,
      0,
      0,
      586,
      94,
      0,
      0,
      28,
      0,
      24
    ],
    [
      0,
      0,
      0,
      583,
      92,
      93,
      93,
      23,
      24,
      0,
      25,
      0,
      0,
      0,
      94,
      0,
      0,
      28,
      0,
      24
    ],
    [
      0,
      554,
      0,
      0,
      0,
      176,
      176,
      0,
      24,
      0,
      25,
      0,
      0,
      0,
      79,
      0,
      554,
      0,
      0,
      24
    ],
    [
      0,
      554,
      0,
      587,
      0,
      176,
      176,
      0,
      24,
      0,
      25,
      0,
      0,
      0,
      79,
      0,
      554,
      0,
      0,
      24
    ],
    [
      0,
      0,
      0,
      615,
      92,
      93,
      93,
      23,
      24,
      0,
      25,
      0,
      0,
      0,
      94,
      0,
      0,
      28,
      0,
      24
    ],
    [
      0,
      0,
      0,
      0,
      195,
      81,
      81,
      23,
      24,
      0,
      0,
      0,
      0,
      592,
      195,
      0,
      0,
      0,
      0,
      24
    ],
    [
      0,
      0,
      0,
      589,
      92,
      590,
      93,
      23,
      24,
      0,
      25,
      0,
      0,
      592,
      94,
      0,
      0,
      28,
      0,
      24
    ],
    [
      0,
      0,
      0,
      589,
      92,
      93,
      93,
      23,
      24,
      0,
      25,
      0,
      0,
      0,
      94,
      0,
      0,
      28,
      0,
      24
    ],
    [
      0,
      0,
      0,
      616,
      113,
      114,
      114,
      33,
      34,
      0,
      35,
      0,
      0,
      0,
      115,
      0,
      0,
      38,
      0,
      34
    ],
    [
      0,
      0,
      0,
      0,
      221,
      102,
      102,
      33,
      34,
      0,
      0,
      0,
      0,
      596,
      221,
      0,
      0,
      0,
      0,
      34
    ],
    [
      0,
      0,
      0,
      593,
      113,
      594,
      114,
      33,
      34,
      0,
      35,
      0,
      0,
      596,
      115,
      0,
      0,
      38,
      0,
      34
    ],
    [
      0,
      0,
      0,
      593,
      113,
      114,
      114,
      33,
      34,
      0,
      35,
      0,
      0,
      0,
      115,
      0,
      0,
      38,
      0,
      34
    ],
    [
      0,
      560,
      0,
      0,
      0,
      202,
      202,
      0,
      34,
      0,
      35,
      0,
      0,
      0,
      100,
      0,
      560,
      0,
      0,
      34
    ],
    [
      0,
      560,
      0,
      597,
      0,
      202,
      202,
      0,
      34,
      0,
      35,
      0,
      0,
      0,
      100,
      0,
      560,
      0,
      0,
      34
    ],
    [
      0,
      0,
      0,
      616,
      113,
      114,
      114,
      33,
      34,
      0,
      35,
      0,
      0,
      0,
      115,
      0,
      0,
      38,
      0,
      34
    ],
    [
      0,
      0,
      0,
      0,
      221,
      102,
      102,
      33,
      34,
      0,
      0,
      0,
      0,
      602,
      221,
      0,
      0,
      0,
      0,
      34
    ],
    [
      0,
      0,
      0,
      599,
      113,
      600,
      114,
      33,
      34,
      0,
      35,
      0,
      0,
      602,
      115,
      0,
      0,
      38,
      0,
      34
    ],
    [
      0,
      0,
      0,
      599,
      113,
      114,
      114,
      33,
      34,
      0,
      35,
      0,
      0,
      0,
      115,
      0,
      0,
      38,
      0,
      34
    ],
    [
      0,
      0,
      0,
      0,
      67,
      68,
      68,
      8,
      9,
      0,
      10,
      0,
      0,
      0,
      69,
      0,
      0,
      16,
      0,
      9
    ],
    [
      0,
      0,
      0,
      617,
      153,
      154,
      154,
      58,
      59,
      0,
      60,
      0,
      0,
      0,
      155,
      0,
      0,
      63,
      0,
      59
    ],
    [
      0,
      0,
      0,
      0,
      266,
      142,
      142,
      58,
      59,
      0,
      0,
      0,
      0,
      607,
      266,
      0,
      0,
      0,
      0,
      59
    ],
    [
      0,
      0,
      0,
      604,
      153,
      605,
      154,
      58,
      59,
      0,
      60,
      0,
      0,
      607,
      155,
      0,
      0,
      63,
      0,
      59
    ],
    [
      0,
      0,
      0,
      604,
      153,
      154,
      154,
      58,
      59,
      0,
      60,
      0,
      0,
      0,
      155,
      0,
      0,
      63,
      0,
      59
    ],
    [
      0,
      576,
      0,
      0,
      0,
      247,
      247,
      0,
      59,
      0,
      60,
      0,
      0,
      0,
      140,
      0,
      576,
      0,
      0,
      59
    ],
    [
      0,
      576,
      0,
      608,
      0,
      247,
      247,
      0,
      59,
      0,
      60,
      0,
      0,
      0,
      140,
      0,
      576,
      0,
      0,
      59
    ],
    [
      0,
      0,
      0,
      617,
      153,
      154,
      154,
      58,
      59,
      0,
      60,
      0,
      0,
      0,
      155,
      0,
      0,
      63,
      0,
      59
    ],
    [
      0,
      0,
      0,
      0,
      266,
      142,
      142,
      58,
      59,
      0,
      0,
      0,
      0,
      613,
      266,
      0,
      0,
      0,
      0,
      59
    ],
    [
      0,
      0,
      0,
      610,
      153,
      611,
      154,
      58,
      59,
      0,
      60,
      0,
      0,
      613,
      155,
      0,
      0,
      63,
      0,
      59
    ],
    [
      0,
      0,
      0,
      610,
      153,
      154,
      154,
      58,
      59,
      0,
      60,
      0,
      0,
      0,
      155,
      0,
      0,
      63,
      0,
      59
    ],
    [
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
      550,
      0,
      0,
      0
    ],
    [
      0,
      0,
      0,
      0,
      92,
      93,
      93,
      23,
      24,
      0,
      25,
      0,
      0,
      0,
      94,
      0,
      0,
      28,
      0,
      24
    ],
    [
      0,
      0,
      0,
      0,
      113,
      114,
      114,
      33,
      34,
      0,
      35,
      0,
      0,
      0,
      115,
      0,
      0,
      38,
      0,
      34
    ],
    [
      0,
      0,
      0,
      0,
      153,
      154,
      154,
      58,
      59,
      0,
      60,
      0,
      0,
      0,
      155,
      0,
      0,
      63,
      0,
      59
    ]
  ],
  "accepting": [
    false,
    true,
    true,
    true,
    true,
    true,
    false,
    false,
    true,
    true,
    true,
    true,
    true,
    true,
    true,
    true,
    true,
    true,
    true,
    true,
    true,
    false,
    true,
    true,
    true,
    true,
    true,
    true,
    true,
    true,
    true,
    false,
    true,
    true,
    true,
    true,
    true,
    true,
    true,
    true,
    true,
    true,
    true,
    false,
    true,
    false,
    true,
    true,
    false,
    false,
    true,
    true,
    true,
    true,
    true,
    true,
    false,
    false,
    true,
    true,
    true,
    true,
    true,
    true,
    true,
    true,
    true,
    true,
    false,
    true,
    true,
    false,
    true,
    true,
    true,
    false,
    true,
    true,
    true,
    false,
    true,
    false,
    true,
    true,
    false,
    false,
    true,
    true,
    true,
    true,
    true,
    true,
    true,
    false,
    true,
    true,
    false,
    true,
    true,
    true,
    false,
    true,
    false,
    true,
    true,
    false,
    false,
    true,
    true,
    true,
    true,
    true,
    true,
    true,
    false,
    true,
    true,
    true,
    false,
    true,
    true,
    true,
    false,
    true,
    false,
    true,
    true,
    false,
    false,
    false,
    true,
    true,
    false,
    false,
    true,
    true,
    true,
    true,
    true,
    true,
    false,
    true,
    false,
    true,
    true,
    false,
    false,
    true,
    true,
    true,
    true,
    true,
    true,
    true,
    false,
    true,
    true,
    false,
    true,
    true,
    true,
    true,
    true,
    true,
    true,
    true,
    true,
    true,
    true,
    true,
    true,
    true,
    false,
    true,
    true,
    true,
    false,
    true,
    false,
    true,
    true,
    false,
    false,
    false,
    true,
    true,
    false,
    false,
    true,
    true,
    true,
    false,
    true,
    true,
    true,
    true,
    true,
    true,
    false,
    true,
    true,
    true,
    false,
    true,
    false,
    true,
    true,
    false,
    false,
    false,
    true,
    true,
    false,
    false,
    true,
    true,
    true,
    false,
    true,
    true,
    true,
    true,
    true,
    false,
    true,
    true,
    true,
    true,
    true,
    false,
    true,
    true,
    false,
    false,
    false,
    false,
    true,
    true,
    false,
    false,
    true,
    true,
    true,
    false,
    true,
    true,
    true,
    false,
    true,
    false,
    true,
    true,
    false,
    false,
    false,
    true,
    true,
    false,
    false,
    true,
    true,
    true,
    false,
    true,
    true,
    true,
    true,
    false,
    true,
    false,
    true,
    true,
    true,
    true,
    true,
    true,
    true,
    true,
    true,
    false,
    true,
    true,
    true,
    true,
    true,
    false,
    true,
    true,
    false,
    false,
    false,
    false,
    true,
    true,
    false,
    false,
    true,
    true,
    true,
    false,
    true,
    true,
    true,
    true,
    true,
    false,
    true,
    true,
    false,
    false,
    false,
    false,
    true,
    true,
    false,
    false,
    true,
    true,
    true,
    true,
    false,
    true,
    true,
    true,
    true,
    true,
    true,
    false,
    true,
    true,
    false,
    false,
    false,
    false,
    true,
    false,
    true,
    false,
    true,
    true,
    true,
    true,
    true,
    false,
    true,
    true,
    false,
    false,
    false,
    false,
    true,
    true,
    false,
    false,
    true,
    true,
    true,
    false,
    true,
    true,
    false,
    false,
    true,
    false,
    true,
    true,
    false,
    true,
    true,
    false,
    true,
    true,
    false,
    true,
    true,
    true,
    true,
    true,
    true,
    false,
    true,
    true,
    false,
    false,
    false,
    false,
    true,
    false,
    true,
    true,
    false,
    true,
    true,
    true,
    true,
    true,
    true,
    false,
    true,
    true,
    false,
    false,
    false,
    false,
    true,
    false,
    true,
    false,
    true,
    true,
    true,
    true,
    false,
    false,
    false,
    true,
    true,
    false,
    true,
    true,
    true,
    true,
    true,
    true,
    false,
    true,
    true,
    false,
    false,
    false,
    false,
    true,
    false,
    true,
    false,
    true,
    true,
    false,
    false,
    true,
    true,
    false,
    false,
    true,
    true,
    true,
    false,
    true,
    false,
    true,
    true,
    true,
    true,
    false,
    false,
    false,
    true,
    false,
    true,
    true,
    true,
    true,
    false,
    false,
    false,
    true,
    true,
    false,
    true,
    true,
    true,
    true,
    true,
    true,
    false,
    true,
    true,
    false,
    true,
    false,
    true,
    true,
    true,
    true,
    false,
    false,
    false,
    false,
    false,
    false,
    false,
    true,
    true,
    false,
    false,
    true,
    true,
    false,
    true,
    true,
    true,
    true,
    false,
    true,
    true,
    true,
    true,
    true,
    true,
    false,
    true,
    true,
    false,
    true,
    true,
    false,
    true,
    true,
    true,
    true,
    true,
    true,
    false,
    true,
    true,
    false,
    true,
    false,
    true,
    true,
    true,
    true,
    true,
    true,
    false,
    true,
    true,
    true,
    true,
    true,
    true,
    false,
    true,
    true,
    false,
    false,
    false,
    false,
    false,
    true,
    true,
    false,
    true,
    false,
    true,
    true,
    true,
    true,
    true,
    false,
    true,
    true,
    true,
    true,
    true,
    false,
    true,
    true,
    true,
    true,
    true,
    false,
    true,
    true,
    true,
    false,
    true,
    true,
    true,
    true,
    false,
    false,
    false,
    true,
    false,
    true,
    true,
    true,
    true,
    true,
    false,
    true,
    true,
    true,
    false,
    true,
    true,
    true,
    true,
    true,
    false,
    true,
    true,
    true,
    true,
    false,
    true,
    true,
    true,
    true,
    true,
    false,
    true,
    true,
    false,
    true,
    true,
    true
  ],
  "tags": [
    [],
    ["broken_cluster"],
    ["consonant_syllable"],
    ["vowel_syllable"],
    ["broken_cluster"],
    ["broken_cluster"],
    [],
    [],
    ["broken_cluster"],
    ["broken_cluster"],
    ["broken_cluster"],
    ["standalone_cluster"],
    ["broken_cluster"],
    ["broken_cluster"],
    ["broken_cluster"],
    ["consonant_syllable"],
    ["broken_cluster"],
    ["symbol_cluster"],
    ["non_indic_cluster", "broken_cluster"],
    ["consonant_syllable"],
    ["consonant_syllable"],
    [],
    ["consonant_syllable"],
    ["consonant_syllable"],
    ["consonant_syllable"],
    ["consonant_syllable"],
    ["consonant_syllable"],
    ["consonant_syllable"],
    ["consonant_syllable"],
    ["vowel_syllable"],
    ["vowel_syllable"],
    [],
    ["vowel_syllable"],
    ["vowel_syllable"],
    ["vowel_syllable"],
    ["vowel_syllable"],
    ["vowel_syllable"],
    ["vowel_syllable"],
    ["vowel_syllable"],
    ["broken_cluster"],
    ["broken_cluster"],
    ["broken_cluster"],
    ["broken_cluster"],
    [],
    ["broken_cluster"],
    [],
    ["broken_cluster"],
    ["broken_cluster"],
    [],
    [],
    ["broken_cluster"],
    ["broken_cluster"],
    ["broken_cluster"],
    ["broken_cluster"],
    ["standalone_cluster"],
    ["standalone_cluster"],
    [],
    [],
    ["standalone_cluster"],
    ["standalone_cluster"],
    ["standalone_cluster"],
    ["standalone_cluster"],
    ["standalone_cluster"],
    ["standalone_cluster"],
    ["broken_cluster"],
    ["broken_cluster"],
    ["consonant_syllable", "broken_cluster"],
    ["broken_cluster"],
    [],
    ["broken_cluster"],
    ["symbol_cluster"],
    [],
    ["symbol_cluster"],
    ["symbol_cluster"],
    ["consonant_syllable"],
    [],
    ["consonant_syllable"],
    ["consonant_syllable"],
    ["consonant_syllable"],
    [],
    ["consonant_syllable"],
    [],
    ["consonant_syllable"],
    ["consonant_syllable"],
    [],
    [],
    ["consonant_syllable"],
    ["consonant_syllable"],
    ["consonant_syllable"],
    ["consonant_syllable"],
    ["consonant_syllable"],
    ["consonant_syllable"],
    ["consonant_syllable"],
    [],
    ["consonant_syllable"],
    ["vowel_syllable"],
    [],
    ["vowel_syllable"],
    ["vowel_syllable"],
    ["vowel_syllable"],
    [],
    ["vowel_syllable"],
    [],
    ["vowel_syllable"],
    ["vowel_syllable"],
    [],
    [],
    ["vowel_syllable"],
    ["vowel_syllable"],
    ["vowel_syllable"],
    ["vowel_syllable"],
    ["vowel_syllable"],
    ["vowel_syllable"],
    ["vowel_syllable"],
    [],
    ["vowel_syllable"],
    ["broken_cluster"],
    ["broken_cluster"],
    [],
    ["broken_cluster"],
    ["broken_cluster"],
    ["broken_cluster"],
    [],
    ["broken_cluster"],
    [],
    ["broken_cluster"],
    ["broken_cluster"],
    [],
    [],
    [],
    ["broken_cluster"],
    ["broken_cluster"],
    [],
    [],
    ["broken_cluster"],
    ["broken_cluster"],
    ["standalone_cluster"],
    ["standalone_cluster"],
    ["standalone_cluster"],
    ["standalone_cluster"],
    [],
    ["standalone_cluster"],
    [],
    ["standalone_cluster"],
    ["standalone_cluster"],
    [],
    [],
    ["standalone_cluster"],
    ["standalone_cluster"],
    ["standalone_cluster"],
    ["standalone_cluster"],
    ["standalone_cluster"],
    ["standalone_cluster"],
    ["standalone_cluster"],
    [],
    ["standalone_cluster"],
    ["broken_cluster"],
    [],
    ["broken_cluster"],
    ["broken_cluster"],
    ["consonant_syllable"],
    ["consonant_syllable"],
    ["consonant_syllable", "broken_cluster"],
    ["consonant_syllable", "broken_cluster"],
    ["broken_cluster"],
    ["broken_cluster"],
    ["broken_cluster"],
    ["symbol_cluster"],
    ["symbol_cluster"],
    ["symbol_cluster"],
    ["consonant_syllable"],
    ["consonant_syllable"],
    [],
    ["consonant_syllable"],
    ["consonant_syllable"],
    ["consonant_syllable"],
    [],
    ["consonant_syllable"],
    [],
    ["consonant_syllable"],
    ["consonant_syllable"],
    [],
    [],
    [],
    ["consonant_syllable"],
    ["consonant_syllable"],
    [],
    [],
    ["consonant_syllable"],
    ["consonant_syllable"],
    ["consonant_syllable"],
    [],
    ["consonant_syllable"],
    ["consonant_syllable"],
    ["consonant_syllable"],
    ["consonant_syllable"],
    ["vowel_syllable"],
    ["vowel_syllable"],
    [],
    ["vowel_syllable"],
    ["vowel_syllable"],
    ["vowel_syllable"],
    [],
    ["vowel_syllable"],
    [],
    ["vowel_syllable"],
    ["vowel_syllable"],
    [],
    [],
    [],
    ["vowel_syllable"],
    ["vowel_syllable"],
    [],
    [],
    ["vowel_syllable"],
    ["vowel_syllable"],
    ["vowel_syllable"],
    [],
    ["vowel_syllable"],
    ["vowel_syllable"],
    ["vowel_syllable"],
    ["vowel_syllable"],
    ["broken_cluster"],
    [],
    ["broken_cluster"],
    ["broken_cluster"],
    ["broken_cluster"],
    ["broken_cluster"],
    ["broken_cluster"],
    [],
    ["broken_cluster"],
    ["broken_cluster"],
    [],
    [],
    [],
    [],
    ["broken_cluster"],
    ["broken_cluster"],
    [],
    [],
    ["broken_cluster"],
    ["standalone_cluster"],
    ["standalone_cluster"],
    [],
    ["standalone_cluster"],
    ["standalone_cluster"],
    ["standalone_cluster"],
    [],
    ["standalone_cluster"],
    [],
    ["standalone_cluster"],
    ["standalone_cluster"],
    [],
    [],
    [],
    ["standalone_cluster"],
    ["standalone_cluster"],
    [],
    [],
    ["standalone_cluster"],
    ["standalone_cluster"],
    ["standalone_cluster"],
    [],
    ["standalone_cluster"],
    ["standalone_cluster"],
    ["standalone_cluster"],
    ["standalone_cluster"],
    [],
    ["broken_cluster"],
    [],
    ["consonant_syllable", "broken_cluster"],
    ["consonant_syllable", "broken_cluster"],
    ["consonant_syllable", "broken_cluster"],
    ["consonant_syllable", "broken_cluster"],
    ["consonant_syllable", "broken_cluster"],
    ["consonant_syllable", "broken_cluster"],
    ["broken_cluster"],
    ["symbol_cluster"],
    ["consonant_syllable"],
    [],
    ["consonant_syllable"],
    ["consonant_syllable"],
    ["consonant_syllable"],
    ["consonant_syllable"],
    ["consonant_syllable"],
    [],
    ["consonant_syllable"],
    ["consonant_syllable"],
    [],
    [],
    [],
    [],
    ["consonant_syllable"],
    ["consonant_syllable"],
    [],
    [],
    ["consonant_syllable"],
    ["consonant_syllable"],
    ["vowel_syllable"],
    [],
    ["vowel_syllable"],
    ["vowel_syllable"],
    ["vowel_syllable"],
    ["vowel_syllable"],
    ["vowel_syllable"],
    [],
    ["vowel_syllable"],
    ["vowel_syllable"],
    [],
    [],
    [],
    [],
    ["vowel_syllable"],
    ["vowel_syllable"],
    [],
    [],
    ["vowel_syllable"],
    ["vowel_syllable"],
    ["broken_cluster"],
    ["broken_cluster"],
    [],
    ["broken_cluster"],
    ["broken_cluster"],
    ["broken_cluster"],
    ["broken_cluster"],
    ["broken_cluster"],
    ["broken_cluster"],
    [],
    ["broken_cluster"],
    ["broken_cluster"],
    [],
    [],
    [],
    [],
    ["broken_cluster"],
    [],
    ["standalone_cluster"],
    [],
    ["standalone_cluster"],
    ["standalone_cluster"],
    ["standalone_cluster"],
    ["standalone_cluster"],
    ["standalone_cluster"],
    [],
    ["standalone_cluster"],
    ["standalone_cluster"],
    [],
    [],
    [],
    [],
    ["standalone_cluster"],
    ["standalone_cluster"],
    [],
    [],
    ["standalone_cluster"],
    ["standalone_cluster"],
    ["consonant_syllable", "broken_cluster"],
    [],
    ["consonant_syllable", "broken_cluster"],
    ["consonant_syllable", "broken_cluster"],
    [],
    [],
    ["consonant_syllable", "broken_cluster"],
    [],
    ["consonant_syllable", "broken_cluster"],
    ["consonant_syllable", "broken_cluster"],
    [],
    ["consonant_syllable", "broken_cluster"],
    ["consonant_syllable", "broken_cluster"],
    [],
    ["consonant_syllable"],
    ["consonant_syllable"],
    [],
    ["consonant_syllable"],
    ["consonant_syllable"],
    ["consonant_syllable"],
    ["consonant_syllable"],
    ["consonant_syllable"],
    ["consonant_syllable"],
    [],
    ["consonant_syllable"],
    ["consonant_syllable"],
    [],
    [],
    [],
    [],
    ["consonant_syllable"],
    [],
    ["vowel_syllable"],
    ["vowel_syllable"],
    [],
    ["vowel_syllable"],
    ["vowel_syllable"],
    ["vowel_syllable"],
    ["vowel_syllable"],
    ["vowel_syllable"],
    ["vowel_syllable"],
    [],
    ["vowel_syllable"],
    ["vowel_syllable"],
    [],
    [],
    [],
    [],
    ["vowel_syllable"],
    [],
    ["broken_cluster"],
    [],
    ["broken_cluster"],
    ["broken_cluster"],
    ["broken_cluster"],
    ["broken_cluster"],
    [],
    [],
    [],
    ["standalone_cluster"],
    ["standalone_cluster"],
    [],
    ["standalone_cluster"],
    ["standalone_cluster"],
    ["standalone_cluster"],
    ["standalone_cluster"],
    ["standalone_cluster"],
    ["standalone_cluster"],
    [],
    ["standalone_cluster"],
    ["standalone_cluster"],
    [],
    [],
    [],
    [],
    ["standalone_cluster"],
    [],
    ["consonant_syllable", "broken_cluster"],
    [],
    ["consonant_syllable", "broken_cluster"],
    ["consonant_syllable", "broken_cluster"],
    [],
    [],
    ["consonant_syllable", "broken_cluster"],
    ["consonant_syllable", "broken_cluster"],
    [],
    [],
    ["consonant_syllable", "broken_cluster"],
    ["consonant_syllable", "broken_cluster"],
    ["consonant_syllable", "broken_cluster"],
    [],
    ["consonant_syllable"],
    [],
    ["consonant_syllable"],
    ["consonant_syllable"],
    ["consonant_syllable"],
    ["consonant_syllable"],
    [],
    [],
    [],
    ["vowel_syllable"],
    [],
    ["vowel_syllable"],
    ["vowel_syllable"],
    ["vowel_syllable"],
    ["vowel_syllable"],
    [],
    [],
    [],
    ["broken_cluster"],
    ["broken_cluster"],
    [],
    ["broken_cluster"],
    ["broken_cluster"],
    ["broken_cluster"],
    ["broken_cluster"],
    ["broken_cluster"],
    ["broken_cluster"],
    [],
    ["broken_cluster"],
    ["broken_cluster"],
    [],
    ["standalone_cluster"],
    [],
    ["standalone_cluster"],
    ["standalone_cluster"],
    ["standalone_cluster"],
    ["standalone_cluster"],
    [],
    [],
    [],
    [],
    [],
    [],
    [],
    ["consonant_syllable", "broken_cluster"],
    ["consonant_syllable", "broken_cluster"],
    [],
    [],
    ["consonant_syllable", "broken_cluster"],
    ["consonant_syllable", "broken_cluster"],
    [],
    ["consonant_syllable", "broken_cluster"],
    ["consonant_syllable", "broken_cluster"],
    ["consonant_syllable"],
    ["consonant_syllable"],
    [],
    ["consonant_syllable"],
    ["consonant_syllable"],
    ["consonant_syllable"],
    ["consonant_syllable"],
    ["consonant_syllable"],
    ["consonant_syllable"],
    [],
    ["consonant_syllable"],
    ["consonant_syllable"],
    [],
    ["vowel_syllable"],
    ["vowel_syllable"],
    [],
    ["vowel_syllable"],
    ["vowel_syllable"],
    ["vowel_syllable"],
    ["vowel_syllable"],
    ["vowel_syllable"],
    ["vowel_syllable"],
    [],
    ["vowel_syllable"],
    ["vowel_syllable"],
    [],
    ["broken_cluster"],
    [],
    ["broken_cluster"],
    ["broken_cluster"],
    ["broken_cluster"],
    ["broken_cluster"],
    ["standalone_cluster"],
    ["standalone_cluster"],
    [],
    ["standalone_cluster"],
    ["standalone_cluster"],
    ["standalone_cluster"],
    ["standalone_cluster"],
    ["standalone_cluster"],
    ["standalone_cluster"],
    [],
    ["standalone_cluster"],
    ["standalone_cluster"],
    [],
    [],
    [],
    [],
    [],
    ["consonant_syllable", "broken_cluster"],
    ["consonant_syllable", "broken_cluster"],
    [],
    ["consonant_syllable"],
    [],
    ["consonant_syllable"],
    ["consonant_syllable"],
    ["consonant_syllable"],
    ["consonant_syllable"],
    ["vowel_syllable"],
    [],
    ["vowel_syllable"],
    ["vowel_syllable"],
    ["vowel_syllable"],
    ["vowel_syllable"],
    ["broken_cluster"],
    [],
    ["broken_cluster"],
    ["broken_cluster"],
    ["broken_cluster"],
    ["broken_cluster"],
    ["broken_cluster"],
    [],
    ["broken_cluster"],
    ["broken_cluster"],
    ["standalone_cluster"],
    [],
    ["standalone_cluster"],
    ["standalone_cluster"],
    ["standalone_cluster"],
    ["standalone_cluster"],
    [],
    [],
    [],
    ["consonant_syllable"],
    [],
    ["consonant_syllable"],
    ["consonant_syllable"],
    ["consonant_syllable"],
    ["consonant_syllable"],
    ["consonant_syllable"],
    [],
    ["consonant_syllable"],
    ["consonant_syllable"],
    ["vowel_syllable"],
    [],
    ["vowel_syllable"],
    ["vowel_syllable"],
    ["vowel_syllable"],
    ["vowel_syllable"],
    ["vowel_syllable"],
    [],
    ["vowel_syllable"],
    ["vowel_syllable"],
    ["broken_cluster"],
    ["standalone_cluster"],
    [],
    ["standalone_cluster"],
    ["standalone_cluster"],
    ["standalone_cluster"],
    ["standalone_cluster"],
    ["standalone_cluster"],
    [],
    ["standalone_cluster"],
    ["standalone_cluster"],
    [],
    ["consonant_syllable"],
    ["vowel_syllable"],
    ["standalone_cluster"]
  ]
};
var indic_trie_base64_default = "AAARAAAAAABg2AAA7Z15jCxFHcc/+7a7p6e7Z+ftexIxiHiGGNAX0YjAkwdINGCioomCJ6IE1KioQQgERUFFvEBFTUT/0OdfoP4BHhExIFFBjoAHAaOoeGAM+IwSEQVxe6drp6amuruqu2p6VueXfNOzXcfvV7+jrq7u3S+A/QPYEcDBAbw4gFcE8OoA3hjA0wN4toPrSQG8OYB3BnCWRbmzAzgvgAsCuCiAzwTwxQB2B3B5AFcG8N2K8mcE8N4Avh/AjwP4YQC3BHB7AHcFsF8AfwzgLwH8I4BdAfwngCgcpa2E8KgQHhvCk0M4MISDQjg0hKNCODaEl4RwfAgnhnBqCG8L4d0hvCeED4bw0bU6Pr1Wx6Vrdexeq+PyEK4M4aoQrgvhhhBuC+HOEH4bwj0h7AnhgRAeCSGMYBDBXhHsG8GTIzgwgmdFsDOCIyM4JhrJflwEx0dwYvH3qRGcFsGZEZwTwfkRfCSCTxXpn4/gyxFcFsEVEVwVjdp9XXE1xQ1F/tsi+FEEdxZ//7y4fjKAX0dwk1TmHkseJvi1VOeeCB6I4JEIej0Y9uDRPdivB/v3YEcPDu5N5s+vu4p7Nwfwgh68uAev6MHreiN9ndKDtxd5zijuvbcHH1rj8YneyJ92FfhsDy7twe4eXNaDK3pwVVHmuuJ6Yw9+WtR3Z6/QVQ/+0Ktu63016bKO7+/BjcW9bwbwUA+CGLJ4nHd7DPsUf78wgCfF0/UdoLnXFgfFo9izKXOoBzl84/AYjtbI/ecALtbkP7bIK2LxuBhOiOH1BeS8hxX+9ibp/qEVsuS+/Q4p78eL6wVKvjPjUf8ry3pWUe79sV5ugaq0BRZYoBlungMZFlhggQUWWGCBBRbYfDhsDmRQ8btirfthi/X9zpL7h1SUuTiGT8dwaQy7Y7g8hitj+G4M18ZwfQy3xnBHDL+J4Z54tLe0J4a/x/DvtXXxch/SPqz24TF9eEJ/tJ/z1D48ow+H9OHIPpxctGW3xP+YPhzX717fCyywwAL/T8j3LU/ow3Okffqu0LUuFlhgATd4vjRnvamI7xP7cGofTlPmemdazv1eWFx3FTyeG8C5/fHz1Av68Amlzkv64+c6MvLnMl/ow1fmYP750NYRdq7Caavw7a31uGAVri/Je+8qPH4bHL8NLtoGt26bTP/lKsTbYe/tcPx2ODeBaxIghSNSODe/5veK693FVcYTM/jc0ggnZfClbDrP3RlsGYz/PmoA7xvAtWvXpRU4cgXetzKuxxWuLep8cAUOGY5+Hz2czHPWcCTTd4bTci+wwAILLDAb/KvjPtj1+GODQ7d2z7/r9V/XOD+Ar/bhG/3p9Wh+zufqPlwjzRN/2Idb+qP56I2a+sT5u9uL9XX++67+6ExdXt/dRV1/1vDbr6jzb334h1Re7Js+3G+2fs7PTN1czJnV8mECcQJbk/HceO9klPb4BPZPYEcyye/gZDwP35XA8xN4UTLmJ/K9vLj32mR07uvkBN6SwLuSafnPTsZ/7yjqPq8of2FiZsuLS/YXdkvrERm5Xj6ZwGcT+GICX07gsrX2fj2BbyVwdQI/SOCmBH6WwC/yeW0C9ySwJ4EHEngkgSAd15ml8KgU9knhSSkckMIzUjgkhSPTaRmujuGYFI4r0k5I4TUpnKzJK/K/NYXT0/Hf56TwgRQ+lsL3YrgkhS8U6V9J4asldeXI838jndZZjtdo/G2d51pbrk3hhjW5b0vh52sy/yod7f3/PoV701H5PVG9ze5P4cEUljKIMkgzWM3G6Y/JYN8MnpLB0zJ4ZjZuWx0Oy8rTcvmel81+vaf64cQat0Kewz31f12vf3O8rMJOs4KrtuRnebvin8db3ge+StJnPk69QfKrUzJ4azY+L+tLj2fF+vunF7KcLcl4+Bz4YJeoek7rAjsa+uQ8xZ8Y28/L4ELLfnsennPYtP+iDC7J/PX5tvoX520/WpJ+tjT3u1TTl8vn8PM5l25eINK/WVzz95p2Z3B5YesrMvjaWr91lYXt7zN4v+YID+9RXJPB9XMwppni1gzuqJkr/SabHFdMfWqH4dy9S5TZ8U/ZZPpfZ2DTfxb+/bDE6+Mla02BPEbCAQwGsNcA9h3AUwajtAMHZu0/QHlv5sK1GHzWYBT7v5PiSPz+WDEH3zmAowejPvbYgT7+fY5tdf3WSweT9+S+KO+Hdkptv7Dox/L14islvZ0vlTmpqO/NA/hIMF332wdwuoHO5wld2cc3Toj/t9sn4+GKcfHGGcsyb/hJx/xvKdlH2UwxXjX+bAaco4wDNvrxtVbeTPbfzMh993HB0jqGsOmQ7y/Lv03Qtczziv936lr/rnxzZfsIm0HWeUadX9j4D8rVtZxd62qztWNeYr6NvJtJ/qo2zUN/bMrbhrrSadd2rdJb13LMwnfm2T+61tG81NWF/mW5bfn7IF9t3CxtWYknEWxxgCWH2GqWr98bIV6GlW2j31t64/s2iINx2XUdJQUKHcl5a2UrdNKX6hs2WKc31nU6aV+q6iogqOxvWxuul62wr0iXSVdHTsK+WWHfTGM/QVuKPIKyIn9uX5WfjrLe9L2pNin23chnaF/h38bxun0ct4JM7TvVlhnbV82r/hb2FboX9hXQ2Scrsa9MeexWUVl7KssY2nejX10a2zlYtRsDbONX2LT07xnZ1zR+VYg4EjElbKyzb9uxVOhE9SXb/rmSx5I0hiQQLY+RU2+T9M+29g0N+ufQIH51FJb0Ca775yHV/bMp5bYV+U3656pYLhsrYdpGZfnUe6X3DedfKsmxrOu/xdi8RYntHJFhfOvsX0Y+novoSJ1Pm8ypMbC3y3i2tWcez/n3oVXIMSXfV/+OauJZLlflU7Je5DI29q0i0/mXbNvKufkc2LcsryDRX5vYt68Zm03sq/a9WrsKWR3YdzgcoQmpsUsH9q2EYfwG0ppYjMdlwKA/Xtdpid0Esl517Mg6aTvfqkNdv2Y7nzadc+v04gJGdWrW0qZ9vC6Gy/ZHRJq4ir0S3X5LGdn21/L+iS25tkVTDCt0WqZnmYZKnG7pTe5T5Vd5bZFjPf7jcR4X6xrVJ8t07EP3dTzb6Ht9P291BEE6fSPpRtV3pOzN2Pq5rg0+ERco7UdN97Es/ErMm8Q115vKN1fJsoGNZxHfKjXZU5b3jvPxOPeTqEz2VXOAXX4fwMDPhK3L1lFNfHdu+3rD+UKZr+jG0Vx/63P1XI8rk33VBpYs9zWUc4MT86YaWSt9tph7pssjiDyirLgvQ66rlpcJVqd1qeObIy74r8thqD9RVn2uU+fjOhoqv9tCV49J/bQs35a/7/Y1qXcWUH3BJ4+m6b7aq1KTdTOaft9kDeKKvw4yf5N2++JvSy70j+Gej5b/rMZok30UB3sCwvZV+y8q5LXGxh5MMfav/x6MIO7r6sjnCHX7MUPGe0Mb+m+5j9q2D5hV/+2Cv2v5h0L/s4oBTRzbrJHldfKG/xT31597VKwZxJxWpz+dPo3XmC510mDvz3a8m9JfA5vJVLae2KLMhavORlXZTcx7S+W32AvQ2tmjf+va7oR/mV+IdI0eI826fV2OlWb7C2X7gnmMTe1RSfuC6jmitv1/2/Lysxcx5jUefz34ULRsZw/1fhrYxbPtfq0NomLvL6qA7ThobDefY5kyzpT1d3msTeydLJnrO583aXmW9A2mfqPKXUdT84cSXVT5ZFV/L8djvFzN22acnvBxSd6286e68dZn3TB5zmuo/G2MbQo094S+8jT5t0BZH+tCv6Z6qtvzrZLHVF5qrlVl2tjfR92m/Ex5NJIlhGE0/tvFWNNEjo14avgOr3j/16Z8U9u5jK+6s8p11EZ2X77rk2xlCjK3bSxrs08ePvm01bGJrWZlax/+Wle+y3TXumiqI5c2dFGHT/9oq5958l8bHj58w5ZM5JWfX8vrz0izDpff0/G5/6R7NlSmw7a297rOttkT06WXrZl1a9gl/Vyujpy91+pxr8Jmny9/N0a3b17mN63345qsX03WtAWq4nY9ZrvY9zfxZw3i5TE22uG5/6jax7F9/jrEcO+1TC+OdV61ZybvZU08nwiaj2tt4qXK3qKfN2p3C3+nzXviM/BTdf9R9/yjjtqcUaSBfaf6pZa6maqjZF8lKM6jRZrzca5tU/ZsUL0vzumKq2+qms+ZtFXXJl2d4kxlG7nq5sY26VXU2Pay3kz7g5qYqhuP8jaJM5Ib8ns8X2KT1wVsybQO33KrY17ZfUryzlLGprp2pdcueA4dlLexd5vyJu113Y42uqzTq490U38wSTehpv7k2k44rNtEftvyJnrz5Ysu+DWpQ9fmLsm1Ttvyn5XMvmzvStam+rOtz4debOq3IRexUidHlW19+U9ZG7vwXxv7uPTjNjza6nwW+jbRT1d8Z8m/jme+7g2V88F95TtVMol86nfeJvbkKv72BUGRtCc91faVdmtxU5s1Ld+ElynfpnXOU1z5bI+Nzmyprc2a1u2KR1v+PmzQtK1t65n4Flbx3aW5e8Zq8GxCRVTzHEkl4+c2LfraOgqUb/12ofeys/bqM+xY882PpjE6VH7Pc9xV2mcG/l8XC1W2E+8m0eK9lMDy3eRZ9hOqT5qQk2+ne7Sv7TfQ8+fnVecyhozfBZGf82zYq+X7SjZ1+OhTXdmKhvP8Ovvkus9tJM5nlNooKWmPRkadrE3lb1K+Kta6jiEbiO871Y5/y+X9X1ufbvr9SjnflO4d215OL8sL43Wr+H8OZRCkfu9f7tMEVflamU2G0vskQicq76qzbxP2qUmvIx9+22ScEOcQ5XcD68aNoe13XGX9x+Pzn12Osya6Kkuf0Feg11mt/Vv2D77aLkhN17XZ5Rp5yr8Um6vyubC/LeT29w3OfPu0v+v1kC3ZjqemY2oajL/j5lN/s2x/W2zwNDizVRfXtvqrWv/5Gpt0/cyU/JZzoVnvkQiqaps8Zmxp8I2tNhRUfLdShW//3viequZ/Lgx1Z4VL1p0b9w3OgNq0X6eD0nHL8jzzRFtXlLVfyTysCzKZl2nzefCXOltREXe62GuiW9f7GU37VZsxw/acfd2Z4bI5Ylt/ktM3fs/Qj2RS/Un8ltdLIm09fodm70C0nv/b6M7z3mRV/KF5ti76uUr9uJIxnZ4bmcS6q3VME3LBs60sPvjbyNNUv67GyLb2busPrnXtwm9d1eVLvlnVb0Jt67KVZx5t70LeuvyzJp1MZTLq7pm016Rsk7pd+YatjUxlNk1X7eFDR23Ih73a0ix8yZZXla5cU1ud+9BJ27pt9NW2zrblXJALH22rx7K2qfa0kVeXV62nSoaye7qrjmeV/Cb16crXtc+0/VU6aapbV75hwscnfxtyUU9b+X2034VuZ2EL33zb2retPG3b0VVctOVv4ue2fOry+pC7jneVvlzq27aOeaH/Ag==";
var CATEGORIES = {
  X: 1,
  C: 2,
  V: 4,
  N: 8,
  H: 16,
  ZWNJ: 32,
  ZWJ: 64,
  M: 128,
  SM: 256,
  VD: 512,
  A: 1024,
  Placeholder: 2048,
  Dotted_Circle: 4096,
  RS: 8192,
  Coeng: 16384,
  Repha: 32768,
  Ra: 65536,
  CM: 1 << 17,
  Symbol: 1 << 18,
  SMPst: 1 << 19
};
var POSITIONS = {
  Start: 1,
  Ra_To_Become_Reph: 2,
  Pre_M: 4,
  Pre_C: 8,
  Base_C: 16,
  After_Main: 32,
  Above_C: 64,
  Before_Sub: 128,
  Below_C: 256,
  After_Sub: 512,
  Before_Post: 1024,
  Post_C: 2048,
  After_Post: 4096,
  Final_C: 8192,
  SMVD: 16384,
  End: 32768
};
var CONSONANT_FLAGS = CATEGORIES.C | CATEGORIES.Ra | CATEGORIES.CM | CATEGORIES.V | CATEGORIES.Placeholder | CATEGORIES.Dotted_Circle;
var JOINER_FLAGS = CATEGORIES.ZWJ | CATEGORIES.ZWNJ;
var HALANT_OR_COENG_FLAGS = CATEGORIES.H | CATEGORIES.Coeng;
var INDIC_CONFIGS = {
  Default: {
    hasOldSpec: false,
    virama: 0,
    basePos: "Last",
    rephPos: POSITIONS.Before_Post,
    rephMode: "Implicit",
    blwfMode: "Pre_And_Post"
  },
  Devanagari: {
    hasOldSpec: true,
    virama: 2381,
    basePos: "Last",
    rephPos: POSITIONS.Before_Post,
    rephMode: "Implicit",
    blwfMode: "Pre_And_Post"
  },
  Bengali: {
    hasOldSpec: true,
    virama: 2509,
    basePos: "Last",
    rephPos: POSITIONS.After_Sub,
    rephMode: "Implicit",
    blwfMode: "Pre_And_Post"
  },
  Gurmukhi: {
    hasOldSpec: true,
    virama: 2637,
    basePos: "Last",
    rephPos: POSITIONS.Before_Sub,
    rephMode: "Implicit",
    blwfMode: "Pre_And_Post"
  },
  Gujarati: {
    hasOldSpec: true,
    virama: 2765,
    basePos: "Last",
    rephPos: POSITIONS.Before_Post,
    rephMode: "Implicit",
    blwfMode: "Pre_And_Post"
  },
  Oriya: {
    hasOldSpec: true,
    virama: 2893,
    basePos: "Last",
    rephPos: POSITIONS.After_Main,
    rephMode: "Implicit",
    blwfMode: "Pre_And_Post"
  },
  Tamil: {
    hasOldSpec: true,
    virama: 3021,
    basePos: "Last",
    rephPos: POSITIONS.After_Post,
    rephMode: "Implicit",
    blwfMode: "Pre_And_Post"
  },
  Telugu: {
    hasOldSpec: true,
    virama: 3149,
    basePos: "Last",
    rephPos: POSITIONS.After_Post,
    rephMode: "Explicit",
    blwfMode: "Post_Only"
  },
  Kannada: {
    hasOldSpec: true,
    virama: 3277,
    basePos: "Last",
    rephPos: POSITIONS.After_Post,
    rephMode: "Implicit",
    blwfMode: "Post_Only"
  },
  Malayalam: {
    hasOldSpec: true,
    virama: 3405,
    basePos: "Last",
    rephPos: POSITIONS.After_Main,
    rephMode: "Log_Repha",
    blwfMode: "Pre_And_Post"
  },
  Khmer: {
    hasOldSpec: false,
    virama: 6098,
    basePos: "First",
    rephPos: POSITIONS.Ra_To_Become_Reph,
    rephMode: "Vis_Repha",
    blwfMode: "Pre_And_Post"
  }
};
var INDIC_DECOMPOSITIONS = {
  6078: [6081, 6078],
  6079: [6081, 6079],
  6080: [6081, 6080],
  6084: [6081, 6084],
  6085: [6081, 6085]
};
var { decompositions: decompositions2 } = use_default;
var trie4 = new UnicodeTrie(decodeBase64(indic_trie_base64_default));
var stateMachine2 = new StateMachine(indic_default);
var IndicShaper = class extends DefaultShaper {
  static scripts = [
    "bng2",
    "beng",
    "dev2",
    "deva",
    "gjr2",
    "gujr",
    "guru",
    "gur2",
    "knda",
    "knd2",
    "mlm2",
    "mlym",
    "ory2",
    "orya",
    "taml",
    "tml2",
    "telu",
    "tel2",
    "khmr",
    "sinh"
  ];
  static zeroMarkWidths = "NONE";
  static planFeatures(plan) {
    plan.addStage(setupSyllables2);
    plan.addStage(["locl", "ccmp"]);
    plan.addStage(initialReordering);
    plan.addStage("nukt");
    plan.addStage("akhn");
    plan.addStage("rphf", false);
    plan.addStage("rkrf");
    plan.addStage("pref", false);
    plan.addStage("blwf", false);
    plan.addStage("abvf", false);
    plan.addStage("half", false);
    plan.addStage("pstf", false);
    plan.addStage("vatu");
    plan.addStage("cjct");
    plan.addStage("cfar", false);
    plan.addStage(finalReordering);
    plan.addStage({
      local: ["init"],
      global: [
        "pres",
        "abvs",
        "blws",
        "psts",
        "haln",
        "dist",
        "abvm",
        "blwm",
        "calt",
        "clig"
      ]
    });
    plan.unicodeScript = fromOpenType(plan.script);
    plan.indicConfig = INDIC_CONFIGS[plan.unicodeScript] || INDIC_CONFIGS.Default;
    plan.isOldSpec = plan.indicConfig.hasOldSpec && plan.script[plan.script.length - 1] !== "2";
  }
  static assignFeatures(plan, glyphs) {
    for (let i = glyphs.length - 1; i >= 0; i--) {
      let codepoint = glyphs[i].codePoints[0];
      let d = INDIC_DECOMPOSITIONS[codepoint] || decompositions2[codepoint];
      if (d) {
        let decomposed = d.map((c) => {
          let g = plan.font.glyphForCodePoint(c);
          return new GlyphInfo(plan.font, g.id, [c], glyphs[i].features);
        });
        glyphs.splice(i, 1, ...decomposed);
      }
    }
  }
};
function indicCategory(glyph) {
  return trie4.get(glyph.codePoints[0]) >> 8;
}
function indicPosition(glyph) {
  return 1 << (trie4.get(glyph.codePoints[0]) & 255);
}
var IndicInfo = class {
  constructor(category, position, syllableType, syllable) {
    this.category = category;
    this.position = position;
    this.syllableType = syllableType;
    this.syllable = syllable;
  }
};
function setupSyllables2(font, glyphs) {
  let syllable = 0;
  let last = 0;
  for (let [start, end, tags] of stateMachine2.match(glyphs.map(indicCategory))) {
    if (start > last) {
      ++syllable;
      for (let i = last; i < start; i++) glyphs[i].shaperInfo = new IndicInfo(CATEGORIES.X, POSITIONS.End, "non_indic_cluster", syllable);
    }
    ++syllable;
    for (let i = start; i <= end; i++) glyphs[i].shaperInfo = new IndicInfo(1 << indicCategory(glyphs[i]), indicPosition(glyphs[i]), tags[0], syllable);
    last = end + 1;
  }
  if (last < glyphs.length) {
    ++syllable;
    for (let i = last; i < glyphs.length; i++) glyphs[i].shaperInfo = new IndicInfo(CATEGORIES.X, POSITIONS.End, "non_indic_cluster", syllable);
  }
}
function isConsonant(glyph) {
  return glyph.shaperInfo.category & CONSONANT_FLAGS;
}
function isJoiner(glyph) {
  return glyph.shaperInfo.category & JOINER_FLAGS;
}
function isHalantOrCoeng(glyph) {
  return glyph.shaperInfo.category & HALANT_OR_COENG_FLAGS;
}
function wouldSubstitute(glyphs, feature2) {
  for (let glyph of glyphs) glyph.features = { [feature2]: true };
  glyphs[0]._font._layoutEngine.engine.GSUBProcessor.applyFeatures([feature2], glyphs);
  return glyphs.length === 1;
}
function consonantPosition(font, consonant, virama) {
  let glyphs = [
    virama,
    consonant,
    virama
  ];
  if (wouldSubstitute(glyphs.slice(0, 2), "blwf") || wouldSubstitute(glyphs.slice(1, 3), "blwf")) return POSITIONS.Below_C;
  else if (wouldSubstitute(glyphs.slice(0, 2), "pstf") || wouldSubstitute(glyphs.slice(1, 3), "pstf")) return POSITIONS.Post_C;
  else if (wouldSubstitute(glyphs.slice(0, 2), "pref") || wouldSubstitute(glyphs.slice(1, 3), "pref")) return POSITIONS.Post_C;
  return POSITIONS.Base_C;
}
function initialReordering(font, glyphs, plan) {
  let indicConfig = plan.indicConfig;
  let features2 = font._layoutEngine.engine.GSUBProcessor.features;
  let dottedCircle = font.glyphForCodePoint(9676).id;
  let virama = font.glyphForCodePoint(indicConfig.virama).id;
  if (virama) {
    let info = new GlyphInfo(font, virama, [indicConfig.virama]);
    for (let i = 0; i < glyphs.length; i++) if (glyphs[i].shaperInfo.position === POSITIONS.Base_C) glyphs[i].shaperInfo.position = consonantPosition(font, glyphs[i].copy(), info);
  }
  for (let start = 0, end = nextSyllable2(glyphs, 0); start < glyphs.length; start = end, end = nextSyllable2(glyphs, start)) {
    let { category, syllableType } = glyphs[start].shaperInfo;
    if (syllableType === "symbol_cluster" || syllableType === "non_indic_cluster") continue;
    if (syllableType === "broken_cluster" && dottedCircle) {
      let g = new GlyphInfo(font, dottedCircle, [9676]);
      g.shaperInfo = new IndicInfo(1 << indicCategory(g), indicPosition(g), glyphs[start].shaperInfo.syllableType, glyphs[start].shaperInfo.syllable);
      let i = start;
      while (i < end && glyphs[i].shaperInfo.category === CATEGORIES.Repha) i++;
      glyphs.splice(i++, 0, g);
      end++;
    }
    let base = end;
    let limit = start;
    let hasReph = false;
    if (indicConfig.rephPos !== POSITIONS.Ra_To_Become_Reph && features2.rphf && start + 3 <= end && (indicConfig.rephMode === "Implicit" && !isJoiner(glyphs[start + 2]) || indicConfig.rephMode === "Explicit" && glyphs[start + 2].shaperInfo.category === CATEGORIES.ZWJ)) {
      let g = [
        glyphs[start].copy(),
        glyphs[start + 1].copy(),
        glyphs[start + 2].copy()
      ];
      if (wouldSubstitute(g.slice(0, 2), "rphf") || indicConfig.rephMode === "Explicit" && wouldSubstitute(g, "rphf")) {
        limit += 2;
        while (limit < end && isJoiner(glyphs[limit])) limit++;
        base = start;
        hasReph = true;
      }
    } else if (indicConfig.rephMode === "Log_Repha" && glyphs[start].shaperInfo.category === CATEGORIES.Repha) {
      limit++;
      while (limit < end && isJoiner(glyphs[limit])) limit++;
      base = start;
      hasReph = true;
    }
    switch (indicConfig.basePos) {
      case "Last": {
        let i = end;
        let seenBelow = false;
        do {
          let info = glyphs[--i].shaperInfo;
          if (isConsonant(glyphs[i])) {
            if (info.position !== POSITIONS.Below_C && (info.position !== POSITIONS.Post_C || seenBelow)) {
              base = i;
              break;
            }
            if (info.position === POSITIONS.Below_C) seenBelow = true;
            base = i;
          } else if (start < i && info.category === CATEGORIES.ZWJ && glyphs[i - 1].shaperInfo.category === CATEGORIES.H) break;
        } while (i > limit);
        break;
      }
      case "First":
        base = start;
        for (let i = base + 1; i < end; i++) if (isConsonant(glyphs[i])) glyphs[i].shaperInfo.position = POSITIONS.Below_C;
    }
    if (hasReph && base === start && limit - base <= 2) hasReph = false;
    for (let i = start; i < base; i++) {
      let info = glyphs[i].shaperInfo;
      info.position = Math.min(POSITIONS.Pre_C, info.position);
    }
    if (base < end) glyphs[base].shaperInfo.position = POSITIONS.Base_C;
    for (let i = base + 1; i < end; i++) if (glyphs[i].shaperInfo.category === CATEGORIES.M) {
      for (let j = i + 1; j < end; j++) if (isConsonant(glyphs[j])) {
        glyphs[j].shaperInfo.position = POSITIONS.Final_C;
        break;
      }
      break;
    }
    if (hasReph) glyphs[start].shaperInfo.position = POSITIONS.Ra_To_Become_Reph;
    if (plan.isOldSpec) {
      let disallowDoubleHalants = plan.unicodeScript !== "Malayalam";
      for (let i = base + 1; i < end; i++) if (glyphs[i].shaperInfo.category === CATEGORIES.H) {
        let j;
        for (j = end - 1; j > i; j--) if (isConsonant(glyphs[j]) || disallowDoubleHalants && glyphs[j].shaperInfo.category === CATEGORIES.H) break;
        if (glyphs[j].shaperInfo.category !== CATEGORIES.H && j > i) {
          let t = glyphs[i];
          glyphs.splice(i, 0, ...glyphs.splice(i + 1, j - i));
          glyphs[j] = t;
        }
        break;
      }
    }
    let lastPos = POSITIONS.Start;
    for (let i = start; i < end; i++) {
      let info = glyphs[i].shaperInfo;
      if (info.category & (JOINER_FLAGS | CATEGORIES.N | CATEGORIES.RS | CATEGORIES.CM | HALANT_OR_COENG_FLAGS & info.category)) {
        info.position = lastPos;
        if (info.category === CATEGORIES.H && info.position === POSITIONS.Pre_M) {
          for (let j = i; j > start; j--) if (glyphs[j - 1].shaperInfo.position !== POSITIONS.Pre_M) {
            info.position = glyphs[j - 1].shaperInfo.position;
            break;
          }
        }
      } else if (info.position !== POSITIONS.SMVD) lastPos = info.position;
    }
    let last = base;
    for (let i = base + 1; i < end; i++) if (isConsonant(glyphs[i])) {
      for (let j = last + 1; j < i; j++) if (glyphs[j].shaperInfo.position < POSITIONS.SMVD) glyphs[j].shaperInfo.position = glyphs[i].shaperInfo.position;
      last = i;
    } else if (glyphs[i].shaperInfo.category === CATEGORIES.M) last = i;
    let arr = glyphs.slice(start, end);
    arr.sort((a, b) => a.shaperInfo.position - b.shaperInfo.position);
    glyphs.splice(start, arr.length, ...arr);
    for (let i = start; i < end; i++) if (glyphs[i].shaperInfo.position === POSITIONS.Base_C) {
      base = i;
      break;
    }
    for (let i = start; i < end && glyphs[i].shaperInfo.position === POSITIONS.Ra_To_Become_Reph; i++) glyphs[i].features.rphf = true;
    let blwf = !plan.isOldSpec && indicConfig.blwfMode === "Pre_And_Post";
    for (let i = start; i < base; i++) {
      glyphs[i].features.half = true;
      if (blwf) glyphs[i].features.blwf = true;
    }
    for (let i = base + 1; i < end; i++) {
      glyphs[i].features.abvf = true;
      glyphs[i].features.pstf = true;
      glyphs[i].features.blwf = true;
    }
    if (plan.isOldSpec && plan.unicodeScript === "Devanagari") {
      for (let i = start; i + 1 < base; i++) if (glyphs[i].shaperInfo.category === CATEGORIES.Ra && glyphs[i + 1].shaperInfo.category === CATEGORIES.H && (i + 1 === base || glyphs[i + 2].shaperInfo.category === CATEGORIES.ZWJ)) {
        glyphs[i].features.blwf = true;
        glyphs[i + 1].features.blwf = true;
      }
    }
    let prefLen = 2;
    if (features2.pref && base + prefLen < end) {
      for (let i = base + 1; i + prefLen - 1 < end; i++) if (wouldSubstitute([glyphs[i].copy(), glyphs[i + 1].copy()], "pref")) {
        for (let j = 0; j < prefLen; j++) glyphs[i++].features.pref = true;
        if (features2.cfar) for (; i < end; i++) glyphs[i].features.cfar = true;
        break;
      }
    }
    for (let i = start + 1; i < end; i++) if (isJoiner(glyphs[i])) {
      let nonJoiner = glyphs[i].shaperInfo.category === CATEGORIES.ZWNJ;
      let j = i;
      do {
        j--;
        if (nonJoiner) delete glyphs[j].features.half;
      } while (j > start && !isConsonant(glyphs[j]));
    }
  }
}
function finalReordering(font, glyphs, plan) {
  let indicConfig = plan.indicConfig;
  let features2 = font._layoutEngine.engine.GSUBProcessor.features;
  for (let start = 0, end = nextSyllable2(glyphs, 0); start < glyphs.length; start = end, end = nextSyllable2(glyphs, start)) {
    let tryPref = !!features2.pref;
    let base = start;
    for (; base < end; base++) if (glyphs[base].shaperInfo.position >= POSITIONS.Base_C) {
      if (tryPref && base + 1 < end) {
        for (let i = base + 1; i < end; i++) if (glyphs[i].features.pref) {
          if (!(glyphs[i].substituted && glyphs[i].isLigated && !glyphs[i].isMultiplied)) {
            base = i;
            while (base < end && isHalantOrCoeng(glyphs[base])) base++;
            glyphs[base].shaperInfo.position = POSITIONS.BASE_C;
            tryPref = false;
          }
          break;
        }
      }
      if (plan.unicodeScript === "Malayalam") for (let i = base + 1; i < end; i++) {
        while (i < end && isJoiner(glyphs[i])) i++;
        if (i === end || !isHalantOrCoeng(glyphs[i])) break;
        i++;
        while (i < end && isJoiner(glyphs[i])) i++;
        if (i < end && isConsonant(glyphs[i]) && glyphs[i].shaperInfo.position === POSITIONS.Below_C) {
          base = i;
          glyphs[base].shaperInfo.position = POSITIONS.Base_C;
        }
      }
      if (start < base && glyphs[base].shaperInfo.position > POSITIONS.Base_C) base--;
      break;
    }
    if (base === end && start < base && glyphs[base - 1].shaperInfo.category === CATEGORIES.ZWJ) base--;
    if (base < end) while (start < base && glyphs[base].shaperInfo.category & (CATEGORIES.N | HALANT_OR_COENG_FLAGS)) base--;
    if (start + 1 < end && start < base) {
      let newPos = base === end ? base - 2 : base - 1;
      if (plan.unicodeScript !== "Malayalam" && plan.unicodeScript !== "Tamil") {
        while (newPos > start && !(glyphs[newPos].shaperInfo.category & (CATEGORIES.M | HALANT_OR_COENG_FLAGS))) newPos--;
        if (isHalantOrCoeng(glyphs[newPos]) && glyphs[newPos].shaperInfo.position !== POSITIONS.Pre_M) {
          if (newPos + 1 < end && isJoiner(glyphs[newPos + 1])) newPos++;
        } else newPos = start;
      }
      if (start < newPos && glyphs[newPos].shaperInfo.position !== POSITIONS.Pre_M) {
        for (let i = newPos; i > start; i--) if (glyphs[i - 1].shaperInfo.position === POSITIONS.Pre_M) {
          let oldPos = i - 1;
          if (oldPos < base && base <= newPos) base--;
          let tmp = glyphs[oldPos];
          glyphs.splice(oldPos, 0, ...glyphs.splice(oldPos + 1, newPos - oldPos));
          glyphs[newPos] = tmp;
          newPos--;
        }
      }
    }
    if (start + 1 < end && glyphs[start].shaperInfo.position === POSITIONS.Ra_To_Become_Reph && glyphs[start].shaperInfo.category === CATEGORIES.Repha !== (glyphs[start].isLigated && !glyphs[start].isMultiplied)) {
      let newRephPos;
      let rephPos = indicConfig.rephPos;
      let found = false;
      if (rephPos !== POSITIONS.After_Post) {
        newRephPos = start + 1;
        while (newRephPos < base && !isHalantOrCoeng(glyphs[newRephPos])) newRephPos++;
        if (newRephPos < base && isHalantOrCoeng(glyphs[newRephPos])) {
          if (newRephPos + 1 < base && isJoiner(glyphs[newRephPos + 1])) newRephPos++;
          found = true;
        }
        if (!found && rephPos === POSITIONS.After_Main) {
          newRephPos = base;
          while (newRephPos + 1 < end && glyphs[newRephPos + 1].shaperInfo.position <= POSITIONS.After_Main) newRephPos++;
          found = newRephPos < end;
        }
        if (!found && rephPos === POSITIONS.After_Sub) {
          newRephPos = base;
          while (newRephPos + 1 < end && !(glyphs[newRephPos + 1].shaperInfo.position & (POSITIONS.Post_C | POSITIONS.After_Post | POSITIONS.SMVD))) newRephPos++;
          found = newRephPos < end;
        }
      }
      if (!found) {
        newRephPos = start + 1;
        while (newRephPos < base && !isHalantOrCoeng(glyphs[newRephPos])) newRephPos++;
        if (newRephPos < base && isHalantOrCoeng(glyphs[newRephPos])) {
          if (newRephPos + 1 < base && isJoiner(glyphs[newRephPos + 1])) newRephPos++;
          found = true;
        }
      }
      if (!found) {
        newRephPos = end - 1;
        while (newRephPos > start && glyphs[newRephPos].shaperInfo.position === POSITIONS.SMVD) newRephPos--;
        if (isHalantOrCoeng(glyphs[newRephPos])) {
          for (let i = base + 1; i < newRephPos; i++) if (glyphs[i].shaperInfo.category === CATEGORIES.M) newRephPos--;
        }
      }
      let reph = glyphs[start];
      glyphs.splice(start, 0, ...glyphs.splice(start + 1, newRephPos - start));
      glyphs[newRephPos] = reph;
      if (start < base && base <= newRephPos) base--;
    }
    if (tryPref && base + 1 < end) {
      for (let i = base + 1; i < end; i++) if (glyphs[i].features.pref) {
        if (glyphs[i].isLigated && !glyphs[i].isMultiplied) {
          let newPos = base;
          if (plan.unicodeScript !== "Malayalam" && plan.unicodeScript !== "Tamil") {
            while (newPos > start && !(glyphs[newPos - 1].shaperInfo.category & (CATEGORIES.M | HALANT_OR_COENG_FLAGS))) newPos--;
            if (newPos > start && glyphs[newPos - 1].shaperInfo.category === CATEGORIES.M) {
              let oldPos2 = i;
              for (let j = base + 1; j < oldPos2; j++) if (glyphs[j].shaperInfo.category === CATEGORIES.M) {
                newPos--;
                break;
              }
            }
          }
          if (newPos > start && isHalantOrCoeng(glyphs[newPos - 1])) {
            if (newPos < end && isJoiner(glyphs[newPos])) newPos++;
          }
          let oldPos = i;
          let tmp = glyphs[oldPos];
          glyphs.splice(newPos + 1, 0, ...glyphs.splice(newPos, oldPos - newPos));
          glyphs[newPos] = tmp;
          if (newPos <= base && base < oldPos) base++;
        }
        break;
      }
    }
    if (glyphs[start].shaperInfo.position === POSITIONS.Pre_M && (!start || !/Cf|Mn/.test(getCategory(glyphs[start - 1].codePoints[0])))) glyphs[start].features.init = true;
  }
}
function nextSyllable2(glyphs, start) {
  if (start >= glyphs.length) return start;
  let syllable = glyphs[start].shaperInfo.syllable;
  while (++start < glyphs.length && glyphs[start].shaperInfo.syllable === syllable) ;
  return start;
}

// node_modules/fontkit/dist/node/shapers/HangulShaper.js
var HangulShaper = class extends DefaultShaper {
  static scripts = ["hang"];
  static zeroMarkWidths = "NONE";
  static planFeatures(plan) {
    plan.add([
      "ljmo",
      "vjmo",
      "tjmo"
    ], false);
  }
  static assignFeatures(plan, glyphs) {
    let state = 0;
    let i = 0;
    while (i < glyphs.length) {
      let action;
      let code = glyphs[i].codePoints[0];
      let type = getType(code);
      [action, state] = STATE_TABLE2[state][type];
      switch (action) {
        case DECOMPOSE:
          if (!plan.font.hasGlyphForCodePoint(code)) i = decompose(glyphs, i, plan.font);
          break;
        case COMPOSE:
          i = compose(glyphs, i, plan.font);
          break;
        case TONE_MARK:
          reorderToneMark(glyphs, i, plan.font);
          break;
        case INVALID:
          i = insertDottedCircle(glyphs, i, plan.font);
      }
      i++;
    }
  }
};
var HANGUL_BASE = 44032;
var HANGUL_END = 55204;
var HANGUL_COUNT = 11173;
var L_BASE = 4352;
var V_BASE = 4449;
var T_BASE = 4519;
var V_COUNT = 21;
var T_COUNT = 28;
var L_END = 4370;
var V_END = 4469;
var T_END = 4546;
var DOTTED_CIRCLE = 9676;
var isL = (code) => 4352 <= code && code <= 4447 || 43360 <= code && code <= 43388;
var isV = (code) => 4448 <= code && code <= 4519 || 55216 <= code && code <= 55238;
var isT = (code) => 4520 <= code && code <= 4607 || 55243 <= code && code <= 55291;
var isTone = (code) => 12334 <= code && code <= 12335;
var isLVT = (code) => HANGUL_BASE <= code && code <= HANGUL_END;
var isLV = (code) => code - HANGUL_BASE < HANGUL_COUNT && (code - HANGUL_BASE) % T_COUNT === 0;
var isCombiningL = (code) => L_BASE <= code && code <= L_END;
var isCombiningV = (code) => V_BASE <= code && code <= V_END;
var isCombiningT = (code) => 1 <= code && code <= T_END;
var X = 0;
var L = 1;
var V = 2;
var T = 3;
var LV = 4;
var LVT = 5;
var M = 6;
function getType(code) {
  if (isL(code)) return L;
  if (isV(code)) return V;
  if (isT(code)) return T;
  if (isLV(code)) return LV;
  if (isLVT(code)) return LVT;
  if (isTone(code)) return M;
  return X;
}
var NO_ACTION = 0;
var DECOMPOSE = 1;
var COMPOSE = 2;
var TONE_MARK = 4;
var INVALID = 5;
var STATE_TABLE2 = [
  [
    [NO_ACTION, 0],
    [NO_ACTION, 1],
    [NO_ACTION, 0],
    [NO_ACTION, 0],
    [DECOMPOSE, 2],
    [DECOMPOSE, 3],
    [INVALID, 0]
  ],
  [
    [NO_ACTION, 0],
    [NO_ACTION, 1],
    [COMPOSE, 2],
    [NO_ACTION, 0],
    [DECOMPOSE, 2],
    [DECOMPOSE, 3],
    [INVALID, 0]
  ],
  [
    [NO_ACTION, 0],
    [NO_ACTION, 1],
    [NO_ACTION, 0],
    [COMPOSE, 3],
    [DECOMPOSE, 2],
    [DECOMPOSE, 3],
    [TONE_MARK, 0]
  ],
  [
    [NO_ACTION, 0],
    [NO_ACTION, 1],
    [NO_ACTION, 0],
    [NO_ACTION, 0],
    [DECOMPOSE, 2],
    [DECOMPOSE, 3],
    [TONE_MARK, 0]
  ]
];
function getGlyph(font, code, features2) {
  return new GlyphInfo(font, font.glyphForCodePoint(code).id, [code], features2);
}
function decompose(glyphs, i, font) {
  let glyph = glyphs[i];
  let s = glyph.codePoints[0] - HANGUL_BASE;
  let t = T_BASE + s % T_COUNT;
  s = s / T_COUNT | 0;
  let l = L_BASE + s / V_COUNT | 0;
  let v = V_BASE + s % V_COUNT;
  if (!font.hasGlyphForCodePoint(l) || !font.hasGlyphForCodePoint(v) || t !== T_BASE && !font.hasGlyphForCodePoint(t)) return i;
  let ljmo = getGlyph(font, l, glyph.features);
  ljmo.features.ljmo = true;
  let vjmo = getGlyph(font, v, glyph.features);
  vjmo.features.vjmo = true;
  let insert = [ljmo, vjmo];
  if (t > T_BASE) {
    let tjmo = getGlyph(font, t, glyph.features);
    tjmo.features.tjmo = true;
    insert.push(tjmo);
  }
  glyphs.splice(i, 1, ...insert);
  return i + insert.length - 1;
}
function compose(glyphs, i, font) {
  let glyph = glyphs[i];
  let type = getType(glyphs[i].codePoints[0]);
  let prev = glyphs[i - 1].codePoints[0];
  let prevType = getType(prev);
  let lv, ljmo, vjmo, tjmo;
  if (prevType === LV && type === T) {
    lv = prev;
    tjmo = glyph;
  } else {
    if (type === V) {
      ljmo = glyphs[i - 1];
      vjmo = glyph;
    } else {
      ljmo = glyphs[i - 2];
      vjmo = glyphs[i - 1];
      tjmo = glyph;
    }
    let l = ljmo.codePoints[0];
    let v = vjmo.codePoints[0];
    if (isCombiningL(l) && isCombiningV(v)) lv = HANGUL_BASE + ((l - L_BASE) * V_COUNT + (v - V_BASE)) * T_COUNT;
  }
  let t = tjmo && tjmo.codePoints[0] || T_BASE;
  if (lv != null && (t === T_BASE || isCombiningT(t))) {
    let s = lv + (t - T_BASE);
    if (font.hasGlyphForCodePoint(s)) {
      let del = prevType === V ? 3 : 2;
      glyphs.splice(i - del + 1, del, getGlyph(font, s, glyph.features));
      return i - del + 1;
    }
  }
  if (ljmo) ljmo.features.ljmo = true;
  if (vjmo) vjmo.features.vjmo = true;
  if (tjmo) tjmo.features.tjmo = true;
  if (prevType === LV) {
    decompose(glyphs, i - 1, font);
    return i + 1;
  }
  return i;
}
function getLength(code) {
  switch (getType(code)) {
    case LV:
    case LVT:
      return 1;
    case V:
      return 2;
    case T:
      return 3;
  }
}
function reorderToneMark(glyphs, i, font) {
  let glyph = glyphs[i];
  let code = glyphs[i].codePoints[0];
  if (font.glyphForCodePoint(code).advanceWidth === 0) return;
  let len = getLength(glyphs[i - 1].codePoints[0]);
  glyphs.splice(i, 1);
  return glyphs.splice(i - len, 0, glyph);
}
function insertDottedCircle(glyphs, i, font) {
  let glyph = glyphs[i];
  let code = glyphs[i].codePoints[0];
  if (font.hasGlyphForCodePoint(DOTTED_CIRCLE)) {
    let dottedCircle = getGlyph(font, DOTTED_CIRCLE, glyph.features);
    let idx = font.glyphForCodePoint(code).advanceWidth === 0 ? i : i + 1;
    glyphs.splice(idx, 0, dottedCircle);
    i++;
  }
  return i;
}

// node_modules/fontkit/dist/node/shapers/HebrewShaper.js
var HebrewShaper = class extends DefaultShaper {
  static scripts = ["hebr"];
  static assignFeatures(plan, glyphs) {
    super.assignFeatures(plan, glyphs);
    if (!hasGposMark(plan.font)) composeHebrew(glyphs, plan.font);
    reorderMarksHebrew(glyphs);
  }
};
var DAGESH_FORMS = {
  1488: 64304,
  1489: 64305,
  1490: 64306,
  1491: 64307,
  1492: 64308,
  1493: 64309,
  1494: 64310,
  1496: 64312,
  1497: 64313,
  1498: 64314,
  1499: 64315,
  1500: 64316,
  1502: 64318,
  1504: 64320,
  1505: 64321,
  1507: 64323,
  1508: 64324,
  1510: 64326,
  1511: 64327,
  1512: 64328,
  1513: 64329,
  1514: 64330
};
function composeHebrewPair(a, b) {
  switch (b) {
    case 1460:
      if (a === 1497) return 64285;
      return null;
    case 1463:
      if (a === 1522) return 64287;
      if (a === 1488) return 64302;
      return null;
    case 1464:
      if (a === 1488) return 64303;
      return null;
    case 1465:
      if (a === 1493) return 64331;
      return null;
    case 1468:
      if (a >= 1488 && a <= 1514) return DAGESH_FORMS[a] || null;
      if (a === 64298) return 64300;
      if (a === 64299) return 64301;
      return null;
    case 1471:
      if (a === 1489) return 64332;
      if (a === 1499) return 64333;
      if (a === 1508) return 64334;
      return null;
    case 1473:
      if (a === 1513) return 64298;
      if (a === 64329) return 64300;
      return null;
    case 1474:
      if (a === 1513) return 64299;
      if (a === 64329) return 64301;
      return null;
    default:
      return null;
  }
}
function composeHebrew(glyphs, font) {
  let i = 0;
  while (i + 1 < glyphs.length) {
    let composed = glyphs[i].codePoints[0];
    let consumed = 1;
    while (i + consumed < glyphs.length) {
      const b = glyphs[i + consumed].codePoints[0];
      const ab = composeHebrewPair(composed, b);
      if (ab == null || !font.hasGlyphForCodePoint(ab)) break;
      composed = ab;
      consumed++;
    }
    if (consumed > 1) {
      let cps = [];
      for (let j = 0; j < consumed; j++) cps = cps.concat(glyphs[i + j].codePoints);
      glyphs[i].id = font.glyphForCodePoint(composed).id;
      glyphs[i].codePoints = cps;
      glyphs.splice(i + 1, consumed - 1);
    }
    i++;
  }
}
function isPatahOrQamats(cp) {
  return cp === 1463 || cp === 1464;
}
function isShevaOrHiriq(cp) {
  return cp === 1456 || cp === 1460;
}
function isMetegOrBelow(cp) {
  if (cp === 1469) return true;
  const ccc = getCombiningClass(cp);
  return ccc === "Below" || ccc === "Below_Right" || ccc === "Below_Left" || ccc === "Attached_Below";
}
function reorderMarksHebrew(glyphs) {
  for (let i = 2; i < glyphs.length; i++) {
    const triplet = [
      glyphs[i - 2],
      glyphs[i - 1],
      glyphs[i]
    ];
    const cps = triplet.map((g) => g.codePoints[0]);
    if (cps.some((cp) => isPatahOrQamats(cp)) && cps.some((cp) => isShevaOrHiriq(cp)) && cps.some((cp) => isMetegOrBelow(cp))) {
      const patah = triplet.find((g) => isPatahOrQamats(g.codePoints[0]));
      const sheva = triplet.find((g) => isShevaOrHiriq(g.codePoints[0]));
      const meteg = triplet.find((g) => isMetegOrBelow(g.codePoints[0]));
      glyphs[i - 2] = patah;
      glyphs[i - 1] = meteg;
      glyphs[i] = sheva;
      break;
    }
  }
}
function hasGposMark(font) {
  const gpos = font.GPOS;
  if (!gpos || !gpos.scriptList || !gpos.featureList) return false;
  for (const entry of gpos.scriptList) {
    if (entry.tag !== "hebr") continue;
    const langSyses = [];
    if (entry.script?.defaultLangSys) langSyses.push(entry.script.defaultLangSys);
    for (const lang of entry.script?.langSysRecords || []) if (lang.langSys) langSyses.push(lang.langSys);
    for (const langSys of langSyses) for (const featureIndex of langSys.featureIndexes || []) if (gpos.featureList[featureIndex]?.tag === "mark") return true;
  }
  return false;
}

// node_modules/fontkit/dist/node/shapers/MyanmarShaper.js
var CATEGORIES2 = {
  X: 0,
  C: 1,
  IV: 2,
  DB: 3,
  H: 4,
  ZWNJ: 5,
  ZWJ: 6,
  SM: 7,
  A: 8,
  GB: 9,
  DOTTEDCIRCLE: 10,
  Ra: 11,
  CS: 12,
  VAbv: 13,
  VBlw: 14,
  VPre: 15,
  VPst: 16,
  As: 17,
  MH: 18,
  MR: 19,
  MW: 20,
  MY: 21,
  PT: 22,
  VS: 23,
  ML: 24,
  SMPst: 25
};
var myanmar_default = {
  "stateTable": [
    [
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
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0
    ],
    [
      0,
      2,
      2,
      3,
      4,
      5,
      5,
      6,
      7,
      2,
      2,
      8,
      9,
      10,
      11,
      12,
      13,
      14,
      15,
      16,
      17,
      18,
      19,
      20,
      21,
      22
    ],
    [
      0,
      0,
      0,
      23,
      24,
      25,
      25,
      26,
      27,
      0,
      0,
      0,
      0,
      28,
      29,
      30,
      31,
      32,
      33,
      34,
      35,
      36,
      37,
      38,
      39,
      26
    ],
    [
      0,
      0,
      0,
      0,
      0,
      40,
      40,
      6,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      13,
      41,
      0,
      0,
      0,
      0,
      19,
      0,
      0,
      6
    ],
    [
      0,
      42,
      42,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      42,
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
      0
    ],
    [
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
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0
    ],
    [
      0,
      0,
      0,
      0,
      0,
      40,
      40,
      6,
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
      19,
      0,
      0,
      6
    ],
    [
      0,
      0,
      0,
      3,
      0,
      40,
      40,
      6,
      7,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      13,
      0,
      0,
      0,
      0,
      0,
      19,
      0,
      0,
      6
    ],
    [
      0,
      0,
      0,
      23,
      24,
      25,
      25,
      26,
      27,
      0,
      0,
      0,
      0,
      28,
      29,
      30,
      31,
      43,
      33,
      34,
      35,
      36,
      37,
      38,
      39,
      26
    ],
    [
      0,
      2,
      2,
      0,
      0,
      0,
      0,
      0,
      0,
      2,
      2,
      2,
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
      0
    ],
    [
      0,
      0,
      0,
      3,
      0,
      40,
      40,
      6,
      7,
      0,
      0,
      0,
      0,
      10,
      11,
      0,
      13,
      0,
      0,
      0,
      0,
      0,
      19,
      0,
      0,
      6
    ],
    [
      0,
      0,
      0,
      3,
      0,
      40,
      40,
      6,
      7,
      0,
      0,
      0,
      0,
      0,
      11,
      0,
      13,
      0,
      0,
      0,
      0,
      0,
      19,
      0,
      0,
      6
    ],
    [
      0,
      0,
      0,
      3,
      0,
      40,
      40,
      6,
      7,
      0,
      0,
      0,
      0,
      10,
      11,
      12,
      13,
      0,
      0,
      0,
      0,
      0,
      19,
      44,
      0,
      6
    ],
    [
      0,
      0,
      0,
      45,
      0,
      40,
      40,
      6,
      46,
      0,
      0,
      0,
      0,
      47,
      0,
      0,
      13,
      48,
      49,
      0,
      0,
      0,
      19,
      0,
      48,
      6
    ],
    [
      0,
      0,
      0,
      3,
      0,
      40,
      40,
      6,
      7,
      0,
      0,
      0,
      0,
      10,
      11,
      12,
      13,
      14,
      15,
      16,
      17,
      18,
      19,
      0,
      21,
      6
    ],
    [
      0,
      0,
      0,
      3,
      0,
      40,
      40,
      6,
      7,
      0,
      0,
      0,
      0,
      10,
      11,
      12,
      13,
      44,
      0,
      0,
      0,
      0,
      19,
      0,
      21,
      6
    ],
    [
      0,
      0,
      0,
      3,
      0,
      40,
      40,
      6,
      7,
      0,
      0,
      0,
      0,
      10,
      11,
      12,
      13,
      0,
      15,
      0,
      17,
      0,
      19,
      0,
      21,
      6
    ],
    [
      0,
      0,
      0,
      3,
      0,
      40,
      40,
      6,
      7,
      0,
      0,
      0,
      0,
      10,
      11,
      12,
      13,
      44,
      50,
      0,
      0,
      0,
      19,
      0,
      21,
      6
    ],
    [
      0,
      0,
      0,
      3,
      0,
      40,
      40,
      6,
      7,
      0,
      0,
      0,
      0,
      10,
      11,
      12,
      13,
      51,
      15,
      16,
      17,
      0,
      19,
      0,
      21,
      6
    ],
    [
      0,
      0,
      0,
      52,
      0,
      40,
      40,
      6,
      19,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      6,
      0,
      0,
      0,
      0,
      19,
      0,
      0,
      6
    ],
    [
      0,
      0,
      0,
      3,
      4,
      40,
      40,
      6,
      7,
      0,
      0,
      0,
      0,
      10,
      11,
      12,
      13,
      14,
      15,
      16,
      17,
      18,
      19,
      0,
      21,
      6
    ],
    [
      0,
      0,
      0,
      3,
      0,
      40,
      40,
      6,
      7,
      0,
      0,
      0,
      0,
      10,
      11,
      12,
      13,
      44,
      0,
      0,
      0,
      0,
      19,
      0,
      0,
      6
    ],
    [
      0,
      0,
      0,
      0,
      0,
      40,
      40,
      6,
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
      19,
      0,
      0,
      6
    ],
    [
      0,
      0,
      0,
      0,
      0,
      25,
      25,
      26,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      31,
      53,
      0,
      0,
      0,
      0,
      37,
      0,
      0,
      26
    ],
    [
      0,
      54,
      54,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      54,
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
      0
    ],
    [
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
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0
    ],
    [
      0,
      0,
      0,
      0,
      0,
      25,
      25,
      26,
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
      37,
      0,
      0,
      26
    ],
    [
      0,
      0,
      0,
      23,
      0,
      25,
      25,
      26,
      27,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      31,
      0,
      0,
      0,
      0,
      0,
      37,
      0,
      0,
      26
    ],
    [
      0,
      0,
      0,
      23,
      0,
      25,
      25,
      26,
      27,
      0,
      0,
      0,
      0,
      28,
      29,
      0,
      31,
      0,
      0,
      0,
      0,
      0,
      37,
      0,
      0,
      26
    ],
    [
      0,
      0,
      0,
      23,
      0,
      25,
      25,
      26,
      27,
      0,
      0,
      0,
      0,
      0,
      29,
      0,
      31,
      0,
      0,
      0,
      0,
      0,
      37,
      0,
      0,
      26
    ],
    [
      0,
      0,
      0,
      23,
      0,
      25,
      25,
      26,
      27,
      0,
      0,
      0,
      0,
      28,
      29,
      30,
      31,
      0,
      0,
      0,
      0,
      0,
      37,
      55,
      0,
      26
    ],
    [
      0,
      0,
      0,
      56,
      0,
      25,
      25,
      26,
      57,
      0,
      0,
      0,
      0,
      58,
      0,
      0,
      31,
      59,
      60,
      0,
      0,
      0,
      37,
      0,
      59,
      26
    ],
    [
      0,
      0,
      0,
      23,
      0,
      25,
      25,
      26,
      27,
      0,
      0,
      0,
      0,
      28,
      29,
      30,
      31,
      32,
      33,
      34,
      35,
      36,
      37,
      0,
      39,
      26
    ],
    [
      0,
      0,
      0,
      23,
      0,
      25,
      25,
      26,
      27,
      0,
      0,
      0,
      0,
      28,
      29,
      30,
      31,
      55,
      0,
      0,
      0,
      0,
      37,
      0,
      39,
      26
    ],
    [
      0,
      0,
      0,
      23,
      0,
      25,
      25,
      26,
      27,
      0,
      0,
      0,
      0,
      28,
      29,
      30,
      31,
      0,
      33,
      0,
      35,
      0,
      37,
      0,
      39,
      26
    ],
    [
      0,
      0,
      0,
      23,
      0,
      25,
      25,
      26,
      27,
      0,
      0,
      0,
      0,
      28,
      29,
      30,
      31,
      55,
      61,
      0,
      0,
      0,
      37,
      0,
      39,
      26
    ],
    [
      0,
      0,
      0,
      23,
      0,
      25,
      25,
      26,
      27,
      0,
      0,
      0,
      0,
      28,
      29,
      30,
      31,
      62,
      33,
      34,
      35,
      0,
      37,
      0,
      39,
      26
    ],
    [
      0,
      0,
      0,
      63,
      0,
      25,
      25,
      26,
      37,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      26,
      0,
      0,
      0,
      0,
      37,
      0,
      0,
      26
    ],
    [
      0,
      0,
      0,
      23,
      24,
      25,
      25,
      26,
      27,
      0,
      0,
      0,
      0,
      28,
      29,
      30,
      31,
      32,
      33,
      34,
      35,
      36,
      37,
      0,
      39,
      26
    ],
    [
      0,
      0,
      0,
      23,
      0,
      25,
      25,
      26,
      27,
      0,
      0,
      0,
      0,
      28,
      29,
      30,
      31,
      55,
      0,
      0,
      0,
      0,
      37,
      0,
      0,
      26
    ],
    [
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
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0
    ],
    [
      0,
      0,
      0,
      0,
      0,
      40,
      40,
      6,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      13,
      0,
      0,
      0,
      0,
      0,
      19,
      0,
      0,
      6
    ],
    [
      0,
      0,
      0,
      3,
      4,
      40,
      40,
      6,
      7,
      0,
      0,
      0,
      0,
      10,
      11,
      12,
      13,
      14,
      15,
      16,
      17,
      18,
      19,
      20,
      21,
      6
    ],
    [
      0,
      0,
      0,
      23,
      64,
      25,
      25,
      26,
      27,
      0,
      0,
      0,
      0,
      28,
      29,
      30,
      31,
      32,
      33,
      34,
      35,
      36,
      37,
      0,
      39,
      26
    ],
    [
      0,
      0,
      0,
      3,
      0,
      40,
      40,
      6,
      7,
      0,
      0,
      0,
      0,
      10,
      11,
      12,
      13,
      0,
      0,
      0,
      0,
      0,
      19,
      0,
      0,
      6
    ],
    [
      0,
      0,
      0,
      0,
      0,
      40,
      40,
      6,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      13,
      41,
      0,
      0,
      0,
      0,
      19,
      0,
      0,
      6
    ],
    [
      0,
      0,
      0,
      45,
      0,
      40,
      40,
      6,
      46,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      13,
      0,
      0,
      0,
      0,
      0,
      19,
      0,
      0,
      6
    ],
    [
      0,
      0,
      0,
      45,
      0,
      40,
      40,
      6,
      46,
      0,
      0,
      0,
      0,
      47,
      0,
      0,
      13,
      0,
      0,
      0,
      0,
      0,
      19,
      0,
      0,
      6
    ],
    [
      0,
      0,
      0,
      45,
      0,
      40,
      40,
      6,
      46,
      0,
      0,
      0,
      0,
      47,
      0,
      0,
      13,
      48,
      0,
      0,
      0,
      0,
      19,
      0,
      0,
      6
    ],
    [
      0,
      0,
      0,
      45,
      0,
      40,
      40,
      6,
      46,
      0,
      0,
      0,
      0,
      47,
      0,
      0,
      13,
      48,
      0,
      0,
      0,
      0,
      19,
      0,
      48,
      6
    ],
    [
      0,
      0,
      0,
      3,
      0,
      40,
      40,
      6,
      7,
      0,
      0,
      0,
      0,
      10,
      11,
      12,
      13,
      44,
      0,
      0,
      0,
      0,
      19,
      0,
      21,
      6
    ],
    [
      0,
      0,
      0,
      3,
      0,
      40,
      40,
      6,
      7,
      0,
      0,
      0,
      0,
      10,
      11,
      12,
      13,
      0,
      15,
      16,
      17,
      0,
      19,
      0,
      21,
      6
    ],
    [
      0,
      0,
      0,
      0,
      0,
      40,
      40,
      6,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      6,
      0,
      0,
      0,
      0,
      19,
      0,
      0,
      6
    ],
    [
      0,
      0,
      0,
      0,
      0,
      25,
      25,
      26,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      31,
      0,
      0,
      0,
      0,
      0,
      37,
      0,
      0,
      26
    ],
    [
      0,
      0,
      0,
      23,
      24,
      25,
      25,
      26,
      27,
      0,
      0,
      0,
      0,
      28,
      29,
      30,
      31,
      32,
      33,
      34,
      35,
      36,
      37,
      38,
      39,
      26
    ],
    [
      0,
      0,
      0,
      23,
      0,
      25,
      25,
      26,
      27,
      0,
      0,
      0,
      0,
      28,
      29,
      30,
      31,
      0,
      0,
      0,
      0,
      0,
      37,
      0,
      0,
      26
    ],
    [
      0,
      0,
      0,
      0,
      0,
      25,
      25,
      26,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      31,
      53,
      0,
      0,
      0,
      0,
      37,
      0,
      0,
      26
    ],
    [
      0,
      0,
      0,
      56,
      0,
      25,
      25,
      26,
      57,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      31,
      0,
      0,
      0,
      0,
      0,
      37,
      0,
      0,
      26
    ],
    [
      0,
      0,
      0,
      56,
      0,
      25,
      25,
      26,
      57,
      0,
      0,
      0,
      0,
      58,
      0,
      0,
      31,
      0,
      0,
      0,
      0,
      0,
      37,
      0,
      0,
      26
    ],
    [
      0,
      0,
      0,
      56,
      0,
      25,
      25,
      26,
      57,
      0,
      0,
      0,
      0,
      58,
      0,
      0,
      31,
      59,
      0,
      0,
      0,
      0,
      37,
      0,
      0,
      26
    ],
    [
      0,
      0,
      0,
      56,
      0,
      25,
      25,
      26,
      57,
      0,
      0,
      0,
      0,
      58,
      0,
      0,
      31,
      59,
      0,
      0,
      0,
      0,
      37,
      0,
      59,
      26
    ],
    [
      0,
      0,
      0,
      23,
      0,
      25,
      25,
      26,
      27,
      0,
      0,
      0,
      0,
      28,
      29,
      30,
      31,
      55,
      0,
      0,
      0,
      0,
      37,
      0,
      39,
      26
    ],
    [
      0,
      0,
      0,
      23,
      0,
      25,
      25,
      26,
      27,
      0,
      0,
      0,
      0,
      28,
      29,
      30,
      31,
      0,
      33,
      34,
      35,
      0,
      37,
      0,
      39,
      26
    ],
    [
      0,
      0,
      0,
      0,
      0,
      25,
      25,
      26,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      26,
      0,
      0,
      0,
      0,
      37,
      0,
      0,
      26
    ],
    [
      0,
      2,
      2,
      3,
      4,
      40,
      40,
      6,
      7,
      2,
      2,
      2,
      0,
      10,
      11,
      12,
      13,
      14,
      15,
      16,
      17,
      18,
      19,
      20,
      21,
      6
    ]
  ],
  "accepting": [
    false,
    true,
    true,
    true,
    true,
    true,
    true,
    true,
    true,
    false,
    true,
    true,
    true,
    true,
    true,
    true,
    true,
    true,
    true,
    true,
    true,
    true,
    true,
    true,
    true,
    true,
    true,
    true,
    true,
    true,
    true,
    true,
    true,
    true,
    true,
    true,
    true,
    true,
    true,
    true,
    true,
    true,
    true,
    true,
    true,
    true,
    true,
    true,
    true,
    true,
    true,
    true,
    true,
    true,
    true,
    true,
    true,
    true,
    true,
    true,
    true,
    true,
    true,
    true,
    true
  ],
  "tags": [
    [],
    ["broken_cluster"],
    ["consonant_syllable"],
    ["broken_cluster"],
    ["broken_cluster"],
    ["non_myanmar_cluster", "broken_cluster"],
    ["broken_cluster"],
    ["broken_cluster"],
    ["consonant_syllable"],
    [],
    ["broken_cluster"],
    ["broken_cluster"],
    ["broken_cluster"],
    ["broken_cluster"],
    ["broken_cluster"],
    ["broken_cluster"],
    ["broken_cluster"],
    ["broken_cluster"],
    ["broken_cluster"],
    ["broken_cluster"],
    ["broken_cluster"],
    ["broken_cluster"],
    ["non_myanmar_cluster", "broken_cluster"],
    ["consonant_syllable"],
    ["consonant_syllable"],
    ["consonant_syllable"],
    ["consonant_syllable"],
    ["consonant_syllable"],
    ["consonant_syllable"],
    ["consonant_syllable"],
    ["consonant_syllable"],
    ["consonant_syllable"],
    ["consonant_syllable"],
    ["consonant_syllable"],
    ["consonant_syllable"],
    ["consonant_syllable"],
    ["consonant_syllable"],
    ["consonant_syllable"],
    ["consonant_syllable"],
    ["consonant_syllable"],
    ["broken_cluster"],
    ["broken_cluster"],
    ["broken_cluster"],
    ["consonant_syllable"],
    ["broken_cluster"],
    ["broken_cluster"],
    ["broken_cluster"],
    ["broken_cluster"],
    ["broken_cluster"],
    ["broken_cluster"],
    ["broken_cluster"],
    ["broken_cluster"],
    ["broken_cluster"],
    ["consonant_syllable"],
    ["consonant_syllable"],
    ["consonant_syllable"],
    ["consonant_syllable"],
    ["consonant_syllable"],
    ["consonant_syllable"],
    ["consonant_syllable"],
    ["consonant_syllable"],
    ["consonant_syllable"],
    ["consonant_syllable"],
    ["consonant_syllable"],
    ["broken_cluster"]
  ]
};
var POS = {
  PRE_M: 2,
  PRE_C: 3,
  BASE_C: 4,
  AFTER_MAIN: 5,
  BEFORE_SUB: 7,
  BELOW_C: 8,
  AFTER_SUB: 9
};
var CATEGORY_DATA = buildCategoryData();
function buildCategoryData() {
  const data = /* @__PURE__ */ Object.create(null);
  const set = (cp, cat) => {
    data[cp] = cat;
  };
  const range2 = (start, end, cat) => {
    for (let cp = start; cp <= end; cp++) data[cp] = cat;
  };
  range2(4096, 4099, CATEGORIES2.C);
  set(4100, CATEGORIES2.Ra);
  range2(4101, 4115, CATEGORIES2.C);
  range2(4116, 4122, CATEGORIES2.C);
  set(4123, CATEGORIES2.Ra);
  range2(4124, 4128, CATEGORIES2.C);
  range2(4129, 4138, CATEGORIES2.IV);
  range2(4139, 4140, CATEGORIES2.VPst);
  range2(4141, 4142, CATEGORIES2.VAbv);
  range2(4143, 4144, CATEGORIES2.VBlw);
  set(4145, CATEGORIES2.VPre);
  set(4146, CATEGORIES2.A);
  range2(4147, 4149, CATEGORIES2.VAbv);
  set(4150, CATEGORIES2.A);
  set(4151, CATEGORIES2.DB);
  set(4152, CATEGORIES2.SM);
  set(4153, CATEGORIES2.H);
  set(4154, CATEGORIES2.As);
  set(4155, CATEGORIES2.MY);
  set(4156, CATEGORIES2.MR);
  set(4157, CATEGORIES2.MW);
  set(4158, CATEGORIES2.MH);
  set(4159, CATEGORIES2.C);
  range2(4160, 4169, CATEGORIES2.GB);
  range2(4170, 4171, CATEGORIES2.GB);
  set(4174, CATEGORIES2.C);
  range2(4176, 4177, CATEGORIES2.C);
  range2(4178, 4181, CATEGORIES2.IV);
  range2(4182, 4183, CATEGORIES2.VPst);
  range2(4184, 4185, CATEGORIES2.VBlw);
  set(4186, CATEGORIES2.Ra);
  range2(4187, 4189, CATEGORIES2.C);
  range2(4190, 4191, CATEGORIES2.MY);
  set(4192, CATEGORIES2.ML);
  set(4193, CATEGORIES2.C);
  set(4194, CATEGORIES2.VPst);
  range2(4195, 4196, CATEGORIES2.PT);
  range2(4197, 4198, CATEGORIES2.C);
  range2(4199, 4200, CATEGORIES2.VPst);
  range2(4201, 4205, CATEGORIES2.PT);
  range2(4206, 4208, CATEGORIES2.C);
  range2(4209, 4212, CATEGORIES2.VAbv);
  range2(4213, 4225, CATEGORIES2.C);
  set(4226, CATEGORIES2.MW);
  set(4227, CATEGORIES2.VPst);
  set(4228, CATEGORIES2.VPre);
  range2(4229, 4230, CATEGORIES2.VAbv);
  range2(4231, 4237, CATEGORIES2.SM);
  set(4238, CATEGORIES2.C);
  set(4239, CATEGORIES2.SM);
  range2(4240, 4249, CATEGORIES2.GB);
  range2(4250, 4252, CATEGORIES2.SM);
  set(4253, CATEGORIES2.VAbv);
  range2(43488, 43492, CATEGORIES2.C);
  set(43493, CATEGORIES2.VAbv);
  range2(43495, 43503, CATEGORIES2.C);
  range2(43504, 43513, CATEGORIES2.GB);
  range2(43514, 43518, CATEGORIES2.C);
  range2(43616, 43631, CATEGORIES2.C);
  range2(43633, 43635, CATEGORIES2.C);
  range2(43636, 43638, CATEGORIES2.GB);
  set(43642, CATEGORIES2.C);
  set(43643, CATEGORIES2.PT);
  range2(43644, 43645, CATEGORIES2.SM);
  range2(43646, 43647, CATEGORIES2.C);
  set(160, CATEGORIES2.GB);
  set(215, CATEGORIES2.GB);
  range2(8210, 8213, CATEGORIES2.GB);
  set(8226, CATEGORIES2.GB);
  set(9676, CATEGORIES2.DOTTEDCIRCLE);
  range2(9723, 9726, CATEGORIES2.GB);
  set(8204, CATEGORIES2.ZWNJ);
  set(8205, CATEGORIES2.ZWJ);
  range2(65024, 65039, CATEGORIES2.VS);
  return data;
}
function lookupCategory(cp) {
  const cat = CATEGORY_DATA[cp];
  return cat === void 0 ? CATEGORIES2.X : cat;
}
var MyanmarInfo = class {
  constructor(category, position, syllableType, syllable) {
    this.category = category;
    this.position = position;
    this.syllableType = syllableType;
    this.syllable = syllable;
  }
};
var CONSONANT_FLAGS2 = /* @__PURE__ */ new Set([
  CATEGORIES2.C,
  CATEGORIES2.CS,
  CATEGORIES2.Ra,
  CATEGORIES2.IV,
  CATEGORIES2.GB,
  CATEGORIES2.DOTTEDCIRCLE
]);
function isConsonant2(info) {
  return CONSONANT_FLAGS2.has(info.category);
}
var MyanmarShaper = class extends DefaultShaper {
  static scripts = ["mym2"];
  static zeroMarkWidths = "BEFORE_GPOS";
  static planFeatures(plan) {
    plan.addStage(setupSyllables3);
    plan.addStage(["locl", "ccmp"]);
    plan.addStage(reorderMyanmar);
    for (let feature2 of [
      "rphf",
      "pref",
      "blwf",
      "pstf"
    ]) plan.addStage(feature2);
    plan.addStage([
      "pres",
      "abvs",
      "blws",
      "psts"
    ]);
  }
};
var stateMachine3 = new StateMachine(myanmar_default);
var SYLLABLE_TYPES = [
  "consonant_syllable",
  "non_myanmar_cluster",
  "broken_cluster"
];
function setupSyllables3(font, glyphs) {
  let categories2 = glyphs.map((glyph) => lookupCategory(glyph.codePoints[0]));
  let syllable = 0;
  let setInfo = (start, end, syllableType) => {
    ++syllable;
    for (let i = start; i < end; i++) glyphs[i].shaperInfo = new MyanmarInfo(categories2[i], 0, syllableType, syllable);
  };
  let last = 0;
  for (let [start, end, tags] of stateMachine3.match(categories2)) {
    for (let i = last; i < start; i++) setInfo(i, i + 1, "non_myanmar_cluster");
    setInfo(start, end + 1, SYLLABLE_TYPES.find((type) => tags.includes(type)));
    last = end + 1;
  }
  for (let i = last; i < glyphs.length; i++) setInfo(i, i + 1, "non_myanmar_cluster");
}
function reorderMyanmar(font, glyphs, plan) {
  const dottedCircleGlyph = font.glyphForCodePoint(9676);
  if (dottedCircleGlyph) insertDottedCircles(font, glyphs, dottedCircleGlyph.id);
  let start = 0;
  while (start < glyphs.length) {
    const end = nextSyllable3(glyphs, start);
    const type = glyphs[start].shaperInfo.syllableType;
    if (type === "consonant_syllable" || type === "broken_cluster") reorderConsonantSyllable(glyphs, start, end);
    start = end;
  }
}
function insertDottedCircles(font, glyphs, dottedCircleId) {
  for (let i = 0; i < glyphs.length; i++) {
    if (glyphs[i].shaperInfo.syllableType !== "broken_cluster") continue;
    const start = i;
    const insertAt = start;
    const syllable = glyphs[start].shaperInfo.syllable;
    const g = new GlyphInfo(font, dottedCircleId, [9676], glyphs[start].features);
    g.shaperInfo = new MyanmarInfo(CATEGORIES2.DOTTEDCIRCLE, 0, "broken_cluster", syllable);
    glyphs.splice(insertAt, 0, g);
    i = insertAt;
    while (i < glyphs.length && glyphs[i].shaperInfo.syllable === syllable) i++;
    i--;
  }
}
function nextSyllable3(glyphs, start) {
  if (start >= glyphs.length) return start;
  const syllable = glyphs[start].shaperInfo.syllable;
  while (++start < glyphs.length && glyphs[start].shaperInfo.syllable === syllable) ;
  return start;
}
function reorderConsonantSyllable(glyphs, start, end) {
  let base = end;
  let hasReph = false;
  let limit = start;
  if (start + 3 <= end && glyphs[start].shaperInfo.category === CATEGORIES2.Ra && glyphs[start + 1].shaperInfo.category === CATEGORIES2.As && glyphs[start + 2].shaperInfo.category === CATEGORIES2.H) {
    limit += 3;
    base = start;
    hasReph = true;
  }
  if (!hasReph) base = limit;
  for (let i2 = limit; i2 < end; i2++) if (isConsonant2(glyphs[i2].shaperInfo)) {
    base = i2;
    break;
  }
  let i = start;
  for (; i < start + (hasReph ? 3 : 0); i++) glyphs[i].shaperInfo.position = POS.AFTER_MAIN;
  for (; i < base; i++) glyphs[i].shaperInfo.position = POS.PRE_C;
  if (i < end) {
    glyphs[i].shaperInfo.position = POS.BASE_C;
    i++;
  }
  let pos = POS.AFTER_MAIN;
  for (; i < end; i++) {
    const info = glyphs[i].shaperInfo;
    if (info.category === CATEGORIES2.MR) {
      info.position = POS.PRE_C;
      continue;
    }
    if (info.category === CATEGORIES2.VPre) {
      info.position = POS.PRE_M;
      continue;
    }
    if (info.category === CATEGORIES2.VS) {
      info.position = glyphs[i - 1].shaperInfo.position;
      continue;
    }
    if (pos === POS.AFTER_MAIN && info.category === CATEGORIES2.VBlw) {
      pos = POS.BELOW_C;
      info.position = pos;
      continue;
    }
    if (pos === POS.BELOW_C && info.category === CATEGORIES2.A) {
      info.position = POS.BEFORE_SUB;
      continue;
    }
    if (pos === POS.BELOW_C && info.category === CATEGORIES2.VBlw) {
      info.position = pos;
      continue;
    }
    if (pos === POS.BELOW_C && info.category !== CATEGORIES2.A) {
      pos = POS.AFTER_SUB;
      info.position = pos;
      continue;
    }
    info.position = pos;
  }
  const indexed = glyphs.slice(start, end).map((g, idx) => ({
    g,
    idx
  }));
  indexed.sort((a, b) => {
    const d = a.g.shaperInfo.position - b.g.shaperInfo.position;
    return d !== 0 ? d : a.idx - b.idx;
  });
  for (let j = 0; j < indexed.length; j++) glyphs[start + j] = indexed[j].g;
  let firstLeftMatra = end;
  let lastLeftMatra = end;
  for (let j = start; j < end; j++) if (glyphs[j].shaperInfo.position === POS.PRE_M) {
    if (firstLeftMatra === end) firstLeftMatra = j;
    lastLeftMatra = j;
  }
  if (firstLeftMatra < lastLeftMatra) {
    reverseRange(glyphs, firstLeftMatra, lastLeftMatra + 1);
    let k = firstLeftMatra;
    for (let j = k; j <= lastLeftMatra; j++) if (glyphs[j].shaperInfo.category === CATEGORIES2.VPre) {
      reverseRange(glyphs, k, j + 1);
      k = j + 1;
    }
  }
}
function reverseRange(glyphs, start, end) {
  for (let i = start, j = end - 1; i < j; i++, j--) {
    const tmp = glyphs[i];
    glyphs[i] = glyphs[j];
    glyphs[j] = tmp;
  }
}

// node_modules/fontkit/dist/node/shapers/ThaiShaper.js
var ThaiShaper = class extends DefaultShaper {
  static scripts = ["thai", "lao "];
  static assignFeatures(plan, glyphs) {
    super.assignFeatures(plan, glyphs);
    preprocessThai(glyphs, plan.font);
    if (plan.script === "thai" && !hasThaiGsub(plan.font)) applyThaiPuaShaping(glyphs, plan.font);
  }
};
function isSaraAm(u) {
  return (u & -129) === 3635;
}
function nikhahitFromSaraAm(u) {
  return u - 3635 + 3661;
}
function saraAaFromSaraAm(u) {
  return u - 1;
}
function isAboveBaseMark(u) {
  const c = u & -129;
  return c === 3633 || c >= 3636 && c <= 3639 || c >= 3655 && c <= 3662 || c === 3643;
}
function preprocessThai(glyphs, font) {
  let i = 0;
  while (i < glyphs.length) {
    const u = glyphs[i].codePoints[0];
    if (!isSaraAm(u)) {
      i++;
      continue;
    }
    const features2 = glyphs[i].features;
    const nikhahit = makeGlyph(font, nikhahitFromSaraAm(u), features2);
    const saraAa = makeGlyph(font, saraAaFromSaraAm(u), features2);
    glyphs.splice(i, 1, nikhahit, saraAa);
    let nikhahitIndex = i;
    let target = nikhahitIndex;
    while (target > 0 && isAboveBaseMark(glyphs[target - 1].codePoints[0])) target--;
    if (target !== nikhahitIndex) {
      const moved = glyphs.splice(nikhahitIndex, 1)[0];
      glyphs.splice(target, 0, moved);
    }
    i += 2;
  }
}
function makeGlyph(font, codePoint, features2) {
  const id = font.glyphForCodePoint(codePoint).id;
  return new GlyphInfo(font, id, [codePoint], features2);
}
var NOP = 0;
var SD = 1;
var SL = 2;
var SDL = 3;
var RD = 4;
var NC = 0;
var AC = 1;
var RC = 2;
var DC = 3;
var NOT_CONSONANT = 4;
var AV = 0;
var BV = 1;
var T2 = 2;
var NOT_MARK = 3;
function getConsonantType(u) {
  if (u === 3611 || u === 3613 || u === 3615) return AC;
  if (u === 3597 || u === 3600) return RC;
  if (u === 3598 || u === 3599) return DC;
  if (u >= 3585 && u <= 3630) return NC;
  return NOT_CONSONANT;
}
function getMarkType(u) {
  if (u === 3633 || u >= 3636 && u <= 3639 || u === 3655 || u >= 3661 && u <= 3662) return AV;
  if (u >= 3640 && u <= 3642) return BV;
  if (u >= 3656 && u <= 3660) return T2;
  return NOT_MARK;
}
var T0 = 0;
var T1 = 1;
var T22 = 2;
var T3 = 3;
var ABOVE_START_STATE = [
  T0,
  T1,
  T0,
  T0,
  T3
];
var ABOVE_STATE_MACHINE = [
  [
    [NOP, T3],
    [NOP, T0],
    [SD, T3]
  ],
  [
    [SL, T22],
    [NOP, T1],
    [SDL, T22]
  ],
  [
    [NOP, T3],
    [NOP, T22],
    [SL, T3]
  ],
  [
    [NOP, T3],
    [NOP, T3],
    [NOP, T3]
  ]
];
var B0 = 0;
var B1 = 1;
var B2 = 2;
var BELOW_START_STATE = [
  B0,
  B0,
  B1,
  B2,
  B2
];
var BELOW_STATE_MACHINE = [
  [
    [NOP, B0],
    [NOP, B2],
    [NOP, B0]
  ],
  [
    [NOP, B1],
    [RD, B2],
    [NOP, B1]
  ],
  [
    [NOP, B2],
    [SD, B2],
    [NOP, B2]
  ]
];
var PUA_MAPPINGS = {
  [SD]: [
    [
      3656,
      63242,
      63627
    ],
    [
      3657,
      63243,
      63630
    ],
    [
      3658,
      63244,
      63633
    ],
    [
      3659,
      63245,
      63636
    ],
    [
      3660,
      63246,
      63639
    ],
    [
      3640,
      63256,
      63643
    ],
    [
      3641,
      63257,
      63644
    ],
    [
      3642,
      63258,
      63645
    ]
  ],
  [SDL]: [
    [
      3656,
      63237,
      63628
    ],
    [
      3657,
      63238,
      63631
    ],
    [
      3658,
      63239,
      63634
    ],
    [
      3659,
      63240,
      63637
    ],
    [
      3660,
      63241,
      63640
    ]
  ],
  [SL]: [
    [
      3656,
      63251,
      63626
    ],
    [
      3657,
      63252,
      63629
    ],
    [
      3658,
      63253,
      63632
    ],
    [
      3659,
      63254,
      63635
    ],
    [
      3660,
      63255,
      63638
    ],
    [
      3633,
      63248,
      63620
    ],
    [
      3636,
      63233,
      63621
    ],
    [
      3637,
      63234,
      63622
    ],
    [
      3638,
      63235,
      63623
    ],
    [
      3639,
      63236,
      63624
    ],
    [
      3655,
      63250,
      63625
    ],
    [
      3661,
      63249,
      63641
    ]
  ],
  [RD]: [[
    3597,
    63247,
    63642
  ], [
    3600,
    63232,
    63646
  ]]
};
function thaiPuaShape(u, action, font) {
  if (action === NOP) return u;
  const mappings = PUA_MAPPINGS[action];
  if (!mappings) return u;
  for (const [orig, winPua, macPua] of mappings) {
    if (orig !== u) continue;
    if (font.hasGlyphForCodePoint(winPua)) return winPua;
    if (font.hasGlyphForCodePoint(macPua)) return macPua;
    break;
  }
  return u;
}
function applyThaiPuaShaping(glyphs, font) {
  let aboveState = ABOVE_START_STATE[NOT_CONSONANT];
  let belowState = BELOW_START_STATE[NOT_CONSONANT];
  let baseIndex = 0;
  for (let i = 0; i < glyphs.length; i++) {
    const u = glyphs[i].codePoints[0];
    const mt = getMarkType(u);
    if (mt === NOT_MARK) {
      const ct = getConsonantType(u);
      aboveState = ABOVE_START_STATE[ct];
      belowState = BELOW_START_STATE[ct];
      baseIndex = i;
      continue;
    }
    const [aboveAction, aboveNext] = ABOVE_STATE_MACHINE[aboveState][mt];
    const [belowAction, belowNext] = BELOW_STATE_MACHINE[belowState][mt];
    aboveState = aboveNext;
    belowState = belowNext;
    const action = aboveAction !== NOP ? aboveAction : belowAction;
    if (action === NOP) continue;
    if (action === RD) {
      const target = glyphs[baseIndex];
      const newCp = thaiPuaShape(target.codePoints[0], action, font);
      if (newCp !== target.codePoints[0]) {
        target.id = font.glyphForCodePoint(newCp).id;
        target.codePoints = [newCp];
      }
    } else {
      const target = glyphs[i];
      const newCp = thaiPuaShape(u, action, font);
      if (newCp !== u) {
        target.id = font.glyphForCodePoint(newCp).id;
        target.codePoints = [newCp];
      }
    }
  }
}
function hasThaiGsub(font) {
  const gsub = font.GSUB;
  if (!gsub || !gsub.scriptList) return false;
  return gsub.scriptList.some((entry) => entry.tag === "thai" || entry.tag === "tha2");
}

// node_modules/fontkit/dist/node/index.js
registerFormat(TTFFont);
registerFormat(WOFFFont);
registerFormat(WOFF2Font);
registerFormat(TrueTypeCollection);
registerFormat(DFont);
registerShaper(UniversalShaper);
registerShaper(ArabicShaper);
registerShaper(IndicShaper);
registerShaper(HangulShaper);
registerShaper(HebrewShaper);
registerShaper(MyanmarShaper);
registerShaper(ThaiShaper);

// packages/lang/dist/fonts/outline.js
var import_clipper_lib = __toESM(require_clipper(), 1);
var UNITS = 1e3;
var TOLERANCE = 1 / 16;
var GRID = 1024;
var NOTHING = 2e-3;
var n = (value) => String(Math.round(value * 100) / 100 + 0);
var numbers = (values) => values.map((v, i) => i > 0 && !n(v).startsWith("-") ? ` ${n(v)}` : n(v)).join("");
function scaled(commands, unitsPerEm) {
  const k = UNITS / unitsPerEm;
  return commands.map(({ command, args }) => ({ command, args: args.map((v, i) => i % 2 === 0 ? v * k : -v * k) }));
}
function flatten(commands) {
  const out = [];
  let line = [];
  const end = () => {
    if (line.length > 2)
      out.push(line);
    line = [];
  };
  for (const { command, args: a } of commands) {
    const [x, y] = line[line.length - 1] ?? [0, 0];
    if (command === "moveTo") {
      end();
      line.push([a[0], a[1]]);
    } else if (command === "lineTo") {
      line.push([a[0], a[1]]);
    } else if (command === "quadraticCurveTo") {
      const [cx, cy, ex, ey] = a;
      const steps = Math.max(1, Math.ceil(Math.sqrt(Math.hypot(x - 2 * cx + ex, y - 2 * cy + ey) / (4 * TOLERANCE))));
      for (let i = 1; i <= steps; i++) {
        const t = i / steps;
        const u = 1 - t;
        line.push([u * u * x + 2 * u * t * cx + t * t * ex, u * u * y + 2 * u * t * cy + t * t * ey]);
      }
    } else if (command === "bezierCurveTo") {
      const [ax, ay, bx, by, ex, ey] = a;
      const bend = Math.max(Math.hypot(x - 2 * ax + bx, y - 2 * ay + by), Math.hypot(ax - 2 * bx + ex, ay - 2 * by + ey));
      const steps = Math.max(1, Math.ceil(Math.sqrt(0.75 * bend / TOLERANCE)));
      for (let i = 1; i <= steps; i++) {
        const t = i / steps;
        const u = 1 - t;
        line.push([
          u * u * u * x + 3 * u * u * t * ax + 3 * u * t * t * bx + t * t * t * ex,
          u * u * u * y + 3 * u * u * t * ay + 3 * u * t * t * by + t * t * t * ey
        ]);
      }
    } else
      end();
  }
  end();
  return out;
}
var around = (lines) => lines.reduce((sum, line) => sum + line.reduce((part, [x, y], i) => {
  const [px, py] = line[(i + line.length - 1) % line.length];
  return part + Math.hypot(x - px, y - py);
}, 0), 0);
var turn = (lines) => lines.reduce((sum, line) => sum + line.reduce((part, [x, y], i) => {
  const [px, py] = line[(i + line.length - 1) % line.length];
  return part + px * y - x * py;
}, 0), 0);
function merged(lines) {
  const clipper = new import_clipper_lib.default.Clipper();
  clipper.AddPaths(lines.map((line) => line.map(([x, y]) => ({ X: Math.round(x * GRID), Y: Math.round(y * GRID) }))), import_clipper_lib.default.PolyType.ptSubject, true);
  const out = [];
  clipper.Execute(import_clipper_lib.default.ClipType.ctUnion, out, import_clipper_lib.default.PolyFillType.pftNonZero, import_clipper_lib.default.PolyFillType.pftNonZero);
  return out.map((line) => line.map(({ X: X2, Y }) => [X2 / GRID, Y / GRID]));
}
var LETTER = { moveTo: "M", lineTo: "L", quadraticCurveTo: "Q", bezierCurveTo: "C", closePath: "Z" };
function outlineData(commands, unitsPerEm) {
  const own = scaled(commands, unitsPerEm);
  const lines = flatten(own);
  if (lines.length === 0)
    return "";
  const union = merged(lines);
  if (around(union) < (1 - NOTHING) * around(lines)) {
    if (turn(lines) < 0)
      for (const line of union)
        line.reverse();
    return union.map((line) => `${line.map((p, i) => (i === 0 ? "M" : "L") + numbers(p)).join("")}Z`).join("");
  }
  return own.map(({ command, args }) => (LETTER[command] ?? "") + numbers(args)).join("");
}

// packages/lang/dist/fonts/book.js
var UNSEEN = new RegExp("^\\p{Default_Ignorable_Code_Point}$", "u");
var MAX_SHAPED = 4096;
function hash(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++)
    h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return (h >>> 0).toString(16).padStart(8, "0");
}
function hashBytes(bytes) {
  let [a, b] = [2166136261, 84696351];
  for (let i = 0; i < bytes.length; i++) {
    a = Math.imul(a ^ bytes[i], 16777619);
    b = Math.imul(b ^ bytes[i], 16777619) + i | 0;
  }
  return [bytes.length, a >>> 0, b >>> 0].map((n2) => n2.toString(16)).join("-");
}
function unless(damaged, read) {
  try {
    return read();
  } catch {
    return damaged;
  }
}
var Face = class {
  family;
  weight;
  font;
  ascent;
  descent;
  capHeight;
  outlines = /* @__PURE__ */ new Map();
  /** Which characters it has, of those it was asked for. Each letter of each text is asked for on every save, and to know it is to lay the letter out. */
  known = /* @__PURE__ */ new Map();
  /** A piece is laid out again on every save, and most of its texts are what they were. */
  shaped = /* @__PURE__ */ new Map();
  constructor(family, weight, font) {
    this.family = family;
    this.weight = weight;
    this.font = font;
    const em = font.unitsPerEm;
    this.ascent = font.ascent / em;
    this.descent = -font.descent / em;
    this.capHeight = (font.capHeight || font.glyphForCodePoint(72).bbox.maxY || 0.7 * em) / em;
  }
  has(char) {
    let has = this.known.get(char);
    if (has === void 0)
      this.known.set(char, has = UNSEEN.test(char) || this.canDraw(char));
    return has;
  }
  canDraw(char) {
    return unless(false, () => {
      if (!this.font.hasGlyphForCodePoint(char.codePointAt(0) ?? 0))
        return false;
      this.font.layout(char).glyphs.forEach((glyph) => glyph.path);
      return true;
    });
  }
  shape(text, { tabular = false, spaced = false } = {}) {
    if (text === "")
      return [];
    const key = `${tabular ? "t" : "-"}${spaced ? "s" : "-"}${text}`;
    let glyphs = this.shaped.get(key);
    if (glyphs === void 0) {
      if (this.shaped.size >= MAX_SHAPED)
        this.shaped.clear();
      this.shaped.set(key, glyphs = unless([], () => this.shapeAnew(text, tabular, spaced)));
    }
    return glyphs;
  }
  /**
   * How wide a figure's place is in figures of one width: that of the widest. A font with figures for tables has them all
   * as wide already. Two of the four that come with the plugin have none, and are the two that a large number is most
   * likely set in: theirs stand in the middle of their places.
   */
  get figure() {
    return this.widest ??= Math.max(...this.font.layout("0123456789", { tnum: true }, null, null, "ltr").glyphs.map((g) => g.advanceWidth));
  }
  widest;
  /** In figures of one width nothing is kerned to a figure either: one that takes another's place must not move what stands around it. */
  shapeAnew(text, tabular, spaced) {
    const features2 = { ...tabular ? { tnum: true } : {}, ...spaced ? { liga: false, clig: false, calt: false } : {} };
    const { glyphs, positions } = this.font.layout(text, features2, null, null, "ltr");
    const em = this.font.unitsPerEm;
    const out = [];
    let at = 0;
    glyphs.forEach((glyph, i) => {
      const { id, codePoints } = glyph;
      const length = standsFor(text, at, codePoints);
      let { xAdvance, xOffset } = positions[i];
      const { yOffset } = positions[i];
      if (tabular && isFigure(glyph)) {
        xOffset += (this.figure - glyph.advanceWidth) / 2;
        xAdvance = this.figure;
      } else if (tabular && isFigure(glyphs[i + 1]))
        xAdvance = glyph.advanceWidth;
      if (id !== 0)
        out.push({ glyph: id, at, length, advance: xAdvance / em, dx: xOffset / em, dy: -yOffset / em });
      at += length;
    });
    return out;
  }
  outline(glyph) {
    let outline = this.outlines.get(glyph);
    if (outline === void 0) {
      const d = unless("", () => outlineData(this.font.getGlyph(glyph).path.commands, this.font.unitsPerEm));
      this.outlines.set(glyph, outline = { key: `${this.family}:${this.weight}:${glyph}:${hash(d)}`, d });
    }
    return outline;
  }
};
var isFigure = (glyph) => glyph !== void 0 && glyph.codePoints.length === 1 && glyph.codePoints[0] >= 48 && glyph.codePoints[0] <= 57;
function standsFor(text, at, codePoints) {
  let length = 0;
  for (const code of codePoints) {
    const next = text.codePointAt(at + length);
    if (next === void 0)
      break;
    const char = String.fromCodePoint(next);
    if (next === code || char.normalize("NFD").codePointAt(0) === code)
      length += char.length;
  }
  return length;
}
var within = ([low, high], value) => Math.min(high, Math.max(low, value));
function open({ family, bytes }) {
  const name = family ?? "a font without a name";
  try {
    const font = create(bytes);
    if ("fonts" in font)
      throw new FontProblem(name, "it is a collection of several fonts, and a file with one is needed");
    const tables2 = font;
    if (font.type === "TTF" && Object.values(tables2.directory.tables).some(({ offset, length }) => offset + length > bytes.length))
      throw new FontProblem(name, "the file is cut short");
    const axes = font.variationAxes;
    const span = (tag) => axes[tag] ? [axes[tag].min, axes[tag].max] : null;
    const weight = tables2["OS/2"]?.usWeightClass || 400;
    return { family: family ?? font.familyName ?? name, font, weights: span("wght") ?? [weight, weight], sizes: span("opsz") };
  } catch (err) {
    throw new FontProblem(name, err instanceof FontProblem ? err.reason : reasonOf(err));
  }
}
var FontProblem = class extends Error {
  reason;
  constructor(name, reason) {
    super(`cannot read the font ${name}: ${reason}`);
    this.reason = reason;
  }
};
var reasonOf = (err) => err instanceof Error && err.message === "Unknown font format" ? "it is not a font that can be read here, which are TTF, OTF, WOFF and WOFF2" : "the file is damaged";
function openFontFile(family, bytes) {
  if (bytes.length === 0)
    throw new FontProblem(family, "the file is empty");
  const book = openFonts([{ family, bytes }]);
  try {
    const { font } = open({ family, bytes });
    const drawn = Object.keys(font.variationAxes).length > 0 ? font.getVariation({}) : font;
    for (const { path } of drawn.layout(`Ag1. ${String.fromCodePoint(...drawn.characterSet.slice(0, 8))}`).glyphs)
      outlineData(path.commands, drawn.unitsPerEm);
  } catch (err) {
    throw new FontProblem(family, reasonOf(err));
  }
  return book;
}
function joinBooks(books2) {
  return {
    families: [...new Set(books2.flatMap((book) => book.families))],
    key: JSON.stringify(books2.map((book) => book.key)),
    face: (family, weight, size) => books2.find((book) => book.families.includes(family))?.face(family, weight, size) ?? null
  };
}
function openFonts(files) {
  const fonts = files.map(open);
  const faces = /* @__PURE__ */ new Map();
  return {
    families: [...new Set(fonts.map((f) => f.family))],
    key: JSON.stringify(fonts.map((f, i) => [f.family, hashBytes(files[i].bytes)])),
    face(family, weight, size) {
      const wanted = Number.isFinite(weight) ? Math.round(weight) : 400;
      const off = (f) => Math.abs(within(f.weights, wanted) - wanted);
      const [first, ...others] = fonts.filter((f) => f.family === family);
      if (first === void 0)
        return null;
      const font = others.reduce((best, f) => off(f) < off(best) ? f : best, first);
      const drawn = within(font.weights, wanted);
      const optical = font.sizes && Math.round(within(font.sizes, Number.isFinite(size) ? size : 0));
      const key = `${fonts.indexOf(font)} ${drawn} ${optical ?? ""}`;
      let face = faces.get(key);
      if (face === void 0) {
        const settings = { ...font.weights[0] < font.weights[1] ? { wght: drawn } : {}, ...optical === null ? {} : { opsz: optical } };
        faces.set(key, face = new Face(family, drawn, Object.keys(settings).length > 0 ? font.font.getVariation(settings) : font.font));
      }
      return face;
    }
  };
}

// packages/lang/dist/node/fonts.js
var books = /* @__PURE__ */ new Map();
function bundledFonts(folder) {
  let book = books.get(folder);
  if (book === void 0)
    books.set(folder, book = openFonts(BUNDLED_FONTS.map((family) => ({ family, bytes: readFileSync(join(folder, FONT_FILES[family])) }))));
  return book;
}
export {
  FontProblem,
  bundledFonts,
  joinBooks,
  openFontFile
};
