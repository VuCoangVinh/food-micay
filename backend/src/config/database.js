import sqlite3 from 'sqlite3';
import { promisify } from 'util';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Dùng DATABASE_PATH nếu có (khi cấu hình persistent disk), ngược lại dùng thư mục project
const dbPath = process.env.DATABASE_PATH || path.join(__dirname, '../../database.sqlite');

// Create database connection
const db = new sqlite3.Database(dbPath, (err) => {
  if (err) {
    console.error('Error opening database:', err);
  } else {
    console.log('Connected to SQLite database');
  }
});

// Promisify database methods
// db.run needs special handling to return lastID
const originalRun = db.run.bind(db);
db.run = function(sql, params = []) {
  return new Promise((resolve, reject) => {
    originalRun(sql, params, function(err) {
      if (err) {
        reject(err);
      } else {
        resolve({ lastID: this.lastID, changes: this.changes });
      }
    });
  });
};
db.get = promisify(db.get.bind(db));
db.all = promisify(db.all.bind(db));

// Initialize database tables
export const initDatabase = async () => {
  try {
    // Users table
    await db.run(`
      CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        email TEXT UNIQUE NOT NULL,
        password TEXT NOT NULL,
        role TEXT NOT NULL DEFAULT 'user',
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // Menu items table
    await db.run(`
      CREATE TABLE IF NOT EXISTS menu_items (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        description TEXT NOT NULL,
        price REAL NOT NULL,
        category TEXT NOT NULL,
        image TEXT,
        quantity INTEGER DEFAULT NULL,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // Migration: add quantity column for existing databases
    try {
      await db.run('ALTER TABLE menu_items ADD COLUMN quantity INTEGER DEFAULT NULL');
    } catch (e) {
      // Column already exists, ignore
    }

    // Tables table
    await db.run(`
      CREATE TABLE IF NOT EXISTS tables (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        capacity INTEGER DEFAULT 4,
        status TEXT DEFAULT 'available',
        qr_code_url TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // Orders table
    await db.run(`
      CREATE TABLE IF NOT EXISTS orders (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER,
        table_id INTEGER,
        customer_name TEXT,
        customer_email TEXT,
        customer_phone TEXT,
        table_number TEXT,
        number_of_guests INTEGER,
        items TEXT NOT NULL,
        total_price REAL NOT NULL,
        status TEXT DEFAULT 'pending',
        payment_method TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES users(id),
        FOREIGN KEY (table_id) REFERENCES tables(id)
      )
    `);

    // Daily Revenue table
    await db.run(`
      CREATE TABLE IF NOT EXISTS daily_revenue (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        date TEXT UNIQUE NOT NULL,
        total_revenue REAL DEFAULT 0,
        completed_orders INTEGER DEFAULT 0,
        total_orders INTEGER DEFAULT 0,
        average_order_value REAL DEFAULT 0,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // Create default admin user if not exists
    const bcrypt = (await import('bcryptjs')).default;
    const adminExists = await db.get('SELECT * FROM users WHERE email = ?', ['admin@foodorder.com']);
    
    if (!adminExists) {
      const hashedPassword = await bcrypt.hash('admin123', 10);
      await db.run(
        'INSERT INTO users (name, email, password, role) VALUES (?, ?, ?, ?)',
        ['Admin User', 'admin@foodorder.com', hashedPassword, 'admin']
      );
      console.log('Default admin user created: admin@foodorder.com / admin123');
    }

    // Create default tables if not exists
    const tablesCount = await db.get('SELECT COUNT(*) as count FROM tables');
    if (tablesCount.count === 0) {
      for (let i = 1; i <= 5; i++) {
        await db.run(
          'INSERT INTO tables (name, capacity, status) VALUES (?, ?, ?)',
          [`Bàn ${i}`, 4, 'available']
        );
      }
      console.log('Default tables created');
    }

    // Always re-seed menu items on startup to keep data in sync with code
    await db.run('DELETE FROM menu_items');
    {
      const defaultMenuItems = [
        // Mì cay
        {
          name: 'Mì Kim Chi Bạch Tuộc',
          description: 'Mì nước kim chi chua cay kết hợp bạch tuộc tươi mềm dai, nước dùng hải sản đậm đà hấp dẫn.',
          price: 35000,
          category: 'main',
          image: 'https://micayseoul.com.vn/wp-content/uploads/2024/07/kim-chi-bach-tuot.png'
        },
        {
          name: 'Mì Cay Xúc Xích',
          description: 'Mì nước cay vừa cùng xúc xích chiên vàng thơm giòn, nước dùng đậm đà kích thích vị giác.',
          price: 35000,
          category: 'main',
          image: 'https://micayseoul.com.vn/wp-content/uploads/2025/02/Mi-kim-chi-xuc-xich-trung.png'
        },
        {
          name: 'Mì Cay Đùi Gà',
          description: 'Mì nước cay đậm đà phủ đùi gà mềm thấm vị, nước dùng ngọt xương thơm ngon cho bữa ăn thịnh soạn.',
          price: 45000,
          category: 'main',
          image: 'https://micayseoul.com.vn/wp-content/uploads/2024/07/mi-kim-chi-dui-ga.png'
        },
        {
          name: 'Mì Lẩu Thái Cá',
          description: 'Mì lẩu kiểu Thái chua cay nồng, kết hợp cá tươi, cà chua và sả, hương vị đặc trưng Đông Nam Á.',
          price: 50000,
          category: 'main',
          image: 'https://micayseoul.com.vn/wp-content/uploads/2024/07/mi-lau-thai-ca-Photoroom.png'
        },
        {
          name: 'Mì Cay Hải Sản',
          description: 'Mì cay phối hợp tôm tươi, mực và viên cá béo, nước dùng hải sản đậm đà thơm ngon.',
          price: 55000,
          category: 'main',
          image: 'https://micayseoul.com.vn/wp-content/uploads/2024/07/lau-thai-hai-san-Photoroom.png'
        },
        {
          name: 'Mì Cay Sườn Sụn',
          description: 'Mì nước cay đậm đà kết hợp sườn sụn non giòn dai, thịt mềm thấm vị, ăn một lần nhớ mãi.',
          price: 50000,
          category: 'main',
          image: 'https://micayseoul.com.vn/wp-content/uploads/2024/07/mi-lau-thai-suon-sun-Photoroom.png'
        },
        {
          name: 'Mì Cay Bò Mỹ',
          description: 'Mì cay phủ thịt bò Mỹ nhập khẩu mềm thơm, nước dùng béo ngậy đậm đà cực kỳ hấp dẫn.',
          price: 50000,
          category: 'main',
          image: 'https://micayseoul.com.vn/wp-content/uploads/2024/07/mi-lau-thai-bo-cuon-nam-Photoroom.png'
        },
        {
          name: 'Mì Trộn Bò',
          description: 'Mì trộn không nước, sốt tương đen quyện thịt bò thái mỏng, thêm dầu mè và rau thơm thơm ngon.',
          price: 40000,
          category: 'main',
          image: 'https://micayseoul.com.vn/wp-content/uploads/2024/07/mi-tron-bo-Photoroom.png'
        },
        {
          name: 'Mì Lẩu Thái',
          description: 'Mì lẩu Thái thập cẩm chua cay nồng, kèm tôm tươi, nấm và rau sống theo mùa, hương vị đặc trưng.',
          price: 55000,
          category: 'main',
          image: 'https://micayseoul.com.vn/wp-content/uploads/2024/07/mi-lau-thai-thap-cam-Photoroom.png'
        },
        {
          name: 'Tokbokki',
          description: 'Bánh gạo Hàn Quốc dai mềm trong sốt tương ớt gochujang cay nồng, thêm chả cá và trứng luộc.',
          price: 45000,
          category: 'main',
          image: 'https://micayseoul.com.vn/wp-content/uploads/2024/07/Tokbokki-Photoroom.png'
        },
        // Tráng miệng
        {
          name: 'Caramen',
          description: 'Bánh flan mềm mịn béo ngậy, lớp caramel vàng óng thơm ngọt, thưởng thức lạnh giải nhiệt.',
          price: 25000,
          category: 'dessert',
          image: 'https://www.huongnghiepaau.com/wp-content/uploads/2019/01/chiec-banh-flan-caramen-min-mang.jpg'
        },
        {
          name: 'Tào Phớ',
          description: 'Tào phớ mát lạnh mềm mịn như lụa, chan nước đường gừng thơm ấm, thanh mát giải nhiệt.',
          price: 20000,
          category: 'dessert',
          image: 'https://abcfood.vn/wp-content/uploads/2024/04/Tao-pho-deo-va-tau-hu-tuoi.png'
        },
        {
          name: 'Chè Đậu Xanh',
          description: 'Chè đậu xanh nấu mịn thơm bùi, chan nước cốt dừa béo ngậy, thưởng thức nóng hoặc lạnh đều ngon.',
          price: 20000,
          category: 'dessert',
          image: 'https://giadinh.mediacdn.vn/296230595582509056/2021/5/19/photo-1-16214175825401269068215.jpg'
        },

        // Đồ uống
        {
          name: 'Trà Sữa Trân Châu',
          description: 'Trà sữa Đài Loan trân châu đen dẻo dai, vị ngọt thanh béo, tùy chọn mức đường và đá theo sở thích.',
          price: 35000,
          category: 'drink',
          image: 'https://cdn.tgdd.vn/Files/2021/08/10/1374160/hoc-2-cach-pha-tra-sua-truyen-thong-thom-ngon-chuan-vi-ai-cung-me-202203031716377004.jpg'
        },
        {
          name: 'Nước Chanh Dây',
          description: 'Nước chanh dây tươi chua ngọt tự nhiên, pha từ trái chanh dây chín, không chất bảo quản, giải khát tuyệt vời.',
          price: 25000,
          category: 'drink',
          image: 'https://cuonviet.food/wp-content/uploads/2024/10/nuoc-ep-chanh-day-cach-lam.jpg'
        },
        {
          name: 'Trà Đào Cam Sả',
          description: 'Trà đào thơm mát pha cùng cam tươi vắt và sả tươi, hương vị thanh mát dịu ngọt dễ uống.',
          price: 30000,
          category: 'drink',
          image: 'https://www.huongnghiepaau.com/wp-content/uploads/2017/07/tra-dao-cam-sa-ngot-ngao.jpg'
        },
        {
          name: 'Nước Ép Cam Tươi',
          description: 'Cam tươi ép nguyên chất 100%, không thêm đường hay chất bảo quản, giàu vitamin C bổ dưỡng.',
          price: 30000,
          category: 'drink',
          image: 'https://cdn.tgdd.vn/Files/2018/11/27/1134029/cong-dung-cua-nuoc-cam-tuoi-va-cach-bao-quan-nuoc-cam-tot-nhat-6.jpg'
        },
      ];
      
      for (const item of defaultMenuItems) {
        await db.run(
          'INSERT INTO menu_items (name, description, price, category, image) VALUES (?, ?, ?, ?, ?)',
          [item.name, item.description, item.price, item.category, item.image]
        );
      }
      console.log(`✅ ${defaultMenuItems.length} default menu items created`);
    }

    console.log('Database initialized successfully');
  } catch (error) {
    console.error('Error initializing database:', error);
    throw error;
  }
};

export default db;

