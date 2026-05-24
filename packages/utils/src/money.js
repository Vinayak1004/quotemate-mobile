"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.formatMoney = exports.pct = exports.div = exports.mul = exports.sub = exports.add = exports.money = exports.d = void 0;
const decimal_js_1 = __importDefault(require("decimal.js"));
// Configure precision once at import time.
decimal_js_1.default.set({ precision: 28, rounding: decimal_js_1.default.ROUND_HALF_UP });
const d = (v) => new decimal_js_1.default(v ?? 0);
exports.d = d;
const money = (v, scale = 2) => (0, exports.d)(v).toFixed(scale);
exports.money = money;
const add = (...vs) => vs.reduce((acc, v) => acc.plus((0, exports.d)(v)), (0, exports.d)(0));
exports.add = add;
const sub = (a, b) => (0, exports.d)(a).minus((0, exports.d)(b));
exports.sub = sub;
const mul = (a, b) => (0, exports.d)(a).times((0, exports.d)(b));
exports.mul = mul;
const div = (a, b) => (0, exports.d)(a).dividedBy((0, exports.d)(b));
exports.div = div;
const pct = (v, percentage) => (0, exports.d)(v).times((0, exports.d)(percentage)).dividedBy(100);
exports.pct = pct;
const formatMoney = (v, currency, locale = 'en-US') => new Intl.NumberFormat(locale, { style: 'currency', currency }).format((0, exports.d)(v).toNumber());
exports.formatMoney = formatMoney;
//# sourceMappingURL=money.js.map