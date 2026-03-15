#!/bin/bash
set -e
INPUT=$(cat)
SQL=$(echo "$INPUT" | node -e "let d='';process.stdin.on('data',c=>d+=c);process.stdin.on('end',()=>console.log(JSON.parse(d).sql))")

SQL_UPPER=$(echo "$SQL" | tr '[:lower:]' '[:upper:]' | xargs)
case "$SQL_UPPER" in
  INSERT*|UPDATE*|DELETE*)
    ;;
  *)
    echo '{"error":"Only INSERT, UPDATE, and DELETE statements are allowed. Use query-database for reads."}'
    exit 0
    ;;
esac

RESULT=$(psql "$DATABASE_URL" -c "$SQL" 2>&1) || {
  echo "{\"error\": $(echo "$RESULT" | node -e "let d='';process.stdin.on('data',c=>d+=c);process.stdin.on('end',()=>console.log(JSON.stringify(d)))")}"
  exit 0
}

echo "{\"result\": $(echo "$RESULT" | node -e "let d='';process.stdin.on('data',c=>d+=c);process.stdin.on('end',()=>console.log(JSON.stringify(d.trim())))")}"
