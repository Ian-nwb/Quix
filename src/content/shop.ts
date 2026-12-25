import type { Database } from 'sql.js';

/** Suki, a small online store. All puzzles about data use it. */
export const SEED = `
CREATE TABLE customers (id INTEGER PRIMARY KEY, name TEXT, city TEXT, joined TEXT);
INSERT INTO customers VALUES (1,'Ana','Cebu','2025-01-04'),(2,'Ben','Manila','2025-02-11'),(3,'Carlo','Davao','2025-02-20'),(4,'Dina','Cebu','2025-03-02'),(5,'Edgar','Manila','2025-04-15'),(6,'Fe','Iloilo','2025-05-09'),(7,'Gino','Cebu','2025-06-30'),(8,'Hana','Baguio','2025-08-17');
CREATE TABLE products (id INTEGER PRIMARY KEY, name TEXT, category TEXT, price INTEGER, stock INTEGER);
INSERT INTO products VALUES (1,'Rice 5 kg','staples',265,40),(2,'Brown rice 2 kg','staples',180,12),(3,'Eggs, 12','staples',98,60),(4,'Coffee 3 in 1','drinks',12,300),(5,'Mango juice','drinks',35,80),(6,'Water 1 L','drinks',25,150),(7,'Bar soap','home',32,90),(8,'Detergent','home',14,200),(9,'Sardines','staples',24,120),(10,'Rice crackers','snacks',18,75),(11,'Banana chips','snacks',45,0);
CREATE TABLE riders (id INTEGER PRIMARY KEY, name TEXT);
INSERT INTO riders VALUES (1,'Leo'),(2,'Mara'),(3,'Noel');
CREATE TABLE orders (id INTEGER PRIMARY KEY, customer_id INTEGER REFERENCES customers(id), rider_id INTEGER REFERENCES riders(id), status TEXT, day TEXT);
INSERT INTO orders VALUES (1,1,1,'delivered','2026-03-01'),(2,2,1,'delivered','2026-03-01'),(3,1,2,'delivered','2026-03-02'),(4,4,2,'delivered','2026-03-03'),(5,5,NULL,'waiting','2026-03-03'),(6,2,1,'delivered','2026-03-04'),(7,1,NULL,'waiting','2026-03-05'),(8,6,2,'cancelled','2026-03-05'),(9,7,1,'delivered','2026-03-06'),(10,4,NULL,'waiting','2026-03-06');
CREATE TABLE order_items (order_id INTEGER REFERENCES orders(id), product_id INTEGER REFERENCES products(id), qty INTEGER, price INTEGER, PRIMARY KEY (order_id, product_id));
INSERT INTO order_items VALUES (1,1,1,250),(1,4,10,12),(2,3,2,95),(3,6,6,25),(3,9,4,24),(4,2,1,180),(4,7,3,30),(5,1,2,265),(6,4,20,12),(7,5,4,35),(9,1,1,265),(9,3,1,98),(10,8,6,14),(10,6,2,25);
CREATE TABLE payments (id INTEGER PRIMARY KEY, order_id INTEGER REFERENCES orders(id), amount INTEGER);
INSERT INTO payments VALUES (1,1,370),(2,2,190),(3,3,246),(4,4,270),(5,6,240),(6,9,363);
`;

/** Another store with the same tables. An answer that only fits the first one was luck. */
export const OTHER = SEED.replace(/INSERT INTO[^;]+;\n/g, '') + `
INSERT INTO customers VALUES (1,'Ana','Manila','2025-03-04'),(2,'Omar','Cebu','2025-03-19'),(3,'Pia','Cebu','2025-04-02'),(4,'Quin','Davao','2025-05-23'),(5,'Rosa','Cebu','2025-06-11'),(6,'Sol','Manila','2025-07-07'),(7,'Tino','Vigan','2025-09-30');
INSERT INTO products VALUES (1,'Bar soap','home',32,0),(2,'Rice 10 kg','staples',510,3),(3,'Mango juice','drinks',35,0),(4,'Coffee 3 in 1','drinks',12,55),(5,'Wild rice 1 kg','staples',240,8),(6,'Banana chips','snacks',45,17),(7,'Eggs, 30','staples',245,20),(8,'Iced tea','drinks',29,64),(9,'Puffed rice','snacks',30,9),(10,'Popcorn','snacks',21,31);
INSERT INTO riders VALUES (1,'Leo'),(2,'Mara'),(3,'Noel'),(4,'Ona'),(5,'Pia');
INSERT INTO orders VALUES (1,3,2,'waiting','2026-04-01'),(2,1,1,'cancelled','2026-04-01'),(3,3,NULL,'waiting','2026-04-02'),(4,2,1,'delivered','2026-04-02'),(5,5,4,'delivered','2026-04-03'),(6,3,1,'delivered','2026-04-03'),(7,2,NULL,'waiting','2026-04-04'),(8,6,2,'cancelled','2026-04-05'),(9,1,1,'delivered','2026-04-06'),(10,4,NULL,'accepted','2026-04-07');
INSERT INTO order_items VALUES (1,2,1,495),(1,4,3,12),(3,7,2,245),(4,9,10,20),(4,1,1,32),(5,5,1,240),(6,8,4,29),(6,3,2,30),(7,6,3,45),(9,2,1,510),(9,9,2,21);
INSERT INTO payments VALUES (1,4,232),(2,5,240),(3,6,176),(4,9,552),(5,1,300),(6,1,231);
`;

/** The same store after a few good years. Always the same numbers, so that everybody sees the same. */
export function bigSeed(db: Database): void {
  let s = 7;
  const r = (n: number) => ((s = (s * 48271) % 2147483647), s % n);
  const cities = ['Manila', 'Cebu', 'Davao', 'Iloilo', 'Baguio', 'Bacolod', 'Naga', 'Vigan'];
  const states = ['delivered', 'delivered', 'delivered', 'delivered', 'delivered', 'delivered', 'cancelled', 'waiting'];
  db.run('CREATE TABLE orders (id INTEGER PRIMARY KEY, customer_id INTEGER, city TEXT, status TEXT, total INTEGER, day TEXT, email TEXT)');
  db.run('BEGIN');
  const put = db.prepare('INSERT INTO orders VALUES (?,?,?,?,?,?,?)');
  for (let i = 1; i <= 20000; i++) {
    const c = 1 + r(2500);
    const d = r(360);
    put.run([i, c, cities[r(8)]!, states[r(8)]!, 20 + r(1980), `2026-${String(1 + Math.floor(d / 30)).padStart(2, '0')}-${String(1 + (d % 30)).padStart(2, '0')}`, `user${c}@suki.ph`]);
  }
  put.free();
  db.run('COMMIT');
}
