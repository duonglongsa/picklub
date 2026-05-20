Phần 1: Tư duy đúng về Prompting (The Mindset)
Bản chất: Phá vỡ định kiến "ma thuật", chuyển đổi tư duy từ "ra lệnh" sang thiết kế ngữ cảnh kỹ thuật
. Prompting thực chất là viết bản đặc tả kỹ thuật (Spec) cho một "bộ não xác suất"
.
Mô hình tư duy "Junior Developer": Hãy xem AI là một nhân viên cấp dưới cực nhanh, giỏi bắt chước khuôn mẫu (pattern) nhưng kém trong việc "đoán ý" nếu không được hướng dẫn rõ ràng
.
Ánh xạ sang công việc hàng ngày: Giúp người nghe hiểu prompting thông qua các khái niệm quen thuộc
:
Role ↔ Trách nhiệm hệ thống/Kiến trúc.
Constraints ↔ Yêu cầu phi chức năng (NFRs).
Output Format ↔ Hợp đồng API / Giao diện (Interface).
Phần 2: Giải phẫu một Prompt hoàn hảo (The Spec Structure)
Để đảm bảo chất lượng đầu ra, một prompt kỹ thuật chuẩn cần có 5 thành phần cốt lõi
:
Role (Vai trò): Gán chuyên môn cụ thể (Ví dụ: Senior Java Dev, Cloud Architect)
.
Context (Ngữ cảnh): Cung cấp bối cảnh hệ thống, dự án hoặc bài toán (Ví dụ: Dự án migration từ Monolith sang Microservices)
.
Task (Nhiệm vụ): Dùng động từ hành động rõ ràng cho việc cần thực hiện
.
Constraints (Ràng buộc): Các giới hạn bắt buộc như ngôn ngữ lập trình, bảo mật, chi phí, hoặc hiệu năng (Đây là phần quan trọng nhất trong môi trường doanh nghiệp)
.
Output Format (Định dạng): Định nghĩa cấu trúc kết quả trả về (Ví dụ: Bảng Markdown, sơ đồ Mermaid, JSON)
.
Phần 3: Các kỹ thuật Prompting cốt lõi (Core Techniques)
Nền tảng (Foundation):
Zero-shot: Hỏi trực tiếp cho các tác vụ đơn giản
.
Few-shot: Cung cấp 1-3 ví dụ mẫu để AI bắt chước chuẩn mực nội bộ hoặc Coding Style của team
.
Suy luận logic (Reasoning):
Task Decomposition: Chia nhỏ các task khổng lồ thành nhiều bước nhỏ để tăng độ chính xác
.
Chain-of-Thought (CoT): Yêu cầu AI "suy nghĩ từng bước" trước khi đưa ra kết quả cuối nhằm giảm thiểu "ảo giác" (hallucination)
.
Phần 4: Tối ưu hóa & Kiểm soát chất lượng (QA & Advanced)
Kỹ thuật nâng cao dành cho SA/Senior:
Trade-off Matrix: Yêu cầu AI so sánh các phương án dựa trên nhiều tiêu chí (Latency, Cost, Scalability)
.
Failure Mode Prompting: Ép AI nghĩ về các điểm hệ thống có thể fail và cách xử lý
.
Self-Critique (Tự phản biện): Yêu cầu AI tự đóng vai "Reviewer khó tính" để tìm lỗ hổng trong giải pháp của chính nó
.
Scope Bounding: Khoanh vùng phạm vi để tránh AI đưa ra các đề xuất lan man, không thực tế
.
Phần 5: Ứng dụng thực tế vào quy trình hàng ngày (Daily Workflow)
Cho Solution Architect: Brainstorming phương án kiến trúc, review proposal, thực hiện Threat modeling, và tự động hóa viết tài liệu (ADR)
.
Cho Developer: Refactor code, phân tích lỗi (Root Cause Analysis), debug nhanh thông qua stack trace, và viết unit test bao phủ các trường hợp biên (edge cases)
.
Phần 6: Mở rộng quy mô & Quản trị (Scaling & Governance)
Thư viện Prompt Template: Xây dựng kho lưu trữ chung (ví dụ trên Git) để lưu trữ các mẫu prompt hiệu quả nhất cho team (Code Review, Incident Analysis, Architecture RFC)
.
An toàn dữ liệu: Nguyên tắc "Human in the Loop" (Con người chịu trách nhiệm cuối cùng) và tuyệt đối không đưa dữ liệu nhạy cảm (PII, API Keys, mã nguồn bí mật) vào prompt công khai
.
Phần kết: Call-to-Action
Prompting không chỉ là công cụ, mà là kỹ năng giao tiếp kỹ thuật cấp cao
.
Khuyến khích bắt đầu từ các bước nhỏ: chọn 1 task, áp dụng Prompt Spec và chia sẻ kết quả "Before/After" cho team
.
