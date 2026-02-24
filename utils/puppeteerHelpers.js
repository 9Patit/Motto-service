import puppeteer from "puppeteer";

// utils/puppeteerHelpers.js

// ---------- ฟังก์ชัน delay ----------
export const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// ---------- ฟังก์ชันแปลงวินาทีเป็นมิลลิวินาที ----------
export const SEC = (n) => n * 1000;

// ---------- เลื่อน container ไปด้านล่างสุด ----------
export async function scrollContainerToBottom(
  page,
  containerSel,
  step = 800,
  maxSteps = 200,
) {
  await page.evaluate(
    async (sel, step, maxSteps) => {
      const el =
        document.querySelector(sel) ||
        document.scrollingElement ||
        document.body;
      let steps = 0;
      while (steps++ < maxSteps) {
        const prev = el.scrollHeight;
        el.scrollTo({ top: el.scrollHeight, behavior: "instant" });
        await new Promise((r) => setTimeout(r, 250));
        if (el.scrollHeight === prev) break;
      }
    },
    containerSel,
    step,
    maxSteps,
  );
}

// ---------- รอจนกว่า item ใน container จะนิ่ง (ไม่เพิ่มขึ้น) ----------
export async function waitForStableItems(
  page,
  { containerSel, itemSel, stableMs = 1500, maxWait = SEC(30) },
) {
  const start = Date.now();
  let lastCount = -1;
  let lastChange = Date.now();

  while (Date.now() - start < maxWait) {
    await page.evaluate((sel) => {
      const el =
        document.querySelector(sel) ||
        document.scrollingElement ||
        document.body;
      el.scrollTo(0, el.scrollHeight);
    }, containerSel);

    await delay(400);

    const count = await page
      .$$eval(itemSel, (els) => els.length)
      .catch(() => 0);

    if (count !== lastCount) {
      lastCount = count;
      lastChange = Date.now();
    }
    if (Date.now() - lastChange >= stableMs) return count;
  }
  return lastCount;
}

// ---------- ฟังก์ชันยอมรับคุกกี้ (ถ้ามี) ----------
export async function acceptCookies(
  page,
  selector = ".cc-cookie-accept",
  timeout = 5000,
) {
  try {
    await page.waitForSelector(selector, { timeout });
    await page.click(selector);
    await page.waitForSelector(selector, { hidden: true, timeout });
  } catch {
    // เงียบไปถ้าไม่มี cookies popup
  }
}

// ---------- ฟังก์ชันเปิด browser ด้วย puppeteer ----------
export async function launchBrowser() {
  return puppeteer.launch({
    // ดึงค่าจาก ENV หรือ Default เป็น Headless
    headless: process.env.envHeadLess === "true" || "new",
    executablePath: process.env.PUPPETEER_EXECUTABLE_PATH || undefined,
    defaultViewport: null,
    args: [
      "--start-maximized",
      "--no-sandbox", // จำเป็นสำหรับ Docker
      "--disable-setuid-sandbox", // จำเป็นสำหรับ Docker
      "--disable-dev-shm-usage", // บังคับใช้หน่วยความจำหลักแทน /dev/shm
      "--disable-gpu", // แนะนำสำหรับการรันบน Server ที่ไม่มี GPU
    ],
  });
}
