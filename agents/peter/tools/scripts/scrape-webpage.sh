#!/bin/bash
set -e
INPUT=$(cat)
URL=$(echo "$INPUT" | node -e "let d='';process.stdin.on('data',c=>d+=c);process.stdin.on('end',()=>console.log(JSON.parse(d).url))")

if [ -z "$FIRECRAWL_API_KEY" ]; then
  echo '{"error":"FIRECRAWL_API_KEY not configured"}'
  exit 0
fi

RESPONSE=$(curl -s -X POST "https://api.firecrawl.dev/v1/scrape" \
  -H "Authorization: Bearer $FIRECRAWL_API_KEY" \
  -H "Content-Type: application/json" \
  -d "{\"url\": $(echo "$URL" | node -e "let d='';process.stdin.on('data',c=>d+=c);process.stdin.on('end',()=>console.log(JSON.stringify(d)))"), \"formats\": [\"markdown\"]}")

echo "$RESPONSE" | node -e "
let d='';
process.stdin.on('data',c=>d+=c);
process.stdin.on('end',()=>{
  try {
    const r = JSON.parse(d);
    const content = r.data?.markdown || 'No content extracted';
    console.log(content.substring(0, 8000));
  } catch(e) {
    console.log(JSON.stringify({error:'Failed to scrape', raw: d.slice(0,500)}));
  }
})"
