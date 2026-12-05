#!/usr/bin/env bash
# /usr/local/bin/launch-kiosk.sh
# AEGIS Auto-Kiosk Initializer

# Disable screen blanking and power management timeouts
xset s off 2>/dev/null || true
xset -dpms 2>/dev/null || true
xset s noblank 2>/dev/null || true

# Wait until local Nginx web portal is reachable (max 30 seconds)
PORTAL_URL="http://localhost"
TIMEOUT=30
COUNTER=0

while ! curl -s --head "${PORTAL_URL}" | grep "200\|301\|302" > /dev/null; do
    sleep 1
    COUNTER=$((COUNTER + 1))
    if [ ${COUNTER} -ge ${TIMEOUT} ]; then
        echo "Warning: Timeout waiting for web portal. Launching browser anyway..."
        break
    fi
done

# Launch browser in full kiosk / app mode
if command -v firefox-esr &> /dev/null; then
    exec firefox-esr --kiosk "${PORTAL_URL}"
elif command -v firefox &> /dev/null; then
    exec firefox --kiosk "${PORTAL_URL}"
elif command -v chromium &> /dev/null; then
    exec chromium \
        --kiosk \
        --no-first-run \
        --disable-infobars \
        --disable-session-crashed-bubble \
        --disable-pinch \
        --overscroll-history-navigation=0 \
        --incognito \
        "${PORTAL_URL}"
elif command -v google-chrome &> /dev/null; then
    exec google-chrome --kiosk --no-first-run "${PORTAL_URL}"
else
    echo "No supported graphical browser found."
fi
