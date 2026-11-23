-- 教学增强迁移：课堂教学模式配置、教师锁房/盲评管理口令，以及小组 V1->V2 迭代修订追踪
ALTER TABLE studio_rooms ADD COLUMN config TEXT NOT NULL DEFAULT '{}';
ALTER TABLE studio_rooms ADD COLUMN locked INTEGER NOT NULL DEFAULT 0;
ALTER TABLE studio_rooms ADD COLUMN blind INTEGER NOT NULL DEFAULT 0;
ALTER TABLE studio_rooms ADD COLUMN admin_hash TEXT NOT NULL DEFAULT '';
ALTER TABLE studio_plans ADD COLUMN revision INTEGER NOT NULL DEFAULT 1;
ALTER TABLE studio_plans ADD COLUMN parent_id INTEGER;
ALTER TABLE studio_plans ADD COLUMN archived INTEGER NOT NULL DEFAULT 0;
