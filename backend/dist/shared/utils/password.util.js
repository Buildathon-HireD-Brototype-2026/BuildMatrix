"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.PasswordUtil = void 0;
const bcrypt = require("bcrypt");
class PasswordUtil {
    static async hash(password) {
        const saltRounds = 10;
        return bcrypt.hash(password, saltRounds);
    }
    static async compare(password, hash) {
        return bcrypt.compare(password, hash);
    }
}
exports.PasswordUtil = PasswordUtil;
//# sourceMappingURL=password.util.js.map