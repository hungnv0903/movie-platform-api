import 'dotenv/config';
import mongoose from 'mongoose';
import * as bcrypt from 'bcrypt';
import { getRequiredEnv } from '../config/env.js';
import { UserSchema } from '../schemas/user.schema.js';

const mongoUri = getRequiredEnv('MONGODB_URI');

const adminUser = {
  username: getRequiredEnv('ADMIN_USERNAME'),
  email: getRequiredEnv('ADMIN_EMAIL'),
  password: getRequiredEnv('ADMIN_PASSWORD'),
  role: getRequiredEnv('ADMIN_ROLE'),
};

async function seedAdmin() {
  await mongoose.connect(mongoUri);

  const UserModel = mongoose.model('User', UserSchema);
  const hashedPassword = await bcrypt.hash(adminUser.password, 10);

  const existingAdmin = await UserModel.findOne({
    $or: [{ username: adminUser.username }, { email: adminUser.email }],
  });

  if (existingAdmin) {
    existingAdmin.set({
      username: adminUser.username,
      email: adminUser.email,
      password: hashedPassword,
      role: adminUser.role,
    });
    await existingAdmin.save();
    console.log('Admin account updated:', adminUser.email);
    return;
  }

  await UserModel.create({
    username: adminUser.username,
    email: adminUser.email,
    password: hashedPassword,
    role: adminUser.role,
  });

  console.log('Admin account created:', adminUser.email);
}

seedAdmin()
  .catch((error) => {
    console.error('Failed to seed admin account:', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await mongoose.disconnect();
  });
