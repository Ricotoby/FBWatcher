FROM debian:bookworm-slim
RUN apt-get update && apt-get install -y --no-install-recommends \
      chromium tigervnc-standalone-server tigervnc-tools novnc websockify openbox \
      fonts-liberation fonts-noto-color-emoji ca-certificates tini \
 && rm -rf /var/lib/apt/lists/* \
 && useradd -m -u 1000 app && install -d -o app -g app /data /tmp/.X11-unix \
 && chmod 1777 /tmp/.X11-unix
COPY docker/policy.json /etc/chromium/policies/managed/policy.json
COPY docker/openbox.xml /etc/openbox/app.xml
COPY docker/start.sh /usr/local/bin/start
COPY extension /opt/extension
RUN chmod 755 /usr/local/bin/start && chmod -R a+rX /opt/extension /etc/chromium/policies /etc/openbox/app.xml
USER app
VOLUME /data
EXPOSE 6080
ENTRYPOINT ["tini", "--", "start"]
