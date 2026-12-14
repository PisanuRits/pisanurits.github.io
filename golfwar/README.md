# GolfWar (ก๊วนกอล์ฟ) — คู่มือติดตั้ง (v0.2.2)

เว็บแอป (PWA) สำหรับก๊วนกอล์ฟ: สร้างห้องรายรอบ ล็อกด้วย PIN 4 หลัก ต่างคนต่างกรอกคะแนนของตัวเอง เห็นอันดับ realtime และดูประวัติ/สถิติย้อนหลังได้
ไฟล์ทั้งหมดวางบน GitHub Pages ได้เลย ข้อมูลกลางเก็บใน Firebase (ฟรี)

**ตั้งค่าแล้ว**: Firebase project `golfwar-c8f96` (GolfWar) · ออนไลน์ที่ https://pisanurits.github.io/golfwar/

ถ้ายังไม่ได้ใส่ค่า Firebase แอปจะทำงานใน **โหมดทดลอง** (ข้อมูลอยู่ในเครื่องเดียว มีห้องตัวอย่างของเพื่อน PIN `1234`)

## 1. สร้างโปรเจกต์ Firebase (ครั้งเดียว ประมาณ 10 นาที)
1. เข้า https://console.firebase.google.com → **Add project** ตั้งชื่อ เช่น `golf-gang` (ปิด Google Analytics ได้)
2. **Build → Authentication → Get started → Sign-in method → Google → Enable** แล้ว Save
3. **Authentication → Settings → Authorized domains → Add domain** ใส่ `pisanurits.github.io`
4. **Build → Firestore Database → Create database** เลือก location `asia-southeast1 (Singapore)` แบบ production mode
5. แท็บ **Rules**: ลบของเดิม วางเนื้อหาจากไฟล์ `firestore.rules` แล้วกด **Publish**
6. **Project settings (เฟือง) → General → Your apps → ไอคอน `</>`** ตั้งชื่อแอป แล้ว Register (ไม่ต้องติ๊ก Hosting)
   คัดลอกเฉพาะก้อน `firebaseConfig = { ... }`

ไม่ต้องสร้างข้อมูลอะไรใน console เอง — สนามคอหงส์จะถูกเพิ่มให้อัตโนมัติตอนเปิดแอปครั้งแรก

## 2. ใส่ค่าในแอป
เปิด `index.html` หาบรรทัด `const FIREBASE_CONFIG = null;` แล้วแก้เป็น
```js
const FIREBASE_CONFIG = {
  apiKey: "...",
  authDomain: "golf-gang-xxxx.firebaseapp.com",
  projectId: "golf-gang-xxxx",
  storageBucket: "...",
  messagingSenderId: "...",
  appId: "..."
};
```
ค่าเหล่านี้เปิดเผยในหน้าเว็บได้ตามปกติของ Firebase ความปลอดภัยมาจาก Rules ในข้อ 1.5

## 3. ขึ้น GitHub Pages
วางทั้งโฟลเดอร์ไว้ใน repo `pisanurits.github.io` ที่โฟลเดอร์ `golfwar/` → https://pisanurits.github.io/golfwar/

## วิธีใช้ในก๊วน
1. ทุกคนเปิดลิงก์แอป → เข้าสู่ระบบด้วย Google → ตั้งชื่อเล่น (ครั้งแรกครั้งเดียว) → "เพิ่มไปยังหน้าจอโฮม"
2. **host** กด **สร้างห้อง** → เลือกสนาม, วันที่, ตั้ง PIN 4 หลัก → ส่งลิงก์เชิญใน LINE และบอก PIN ในก๊วน
3. เพื่อนกดลิงก์ → กรอก PIN → เข้าห้องทันที
4. แต่ละคนกรอกของตัวเองทีละหลุม: Stroke (รวมโทษแล้ว), Putt, โทษปรับ, Fairway (ซ้าย/ตรง/ขวา), ทราย / น้ำ / OB
5. แท็บ **อันดับ** อัปเดตสด แตะชื่อเพื่อนเพื่อดูสกอร์การ์ด · แท็บ **สกอร์การ์ดฉัน** ดูของตัวเอง
6. host กด **จบรอบ** → ผลเข้า **ประวัติ** และ **สถิติ** ที่ทุกคนดูย้อนหลังได้
7. เล่นคนเดียวก็ได้ สร้างห้องแล้วกรอกเลย ไม่ต้องเชิญ

host ยังทำได้: ดู/เปลี่ยน PIN, เอาผู้เล่นออก, เปิดแก้คะแนนหลังจบรอบ, ลบห้อง

## กติกา
- สโตรกเพลย์ Gross ไม่มีแต้มต่อ อันดับเรียงตาม +/− เทียบพาร์ของหลุมที่ตีแล้ว
- คะแนนเท่ากัน ไม่ว่าอันดับไหน = อันดับร่วม
- GIR คำนวณอัตโนมัติ: (Stroke − Putt) ≤ Par − 2

## ข้อจำกัดที่ควรรู้
- PIN 4 หลักมี 10,000 แบบ คนที่ได้ลิงก์ห้องไปอาจเดาได้ในทางทฤษฎี (พอสำหรับก๊วนเพื่อน)
- ห้องที่จบแล้ว ใครก็ตามที่ล็อกอินเข้าแอปได้จะเห็นชื่อเล่นและสกอร์
- คะแนนกรอกแทนคนอื่นไม่ได้ ถ้ามือถือแบตหมด ให้จดไว้แล้วกรอกย้อนหลังก่อน host กดจบรอบ (หรือให้ host เปิดแก้คะแนน)
- สัญญาณในสนามไม่ดีก็กรอกได้ คะแนนเก็บในเครื่องก่อนแล้ว sync ให้เองเมื่อออนไลน์

## โครงสร้างข้อมูล Firestore
- `users/{email}`: name
- `courses/{id}`: name, par[18]
- `rooms/{id}`: host, hostName, date, created, status (live|done), course{id,name,par}, players{email:{name,at}}, playerEmails[], results
- `rooms/{id}/secret/pin`: pin — host อ่านได้คนเดียว
- `rooms/{id}/joins/{email}`: pin, at — หลักฐานการ join (rules ตรวจ PIN)
- `rooms/{id}/scores/{email}`: s, p, pen, fw, hz — แผนที่รายหลุม 0–17
