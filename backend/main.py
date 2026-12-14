from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field
from fastapi import FastAPI
from backend.database import get_connection
from fastapi import HTTPException
from mysql.connector import IntegrityError
from typing import Literal
import json
from uuid import uuid4
from backend.profile import calculate_profile
from datetime import datetime
from pathlib import Path

class Student(BaseModel):
    student_id: str = Field(min_length=1, max_length=20)
    student_name: str = Field(min_length=1, max_length=50)
    class_name: str = Field(min_length=1, max_length=100)

class GrowthRecord(BaseModel):
    student_id: str = Field(min_length=1, max_length=20)
    semester: str
    record_type: Literal[
        "课程成绩", "实践活动", "体质测试", "创新成果"
    ]
    record_name: str
    record_detail: dict
    source_system: str
    source_record_id: str

class ReviewRecord(BaseModel):
    review_status: Literal["已通过", "已退回"]

class ProfileRequest(BaseModel):
    student_id: str
    semester: str

def validate_record(record: GrowthRecord):
    if record.record_type == "课程成绩":
        score = record.record_detail.get("score")
        credit = record.record_detail.get("credit")

        if type(score) not in (int, float) or not 0 <= score <= 100:
            raise HTTPException(
                status_code=400,
                detail="课程成绩必须在0到100之间"
            )

        if type(credit) not in (int, float) or not 0 < credit < float("inf"):
            raise HTTPException(
                status_code=400,
                detail="学分必须大于0且为有限数值"
            )

    elif record.record_type == "实践活动":
        hours = record.record_detail.get("hours")

        if type(hours) not in (int, float) or not 0 <= hours < float("inf"):
            raise HTTPException(status_code=400, detail="实践时长不合法")

    elif record.record_type == "体质测试":
        score = record.record_detail.get("score")

        if type(score) not in (int, float) or not 0 <= score <= 100:
            raise HTTPException(status_code=400, detail="体测成绩不合法")

    elif record.record_type == "创新成果":
        level = record.record_detail.get("level")

        if level not in ("校级", "市级", "省级", "国家级"):
            raise HTTPException(status_code=400, detail="成果级别不合法")



app = FastAPI(title="大学生成长画像系统")
app.mount(
    "/frontend",
    StaticFiles(directory=Path(__file__).resolve().parents[1] / "frontend", html=True),
    name="frontend",
)


@app.get("/")
def root():
    return JSONResponse(
        content={"message": "系统启动成功"},
        media_type="application/json; charset=utf-8"
    )

@app.get("/api/students")
def get_students():
    with get_connection() as conn:
        with conn.cursor(dictionary=True) as cursor:
            cursor.execute("SELECT * FROM student")
            students = cursor.fetchall()
    return students

@app.post("/api/students", status_code=201)
def add_student(student: Student):
    try:
        with get_connection() as conn:
            with conn.cursor() as cursor:
                sql = """
                    INSERT INTO student
                    (student_id, student_name, class_name)
                    VALUES (%s, %s, %s)
                """
                cursor.execute(sql, (
                    student.student_id,
                    student.student_name,
                    student.class_name
                ))
                conn.commit()

    except IntegrityError as e:
        if e.errno == 1062:
            raise HTTPException(
                status_code=409,
                detail="学号已存在"
            )
        raise HTTPException(
            status_code=500,
            detail="新增学生失败，请联系管理员"
        )

    return {"message": "新增成功"}

@app.post("/api/records", status_code=201)
def add_record(record: GrowthRecord):
    validate_record(record)

    try:
        with get_connection() as conn:
            with conn.cursor() as cursor:
                sql = """
                    INSERT INTO growth_record (
                        student_id, semester, record_type,
                        record_name, record_detail, source_system,
                        source_record_id, import_batch_id
                    )
                    VALUES (%s, %s, %s, %s, %s, %s, %s, %s)
                """

                cursor.execute(sql, (
                    record.student_id,
                    record.semester,
                    record.record_type,
                    record.record_name,
                    json.dumps(record.record_detail, ensure_ascii=False),
                    record.source_system,
                    record.source_record_id,
                    uuid4().hex
                ))

                conn.commit()

    except IntegrityError as e:
        if e.errno == 1062:
            raise HTTPException(status_code=409, detail="成长记录已存在")
        if e.errno == 1452:
            raise HTTPException(status_code=404, detail="学生不存在")
        raise

    return {"message": "成长记录新增成功"}

@app.get("/api/records")
def get_records(student_id: str, semester: str):
    with get_connection() as conn:
        with conn.cursor(dictionary=True) as cursor:
            sql = """
                SELECT * FROM growth_record
                WHERE student_id = %s AND semester = %s
            """
            cursor.execute(sql, (student_id, semester))
            records = cursor.fetchall()

    for record in records:
        if isinstance(record["record_detail"], str):
            record["record_detail"] = json.loads(record["record_detail"])

    return records

@app.patch("/api/records/{record_id}/review")
def review_record(record_id: int, review: ReviewRecord):
    with get_connection() as conn:
        with conn.cursor() as cursor:
            sql = """
                UPDATE growth_record
                SET review_status = %s
                WHERE record_id = %s
                  AND review_status = '待审核'
                  AND is_valid = 1
            """

            cursor.execute(sql, (
                review.review_status,
                record_id
            ))

            if cursor.rowcount == 0:
                raise HTTPException(
                    status_code=409,
                    detail="记录不存在或不可审核"
                )

            conn.commit()

    return {"message": "审核成功"}

def get_profile_records(student_id: str, semester: str):
    with get_connection() as conn:
        with conn.cursor(dictionary=True) as cursor:
            sql = """
                SELECT record_type, record_name, record_detail
                FROM growth_record
                WHERE student_id = %s
                  AND semester = %s
                  AND review_status = '已通过'
                  AND is_valid = 1
            """

            cursor.execute(sql, (student_id, semester))
            records = cursor.fetchall()

    for record in records:
        if isinstance(record["record_detail"], str):
            record["record_detail"] = json.loads(
                record["record_detail"]
            )

    return records

@app.post("/api/profiles", status_code=201)
def generate_profile(request: ProfileRequest):
    records = get_profile_records(
        request.student_id,
        request.semester
    )

    cutoff_at = datetime.now()
    scores = calculate_profile(records)

    data_status = {}

    for key, score in scores.items():
        if score is None:
            data_status[key] = "暂无数据"
        else:
            data_status[key] = "完整"

    try:
        with get_connection() as conn:
            with conn.cursor() as cursor:
                sql = """
                    INSERT INTO semester_profile (
                        student_id, semester,
                        academic_score, practice_score,
                        fitness_score, innovation_score,
                        data_status, rule_version,
                        data_cutoff_at, calculated_at
                    )
                    VALUES (%s, %s, %s, %s, %s, %s,
                            %s, %s, %s, NOW())
                """

                cursor.execute(sql, (
                    request.student_id,
                    request.semester,
                    scores["academic_score"],
                    scores["practice_score"],
                    scores["fitness_score"],
                    scores["innovation_score"],
                    json.dumps(data_status, ensure_ascii=False),
                    "v1.0",
                    cutoff_at
                ))

                profile_id = cursor.lastrowid
                conn.commit()

    except IntegrityError as e:
        if e.errno == 1452:
            raise HTTPException(
                status_code=404,
                detail="学生不存在"
            )
        raise

    return {
        "message": "画像生成成功",
        "profile_id": profile_id,
        "scores": scores,
        "data_status": data_status
    }

@app.get("/api/profiles")
def get_profile(student_id: str, semester: str):
    with get_connection() as conn:
        with conn.cursor(dictionary=True) as cursor:
            sql = """
                SELECT * FROM semester_profile
                WHERE student_id = %s
                  AND semester = %s
                ORDER BY calculated_at DESC, profile_id DESC
                LIMIT 1
            """

            cursor.execute(sql, (student_id, semester))
            profile = cursor.fetchone()

    if profile is None:
        raise HTTPException(
            status_code=404,
            detail="画像不存在"
        )

    if isinstance(profile["data_status"], str):
        profile["data_status"] = json.loads(
            profile["data_status"]
        )

    return profile
