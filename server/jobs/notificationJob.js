import cron from 'node-cron';
import UserSettings from '../models/UserSettings.js';
import PeriodRecord from '../models/PeriodRecord.js';
import { buildCycleSummary } from '../services/predictionService.js';
import { createNotification } from '../services/notificationService.js';
import { daysBetween, dateKey } from '../utils/dateUtils.js';

function reminderGraceDays() {
  const configured = Number(process.env.REMINDER_GRACE_DAYS);
  return Number.isInteger(configured) && configured >= 0 && configured <= 30 ? configured : 3;
}

export async function runNotificationCheck(today = new Date()) {
  const settingsList = await UserSettings.find({ reminderEnabled: true }).lean();
  let createdCount = 0;
  for (const settings of settingsList) {
    try {
        for (const reminder of settings.customReminders || []) {
          if (!reminder.enabled) continue;
          const reminderDate = new Date(reminder.date);
          if (Number.isNaN(reminderDate.getTime())) continue;
          const sameDay = dateKey(reminderDate) === dateKey(today);
          if (sameDay) {
            const created = await createNotification({
              userId: settings.userId,
              title: reminder.title,
              message: reminder.message,
              notificationType: 'custom-reminder',
              uniqueNotificationKey: `custom:${reminder._id || `${dateKey(reminderDate)}:${reminder.title}`}`,
              scheduledDate: today,
            });
            if (created) createdCount += 1;
          }
        }
        const records = await PeriodRecord.find({ userId: settings.userId }).sort({ startDate: 1 }).lean();
        const prediction = buildCycleSummary(records, today);
        if (!prediction.nextPeriodDate) continue;
        const expected = new Date(`${prediction.nextPeriodDate}T00:00:00.000Z`);
        const delta = daysBetween(today, expected);
        if (delta >= 0 && delta <= settings.reminderDaysBefore && settings.upcomingPeriodReminders !== false) {
          const created = await createNotification({ userId: settings.userId, title: 'A gentle cycle reminder', message: 'Your estimated period date is approaching. This is only an estimate.', notificationType: 'upcoming-period', uniqueNotificationKey: `upcoming:${prediction.nextPeriodDate}`, scheduledDate: today });
          if (created) createdCount += 1;
        } else if (delta < 0) {
          if (settings.expectedPeriodReminders !== false) {
            const passed = await createNotification({ userId: settings.userId, title: 'Your estimate has passed', message: 'Your estimated date has passed. Cycle dates can vary; this is not a diagnosis.', notificationType: 'prediction-passed', uniqueNotificationKey: `passed:${prediction.nextPeriodDate}`, scheduledDate: today });
            if (passed) createdCount += 1;
          }
          if (delta < -reminderGraceDays() && settings.latePeriodReminders !== false) {
            const late = await createNotification({ userId: settings.userId, title: 'A gentle check-in', message: 'Your estimate is a few days past. Many factors can affect timing; this reminder is not a diagnosis.', notificationType: 'period-late', uniqueNotificationKey: `late:${prediction.nextPeriodDate}`, scheduledDate: today });
            if (late) createdCount += 1;
          }
        }
    } catch (error) {
      console.error(`Scheduled notification check failed for user ${settings.userId}:`, error);
    }
  }
  return createdCount;
}

export function startNotificationJob() {
  return cron.schedule('0 9 * * *', () => runNotificationCheck(), { timezone: 'UTC' });
}
