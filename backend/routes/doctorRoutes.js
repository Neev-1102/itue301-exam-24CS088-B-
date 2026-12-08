const express = require('express');
const Doctor = require('../models/Doctor');
const authGuard = require('../middleware/authGuard');
const authorize = require('../middleware/authorize');
const asyncHandler = require('../utils/asyncHandler');
const { cache, DOCTORS_CACHE_KEY } = require('../utils/cache');

const router = express.Router();

// GET /api/v1/doctors (Public, cached 60s)
router.get(
  '/',
  asyncHandler(async (_req, res) => {
    const cachedDoctors = cache.get(DOCTORS_CACHE_KEY);
    if (cachedDoctors) {
      res.set('X-Cache', 'HIT');
      return res.status(200).json({
        success: true,
        count: cachedDoctors.length,
        doctors: cachedDoctors,
      });
    }

    const doctors = await Doctor.find().sort({ name: 1 }).lean();
    cache.set(DOCTORS_CACHE_KEY, doctors);
    res.set('X-Cache', 'MISS');

    return res.status(200).json({
      success: true,
      count: doctors.length,
      doctors,
    });
  })
);

// PATCH /api/v1/doctors/:id (Doctor only - toggle isAvailable & invalidate cache)
router.patch(
  '/:id',
  authGuard,
  authorize('doctor'),
  asyncHandler(async (req, res) => {
    const doctor = await Doctor.findById(req.params.id);
    if (!doctor) {
      return res.status(404).json({
        success: false,
        message: 'Doctor not found',
      });
    }

    doctor.isAvailable =
      typeof req.body?.isAvailable === 'boolean' ? req.body.isAvailable : !doctor.isAvailable;
    await doctor.save();

    cache.del(DOCTORS_CACHE_KEY);

    return res.status(200).json({
      success: true,
      message: `Doctor availability updated to ${doctor.isAvailable}`,
      doctor,
    });
  })
);

module.exports = router;
