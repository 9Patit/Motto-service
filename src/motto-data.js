import puppeteer from "puppeteer";
import path from "path";
import fs from "fs";
import { fileURLToPath } from "url";
import { atomicWriteJSON } from "../utils/fileHelpers.js";
import {
  scrollContainerToBottom,
  waitForStableItems,
  SEC,
  acceptCookies,
} from "../utils/puppeteerHelpers.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export async function scrapeMottoData(onProgress) {
  const log = (msg) => {
    console.log(msg);
    if (onProgress) onProgress(msg);
  };
  log("Starting Motto Data Scraper...");
  let browser;
  try {
    browser = await puppeteer.launch({
      headless: process.env.envHeadLess === "true",
      executablePath: process.env.PUPPETEER_EXECUTABLE_PATH || undefined,
      args: [
        "--no-sandbox",
        "--disable-setuid-sandbox",
        "--disable-dev-shm-usage",
      ],
      defaultViewport: null,
    });

    const page = await browser.newPage();
    page.setDefaultTimeout(30_000);

    // ====== เข้าเว็บหลัก ======
    // log("Navigating to main page...");
    const mainUrl =
      process.env.URL_MOTTO_MAIN || "https://www.mottoauction.com/";
    await page.goto(mainUrl, {
      waitUntil: "domcontentloaded",
    });
    await acceptCookies(page).catch(() => {});

    // ====== ไปหน้า calendar ======
    // log("Navigating to calendar...");
    const calendarUrl =
      process.env.URL_MOTTO_CALENDAR ||
      "https://www.mottoauction.com/auction/calendar";
    await page.goto(calendarUrl, {
      waitUntil: "domcontentloaded",
    });

    // ====== ดึง auction codes ของวันแรกที่พบ ======
    // log("Finding auction codes...");
    const selectorFirstDayItems =
      process.env.SELECTOR_FIRST_DAY_ITEMS ||
      '#main-content > div.content-page > div > div.list-auction > div:nth-child(1) .item a.des[href*="/Auction/Code/"]';

    await page.waitForSelector(selectorFirstDayItems, { timeout: 10_000 });

    // ====== ดึงข้อมูลและตรวจสอบ Lane ซ้ำ ======
    // log("Checking lanes and codes...");
    const selectorItem =
      "#main-content > div.content-page > div > div.list-auction > div:nth-child(1) .item";

    const itemsData = await page.$$eval(selectorItem, (items) =>
      items.map((item) => {
        const laneEl = item.querySelector(".lane strong");
        const linkEl = item.querySelector('a.des[href*="/Auction/Code/"]');
        return {
          lane: laneEl ? laneEl.textContent.trim() : null,
          href: linkEl ? linkEl.getAttribute("href") : null,
        };
      }),
    );

    const laneCounts = {};
    itemsData.forEach((item) => {
      if (item.lane) {
        laneCounts[item.lane] = (laneCounts[item.lane] || 0) + 1;
      }
    });

    const auctionCodes = [];
    const validLanes = [];

    for (const item of itemsData) {
      if (!item.lane || !item.href) continue;

      if (laneCounts[item.lane] > 1) {
        log(
          `⚠️ Skipping duplicate lane entirely: ${item.lane} (Link: ${item.href})`,
        );
        continue;
      }

      validLanes.push(item.lane);
      const m = item.href.match(/Code\/([\w-]+)/);
      if (m) {
        auctionCodes.push(m[1]);
      }
    }

    // log(`Valid lanes: ${JSON.stringify(validLanes)}`);

    if (!auctionCodes.length) {
      log("⚠️ ไม่พบ Auction Code หรือถูกข้ามทั้งหมด");
      return;
    }

    const links = auctionCodes.map(
      (code) => `https://www.mottoauction.com/Auction/Code/${code}`,
    );

    // log(`Found ${links.length} auction links.`);

    const allData = [];
    for (const link of links) {
      // log(`Processing link: ${link}`);
      const subPage = await browser.newPage();
      subPage.setDefaultTimeout(30_000);
      try {
        // log(`Navigating to ${link}...`);
        await subPage.goto(link, { waitUntil: "domcontentloaded" });

        // ยอมรับ cookies ถ้ามี
        try {
          await subPage.waitForSelector(".cc-cookie-accept", {
            timeout: 3000,
          });
          await subPage.click(".cc-cookie-accept");
        } catch {}

        // ====== Selectors ======
        const CONTAINER = process.env.SELECTOR_CONTAINER || ".list-car";
        const ITEM = process.env.SELECTOR_ITEM || ".carlist-item";
        const NEXT_BTN =
          process.env.SELECTOR_NEXT_BTN || 'a.btn-next[ng-click="vm.next()"]';
        const COUNT_STRONG =
          process.env.SELECTOR_COUNT_STRONG || "div.count strong.ng-binding";

        // ====== จำนวนทั้งหมด ======
        // log("Checking total items...");
        try {
          await subPage.waitForSelector(COUNT_STRONG, { timeout: 10000 });
        } catch {
          log(`⚠️ Could not find item count element for ${link}, skipping...`);
          continue;
        }

        const totalItems = await subPage
          .$eval(COUNT_STRONG, (el) =>
            parseInt(el.textContent.replace(/\D+/g, ""), 10),
          )
          .catch(() => NaN);

        if (!Number.isFinite(totalItems) || totalItems <= 0) {
          log(
            `⚠️ No items found or invalid count (${totalItems}) for ${link}, skipping...`,
          );
          continue;
        }

        // log(`Found ${totalItems} items in this auction.`);
        const auctionCode = new URL(link).pathname.split("/").pop();
        const linkData = [];
        let safeGuard = 0;

        while (true) {
          if (++safeGuard > 200) break;

          // log(`Scrolling and loading items... (Page ${safeGuard})`);
          await scrollContainerToBottom(subPage, CONTAINER);
          await waitForStableItems(subPage, {
            containerSel: CONTAINER,
            itemSel: ITEM,
          });

          const pageData = await subPage.evaluate(() => {
            function getLetterGrade(score) {
              if (score === 15) return "S";
              if (score >= 13) return "A";
              if (score >= 11) return "B";
              if (score >= 9) return "C";
              if (score >= 7) return "D";
              if (score >= 5) return "E";
              return "F";
            }

            const items = document.querySelectorAll(".carlist-item");
            return Array.from(items)
              .map((item) => {
                try {
                  const lotElement = item.querySelector(
                    "h3[class^='icon-topic-']",
                  );
                  const engineElement = item.querySelector(
                    ".engine-reg p strong.ng-binding",
                  );
                  const gearElement = item.querySelector(
                    ".spec .row:nth-child(1) p:nth-child(2) strong.ng-binding",
                  );
                  const colourElement = item.querySelector(
                    ".spec .row:nth-child(1) p:nth-child(3) strong.ng-binding",
                  );
                  const mileageElement = item.querySelector(
                    ".spec .row:nth-child(1) p:nth-child(4) strong.ng-binding",
                  );
                  const locationElement = item.querySelector(
                    ".spec .row:nth-child(2) p:nth-child(4) strong.ng-binding",
                  );

                  const stars = Array.from(
                    item.querySelectorAll(".col-4 .stars.ng-binding"),
                  ).map((el) => parseFloat(el.textContent.trim() || "0"));
                  const [rawStructure = 0, rawCabin = 0, rawEngine = 0] = stars;

                  let finalGrade;
                  if (rawStructure === 0 && rawCabin === 0 && rawEngine === 0) {
                    finalGrade = "N/A";
                  } else {
                    const totalGrade =
                      rawStructure * 1.2 + rawCabin * 0.6 + rawEngine * 1.2;
                    finalGrade = getLetterGrade(totalGrade);
                  }

                  const lotRaw = lotElement?.childNodes?.[0]?.textContent || "";
                  const lot = lotRaw.split("|")[0].replace("LOT", "").trim();
                  const data = lotRaw.split("|")[1]?.trim() || "";
                  const typeCode =
                    lotElement?.className
                      .match(/icon-topic-(\w)/)?.[1]
                      ?.toUpperCase() || "";

                  const typeMap = {
                    G: "Good condition",
                    U: "Unmoveable",
                    N: "Not responsible",
                    W: "Water damaged",
                    S: "Salvage",
                  };
                  const type = typeMap[typeCode] || "N/A";

                  return {
                    lot,
                    data,
                    grade: finalGrade,
                    engine:
                      engineElement?.innerText.split(" ")[0]?.trim() || "",
                    gear: gearElement?.innerText.trim() || "",
                    colour: colourElement?.innerText.trim() || "",
                    mileage: mileageElement?.innerText.trim() || "",
                    location: locationElement?.innerText.trim() || "",
                    type,
                    start_price: "",
                    status: "",
                    price: "",
                    date: new Date().toISOString().split("T")[0],
                  };
                } catch {
                  return null;
                }
              })
              .filter(Boolean);
          });

          linkData.push(...pageData);

          if (Number.isFinite(totalItems) && linkData.length >= totalItems)
            break;

          const canNext = await subPage.evaluate((sel) => {
            const btn = document.querySelector(sel);
            return !!(btn && !btn.classList.contains("disabled"));
          }, NEXT_BTN);
          if (!canNext) break;

          const firstH3Before = await subPage
            .$eval(ITEM + " h3", (el) => el.textContent)
            .catch(() => "");
          await subPage.click(NEXT_BTN);
          await subPage
            .waitForFunction(
              (sel, prevText) => {
                const h3 = document.querySelector(sel + " h3");
                return h3 && h3.textContent !== prevText;
              },
              { timeout: SEC(20) },
              ITEM,
              firstH3Before,
            )
            .catch(() => {});
        }

        for (const r of linkData) r._id = `${auctionCode}|${r.lot}`;
        allData.push(...linkData);
      } catch (err) {
        log(`❌ Error processing link ${link}: ${err.message}`);
      } finally {
        await subPage.close().catch(() => {});
      }
    }

    // ====== รวมกับข้อมูลเก่า ======
    // log("Merging data with existing records...");
    const outputFilePath = path.join(
      __dirname,
      "..",
      "data",
      "motto-data.json",
    );
    let outputData = [];
    if (fs.existsSync(outputFilePath)) {
      try {
        outputData = JSON.parse(
          await fs.promises.readFile(outputFilePath, "utf-8"),
        );
      } catch {}
    }

    const map = new Map(outputData.map((x) => [x._id || `${x.lot}`, x]));
    for (const x of allData) {
      const key = x._id || `${x.lot}`;
      const existing = map.get(key) || {};
      // ถ้ามีข้อมูลใหม่ ให้ทับของเดิม แต่ถ้าของเดิมมี status/price อยู่แล้วและของใหม่เป็นค่าว่าง ก็ให้เก็บของเดิมไว้
      const merged = { ...existing, ...x };
      if (existing.status && !x.status) merged.status = existing.status;
      if (existing.price && !x.price) merged.price = existing.price;
      if (existing.start_price && !x.start_price)
        merged.start_price = existing.start_price;
      map.set(key, merged);
    }
    const finalArray = Array.from(map.values());

    await atomicWriteJSON(outputFilePath, finalArray);
    log(`Motto Data Scraper Finished. Total items saved: ${finalArray.length}`);
    return finalArray;
  } finally {
    if (browser) await browser.close().catch(() => {});
  }
}
