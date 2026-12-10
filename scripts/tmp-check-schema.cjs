const fs = require('fs');
const schema = fs.readFileSync('packages/database/prisma/schema.prisma', 'utf8');

// Find all model names
const modelRe = /^model\s+(\w+)\s*\{/gm;
const models = {};
let m;
while ((m = modelRe.exec(schema))) {
  models[m[1]] = (models[m[1]] || 0) + 1;
}
const dupModels = Object.entries(models).filter(([,c]) => c > 1);
if (dupModels.length) {
  console.log('DUPLICATE MODELS:', dupModels.map(([k,c]) => `${k}(${c})`).join(', '));
} else {
  console.log('No duplicate models found.');
}

// Find all enum names
const enumRe = /^enum\s+(\w+)\s*\{/gm;
const enums = {};
while ((m = enumRe.exec(schema))) {
  enums[m[1]] = (enums[m[1]] || 0) + 1;
}
const dupEnums = Object.entries(enums).filter(([,c]) => c > 1);
if (dupEnums.length) {
  console.log('DUPLICATE ENUMS:', dupEnums.map(([k,c]) => `${k}(${c})`).join(', '));
} else {
  console.log('No duplicate enums found.');
}

// Find all @@map values
const mapRe = /@@map\("([^"]+)"\)/g;
const maps = {};
while ((m = mapRe.exec(schema))) {
  maps[m[1]] = (maps[m[1]] || 0) + 1;
}
const dupMaps = Object.entries(maps).filter(([,c]) => c > 1);
if (dupMaps.length) {
  console.log('DUPLICATE @@map:', dupMaps.map(([k,c]) => `${k}(${c})`).join(', '));
} else {
  console.log('No duplicate @@map values found.');
}

console.log(`Total models: ${Object.keys(models).length}, enums: ${Object.keys(enums).length}`);
