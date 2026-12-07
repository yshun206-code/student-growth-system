import unittest
from backend.profile import calculate_profile


class TestProfile(unittest.TestCase):

    def test_calculate_profile(self):
        records = [
            {
                "record_type": "课程成绩",
                "record_detail": {"score": 85, "credit": 3}
            },
            {
                "record_type": "实践活动",
                "record_detail": {"hours": 30}
            },
            {
                "record_type": "体质测试",
                "record_detail": {"score": 82}
            },
            {
                "record_type": "创新成果",
                "record_name": "模拟竞赛获奖",
                "record_detail": {"level": "省级"}
            }
        ]

        result = calculate_profile(records)

        print(result)

        self.assertEqual(result, {
            "academic_score": 85.0,
            "practice_score": 75.0,
            "fitness_score": 82,
            "innovation_score": 66.67
        })