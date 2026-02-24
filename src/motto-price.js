import fs from "fs";
import path from "path";

const SPAN_TEXT_PATH = path.resolve("data", "motto-span-text.json");
const DATA_PATH = path.resolve("data", "motto-data.json");

function analyzeAuctionLogs(logs) {
  let status = "unsold";
  let finalPrice = 0;
  let startPrice = 0;
  let maxBid = 0;

  const extractAmount = (text) => {
    if (!text) return 0;
    const cleanText = text.replace(/,/g, "");
    const match = cleanText.match(/THB\s*(\d+)/i);
    return match ? parseInt(match[1]) : 0;
  };

  for (const log of logs) {
    const currentAmount = extractAmount(log);

    // เก็บราคาแรกที่พบเป็นราคาเริ่มต้น
    if (!startPrice && currentAmount > 0) {
      startPrice = currentAmount;
    }

    if (log.toLowerCase().includes("sold lot")) {
      status = "sold";
      finalPrice = currentAmount;
      break;
    }

    if (log.toLowerCase().includes("not sold")) {
      status = "unsold";
      if (currentAmount > maxBid) maxBid = currentAmount;
    }
    if (currentAmount > maxBid) {
      maxBid = currentAmount;
    }
  }
  if (status !== "sold" && maxBid > 0) {
    finalPrice = maxBid;
  }

  return { status, finalPrice, startPrice };
}

export async function updateMottoData(onProgress) {
  const log = (msg) => {
    console.log(msg);
    if (onProgress) onProgress(msg);
  };
  log("Starting Motto Price Update...");
  let matchedCount = 0;
  let unmatchedCount = 0;

  try {
    if (!fs.existsSync(SPAN_TEXT_PATH)) {
      throw new Error(`ไม่พบไฟล์: ${SPAN_TEXT_PATH}`);
    }
    if (!fs.existsSync(DATA_PATH)) {
      throw new Error(`ไม่พบไฟล์: ${DATA_PATH}`);
    }

    const spanTextData = JSON.parse(fs.readFileSync(SPAN_TEXT_PATH, "utf8"));
    const mottoData = JSON.parse(fs.readFileSync(DATA_PATH, "utf8"));

    const spanKeys = Object.keys(spanTextData);

    const updatedData = mottoData.map((item) => {
      const toNum = (v) => {
        if (typeof v === "number") return v;
        if (typeof v === "string") {
          const n = parseInt(v.replace(/,/g, ""));
          return isNaN(n) ? 0 : n;
        }
        return 0;
      };
      const currentPrice = toNum(item.price);
      const currentStartPrice = toNum(item.start_price);

      const lotMatch = (item.lot || "").match(/\d+/);
      const lotNumber = lotMatch ? lotMatch[0] : null;

      if (!lotNumber) {
        unmatchedCount++;
        return { ...item, price: currentPrice, start_price: currentStartPrice };
      }

      const matchingKey = spanKeys.find((key) => {
        const keyMatch = key.match(/ลำดับที่\s*(\d+)/) || key.match(/^(\d+)$/);
        const keyLotNumber = keyMatch ? keyMatch[1] : null;
        return keyLotNumber === lotNumber;
      });

      if (matchingKey) {
        matchedCount++;
        const logs = spanTextData[matchingKey];
        const { status, finalPrice, startPrice } = analyzeAuctionLogs(logs);

        return {
          ...item,
          status: status,
          price: finalPrice,
          start_price: startPrice,
        };
      }

      unmatchedCount++;
      return {
        ...item,
        price: currentPrice,
        start_price: currentStartPrice,
      };
    });

    fs.writeFileSync(DATA_PATH, JSON.stringify(updatedData, null, 2), "utf8");

    const soldCount = updatedData.filter(
      (i) => (i.status || "").toLowerCase() === "sold",
    ).length;
    const unsoldCount = updatedData.filter(
      (i) => (i.status || "").toLowerCase() === "unsold",
    ).length;

    const summary = [
      "Motto Price Update Finished.",
      `Total items: ${updatedData.length}`,
      `Matched: ${matchedCount}`,
      `Unmatched: ${unmatchedCount}`,
      `Sold: ${soldCount}`,
      `Unsold: ${unsoldCount}`,
    ].join("\n");
    log(summary);
  } catch (err) {
    console.error("Error updating motto data:", err.message);
    log(`Error: ${err.message}`);
    throw err;
  }
}
