"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.AuthService = void 0;
const common_1 = require("@nestjs/common");
const jwt_1 = require("@nestjs/jwt");
const auth_repository_1 = require("../repository/auth.repository");
const password_util_1 = require("../../../shared/utils/password.util");
const messages_1 = require("../../../shared/constants/messages");
let AuthService = class AuthService {
    constructor(authRepository, jwtService) {
        this.authRepository = authRepository;
        this.jwtService = jwtService;
    }
    async login(dto) {
        const user = await this.authRepository.findByEmail(dto.email);
        if (!user) {
            throw new common_1.UnauthorizedException({
                code: messages_1.ERROR_CODES.INVALID_CREDENTIALS,
                message: messages_1.MESSAGES.AUTH.INVALID_CREDENTIALS,
            });
        }
        const isValid = await password_util_1.PasswordUtil.compare(dto.password, user.password_hash);
        if (!isValid) {
            throw new common_1.UnauthorizedException({
                code: messages_1.ERROR_CODES.INVALID_CREDENTIALS,
                message: messages_1.MESSAGES.AUTH.INVALID_CREDENTIALS,
            });
        }
        const payload = {
            sub: user.id,
            email: user.email,
            role: user.role,
            company_id: user.company_id,
        };
        const accessToken = this.jwtService.sign(payload);
        return {
            accessToken,
            user: {
                id: user.id,
                name: user.name,
                email: user.email,
                role: user.role,
                company_id: user.company_id,
            },
        };
    }
    async register(dto) {
        const existing = await this.authRepository.findByEmail(dto.email);
        if (existing) {
            throw new common_1.ConflictException({
                code: messages_1.ERROR_CODES.CONFLICT,
                message: messages_1.MESSAGES.USERS.ALREADY_EXISTS,
            });
        }
        const hashedPassword = await password_util_1.PasswordUtil.hash(dto.password);
        const user = await this.authRepository.createUser({
            name: dto.name,
            email: dto.email,
            password_hash: hashedPassword,
            role: dto.role,
            company_id: dto.company_id,
            phone: dto.phone,
            status: 'active',
        });
        const payload = {
            sub: user.id,
            email: user.email,
            role: user.role,
            company_id: user.company_id,
        };
        const accessToken = this.jwtService.sign(payload);
        return {
            accessToken,
            user: {
                id: user.id,
                name: user.name,
                email: user.email,
                role: user.role,
                company_id: user.company_id,
            },
        };
    }
};
exports.AuthService = AuthService;
exports.AuthService = AuthService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [auth_repository_1.AuthRepository,
        jwt_1.JwtService])
], AuthService);
//# sourceMappingURL=auth.service.js.map