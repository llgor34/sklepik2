FROM mariadb:12.3

# Copied in (not bind-mounted) with fixed permissions: MariaDB ignores
# world-writable config files, which bind mounts from Windows can produce.
COPY --chmod=0644 conf.d/breakpoint.cnf /etc/mysql/conf.d/breakpoint.cnf
COPY --chmod=0755 sync-credentials.sh /usr/local/bin/sync-credentials.sh
