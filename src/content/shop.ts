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
