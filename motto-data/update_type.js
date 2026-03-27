const fs = require('fs');
const path = require('path');

const dirPath = process.cwd();

// ฟังก์ชันสำหรับเงื่อนไขการแปลงค่า (map value) ของ type
function mapType(typeStr) {
    if (typeof typeStr !== 'string') return 'N/A';
    
    const t = typeStr.trim().toUpperCase();
    
    if (t === 'G') {
        return 'Good condition';
    } else if (t === 'U' || t === 'UNMOVEABLE') {
        return 'Unmoveable';
    } else if (t === 'N' || t === 'NOT RESPONSIBLE') {
        return 'Not responsible';
    } else if (t === 'W' || t === 'WATER DAMAGED') {
        return 'Water damaged';
    } else if (t === 'S' || t === 'SALVAGE') {
        return 'Salvage';
    } else {
        return 'N/A';
    }
}

// อ่านไฟล์ทั้งหมดในโฟลเดอร์ปัจจุบัน
fs.readdir(dirPath, (err, files) => {
    if (err) {
        console.error('เกิดข้อผิดพลาดในการอ่านโฟลเดอร์:', err);
        return;
    }

    // กรองหาเฉพาะไฟล์ที่มีนามสกุล .json
    const jsonFiles = files.filter(file => path.extname(file).toLowerCase() === '.json');
    
    if (jsonFiles.length === 0) {
        console.log('ไม่พบไฟล์ .json ในโฟลเดอร์นี้');
        return;
    }

    jsonFiles.forEach(file => {
        const filePath = path.join(dirPath, file);
        
        fs.readFile(filePath, 'utf8', (err, data) => {
            if (err) {
                console.error(`ไม่สามารถอ่านไฟล์ ${file} ได้:`, err);
                return;
            }

            try {
                // แปลงข้อมูล JSON text เป็น JavaScript Object
                const jsonData = JSON.parse(data);
                let isModified = false;

                // ตรวจสอบว่าข้อมูลหลักเป็น Array หรือ Object
                if (Array.isArray(jsonData)) {
                    // วนลูปตรวจสอบทุก Object ภายใน Array
                    jsonData.forEach(item => {
                        if (item && item.hasOwnProperty('type')) {
                            const newType = mapType(item.type);
                            // หากข้อมูลเก่าและข้อมูลใหม่ไม่ตรงกัน ให้ทำการเปลี่ยนแปลง
                            if (item.type !== newType) {
                                item.type = newType;
                                isModified = true;
                            }
                        }
                    });
                } else if (typeof jsonData === 'object' && jsonData !== null) {
                    if (jsonData.hasOwnProperty('type')) {
                        const newType = mapType(jsonData.type);
                        if (jsonData.type !== newType) {
                            jsonData.type = newType;
                            isModified = true;
                        }
                    }
                }

                // หากพบว่ามีการเปลี่ยนแปลงเนื้อหา ก็จะเขียนไฟล์บันทึกใหม่
                if (isModified) {
                    // ใช้ JSON.stringify พร้อมตั้งค่าแสดงผลแบบมีการเว้นบรรทัดและย่อหน้าช่องว่าง (formatting) 2 spaces
                    const updatedData = JSON.stringify(jsonData, null, 2);
                    fs.writeFile(filePath, updatedData, 'utf8', (err) => {
                        if (err) {
                            console.error(`เกิดข้อผิดพลาดในการบันทึกไฟล์ ${file}:`, err);
                        } else {
                            console.log(`✅ อัปเดตไฟล์ ${file} สำเร็จ`);
                        }
                    });
                } else {
                    console.log(`➖ ไม่มีข้อมูลถูกเปลี่ยนแปลงในไฟล์ ${file}`);
                }

            } catch (parseErr) {
                console.error(`❌ ไฟล์ ${file} ไม่ใช่โครงสร้างของ JSON ที่ถูกต้อง:`, parseErr);
            }
        });
    });
});
