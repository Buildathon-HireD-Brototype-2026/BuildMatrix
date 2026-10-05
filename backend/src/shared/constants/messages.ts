export abstract class Messages {
  public static readonly SUCCESS = Object.freeze({
    DATA_RETRIEVED: 'Data retrieved successfully',
    OPERATION_SUCCESSFUL: 'Operation executed successfully',
  });

  public static readonly AUTH = Object.freeze({
    LOGIN_SUCCESS: 'Login successful',
    REGISTER_SUCCESS: 'Registration successful',
    INVALID_CREDENTIALS: 'Invalid email or password',
    UNAUTHORIZED: 'Unauthorized access',
    FORBIDDEN: 'Access forbidden',
  });

  public static readonly USERS = Object.freeze({
    ALREADY_EXISTS: 'User already exists',
    NOT_FOUND: 'User not found',
    STATUS_UPDATED: 'User status updated successfully',
  });

  public static readonly COMPANIES = Object.freeze({
    CREATED: 'Company created successfully',
    SPLIT_UPDATED: 'Revenue split percentages updated successfully',
    NOT_FOUND: 'Company not found',
  });

  public static readonly VALIDATION = Object.freeze({
    PERCENTAGE_OUT_OF_BOUNDS: 'Total percentage must equal 100',
  });

  public static readonly DRIVERS = Object.freeze({
    ONBOARDED: 'Driver profile created successfully',
    DOCUMENTS_UPLOADED: 'Driver document uploaded successfully',
    NOT_FOUND: 'Driver not found',
  });

  public static readonly TRIPS = Object.freeze({
    CREATED: 'Trip created successfully',
    STARTED: 'Trip started successfully',
    CLOSED_SUCCESSFULLY: 'Trip completed successfully',
    NOT_FOUND: 'Trip not found',
    ALREADY_COMPLETED: 'Trip has already been completed',
    EXPENSE_LOGGED: 'Trip expense recorded successfully',
  });

  public static readonly ORDERS = Object.freeze({
    CREATED: 'Order created successfully',
    REJECTED: 'Order rejected successfully',
    NOT_FOUND: 'Order not found',
    INVALID_STATUS_TRANSITION: 'Order cannot be modified from current status',
  });

  public static readonly INVOICES = Object.freeze({
    GENERATED: 'Invoice generated successfully',
    NOT_FOUND: 'Invoice not found',
    FIRST_VERIFICATION_COMPLETE: 'First admin verification completed',
    SECOND_VERIFICATION_COMPLETE: 'Second admin verification completed, invoice approved',
    SAME_ADMIN_VERIFICATION_DENIED: 'Second verification must be performed by a different admin',
  });

  public static readonly OTP = Object.freeze({
    GENERATED: 'OTP sent successfully',
    VERIFIED: 'OTP verified successfully',
    EXPIRED: 'OTP has expired',
    MAX_ATTEMPTS: 'Maximum OTP verification attempts exceeded',
    INVALID: 'Invalid OTP code',
  });

  public static readonly PAYROLL = Object.freeze({
    NOT_FOUND: 'Payroll record not found',
  });

  public static readonly WALLET = Object.freeze({
    BALANCE_RETRIEVED: 'Wallet balance retrieved successfully',
    CREDITED: 'Wallet credited successfully',
    DEBITED: 'Wallet debited successfully',
    INSUFFICIENT_FUNDS: 'Insufficient wallet balance',
  });
}

export abstract class ErrorCodes {
  public static readonly INVALID_CREDENTIALS = 'INVALID_CREDENTIALS';
  public static readonly USER_EXISTS = 'USER_EXISTS';
  public static readonly NOT_FOUND = 'NOT_FOUND';
  public static readonly UNAUTHORIZED = 'UNAUTHORIZED';
  public static readonly FORBIDDEN = 'FORBIDDEN';
  public static readonly INVALID_OTP = 'INVALID_OTP';
  public static readonly OTP_EXPIRED = 'OTP_EXPIRED';
  public static readonly MAX_ATTEMPTS_EXCEEDED = 'MAX_ATTEMPTS_EXCEEDED';
  public static readonly OTP_MAX_ATTEMPTS_EXCEEDED = 'OTP_MAX_ATTEMPTS_EXCEEDED';
  public static readonly BAD_REQUEST = 'BAD_REQUEST';
  public static readonly CONFLICT = 'CONFLICT';
  public static readonly SAME_ADMIN_VERIFICATION_DENIED = 'SAME_ADMIN_VERIFICATION_DENIED';
  public static readonly TRIP_ALREADY_COMPLETED = 'TRIP_ALREADY_COMPLETED';
  public static readonly INSUFFICIENT_WALLETS = 'INSUFFICIENT_WALLETS';
  public static readonly VALIDATION_ERROR = 'VALIDATION_ERROR';
  public static readonly INTERNAL_SERVER_ERROR = 'INTERNAL_SERVER_ERROR';
}

// Aliases for backward compatibility across modules
export const MESSAGES = Messages;
export const ERROR_CODES = ErrorCodes;
