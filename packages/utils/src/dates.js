"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.formatDate = exports.addDaysIso = exports.fromIsoDate = exports.toIsoDate = exports.today = void 0;
const date_fns_1 = require("date-fns");
const today = () => new Date(new Date().toISOString().slice(0, 10));
exports.today = today;
const toIsoDate = (d) => (0, date_fns_1.formatISO)(d, { representation: 'date' });
exports.toIsoDate = toIsoDate;
const fromIsoDate = (s) => (0, date_fns_1.parseISO)(s);
exports.fromIsoDate = fromIsoDate;
const addDaysIso = (s, days) => (0, exports.toIsoDate)((0, date_fns_1.addDays)((0, date_fns_1.parseISO)(s), days));
exports.addDaysIso = addDaysIso;
const formatDate = (d, pattern = 'PP') => (0, date_fns_1.format)(typeof d === 'string' ? (0, date_fns_1.parseISO)(d) : d, pattern);
exports.formatDate = formatDate;
//# sourceMappingURL=dates.js.map