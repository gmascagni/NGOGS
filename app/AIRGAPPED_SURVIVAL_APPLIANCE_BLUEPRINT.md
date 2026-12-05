# AEGIS // Air-Gapped Doomsday Knowledge & AI Appliance
## Production Engineering Blueprint & Operations Manual

---

### 1. Executive Architecture Overview

The **AEGIS Appliance** is an autonomous, persistent, air-gapped knowledge and reasoning environment built on an x86_64 flash storage medium (USB 3.2 Gen 2 Drive or Portable NVMe). It is engineered for zero-dependency survival scenarios, off-grid expeditions, and post-infrastructure disaster recovery.

```
+---------------------------------------------------------------------------------------+
|                                    HARDWARE LAYER                                     |
|  Universal Boot: Legacy MBR / BIOS (i386-pc)  +  Modern UEFI 64-bit (/EFI/BOOT/BOOTX64)|
|  Storage: USB 3.2 Gen 2 Flash / NVMe Enclosure (Wear-leveled ext4 with commit=60)    |
+---------------------------------------------------------------------------------------+
                                           |
+---------------------------------------------------------------------------------------+
|                                BASE OPERATING SYSTEM                                  |
|  Debian 12 Bookworm (x86_64) | Kernel 6.1+ LTS | Idle RAM Footprint: <480 MB          |
|  Window Manager: Openbox / Minimal XFCE | LightDM Auto-Login                          |
+---------------------------------------------------------------------------------------+
                                           |
+---------------------------------------------------------------------------------------+
|                                  CORE SYSTEM DAEMONS                                  |
|  - Nginx Light: Reverse proxy on Port 80 (caching, compression, asset streaming)      |
|  - Kiwix Serve: Port 8080 (ZIM knowledge server with auto-indexing dynamic library)   |
|  - Ollama Engine: Port 11434 (Llama-3.1 8B / Qwen-2.5 7B quantized Q4_K_M inference)  |
|  - Kiosk Supervisor: Auto-launch Firefox-ESR/Chromium full-screen app on display start|
+---------------------------------------------------------------------------------------+
                                           |
+---------------------------------------------------------------------------------------+
|                                LOCAL USER INTERFACE                                   |
|  AEGIS Dark-Mode Tactical Portal (HTML5 / Vanilla JS / Embedded Streaming AI Chat)     |
|  - Medical & Triage        - Energy & Power          - Mechanical & Tools             |
|  - Agriculture & Food      - Comms & Topography      - Local AI Reasoning Engine      |
+---------------------------------------------------------------------------------------+
```

---

### 2. Drive Partitioning & Boot Architecture

To guarantee that the drive boots on **any x86_64 PC from 2008 through the present**, we implement a **Hybrid GPT/MBR partition table** with dual GRUB installations.

#### Method Tradeoff Analysis

| Method | Persistence Quality | Kernel Updates | RAM Overhead | Flash Longevity | Recommendation |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Native Debian Portable Install (GPT+GRUB)** | **100% Native (ext4)** | **Seamless `apt`** | **Lowest (~450MB)** | **High (Custom `noatime,commit`)** | **PRODUCTION GOLD STANDARD** |
| **Debian Live ISO + `persistence` partition** | OverlayFS / tmpfs | Complex | High (Squashfs cache) | Medium | Good for quick imaging |
| **Ventoy + `persistence.dat`** | Loopback container | Brittle | High | Medium | Good for multi-ISO testing |

---

#### Step-by-Step Native Portable Installation (The Golden Blueprint)

Assuming the target USB drive is `/dev/sdX` (replace `sdX` with your verified device via `lsblk`):

```bash
# 1. Zero out partition headers
wipefs -a /dev/sdX

# 2. Partition with parted (GPT layout)
parted -s /dev/sdX mklabel gpt

# Partition 1: BIOS Boot Partition (1 MiB) - Required for GRUB on GPT in legacy BIOS
parted -s /dev/sdX mkpart primary 1MiB 2MiB
parted -s /dev/sdX set 1 bios_grub on

# Partition 2: EFI System Partition (ESP) (512 MiB) - Required for UEFI
parted -s /dev/sdX mkpart primary fat32 2MiB 514MiB
parted -s /dev/sdX set 2 boot on
parted -s /dev/sdX set 2 esp on

# Partition 3: Base OS Partition (Debian 12 Root) (25 GiB)
parted -s /dev/sdX mkpart primary ext4 514MiB 26114MiB

# Partition 4: AEGIS Data Archive (Remaining disk space for ZIMs, LLMs, PDFs)
parted -s /dev/sdX mkpart primary ext4 26114MiB 100%

# 3. Format Partitions
mkfs.vfat -F32 -n "AEGIS_ESP" /dev/sdX2
mkfs.ext4 -L "AEGIS_ROOT" -O "^has_journal" /dev/sdX3   # Journal optional if pure flash
mkfs.ext4 -L "AEGIS_DATA" -m 1 /dev/sdX4

# 4. Mount & Bootstrap Clean Debian 12 Bookworm Base
mkdir -p /mnt/aegis
mount /dev/sdX3 /mnt/aegis
mkdir -p /mnt/aegis/boot/efi /mnt/aegis/data
mount /dev/sdX2 /mnt/aegis/boot/efi
mount /dev/sdX4 /mnt/aegis/data

debootstrap --arch=amd64 bookworm /mnt/aegis http://deb.debian.org/debian/

# 5. Bind essential filesystems for chroot
for dir in /dev /dev/pts /proc /sys /run; do mount --bind $dir /mnt/aegis$dir; done

# 6. Enter chroot environment
chroot /mnt/aegis /bin/bash
```

Inside the chroot, configure the dual-boot GRUB:

```bash
# Set host & repositories
echo "aegis-appliance" > /etc/hostname
cat << 'EOF' > /etc/apt/sources.list
deb http://deb.debian.org/debian bookworm main contrib non-free non-free-firmware
deb http://security.debian.org/debian-security bookworm-security main contrib non-free non-free-firmware
EOF

apt-get update
apt-get install -y linux-image-amd64 grub-pc grub-efi-amd64-bin grub-efi-amd64 firmware-linux

# Set fstab with flash wear-leveling optimizations
cat << 'EOF' > /etc/fstab
LABEL=AEGIS_ROOT    /          ext4   noatime,commit=60,errors=remount-ro 0 1
LABEL=AEGIS_ESP     /boot/efi  vfat   umask=0077,noatime                  0 2
LABEL=AEGIS_DATA    /data      ext4   noatime,commit=60,data=writeback     0 2
EOF

# Install Dual GRUB (BIOS & UEFI Removable)
grub-install --target=i386-pc --recheck /dev/sdX
grub-install --target=x86_64-efi --efi-directory=/boot/efi --bootloader-id=AEGIS --removable --recheck
update-grub

# Set root password and create kiosk user
useradd -m -s /bin/bash -G sudo survivor
echo "survivor:survivor" | chpasswd
echo "root:aegis" | chpasswd

exit
```

---

#### Alternative: Ventoy Persistence Method

If using Ventoy:
1. Format drive with Ventoy GPT mode.
2. In the `ventoy` partition, place the Debian Live XFCE ISO (`debian-live-12.x.x-amd64-xfce.iso`).
3. Create a 32GB persistence dat image:
   ```bash
   bash CreatePersistentImg.sh -s 32768 -t ext4 -l persistence
   ```
4. Place `persistence.dat` in `ventoy/` and configure `ventoy/ventoy.json`:
   ```json
   {
       "persistence": [
           {
               "image": "/debian-live-12.x.x-amd64-xfce.iso",
               "backend": "/persistence.dat"
           }
       ]
   }
   ```
5. Create a second normal ext4 partition on the unused USB space labeled `AEGIS_DATA` mounted at `/data`.

---

### 3. Knowledge Repositories & Kiwix Configuration

The Kiwix server runs as a background service (`kiwix-serve`) on port `8080` and is reverse-proxied to `http://localhost/kiwix/`.

#### Dynamic ZIM Indexing Daemon
When `kiwix-serve.service` starts, it automatically queries `/data/zim/` and registers all `.zim` packages into `/data/zim/library.xml`. Any new `.zim` file dropped into `/data/zim/` will be indexed on reboot or service reload:
```bash
kiwix-manage /data/zim/library.xml add /data/zim/*.zim
```

#### Curated Knowledge Packages & Sizing Matrix

| Package Name | Content Scope | Size | Direct Kiwix URL / Archive Location |
| :--- | :--- | :--- | :--- |
| **WikiMed (English Maxi)** | Full clinical medicine, triage, pharmacology, anatomy, surgical emergency | **2.2 GB** | `https://download.kiwix.org/zim/wikipedia/wikipedia_en_medicine_maxi_2024-06.zim` |
| **WikiMed (NoPic)** | Text-only clinical medicine | **1.2 GB** | `https://download.kiwix.org/zim/wikipedia/wikipedia_en_medicine_nopic_2024-06.zim` |
| **WikiHow (Maxi)** | Illustrated DIY: carpentry, plumbing, engine repair, masonry, knots | **7.5 GB** | `https://download.kiwix.org/zim/wikihow/wikihow_en_maxi_2024-05.zim` |
| **Wikipedia (Top 50k Maxi)** | Top 50,000 global articles with illustrations | **6.5 GB** | `https://download.kiwix.org/zim/wikipedia/wikipedia_en_top_maxi_2024-06.zim` |
| **Wikipedia (All NoPic)** | Full English Wikipedia (6.8M articles, text-only) | **55 GB** | `https://download.kiwix.org/zim/wikipedia/wikipedia_en_all_nopic_2024-06.zim` |
| **Wikipedia (All Maxi)** | Complete English Wikipedia with all images | **105 GB** | `https://download.kiwix.org/zim/wikipedia/wikipedia_en_all_maxi_2024-06.zim` |
| **Project Gutenberg** | 70,000 public domain books (historical metallurgy, steam, botany) | **65 GB** | `https://download.kiwix.org/zim/gutenberg/gutenberg_en_all_2024-04.zim` |
| **Stack Exchange Engineering** | Electrical, Mechanical, Civil, Woodworking, Unix Q&As | **8.5 GB** | `https://download.kiwix.org/zim/stack_exchange/` |
| **OpenStreetMap Vector** | Global vector map tiles & points of interest | **25-80 GB**| `https://download.kiwix.org/zim/other/` / Organic Maps AppImage |

---

### 4. Technical Field Manuals (Civilian, Defense, & Engineering)

Manuals are stored uncompressed in `/data/library/` and served via Nginx with direct PDF reader integration:

#### 1. Medical & Austere Healthcare
* **Hesperian - Where There Is No Doctor (David Werner)**: Diagnosis, trauma, childbirth, sanitation without hospital equipment.
  * *Path*: `/data/library/medical/Where_There_Is_No_Doctor.pdf`
* **US Army FM 4-25.11 (First Aid)**: Hemorrhage control, tourniquets, chest seals, splinting, environmental injury.
  * *Path*: `/data/library/medical/US_Army_First_Aid_FM_4-25.11.pdf`
* **TC 4-02.1 (First Aid for Soldiers)**: Modernized tactical casualty care.
  * *Path*: `/data/library/medical/TC_4-02.1_First_Aid.pdf`

#### 2. Energy, Power & Micro-Grids
* **Off-Grid Solar PV Design Guide**: Photovoltaic sizing, MPPT calculation, LiFePO4 / Lead-acid state-of-charge, inverter loads.
  * *Path*: `/data/library/engineering/Offgrid_Solar_PV_Design_Guide.pdf`
* **Micro-Hydroelectric Generation Fundamentals**: Head calculation, Pelton wheel construction, alternator rewind.
  * *Path*: `/data/library/engineering/Small_Scale_Microhydro_Design.pdf`
* **Small Engine & Generator Rebuilding**: 4-stroke carburetor cleaning, AVR replacement, stator coil diagnostic.
  * *Path*: `/data/library/engineering/Small_Engine_Generator_Repair.pdf`

#### 3. Mechanical & Metal Fabrication
* **Machinery’s Reference Tables**: Tap and drill charts, thread tolerances, gear ratios, hardening and tempering colors.
  * *Path*: `/data/library/mechanical/Machinerys_Handbook_Extracts.pdf`
* **Oxyacetylene & SMAW (Stick) Welding**: Joint prep, slag inclusion remedies, cast iron repair.
  * *Path*: `/data/library/mechanical/Oxyacetylene_Arc_Welding_Fundamentals.pdf`
* **Bio-Sand Water Filtration & Sanitation**: Slow-sand biolayers, coagulants, activated charcoal kilns.
  * *Path*: `/data/library/mechanical/Water_Filtration_and_Purification_Sanitation.pdf`

#### 4. Agriculture & Food Preservation
* **USDA Complete Guide to Home Canning**: Verified thermal death times for *Clostridium botulinum*, pressure canning charts.
  * *Path*: `/data/library/agriculture/USDA_Complete_Guide_Home_Canning.pdf`
* **Soil Regeneration & Seed Saving**: Mycorrhizal fungi, open-pollinated seed preservation, root cellars.
  * *Path*: `/data/library/agriculture/Permaculture_and_Soil_Biology.pdf`

#### 5. Communications & Navigation
* **US Army FM 3-25.26 (Map Reading & Land Navigation)**: Topographic map reading, declination, resection, compass pace counts.
  * *Path*: `/data/library/comms/US_Army_Map_Reading_Land_Navigation_FM_3-25.26.pdf`
* **Emergency Radio & Antenna Manual**: HF dipole formulas, NVIS propagation for terrain shadows, VHF/UHF repeaters.
  * *Path*: `/data/library/comms/Ham_Radio_Emergency_Handbook.pdf`

---

### 5. Offline AI Reasoning Engine (Zero-RAM Overhead Architecture)

#### Model Selection Matrix

| Model | Quantization | Disk Size | Required VRAM/RAM | Reasoning Strength | Inference Speed (CPU) |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Llama 3.1 8B Instruct** | **Q4_K_M** | **4.9 GB** | **5.5 GB** | High general reasoning, coding, medical triage | 6 - 9 tokens/sec |
| **Qwen 2.5 7B Instruct** | **Q4_K_M** | **4.7 GB** | **5.2 GB** | Exceptional math, electrical calculations, logic | **8 - 14 tokens/sec** |
| **Qwen 2.5 14B Instruct** | **Q4_K_M** | **9.0 GB** | **11.0 GB** | Near GPT-4 level synthesis for complex blueprints | 3 - 5 tokens/sec |

#### Hardware Acceleration Strategy (Vulkan over CUDA)
In an air-gapped USB appliance, you **cannot rely on proprietary NVIDIA drivers** because the drive must boot on:
1. AMD Radeon APUs/dGPUs
2. Intel Iris Xe / UHD integrated graphics
3. NVIDIA GeForce cards
4. Pure CPU fallback on older laptops

**The Solution:** We deploy Ollama with the **Vulkan runtime (`libvulkan1`)**. Vulkan provides cross-vendor GPU compute without needing kernel-specific proprietary DKMS modules. If no GPU is found, Ollama automatically falls back to multithreaded AVX2/AVX512 CPU execution.

#### Why No Open WebUI Docker?
Open WebUI is a 3.5GB Docker container with Python backend, ChromaDB, and Node frontend that consumes **1.5 GB to 2.2 GB of RAM at idle**. On an 8GB RAM host machine, running Open WebUI + Debian OS leaves less than 4.5 GB of RAM free, causing the 8B LLM to swap and freeze the machine.

**The AEGIS Solution:** 
The AEGIS tactical dashboard communicates **directly with Ollama's HTTP REST API (`/api/chat`)** via native browser Fetch API token streaming.
* Idle RAM cost: **0 MB** (Nginx handles proxying; client browser processes the stream).
* Full 100% of available host RAM is preserved for the model weights!

---

### 6. File System Layout & Directory Structure

```
/data/
├── zim/
│   ├── library.xml                 <-- Auto-generated Kiwix catalog
│   ├── wikimed_en_maxi.zim         <-- Clinical medicine
│   ├── wikihow_en_maxi.zim         <-- Practical manual
│   ├── wikipedia_en_all_nopic.zim  <-- Full encyclopedia
│   └── gutenberg_en_all.zim        <-- Historical texts
├── models/
│   └── ollama/                     <-- OLLAMA_MODELS repository
│       └── manifests/
│       └── blobs/
├── library/
│   ├── medical/                    <-- Austere care & trauma PDFs
│   ├── engineering/                <-- Solar, hydro, generators
│   ├── mechanical/                 <-- Machining, welding, pumps
│   ├── agriculture/                <-- Canning, soil, seed storage
│   └── comms/                      <-- Radio frequencies, topo maps
└── maps/
    └── pmtiles/                    <-- Vector map archives
```

---

### 7. Step-by-Step Deployment Instructions

1. **Clone/Copy files to the target drive's root environment:**
   ```bash
   cd /root
   git clone <repo> /root/aegis || cp -r /path/to/files /root/aegis
   cd /root/aegis
   ```

2. **Execute the automated build script:**
   ```bash
   chmod +x build_survival_drive.sh download_knowledge_archives.sh scripts/launch-kiosk.sh
   sudo ./build_survival_drive.sh
   ```

3. **Acquire desired tier of archives (while internet access is available):**
   ```bash
   # Starter kit (30 GB drive)
   sudo ./download_knowledge_archives.sh --tier-starter

   # Standard kit (128 GB drive)
   sudo ./download_knowledge_archives.sh --tier-standard

   # Complete archive (512 GB+ drive)
   sudo ./download_knowledge_archives.sh --tier-complete
   ```

4. **Seal the system for air-gapped deployment:**
   ```bash
   # Remove package manager caches
   apt-get clean
   rm -rf /var/lib/apt/lists/* /tmp/*
   
   # Sync buffers to flash
   sync
   ```

5. **Reboot:**
   The system will automatically initialize LightDM/XFCE, verify daemon health on `127.0.0.1:80`, and open the AEGIS Survival Portal in full kiosk mode.
