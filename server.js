import express from "express";
import dotenv from "dotenv";
import fs from "fs";
import path from "path";
import { scrapeMottoAuction } from "./src/motto-auction.js";
import { scrapeMottoData } from "./src/motto-data.js";
import { updateMottoData } from "./src/motto-price.js";

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3001;

app.use(express.json());

let statusStore = {
  latestLog: "No process running",
  timestamp: new Date(),
};

const updateStatus = (msg) => {
  statusStore.latestLog = msg;
};

app.get("/", (req, res) => {
  res.send({
    status: "Motto Service is Running",
    port: PORT,
    timestamp: new Date(),
  });
});

app.get("/motto-data", async (req, res) => {
  try {
    const filePath = path.resolve(process.cwd(), "data", "motto-data.json");
    const spanTextPath = path.resolve(
      process.cwd(),
      "data",
      "motto-span-text.json",
    );

    if (!fs.existsSync(filePath)) {
      return res
        .status(404)
        .json({ success: false, message: "Data not found" });
    }

    const data = await fs.promises.readFile(filePath, "utf-8");
    res.json(JSON.parse(data));

    await fs.promises.writeFile(filePath, "[]", "utf-8");
    if (fs.existsSync(spanTextPath)) {
      await fs.promises.writeFile(spanTextPath, "{}", "utf-8");
    }
    console.log("\x1b[32m[Success]\x1b[0m Data sent and files cleared.");
  } catch (error) {
    console.error("Error sending data:", error);
    if (!res.headersSent) {
      res.status(500).json({ success: false, error: error.message });
    }
  }
});

app.get("/motto-scraper", (req, res) => {
  (async () => {
    try {
      updateStatus("Starting Motto Data Scraper...");
      await scrapeMottoData(updateStatus);

      updateStatus("Starting Auction Scraper...");
      await scrapeMottoAuction(updateStatus);

      updateStatus("Updating Prices...");
      await updateMottoData(updateStatus);

      updateStatus("All Processes Completed Successfully");
    } catch (error) {
      console.error("\x1b[31m[Process Error]\x1b[0m", error);
      updateStatus(`Fatal Error: ${error.message}`);
    }
  })();

  res.json({
    success: true,
    message: "Scraping process started in background",
  });
});

const SERVER_ID = Math.random().toString(36).substring(7);

app.get("/motto-status", (req, res) => {
  const currentLog = statusStore.latestLog;
  const currentTime = statusStore.timestamp;

  console.log(
    `\x1b[35m[API-GET]\x1b[0m Request received. Server: ${SERVER_ID} | Log: ${currentLog}`,
  );

  res.set(
    "Cache-Control",
    "no-store, no-cache, must-revalidate, proxy-revalidate",
  );
  res.set("Pragma", "no-cache");
  res.set("Expires", "0");

  res.json({
    server_id: SERVER_ID,
    latest_log: currentLog,
    timestamp: currentTime,
    req_time: new Date(),
  });
});

app.post("/motto-status", (req, res) => {
  const currentLog = statusStore.latestLog;

  res.set("Cache-Control", "no-store");
  res.json({
    currentLog,
  });
});

app.listen(PORT, () => {
  console.log(
    `\x1b[32m[Motto-Service]\x1b[0m Server running on port ${PORT} (ID: ${SERVER_ID})`,
  );
});
