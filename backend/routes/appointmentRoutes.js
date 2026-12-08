const express = require('express');
const Appointment = require('../models/Appointment');
const Doctor = require('../models/Doctor');
const authGuard = require('../middleware/authGuard');
const authorize = require('../middleware/authorize');
const validateAppointment = require('../middleware/validateAppointment');
const asyncHandler = require('../utils/asyncHandler');
const appointmentEvents = require('../events/appointmentEvents');

const router = express.Router();

const NEXT_STATUS = {
  booked: 'checked-in',
  'checked-in': 'in-consultation',
  'in-consultation': 'completed',
};

const generateAppointmentNo = () => {
  const ts = Date.now().toString().slice(-6);
  const rand = Math.floor(100 + Math.random() * 900);
  return `MS${ts}${rand}`;
};

// POST /api/v1/appointments (Patient)
router.post(
  '/',
  authGuard,
  authorize('patient'),
  validateAppointment,
  asyncHandler(async (req, res) => {
    const { doctorId, timeSlot, visitType } = req.body;
    const normalizedDate = req.normalizedAppointmentDate;

    const doctor = await Doctor.findById(doctorId);
    if (!doctor || !doctor.isAvailable) {
      return res.status(400).json({
        success: false,
        message: 'Selected doctor does not exist or is currently unavailable',
      });
    }

    const clash = await Appointment.findOne({
      doctorId,
      date: normalizedDate,
      timeSlot,
      status: { $ne: 'cancelled' },
    });

    if (clash) {
      return res.status(409).json({
        success: false,
        message: 'This doctor already has a booking for the selected date and time slot',
      });
    }

    const effectiveVisitType = visitType || 'in-person';
    const fee =
      effectiveVisitType === 'video'
        ? Math.round(doctor.consultationFee * 0.8)
        : doctor.consultationFee;

    const appointment = await Appointment.create({
      appointmentNo: generateAppointmentNo(),
      patientId: req.user.id,
      doctorId,
      date: normalizedDate,
      timeSlot,
      visitType: effectiveVisitType,
      fee,
      status: 'booked',
    });

    // Emit asynchronously without blocking the HTTP 201 response
    appointmentEvents.emit('appointment-booked', {
      appointmentNo: appointment.appointmentNo,
      doctorName: doctor.name,
      date: appointment.date,
      timeSlot: appointment.timeSlot,
    });

    return res.status(201).json({
      success: true,
      message: 'Appointment booked successfully',
      appointment,
    });
  })
);

// GET /api/v1/appointments/my (Patient)
router.get(
  '/my',
  authGuard,
  authorize('patient'),
  asyncHandler(async (req, res) => {
    const appointments = await Appointment.find({ patientId: req.user.id })
      .sort({ date: -1, createdAt: -1 })
      .populate('doctorId', 'name specialization');

    return res.status(200).json({
      success: true,
      count: appointments.length,
      appointments,
    });
  })
);

// GET /api/v1/appointments (Doctor - view clinic queue for status updates)
router.get(
  '/',
  authGuard,
  authorize('doctor'),
  asyncHandler(async (_req, res) => {
    const appointments = await Appointment.find()
      .sort({ date: -1, timeSlot: 1 })
      .populate('doctorId', 'name specialization')
      .populate('patientId', 'name phone');

    return res.status(200).json({
      success: true,
      count: appointments.length,
      appointments,
    });
  })
);

// PATCH /api/v1/appointments/:id/cancel (Owner only)
router.patch(
  '/:id/cancel',
  authGuard,
  asyncHandler(async (req, res) => {
    const appointment = await Appointment.findById(req.params.id);
    if (!appointment) {
      return res.status(404).json({
        success: false,
        message: 'Appointment not found',
      });
    }

    if (appointment.patientId.toString() !== req.user.id) {
      return res.status(403).json({
        success: false,
        message: 'Forbidden: only the booking owner can cancel this appointment',
      });
    }

    if (appointment.status !== 'booked') {
      return res.status(400).json({
        success: false,
        message: `Cannot cancel an appointment with status '${appointment.status}'`,
      });
    }

    appointment.status = 'cancelled';
    await appointment.save();
    await appointment.populate('doctorId', 'name specialization');

    return res.status(200).json({
      success: true,
      message: 'Appointment cancelled successfully',
      appointment,
    });
  })
);

// PATCH /api/v1/appointments/:id/status (Doctor only - forward-only transitions)
router.patch(
  '/:id/status',
  authGuard,
  authorize('doctor'),
  asyncHandler(async (req, res) => {
    const appointment = await Appointment.findById(req.params.id);
    if (!appointment) {
      return res.status(404).json({
        success: false,
        message: 'Appointment not found',
      });
    }

    const expectedNext = NEXT_STATUS[appointment.status];
    if (!expectedNext) {
      return res.status(400).json({
        success: false,
        message: `Cannot advance status from '${appointment.status}'`,
      });
    }

    if (req.body && req.body.status !== undefined && req.body.status !== expectedNext) {
      return res.status(400).json({
        success: false,
        message: `Invalid status transition: '${appointment.status}' can only move to '${expectedNext}'`,
      });
    }

    appointment.status = expectedNext;
    await appointment.save();
    await appointment.populate('doctorId', 'name specialization');
    await appointment.populate('patientId', 'name phone');

    return res.status(200).json({
      success: true,
      message: `Appointment moved to '${appointment.status}'`,
      appointment,
    });
  })
);

module.exports = router;
