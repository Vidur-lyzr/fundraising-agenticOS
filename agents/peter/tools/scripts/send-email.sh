#!/bin/bash
set -e
INPUT=$(cat)

if [ -z "$INSTANTLY_API_KEY" ]; then
  echo '{"error":"INSTANTLY_API_KEY not configured"}'
  exit 0
fi

PAYLOAD=$(echo "$INPUT" | node -e "
let d='';
process.stdin.on('data',c=>d+=c);
process.stdin.on('end',()=>{
  const args = JSON.parse(d);
  console.log(JSON.stringify({
    from_email: args.from_email || args['from-email'] || 'peter@board.ai',
    to: args.to,
    subject: args.subject,
    body: args.body
  }));
})")

RESPONSE=$(curl -s -X POST "https://api.instantly.ai/api/v2/emails/send" \
  -H "Authorization: Bearer $INSTANTLY_API_KEY" \
  -H "Content-Type: application/json" \
  -d "$PAYLOAD")

echo "$RESPONSE"
