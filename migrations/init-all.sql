-- ===== 0001_init.sql =====
CREATE TABLE IF NOT EXISTS guests (id TEXT PRIMARY KEY,name TEXT NOT NULL,gender TEXT NOT NULL CHECK(gender IN ('男','女')),age INTEGER NOT NULL CHECK(age BETWEEN 18 AND 99),city TEXT NOT NULL,bio TEXT NOT NULL,photo_key TEXT,status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','published','rejected','deleted')),created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,updated_at TEXT);
CREATE INDEX IF NOT EXISTS guests_public_list ON guests(status,created_at DESC);

-- ===== 0003_contact_requests.sql =====
-- 若 guests 表已有 contact 列（PRAGMA table_info(guests) 可查），请删掉下面第一行
ALTER TABLE guests ADD COLUMN contact TEXT;
CREATE TABLE IF NOT EXISTS contact_requests(id TEXT PRIMARY KEY,guest_id TEXT NOT NULL REFERENCES guests(id),requester_contact TEXT NOT NULL,message TEXT NOT NULL DEFAULT '',status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','approved','declined')),created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,updated_at TEXT);
CREATE INDEX IF NOT EXISTS contact_requests_status ON contact_requests(status,created_at);

-- ===== 0004_rate_limits.sql =====
CREATE TABLE IF NOT EXISTS rate_limits(id INTEGER PRIMARY KEY AUTOINCREMENT,bucket TEXT NOT NULL,created_at INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS rate_limits_bucket ON rate_limits(bucket,created_at);

-- ===== 0006_phone_auth.sql =====
-- 改为手机号注册：会员表以手机号作为账号。会清空现有测试账号（如已有真实用户请先备份）。
DROP TABLE IF EXISTS email_tokens;
DROP TABLE IF EXISTS member_sessions;
DROP TABLE IF EXISTS member_profiles;
DROP TABLE IF EXISTS members;
CREATE TABLE members(id TEXT PRIMARY KEY,phone TEXT NOT NULL UNIQUE,password_hash TEXT NOT NULL,password_salt TEXT NOT NULL,role TEXT NOT NULL DEFAULT 'member' CHECK(role IN ('member','admin')),created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE member_sessions(token_hash TEXT PRIMARY KEY,member_id TEXT NOT NULL REFERENCES members(id) ON DELETE CASCADE,expires_at INTEGER NOT NULL,created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE member_profiles(member_id TEXT PRIMARY KEY REFERENCES members(id) ON DELETE CASCADE,nickname TEXT NOT NULL,gender TEXT NOT NULL CHECK(gender IN ('男','女')),age INTEGER NOT NULL CHECK(age BETWEEN 18 AND 99),city TEXT NOT NULL,bio TEXT NOT NULL DEFAULT '',visibility TEXT NOT NULL DEFAULT 'private' CHECK(visibility IN ('private','public')),updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS sms_codes(id INTEGER PRIMARY KEY AUTOINCREMENT,phone TEXT NOT NULL,purpose TEXT NOT NULL CHECK(purpose IN ('register','reset')),code_hash TEXT NOT NULL,expires_at INTEGER NOT NULL,attempts INTEGER NOT NULL DEFAULT 0,created_at INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS sms_codes_phone ON sms_codes(phone,purpose);

-- ===== 0007_member_photo.sql =====
-- 会员资料增加照片（存私有 R2 桶，photo_key 为对象名）
ALTER TABLE member_profiles ADD COLUMN photo_key TEXT;

-- ===== 0008_member_profile_details.sql =====
-- 扩展会员资料并支持最多三张会员照片。
ALTER TABLE member_profiles ADD COLUMN education TEXT NOT NULL DEFAULT '';
ALTER TABLE member_profiles ADD COLUMN height INTEGER;
ALTER TABLE member_profiles ADD COLUMN weight INTEGER;
ALTER TABLE guests ADD COLUMN education TEXT NOT NULL DEFAULT '';
ALTER TABLE guests ADD COLUMN height INTEGER;
ALTER TABLE guests ADD COLUMN weight INTEGER;
ALTER TABLE guests ADD COLUMN photos TEXT NOT NULL DEFAULT '[]';
CREATE TABLE member_photos(
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  member_id TEXT NOT NULL REFERENCES members(id) ON DELETE CASCADE,
  photo_key TEXT NOT NULL UNIQUE,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX member_photos_member ON member_photos(member_id, sort_order);
INSERT INTO member_photos(member_id,photo_key,sort_order)
SELECT member_id,photo_key,0 FROM member_profiles WHERE photo_key IS NOT NULL;
UPDATE guests SET photos=json_array(photo_key) WHERE photo_key IS NOT NULL;

-- ===== 0009_marital_photo_privacy.sql =====
-- 增加婚姻状况与会员照片可见范围。
ALTER TABLE member_profiles ADD COLUMN marriage_status TEXT NOT NULL DEFAULT '' CHECK(marriage_status IN ('','未婚','离异'));
ALTER TABLE member_profiles ADD COLUMN photo_visibility TEXT NOT NULL DEFAULT 'public' CHECK(photo_visibility IN ('public','members'));
ALTER TABLE guests ADD COLUMN marriage_status TEXT NOT NULL DEFAULT '' CHECK(marriage_status IN ('','未婚','离异'));
ALTER TABLE guests ADD COLUMN photo_visibility TEXT NOT NULL DEFAULT 'public' CHECK(photo_visibility IN ('public','members'));

