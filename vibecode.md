# Kiro — Onboarding cho Lead & Dev
*Tài liệu trình bày nội bộ · 60 phút · Có demo live*

---

## Mở đầu: Vibe coding và bức tường vô hình *(10 phút)*

Vibe coding là cách làm việc đang được adopt rộng rãi — gõ một câu prompt, agent viết code, mình review, iterate. Nhanh, tự nhiên, ít friction. Với task nhỏ, prototype, hay codebase cá nhân, nó hoạt động rất tốt.

Nhưng khi đưa vào môi trường team thực tế, chúng ta bắt đầu gặp một bức tường vô hình.

**Agent không biết context của tổ chức.** Nó không biết DB naming convention của team, không biết error code nào đang dùng, không biết service nào phải gọi qua message queue thay vì gọi thẳng. Mỗi lần chat mới, phải giải thích lại từ đầu, hoặc paste rule vào prompt thủ công. Không có gì đảm bảo agent nhớ đến cuối conversation, càng không có gì đảm bảo session sau nó còn nhớ.

**Không có cơ chế bắt agent tuân theo quy trình tổ chức.** Agent biết viết code — nhưng không biết feature này cần PO approve trước khi dev design. Không biết API mới phải qua security review. Không biết test case phải export theo format của QA team. Những rule này tồn tại trong đầu người, không được encode ở đâu cả.

**Output không consistent giữa các thành viên.** Dev giỏi prompt thì kết quả tốt, dev khác prompt khác thì kết quả khác. Cùng một loại task, mỗi người làm ra một kiểu. Review mệt, maintain mệt hơn.

Vấn đề không phải ở AI — AI viết code tốt. Vấn đề là **không có lớp nào giữa prompt của cá nhân và execution của agent** để inject context tổ chức, enforce quy trình, và đảm bảo output nhất quán.

Đây là khoảng trống mà Kiro được thiết kế để lấp.

---

## Phần 1 · Kiro là gì?

Kiro là agentic IDE do AWS phát triển, xây trên nền Code OSS — giao diện quen thuộc như VS Code, tương thích settings và phần lớn extensions. Không cần setup lại từ đầu.

Slogan của họ là *"From vibe coding to production"* — Kiro hỗ trợ cả hai đầu: vừa cho phép prototype nhanh kiểu vibe, vừa có cơ chế đưa prototype đó thành production-ready code có spec, có tests, có documentation sống cùng code.

### Hai chế độ hoạt động

**Autopilot** — agent tự chạy end-to-end, tạo file, sửa code, chạy command mà không hỏi từng bước. Bạn có thể interrupt bất kỳ lúc nào, xem toàn bộ changes, hoặc revert.

**Supervised** — agent dừng lại sau mỗi lần edit file. Changes hiển thị theo từng hunk (nhóm dòng liên quan), và bạn có thể accept/reject/chat inline từng hunk. Phù hợp khi làm việc với code nhạy cảm hoặc khi mới onboard vào codebase lạ.

Hai chế độ này có thể toggle bất kỳ lúc nào trong phiên làm việc.

---

## Phần 2 · Các tính năng nền *(15 phút)*

### 2.1 Vibe Session

Đây là chế độ chat tự do — tương tác Q&A kiểu conversational, không có cấu trúc. Dùng khi: hỏi nhanh về codebase, debug, giải thích logic, prototype ý tưởng, hoặc explore tính năng mới.

Trong Vibe session, bạn có thể kéo thả file, image, PDF vào chat. Dùng context keys để attach thêm context: `#File`, `#Folder`, `#Problems`, `#Terminal`, `#Git Diff`.

Vibe và Spec không phải either/or — Vibe là điểm khởi đầu tự nhiên, Spec là khi bạn quyết định "feature này cần làm đúng bài".

*So với Claude Code: Claude Code cũng cho phép chat và viết code tự do theo kiểu vibe. Kiro Vibe session tương tự về UX, nhưng chạy trong IDE với full codebase context và tích hợp sẵn với Steering, Hooks, Spec — nên kết quả đã được filter qua context tổ chức trước khi ra output.*

`[DEMO: Mở Vibe session, hỏi một câu về codebase, kéo thả file vào chat]`

### 2.2 Steering — Project Knowledge

Steering là các Markdown file cung cấp persistent knowledge cho Kiro. Thay vì giải thích conventions mỗi lần chat — database naming, coding style, architecture decisions — bạn viết một lần vào steering file, agent tự load mỗi khi cần.

Kiro auto-generate 3 foundational files khi bắt đầu project:

- `product.md` — mục đích sản phẩm, target users, business objectives
- `tech.md` — frameworks, libraries, constraints
- `structure.md` — file organization, naming conventions, architecture

Steering có thể scoped theo workspace (`.kiro/steering/`) hoặc global cho tất cả projects (`~/.kiro/steering/`). Team có thể push steering qua MDM để enforce standards cho toàn bộ thành viên.

Có 4 inclusion modes: `always` (load mọi interaction), `fileMatch` (load khi mở file khớp pattern), `manual` (gõ `#steering-name` trong chat), `auto` (Kiro tự detect).

Steering file có thể reference file sống trong project: `#[[file:api/openapi.yaml]]` — agent tự load file đó vào context khi đọc steering.

### 2.3 Hooks — Event-Driven Automation

Hooks là automation chạy ngầm khi sự kiện xảy ra trong IDE. Ví dụ thực tế: save React component → auto update test file. Modify API endpoint → auto refresh README. Pre-commit → scan leaked credentials. Post task execution → auto run tests.

Trigger events: `fileEdited`, `fileCreated`, `fileDeleted`, `promptSubmit`, `agentStop`, `preToolUse`, `postToolUse`, `preTaskExecution`, `postTaskExecution`, `userTriggered`.

Mỗi hook có thể trigger 2 loại action: `askAgent` (gửi prompt cho agent) hoặc `runCommand` (chạy shell command).

Quan trọng: Hook files được commit vào Git — nghĩa là toàn team dùng chung, không cần mỗi người setup riêng.

### 2.4 Powers — Dynamic Tool Loading

Powers giải quyết một tension thực tế: agent cần đủ context để làm việc đúng, nhưng quá nhiều context (5 MCP servers = 180+ tools) làm agent chậm và kém chính xác.

Powers là packages gồm tools + workflows + best practices cho một technology cụ thể, và chỉ được activate on-demand theo keyword. Khi bạn gõ "Add a database on Supabase", Kiro detect → activate Supabase power → chỉ load tools liên quan. Khi chuyển sang task khác, power đó deactivate, power mới activate.

Ecosystem hiện có: Datadog, Dynatrace, Figma, Neon, Netlify, Postman, Supabase, Stripe, AWS Aurora, và nhiều hơn. Install one-click từ marketplace hoặc GitHub URL.

Khác với MCP (raw tool connection), Powers = MCP + steering + dynamic loading — context thông minh hơn.

---

## Phần 3 · Spec-Driven Development *(30 phút)*

Đây là trọng tâm. Spec là cách Kiro cấu trúc hóa quá trình phát triển feature — từ một câu prompt thành requirements → design → tasks → implementation có traceability.

### 3.1 Vấn đề Spec giải quyết

Workflow thông thường: nhận ticket → đọc requirements mơ hồ → bắt đầu code → giữa chừng phát hiện edge case → hỏi lại PO → code thêm → merge → documentation không ai viết.

Spec workflow: một prompt → Kiro expand thành structured requirements → design với interfaces và schemas → tasks với unit tests và integration tests đã được plan sẵn → implement từng task có progress tracking.

Điểm quan trọng nhất: **specs stay synced**. Code thay đổi thì spec được update, spec thay đổi thì tasks được refresh. Không còn documentation drift.

### 3.2 Kiro Built-in Spec

Workflow 3 bước, zero setup, phù hợp cho 1 dev làm feature từ đầu đến cuối.

**Bước 1: Requirements**

Bạn nhập một prompt, ví dụ: *"Add a review system for products"*. Kiro tự expand thành user stories với acceptance criteria dùng EARS notation (Easy Approach to Requirements Syntax) — một format chuẩn giúp phát biểu requirements rõ ràng, không mơ hồ. Kiro cũng làm rõ assumptions và edge cases mà bạn có thể chưa nghĩ đến.

**Bước 2: Design**

Sau khi bạn approve requirements, Kiro phân tích codebase + requirements để sinh: data flow diagrams, TypeScript interfaces, DB schemas, API endpoints. Không còn back-and-forth về "requirements này nghĩa là gì" — design được derive trực tiếp từ requirements đã approve.

**Bước 3: Tasks**

Kiro sinh tasks và sub-tasks, sắp xếp theo dependency — DB trước, API sau, UI cuối. Mỗi task đã include unit tests, integration tests, loading states, accessibility. Mỗi task link ngược về requirement tương ứng (traceability).

Trong task interface: bạn trigger từng task, thấy progress indicator, completion status, và có thể audit toàn bộ code diffs + execution history.

`[DEMO: Tạo Spec mới từ Spec Panel, nhập prompt, review requirements, xem design, xem tasks]`

Output lưu tại:

```
.kiro/specs/<feature>/
├── requirements.md     # User stories + EARS acceptance criteria
├── design.md           # Interfaces, diagrams, schemas
└── tasks.md            # Ordered tasks with checkboxes
```

### 3.3 Custom Spec — Workflow của team

Kiro built-in phù hợp khi 1 dev tự làm. Với team enterprise có nhiều roles, chúng ta cần thêm: handoff có cấu trúc giữa PO → SA → Dev → QA, gate control (không cho skip phase), brainstorm trước khi viết, validate ở mỗi phase, và output theo chuẩn tổ chức.

Custom Spec được xây trên **Skills** của Kiro — modular instruction packages kích hoạt bằng slash command.

**Kiến trúc:**

```
.kiro/skills/
├── spec-po/          # PO/BA — user story
├── spec-sa/          # SA — system impact, HLD review
├── spec-dev/         # Dev — technical design + tasks
├── spec-qa/          # QA — test plan
├── spec-qa-design/   # QA — test case tree (ISTQB 7-node)
└── spec-qa-export/   # QA — export Excel
```

**Workflow: 4 Roles × 3 Steps**

Mỗi role chạy 3 bước: Brainstorm → Draft → Validate.

- **PO** (`/spec-po`): AI hỏi về bài toán thực, ranh giới, rủi ro, đề xuất 2-3 hướng → sinh `user-story.md` với CARD, quy trình nghiệp vụ, Business Rules, Acceptance Criteria dạng Given-When-Then → validate content, conflict, feasibility.

- **SA** (`/spec-sa`): Assess system impact — kết nối mới, event mới, auth thay đổi → sinh gợi ý cập nhật HLD → validate completeness. Có thể skip nếu feature không ảnh hưởng kiến trúc.

- **Dev** (`/spec-dev`): Component discovery, design decisions (đề xuất 2 phương án), risk scan → sinh technical design theo template (API, UI, Job/Consumer) → breakdown tasks theo thứ tự: DB → API → UI → Unit Test → Integration → E2E → validate design.

- **QA** (`/spec-qa` + `/spec-qa-design`): Risk areas, coverage priority mapping → gap analysis + test plan → cây test case 7-node theo ISTQB → export Excel 16 cột.

**Gate control** qua `.status` file — agent không cho chạy phase tiếp theo nếu phase trước chưa approve:

```
(empty) → po-approved → sa-approved/sa-skipped → dev-approved → qa-approved
```

`[DEMO: Gõ /spec-po trên một feature mẫu, xem AI brainstorm, xem user-story.md sinh ra, xem .status file]`

**Output hoàn chỉnh của một feature:**

```
.kiro/specs/<feature>/
├── .status
├── brainstorm/           # po, sa, dev, qa brainstorm notes
├── user-story.md
├── validate-notes.md
├── technical-design/     # api-01-*.md, ui-01-*.md, worker-*.md
├── design-validate-notes.md
├── tasks.md
├── test-plan.md
├── test-design/          # cây 7-node theo ISTQB
└── test-cases/           # Excel export
```

### 3.4 Khi nào dùng gì?

| Tình huống | Dùng |
|---|---|
| Hỏi nhanh, debug, explore | Vibe session |
| Feature nhỏ, 1 dev tự làm | Kiro Built-in Spec |
| Feature phức tạp, multi-role | Custom Spec (skills) |
| Enforce standards cho team | Steering + Hooks |
| Tích hợp external service | Powers / MCP |

---

## Phần 4 · Case Study nhanh *(trong thời gian demo)*

**Case 1 — Sync Job Code** (built-in, đơn giản): Backend consumer, không UI. Workflow thẳng: user-story → tasks → implement. 7 groups, 22 tasks, tất cả hoàn thành. Không cần brainstorm phức tạp, không cần QA design.

**Case 2 — Source Analyzer Admin** (custom, full pipeline): 14 API endpoints + 6 pages frontend. Đi qua đầy đủ PO → SA (skip) → Dev → QA. Output: 4 API specs + 4 UI specs + tasks.md + test-plan.md. `.status = qa-approved`. Từ spec → code hoàn chỉnh với E2E tests.

---

## Tổng kết & Next Steps *(5 phút)*

Kiro không thay đổi cách bạn code — nó thay đổi cách bạn **bắt đầu** code. Thay vì nhảy thẳng vào implementation, bạn dành 30 phút để Kiro giúp bạn hiểu đúng bài toán, sau đó implement với confidence.

**Để bắt đầu ngay:**

1. Download Kiro tại kiro.dev — tương thích VS Code settings, không cần setup lại từ đầu
2. Thử Vibe session với codebase hiện tại — hỏi về một phần code bạn chưa quen
3. Tạo steering files cho project: product.md, tech.md, structure.md
4. Feature tiếp theo → mở Spec Panel thay vì bắt đầu code ngay

**Với lead:** Steering + Hooks là cách enforce coding standards mà không cần code review cho từng convention nhỏ. Custom Spec là cách có audit trail từ requirements đến test cases.

---

*Q&A*