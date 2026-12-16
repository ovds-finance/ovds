#!/usr/bin/env bash
set -euo pipefail

HEALTH_URL="${OVDS_HEALTH_URL:-http://localhost:3000/api/v1/health}"
DISK_THRESHOLD_PCT="${DISK_THRESHOLD_PCT:-85}"
ALERT_WEBHOOK_URL="${ALERT_WEBHOOK_URL:-}" # Optional Slack/Telegram/Teams webhook

send_alert() {
  local message="$1"
  echo "🚨 [OVDS ALERT] $(date -u +%Y-%m-%dT%H:%M:%SZ): ${message}"
  if [ -n "${ALERT_WEBHOOK_URL}" ]; then
    curl -s -X POST "${ALERT_WEBHOOK_URL}" \
      -H "Content-Type: application/json" \
      -d "{\"text\": \"🚨 OVDS Enterprise Alert: ${message}\"}" > /dev/null || true
  fi
}

# 1. Check Backend & Database Health Endpoint
RESPONSE=$(curl -sf "${HEALTH_URL}" || echo "UNREACHABLE")
if [ "${RESPONSE}" = "UNREACHABLE" ]; then
  send_alert "OVDS Backend API is unreachable at ${HEALTH_URL}"
  exit 1
fi

# 2. Check Failed MoR EIMS Invoices requiring manual review
FAILED_MOR=$(echo "${RESPONSE}" | grep -o '"failedManualReview":[0-9]*' | cut -d':' -f2 || echo "0")
if [ "${FAILED_MOR:-0}" -gt 0 ]; then
  send_alert "${FAILED_MOR} MoR EIMS invoice(s) entered FAILED_MANUAL_REVIEW state."
fi

# 3. Check Root & Backup Partition Disk Usage
DISK_USED=$(df -P / | awk 'NR==2 {gsub("%",""); print $5}')
if [ "${DISK_USED}" -ge "${DISK_THRESHOLD_PCT}" ]; then
  send_alert "Server disk usage is at ${DISK_USED}% (threshold: ${DISK_THRESHOLD_PCT}%)."
fi

echo "✅ Watchdog OK | Disk: ${DISK_USED}% | Failed MoR Invoices: ${FAILED_MOR:-0}"
