import puppeteer from "puppeteer";
import fs from "fs";
import path from "path";
import readline from "readline"; // เพิ่มสำหรับรับค่าจากคีย์บอร์ด

const PRICE_BOX =
  process.env.SELECTOR_PRICE_BOX ||
  "div.min-h-0.flex-1.overflow-y-auto.p-2.text-xs.sm\\:p-3";
const SPAN_TEXT =
  process.env.SELECTOR_SPAN_TEXT || "span.inline-block.break-all.pl-1";
const FINISHED_KEY =
  process.env.SELECTOR_FINISHED_KEY || "label.auction_has_ended";
const EXTRA_TEXT =
  process.env.SELECTOR_EXTRA_TEXT ||
  'div[class~="leading-none"][class~="text-gray-500"]';

async function watchUntilIdle(
  page,
  { checkInterval = 1000, pollMs = 300, log } = {},
) {
  // การตั้งค่า Timeout
  const IDLE_LIMIT = 15 * 60 * 1000; // 15 นาทีในหน่วยมิลลิวินาที
  let lastDataTimestamp = Date.now(); // เก็บเวลาล่าสุดที่มีข้อมูลใหม่เข้ามา

  try {
    if (log) log("Waiting for price box...");
    await page.waitForSelector(PRICE_BOX, { timeout: 60_000 });
  } catch (err) {
    console.error("[Error] ไม่พบ PRICE_BOX:", err?.message || err);
    return {};
  }

  const laneTexts = {};
  const seen = new Set();
  let stop = false;
  let allLanesFinished = false;

  // --- ระบบตรวจจับการกดปุ่ม 's' เพื่อหยุดด้วยตัวเอง ---
  if (process.stdin.isTTY) {
    readline.emitKeypressEvents(process.stdin);
    process.stdin.setRawMode(true);
    process.stdin.on("keypress", (str, key) => {
      // กดปุ่ม 's' เพื่อสั่งหยุดงานและรันส่วนต่อไป
      if (key.name === "s") {
        if (log)
          log("\n[Manual Stop] User pressed 's'. Stopping and saving data...");
        stop = true;
      }
      // Ctrl+C สำหรับปิดโปรแกรมทั้งหมด
      if (key.ctrl && key.name === "c") {
        process.exit();
      }
    });
    if (log)
      log(
        ">>> [INFO] กดปุ่ม 's' เพื่อหยุดการดึงข้อมูลและรันขั้นตอนต่อไปได้ทันที <<<",
      );
  }

  const bindingName = `__spanEvent_${Date.now()}`;
  const statusBinding = `__statusEvent_${Date.now()}`;

  // Binding สำหรับรับข้อความ
  await page.exposeFunction(bindingName, (text, lane) => {
    const clean = (text || "").trim();
    if (!clean || seen.has(lane + clean)) return;

    // อัปเดตเวลาเมื่อมีข้อมูลใหม่ (ทำให้ Idle Timeout เริ่มนับหนึ่งใหม่)
    lastDataTimestamp = Date.now();

    seen.add(lane + clean);
    if (!laneTexts[lane]) laneTexts[lane] = [];
    laneTexts[lane].push(clean);
    if (log) log(`[${lane}] New data: ${clean}`);
  });

  // Binding สำหรับรับสถานะการจบประมูล
  await page.exposeFunction(statusBinding, (isFinished) => {
    if (isFinished && !allLanesFinished) {
      allLanesFinished = true;
    }
  });

  await page.evaluate(
    (SPAN, POLL, BINDING_NAME, STATUS_BINDING, FINISHED_KEY, EXTRA_TEXT) => {
      const getLaneContainers = () =>
        [
          ...document.querySelectorAll('[id^="primary-lane-container"]'),
          ...document.querySelectorAll(
            "#secondary-lane-container > div[data-v-b3a049af]",
          ),
        ].filter((el) => el.offsetParent !== null);

      const getLaneName = (container) => {
        const strongName = container.querySelector("p strong");
        if (strongName) return strongName.textContent.trim();
        const h3 = container.querySelector("h3");
        return h3 ? h3.textContent.trim() : "unknown";
      };

      const emit = (el, lane) => {
        const raw = (el.textContent || "").trim();
        if (raw && window[BINDING_NAME]) window[BINDING_NAME](raw, lane);
      };

      const scanAll = () => {
        const containers = getLaneContainers();
        let finishedLanes = 0;

        for (const container of containers) {
          const lane = getLaneName(container);

          container.querySelectorAll(SPAN).forEach((el) => emit(el, lane));
          container
            .querySelectorAll(EXTRA_TEXT)
            .forEach((el) => emit(el, lane));

          if (container.querySelector(`[data-loman-key="${FINISHED_KEY}"]`)) {
            finishedLanes++;
          }
        }

        const isAllDone =
          containers.length > 0 && finishedLanes === containers.length;
        if (window[STATUS_BINDING]) window[STATUS_BINDING](isAllDone);
      };

      scanAll();
      const pollId = window.setInterval(scanAll, POLL);

      window.__auctionStop = () => {
        clearInterval(pollId);
      };
    },
    SPAN_TEXT,
    pollMs,
    bindingName,
    statusBinding,
    FINISHED_KEY,
    EXTRA_TEXT,
  );

  // --- Loop ตรวจสอบเงื่อนไขการหยุด ---
  while (!stop) {
    await new Promise((r) => setTimeout(r, checkInterval));

    const now = Date.now();
    const idleTime = now - lastDataTimestamp;

    // 1. ตรวจพบว่าจบทุกเลนจากหน้าเว็บ
    if (allLanesFinished) {
      if (log) log("All lanes finished (Detected by DOM). Stopping...");
      stop = true;
    }
    // 2. ข้อมูลนิ่งเกิน 15 นาที
    else if (idleTime > IDLE_LIMIT) {
      if (log)
        log(`Idle Timeout: ข้อมูลไม่มีการอัปเดตเกิน 15 นาที. Stopping...`);
      stop = true;
    }
  }

  // คืนค่า Terminal สู่โหมดปกติ
  if (process.stdin.isTTY) {
    process.stdin.setRawMode(false);
    process.stdin.removeAllListeners("keypress");
  }

  try {
    await page.evaluate(() => window.__auctionStop && window.__auctionStop());
  } catch {}
  return laneTexts;
}

export async function scrapeMottoAuction(onProgress) {
  const log = (msg) => {
    console.log(msg);
    if (onProgress) onProgress(msg);
  };

  const isHeadless = process.env.envHeadLess === "true";

  const browser = await puppeteer.launch({
    headless: isHeadless ? "new" : false,
    executablePath: process.env.PUPPETEER_EXECUTABLE_PATH || undefined,
    defaultViewport: null,
    args: [
      "--no-sandbox",
      "--disable-setuid-sandbox",
      "--disable-dev-shm-usage",
      isHeadless ? "--window-size=1920,1080" : "--start-maximized",
    ],
  });

  try {
    log("Launching browser...");
    const page = await browser.newPage();

    await page.setUserAgent(
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
    );

    if (isHeadless) {
      await page.setViewport({ width: 1920, height: 1080 });
    }

    const loginUrl =
      process.env.URL_MOTTO_AUCTION_LOGIN ||
      "https://motto-onprem.auction.innorithm.co/";

    log(`Navigating to ${loginUrl}...`);
    await page.goto(loginUrl, {
      waitUntil: "networkidle2",
      timeout: 60000,
    });

    const email = process.env.mottoUser;
    const password = process.env.mottoPassword;

    log("Logging in...");
    await page.waitForSelector('input[type="email"]');
    await page.type('input[type="email"]', email, { delay: 40 });
    await page.type('input[type="password"]', password, { delay: 40 });
    await page.click('button[type="submit"]');

    try {
      log("Checking for consent button...");
      await page.waitForSelector('button[data-loman-key="button.consent"]', {
        timeout: 5000,
      });
      await page.click('button[data-loman-key="button.consent"]');
    } catch {
      // Ignore
    }

    log("Starting auction watch...");
    const texts = await watchUntilIdle(page, {
      checkInterval: 1000,
      log,
    });

    log(`Collected data from ${Object.keys(texts).length} lanes.`);

    const outFile = path.resolve(process.cwd(), "data", "motto-span-text.json");
    fs.mkdirSync(path.dirname(outFile), { recursive: true });
    fs.writeFileSync(outFile, JSON.stringify(texts, null, 2), "utf8");

    log("Data saved to motto-span-text.json");

    return {
      success: true,
      total: Object.keys(texts).length,
      file: outFile,
    };
  } catch (err) {
    log(`Error: ${err.message}`);
    return { success: false, error: err.message };
  } finally {
    log("Closing browser...");
    await browser.close();
  }
}
