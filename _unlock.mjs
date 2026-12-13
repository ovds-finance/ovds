import { PrismaClient } from '@prisma/client';
const prisma = new PrismaClient();
try {
  const users = await prisma.user.findMany({ select: { id: true, email: true, username: true, role: true, lockedUntil: true, failedLoginAttempts: true } });
  console.log(JSON.stringify(users, null, 2));
  await prisma.user.updateMany({ data: { lockedUntil: null, failedLoginAttempts: 0 } });
  console.log('All users unlocked');
} finally {
  await prisma.$disconnect();
}
