-- รันคำสั่งนี้ใน MySQL ก่อนเริ่มใช้งาน
CREATE DATABASE IF NOT EXISTS fish_feed CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE fish_feed;

-- ตารางกระชัง
CREATE TABLE IF NOT EXISTS cages (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  note VARCHAR(255) DEFAULT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ตารางตั้งค่า (เก็บค่า kg ต่อกระสอบ)
CREATE TABLE IF NOT EXISTS settings (
  `key` VARCHAR(50) PRIMARY KEY,
  value VARCHAR(255) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ตารางบันทึกการให้อาหาร
CREATE TABLE IF NOT EXISTS feed_logs (
  id INT AUTO_INCREMENT PRIMARY KEY,
  log_date DATE NOT NULL,
  cage_id INT NOT NULL,
  sacks DECIMAL(8,2) NOT NULL DEFAULT 0,
  dead_fish INT NOT NULL DEFAULT 0,
  note VARCHAR(500) DEFAULT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (cage_id) REFERENCES cages(id) ON DELETE CASCADE,
  INDEX idx_date (log_date),
  INDEX idx_cage_date (cage_id, log_date)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ข้อมูลเริ่มต้น: 3 กระชัง + ค่า kg/กระสอบ
INSERT INTO cages (id, name) VALUES
  (1, 'กระชัง 1'),
  (2, 'กระชัง 2'),
  (3, 'กระชัง 3')
ON DUPLICATE KEY UPDATE name = VALUES(name);

INSERT INTO settings (`key`, value) VALUES ('kg_per_sack', '20')
ON DUPLICATE KEY UPDATE value = VALUES(value);
