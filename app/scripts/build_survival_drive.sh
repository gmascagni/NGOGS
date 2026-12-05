#!/usr/bin/env bash
# ==============================================================================
# AEGIS: Automated Offline Survival Knowledge & AI Appliance Build Script
# Target OS: Debian 12 Bookworm / Ubuntu 22.04+ (x86_64)
# Low Idle Footprint (<600 MB RAM) | Air-Gapped Ready | UEFI & BIOS Compatible
# ==============================================================================

set -euo pipefail

RED='\033[0;31m'
GREEN='\033[0;32m'
AMBER='\033[0;33m'
BLUE='\033[0;34m'
NC='\033[0m'

log_info() { echo -e "${BLUE}[INFO]${NC} $1"; }
log_success() { echo -e "${GREEN}[SUCCESS]${NC} $1"; }
log_warn() { echo -e "${AMBER}[WARN]${NC} $1"; }
log_error() { echo -e "${RED}[ERROR]${NC} $1" >&2; }

# 1. Root & Architecture Verification
if [ "$(id -u)" -ne 0 ]; then
    log_error "This script must be executed as root (e.g., sudo ./build_survival_drive.sh)."
    exit 1
fi

ARCH=$(uname -m)
if [ "${ARCH}" != "x86_64" ]; then
    log_error "Unsupported architecture: ${ARCH}. AEGIS appliance requires x86_64."
    exit 1
fi

log_info "Initializing AEGIS Survival Appliance build process..."

# 2. Kernel & Flash Storage Tuning (Low RAM & USB Endurance)
log_info "Applying Linux kernel memory and flash storage optimizations..."
cat << 'EOF' > /etc/sysctl.d/99-aegis-appliance.conf
# Reduce swappiness to conserve USB flash endurance
vm.swappiness = 10
vm.vfs_cache_pressure = 50
# Buffer writebacks to prevent I/O blocking on slow flash
vm.dirty_background_ratio = 5
vm.dirty_ratio = 10
# Allow memory overcommit for LLM context allocation
vm.overcommit_memory = 1
EOF
sysctl --system > /dev/null 2>&1 || true

# 3. Create Partition Directory Hierarchy
log_info "Constructing persistent data repository structure at /data..."
mkdir -p /data/zim
mkdir -p /data/models/ollama
mkdir -p /data/library/{medical,engineering,mechanical,agriculture,comms,general}
mkdir -p /data/maps
mkdir -p /var/www/dashboard
chmod -R 755 /data
chmod -R 755 /var/www/dashboard

# 4. Update Package Repositories & Install Base Packages
log_info "Updating package lists and installing foundational dependencies..."
export DEBIAN_FRONTEND=noninteractive
apt-get update -y
apt-get install -y --no-install-recommends \
    curl \
    wget \
    aria2 \
    ca-certificates \
    gnupg \
    lsb-release \
    jq \
    unzip \
    tar \
    xz-utils \
    zstd \
    htop \
    tmux \
    nginx-light \
    x11-xserver-utils \
    libgomp1 \
    pciutils \
    libvulkan1

# Install lightweight graphical browser if missing
if ! command -v firefox-esr &> /dev/null && ! command -v chromium &> /dev/null; then
    log_info "Installing Firefox ESR for offline kiosk interface..."
    apt-get install -y --no-install-recommends firefox-esr
fi

# 5. Disable Memory-Heavy Bloatware Services
log_info "Trimming non-essential background daemons to keep idle RAM <500MB..."
SERVICES_TO_DISABLE=("cups" "cups-browsed" "bluetooth" "ModemManager" "avahi-daemon" "whoopsie")
for s in "${SERVICES_TO_DISABLE[@]}"; do
    if systemctl is-enabled "$s" 2>/dev/null | grep -q "enabled"; then
        systemctl disable --now "$s" 2>/dev/null || true
        log_info "Disabled bloat service: $s"
    fi
done

# 6. Install Official Kiwix-Tools (Static Binary)
log_info "Fetching and installing Kiwix-Tools suite (kiwix-serve & kiwix-manage)..."
KIWIX_VER="3.7.0"
KIWIX_TAR="kiwix-tools_linux-x86_64-${KIWIX_VER}.tar.gz"
KIWIX_URL="https://download.kiwix.org/release/kiwix-tools/${KIWIX_TAR}"

mkdir -p /tmp/kiwix_install
if curl -fsSL "${KIWIX_URL}" -o "/tmp/kiwix_install/${KIWIX_TAR}"; then
    tar -xzf "/tmp/kiwix_install/${KIWIX_TAR}" -C /tmp/kiwix_install/
    cp /tmp/kiwix_install/kiwix-tools_linux-x86_64-${KIWIX_VER}/kiwix-* /usr/local/bin/
    chmod +x /usr/local/bin/kiwix-*
    rm -rf /tmp/kiwix_install
    log_success "Kiwix-Tools ${KIWIX_VER} successfully installed."
else
    log_warn "Direct download failed, falling back to apt-get kiwix-tools..."
    apt-get install -y kiwix-tools || true
fi

# 7. Install Ollama AI Engine (Static Binary & System Configuration)
log_info "Configuring Ollama Offline AI Engine..."
if ! command -v ollama &> /dev/null; then
    log_info "Installing Ollama binary..."
    curl -fsSL https://ollama.com/install.sh | OLLAMA_VERSION="latest" sh || true
fi

# Configure Ollama environment for air-gapped USB storage
mkdir -p /etc/systemd/system/ollama.service.d
cat << 'EOF' > /etc/systemd/system/ollama.service.d/override.conf
[Service]
Environment="OLLAMA_HOST=0.0.0.0:11434"
Environment="OLLAMA_ORIGINS=*"
Environment="OLLAMA_MODELS=/data/models/ollama"
Environment="OLLAMA_NUM_PARALLEL=1"
Environment="OLLAMA_FLASH_ATTENTION=1"
Environment="OLLAMA_KEEP_ALIVE=24h"
LimitMEMLOCK=infinity
EOF

# 8. Deploy Kiwix Systemd Daemon
log_info "Configuring kiwix-serve systemd unit..."
cat << 'EOF' > /etc/systemd/system/kiwix-serve.service
[Unit]
Description=Kiwix Offline Knowledge Server Daemon
After=network.target local-fs.target
Wants=network.target

[Service]
Type=simple
User=root
WorkingDirectory=/data/zim
Environment="KIWIX_PORT=8080"
Environment="KIWIX_URL_ROOT=/kiwix/"

ExecStartPre=/bin/bash -c '\
    mkdir -p /data/zim; \
    if ls /data/zim/*.zim 1> /dev/null 2>&1; then \
        echo "Updating Kiwix library XML index..."; \
        rm -f /data/zim/library.xml; \
        for zim in /data/zim/*.zim; do \
            kiwix-manage /data/zim/library.xml add "$$zim" 2>/dev/null || true; \
        done; \
    fi'

ExecStart=/bin/bash -c '\
    if [ -f /data/zim/library.xml ]; then \
        exec /usr/local/bin/kiwix-serve --library /data/zim/library.xml --port=8080 --urlRootLocation=/kiwix/; \
    elif ls /data/zim/*.zim 1> /dev/null 2>&1; then \
        exec /usr/local/bin/kiwix-serve --port=8080 --urlRootLocation=/kiwix/ /data/zim/*.zim; \
    else \
        echo "No ZIM packages detected in /data/zim yet. Idling daemon until files are added."; \
        exec sleep infinity; \
    fi'

Restart=always
RestartSec=5s
KillMode=process
LimitNOFILE=65536

[Install]
WantedBy=multi-user.target
EOF

# 9. Configure Nginx Reverse Proxy & Dashboard Server
log_info "Configuring Nginx web portal on port 80..."
cat << 'EOF' > /etc/nginx/sites-available/survival-portal.conf
server {
    listen 80 default_server;
    listen [::]:80 default_server;
    server_name localhost aegis.local 127.0.0.1;

    sendfile on;
    tcp_nopush on;
    tcp_nodelay on;
    keepalive_timeout 65;

    gzip on;
    gzip_vary on;
    gzip_proxied any;
    gzip_comp_level 5;
    gzip_types text/plain text/css application/json application/javascript text/xml application/xml application/xml+rss text/javascript image/svg+xml;

    root /var/www/dashboard;
    index index.html;

    location / {
        try_files $uri $uri/ /index.html;
    }

    # Reverse proxy to Kiwix offline knowledge engine
    location /kiwix/ {
        proxy_pass http://127.0.0.1:8080/kiwix/;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_buffers 16 32k;
        proxy_buffer_size 64k;
        proxy_read_timeout 90s;
    }

    # Reverse proxy to Ollama Local AI Engine
    location /api/ {
        proxy_pass http://127.0.0.1:11434/api/;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        
        # Real-time token streaming
        proxy_buffering off;
        proxy_cache off;
        proxy_read_timeout 600s;
        proxy_send_timeout 600s;
        proxy_http_version 1.1;
        proxy_set_header Connection "";
    }

    # Direct offline access to Technical PDF Manuals
    location /library/ {
        alias /data/library/;
        autoindex on;
        autoindex_exact_size off;
        autoindex_localtime on;
        add_header Content-Disposition "inline";
    }

    # Offline Vector Tile Server (MapLibre / PMTiles)
    location /maps/ {
        proxy_pass http://127.0.0.1:8085/;
        proxy_set_header Host $host;
        proxy_buffering on;
    }
}
EOF

# Enable Nginx site
rm -f /etc/nginx/sites-enabled/default
ln -sf /etc/nginx/sites-available/survival-portal.conf /etc/nginx/sites-enabled/survival-portal.conf
nginx -t

# 10. Copy / Deploy Dashboard Assets
log_info "Deploying tactical dark-mode dashboard to /var/www/dashboard/index.html..."
if [ -f "$(dirname "$0")/dashboard/index.html" ]; then
    cp "$(dirname "$0")/dashboard/index.html" /var/www/dashboard/index.html
fi

# 11. Configure Auto-Kiosk & Desktop Entry
log_info "Configuring auto-launch Kiosk mode on display start..."
mkdir -p /usr/local/bin
cat << 'EOF' > /usr/local/bin/launch-kiosk.sh
#!/usr/bin/env bash
xset s off 2>/dev/null || true
xset -dpms 2>/dev/null || true
xset s noblank 2>/dev/null || true

PORTAL_URL="http://localhost"
TIMEOUT=30
COUNTER=0

while ! curl -s --head "${PORTAL_URL}" | grep "200\|301\|302" > /dev/null; do
    sleep 1
    COUNTER=$((COUNTER + 1))
    if [ ${COUNTER} -ge ${TIMEOUT} ]; then break; fi
done

if command -v firefox-esr &> /dev/null; then
    exec firefox-esr --kiosk "${PORTAL_URL}"
elif command -v chromium &> /dev/null; then
    exec chromium --kiosk --no-first-run --incognito "${PORTAL_URL}"
fi
EOF
chmod +x /usr/local/bin/launch-kiosk.sh

mkdir -p /etc/xdg/autostart
cat << 'EOF' > /etc/xdg/autostart/survival-kiosk.desktop
[Desktop Entry]
Type=Application
Name=AEGIS Survival Portal Kiosk
Comment=Launches the local air-gapped knowledge and AI portal
Exec=/usr/local/bin/launch-kiosk.sh
Terminal=false
StartupNotify=false
Categories=Utility;Education;
EOF

# Create desktop shortcuts for all existing user accounts
for user_home in /home/* /root; do
    if [ -d "$user_home" ]; then
        mkdir -p "$user_home/Desktop"
        cp /etc/xdg/autostart/survival-kiosk.desktop "$user_home/Desktop/AEGIS_Knowledge_Portal.desktop"
        chmod +x "$user_home/Desktop/AEGIS_Knowledge_Portal.desktop" 2>/dev/null || true
        chown -R "$(stat -c '%U:%G' "$user_home")" "$user_home/Desktop" 2>/dev/null || true
    fi
done

# 12. Enable & Reload Systemd Units
log_info "Reloading systemd daemon and enabling services..."
systemctl daemon-reload
systemctl enable nginx
systemctl enable kiwix-serve
systemctl enable ollama

systemctl restart nginx
systemctl restart kiwix-serve
systemctl restart ollama || log_warn "Ollama will start once binary is initialized."

# 13. Summary
echo -e "\n=================================================================="
log_success "AEGIS Survival Knowledge & AI Appliance setup complete!"
echo -e "=================================================================="
echo -e " - Web Portal:     ${GREEN}http://localhost${NC} (Port 80)"
echo -e " - Kiwix Server:   ${GREEN}http://localhost/kiwix/${NC} (Port 8080)"
echo -e " - Ollama AI API:  ${GREEN}http://localhost/api/${NC} (Port 11434)"
echo -e " - PDF Repository: ${GREEN}/data/library/${NC}"
echo -e " - ZIM Directory:  ${GREEN}/data/zim/${NC}"
echo -e " - Models Path:    ${GREEN}/data/models/ollama/${NC}"
echo -e "\nNext step: Populate .zim files and pull AI weights using:"
echo -e "  ${AMBER}./download_knowledge_archives.sh${NC}"
echo -e "==================================================================\n"
