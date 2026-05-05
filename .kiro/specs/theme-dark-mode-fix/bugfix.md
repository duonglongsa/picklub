# Bugfix Requirements Document

## Introduction

Ứng dụng KTUD Pickleball có nút chuyển đổi giao diện sáng/tối (light/dark theme), nhưng nhiều màn hình sử dụng màu sắc hardcoded dành cho chế độ sáng trong inline styles — các màu này không tự động thay đổi khi chuyển sang dark mode. Ngoài ra, nút chuyển đổi theme chỉ hiển thị trên Topbar (mobile), không có trên Sidebar (desktop), khiến người dùng desktop không thể chuyển theme.

**Nguyên nhân gốc:** Các component sử dụng `var(--court-50)` và các CSS custom property chỉ phù hợp với light mode trong inline styles. Inline styles không thể bị override bởi `[data-theme="dark"]` selectors trong CSS, nên chúng giữ nguyên màu sáng khi chuyển sang dark mode. Đồng thời, Sidebar thiếu nút toggle theme.

## Bug Analysis

### Current Behavior (Defect)

1.1 WHEN theme là dark mode VÀ trang DashboardPage hiển thị thông báo chưa đọc (unread) THEN hệ thống render background `var(--court-50)` (màu xanh rất nhạt oklch(0.97 0.04 145)) cho notification item, gây ra nền quá sáng trên dark background, khó đọc và không đồng nhất với giao diện tối

1.2 WHEN theme là dark mode VÀ trang LeaderboardPage hiển thị bảng xếp hạng với hàng của người dùng hiện tại THEN hệ thống render inline style `background: 'var(--court-50)'` cho hàng đó, tạo ra nền sáng chói trên bảng tối, phá vỡ giao diện dark mode

1.3 WHEN theme là dark mode VÀ trang LeaderboardPage hiển thị podium top 3 THEN hệ thống render số thứ hạng (#1, #2, #3) với các màu oklch hardcoded được thiết kế cho nền sáng, có thể gây ra contrast kém trên nền tối

1.4 WHEN theme là dark mode VÀ trang RecordMatchPage hiển thị panel "Đội của bạn" THEN hệ thống render `background: 'var(--court-50)'` và label `color: 'var(--court-700)'` cho panel, tạo ra nền sáng và chữ tối không phù hợp với dark mode

1.5 WHEN theme là dark mode VÀ trang RecordMatchPage hiển thị nhãn "BẠN" THEN hệ thống render `color: 'var(--court-700)'` cho nhãn, tạo ra chữ tối trên nền tối, gần như không đọc được

1.6 WHEN người dùng sử dụng ứng dụng trên desktop (viewport ≥ 1024px) THEN hệ thống hiển thị Sidebar nhưng KHÔNG có nút chuyển đổi theme, và Topbar (chứa nút toggle) bị ẩn bởi CSS `display: none`, khiến người dùng desktop không thể chuyển đổi giữa light/dark mode

### Expected Behavior (Correct)

2.1 WHEN theme là dark mode VÀ trang DashboardPage hiển thị thông báo chưa đọc THEN hệ thống SHALL render background phù hợp với dark mode (ví dụ: sử dụng `var(--surface-2)` hoặc một biến CSS dark-mode-aware) để notification item hiển thị rõ ràng và đồng nhất với giao diện tối

2.2 WHEN theme là dark mode VÀ trang LeaderboardPage hiển thị hàng của người dùng hiện tại THEN hệ thống SHALL render background phù hợp với dark mode cho hàng highlight, đảm bảo nổi bật nhưng không chói trên nền tối

2.3 WHEN theme là dark mode VÀ trang LeaderboardPage hiển thị podium top 3 THEN hệ thống SHALL render số thứ hạng với màu sắc có contrast đủ tốt trên nền tối của card

2.4 WHEN theme là dark mode VÀ trang RecordMatchPage hiển thị panel "Đội của bạn" THEN hệ thống SHALL render background và text color phù hợp với dark mode, đảm bảo panel dễ đọc và đồng nhất với giao diện tối

2.5 WHEN theme là dark mode VÀ trang RecordMatchPage hiển thị nhãn "BẠN" THEN hệ thống SHALL render nhãn với màu sắc có contrast đủ tốt trên nền tối, đảm bảo đọc được rõ ràng

2.6 WHEN người dùng sử dụng ứng dụng trên desktop (viewport ≥ 1024px) THEN hệ thống SHALL hiển thị nút chuyển đổi theme trong Sidebar, cho phép người dùng desktop chuyển đổi giữa light/dark mode

### Unchanged Behavior (Regression Prevention)

3.1 WHEN theme là light mode VÀ trang DashboardPage hiển thị thông báo THEN hệ thống SHALL CONTINUE TO render thông báo chưa đọc với nền xanh nhạt và thông báo đã đọc với nền surface-2 như hiện tại

3.2 WHEN theme là light mode VÀ trang LeaderboardPage hiển thị bảng xếp hạng THEN hệ thống SHALL CONTINUE TO highlight hàng của người dùng hiện tại với nền xanh nhạt và hiển thị podium top 3 với màu sắc hiện tại

3.3 WHEN theme là light mode VÀ trang RecordMatchPage hiển thị form ghi kết quả THEN hệ thống SHALL CONTINUE TO render panel "Đội của bạn" với nền xanh nhạt và nhãn "BẠN" với màu tối như hiện tại

3.4 WHEN người dùng sử dụng ứng dụng trên mobile (viewport < 1024px) THEN hệ thống SHALL CONTINUE TO hiển thị nút chuyển đổi theme trên Topbar như hiện tại

3.5 WHEN theme là light mode hoặc dark mode VÀ các trang ProfilePage, FinancePage, ReportPage hiển thị THEN hệ thống SHALL CONTINUE TO render đúng với CSS variables hiện tại vì các trang này không bị ảnh hưởng bởi bug

3.6 WHEN theme là dark mode VÀ CSS class `.nav-item.active` được áp dụng THEN hệ thống SHALL CONTINUE TO sử dụng dark mode override hiện có trong CSS (`oklch(0.62 0.18 145 / 0.15)`) cho nav item active
