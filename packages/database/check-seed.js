const { PrismaClient } = require('@prisma/client');
const { PrismaMariaDb } = require('@prisma/adapter-mariadb');
const mysql = require('mysql2/promise');

async function check() {
  const connection = await mysql.createConnection({
    host: '127.0.0.1', port: 3306, user: 'root', password: '', database: 'usc'
  });
  const adapter = new PrismaMariaDb(connection);
  const prisma = new PrismaClient({ adapter });
  
  const sectors = await prisma.sectorTemplate.findMany({ select: { key: true, name: true } });
  console.log('Sector Templates:', sectors.length);
  sectors.forEach(s => console.log(' -', s.key, ':', s.name));
  
  const forms = await prisma.dynamicFormSchema.findMany({ select: { key: true, name: true } });
  console.log('Dynamic Form Schemas:', forms.length);
  forms.forEach(f => console.log(' -', f.key, ':', f.name));
  
  await prisma.$disconnect();
  await connection.end();
}
check().catch(e => console.error(e));