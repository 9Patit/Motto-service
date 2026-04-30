import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const inputFile = path.join(__dirname, "รวม.json");
const outputFile = path.join(__dirname, "รวม.csv");

try {
  // 1. อ่านไฟล์ JSON
  const rawData = JSON.parse(fs.readFileSync(inputFile, "utf8"));

  let cars = [];
  if (Array.isArray(rawData)) {
    for (const item of rawData) {
      let foundArray = false;
      for (const key in item) {
        if (Array.isArray(item[key])) {
          cars = cars.concat(item[key]);
          foundArray = true;
        }
      }
      if (!foundArray && item.data) {
        cars.push(item);
      }
    }
  } else {
    cars = [rawData];
  }

  const makeMap = {
    ฮอนด้า: "HONDA",
    โตโยต้า: "TOYOTA",
    นิสสัน: "NISSAN",
    มิตซูบิชิ: "MITSUBISHI",
    มาสด้า: "MAZDA",
    อีซูซุ: "ISUZU",
    ฟอร์ด: "FORD",
    เชฟโรเลต: "CHEVROLET",
    ซูซูกิ: "SUZUKI",
    ฮุนได: "HYUNDAI",
    เกีย: "KIA",
    เอ็มจี: "MG",
    บีเอ็มดับเบิลยู: "BMW",
    เบนซ์: "MERCEDES-BENZ",
    "เมอร์เซเดส-เบนซ์": "MERCEDES-BENZ",
    ออร่า: "ORA",
    เนต้า: "NETA",
    บีวายดี: "BYD",
    ฮาวาล: "HAVAL",
    วอลโว่: "VOLVO",
    ทาทา: "TATA",
    เปอโยต์: "PEUGEOT",
    ปอร์เช่: "PORSCHE",
    ออดี้: "AUDI",
    เลกซัส: "LEXUS",
    ซูบารุ: "SUBARU",
    มินิ: "MINI",
    โฟล์คสวาเกน: "VOLKSWAGEN",
    ยามาฮ่า: "YAMAHA",
    วู่หลิง: "WULING",
  };

  function formatPrice(priceStr) {
    if (!priceStr || priceStr === "") return "-";
    let cleaned = String(priceStr).replace(/,/g, "").trim();
    let num = Number(cleaned);
    return isNaN(num) ? priceStr || "-" : num.toLocaleString("en-US");
  }

  function parseData(dataStr) {
    dataStr = dataStr || "";
    const match = dataStr.match(/^(\d{4})\s+([^\s]+)\s+(.*)$/);
    if (!match) return { year: "-", make: "-", model: "-", trim: "-" };

    let year = match[1];
    let makeRaw = match[2];
    let rest = match[3];
    let make = makeMap[makeRaw] || makeRaw.toUpperCase();

    let model = "";
    let trim = "";
    const multiWordModels = [
      "PCX 160",
      "CR-V",
      "HR-V",
      "BR-V",
      "WR-V",
      "CX-3",
      "CX-5",
      "CX-8",
      "COROLLA ALTIS",
      "NETA V",
      "GOODCAT",
      "ATTO 3",
      "ATTO3",
      "X-TRAIL",
      "MU-X",
      "D-MAX",
      "CITY HATCHBACK",
      "YARIS ATIV",
      "CIVIC HATCHBACK",
    ];

    let foundMultiWord = false;
    for (const mw of multiWordModels) {
      if (rest.toUpperCase().startsWith(mw)) {
        model = mw.toUpperCase();
        trim = rest.substring(mw.length).trim();
        foundMultiWord = true;
        break;
      }
    }

    if (!foundMultiWord) {
      const restMatch = rest.match(/^([^\s]+)\s*(.*)$/);
      if (restMatch) {
        model = restMatch[1].toUpperCase();
        trim = restMatch[2].trim();
      } else {
        model = rest.toUpperCase();
      }
    }
    return { year, make, model: model || "-", trim: trim || "-" };
  }

  // --- เริ่มสร้างเนื้อหา CSV ---

  // ใส่ BOM (\ufeff) เพื่อให้ Excel เปิดแล้วไม่เป็นภาษาต่างดาว (รองรับภาษาไทย)
  let csvContent = "\ufeff";

  // ส่วนหัว (Header)
  const headers = [
    "Make",
    "Model",
    "Year",
    "Trim",
    "Mileage",
    "Type",
    "Price",
    "Source",
    "Source type",
    "Location",
    "as of date",
  ];
  csvContent += headers.join(",") + "\n";

  // ฟังก์ชันช่วยจัดการเครื่องหมาย " ในข้อความ เพื่อไม่ให้ CSV พัง
  const escapeCSV = (str) => {
    let text = String(str || "-").replace(/"/g, '""'); // ถ้ามี double quote ให้ซ้อนสองตัว
    return `"${text}"`; // ครอบด้วย double quote เสมอ
  };

  for (const car of cars) {
    let { year, make, model, trim } = parseData(car.data);

    // รวม Data Row
    const row = [
      escapeCSV(make.toLowerCase()),
      escapeCSV(model.toLowerCase()),
      escapeCSV(year.toLowerCase()),
      escapeCSV(trim.toLowerCase()),
      escapeCSV(String(car.mileage || "-").toLowerCase()),
      escapeCSV(String(car.type || "-").toLowerCase()),
      escapeCSV(formatPrice(car.price)),
      escapeCSV("motto"),
      escapeCSV("auction"),
      escapeCSV(String(car.location || "-").toLowerCase()),
      escapeCSV(String(car.date || "-").toLowerCase()),
    ];

    csvContent += row.join(",") + "\n";
  }

  // เขียนลงไฟล์ .csv
  fs.writeFileSync(outputFile, csvContent, "utf8");

  console.log("------------------------------------------");
  console.log(`✅ ดำเนินการเสร็จสิ้น!`);
  console.log(`📊 จำนวนข้อมูล: ${cars.length} รายการ`);
  console.log(`📁 ไฟล์ที่ได้: ${outputFile}`);
  console.log("------------------------------------------");
} catch (err) {
  console.error("❌ เกิดข้อผิดพลาด:", err);
}
