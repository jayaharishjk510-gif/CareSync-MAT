import { test, describe, before, after } from 'node:test';
import assert from 'node:assert';
import request from 'supertest';
import app from '../src/app.js';
import { connectDB, disconnectDB } from '../src/config/db.js';
import { User } from '../src/models/User.js';
import { Medication } from '../src/models/Medication.js';
import { MedicationSchedule } from '../src/models/MedicationSchedule.js';
import { DoseLog } from '../src/models/DoseLog.js';
import { CaregiverRelationship } from '../src/models/CaregiverRelationship.js';
import { NotificationLog } from '../src/models/NotificationLog.js';
import { generateDosesForPatient } from '../src/services/doseGenerationService.js';
import { notifyCaregiversForMissedDose } from '../src/services/notificationService.js';

describe('CareSync API & Adherence Engine Test Suite', () => {
  let patientToken;
  let patientId;
  let caregiverToken;
  let caregiverId;
  let medId;
  let scheduleId;
  let doseId;
  let relationshipId;

  before(async () => {
    process.env.USE_MEMORY_DB = 'true';
    process.env.NODE_ENV = 'test';
    await connectDB();
  });

  after(async () => {
    await disconnectDB();
  });

  // 1. AUTHENTICATION & RBAC TESTS
  test('1. Registration: Should successfully register a new patient', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({
        name: 'Alice Patient',
        email: 'alice.test@example.com',
        password: 'Password123!',
        role: 'patient',
        timeZone: 'UTC'
      });

    assert.strictEqual(res.status, 201);
    assert.strictEqual(res.body.success, true);
    assert.ok(res.body.data.token);
    assert.strictEqual(res.body.data.user.role, 'patient');

    patientToken = res.body.data.token;
    patientId = res.body.data.user.id;
  });

  test('2. Registration: Should reject duplicate email', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({
        name: 'Alice Duplicate',
        email: 'alice.test@example.com',
        password: 'Password123!',
        role: 'patient'
      });

    assert.strictEqual(res.status, 409);
    assert.strictEqual(res.body.success, false);
  });

  test('3. Caregiver Registration & Login', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({
        name: 'Bob Caregiver',
        email: 'bob.caregiver@example.com',
        password: 'Password123!',
        role: 'caregiver'
      });

    assert.strictEqual(res.status, 201);
    assert.strictEqual(res.body.data.user.role, 'caregiver');

    caregiverToken = res.body.data.token;
    caregiverId = res.body.data.user.id;

    // Login test
    const loginRes = await request(app)
      .post('/api/auth/login')
      .send({
        email: 'bob.caregiver@example.com',
        password: 'Password123!'
      });

    assert.strictEqual(loginRes.status, 200);
    assert.ok(loginRes.body.data.token);
  });

  test('4. Security: Prevent unauthorized access without token', async () => {
    const res = await request(app).get('/api/medications');
    assert.strictEqual(res.status, 401);
  });

  // 2. MODULE 1 — MEDICATION & SCHEDULE TESTS
  test('5. Medication CRUD: Patient creates medication with initial stock', async () => {
    const res = await request(app)
      .post('/api/medications')
      .set('Authorization', `Bearer ${patientToken}`)
      .send({
        name: 'Amoxicillin',
        dosageAmount: 250,
        dosageUnit: 'mg',
        form: 'capsule',
        instructions: 'Take 1 with water',
        startDate: new Date().toISOString(),
        stock: {
          currentQuantity: 20,
          quantityPerDose: 1,
          lowStockThreshold: 5
        }
      });

    assert.strictEqual(res.status, 201);
    assert.strictEqual(res.body.data.name, 'Amoxicillin');
    assert.strictEqual(res.body.data.stock.currentQuantity, 20);
    medId = res.body.data._id;
  });

  test('6. RBAC: Caregiver cannot create medication for patient', async () => {
    const res = await request(app)
      .post('/api/medications')
      .set('Authorization', `Bearer ${caregiverToken}`)
      .send({
        name: 'Ibuprofen',
        dosageAmount: 200,
        dosageUnit: 'mg',
        form: 'tablet',
        startDate: new Date().toISOString()
      });

    assert.strictEqual(res.status, 403);
  });

  test('7. Schedule Creation: Creates schedule and generates future doses', async () => {
    const res = await request(app)
      .post('/api/schedules')
      .set('Authorization', `Bearer ${patientToken}`)
      .send({
        medicationId: medId,
        timesOfDay: ['09:00', '21:00'],
        daysOfWeek: [0, 1, 2, 3, 4, 5, 6],
        startDate: new Date().toISOString(),
        gracePeriodMinutes: 60,
        dosageInstructions: 'Take after meals'
      });

    assert.strictEqual(res.status, 201);
    scheduleId = res.body.data._id;
  });

  // 3. MODULE 2 — DOSE ADHERENCE & STOCK DEDUCTION TESTS
  test('8. Dose Generation & Idempotency: Duplicate dose creation prevented', async () => {
    // Schedule creation already generated doses. Re-running should produce 0 duplicates.
    const rerunGen = await generateDosesForPatient(patientId);
    assert.strictEqual(rerunGen.generated, 0);
    assert.ok(rerunGen.existing > 0);
  });

  test('9. Today Doses: Fetches today doses and confirms summary', async () => {
    const res = await request(app)
      .get('/api/doses/today')
      .set('Authorization', `Bearer ${patientToken}`);

    assert.strictEqual(res.status, 200);
    assert.ok(Array.isArray(res.body.data.doses));
    assert.ok(res.body.data.summary.total >= 0);

    if (res.body.data.doses.length > 0) {
      doseId = res.body.data.doses[0]._id;
    } else {
      // Create manual dose for today if needed
      const manualDose = await DoseLog.create({
        patientId,
        medicationId: medId,
        scheduleId,
        scheduledTime: new Date(),
        status: 'pending'
      });
      doseId = manualDose._id;
    }
  });

  test('10. Dose Confirmation: Mark dose as taken and deduct stock idempotently', async () => {
    const medBefore = await Medication.findById(medId);
    const initialQty = medBefore.stock.currentQuantity;

    const res = await request(app)
      .post(`/api/doses/${doseId}/take`)
      .set('Authorization', `Bearer ${patientToken}`)
      .send({ notes: 'Taken with breakfast' });

    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.body.data.status, 'taken');

    // Verify stock deducted
    const medAfter = await Medication.findById(medId);
    assert.strictEqual(medAfter.stock.currentQuantity, initialQty - 1);

    // Second call: idempotent check (should NOT deduct stock twice)
    const secondRes = await request(app)
      .post(`/api/doses/${doseId}/take`)
      .set('Authorization', `Bearer ${patientToken}`);

    assert.strictEqual(secondRes.status, 200);
    const medAfterSecond = await Medication.findById(medId);
    assert.strictEqual(medAfterSecond.stock.currentQuantity, initialQty - 1);
  });

  // 4. MODULE 3 — CAREGIVER COORDINATION, CONSENT & NOTIFICATION TESTS
  test('11. Caregiver Invitation: Patient invites caregiver', async () => {
    const res = await request(app)
      .post('/api/caregivers/invite')
      .set('Authorization', `Bearer ${patientToken}`)
      .send({ email: 'bob.caregiver@example.com' });

    assert.strictEqual(res.status, 201);
    relationshipId = res.body.data._id;
  });

  test('12. Caregiver Acceptance: Caregiver accepts patient invitation', async () => {
    const res = await request(app)
      .post(`/api/caregivers/invitations/${relationshipId}/respond`)
      .set('Authorization', `Bearer ${caregiverToken}`)
      .send({ action: 'accept' });

    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.body.data.status, 'accepted');
  });

  test('13. Authorized Access: Caregiver can now view patient doses with consent', async () => {
    const res = await request(app)
      .get(`/api/doses/today?patientId=${patientId}`)
      .set('Authorization', `Bearer ${caregiverToken}`);

    assert.strictEqual(res.status, 200);
    assert.ok(Array.isArray(res.body.data.doses));
  });

  test('14. Consent Revocation: Patient revokes consent, caregiver access blocked', async () => {
    // Revoke consent
    const revokeRes = await request(app)
      .put(`/api/caregivers/linked/${relationshipId}/consent`)
      .set('Authorization', `Bearer ${patientToken}`)
      .send({ patientConsentGranted: false });

    assert.strictEqual(revokeRes.status, 200);
    assert.strictEqual(revokeRes.body.data.patientConsentGranted, false);

    // Caregiver attempts to access
    const accessRes = await request(app)
      .get(`/api/doses/today?patientId=${patientId}`)
      .set('Authorization', `Bearer ${caregiverToken}`);

    assert.strictEqual(accessRes.status, 403);

    // Re-grant consent for subsequent notification tests
    await request(app)
      .put(`/api/caregivers/linked/${relationshipId}/consent`)
      .set('Authorization', `Bearer ${patientToken}`)
      .send({ patientConsentGranted: true });
  });

  test('15. Notification Deduplication: Missed dose alerts are deduplicated', async () => {
    // Create an overdue missed dose
    const missedDose = await DoseLog.create({
      patientId,
      medicationId: medId,
      scheduleId,
      scheduledTime: new Date(Date.now() - 2 * 60 * 60 * 1000), // 2 hours ago
      status: 'missed',
      caregiverNotified: false
    });

    // Notify caregivers
    const notifyRes1 = await notifyCaregiversForMissedDose(missedDose);
    assert.strictEqual(notifyRes1.success, true);
    assert.strictEqual(notifyRes1.notifiedCount, 1);

    // Run again for same missed dose -> should not send duplicates
    const notifyRes2 = await notifyCaregiversForMissedDose(missedDose);
    assert.strictEqual(notifyRes2.notifiedCount, 0);

    // Verify NotificationLog count for this dose
    const logs = await NotificationLog.find({ doseId: missedDose._id, type: 'missed_dose' });
    // In-app + simulated email = 2 records for the single event, none duplicated on rerun
    assert.strictEqual(logs.length, 2);
  });

  test('16. Stock Management & Refill: Patient adds refill successfully', async () => {
    const res = await request(app)
      .post('/api/stock/refill')
      .set('Authorization', `Bearer ${patientToken}`)
      .send({
        medicationId: medId,
        quantityAdded: 30,
        notes: 'Monthly pharmacy refill'
      });

    assert.strictEqual(res.status, 201);
    assert.strictEqual(res.body.data.refill.quantityAdded, 30);
  });

  test('17. Adherence Reporting: Returns calculated rate and chart data', async () => {
    const res = await request(app)
      .get('/api/adherence/stats?days=7')
      .set('Authorization', `Bearer ${patientToken}`);

    assert.strictEqual(res.status, 200);
    assert.ok(typeof res.body.data.summary.adherenceRate === 'number');
    assert.ok(Array.isArray(res.body.data.chartData));
  });
});
