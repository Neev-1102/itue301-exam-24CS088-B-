const appointmentEvents = require('../events/appointmentEvents');

const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

appointmentEvents.on('appointment-booked', async (payload) => {
  try {
    const { appointmentNo, doctorName, date, timeSlot } = payload || {};
    const formattedDate = date instanceof Date ? date.toISOString().split('T')[0] : date;
    console.log(
      `[REMINDER] start ${new Date().toISOString()} | appt=${appointmentNo} | doctor=${doctorName} | date=${formattedDate} | slot=${timeSlot}`
    );

    await delay(2000);

    console.log(
      `[REMINDER] done  ${new Date().toISOString()} | appt=${appointmentNo} | SMS reminder sent`
    );
  } catch (err) {
    console.error(`[REMINDER] error ${new Date().toISOString()} |`, err.message);
  }
});
