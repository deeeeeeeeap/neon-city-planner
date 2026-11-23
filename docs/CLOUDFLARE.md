# Cloudflare Workers / D1 与仓库构建

正式架构：浏览器 → Workers Static Assets（`public/`），同源 `/api/*` 优先进入 `worker.mjs` → 已有 D1 绑定 `DB`。沿用原 Worker 名 `paper-city-planner`、数据库名 `paper-city-planner-db`、database_id 及兼容日期，未创建第二个正式库。旧表 `leaderboard` 与 GET/POST `/api/leaderboard` 保留，不把未经复演的历史分数混入课堂。

## 与已连接仓库配合

本地交付目录未发现 Git 元数据，不能由它推断线上连接的是哪个仓库或分支。Cloudflare 控制台的 Workers Builds → Settings 中核对仓库、生产分支与根目录；若该项目位于单仓子目录，根目录应指向含 `wrangler.jsonc` 的这一层。**仓库已连自动构建时，推送本身可能触发生产发布。** 本次没有推送或修改这些设置。

- 安装：`npm ci`。前端为浏览器原生 ES 模块，生产不需要 Vite、Node 服务器或外部素材。
- 构建：`npm run build`（生成离线资源并 dry-run Worker）。
- 正式部署命令：`npx wrangler deploy --config wrangler.jsonc`，只在确认目标、迁移与上线窗口后执行。不要沿用旧版 Vite 的 dist 重定向配置。
- 导入代码时带上根目录的 package/lock、配置、Worker、`public/`、`server/`、`scripts/`、`tests/`、`migrations/`。不要推送 `.wrangler/`、本机 SQLite、`work/` 或其他本地凭据。
- 不把 D1 远程迁移嵌入日常 build；普通预览构建不应写生产库。

## 已有库的上线顺序（操作手册，未执行远程步骤）

1. 核对绑定指向，以及线上当前 Worker 版本、数据库备份/恢复点。在拟发布仓库里先运行 `npm test`、`npm run build`，再用全新本地 D1 演练开课与提交。
2. 只读检查 `npx wrangler d1 migrations list DB --remote`、旧表结构与历史行数。原 `0001_init.sql` 未改动。若线上已有 leaderboard，但迁移清单把 0001 显示为未应用，说明旧库可能由单独执行 SQL 创建。**停在这里**，在数据库副本比对表、索引及迁移历史，确定基线再继续，不能直接重放 0001。
3. 确认基线和备份后，有授权的维护者执行 `npx wrangler d1 migrations apply DB --remote`。`0002_classroom.sql` 新建课堂与方案表；`0003_field_notes.sql` 给新方案表追加假设记录；`0004_pedagogy.sql` 追加课堂教学配置、教师锁房/盲评/口令哈希与 V1→V2 修订追踪列（均为带默认值的增量列，不影响历史数据）。旧排行榜无需搬迁或回填。
4. 发布 Worker 与同版本静态资产。分别检查首页、`/api/leaderboard`、教师创建测试课堂、另一浏览器加入、提交及回放。若账号额外配置了鉴权、缓存、Access 或 WAF，以实际域名验收为准。
5. 回滚应用时回到之前的 Worker / 静态资产版本，保留新增的课堂表。不要对线上库做 DROP 或盲目恢复整个数据库，否则可能丢失上线后收集的作业。

## API 与重放约定

| 请求 | 用途 |
| --- | --- |
| POST /api/rooms | 教师提供 title、scenario、version、可选 config，获得八位课堂码与一次性教师管理口令；未传 version 的历史客户端沿用原规则 |
| GET /api/rooms/:code | 课堂信息、教学配置与方案摘要（支持 `after` 分页、`full=1` 全过程导出；盲评时非管理员自动匿名化） |
| POST /api/rooms/:code/settings | 凭教师管理口令（`adminToken` / `X-Admin-Token`）控制锁房截止、盲评开关、更新教学配置与归档测试提交 |
| POST /api/rooms/:code/plans | version、attempt（UUID v4）、team、reflection、turns、可选 notes 与 parentId；Worker 按课堂课题与红线复演六轮 |
| GET /api/rooms/:code/plans/:id | 同一课堂内的行动、假设与反思，供单组逐轮回放或双组并排对比 |

相同课堂、相同 attempt 与相同内容的重试返回同一作业；标识冲突但内容不同返回 409。计划提交不接受客户端提供的指标作为成绩。数据库不可用返回 503，个人练习仍可在浏览器结算。课堂码用于教学分组，不构成教师身份认证、实名答卷或学生私密存储。

回放依赖保存时的规则版本。修改计算公式、起始场地或目标时，应保留旧版本模拟器并按房间版本分发，或显式结束旧课堂并为新课题另开课堂；不要在原规则标签下修改模型后重新解释历史成绩。

规则版本演进与增量兼容：新课默认使用 `estuary-3`（三题差异化底图、分期拨款、两阶段事件与公平代价指标）；已有 `estuary-1`、`estuary-2` 课堂继续按开课时的规则版本验证与精确回放，互不干扰。合建记录保存新增道路的格号；Worker 使用房间的规则版本、教学红线与当时的底图校验路段、额度和总费用，不采信浏览器提供的成绩。
