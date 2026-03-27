const fs = require("fs");
const path = require("path");

const inputFile = path.join(__dirname, "รวม.json");
const outputFile = path.join(__dirname, "รวม.md");

try {
  // 1. อ่านไฟล์ JSON
  const rawData = JSON.parse(fs.readFileSync(inputFile, "utf8"));

  // แปลงโครงสร้าง object/array ให้อยู่ในหน้าตาที่วนลูปได้ง่าย
  let cars = [];
  if (Array.isArray(rawData)) {
    for (const item of rawData) {
      for (const key in item) {
        if (Array.isArray(item[key])) {
          cars = cars.concat(item[key]);
        } else if (item.data) {
          cars.push(item);
        }
      }
    }
  } else {
    cars = rawData; // ในกรณีที่ไฟล์ JSON เป็น Array แบบตรงๆ อยู่แล้ว
  }

  // Map แปลงชื่อยี่ห้อ (Make) เป็นภาษาอังกฤษพิมพ์ใหญ่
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

  // ฟังก์ชันสำหรับใส่คอมมาตัวเลข ราคา (Price)
  function formatPrice(priceStr) {
    if (!priceStr || priceStr === "") return "-";
    let cleaned = String(priceStr).replace(/,/g, "").trim();
    let num = Number(cleaned);
    if (isNaN(num)) return priceStr || "-";
    return num.toLocaleString("en-US"); // เติมคอมมา ให้ถูกต้อง
  }

  // ฟังก์ชันจัดการ Data Extraction จากคีย์ "data"
  function parseData(dataStr) {
    dataStr = dataStr || "";
    // ตรวจจับ: [4 หลักของปี] [ยี่ห้อ (ไม่เว้นวรรค)] [ข้อความส่วนที่เหลือ]
    const match = dataStr.match(/^(\d{4})\s+([^\s]+)\s+(.*)$/);
    if (!match) {
      return { year: "-", make: "-", model: "-", trim: "-" };
    }

    let year = match[1];
    let makeRaw = match[2];
    let rest = match[3];

    let make = makeMap[makeRaw] || makeRaw.toUpperCase();

    let model = "";
    let trim = "";

    // ป้องกันปัญหารุ่นรถที่มีมากกว่า 1 คำหรือมีขีดกลาง (เช่น PCX 160, NETA V, COROLLA ALTIS, CR-V, HR-V)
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

    // ถ้ารุ่นไม่ได้มาจากเคสพิเศษด้านบน, ให้ดึงข้อความก้อนแรกจนถึง Space ถัดไปมาเป็น Model
    if (!foundMultiWord) {
      const restMatch = rest.match(/^([^\s]+)\s*(.*)$/);
      if (restMatch) {
        model = restMatch[1].toUpperCase();
        trim = restMatch[2].trim();
      } else {
        model = rest.toUpperCase();
      }
    }

    trim = trim || "-";

    return { year, make, model, trim };
  }

  // 2. สร้างหน้าตาเริ่มต้นของ Markdown (YAML Frontmatter + H1 + Context Paragraph)
  let mdContent = '---\n';
  mdContent += 'title: "ข้อมูลรถยนต์ประมูล"\n';
  mdContent += 'category: "Car Auction"\n';
  mdContent += 'tags: ["used cars", "auction", "auto data"]\n';
  mdContent += '---\n\n';
  
  mdContent += '# ข้อมูลรถยนต์ประมูล\n\n';
  mdContent += 'ตารางสรุปรายละเอียดรถยนต์ที่เข้าประมูล ประกอบไปด้วยข้อมูลสำคัญ ได้แก่ ยี่ห้อรถ (Make), รุ่น (Model), ปีที่ผลิต (Year), รุ่นย่อย (Trim), ระยะทาง (Mileage), เกรดสภาพรถ (Type), ราคาประเมิน (Price), สถานที่จัดประมูล (Location), และวันที่อัพเดทข้อมูล\n\n';

  // โครงสร้างความกว้างตารางระดับเริ่มต้น (Headers)
  mdContent += '| Make | Model | Year | Trim | Mileage | Type | Price | Source | Source type | Location | as of date |\n';
  mdContent += '|---|---|---|---|---|---|---|---|---|---|---|\n';

  // 3. วนลูปและประกอบ Content
  for (const car of cars) {
    const { year, make, model, trim } = parseData(car.data);
    let price = formatPrice(car.price);
    let date = car.date || '-';
    let type = car.type || '-'; // เพิ่มค่าจาก "type"
    let mileage = car.mileage || '-'; // เพิ่มค่าจาก "mileage"
    let source = 'auction';     // Source Fixed Value
    let sourceType = 'N/A'; // N/A fixed value unless told otherwise
    let location = car.location || '-';
    
    mdContent += `| ${make} | ${model} | ${year} | ${trim} | ${mileage} | ${type} | ${price} | ${source} | ${sourceType} | ${location} | ${date} |\n`;
  }

  // 4. เขียนทับลงไฟล์ รวม.md
  fs.writeFileSync(outputFile, mdContent, "utf8");
  console.log(
    `ดำเนินการเสร็จสิ้น! สร้างไฟล์เรียบร้อย จำนวนข้อมูลทั้งหมด: ${cars.length} รายการ -> ${outputFile}`,
  );
} catch (err) {
  console.error("เกิดข้อผิดพลาดในการประมวลผล:", err);
}
