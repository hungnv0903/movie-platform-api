import 'dotenv/config';
import mongoose from 'mongoose';
import { getRequiredEnv } from '../config/env.js';

const mongoUri = getRequiredEnv('MONGODB_URI');

const roles = [
  {
    name: 'user',
    permissions: ['movie:read', 'category:read', 'country:read', 'actor:read', 'comment:read', 'comment:create'],
  },
  {
    name: 'admin',
    permissions: [
      'movie:read', 'movie:create', 'movie:update', 'movie:delete', 'movie:manage',
      'category:read', 'category:create', 'category:update', 'category:delete',
      'country:read', 'country:create', 'country:update', 'country:delete',
      'actor:read', 'actor:create', 'actor:update', 'actor:delete',
      'crawler:trigger', 'crawler:history', 'crawler:manage',
      'user:read', 'user:create', 'user:update', 'user:delete', 'user:manage',
      'comment:read', 'comment:create', 'comment:delete', 'comment:manage',
      'report:read', 'report:update', 'report:delete',
      'cache:read', 'cache:delete', 'cache:flush',
      'role:read', 'role:create', 'role:update', 'role:delete',
    ],
  },
];

async function seedRolesAndPermissions() {
  await mongoose.connect(mongoUri);
  const RoleModel = mongoose.model('Role', new mongoose.Schema({
    name: { type: String, required: true, unique: true },
    is_active: { type: Boolean, default: true },
    permissions: { type: [String], default: [] },
  }));

  for (const r of roles) {
    const existing = await RoleModel.findOne({ name: r.name }).exec();
    if (existing) {
      existing.permissions = r.permissions;
      await existing.save();
      console.log('Role updated:', r.name);
    } else {
      await RoleModel.create({ name: r.name, permissions: r.permissions });
      console.log('Role created:', r.name);
    }
  }

  console.log('Roles and permissions seeded successfully');
}

seedRolesAndPermissions()
  .catch((e) => { console.error('Seed error:', e); process.exitCode = 1; })
  .finally(async () => { await mongoose.disconnect(); });
