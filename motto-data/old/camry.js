const fs = require("fs");
const path = require("path");

// ไดเร็กทอรีที่เรากำลังทำงานอยู่ (ปัจจุบัน)
const directoryPath = __dirname;
// กำหนดชื่อและที่อยู่ของไฟล์ปลายทางสำหรับบันทึกผลลัพธ์
const outputFile = path.join(directoryPath, "camry.json");

// ค้นหาไฟล์ทั้งหมดในไดเร็กทอรีปัจจุบัน
fs.readdir(directoryPath, (err, files) => {
  if (err) {
    return console.error("ไม่สามารถอ่านไดเร็กทอรีได้:", err);
  }

  // กรองหาเฉพาะไฟล์ที่เป็นนามสกุล .json ทั้งหมด
  // โดยข้ามไฟล์ที่เป็นเป้าหมายสุดท้าย (camry.json) เพื่อไม่ให้อ่านไฟล์ตัวเองที่กำลังจะสร้างหรือเคยสร้างไว้แล้วซ้ำ
  const jsonFiles = files.filter(
    (file) =>
      path.extname(file).toLowerCase() === ".json" && file !== "camry.json",
  );

  // สร้างอาร์เรย์สำหรับเก็บข้อมูลที่ตรงตามเงื่อนไข
  let allMatchedData = [];

  // วนลูปเพื่อจัดการแต่ละไฟล์ JSON
  jsonFiles.forEach((file) => {
    const filePath = path.join(directoryPath, file);
    try {
      // อ่านเนื้อหาไฟล์
      const fileData = fs.readFileSync(filePath, "utf8");
      // แปลงข้อมูล string ให้กลายเป็น JSON object (ในกรณีนี้คือ Array)
      const parsedData = JSON.parse(fileData);

      // ตรวจสอบข้อมูลว่าอยู่ในรูปแบบ Array หรือไม่ เพื่อป้องกันข้อผิดพลาด
      if (Array.isArray(parsedData)) {
        // ใช้ method filter ในการคัดกรอง element ภายใน array
        const matchedList = parsedData.filter((item) => {
          // ป้องกัน error ถ้าเกิดกรณีไม่มีข้อมูลใน key "data"
          if (item && item.data && typeof item.data === "string") {
            // ทำให้ข้อความกลายเป็นตัวพิมพ์เล็กทั้งหมด เพื่อให้การค้นหาครอบคลุมทุกแบบ (case-insensitive) เช่น Camry, camry, CAMRY
            const lowerData = item.data.toLowerCase();

            // เงื่อนไขที่ 1: ต้องมีคำว่า "2019"
            const has2019 = lowerData.includes("2019");
            // เงื่อนไขที่ 2: ต้องมีคำว่า "camry" ไม่ว่าจะพิมพ์มาในลักษณะไหนก็ตาม (เพราะแปลงเป็นอักษรพิมพ์เล็กแล้ว)
            const hasCamry = lowerData.includes("camry");

            // จะเก็บข้อมูลก็ต่อเมื่อตรงตามทั้ง 2 เงื่อนไข
            return has2019 && hasCamry;
          }
          return false;
        });

        // นำข้อมูลของของที่ตรงเงื่อนไขจากไฟล์นี้ ไปเทรวมเอาไว้ในตัวแปรหลัก
        allMatchedData.push(...matchedList);
      }
    } catch (error) {
      // ถ้าเกิด Error จากการ Parse JSON (เช่นไฟล์เสีย) โปรแกรมจะข้ามไปไฟล์อื่นต่อ
      console.error(`เกิดข้อผิดพลาดในการอ่านไฟล์ ${file}:`, error.message);
    }
  });

  // เมื่ออ่านครบทุกไฟล์แล้ว นำข้อมูลทั้งหมดมาบันทึกลงในไฟล์ camry.json
  try {
    // ใช้ JSON.stringify เพื่อแปลงเป็น string กลับมาพร้อมการเว้นบรรทัด 2 เว้นวรรค (ให้อ่านง่ายขึ้น)
    fs.writeFileSync(
      outputFile,
      JSON.stringify(allMatchedData, null, 2),
      "utf8",
    );
    console.log(`ค้นหาและรวบรวมเสร็จสิ้น!`);
    console.log(
      `พบข้อมูลที่ตรงกับเงื่อนไขทั้งหมด ${allMatchedData.length} รายการ`,
    );
    console.log(`ข้อมูลทั้งหมดถูกบันทึกไว้ที่ไฟล์: camry.json`);
  } catch (error) {
    console.error("เกิดข้อผิดพลาดในการบันทึกไฟล์ camry.json:", error);
  }
});
