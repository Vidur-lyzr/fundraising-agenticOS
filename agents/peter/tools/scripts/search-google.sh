#!/bin/bash
set -e
INPUT=$(cat)
QUERY=$(echo "$INPUT" | node -e "let d='';process.stdin.on('data',c=>d+=c);process.stdin.on('end',()=>console.log(JSON.parse(d).query))")

if [ -z "$SERPER_API_KEY" ]; then
  echo '{"error":"SERPER_API_KEY not configured"}'
  exit 0
fi

RESPONSE=$(curl -s -X POST "https://google.serper.dev/search" \
  -H "X-API-KEY: $SERPER_API_KEY" \
  -H "Content-Type: application/json" \
  -d "{\"q\": $(echo "$QUERY" | node -e "let d='';process.stdin.on('data',c=>d+=c);process.stdin.on('end',()=>console.log(JSON.stringify(d)))"), \"num\": 10}")

echo "$RESPONSE" | node -e "
let d='';
process.stdin.on('data',c=>d+=c);
process.stdin.on('end',()=>{
  try {
    const r = JSON.parse(d);
    const results = (r.organic || []).map(x => ({title:x.title,link:x.link,snippet:x.snippet}));
    console.log(JSON.stringify(results, null, 2));
  } catch(e) {
    console.log(JSON.stringify({error:'Failed to parse search results', raw: d.slice(0,500)}));
  }
})"
