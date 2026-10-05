export declare abstract class Messages {
    static readonly SUCCESS: Readonly<{
        DATA_RETRIEVED: "Data retrieved successfully";
        OPERATION_SUCCESSFUL: "Operation executed successfully";
    }>;
    static readonly AUTH: Readonly<{
        LOGIN_SUCCESS: "Login successful";
        REGISTER_SUCCESS: "Registration successful";
        INVALID_CREDENTIALS: "Invalid email or password";
        UNAUTHORIZED: "Unauthorized access";
        FORBIDDEN: "Access forbidden";
    }>;
    static readonly USERS: Readonly<{
        ALREADY_EXISTS: "User already exists";
        NOT_FOUND: "User not found";
        STATUS_UPDATED: "User status updated successfully";
    }>;
    static readonly COMPANIES: Readonly<{
        CREATED: "Company created successfully";
        SPLIT_UPDATED: "Revenue split percentages updated successfully";
        NOT_FOUND: "Company not found";
    }>;
    static readonly VALIDATION: Readonly<{
        PERCENTAGE_OUT_OF_BOUNDS: "Total percentage must equal 100";
    }>;
    static readonly DRIVERS: Readonly<{
        ONBOARDED: "Driver profile created successfully";
        DOCUMENTS_UPLOADED: "Driver document uploaded successfully";
        NOT_FOUND: "Driver not found";
    }>;
    static readonly TRIPS: Readonly<{
        CREATED: "Trip created successfully";
        STARTED: "Trip started successfully";
        CLOSED_SUCCESSFULLY: "Trip completed successfully";
        NOT_FOUND: "Trip not found";
        ALREADY_COMPLETED: "Trip has already been completed";
        EXPENSE_LOGGED: "Trip expense recorded successfully";
    }>;
    static readonly ORDERS: Readonly<{
        CREATED: "Order created successfully";
        REJECTED: "Order rejected successfully";
        NOT_FOUND: "Order not found";
        INVALID_STATUS_TRANSITION: "Order cannot be modified from current status";
    }>;
    static readonly INVOICES: Readonly<{
        GENERATED: "Invoice generated successfully";
        NOT_FOUND: "Invoice not found";
        FIRST_VERIFICATION_COMPLETE: "First admin verification completed";
        SECOND_VERIFICATION_COMPLETE: "Second admin verification completed, invoice approved";
        SAME_ADMIN_VERIFICATION_DENIED: "Second verification must be performed by a different admin";
    }>;
    static readonly OTP: Readonly<{
        GENERATED: "OTP sent successfully";
        VERIFIED: "OTP verified successfully";
        EXPIRED: "OTP has expired";
        MAX_ATTEMPTS: "Maximum OTP verification attempts exceeded";
        INVALID: "Invalid OTP code";
    }>;
    static readonly PAYROLL: Readonly<{
        NOT_FOUND: "Payroll record not found";
    }>;
    static readonly WALLET: Readonly<{
        BALANCE_RETRIEVED: "Wallet balance retrieved successfully";
        CREDITED: "Wallet credited successfully";
        DEBITED: "Wallet debited successfully";
        INSUFFICIENT_FUNDS: "Insufficient wallet balance";
    }>;
}
export declare abstract class ErrorCodes {
    static readonly INVALID_CREDENTIALS = "INVALID_CREDENTIALS";
    static readonly USER_EXISTS = "USER_EXISTS";
    static readonly NOT_FOUND = "NOT_FOUND";
    static readonly UNAUTHORIZED = "UNAUTHORIZED";
    static readonly FORBIDDEN = "FORBIDDEN";
    static readonly INVALID_OTP = "INVALID_OTP";
    static readonly OTP_EXPIRED = "OTP_EXPIRED";
    static readonly MAX_ATTEMPTS_EXCEEDED = "MAX_ATTEMPTS_EXCEEDED";
    static readonly OTP_MAX_ATTEMPTS_EXCEEDED = "OTP_MAX_ATTEMPTS_EXCEEDED";
    static readonly BAD_REQUEST = "BAD_REQUEST";
    static readonly CONFLICT = "CONFLICT";
    static readonly SAME_ADMIN_VERIFICATION_DENIED = "SAME_ADMIN_VERIFICATION_DENIED";
    static readonly TRIP_ALREADY_COMPLETED = "TRIP_ALREADY_COMPLETED";
    static readonly INSUFFICIENT_WALLETS = "INSUFFICIENT_WALLETS";
    static readonly VALIDATION_ERROR = "VALIDATION_ERROR";
    static readonly INTERNAL_SERVER_ERROR = "INTERNAL_SERVER_ERROR";
}
export declare const MESSAGES: typeof Messages;
export declare const ERROR_CODES: typeof ErrorCodes;
