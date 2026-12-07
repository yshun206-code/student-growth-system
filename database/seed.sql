USE student_growth;
SET NAMES utf8mb4;

INSERT INTO student (
    student_id, student_name, class_name
)
VALUES ('DEMO001', '模拟学生', '人工智能1班')
ON DUPLICATE KEY UPDATE student_id = student_id;

INSERT INTO growth_record (
    student_id, semester, record_type,
    record_name, record_detail, source_system,
    source_record_id, import_batch_id,
    review_status, is_valid
)
VALUES
(
    'DEMO001', '2026-2027-1', '课程成绩',
    '软件工程', JSON_OBJECT('score', 85, 'credit', 3),
    '模拟测试系统', 'DEMO-C001', 'DEMO-BATCH-001',
    '已通过', 1
),
(
    'DEMO001', '2026-2027-1', '实践活动',
    '志愿服务', JSON_OBJECT('hours', 30),
    '模拟测试系统', 'DEMO-P001', 'DEMO-BATCH-001',
    '已通过', 1
),
(
    'DEMO001', '2026-2027-1', '体质测试',
    '学期体测', JSON_OBJECT('score', 82),
    '模拟测试系统', 'DEMO-F001', 'DEMO-BATCH-001',
    '已通过', 1
),
(
    'DEMO001', '2026-2027-1', '创新成果',
    '模拟竞赛获奖', JSON_OBJECT('level', '省级'),
    '模拟测试系统', 'DEMO-I001', 'DEMO-BATCH-001',
    '已通过', 1
)
ON DUPLICATE KEY UPDATE record_id = record_id;