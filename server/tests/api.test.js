import assert from 'node:assert/strict';
import { after, before, describe, test } from 'node:test';
import { startTestApp } from './helpers.js';

let api;
let stop;
let admin;
let engineer;
let serviceId;
let incidentId;

const as = (user) => ({ Authorization: `Bearer ${user.token}` });

before(async () => {
  ({ api, stop } = await startTestApp());
});

after(() => stop?.());

describe('authentication', () => {
  test('the first account is an admin and later ones are engineers', async () => {
    const first = await api
      .post('/api/auth/register')
      .send({ name: 'Admin', email: 'Admin@Test.io', password: 'Passw0rd' })
      .expect(201);
    const second = await api
      .post('/api/auth/register')
      .send({ name: 'Eng', email: 'eng@test.io', password: 'Passw0rd' })
      .expect(201);

    admin = first.body;
    engineer = second.body;
    assert.equal(admin.user.role, 'admin');
    assert.equal(admin.user.email, 'admin@test.io');
    assert.equal(engineer.user.role, 'engineer');
    assert.equal(admin.user.passwordHash, undefined);
  });

  test('rejects duplicate emails, weak passwords and extra fields', async () => {
    const body = { name: 'Eng', email: 'eng@test.io', password: 'Passw0rd' };
    await api.post('/api/auth/register').send(body).expect(409);
    await api
      .post('/api/auth/register')
      .send({ ...body, email: 'a@b.io', password: 'short' })
      .expect(400);
    await api
      .post('/api/auth/register')
      .send({ ...body, email: 'c@d.io', role: 'admin' })
      .expect(400);
  });

  test('login checks the password and blocks query injection', async () => {
    await api
      .post('/api/auth/login')
      .send({ email: 'eng@test.io', password: 'Passw0rd' })
      .expect(200);
    await api.post('/api/auth/login').send({ email: 'eng@test.io', password: 'wrong' }).expect(401);
    await api
      .post('/api/auth/login')
      .send({ email: { $ne: null }, password: 'x' })
      .expect(400);
  });

  test('protected routes need a valid token', async () => {
    await api.get('/api/incidents').expect(401);
    await api.get('/api/incidents').set({ Authorization: 'Bearer nonsense' }).expect(401);
  });
});

describe('services', () => {
  const body = { name: 'Payments', ownerTeam: 'Billing' };

  test('only an admin can create a service', async () => {
    await api.post('/api/services').set(as(engineer)).send(body).expect(403);
    const res = await api.post('/api/services').set(as(admin)).send(body).expect(201);
    serviceId = res.body.service._id;
  });

  test('service names are unique', async () => {
    await api.post('/api/services').set(as(admin)).send(body).expect(409);
  });

  test('only an admin can update a service and names stay unique', async () => {
    const created = await api
      .post('/api/services')
      .set(as(admin))
      .send({ name: 'Auth', ownerTeam: 'Core' })
      .expect(201);
    const id = created.body.service._id;

    await api
      .put(`/api/services/${id}`)
      .set(as(engineer))
      .send({ name: 'Auth v2', ownerTeam: 'Platform' })
      .expect(403);

    const updated = await api
      .put(`/api/services/${id}`)
      .set(as(admin))
      .send({ name: 'Auth v2', ownerTeam: 'Platform', description: 'SSO and JWT' })
      .expect(200);
    assert.equal(updated.body.service.name, 'Auth v2');
    assert.equal(updated.body.service.ownerTeam, 'Platform');

    await api.put(`/api/services/${id}`).set(as(admin)).send(body).expect(409);
    await api.delete(`/api/services/${id}`).set(as(admin)).expect(204);
  });
});

describe('user roles', () => {
  test('only an admin can change roles and the last admin cannot be demoted', async () => {
    await api
      .patch(`/api/users/${engineer.user._id}/role`)
      .set(as(engineer))
      .send({ role: 'admin' })
      .expect(403);

    await api
      .patch(`/api/users/${admin.user._id}/role`)
      .set(as(admin))
      .send({ role: 'engineer' })
      .expect(409);

    await api
      .patch(`/api/users/${engineer.user._id}/role`)
      .set(as(admin))
      .send({ role: 'superadmin' })
      .expect(400);

    await api.patch('/api/users/not-an-id/role').set(as(admin)).send({ role: 'admin' }).expect(400);

    await api
      .patch('/api/users/000000000000000000000000/role')
      .set(as(admin))
      .send({ role: 'admin' })
      .expect(404);

    const promoted = await api
      .patch(`/api/users/${engineer.user._id}/role`)
      .set(as(admin))
      .send({ role: 'admin' })
      .expect(200);
    assert.equal(promoted.body.user.role, 'admin');

    const demoted = await api
      .patch(`/api/users/${engineer.user._id}/role`)
      .set(as(admin))
      .send({ role: 'engineer' })
      .expect(200);
    assert.equal(demoted.body.user.role, 'engineer');
  });
});

describe('incident workflow', () => {
  test('creates a numbered incident with a timeline', async () => {
    const res = await api
      .post('/api/incidents')
      .set(as(engineer))
      .send({
        title: 'Checkout is down',
        description: 'All payments are failing',
        service: serviceId,
        severity: 'SEV1',
      })
      .expect(201);

    incidentId = res.body.incident._id;
    assert.equal(res.body.incident.number, 1);
    assert.equal(res.body.incident.status, 'investigating');
    assert.equal(res.body.incident.timeline.length, 1);
  });

  test('validates incident input', async () => {
    const res = await api.post('/api/incidents').set(as(engineer)).send({ title: 'x' }).expect(400);
    assert.ok(res.body.details.some((detail) => detail.field === 'service'));
    await api.get('/api/incidents/not-an-id').set(as(engineer)).expect(400);
    await api.get('/api/incidents/000000000000000000000000').set(as(engineer)).expect(404);
  });

  test('acknowledging assigns the responder, once', async () => {
    const res = await api
      .post(`/api/incidents/${incidentId}/acknowledge`)
      .set(as(engineer))
      .expect(200);
    assert.equal(res.body.incident.assignee.name, 'Eng');
    await api.post(`/api/incidents/${incidentId}/acknowledge`).set(as(admin)).expect(409);
  });

  test('records notes and severity changes', async () => {
    await api
      .post(`/api/incidents/${incidentId}/notes`)
      .set(as(admin))
      .send({ message: 'Checking logs' })
      .expect(201);
    const res = await api
      .patch(`/api/incidents/${incidentId}`)
      .set(as(admin))
      .send({ severity: 'SEV2' })
      .expect(200);
    assert.match(res.body.incident.timeline.at(-1).message, /SEV1 to SEV2/);
  });

  test('a service with incidents cannot be deleted', async () => {
    await api.delete(`/api/services/${serviceId}`).set(as(admin)).expect(409);
  });

  test('resolving needs a root cause and a fix', async () => {
    const url = `/api/incidents/${incidentId}/status`;
    await api.post(url).set(as(engineer)).send({ status: 'resolved' }).expect(400);
    const res = await api
      .post(url)
      .set(as(engineer))
      .send({ status: 'resolved', rootCause: 'Bad deploy', resolution: 'Rolled back' })
      .expect(200);
    assert.ok(res.body.incident.resolvedAt);
  });

  test('a resolved incident can only be reopened', async () => {
    const url = `/api/incidents/${incidentId}/status`;
    await api.post(url).set(as(engineer)).send({ status: 'monitoring' }).expect(409);
    const res = await api.post(url).set(as(engineer)).send({ status: 'investigating' }).expect(200);
    assert.equal(res.body.incident.resolvedAt, null);
  });

  test('reopening updates dashboard counts and allows re-resolving', async () => {
    const url = `/api/incidents/${incidentId}/status`;
    await api
      .post(url)
      .set(as(engineer))
      .send({ status: 'resolved', rootCause: 'Bad deploy', resolution: 'Rolled back' })
      .expect(200);

    const closedDash = await api.get('/api/dashboard').set(as(engineer)).expect(200);
    assert.equal(closedDash.body.summary.open, 0);

    const reopened = await api
      .post(url)
      .set(as(engineer))
      .send({ status: 'investigating' })
      .expect(200);
    assert.equal(reopened.body.incident.resolvedAt, null);

    const openDash = await api.get('/api/dashboard').set(as(engineer)).expect(200);
    assert.equal(openDash.body.summary.open, 1);
  });

  test('filters, searches and paginates', async () => {
    const list = (query) => api.get('/api/incidents').query(query).set(as(engineer)).expect(200);
    assert.equal((await list({ status: 'open' })).body.total, 1);
    assert.equal((await list({ search: 'INC-1' })).body.total, 1);
    assert.equal((await list({ search: 'checkout' })).body.total, 1);
    assert.equal((await list({ search: '(.*' })).body.total, 0);
    assert.equal((await list({ severity: 'SEV3' })).body.total, 0);
  });

  test('the dashboard reflects the open incident', async () => {
    const res = await api.get('/api/dashboard').set(as(engineer)).expect(200);
    assert.equal(res.body.summary.open, 1);
    assert.equal(res.body.services[0].openSeverity, 'SEV2');
    assert.equal(res.body.services[0].days.length, 30);
  });

  test('only an admin can delete an incident', async () => {
    await api.delete(`/api/incidents/${incidentId}`).set(as(engineer)).expect(403);
    await api.delete(`/api/incidents/${incidentId}`).set(as(admin)).expect(204);
  });

  test('paginates across multiple pages and exports filtered CSV safely', async () => {
    const payloads = [
      {
        title: 'Latency spike on EU cluster',
        description: 'Response times exceeded 2s threshold',
        service: serviceId,
        severity: 'SEV2',
      },
      {
        title: 'Queue backlog growing slowly',
        description: 'Background jobs delayed by 10 minutes',
        service: serviceId,
        severity: 'SEV3',
      },
      {
        title: '=1+1 formula, "quoted"',
        description: 'Title intentionally triggers CSV escaping',
        service: serviceId,
        severity: 'SEV3',
      },
    ];
    const createdIds = [];
    for (const payload of payloads) {
      const res = await api.post('/api/incidents').set(as(engineer)).send(payload).expect(201);
      createdIds.push(res.body.incident._id);
    }

    const page1 = await api
      .get('/api/incidents')
      .query({ limit: 2, page: 1 })
      .set(as(engineer))
      .expect(200);
    const page2 = await api
      .get('/api/incidents')
      .query({ limit: 2, page: 2 })
      .set(as(engineer))
      .expect(200);

    assert.equal(page1.body.total, 3);
    assert.equal(page1.body.pages, 2);
    assert.equal(page1.body.incidents.length, 2);
    assert.equal(page2.body.incidents.length, 1);
    const ids = [...page1.body.incidents, ...page2.body.incidents].map((item) => item._id);
    assert.equal(new Set(ids).size, 3);

    await api.get('/api/incidents/export').expect(401);
    const csvRes = await api
      .get('/api/incidents/export')
      .query({ severity: 'SEV3' })
      .set(as(engineer))
      .expect(200);
    assert.match(csvRes.headers['content-type'], /text\/csv/);
    assert.match(csvRes.headers['content-disposition'], /attachment; filename="incidents\.csv"/);
    assert.match(csvRes.text, /^Number,Title,Service,Severity,Status,Assignee,/);
    assert.match(csvRes.text, /"'=1\+1 formula, ""quoted"""/);
    assert.match(csvRes.text, /Queue backlog growing slowly/);
    assert.doesNotMatch(csvRes.text, /Latency spike on EU cluster/);

    for (const id of createdIds) {
      await api.delete(`/api/incidents/${id}`).set(as(admin)).expect(204);
    }
  });

  test('unknown API routes return JSON 404', async () => {
    const res = await api.get('/api/nope').set(as(engineer)).expect(404);
    assert.match(res.body.error, /No route/);
  });
});
