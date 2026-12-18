import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import dotenv from 'dotenv';
import mongoose from 'mongoose';
import request from 'supertest';
import { createApp } from '../app.js';
import { connectDatabase } from '../config/db.js';
import Notification from '../models/Notification.js';
import PeriodRecord from '../models/PeriodRecord.js';
import User from '../models/User.js';
import UserSettings from '../models/UserSettings.js';
import ChatHistory from '../models/ChatHistory.js';
import { addDays, dateKey } from '../utils/dateUtils.js';
import { runNotificationCheck } from '../jobs/notificationJob.js';

dotenv.config({ path: new URL('../../.env', import.meta.url), quiet: true });
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET ||= 'test-only-jwt-secret-at-least-thirty-two-characters';

const sourceUri = process.env.TEST_MONGODB_URI || process.env.MONGODB_URI;
const testDatabaseName = `shecycle_test_${process.pid}`;
let testUri;
if (sourceUri) {
  const parsed = new URL(sourceUri);
  parsed.pathname = `/${testDatabaseName}`;
  testUri = parsed.toString();
}

const emailFor = (label) => `${label}_${process.pid}_${Date.now()}@example.test`;
const dateString = (value) => dateKey(value);
const reportDateString = (value) => new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${value}T00:00:00.000Z`));
const daysFromToday = (offset) => dateString(addDays(new Date(`${dateKey(new Date())}T00:00:00.000Z`), offset));
const extractPdfText = (buffer) => [...buffer.toString('latin1').matchAll(/stream\r?\n([\s\S]*?)\r?\nendstream/g)]
  .flatMap(([, stream]) => [...stream.matchAll(/<([0-9a-f]{2,})>/gi)].map(([, hex]) => Buffer.from(hex, 'hex').toString('latin1')))
  .join('');
const pdfBufferParser = (response, callback) => {
  const chunks = [];
  response.on('data', (chunk) => chunks.push(chunk));
  response.on('end', () => callback(null, Buffer.concat(chunks)));
};

const integrationTest = testUri && process.env.RUN_API_INTEGRATION_TESTS === '1'
  ? test
  : (name, fn) => test(name, { skip: 'Set RUN_API_INTEGRATION_TESTS=1 to run against an isolated MongoDB test database.' }, fn);

test('CORS allows the deployed and configured frontend origins with credentials', async () => {
  const previousClientUrl = process.env.CLIENT_URL;
  process.env.CLIENT_URL = 'https://preview.shecycle.example, https://configured.example';
  try {
    const app = createApp();
    for (const origin of [
      'http://localhost:5173',
      'https://shecycle-frontend.onrender.com',
      'https://preview.shecycle.example',
      'https://configured.example',
    ]) {
      const response = await request(app).get('/api/health').set('Origin', origin).expect(200);
      assert.equal(response.headers['access-control-allow-origin'], origin);
      assert.equal(response.headers['access-control-allow-credentials'], 'true');
    }
    await request(app)
      .post('/api/auth/logout')
      .set('Origin', 'https://shecycle-frontend.onrender.com')
      .set('Sec-Fetch-Site', 'cross-site')
      .set('Cookie', 'shecycle_token=invalid')
      .expect(401);

    const blocked = await request(app).get('/api/health').set('Origin', 'https://untrusted.example').expect(200);
    assert.equal(blocked.headers['access-control-allow-origin'], undefined);
    const blockedMutation = await request(app)
      .post('/api/auth/logout')
      .set('Origin', 'https://untrusted.example')
      .set('Sec-Fetch-Site', 'cross-site')
      .set('Cookie', 'shecycle_token=invalid')
      .expect(403);
    assert.equal(blockedMutation.body.message, 'Request origin is not allowed.');
  } finally {
    if (previousClientUrl === undefined) delete process.env.CLIENT_URL;
    else process.env.CLIENT_URL = previousClientUrl;
  }
});

test('root URL returns API status instead of a route-not-found response', async () => {
  const response = await request(createApp()).get('/').expect(200);
  assert.deepEqual(response.body, {
    success: true,
    service: 'SheCycle API',
    status: 'ok',
    healthCheck: '/api/health',
  });
});

test('trusts the Render reverse proxy for client IP handling', () => {
  const previousRender = process.env.RENDER;
  process.env.RENDER = 'true';
  try {
    assert.equal(createApp().get('trust proxy'), 1);
  } finally {
    if (previousRender === undefined) delete process.env.RENDER;
    else process.env.RENDER = previousRender;
  }
});

integrationTest('REST API integration: auth, private records, predictions, settings, notifications, chat, and deletion', async (t) => {
  await connectDatabase(testUri);
  const app = createApp();
  const primary = request.agent(app);
  const secondSession = request.agent(app);
  const workingSession = request.agent(app);
  const otherUser = request.agent(app);
  let firstRecordId;
  let recordToDeleteId;
  let createdUserId;
  let otherUserId;
  let silentUserId;
  let silentUserSession;
  const originalAiKey = process.env.AI_API_KEY;
  const originalAiModel = process.env.AI_MODEL;
  const originalAiBaseUrl = process.env.AI_BASE_URL;

  t.after(async () => {
    process.env.AI_API_KEY = originalAiKey;
    process.env.AI_MODEL = originalAiModel;
    process.env.AI_BASE_URL = originalAiBaseUrl;
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  });

  await t.test('health and protected-route behavior', async () => {
    const health = await request(app).get('/api/health').expect(200);
    assert.equal(health.body.success, true);
    await request(app).get('/api/periods').expect(401);
    await request(app).get('/api/predictions/next-period').expect(401);
    await request(app).get('/api/notifications').expect(401);
    await request(app).get('/api/settings').expect(401);
    await request(app).get('/api/chatbot/history').expect(401);
    await request(app).delete('/api/account').send({ password: 'anything' }).expect(401);
    await request(app).get('/api/not-a-route').expect(404);
  });

  await t.test('Render auth cookies support secure cross-site frontend requests', async () => {
    const previousNodeEnv = process.env.NODE_ENV;
    const previousRender = process.env.RENDER;
    process.env.NODE_ENV = 'development';
    process.env.RENDER = 'true';
    try {
      const registration = await request(app)
        .post('/api/auth/register')
        .send({ name: 'Production Cookie', email: emailFor('production_cookie'), password: 'ProductionSecure123' })
        .expect(201);
      const cookie = registration.headers['set-cookie']?.find((value) => value.startsWith('shecycle_token='));
      assert.ok(cookie);
      assert.match(cookie, /; Secure/i);
      assert.match(cookie, /; SameSite=None/i);
      assert.match(cookie, /; Partitioned/i);
    } finally {
      process.env.NODE_ENV = previousNodeEnv;
      if (previousRender === undefined) delete process.env.RENDER;
      else process.env.RENDER = previousRender;
    }
  });

  await t.test('registration, duplicate prevention, login, and session revocation', async () => {
    const email = emailFor('primary');
    const credentials = { name: 'Cycle Tester', email, password: 'SecurePass123' };
    const invalid = await request(app).post('/api/auth/register').send({ ...credentials, password: 'short' }).expect(400);
    assert.equal(invalid.body.success, false);
    await request(app).post('/api/auth/register').send({ ...credentials, password: `Aa1${'é'.repeat(40)}` }).expect(400);
    const registered = await primary.post('/api/auth/register').send(credentials).expect(201);
    assert.equal(registered.body.user.email, email);
    assert.ok(registered.headers['set-cookie']?.some((cookie) => cookie.includes('HttpOnly')));
    createdUserId = registered.body.user.id;
    await request(app).post('/api/auth/register').send(credentials).expect(409);
    await primary.get('/api/auth/me').expect(200);
    await secondSession.post('/api/auth/login').send({ email, password: 'IncorrectPass123' }).expect(401);
    await secondSession.post('/api/auth/login').send({ email, password: credentials.password }).expect(200);
    await primary.post('/api/auth/logout').expect(200);
    await primary.get('/api/auth/me').expect(401);
    await secondSession.get('/api/auth/me').expect(401);
    await workingSession.post('/api/auth/login').send({ email, password: credentials.password }).expect(200);
  });

  await t.test('period CRUD, validation, ownership, and cycle predictions', async () => {
    const startOne = daysFromToday(-60);
    const endOne = daysFromToday(-56);
    await workingSession.post('/api/periods').set('Origin', 'https://untrusted.example').send({ startDate: daysFromToday(-80) }).expect(403);
    const first = await workingSession.post('/api/periods').send({ startDate: startOne, endDate: endOne, flowIntensity: 'medium', symptoms: ['Cramps'], symptomSeverity: 'moderate', symptomDate: startOne, notes: 'test entry' }).expect(201);
    firstRecordId = first.body.record._id;
    assert.equal(first.body.record.duration, 5);
    assert.equal(first.body.record.startDate, startOne);
    assert.equal(first.body.record.endDate, endOne);
    assert.equal(first.body.record.symptomSeverity, 'moderate');
    assert.equal(first.body.record.symptomDate, startOne);
    const retriedFirst = await workingSession.post('/api/periods').send({ startDate: startOne, endDate: endOne, flowIntensity: 'medium', symptoms: ['Cramps'], symptomSeverity: 'moderate', symptomDate: startOne, notes: 'test entry' }).expect(200);
    assert.equal(retriedFirst.body.record._id, firstRecordId);
    await workingSession.post('/api/periods').send({ startDate: '2025-02-29', endDate: null }).expect(400);
    await workingSession.post('/api/periods').send({ startDate: daysFromToday(2), endDate: null }).expect(400);
    await workingSession.post('/api/periods').send({ startDate: daysFromToday(1), endDate: null }).expect(400);
    await workingSession.post('/api/periods').send({ startDate: daysFromToday(-59), endDate: null }).expect(409);
    await workingSession.post('/api/periods').send({ startDate: daysFromToday(-50), endDate: daysFromToday(-51) }).expect(400);
    await workingSession.post('/api/periods').send({ startDate: daysFromToday(-49), endDate: null, symptoms: ['Cramps', 'Cramps'] }).expect(400);
    await workingSession.post('/api/periods').send({ startDate: daysFromToday(-48), endDate: null, symptoms: ['Acne', 'Nausea'], symptomSeverity: 'extreme' }).expect(400);

    const secondStart = dateString(addDays(new Date(`${startOne}T00:00:00.000Z`), 28));
    const second = await workingSession.post('/api/periods').send({ startDate: secondStart, endDate: dateString(addDays(new Date(`${secondStart}T00:00:00.000Z`), 4)), flowIntensity: 'light', symptoms: ['Fatigue'] }).expect(201);
    recordToDeleteId = second.body.record._id;
    const list = await workingSession.get('/api/periods').expect(200);
    assert.equal(list.body.records.length, 2);
    await workingSession.get(`/api/periods/${firstRecordId}`).expect(200);
    await workingSession.get('/api/periods/not-an-object-id').expect(404);

    const changedEnd = dateString(addDays(new Date(`${startOne}T00:00:00.000Z`), 5));
    const updated = await workingSession.put(`/api/periods/${firstRecordId}`).send({ startDate: startOne, endDate: changedEnd, flowIntensity: 'heavy', symptoms: ['Headache'], symptomSeverity: 'severe', symptomDate: endOne, notes: 'updated' }).expect(200);
    assert.equal(updated.body.record.duration, 6);
    assert.equal(updated.body.record.startDate, startOne);
    assert.equal(updated.body.record.symptomSeverity, 'severe');
    assert.equal(updated.body.record.symptomDate, endOne);
    const prediction = await workingSession.get('/api/predictions/next-period').expect(200);
    assert.ok(prediction.body.prediction.nextPeriodDate);
    const summary = await workingSession.get('/api/predictions/cycle-summary').expect(200);
    assert.equal(summary.body.summary.averageCycleLength, 28);
    assert.equal(summary.body.summary.averagePeriodDuration, 5.5);

    const simultaneousStart = daysFromToday(-20);
    const concurrentCreates = await Promise.all([
      workingSession.post('/api/periods').send({ startDate: simultaneousStart, endDate: null }),
      workingSession.post('/api/periods').send({ startDate: simultaneousStart, endDate: null }),
    ]);
    assert.deepEqual(concurrentCreates.map((response) => response.status).sort(), [200, 201]);
    const concurrentRecord = concurrentCreates.find((response) => response.status === 201).body.record;
    const concurrentRetry = concurrentCreates.find((response) => response.status === 200).body.record;
    assert.equal(concurrentRetry._id, concurrentRecord._id);
    await workingSession.delete(`/api/periods/${concurrentRecord._id}`).expect(200);

    await otherUser.post('/api/auth/register').send({ name: 'Other User', email: emailFor('other'), password: 'OtherSecure123' }).expect(201);
    const otherMe = await otherUser.get('/api/auth/me').expect(200);
    otherUserId = otherMe.body.user.id;
    const otherStart = daysFromToday(-140);
    await otherUser.post('/api/periods').send({ startDate: otherStart, endDate: otherStart, symptoms: ['Nausea'] }).expect(201);
    await otherUser.get(`/api/periods/${firstRecordId}`).expect(404);
    await otherUser.put(`/api/periods/${firstRecordId}`).send({ startDate: startOne, endDate: changedEnd }).expect(404);
    await otherUser.delete(`/api/periods/${firstRecordId}`).expect(404);

    const ownReport = await workingSession.get('/api/predictions/report/pdf').buffer(true).parse(pdfBufferParser).expect(200);
    assert.match(ownReport.headers['content-type'], /application\/pdf/);
    assert.equal(ownReport.body.subarray(0, 5).toString(), '%PDF-');
    const ownReportText = extractPdfText(ownReport.body);
    assert.ok(ownReportText.includes(reportDateString(startOne)));
    assert.ok(ownReportText.includes('Cycle summary'));
    assert.ok(ownReportText.includes('Recorded period history'));
    const otherReport = await otherUser.get('/api/predictions/report/pdf').buffer(true).parse(pdfBufferParser).expect(200);
    const otherReportText = extractPdfText(otherReport.body);
    assert.ok(otherReportText.includes(reportDateString(otherStart)));
    assert.equal(otherReportText.includes(reportDateString(startOne)), false, 'a report contains only the authenticated user records');

    await workingSession.delete(`/api/periods/${recordToDeleteId}`).expect(200);
    await workingSession.get(`/api/periods/${recordToDeleteId}`).expect(404);
  });

  await t.test('settings hide server-only values and validate updates', async () => {
    const response = await workingSession.get('/api/settings').expect(200);
    assert.equal(response.body.settings.reminderEnabled, true);
    assert.equal(response.body.settings.language, 'en');
    assert.equal(Object.hasOwn(response.body.settings, 'pushSubscriptions'), false);
    await workingSession.put('/api/settings').send({ reminderDaysBefore: 0 }).expect(400);
    await workingSession.put('/api/settings').send({ reminderEnabled: 'yes' }).expect(400);
    await workingSession.put('/api/settings').send({ language: 'fr' }).expect(400);
    const saved = await workingSession.put('/api/settings').send({
      language: 'hi',
      reminderDaysBefore: 5,
      chatbotHistoryEnabled: false,
      upcomingPeriodReminders: false,
      expectedPeriodReminders: false,
      latePeriodReminders: true,
      customReminders: [{ title: 'Water break', message: 'A reminder to pause.', date: daysFromToday(1), enabled: true }],
    }).expect(200);
    assert.equal(saved.body.settings.reminderDaysBefore, 5);
    assert.equal(saved.body.settings.language, 'hi');
    assert.equal(saved.body.settings.upcomingPeriodReminders, false);
    assert.equal(saved.body.settings.expectedPeriodReminders, false);
    assert.equal(saved.body.settings.customReminders.length, 1);
    assert.equal((await workingSession.get('/api/settings').expect(200)).body.settings.language, 'hi');
    await workingSession.post('/api/settings/push-subscription').send({ subscription: {} }).expect(400);
    const pushSubscription = { endpoint: 'https://fcm.googleapis.com/fcm/send/test-endpoint', keys: { p256dh: 'test-public-key', auth: 'test-auth-key' } };
    await workingSession.post('/api/settings/push-subscription').send({ subscription: pushSubscription }).expect(201);
    await workingSession.delete('/api/settings/push-subscription').send({ endpoint: pushSubscription.endpoint }).expect(200);
    await workingSession.put('/api/settings').send({ internalField: true }).expect(400);
    const pushKey = await workingSession.get('/api/settings/push-key');
    assert.ok([200, 503].includes(pushKey.status));
  });

  await t.test('scheduled reminders respect preferences, grace period, timezone, and deduplication', async () => {
    silentUserSession = request.agent(app);
    const silentRegistration = await silentUserSession.post('/api/auth/register').send({ name: 'No Reminder', email: emailFor('silent'), password: 'SilentSecure123' }).expect(201);
    silentUserId = silentRegistration.body.user.id;
    await silentUserSession.get('/api/predictions/report/pdf').expect(400);

    const today = new Date('2026-12-16T00:00:00.000Z');
    const atOffset = (offset) => addDays(today, offset);
    const completeRecord = (userId, offset) => ({
      userId,
      startDate: atOffset(offset),
      endDate: addDays(atOffset(offset), 4),
      duration: 5,
      symptoms: [],
    });
    await PeriodRecord.deleteMany({ userId: createdUserId });
    await PeriodRecord.create([completeRecord(createdUserId, -53), completeRecord(createdUserId, -25)]);
    await PeriodRecord.create([completeRecord(otherUserId, -59), completeRecord(otherUserId, -31)]);
    await PeriodRecord.create([completeRecord(silentUserId, -53), completeRecord(silentUserId, -25)]);
    await UserSettings.updateOne({ userId: createdUserId }, { reminderEnabled: true, reminderDaysBefore: 5, upcomingPeriodReminders: true, expectedPeriodReminders: true, latePeriodReminders: true, customReminders: [{ title: 'Test check-in', message: 'A private custom reminder.', date: today, enabled: true }] });
    await UserSettings.updateOne({ userId: otherUserId }, { reminderEnabled: true, reminderDaysBefore: 3, upcomingPeriodReminders: true, expectedPeriodReminders: false, latePeriodReminders: false });
    await UserSettings.updateOne({ userId: silentUserId }, { reminderEnabled: false, reminderDaysBefore: 3 });
    const priorGrace = process.env.REMINDER_GRACE_DAYS;
    process.env.REMINDER_GRACE_DAYS = '3';
    try {
      assert.equal(await runNotificationCheck(today), 2);
      const upcoming = await Notification.find({ userId: createdUserId, notificationType: 'upcoming-period' });
      const passed = await Notification.find({ userId: otherUserId, notificationType: 'prediction-passed' });
      const lateAtBoundary = await Notification.find({ userId: otherUserId, notificationType: 'period-late' });
      assert.equal(upcoming.length, 1);
      assert.equal(await Notification.countDocuments({ userId: createdUserId, notificationType: 'custom-reminder' }), 1);
      assert.equal(passed.length, 0);
      assert.equal(lateAtBoundary.length, 0, 'exactly the grace-period boundary is not late');
      assert.equal(await Notification.countDocuments({ userId: createdUserId, notificationType: 'prediction-passed' }), 0);
      assert.equal(await Notification.countDocuments({ userId: silentUserId }), 0);

      const dayAfter = addDays(today, 1);
      await UserSettings.updateOne({ userId: otherUserId }, { expectedPeriodReminders: true, latePeriodReminders: true });
      assert.equal(await runNotificationCheck(dayAfter), 2);
      assert.equal(await runNotificationCheck(dayAfter), 0, 'repeated checks do not duplicate any alert');
      assert.equal(await Notification.countDocuments({ userId: createdUserId, notificationType: 'upcoming-period' }), 1);
      assert.equal(await Notification.countDocuments({ userId: otherUserId, notificationType: 'prediction-passed' }), 1);
      assert.equal(await Notification.countDocuments({ userId: otherUserId, notificationType: 'period-late' }), 1);
      assert.equal(await Notification.countDocuments({ userId: silentUserId }), 0);
    } finally {
      if (priorGrace === undefined) delete process.env.REMINDER_GRACE_DAYS;
      else process.env.REMINDER_GRACE_DAYS = priorGrace;
    }
  });

  await t.test('notification list/read/delete and chat history/message behavior', async (chatTest) => {
    const notification = await Notification.create({ userId: createdUserId, title: 'Test reminder', message: 'A private reminder.', notificationType: 'upcoming-period', uniqueNotificationKey: `test:${process.pid}` });
    const listed = await workingSession.get('/api/notifications').expect(200);
    assert.ok(listed.body.notifications.some((item) => item._id === notification.id));
    const otherNotifications = await otherUser.get('/api/notifications').expect(200);
    assert.equal(otherNotifications.body.notifications.some((item) => item._id === notification.id), false);
    await otherUser.put(`/api/notifications/${notification.id}/read`).expect(404);
    await otherUser.delete(`/api/notifications/${notification.id}`).expect(404);
    await workingSession.put(`/api/notifications/${notification.id}/read`).expect(200);
    await workingSession.delete(`/api/notifications/${notification.id}`).expect(200);
    await workingSession.delete(`/api/notifications/${notification.id}`).expect(404);

    await workingSession.get('/api/chatbot/history').expect(200);
    await workingSession.post('/api/chatbot/message').send({ message: '  ' }).expect(400);
    process.env.AI_API_KEY = '';
    process.env.AI_MODEL = '';
    const notConfigured = await workingSession.post('/api/chatbot/message').send({ message: 'What can cause a late period?' }).expect(503);
    assert.match(notConfigured.body.message, /not configured/i);
    await workingSession.put('/api/settings').send({ chatbotHistoryEnabled: true }).expect(200);
    let providerStatus = 200;
    let providerRequest;
    const mockProvider = createServer(async (req, res) => {
      const chunks = [];
      for await (const chunk of req) chunks.push(chunk);
      providerRequest = JSON.parse(Buffer.concat(chunks).toString());
      res.writeHead(providerStatus, { 'content-type': 'application/json' });
      res.end(JSON.stringify(providerStatus === 200 ? { choices: [{ message: { content: 'A mock educational response for this test.' } }] } : { error: 'test provider error' }));
    });
    await new Promise((resolve) => mockProvider.listen(0, '127.0.0.1', resolve));
    chatTest.after(() => new Promise((resolve) => mockProvider.close(resolve)));
    process.env.AI_API_KEY = 'test-key-not-a-real-credential';
    process.env.AI_MODEL = 'test-model';
    process.env.AI_BASE_URL = `http://127.0.0.1:${mockProvider.address().port}/v1`;
    const answer = await workingSession.post('/api/chatbot/message').send({ message: 'What can cause a late period?' }).expect(200);
    assert.equal(answer.body.reply, 'A mock educational response for this test.');
    assert.equal(answer.body.historySaved, true);
    assert.deepEqual(providerRequest.messages.slice(1).map(({ role }) => role), ['user']);
    await workingSession.post('/api/chatbot/message').send({ message: 'Can you explain that further?' }).expect(200);
    assert.deepEqual(providerRequest.messages.slice(1).map(({ role }) => role), ['user', 'assistant', 'user']);
    const savedHistory = await workingSession.get('/api/chatbot/history').expect(200);
    assert.equal(savedHistory.body.messages.length, 4);
    providerStatus = 401;
    const invalidProviderKey = await workingSession.post('/api/chatbot/message').send({ message: 'Test invalid provider credentials.' }).expect(503);
    assert.match(invalidProviderKey.body.message, /provider rejected/i);
    assert.equal(invalidProviderKey.body.message.includes('test provider error'), false);
    providerStatus = 429;
    const rateLimited = await workingSession.post('/api/chatbot/message').send({ message: 'A provider rate-limit test.' }).expect(429);
    assert.match(rateLimited.body.message, /rate limit|usage quota/i);
    providerStatus = 500;
    await workingSession.post('/api/chatbot/message').send({ message: 'A provider failure test.' }).expect(502);
    await workingSession.delete('/api/chatbot/history').expect(200);
    assert.equal(await ChatHistory.countDocuments({ userId: createdUserId }), 0);
    await workingSession.put('/api/settings').send({ chatbotHistoryEnabled: false }).expect(200);
    assert.equal(await ChatHistory.countDocuments({ userId: createdUserId }), 0);
    providerStatus = 200;
    const noHistory = await workingSession.post('/api/chatbot/message').send({ message: 'Please do not save this.' }).expect(200);
    assert.equal(noHistory.body.historySaved, false);
    assert.equal(await ChatHistory.countDocuments({ userId: createdUserId }), 0);
  });

  await t.test('account deletion verifies password and removes owned data', async () => {
    await workingSession.delete('/api/account').send({ password: 'WrongPassword123' }).expect(401);
    await workingSession.delete('/api/account').send({ password: 'SecurePass123' }).expect(200);
    assert.equal(await User.exists({ _id: createdUserId }), null);
    assert.equal(await PeriodRecord.countDocuments({ userId: createdUserId }), 0);
    assert.equal(await Notification.countDocuments({ userId: createdUserId }), 0);
    assert.equal(await UserSettings.countDocuments({ userId: createdUserId }), 0);
    assert.equal(await workingSession.get('/api/auth/me').then((response) => response.status), 401);

    await otherUser.delete('/api/account').send({ password: 'OtherSecure123' }).expect(200);
    assert.equal(await User.exists({ _id: otherUserId }), null);
    await silentUserSession.delete('/api/account').send({ password: 'SilentSecure123' }).expect(200);
    assert.equal(await User.exists({ _id: silentUserId }), null);
  });
});
