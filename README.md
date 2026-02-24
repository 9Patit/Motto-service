# Motto Auction Scraper Service (บริการดึงข้อมูลการประมูล Motto)

ระบบสำหรับ Scrape ข้อมูลการประมูลรถยนต์จากเว็บไซต์ Motto Auction พัฒนาด้วย **Node.js**, **Express**, และ **Puppeteer** โดยรองรับการทำงานทั้งแบบ Local และ Docker Container

ระบบนี้ถูกออกแบบมาเพื่อ:

1.  **ดึงข้อมูลรายการรถประมูล (Scrape Data):** เก็บข้อมูลรายละเอียดรถ เช่น ยี่ห้อ, รุ่น, ปี, เกรด, เลขไมล์ ฯลฯ
2.  **ติดตามสถานะการประมูล (Auction Monitor):** เฝ้าดูการประมูลแบบ Real-time เพื่อบันทึกราคาจบ (Optional)
3.  **ให้บริการข้อมูลผ่าน API:** ส่งออกข้อมูลในรูปแบบ JSON พร้อมระบบติดตามสถานะการทำงาน (Logging)

---

## 🚀 ฟีเจอร์หลัก (Key Features)

- **Automated Scraping:** ทำงานอัตโนมัติด้วย Puppeteer (Headless Chrome)
- **RESTful API:** มี Endpoint สำหรับสั่งงาน (Trigger) และดึงข้อมูล (Retrieve)
- **Real-time Logging:** ตรวจสอบสถานะการทำงานผ่าน API `/motto-status` ได้ทันที
- **Configurable:** ตั้งค่า Selectors และ URLs ได้ผ่านไฟล์ `.env` โดยไม่ต้องแก้โค้ด
- **Docker Ready:** มี Dockerfile พร้อมสำหรับการ Deploy บน Server

---

## 📋 สิ่งที่ต้องมี (Prerequisites)

ก่อนเริ่มใช้งาน โปรดตรวจสอบว่าเครื่องของคุณมีสิ่งเหล่านี้:

1.  **Node.js**: แนะนำเวอร์ชัน 18.0.0 ขึ้นไป (LTS)
2.  **Google Chrome**: ติดตั้งในเครื่อง (สำหรับการรันแบบ Local Non-Headless)
3.  **Docker** (Optional): หากต้องการรันใน Container

---

## 🛠️ การติดตั้ง (Installation)

### 1. Clone Project

```bash
git clone <repository-url>
cd motto-service
```

### 2. ติดตั้ง Dependencies

```bash
npm install
```

### 3. ตั้งค่า Environment Variables

สร้างไฟล์ `.env` ที่ Root Directory โดยคัดลอกรูปแบบจากไฟล์ตัวอย่าง (ถ้ามี) หรือกำหนดค่าดังนี้:

**ไฟล์: `.env`**

```ini
# --- Server Config ---
PORT=3001                      # Port สำหรับ API Server

# --- Motto Authentication ---
mottoUser=your_email@gmail.com # อีเมลสำหรับ Login Motto Auction
mottoPassword=your_password    # รหัสผ่าน

# --- General Settings ---
MOTTO_AUCTION_LOG_ENABLE=true  # เปิด/ปิด Log การประมูล
envHeadLess=false              # true = ไม่แสดงหน้าต่าง Browser, false = แสดง (ใช้ตอน Dev)

# --- URLs ---
URL_MOTTO_AUCTION_LOGIN=https://motto-onprem.auction.innorithm.co/
URL_MOTTO_MAIN=https://www.mottoauction.com/
URL_MOTTO_CALENDAR=https://www.mottoauction.com/auction/calendar

# --- CSS Selectors (Advanced) ---
# สามารถปรับแก้ CSS Selectors ได้หากหน้าเว็บต้นทางมีการเปลี่ยนแปลง
SELECTOR_PRICE_BOX=div.min-h-0.flex-1.overflow-y-auto.p-2.text-xs.sm\:p-3
SELECTOR_SPAN_TEXT=span.inline-block.break-all.pl-1
SELECTOR_FINISHED_KEY=label.auction_has_ended
SELECTOR_EXTRA_TEXT=div[class~="leading-none"][class~="text-gray-500"]

# --- Data Scraper Selectors ---
SELECTOR_FIRST_DAY_ITEMS=#main-content > div.content-page > div > div.list-auction > div:nth-child(1) .item a.des[href*="/Auction/Code/"]
SELECTOR_CONTAINER=.list-car
SELECTOR_ITEM=.carlist-item
SELECTOR_NEXT_BTN=a.btn-next[ng-click="vm.next()"]
SELECTOR_COUNT_STRONG=div.count strong.ng-binding
```

---

## 💻 การใช้งาน (Usage)

### แบบที่ 1: รันบนเครื่อง (Local Development)

ใช้คำสั่ง `npm run dev` เพื่อรันด้วย nodemon (จะรีสตาร์ทเองเมื่อแก้โค้ด) หรือ `npm start` เพื่อรันปกติ

```bash
# Development Mode
npm run dev

# Production Mode
npm start
```

เมื่อ Server เริ่มทำงาน จะเห็นข้อความ:
`[Motto-Service] Server running on port 3001 (ID: xxxxx)`

### แบบที่ 2: รันด้วย Docker

คุณสามารถเลือกใช้งานได้ทั้งแบบคำสั่ง Docker ปกติ หรือใช้ Docker Compose (แนะนำ)

**2.1 ใช้ Docker Compose (แนะนำ):**
วิธีนี้จะจัดการทั้งการ Build, การ mount volume (เก็บข้อมูล) และการตั้งค่า Environment ให้อัตโนมัติ

```bash
# Build และ Start Container ในพื้นหลัง
docker-compose up -d --build
```

**2.2 ใช้ Docker CLI ปกติ:**

1.  **Build Image:**

    ```bash
    docker build -t motto-service .
    ```

2.  **Run Container:**
    ```bash
    docker run -d -p 3001:3001 --env-file .env --name motto-scraper motto-service
    ```

---

## 📡 API Documentation

Service นี้ให้บริการผ่าน HTTP Endpoints ดังนี้:

### 1. Health Check

ตรวจสอบสถานะ Server

- **Method:** `GET`
- **URL:** `/`
- **Response:**
  ```json
  {
    "status": "Motto Service is Running",
    "port": 3001,
    "timestamp": "2024-02-19T..."
  }
  ```

### 2. Start Scraper

สั่งเริ่มกระบวนการดึงข้อมูล (ทำงานเบื้องหลัง)

- **Method:** `GET`
- **URL:** `/motto-scraper`
- **Description:** เริ่มต้น process `scrapeMottoData` (และ process อื่นๆ ที่กำหนดในโค้ด)
- **Response:**
  ```json
  {
    "success": true,
    "message": "Scraping process started in background"
  }
  ```

### 3. Get Scraped Data

ดึงข้อมูลรถทั้งหมดที่ Scrape มาได้ และเคลียร์ไฟล์ข้อมูลทิ้ง

- **Method:** `GET`
- **URL:** `/motto-data`
- **Description:** อ่านไฟล์ `data/motto-data.json` ส่งกลับเป็น JSON แล้วลบข้อมูลในไฟล์เพื่อเตรียมพร้อมรอบถัดไป
- **Response:** Array ของ Object ข้อมูลรถ

### 4. Check Status (Get Log)

ดู Log ล่าสุดของ Process ที่กำลังทำงานอยู่

- **Method:** `GET`
- **URL:** `/motto-status`
- **Response:**
  ```json
  {
    "server_id": "xxxxx",
    "latest_log": "Starting Motto Data Scraper...",
    "timestamp": "2024-02-19T...",
    "req_time": "2024-02-19T..."
  }
  ```
- **Note:** Endpoint นี้มีการตั้งค่า `Cache-Control: no-store` เพื่อให้อ่านค่าล่าสุดเสมอ

---

## 📂 โครงสร้างโปรเจกต์ (Project Structure)

```
motto-service/
├── data/                    # โฟลเดอร์เก็บไฟล์ข้อมูล (ถูกสร้างอัตโนมัติ/ใช้งาน)
│   ├── motto-data.json      # ข้อมูลรถที่ Scrape ได้
│   └── motto-span-text.json # ข้อมูลราคา (ถ้ามี)
├── src/                     # Source Code หลัก
│   ├── motto-auction.js     # Logic สำหรับ Monitor การประมูล (Real-time)
│   ├── motto-data.js        # Logic สำหรับ Scrape รายการรถ
│   └── motto-price.js       # Logic สำหรับอัปเดตราคา
├── utils/                   # Helper Functions
│   └── puppeteerHelpers.js  # Utility สำหรับ Puppeteer (Wait, Scroll, Login)
├── .dockerignore            # ไฟล์ที่ระบุสิ่งที่ Docker ไม่ควร Copy
├── .env                     # ไฟล์ Config และ Secrets (สำคัญ!)
├── Dockerfile               # คำสั่งสร้าง Docker Image
├── package.json             # ข้อมูลโปรเจกต์และ Dependencies
└── server.js                # Main Server File (Express App)
```

---

## ⚠️ ข้อควรระวังและการแก้ไขปัญหา (Troubleshooting)

1.  **Browser ไม่เปิด (Puppeteer Error):**
    - หากรันบน Server/Docker ต้องใช้โหมด Headless เท่านั้น (ตั้งค่า `envHeadLess=true` หรือใช้ Docker Image ที่รองรับ)
    - หากรัน Local แล้ว Error ให้เช็คว่าลง Chrome ไว้หรือไม่

2.  **Port ถูกใช้งาน (Address already in use):**
    - เปลี่ยนค่า `PORT` ในไฟล์ `.env` เป็นเลขอื่น
    - หรือใช้คำสั่ง `kill` process เดิมที่รันอยู่

3.  **ข้อมูลไม่มา/Selector หาไม่เจอ:**
    - เว็บไซต์ต้นทางอาจมีการเปลี่ยนโครงสร้าง HTML
    - ให้ตรวจสอบ Class หรือ ID ของ Elements บนหน้าเว็บ แล้วอัปเดตค่าในไฟล์ `.env` (ส่วน Selectors)

4.  **Log ค้าง/ไม่อัปเดต:**
    - API `/motto-status` ถูกออกแบบมาให้อ่านค่าล่าสุดจาก Memory ของ Server
    - หากรันแบบ Cluster/PM2 หลาย Instance อาจทำให้ค่า Log ไม่ตรงกัน (แนะนำให้รัน 1 Instance สำหรับ Scraper)
