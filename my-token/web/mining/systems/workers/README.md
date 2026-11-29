# Worker & Logistics — เดโมแยก V4.5

โมดูลคนที่ 4 สำหรับ V4.4.11b แยกจากเกมหลัก ยังไม่เชื่อม wallet, backend,
เซฟ, world, ผังเหมือง หรือคลังจริง ไม่แก้ `game.js` และไม่ได้สร้าง Shared Core
ใหม่ เดโมใช้ mock adapter ที่มีอยู่ใน `mocks/logistics.js` และเพิ่มคนงานระดับ
ที่สามผ่าน `demo-catalog.js` ตัวเลขทั้งหมดเป็นค่าทดลอง ไม่ใช่กติกาหรือเงินจริง

## ทดลอง

จาก `my-token/web` ใช้ static server ที่เสิร์ฟโฟลเดอร์นี้ เช่น
`python -m http.server 8000 --bind 127.0.0.1` แล้วเปิด
`http://127.0.0.1:8000/mining/demo/workers.html`
หน้าเดโมใช้ข้อมูลในหน่วยความจำเท่านั้น รีโหลดหรือปิดหน้าจะล้างข้อมูล
หน้านี้ไม่รวมอยู่ใน Vite build ของหน้า login

ทดสอบจาก `my-token/web`:

```text
node --test mining\tests\workers.test.mjs
node --test mining\systems\workers\demo.test.mjs
node --experimental-default-type=module mining\tests\core.mjs
```

## API

สร้างด้วย `createLogistics({ adapter, catalog, clock })` จาก `service.js`;
`clock()` ส่งเวลาเป็นมิลลิวินาที ค่าเริ่มต้นคือ `Date.now`. ทุก API เป็น
**synchronous** และ throw `Error` เมื่อข้อมูลไม่ถูกต้องหรือทำรายการไม่สำเร็จ
ค่าที่ส่งกลับเป็นสำเนา ไม่ใช่ state ที่แก้ไขได้โดยตรง

- `mines.createOwnership(mineTypeId)` สร้างสิทธิ์หลังตรวจ unlock และซ้ำ;
  คืน `{ id, typeId }` ไม่สร้างหรือสุ่มผัง
- `mines.getOwnedMines()` คืน array สิทธิ์; `mines.isUnlocked(mineTypeId)` คืน boolean
- `workers.hire(workerTypeId)` ตรวจโควตาคนงานที่สัญญายังไม่หมดและตัดเงิน
  คืน `{ id, typeId, remainingMs, mineId, cartId, progress }`
- `workers.assign(workerId, mineId, cartId)` ตรวจสิทธิ์เหมืองและรถประจำเหมือง
  คืนสำเนาคนงาน; การมอบหมายใหม่ทิ้งเศษผลผลิตเดิม
- `workers.getContractRemaining(workerId)` คืนมิลลิวินาที
- `workers.calculateProduction()` เดินเวลาแล้วคืน array รถพร้อมผลผลิต;
  `workers.setOnline(boolean)` เดินเวลาสถานะเดิมก่อนเปลี่ยนสถานะ
- `workers.simulateOffline(durationMs)` จำลองช่วงออฟไลน์โดยลดสัญญา 25%
  โดยไม่ผลิตแร่หรือเปลี่ยนเวลาจริง/สถานะออนไลน์ ใช้สำหรับเดโมเท่านั้น
- `carts.create(mineId)` ซื้อรถทดลองหนึ่งคันและคืนข้อมูลรถ
- `carts.getCapacity(cartId)` คืนจำนวนชิ้น; `carts.upgrade(cartId)` หักวัสดุ
  และเพิ่มระดับสำเร็จเสมอเมื่อวัสดุครบ; ระดับสูงสุด throw
- `carts.collect(cartId)` คืน `{ [itemId]: quantity }` เฉพาะแร่ที่คลังรับได้
  ส่วนที่เหลืออยู่ในรถ; คลังเต็มคืน `{}` และไม่หักแร่
- `snapshot()` คืนสำเนา state สำหรับเดโม; `drainEvents()` คืนและล้าง event
  ที่เกิดหลัง transaction สำเร็จ

เวลาสัญญาลดเต็มอัตราขณะออนไลน์ และลด 25% ขณะออฟไลน์ การผลิตเกิดเฉพาะ
เวลาออนไลน์ที่สัญญายังเหลือและมีการมอบหมาย ผลผลิตใช้ Item ID กลาง เช่น
`ore_coal`; รถเต็มแล้วไม่สะสมผลผลิตส่วนเกิน รถหนึ่งคันใช้ร่วมกันได้เฉพาะ
คนงานที่มอบหมายเหมืองเดียวกัน หากมีหลายคน ผลผลิตจะเติมรถตามลำดับคนงาน

## เหตุการณ์และการเชื่อมระบบ

`worker:productionReady` มี `{ type, cartId, itemId, quantity }`;
`mine:ownershipChanged` มี `{ type, mineId, mineTypeId }`. เหตุการณ์อยู่ในคิว
หลัง transaction สำเร็จเท่านั้น ผู้รวมระบบเรียก `drainEvents()` แล้วส่งต่อ
ผ่าน event bus ที่ทีมตกลง เหตุการณ์เป็นการแจ้งผล ไม่ใช่คำสั่งตัดเงิน

Adapter ต้องมี `transaction(callback)`, `pay(state, cost)`,
`consumeMaterials(state, materials)`, `addToWarehouse(state, itemId, quantity)`.
`transaction` ต้องจัดการ state, เงิน และคลังในธุรกรรมเดียวกัน: commit เฉพาะ
callback สำเร็จและ rollback เมื่อ throw; `addToWarehouse` คืนจำนวนเต็มที่รับ
จริงระหว่าง 0 ถึงจำนวนที่ขอ การเชื่อม backend จริงต้องตรวจเงิน สิทธิ์ และ
ป้องกันรายการซ้ำบนเซิร์ฟเวอร์ ไม่เชื่อ state จาก browser; adapter demo เป็น
เพียงตัวอย่าง synchronous และ **ไม่ใช่** backend พร้อมใช้

### สัญญาที่ต้องตกลงกับทีมก่อนเชื่อมจริง

`createLogistics` รับ adapter และ catalog ผ่าน dependency injection โดยไม่
สร้างข้อมูลผู้เล่นเอง รูปแบบ state ที่ adapter ส่งให้ callback ปัจจุบันคือ:

```js
{
  lastUpdate, online,
  workers: [{ id, typeId, remainingMs, mineId, cartId, progress }],
  carts: [{ id, mineId, level, items }],
  mines: [{ id, typeId }],
  nextWorkerId, nextCartId, nextMineId
}
```

`items` เป็น object ของ item ID ต่อจำนวน; `progress` คือเศษผลผลิตที่ยังไม่
ครบชิ้น และ `level` เป็น index ของ `catalog.cartLevels` เงินและคลังเป็น
ความรับผิดชอบของ adapter: state ในเดโมมี `balance` และ
`warehouse: { capacity, items }` แต่รูปแบบจริงต้องตกลงกับเจ้าของระบบ
catalog ต้องมี `workerLimit`, `workers`, `mines`, `cartCost`, `cartLevels`
ตามข้อมูลที่ module ใช้ โดยไม่ถือ `demo-catalog.js` เป็น catalog จริง

- ทุกเมธอด รวมทั้ง `transaction` และ callback ต้องเสร็จแบบ synchronous;
  ไม่สามารถเสียบ `fetch`, database driver แบบ async หรือ Promise ตรง ๆ ได้
  ต้องตกลง API แบบ async และปรับจุดเรียกเมื่อ backend จริงพร้อม
- การเรียกอ่านผ่าน service รวมถึง `snapshot()` จะเดินเวลาและอาจสร้างผลผลิต
  ก่อนคืนค่า จึงต้องอยู่ใน transaction ที่บันทึกผลได้ ไม่ใช่ read-only query
- คิวจาก `drainEvents()` อยู่ในหน่วยความจำ ไม่ใช่ durable event log และการ
  เรียกจะล้างคิว ผู้รวมระบบต้องกำหนดการส่ง event หลัง commit และการกู้คืน
  ร่วมกับ backend; หน้าเดโมระบายคิวเอง จึงไม่ใช่จุดเชื่อม event bus จริง
- `ui/inn/workers.js` สร้าง mock adapter และ catalog ทดลองโดยตรง รวมถึง
  ปุ่มขุดมือ ขายแร่ และจำลองออฟไลน์ จึงยังไม่ใช่ UI ที่เชื่อมบัญชีจริง
  ต้องแยกการรับ service และตัดปุ่มทดลองก่อนนำไปใช้ในเกม
- ID ที่สร้างจาก counter ใน state เป็นเพียงรูปแบบของโมดูลปัจจุบัน ต้องให้
  backend จัดการ uniqueness และ concurrency ตาม schema กลางที่ตกลงกัน

ลำดับส่งต่องาน: ตกลง schema และ catalog กับคนที่ 1, 3 และ 5 → ให้ backend
กำหนดธุรกรรมและ API ที่ตรวจสิทธิ์บัญชี → เชื่อม world/ผังเหมือง คลังและเงิน
→ ปรับ service/UI ให้เรียก API จริง → ทดสอบการบันทึก โหลดซ้ำ ออฟไลน์
และการเรียกซ้ำหรือพร้อมกันก่อนเปิดใช้จริง

ผู้รวมระบบต้องตกลง schema/catalog/ID และเปลี่ยน interface ตาม Shared Core
จริง เชื่อมอาคารผ่าน world และเชื่อม warehouse/economy/save ของผู้รับผิดชอบ
แต่ละส่วน เมื่อสร้างเหมืองต้องให้ world สร้างผังและ backend บันทึกสิทธิ์กับผัง
ร่วมกันก่อนถือว่าสำเร็จ ไม่ควรใช้ `createOwnership` เดี่ยว ๆ เป็นธุรกรรมจริง
การขุดมือยังอยู่ในระบบเดิม ไม่ได้ถูกเรียกหรือหยุดโดยโมดูลนี้

ปุ่มขุดมือในเดโมเพิ่มถ่านหินทดลอง 1 ชิ้นเข้าคลัง ไม่ใช่ Manual Mining ของเกม
ปุ่มขายทั้งหมดใช้ราคาทดลองต่อชิ้น: ถ่าน 1, ทองแดง 2, เหล็ก 3, เงิน 5,
คริสตัล 8 เหรียญ ไม่มีธุรกรรมเงินจริง ค่าสิทธิ์เหมือง Iron และ Crystal
ในเดโมเป็น 50 และ 90 เหรียญตามลำดับ และหักใน transaction เดียวกับการรับสิทธิ์

การบันทึก `lastUpdate`, `online`, สัญญาและผลผลิตเป็นหน้าที่ save service:
ต้องบันทึกช่วงออฟไลน์อย่างเชื่อถือได้และเรียก `setOnline` เมื่อเปลี่ยนสถานะ
หากปิดแท็บเดโม state หาย จึงไม่รองรับความคืบหน้าข้ามการปิด/เปิดจริง
อัตราผลิตออฟไลน์ยังปิดไว้ตามที่ยืนยัน; ห้ามเปิดจนกว่าทีมตกลงกติกา
