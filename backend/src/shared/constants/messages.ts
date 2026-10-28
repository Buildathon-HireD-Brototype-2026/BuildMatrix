export abstract class Messages {
  public static readonly SUCCESS = Object.freeze({
    DATA_RETRIEVED: 'Data retrieved successfully',
    OPERATION_SUCCESSFUL: 'Operation executed successfully',
  });

  public static readonly AUTH = Object.freeze({
    LOGIN_SUCCESS: 'Login successful',
    REGISTER_SUCCESS: 'Registration successful',
    INVALID_CREDENTIALS: 'Invalid email or password',
    INVALID_PHONE_CREDENTIALS: 'Invalid phone number or password',
    UNAUTHORIZED: 'Unauthorized access',
    FORBIDDEN: 'Access forbidden',
    DRIVER_PHONE_EXISTS: 'Driver with this phone number already exists',
    COMPANY_EMAIL_EXISTS: 'Company with this email address already exists',
  });

  public static readonly USERS = Object.freeze({
    ALREADY_EXISTS: 'User already exists',
    NOT_FOUND: 'User not found',
    STATUS_UPDATED: 'User status updated successfully',
  });

  public static readonly COMPANIES = Object.freeze({
    CREATED: 'Company created successfully',
    UPDATED: 'Company updated successfully',
    DELETED: 'Company deactivated successfully',
    SPLIT_UPDATED: 'Revenue split percentages updated successfully',
    NOT_FOUND: 'Company not found',
    ALREADY_EXISTS: 'Company with this email address already exists',
    EMAIL_REQUIRED: 'Company email is required and must be unique',
    DOCUMENTS_UPLOADED: 'Company document uploaded successfully',
    DOCUMENT_RETRIEVED: 'Company document retrieved successfully',
    DOCUMENT_NOT_FOUND: 'Company document not found',
    DOCUMENT_STATUS_UPDATED: 'Company document status updated successfully',
    DOCUMENT_DELETED: 'Company document deleted successfully',
    DOCUMENT_EXISTS: 'A document of this type already exists for this company. Please replace or delete the existing document.',
    DOCUMENT_VERIFIED_LOCKED: 'Verified compliance documents are locked and cannot have their status modified.',
    DOCUMENT_REJECTION_REASON_REQUIRED: 'A rejection reason (notes) is required when rejecting a document.',
    SUBMITTED_FOR_REVIEW: 'Company compliance documents submitted for review successfully',
    VERIFIED: 'Company verified successfully',
    BLOCKED: 'Company account blocked/suspended successfully',
    ALLOWED: 'Company account allowed/activated successfully',
  });

  public static readonly VALIDATION = Object.freeze({
    PERCENTAGE_OUT_OF_BOUNDS: 'Total percentage must equal 100',
  });

  public static readonly DRIVERS = Object.freeze({
    ONBOARDED: 'Driver profile created successfully',
    PROFILE_RETRIEVED: 'Driver profile retrieved successfully',
    PROFILE_UPDATED: 'Driver profile updated successfully',
    PROFILE_NOT_FOUND: 'Driver profile not found. Please contact support.',
    DOCUMENTS_UPLOADED: 'Driver document uploaded successfully',
    DOCUMENT_RETRIEVED: 'Document retrieved successfully',
    DOCUMENT_NOT_FOUND: 'Document not found',
    NOT_FOUND: 'Driver not found',
    NO_FILE_PROVIDED: 'No file was provided in the upload request',
    UNSUPPORTED_FILE_TYPE: 'File type is not supported. Allowed types: PDF, JPG, JPEG, PNG',
    INVALID_MIME_TYPE: 'File MIME type does not match the file content',
    FILE_TOO_LARGE: 'File size exceeds the maximum allowed limit',
    DANGEROUS_FILE_DETECTED: 'Executable or script files are not allowed',
    INVALID_DOCUMENT_TYPE: 'Invalid document type. Allowed types: license, identity, selfie',
    STORAGE_FAILURE: 'Failed to store the uploaded document',
    DOCUMENT_ACCESS_DENIED: 'You are not authorized to access this document',
  });

  public static readonly TRIPS = Object.freeze({
    CREATED: 'Trip created successfully',
    STARTED: 'Trip started successfully',
    CLOSED_SUCCESSFULLY: 'Trip completed successfully',
    NOT_FOUND: 'Trip not found',
    ALREADY_COMPLETED: 'Trip has already been completed',
    EXPENSE_LOGGED: 'Trip expense recorded successfully',
    DRIVER_ASSIGNED: 'Driver assigned successfully',
    DRIVER_REASSIGNED: 'Driver reassigned successfully',
    AMOUNT_UPDATED: 'Trip amount updated successfully',
    ETA_UPDATED: 'Trip ETA updated successfully',
    CANNOT_REASSIGN_ONGOING: 'Driver reassignment is not allowed once the trip has started unless explicitly supported by business rules.',
    CANNOT_UPDATE_COMPLETED_AMOUNT: 'Cannot update trip amount. The trip has already been closed and finalized.',
    EXPENSES_REQUIRED_BEFORE_CLOSE: 'Trip expenses must be logged or confirmed before closing the trip.',
    EXPENSE_REIMBURSED: 'Expense reimbursed to driver wallet successfully',
  });

  public static readonly ORDERS = Object.freeze({
    CREATED: 'Order created successfully',
    ACCEPTED: 'Order accepted and trip created successfully',
    REJECTED: 'Order rejected successfully',
    NOT_FOUND: 'Order not found',
    INVALID_STATUS_TRANSITION: 'Order cannot be modified from current status',
    COMPANY_NOT_VERIFIED: 'Company must be verified before creating orders',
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
  public static readonly RATE_LIMIT_EXCEEDED = 'RATE_LIMIT_EXCEEDED';
  public static readonly BAD_REQUEST = 'BAD_REQUEST';
  public static readonly CONFLICT = 'CONFLICT';
  public static readonly DRIVER_PHONE_EXISTS = 'DRIVER_PHONE_EXISTS';
  public static readonly COMPANY_EMAIL_EXISTS = 'COMPANY_EMAIL_EXISTS';
  public static readonly SAME_ADMIN_VERIFICATION_DENIED = 'SAME_ADMIN_VERIFICATION_DENIED';
  public static readonly TRIP_ALREADY_COMPLETED = 'TRIP_ALREADY_COMPLETED';
  public static readonly TRIP_ALREADY_STARTED = 'TRIP_ALREADY_STARTED';
  public static readonly INSUFFICIENT_WALLETS = 'INSUFFICIENT_WALLETS';
  public static readonly VALIDATION_ERROR = 'VALIDATION_ERROR';
  public static readonly INTERNAL_SERVER_ERROR = 'INTERNAL_SERVER_ERROR';
  public static readonly UNSUPPORTED_FILE_TYPE = 'UNSUPPORTED_FILE_TYPE';
  public static readonly INVALID_MIME_TYPE = 'INVALID_MIME_TYPE';
  public static readonly FILE_TOO_LARGE = 'FILE_TOO_LARGE';
  public static readonly DANGEROUS_FILE = 'DANGEROUS_FILE';
  public static readonly INVALID_DOCUMENT_TYPE = 'INVALID_DOCUMENT_TYPE';
  public static readonly STORAGE_FAILURE = 'STORAGE_FAILURE';
  public static readonly DOCUMENT_ACCESS_DENIED = 'DOCUMENT_ACCESS_DENIED';
  public static readonly COMPANY_NOT_VERIFIED = 'COMPANY_NOT_VERIFIED';
  public static readonly COMPANY_SUSPENDED = 'COMPANY_SUSPENDED';
  public static readonly COMPANY_INACTIVE = 'COMPANY_INACTIVE';
  public static readonly EXPENSES_REQUIRED_BEFORE_CLOSE = 'EXPENSES_REQUIRED_BEFORE_CLOSE';
  public static readonly ALREADY_REIMBURSED = 'ALREADY_REIMBURSED';
}

// Aliases for backward compatibility across modules
export const MESSAGES = Messages;
export const ERROR_CODES = ErrorCodes;
