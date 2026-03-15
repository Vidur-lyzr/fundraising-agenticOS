#!/bin/bash
set -e
INPUT=$(cat)
SQL=$(echo "$INPUT" | node -e "let d='';process.stdin.on('data',c=>d+=c);process.stdin.on('end',()=>console.log(JSON.parse(d).sql))")

SQL_UPPER=$(echo "$SQL" | tr '[:lower:]' '[:upper:]' | xargs)
case "$SQL_UPPER" in
  SELECT*|WITH*)
    ;;
  *)
    echo '{"error":"Only SELECT and WITH queries are allowed. Use write-database for mutations."}'
    exit 0
    ;;
esac

REJECT_PATTERNS="INSERT|UPDATE|DELETE|DROP|ALTER|TRUNCATE|CREATE"
if echo "$SQL_UPPER" | grep -qE "$REJECT_PATTERNS"; then
  echo '{"error":"Mutating operations detected. Use write-database for INSERT/UPDATE/DELETE."}'
  exit 0
fi

WRAPPED_SQL="BEGIN TRANSACTION READ ONLY; ${SQL}; COMMIT;"

psql "$DATABASE_URL" -A -F'	' --pset="footer=off" -c "$WRAPPED_SQL" 2>/dev/null | node -e "
const readline = require('readline');
const rl = readline.createInterface({ input: process.stdin });
const lines = [];
rl.on('line', l => lines.push(l));
rl.on('close', () => {
  const filtered = lines.filter(l => l.trim() && l !== 'BEGIN' && l !== 'COMMIT');
  if (filtered.length === 0) { console.log('[]'); return; }
  const headers = filtered[0].split('\t');
  const rows = filtered.slice(1).filter(l=>l.trim()).map(line => {
    const vals = line.split('\t');
    const obj = {};
    headers.forEach((h,i) => obj[h] = vals[i] || null);
    return obj;
  });
  console.log(JSON.stringify(rows, null, 2));
});" || {
  echo '{"error":"Query execution failed"}'
  exit 0
}
