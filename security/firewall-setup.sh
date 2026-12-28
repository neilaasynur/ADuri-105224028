#!/usr/bin/env bash
# Skrip pengerasan Firewall (UFW) dan Segmentasi Jaringan ADuri (Ubuntu/WSL2)
# Hanya port reverse proxy (80, 443) yang dibuka; port internal 3000 & 5432 ditutup.

set -euo pipefail

ufw --force reset
ufw default deny incoming
ufw default allow outgoing

# Hanya layanan publik yang diperlukan
ufw allow 80/tcp comment 'HTTP redirect to HTTPS'
ufw allow 443/tcp comment 'HTTPS Nginx Reverse Proxy'

# Pastikan layanan internal tidak terekspos ke jaringan luar
ufw deny 3000/tcp comment 'Internal Next.js app port blocked from external'
ufw deny 5432/tcp comment 'Internal PostgreSQL port blocked from external'

ufw --force enable
ufw status verbose
