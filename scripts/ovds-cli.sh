chmod +x scripts/ovds-watchdog.sh

# Run watchdog every 5 minutes
(crontab -l 2>/dev/null; echo "*/5 * * * * /opt/ovds/scripts/ovds-watchdog.sh >> /var/log/ovds-watchdog.log 2>&1") | crontab -
