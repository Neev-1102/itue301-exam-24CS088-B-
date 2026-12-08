require('dotenv').config();
const mongoose = require('mongoose');
const bcrypt = require('bcrypt');
const Doctor = require('./models/Doctor');
const User = require('./models/User');

const seedData = async () => {
  await mongoose.connect(process.env.MONGO_URI);
  console.log('Connected to MongoDB for seeding...');

  const doctors = [
    {
      name: 'Dr. Aarav Mehta',
      specialization: 'Cardiology',
      consultationFee: 800,
      isAvailable: true,
    },
    {
      name: 'Dr. Priya Nair',
      specialization: 'Dermatology',
      consultationFee: 500,
      isAvailable: true,
    },
    {
      name: 'Dr. Rohan Kulkarni',
      specialization: 'Orthopedics',
      consultationFee: 650,
      isAvailable: true,
    },
    {
      name: 'Dr. Sneha Joshi',
      specialization: 'Pediatrics',
      consultationFee: 450,
      isAvailable: false,
    },
  ];

  for (const doc of doctors) {
    await Doctor.findOneAndUpdate(
      { name: doc.name },
      doc,
      { upsert: true, new: true, runValidators: true }
    );
  }
  console.log('Seeded 4 doctors (1 unavailable: Dr. Sneha Joshi).');

  // Seed a doctor login account directly in MongoDB (register endpoint always creates patients)
  const doctorEmail = 'doctor@medislot.com';
  const existingDoctorUser = await User.findOne({ email: doctorEmail });
  if (!existingDoctorUser) {
    const hashedPassword = await bcrypt.hash('Doctor@123', 10);
    await User.create({
      name: 'Dr. Aarav Mehta',
      email: doctorEmail,
      password: hashedPassword,
      phone: '9876543210',
      role: 'doctor',
    });
    console.log('Seeded doctor login account: doctor@medislot.com / Doctor@123');
  } else {
    console.log('Doctor login account already exists.');
  }

  // Seed a sample patient account for quick testing
  const patientEmail = 'neev@medislot.com';
  const existingPatient = await User.findOne({ email: patientEmail });
  if (!existingPatient) {
    const hashedPassword = await bcrypt.hash('Patient@123', 10);
    await User.create({
      name: 'Neev Rathod',
      email: patientEmail,
      password: hashedPassword,
      phone: '9876501234',
      role: 'patient',
    });
    console.log('Seeded sample patient account: neev@medislot.com / Patient@123');
  }

  await mongoose.disconnect();
  console.log('Seeding completed.');
};

seedData().catch((err) => {
  console.error('Seed error:', err);
  process.exit(1);
});
