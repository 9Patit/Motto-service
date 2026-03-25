# Stage 1: Build stage
FROM node:20-bookworm-slim AS builder

WORKDIR /app

# ตั้งค่าให้ข้ามการโหลด Chromium ตอน npm install เพื่อประหยัดเวลาและพื้นที่
ENV PUPPETEER_SKIP_CHROMIUM_DOWNLOAD=true

# Copy package files และลง dependencies
COPY package*.json ./
RUN npm install

# Copy source code ทั้งหมด
COPY . .

# Stage 2: Final stage (Runtime)
FROM node:20-bookworm-slim

# ติดตั้ง Chromium และ Dependencies ที่จำเป็นสำหรับ Debian Bookworm
RUN apt-get update && apt-get install -y \
    wget \
    gnupg \
    ca-certificates \
    procps \
    libnss3 \
    libatk1.0-0 \
    libatk-bridge2.0-0 \
    libcups2 \
    libdrm2 \
    libxcomposite1 \
    libxdamage1 \
    libxext6 \
    libxfixes3 \
    libxrandr2 \
    libgbm1 \
    libasound2 \
    libpangocairo-1.0-0 \
    libxshmfence1 \
    libx11-xcb1 \
    chromium \
    fonts-liberation \
    --no-install-recommends \
    && rm -rf /var/lib/apt/lists/*

# ตั้งค่าให้ Puppeteer ใช้ Chrome ที่ติดตั้งมากับระบบ (ลดขนาด Image ไม่ต้องโหลดเพิ่ม)
ENV PUPPETEER_SKIP_CHROMIUM_DOWNLOAD=true \
    PUPPETEER_EXECUTABLE_PATH=/usr/bin/chromium \
    NODE_ENV=production

WORKDIR /app

# ดึงเฉพาะไฟล์ที่ Build เสร็จแล้วมาจาก Stage แรก
COPY --from=builder /app .

# จัดการ Permission ของโฟลเดอร์ data ให้ user 'node' (ซึ่งมีมาให้แล้วใน image นี้)
RUN mkdir -p /app/data && chown -R node:node /app

# สลับจาก root มาเป็น user node เพื่อความปลอดภัยสูงสุด
USER node

# Port ที่ Server รัน (อ้างอิงจาก server.js ของคุณ)
EXPOSE 3001

CMD ["node", "server.js"]