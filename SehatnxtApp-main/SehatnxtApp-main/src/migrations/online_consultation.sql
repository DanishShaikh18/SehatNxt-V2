-- PostgreSQL Migration Script for Online Consultation Features

-- Create online_slots table
CREATE TABLE IF NOT EXISTS online_slots (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    doctor_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    clinic_id UUID NOT NULL REFERENCES clinics(id) ON DELETE CASCADE,
    date DATE NOT NULL,
    start_time TIME NOT NULL,
    end_time TIME NOT NULL,
    duration_minutes INTEGER NOT NULL,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Index on doctor_id and date for fast search of available slots
CREATE INDEX IF NOT EXISTS idx_online_slots_doctor_date ON online_slots(doctor_id, date);

-- Create online_appointments table
CREATE TABLE IF NOT EXISTS online_appointments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    slot_id UUID UNIQUE NOT NULL REFERENCES online_slots(id) ON DELETE CASCADE,
    doctor_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    patient_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    scheduled_at TIMESTAMP WITH TIME ZONE NOT NULL,
    status VARCHAR(50) NOT NULL DEFAULT 'booked' CHECK (status IN ('booked', 'active', 'completed', 'cancelled')),
    daily_room_url VARCHAR(500) NOT NULL,
    daily_room_name VARCHAR(255) NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Indexes on doctor_id and patient_id to quickly fetch user-specific appointments
CREATE INDEX IF NOT EXISTS idx_online_appts_doctor ON online_appointments(doctor_id);
CREATE INDEX IF NOT EXISTS idx_online_appts_patient ON online_appointments(patient_id);
