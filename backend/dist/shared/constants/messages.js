"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ERROR_CODES = exports.MESSAGES = exports.ErrorCodes = exports.Messages = void 0;
class Messages {
}
exports.Messages = Messages;
Messages.SUCCESS = Object.freeze({
    DATA_RETRIEVED: 'Data retrieved successfully',
    OPERATION_SUCCESSFUL: 'Operation executed successfully',
});
Messages.AUTH = Object.freeze({
    LOGIN_SUCCESS: 'Login successful',
    REGISTER_SUCCESS: 'Registration successful',
    INVALID_CREDENTIALS: 'Invalid email or password',
    UNAUTHORIZED: 'Unauthorized access',
    FORBIDDEN: 'Access forbidden',
});
Messages.USERS = Object.freeze({
    ALREADY_EXISTS: 'User already exists',
    NOT_FOUND: 'User not found',
    STATUS_UPDATED: 'User status updated successfully',
});
Messages.COMPANIES = Object.freeze({
    CREATED: 'Company created successfully',
    SPLIT_UPDATED: 'Revenue split percentages updated successfully',
    NOT_FOUND: 'Company not found',
});
Messages.VALIDATION = Object.freeze({
    PERCENTAGE_OUT_OF_BOUNDS: 'Total percentage must equal 100',
});
Messages.DRIVERS = Object.freeze({
    ONBOARDED: 'Driver profile created successfully',
    DOCUMENTS_UPLOADED: 'Driver document uploaded successfully',
    NOT_FOUND: 'Driver not found',
});
Messages.TRIPS = Object.freeze({
    CREATED: 'Trip created successfully',
    STARTED: 'Trip started successfully',
    CLOSED_SUCCESSFULLY: 'Trip completed successfully',
    NOT_FOUND: 'Trip not found',
    ALREADY_COMPLETED: 'Trip has already been completed',
    EXPENSE_LOGGED: 'Trip expense recorded successfully',
});
Messages.ORDERS = Object.freeze({
    CREATED: 'Order created successfully',
    REJECTED: 'Order rejected successfully',
    NOT_FOUND: 'Order not found',
    INVALID_STATUS_TRANSITION: 'Order cannot be modified from current status',
});
Messages.INVOICES = Object.freeze({
    GENERATED: 'Invoice generated successfully',
    NOT_FOUND: 'Invoice not found',
    FIRST_VERIFICATION_COMPLETE: 'First admin verification completed',
    SECOND_VERIFICATION_COMPLETE: 'Second admin verification completed, invoice approved',
    SAME_ADMIN_VERIFICATION_DENIED: 'Second verification must be performed by a different admin',
});
Messages.OTP = Object.freeze({
    GENERATED: 'OTP sent successfully',
    VERIFIED: 'OTP verified successfully',
    EXPIRED: 'OTP has expired',
    MAX_ATTEMPTS: 'Maximum OTP verification attempts exceeded',
    INVALID: 'Invalid OTP code',
});
Messages.PAYROLL = Object.freeze({
    NOT_FOUND: 'Payroll record not found',
});
Messages.WALLET = Object.freeze({
    BALANCE_RETRIEVED: 'Wallet balance retrieved successfully',
    CREDITED: 'Wallet credited successfully',
    DEBITED: 'Wallet debited successfully',
    INSUFFICIENT_FUNDS: 'Insufficient wallet balance',
});
class ErrorCodes {
}
exports.ErrorCodes = ErrorCodes;
ErrorCodes.INVALID_CREDENTIALS = 'INVALID_CREDENTIALS';
ErrorCodes.USER_EXISTS = 'USER_EXISTS';
ErrorCodes.NOT_FOUND = 'NOT_FOUND';
ErrorCodes.UNAUTHORIZED = 'UNAUTHORIZED';
ErrorCodes.FORBIDDEN = 'FORBIDDEN';
ErrorCodes.INVALID_OTP = 'INVALID_OTP';
ErrorCodes.OTP_EXPIRED = 'OTP_EXPIRED';
ErrorCodes.MAX_ATTEMPTS_EXCEEDED = 'MAX_ATTEMPTS_EXCEEDED';
ErrorCodes.OTP_MAX_ATTEMPTS_EXCEEDED = 'OTP_MAX_ATTEMPTS_EXCEEDED';
ErrorCodes.BAD_REQUEST = 'BAD_REQUEST';
ErrorCodes.CONFLICT = 'CONFLICT';
ErrorCodes.SAME_ADMIN_VERIFICATION_DENIED = 'SAME_ADMIN_VERIFICATION_DENIED';
ErrorCodes.TRIP_ALREADY_COMPLETED = 'TRIP_ALREADY_COMPLETED';
ErrorCodes.INSUFFICIENT_WALLETS = 'INSUFFICIENT_WALLETS';
ErrorCodes.VALIDATION_ERROR = 'VALIDATION_ERROR';
ErrorCodes.INTERNAL_SERVER_ERROR = 'INTERNAL_SERVER_ERROR';
exports.MESSAGES = Messages;
exports.ERROR_CODES = ErrorCodes;
//# sourceMappingURL=messages.js.map