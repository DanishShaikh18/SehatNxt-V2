/**
 * Booking flows from Home may call `BookAppointment` with no doctor — user must pick from Find.
 * Flows from doctor cards pass `{ doctorId: string (UUID) }` plus optional display fields.
 */
export function resolveBookAppointmentDoctorId(route: {
  params?: { doctorId?: string } | null;
}): string | null {
  const raw = route?.params?.doctorId;
  if (raw === undefined || raw === null || raw === '') {
    return null;
  }
  return String(raw);
}
