FROM quay.io/keycloak/keycloak:26.8.4 AS builder
# Build-time options: baked in so the server starts faster (--optimized).
ENV KC_DB=postgres
RUN /opt/keycloak/bin/kc.sh build

FROM quay.io/keycloak/keycloak:26.8.4
COPY --from=builder /opt/keycloak/ /opt/keycloak/
# Vercel instances cannot reach each other, so there is no cluster to join.
ENV KC_CACHE=local
# Vercel terminates HTTPS and forwards plain HTTP with X-Forwarded-* headers.
ENV KC_HTTP_ENABLED=true
ENV KC_PROXY_HEADERS=xforwarded
# Keep the pool small: every instance opens its own connections.
ENV KC_DB_POOL_INITIAL_SIZE=1
ENV KC_DB_POOL_MIN_SIZE=1
ENV KC_DB_POOL_MAX_SIZE=5
# Faster JVM warm-up: Vercel stops idle instances, so cold starts are frequent.
ENV JAVA_OPTS_APPEND=-XX:TieredStopAtLevel=1
# Vercel sends traffic to $PORT (set PORT=8080 in the project settings).
ENTRYPOINT ["/bin/sh", "-c", "exec /opt/keycloak/bin/kc.sh start --optimized --http-port=${PORT:-8080}"]
