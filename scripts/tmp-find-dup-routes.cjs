const fs = require('fs');
const t = fs.readFileSync('packages/shared/src/rbac/route-policy.ts', 'utf8');
const re = /'([^']+)':\s*'/g;
const seen = {};
let m;
while ((m = re.exec(t))) {
  const k = m[1];
  seen[k] = (seen[k] || 0) + 1;
}
Object.keys(seen).filter((k) => seen[k] > 1).forEach((k) => {
  console.log(k + ' x' + seen[k]);
});
