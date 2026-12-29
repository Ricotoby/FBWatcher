#!/bin/bash
set -eu
umask 077
export DISPLAY=:1 HOME=/data
PROFILE=/data/profile

# A password is needed even on localhost: any website you visit could otherwise connect to this port.
[ -s /data/password ] || head -c 64 /dev/urandom | base64 | tr -dc 'a-zA-Z0-9' | head -c 8 > /data/password
vncpasswd -f < /data/password > /tmp/vncpasswd

rm -f /tmp/.X1-lock /tmp/.X11-unix/X1 "$PROFILE"/Singleton*
Xtigervnc :1 -geometry 1440x900 -depth 24 -localhost=1 -rfbport 5901 \
  -SecurityTypes VncAuth -PasswordFile /tmp/vncpasswd -AlwaysShared &
XPID=$!
for _ in $(seq 50); do [ -S /tmp/.X11-unix/X1 ] && break; sleep 0.1; done
openbox --config-file /etc/openbox/app.xml &
websockify --web /usr/share/novnc 6080 127.0.0.1:5901 >/tmp/websockify.log 2>&1 &

# Close Chromium cleanly on stop so that the Facebook login is written to disk.
CPID=
trap 'kill -TERM $CPID 2>/dev/null; wait $CPID 2>/dev/null; exit 0' TERM INT

echo
echo "Open: http://localhost:6080/vnc.html#autoconnect=1&resize=remote&password=$(cat /data/password)"
echo

# Reopens the browser if its last window is closed. Docker's default limits block Chromium's own
# sandbox, hence --no-sandbox; the container (non-root, no capabilities) is the boundary instead.
while kill -0 $XPID 2>/dev/null; do
  chromium --no-sandbox --test-type --user-data-dir="$PROFILE" --load-extension=/opt/extension \
    --no-first-run --no-default-browser-check --password-store=basic --disable-gpu \
    --start-maximized --hide-crash-restore-bubble https://www.facebook.com/marketplace/ >/tmp/chromium.log 2>&1 &
  CPID=$!
  wait $CPID || true
  sleep 1
done
