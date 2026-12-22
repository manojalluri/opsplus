/**
 * Fills an empty database with demo data.
 * Run "npm run seed". Use "npm run seed -- --reset" to wipe and reload.
 */
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { connectDatabase } from './config/db.js';
import { env } from './config/env.js';
import { Counter } from './models/Counter.js';
import { Incident } from './models/Incident.js';
import { Service } from './models/Service.js';
import { User } from './models/User.js';

const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
const ago = (ms) => new Date(Date.now() - ms);

const DEMO_PASSWORD = 'Demo1234';

async function seed() {
  await connectDatabase(env.mongoUri);

  if (process.argv.includes('--reset')) {
    await Promise.all([User, Service, Incident, Counter].map((model) => model.deleteMany({})));
  } else if (await User.exists({})) {
    console.log('The database already has data. Use "npm run seed -- --reset" to replace it.');
    return;
  }
  await Promise.all([User, Service, Incident].map((model) => model.init()));

  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 12);
  const [asha, ravi, meera] = await User.create([
    { name: 'Asha Rao', email: 'admin@opspulse.demo', passwordHash, role: 'admin' },
    { name: 'Ravi Kumar', email: 'ravi@opspulse.demo', passwordHash },
    { name: 'Meera Nair', email: 'meera@opspulse.demo', passwordHash },
  ]);

  const [api, pay, auth, notify, ci] = await Service.create([
    {
      name: 'Public API',
      ownerTeam: 'Platform',
      description: 'REST API used by customers and the web app',
    },
    { name: 'Payments', ownerTeam: 'Billing', description: 'Checkout, invoices and refunds' },
    { name: 'Authentication', ownerTeam: 'Platform', description: 'Sign-in, sessions and tokens' },
    { name: 'Notifications', ownerTeam: 'Growth', description: 'Email and push delivery' },
    { name: 'CI/CD Pipeline', ownerTeam: 'DevOps', description: 'Builds, tests and deployments' },
  ]);

  // [service, severity, status, started (ms ago), ack (min), resolve (min), owner, title, description, cause, fix]
  const rows = [
    [
      auth,
      'SEV2',
      'resolved',
      26 * DAY,
      6,
      74,
      ravi,
      'Login failures after certificate rotation',
      'About one in five sign-ins failed with a TLS error.',
      'One node kept the old certificate after rotation.',
      'Reloaded the node and added a certificate check to the rollout.',
    ],
    [
      ci,
      'SEV3',
      'resolved',
      21 * DAY,
      18,
      190,
      meera,
      'Build queue backed up',
      'Builds waited more than 30 minutes before starting.',
      'Two runners ran out of disk space.',
      'Cleared old images and scheduled a nightly cleanup.',
    ],
    [
      pay,
      'SEV1',
      'resolved',
      17 * DAY,
      3,
      96,
      asha,
      'Checkout returning 502 errors',
      'Customers could not complete payments.',
      'Connection pool exhausted by a slow report query.',
      'Moved reports to a read replica and capped query time.',
    ],
    [
      notify,
      'SEV3',
      'resolved',
      12 * DAY,
      25,
      130,
      ravi,
      'Password reset emails delayed',
      'Reset emails arrived 10 to 20 minutes late.',
      'Email provider throttled a bulk campaign.',
      'Split transactional and marketing queues.',
    ],
    [
      api,
      'SEV2',
      'resolved',
      8 * DAY,
      4,
      52,
      meera,
      'High latency on search endpoint',
      'p95 latency rose from 200 ms to 4 s.',
      'A new filter was added without a matching index.',
      'Added a compound index.',
    ],
    [
      ci,
      'SEV2',
      'resolved',
      4 * DAY,
      9,
      41,
      ravi,
      'Production deploys failing',
      'Every deploy stopped at the image push step.',
      'Registry token had expired.',
      'Rotated the token and added an expiry alert.',
    ],
    [
      api,
      'SEV3',
      'monitoring',
      5 * HOUR,
      12,
      null,
      meera,
      'Intermittent 429 errors for one customer',
      'A large customer is hitting rate limits during their nightly sync.',
    ],
    [
      pay,
      'SEV2',
      'identified',
      95 * MINUTE,
      5,
      null,
      asha,
      'Refunds stuck in pending',
      'Refund requests are accepted but never complete.',
    ],
    [
      notify,
      'SEV1',
      'investigating',
      14 * MINUTE,
      null,
      null,
      null,
      'Push notifications not being delivered',
      'Delivery rate dropped to zero for Android and iOS.',
    ],
  ];

  let number = 0;
  for (const [
    service,
    severity,
    status,
    age,
    ack,
    resolve,
    owner,
    title,
    description,
    rootCause,
    resolution,
  ] of rows) {
    const startedAt = ago(age);
    const at = (minutes) => new Date(startedAt.getTime() + minutes * MINUTE);
    const author = (owner ?? asha)._id;
    const timeline = [
      { type: 'created', message: `Incident declared as ${severity}`, author, at: startedAt },
    ];
    if (ack !== null)
      timeline.push({ type: 'update', message: 'Acknowledged', author, at: at(ack) });
    if (status !== 'investigating') {
      timeline.push({
        type: 'status',
        message: `Status changed from investigating to ${status}`,
        author,
        at: at(resolve ?? ack + 10),
      });
    }

    await Incident.create({
      number: ++number,
      title,
      description,
      service: service._id,
      severity,
      status,
      assignee: owner?._id ?? null,
      createdBy: author,
      startedAt,
      acknowledgedAt: ack === null ? null : at(ack),
      resolvedAt: resolve === null ? null : at(resolve),
      rootCause,
      resolution,
      timeline,
    });
  }
  await Counter.create({ _id: 'incident', value: number });

  console.log(`Demo data loaded. Sign in with admin@opspulse.demo / ${DEMO_PASSWORD}`);
}

try {
  await seed();
} catch (error) {
  console.error(`Seeding failed: ${error.message}`);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
