def calculate_academic_score(records):
    total_score = 0
    total_credit = 0

    for record in records:
        if record["record_type"] == "课程成绩":
            detail = record["record_detail"]
            score = detail["score"]
            credit = detail["credit"]

            total_score += score * credit
            total_credit += credit

    if total_credit == 0:
        return None

    return round(total_score / total_credit, 2)

def calculate_practice_score(records):
    total_hours = 0
    has_record = False

    for record in records:
        if record["record_type"] == "实践活动":
            total_hours += record["record_detail"]["hours"]
            has_record = True

    if not has_record:
        return None

    return round(min(total_hours / 40 * 100, 100), 2)

def calculate_fitness_score(records):
    scores = []

    for record in records:
        if record["record_type"] == "体质测试":
            scores.append(record["record_detail"]["score"])

    if len(scores) != 1:
        return None

    return round(scores[0], 2)

def calculate_innovation_score(records):
    level_points = {
        "校级": 10,
        "市级": 20,
        "省级": 20,
        "国家级": 30
    }

    achievement_points = {}

    for record in records:
        if record["record_type"] == "创新成果":
            name = record["record_name"]
            level = record["record_detail"]["level"]
            points = level_points[level]

            achievement_points[name] = max(
                achievement_points.get(name, 0),
                points
            )

    if not achievement_points:
        return None

    total_points = sum(achievement_points.values())

    return round(min(total_points / 30 * 100, 100), 2)

def calculate_profile(records):
    return {
        "academic_score": calculate_academic_score(records),
        "practice_score": calculate_practice_score(records),
        "fitness_score": calculate_fitness_score(records),
        "innovation_score": calculate_innovation_score(records)
    }