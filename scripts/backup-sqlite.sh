#!/usr/bin/env bash
set -euo pipefail

backup_dir="${ZIWEI_BACKUP_DIR:-/var/backups/ziwei}"
container_name="${ZIWEI_CONTAINER:-ziwei-app-1}"
stamp="$(date -u +%Y%m%dT%H%M%SZ)"
container_file="/data/ziwei-backup-${stamp}.db"
host_file="${backup_dir}/ziwei-${stamp}.db"

install -d -m 700 "${backup_dir}"
docker exec "${container_name}" node -e '
  const { DatabaseSync, backup } = require("node:sqlite");
  const source = new DatabaseSync("/data/ziwei.db");
  backup(source, process.argv[1]).then(() => source.close());
' "${container_file}"
docker cp "${container_name}:${container_file}" "${host_file}"
docker exec "${container_name}" node -e 'require("node:fs").unlinkSync(process.argv[1])' "${container_file}"
gzip -f "${host_file}"
find "${backup_dir}" -type f -name "ziwei-*.db.gz" -mtime +14 -delete
