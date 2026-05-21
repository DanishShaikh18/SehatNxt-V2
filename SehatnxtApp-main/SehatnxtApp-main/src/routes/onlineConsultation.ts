import { Router, Request, Response, NextFunction } from 'express';
import { pool } from '../db';
import { createDailyRoom } from '../utils/dailyUtility';

const router = Router();

// Mock/Standard interface for Req.user populated by your auth middleware
interface AuthenticatedRequest extends Request {
  user?: {
    id: string;
    role: 'platform_admin' | 'doctor' | 'receptionist' | 'patient';
  };
}

/**
 * Helper error responder matching the system's exact error envelope.
 */
const sendError = (res: Response, statusCode: number, message: string, errorCode: string, detail: string) => {
  return res.status(statusCode).json({
    success: false,
    message,
    data: null,
    error: {
      code: errorCode,
      detail: detail
    }
  });
};

// ==========================================
// 1. POST /online-slots — doctor creates a slot
// ==========================================
router.post(
  '/online-slots',
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      if (!req.user || req.user.role !== 'doctor') {
        return sendError(res, 403, "Access denied", "FORBIDDEN", "Only registered doctors can create online slots.");
      }

      const doctorId = req.user.id;
      const { clinic_id, date, start_time, end_time, duration_minutes } = req.body;

      if (!clinic_id || !date || !start_time || !end_time || !duration_minutes) {
        return sendError(res, 400, "Validation failed", "VALIDATION_ERROR", "clinic_id, date, start_time, end_time, and duration_minutes are required.");
      }

      const query = `
        INSERT INTO online_slots (doctor_id, clinic_id, date, start_time, end_time, duration_minutes)
        VALUES ($1, $2, $3, $4, $5, $6)
        RETURNING *
      `;
      const values = [doctorId, clinic_id, date, start_time, end_time, duration_minutes];
      const result = await pool.query(query, values);

      return res.status(201).json({
        success: true,
        message: "Online consultation slot created successfully",
        data: result.rows[0]
      });
    } catch (error) {
      next(error);
    }
  }
);

// ==========================================
// 2. GET /online-slots/:doctorId — returns active slots with is_booked and date filter
// ==========================================
router.get(
  '/online-slots/:doctorId',
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { doctorId } = req.params;
      if (!doctorId) {
        return sendError(res, 400, "Validation failed", "VALIDATION_ERROR", "doctorId must be provided as a path parameter.");
      }

      // Return all active slots on or after CURRENT_DATE with an is_booked flag
      const query = `
        SELECT s.*, 
          CASE WHEN a.id IS NOT NULL THEN true ELSE false END as is_booked
        FROM online_slots s
        LEFT JOIN online_appointments a 
          ON s.id = a.slot_id AND a.status != 'cancelled'
        WHERE s.doctor_id = $1 
          AND s.is_active = true 
          AND s.date >= CURRENT_DATE
        ORDER BY s.date ASC, s.start_time ASC
      `;
      const result = await pool.query(query, [doctorId]);

      return res.status(200).json({
        success: true,
        message: "Available slots fetched successfully",
        data: result.rows
      });
    } catch (error) {
      next(error);
    }
  }
);

// ==========================================
// 3. POST /online-appointments — patient books a slot
// ==========================================
router.post(
  '/online-appointments',
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      if (!req.user || req.user.role !== 'patient') {
        return sendError(res, 403, "Access denied", "FORBIDDEN", "Only patients can book online appointments.");
      }

      const patientId = req.user.id;
      const { slot_id } = req.body;

      if (!slot_id) {
        return sendError(res, 400, "Validation failed", "VALIDATION_ERROR", "slot_id is required in request body.");
      }

      // A. Verify the slot exists and is active
      const slotQuery = `SELECT * FROM online_slots WHERE id = $1 AND is_active = true LIMIT 1`;
      const slotRes = await pool.query(slotQuery, [slot_id]);
      if (slotRes.rows.length === 0) {
        return sendError(res, 404, "Slot not found", "NOT_FOUND", "The requested slot is either inactive or does not exist.");
      }
      const slot = slotRes.rows[0];

      // B. Verify the slot is not already booked
      const apptCheckQuery = `SELECT id FROM online_appointments WHERE slot_id = $1 AND status != 'cancelled' LIMIT 1`;
      const apptCheckRes = await pool.query(apptCheckQuery, [slot_id]);
      if (apptCheckRes.rows.length > 0) {
        return sendError(res, 400, "Slot unavailable", "SLOT_ALREADY_BOOKED", "This slot has already been booked by another patient.");
      }

      // C. Generate a unique room name and call Daily.co API
      const roomName = `room-${slot_id}-${Date.now()}`;
      let dailyRoom;
      try {
        dailyRoom = await createDailyRoom(roomName);
      } catch (dailyError: any) {
        return sendError(res, 502, "Video room creation failed", "PROVIDER_ERROR", dailyError.message || "Could not spin up Daily.co consultation room.");
      }

      // D. Combine slot date and start_time safely for standard timestamp scheduling
      const dateStr = slot.date instanceof Date ? slot.date.toISOString().split('T')[0] : slot.date;
      const scheduledAt = new Date(`${dateStr}T${slot.start_time}`).toISOString();

      // E. Write appointment to database
      const insertQuery = `
        INSERT INTO online_appointments (slot_id, doctor_id, patient_id, scheduled_at, status, daily_room_url, daily_room_name)
        VALUES ($1, $2, $3, $4, 'booked', $5, $6)
        RETURNING *
      `;
      const insertValues = [slot_id, slot.doctor_id, patientId, scheduledAt, dailyRoom.url, dailyRoom.name];
      const insertRes = await pool.query(insertQuery, insertValues);

      return res.status(201).json({
        success: true,
        message: "Online consultation booked successfully",
        data: insertRes.rows[0]
      });
    } catch (error) {
      next(error);
    }
  }
);

// ==========================================
// 4. GET /online-appointments/mine — returns appointments for logged-in user
// ==========================================
router.get(
  '/online-appointments/mine',
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      if (!req.user) {
        return sendError(res, 401, "Unauthorized", "UNAUTHORIZED", "Credentials are required to access appointments.");
      }

      const userId = req.user.id;
      const userRole = req.user.role;

      let query = '';
      
      if (userRole === 'doctor') {
        // If doctor: join user table on patient_id to retrieve patient name, plus slot info
        query = `
          SELECT a.*, 
                 u.full_name AS patient_name, 
                 s.date AS slot_date, 
                 s.start_time AS slot_start_time, 
                 s.end_time AS slot_end_time
          FROM online_appointments a
          JOIN users u ON a.patient_id = u.id
          JOIN online_slots s ON a.slot_id = s.id
          WHERE a.doctor_id = $1
          ORDER BY a.scheduled_at DESC
        `;
      } else if (userRole === 'patient') {
        // If patient: join user table on doctor_id to retrieve doctor name, plus slot info
        query = `
          SELECT a.*, 
                 u.full_name AS doctor_name, 
                 s.date AS slot_date, 
                 s.start_time AS slot_start_time, 
                 s.end_time AS slot_end_time
          FROM online_appointments a
          JOIN users u ON a.doctor_id = u.id
          JOIN online_slots s ON a.slot_id = s.id
          WHERE a.patient_id = $1
          ORDER BY a.scheduled_at DESC
        `;
      } else {
        return sendError(res, 403, "Access denied", "FORBIDDEN", "Only doctors and patients have consultations to view.");
      }

      const result = await pool.query(query, [userId]);

      return res.status(200).json({
        success: true,
        message: "Your online appointments fetched successfully",
        data: result.rows
      });
    } catch (error) {
      next(error);
    }
  }
);

// ==========================================
// 5. PATCH /online-appointments/:id/complete — marks appointment as completed
// ==========================================
router.patch(
  '/online-appointments/:id/complete',
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      if (!req.user || req.user.role !== 'doctor') {
        return sendError(res, 403, "Access denied", "FORBIDDEN", "Only the doctor can complete their appointment.");
      }

      const appointmentId = req.params.id;
      const doctorId = req.user.id;

      if (!appointmentId) {
        return sendError(res, 400, "Validation failed", "VALIDATION_ERROR", "Appointment ID is required in request URL path.");
      }

      // Security check: update the status ONLY if the logged-in doctor is the doctor assigned to the appointment
      const query = `
        UPDATE online_appointments
        SET status = 'completed'
        WHERE id = $1 AND doctor_id = $2
        RETURNING *
      `;
      const result = await pool.query(query, [appointmentId, doctorId]);

      if (result.rows.length === 0) {
        return sendError(res, 404, "Appointment not found", "NOT_FOUND_OR_UNAUTHORIZED", "No matching appointment was found, or you are not authorized to edit this consultation.");
      }

      return res.status(200).json({
        success: true,
        message: "Online consultation marked as completed",
        data: result.rows[0]
      });
    } catch (error) {
      next(error);
    }
  }
);

export default router;
