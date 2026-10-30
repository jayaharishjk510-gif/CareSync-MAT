import { DoseLog } from '../models/DoseLog.js';
import { Medication } from '../models/Medication.js';
import { CaregiverRelationship } from '../models/CaregiverRelationship.js';

export const getAdherenceStats = async (req, res, next) => {
  try {
    let targetPatientId = req.user._id;

    if (req.user.role === 'caregiver') {
      let { patientId } = req.query;

      if (!patientId) {
        const firstRel = await CaregiverRelationship.findOne({
          caregiverId: req.user._id,
          status: 'accepted',
          patientConsentGranted: true
        });
        if (firstRel) {
          patientId = firstRel.patientId;
        } else {
          return res.status(200).json({
            success: true,
            data: {
              summary: {
                totalDoses: 0,
                takenDoses: 0,
                missedDoses: 0,
                adherenceRate: 100
              },
              chartData: []
            }
          });
        }
      }

      const relationship = await CaregiverRelationship.findOne({
        caregiverId: req.user._id,
        patientId,
        status: 'accepted',
        patientConsentGranted: true
      });

      if (!relationship || !relationship.permissions.viewAdherence) {
        return res.status(403).json({
          success: false,
          message: 'Access denied: You do not have consent to view adherence reports.'
        });
      }
      targetPatientId = patientId;
    }

    const days = parseInt(req.query.days || '30', 10);
    const startDate = new Date();
    startDate.setUTCDate(startDate.getUTCDate() - days);
    startDate.setUTCHours(0, 0, 0, 0);

    const doses = await DoseLog.find({
      patientId: targetPatientId,
      scheduledTime: { $gte: startDate }
    }).populate('medicationId', 'name');

    const total = doses.length;
    const taken = doses.filter((d) => d.status === 'taken').length;
    const missed = doses.filter((d) => d.status === 'missed').length;
    const pending = doses.filter((d) => d.status === 'pending').length;
    const upcoming = doses.filter((d) => d.status === 'upcoming').length;

    // Past due doses (taken or missed)
    const evaluatedTotal = taken + missed;
    const overallRate = evaluatedTotal > 0 ? Math.round((taken / evaluatedTotal) * 100) : 100;

    // Aggregate by day for charts (e.g. last 7 or 14 days)
    const dayMap = {};
    for (let i = days - 1; i >= 0; i--) {
      const d = new Date();
      d.setUTCDate(d.getUTCDate() - i);
      const key = d.toISOString().split('T')[0];
      dayMap[key] = { date: key, taken: 0, missed: 0, pending: 0, total: 0 };
    }

    doses.forEach((dose) => {
      const dateKey = new Date(dose.scheduledTime).toISOString().split('T')[0];
      if (dayMap[dateKey]) {
        dayMap[dateKey].total++;
        if (dose.status === 'taken') dayMap[dateKey].taken++;
        if (dose.status === 'missed') dayMap[dateKey].missed++;
        if (dose.status === 'pending') dayMap[dateKey].pending++;
      }
    });

    const chartData = Object.values(dayMap).map((d) => ({
      ...d,
      adherenceRate: (d.taken + d.missed > 0) ? Math.round((d.taken / (d.taken + d.missed)) * 100) : 100
    }));

    // Calculate streak
    let streak = 0;
    const sortedDays = Object.values(dayMap).sort((a, b) => b.date.localeCompare(a.date));
    for (const day of sortedDays) {
      if (day.missed === 0 && day.taken > 0) {
        streak++;
      } else if (day.missed > 0) {
        break;
      }
    }

    res.status(200).json({
      success: true,
      data: {
        summary: {
          totalDoses: total,
          takenDoses: taken,
          missedDoses: missed,
          pendingDoses: pending,
          upcomingDoses: upcoming,
          adherenceRate: overallRate,
          streakDays: streak,
          timeWindowDays: days
        },
        chartData
      }
    });
  } catch (error) {
    next(error);
  }
};
