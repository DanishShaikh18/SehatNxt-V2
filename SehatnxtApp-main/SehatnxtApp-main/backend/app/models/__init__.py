"""Models package — import all models so Alembic can discover them."""

from app.models.user import User, UserRole, UserStatus
from app.models.profile import Profile
from app.models.clinic import Clinic
from app.models.slot import Slot
from app.models.queue import QueueToken, BookingType, TokenStatus
from app.models.appointment import Appointment
from app.models.scheduled_break import DoctorScheduledBreak
from app.models.online_consultation import OnlineSlot, OnlineAppointment, OnlineAppointmentStatus

__all__ = [
    "User", "UserRole", "UserStatus",
    "Profile",
    "Clinic", "Slot",
    "QueueToken", "BookingType", "TokenStatus",
    "Appointment",
    "DoctorScheduledBreak",
    "OnlineSlot", "OnlineAppointment", "OnlineAppointmentStatus",
]
