"""Custom application exceptions with HTTP status codes."""

from fastapi import HTTPException, status


class AppException(HTTPException):
    """Base exception for the application."""

    def __init__(self, status_code: int, message: str, error_code: str, detail: str | None = None):
        self.error_code = error_code
        self.message = message
        super().__init__(status_code=status_code, detail=detail or message)


# ──────────────────── Auth ────────────────────

class DuplicateEmailError(AppException):
    def __init__(self):
        super().__init__(
            status_code=status.HTTP_400_BAD_REQUEST,
            message="An account with this email already exists.",
            error_code="DUPLICATE_EMAIL",
        )


class RegistrationConflictError(AppException):
    """Profile/user row violates FK or unique constraint (replaces raw IntegrityError on register)."""

    def __init__(self, detail: str):
        super().__init__(
            status_code=status.HTTP_400_BAD_REQUEST,
            message="Registration could not be saved (duplicate or invalid reference).",
            error_code="REGISTRATION_CONFLICT",
            detail=detail,
        )


class InvalidCredentialsError(AppException):
    def __init__(self):
        super().__init__(
            status_code=status.HTTP_401_UNAUTHORIZED,
            message="Invalid email or password.",
            error_code="INVALID_CREDENTIALS",
        )


class SupabaseTokenInvalidError(AppException):
    """GoTrue /user rejected the access token (wrong project, expired, or network)."""

    def __init__(self, detail: str | None = None):
        super().__init__(
            status_code=status.HTTP_401_UNAUTHORIZED,
            message="Supabase session could not be verified. Sign in again.",
            error_code="SUPABASE_TOKEN_INVALID",
            detail=detail,
        )


class AppUserNotLinkedError(AppException):
    """Supabase email has no matching ``users`` row — register via the app API first."""

    def __init__(self):
        super().__init__(
            status_code=status.HTTP_403_FORBIDDEN,
            message="No app account for this email. Register in the app or use an email that exists in the system.",
            error_code="APP_USER_NOT_LINKED",
        )


class AccountNotApprovedError(AppException):
    def __init__(self, user_status: str):
        super().__init__(
            status_code=status.HTTP_403_FORBIDDEN,
            message=f"Account is {user_status}. Please wait for admin approval.",
            error_code="ACCOUNT_NOT_APPROVED",
        )


class TokenExpiredError(AppException):
    def __init__(self):
        super().__init__(
            status_code=status.HTTP_401_UNAUTHORIZED,
            message="Token has expired.",
            error_code="TOKEN_EXPIRED",
        )


class TokenBlacklistedError(AppException):
    def __init__(self):
        super().__init__(
            status_code=status.HTTP_401_UNAUTHORIZED,
            message="Token has been revoked.",
            error_code="TOKEN_BLACKLISTED",
        )


class InsufficientPermissionsError(AppException):
    def __init__(self):
        super().__init__(
            status_code=status.HTTP_403_FORBIDDEN,
            message="You do not have permission to perform this action.",
            error_code="INSUFFICIENT_PERMISSIONS",
        )


class LiveQueueAccessDeniedError(AppException):
    """Patient must have an active queue token for that doctor+date to view the live queue."""

    def __init__(self):
        super().__init__(
            status_code=status.HTTP_403_FORBIDDEN,
            message="Access denied. Active booking required to view live queue.",
            error_code="LIVE_QUEUE_ACCESS_DENIED",
        )


class UserNotFoundError(AppException):
    def __init__(self):
        super().__init__(
            status_code=status.HTTP_404_NOT_FOUND,
            message="User not found.",
            error_code="USER_NOT_FOUND",
        )


# ──────────────────── Clinic ────────────────────

class ClinicNotFoundError(AppException):
    def __init__(self):
        super().__init__(
            status_code=status.HTTP_404_NOT_FOUND,
            message="Clinic not found.",
            error_code="CLINIC_NOT_FOUND",
        )


class DoctorAlreadyHasClinicError(AppException):
    """Raised when creating a new clinic while already linked to one."""

    def __init__(self):
        super().__init__(
            status_code=status.HTTP_400_BAD_REQUEST,
            message="You already belong to a clinic. You cannot register a new hospital while linked to one.",
            error_code="DOCTOR_ALREADY_HAS_CLINIC",
        )


class DoctorAlreadyInClinicError(AppException):
    """Raised when joining a clinic while already assigned to one."""

    def __init__(self):
        super().__init__(
            status_code=status.HTTP_400_BAD_REQUEST,
            message="You are already linked to a clinic. Log out and use another account to join a different hospital, or ask your admin to update your assignment.",
            error_code="DOCTOR_ALREADY_IN_CLINIC",
        )


class DoctorNotInClinicError(AppException):
    def __init__(self):
        super().__init__(
            status_code=status.HTTP_400_BAD_REQUEST,
            message="You must create or join a clinic before performing this action.",
            error_code="DOCTOR_NOT_IN_CLINIC",
        )


# ──────────────────── Slot ────────────────────

class SlotNotFoundError(AppException):
    def __init__(self):
        super().__init__(
            status_code=status.HTTP_404_NOT_FOUND,
            message="Slot not found.",
            error_code="SLOT_NOT_FOUND",
        )


class ScheduledBreakNotFoundError(AppException):
    def __init__(self):
        super().__init__(
            status_code=status.HTTP_404_NOT_FOUND,
            message="Scheduled break not found.",
            error_code="SCHEDULED_BREAK_NOT_FOUND",
        )


class SlotFullError(AppException):
    def __init__(self):
        super().__init__(
            status_code=status.HTTP_400_BAD_REQUEST,
            message="This slot is fully booked.",
            error_code="SLOT_FULL",
        )


class InvalidDateRangeError(AppException):
    def __init__(self):
        super().__init__(
            status_code=status.HTTP_400_BAD_REQUEST,
            message="Date must be within today and the next 2 days.",
            error_code="INVALID_DATE_RANGE",
        )


class SlotTimePassedError(AppException):
    def __init__(self):
        super().__init__(
            status_code=status.HTTP_400_BAD_REQUEST,
            message="This slot has already started. Pick a later time.",
            error_code="SLOT_TIME_PASSED",
        )


class InvalidScheduledBreakError(AppException):
    def __init__(self, detail: str | None = None):
        super().__init__(
            status_code=status.HTTP_400_BAD_REQUEST,
            message=detail or "Break must align to consecutive doctor slots for that day.",
            error_code="INVALID_SCHEDULED_BREAK",
            detail=detail,
        )


class SlotBlockedByBreakError(AppException):
    def __init__(self):
        super().__init__(
            status_code=status.HTTP_400_BAD_REQUEST,
            message="This slot is in a scheduled break and cannot be booked.",
            error_code="SLOT_BLOCKED_BY_BREAK",
        )


class WalkInSlotRequiredOnBreakDayError(AppException):
    def __init__(self):
        super().__init__(
            status_code=status.HTTP_400_BAD_REQUEST,
            message="This day has scheduled breaks. Select a time slot for the walk-in.",
            error_code="WALKIN_SLOT_REQUIRED_ON_BREAK_DAY",
        )


# ──────────────────── Queue / Token ────────────────────

class QueueTokenNotFoundError(AppException):
    def __init__(self):
        super().__init__(
            status_code=status.HTTP_404_NOT_FOUND,
            message="Queue token not found.",
            error_code="TOKEN_NOT_FOUND",
        )


class InvalidStatusTransitionError(AppException):
    def __init__(self, current: str, target: str):
        super().__init__(
            status_code=status.HTTP_400_BAD_REQUEST,
            message=f"Cannot transition from '{current}' to '{target}'.",
            error_code="INVALID_STATUS_TRANSITION",
        )


class DuplicateBookingError(AppException):
    def __init__(self):
        super().__init__(
            status_code=status.HTTP_400_BAD_REQUEST,
            message="You already have a token for this doctor on this date.",
            error_code="DUPLICATE_BOOKING",
        )


class DoctorBusyError(AppException):
    def __init__(self):
        super().__init__(
            status_code=status.HTTP_400_BAD_REQUEST,
            message="Doctor is already in consultation with another patient.",
            error_code="DOCTOR_BUSY",
        )


class TokenShiftNotAllowedError(AppException):
    def __init__(self):
        super().__init__(
            status_code=status.HTTP_400_BAD_REQUEST,
            message="Only waiting or arrived tokens can be shifted.",
            error_code="TOKEN_SHIFT_NOT_ALLOWED",
        )


class NextAvailableSlotNotFoundError(AppException):
    def __init__(self):
        super().__init__(
            status_code=status.HTTP_400_BAD_REQUEST,
            message="No next available slot found for shifting this token.",
            error_code="NEXT_AVAILABLE_SLOT_NOT_FOUND",
        )

