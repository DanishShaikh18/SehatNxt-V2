/** Map get_dashboard_data.live_queue into DoctorDashboard snapshot shape. */
export function buildDoctorSnapshotFromRpc(liveQueue, queueDateStr) {
  const list = [...(liveQueue || [])].sort((a, b) => (a.token_number || 0) - (b.token_number || 0));
  const current = list.find((t) => t.status === 'in_consultation') || null;
  const next_in_line =
    list.find((t) => t.status === 'waiting' || t.status === 'arrived') || null;
  return {
    queue_date: queueDateStr,
    current,
    next_in_line,
  };
}

/** Follow-up rows from RPC → completed table row shape (minimal fields UI uses). */
export function followupsToCompletedRows(followups, doctorId, doctorName) {
  return (followups || []).map((f, i) => ({
    id: f.id || `followup-${doctorId}-${f.token_number}-${i}`,
    token_number: f.token_number,
    patient_name: f.patient_name,
    patient_display_name: f.patient_name,
    doctor_name: doctorName || 'Doctor',
    doctor_id: doctorId,
    slot_start_time: f.consultation_end_time || null,
    appointment_time: null,
    is_follow_up: true,
    follow_up_date: f.follow_up_date,
    follow_up_instructions: f.follow_up_instructions,
  }));
}
