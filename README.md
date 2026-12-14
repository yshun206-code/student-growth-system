# 大学生成长画像分析与可视化系统

## 1. 技术栈

- 后端：Python 3.12 + FastAPI
- 数据库：MySQL 8.x
- 前端：HTML + CSS + JavaScript + ECharts
- 版本管理：GitHub

## 2. 安装项目依赖

使用 PyCharm 打开项目并创建 Python 3.12 虚拟环境。

```bash
python -m pip install -r backend/requirements.txt
```

## 3. 初始化数据库

安装并启动 MySQL，在新环境中导入 database/schema.sql。

创建本地数据库账号，并授予 student_growth
数据库的查询、新增、修改和删除权限。
完成数据库初始化后，导入 database/seed.sql 获取统一模拟测试数据。测试学号为 DEMO001，学期为 2026-2027-1。

## 4. 配置数据库连接

复制 .env.example 文件，将副本命名为 .env。

根据本机 MySQL 的账号和密码修改配置。

注意：不要将 .env 上传至 GitHub。

## 5. 启动后端服务

在项目根目录执行：

```bash
python -m uvicorn backend.main:app --reload
```

启动后从同一个服务打开：

- 系统页面：[学生管理](http://127.0.0.1:8000/frontend/)，可进入成长记录和画像展示页面。
- [Swagger 接口文档](http://127.0.0.1:8000/docs)。

演示时请选择模拟学生 `DEMO001` 和学期 `2026-2027-1`，点击「一键生成画像」后检查四维得分。前端会请求同一地址的 API，无需另外启动静态文件服务器。

## 6. 运行单元测试

```bash
python -m unittest discover -s tests -p test_profile.py -v
```

## 7. 接口文档

详见 docs/api.md。
