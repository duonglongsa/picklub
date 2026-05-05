# Requirements Document

## Introduction

Tính năng tra soát giao dịch (Transaction Lookup) cho phép Admin và thành viên CLB KTUD Pickleball tra cứu, kiểm tra các giao dịch theo người đóng. Bao gồm hai view chuyên biệt: (1) Bảng theo dõi đóng quỹ tháng (hội phí) hiển thị trạng thái đóng/chưa đóng của từng thành viên theo từng tháng, và (2) View đóng góp khác (mạnh thường quân, phạt, kèo nước, v.v.) hiển thị lịch sử đóng góp ngoài hội phí.

## Glossary

- **Transaction_Lookup_Page**: Trang tra soát giao dịch chính, chứa các tab/view con cho từng loại tra soát
- **Monthly_Dues_View**: View hiển thị bảng đóng quỹ tháng (hội phí) theo dạng ma trận thành viên × tháng
- **Contributions_View**: View hiển thị danh sách các khoản đóng góp khác ngoài hội phí
- **Member**: Thành viên CLB có profile trong bảng profiles
- **Transaction**: Bản ghi giao dịch trong bảng transactions, bao gồm description, amount, type, category, transaction_date, created_by
- **Monthly_Dues**: Giao dịch thuộc category 'Hội phí' — khoản đóng quỹ hàng tháng bắt buộc của thành viên
- **Contribution**: Giao dịch thuộc category 'Mạnh thường quân' hoặc các khoản INCOME khác ngoài 'Hội phí' — bao gồm ủng hộ, phạt, kèo nước
- **Payment_Status**: Trạng thái đóng quỹ của một thành viên trong một tháng cụ thể (Đã đóng / Chưa đóng)
- **Description_Parser**: Logic trích xuất tên thành viên từ trường description của giao dịch (format: "Tên - Nội dung")

## Requirements

### Requirement 1: Tra soát giao dịch theo người đóng

**User Story:** As an Admin, I want to look up transactions by the person who paid, so that I can audit payment compliance and track individual contribution history.

#### Acceptance Criteria

1. THE Transaction_Lookup_Page SHALL provide a search/filter input that allows filtering transactions by member name
2. WHEN a member name is entered in the search filter, THE Transaction_Lookup_Page SHALL display all transactions whose description contains the specified member name
3. WHEN a member name filter is applied, THE Transaction_Lookup_Page SHALL display the total amount of filtered transactions
4. THE Transaction_Lookup_Page SHALL display each matching transaction with: transaction date, description, category, and amount
5. WHEN no transactions match the search filter, THE Transaction_Lookup_Page SHALL display a message "Không tìm thấy giao dịch"

### Requirement 2: View đóng quỹ tháng (Monthly Dues View)

**User Story:** As an Admin, I want to see a table showing which members have paid their monthly dues for each month, so that I can quickly identify who has not paid and follow up.

#### Acceptance Criteria

1. THE Monthly_Dues_View SHALL display a matrix table with members as rows and months as columns
2. THE Monthly_Dues_View SHALL list all active members from the profiles table as rows
3. THE Monthly_Dues_View SHALL display months in chronological order as columns
4. WHEN a member has a transaction with category 'Hội phí' matching a specific month, THE Monthly_Dues_View SHALL display Payment_Status as "Đã đóng" with the paid amount for that cell
5. WHEN a member does not have a matching 'Hội phí' transaction for a specific month, THE Monthly_Dues_View SHALL display Payment_Status as "Chưa đóng" for that cell
6. THE Monthly_Dues_View SHALL visually distinguish "Đã đóng" cells from "Chưa đóng" cells using color coding (green for paid, red/orange for unpaid)
7. THE Monthly_Dues_View SHALL display a summary row showing the total number of members who have paid and who have not paid for each month
8. WHEN a "Đã đóng" cell is present, THE Monthly_Dues_View SHALL display the transaction date of the payment
9. THE Monthly_Dues_View SHALL provide a month range filter to select which months to display

### Requirement 3: View đóng góp khác (Other Contributions View)

**User Story:** As an Admin, I want to see a dedicated view for non-dues contributions (sponsors, fines, bets), so that I can track all additional income sources by contributor.

#### Acceptance Criteria

1. THE Contributions_View SHALL display all INCOME transactions that do not belong to category 'Hội phí'
2. THE Contributions_View SHALL display each contribution with: contributor name (extracted from description), date, description, amount, and category
3. THE Contributions_View SHALL allow filtering contributions by category (Mạnh thường quân, Khác)
4. THE Contributions_View SHALL allow filtering contributions by date range
5. THE Contributions_View SHALL display the total contribution amount for the current filter selection
6. THE Contributions_View SHALL sort contributions by transaction date in descending order by default
7. WHEN a contributor name filter is applied, THE Contributions_View SHALL display only contributions matching the specified contributor

### Requirement 4: Navigation và Tab Structure

**User Story:** As a user, I want to navigate between the monthly dues view and contributions view easily, so that I can switch between different audit perspectives without leaving the page.

#### Acceptance Criteria

1. THE Transaction_Lookup_Page SHALL provide tab navigation with at least two tabs: "Quỹ tháng" (Monthly Dues) and "Đóng góp khác" (Other Contributions)
2. WHEN a tab is selected, THE Transaction_Lookup_Page SHALL display the corresponding view and hide other views
3. THE Transaction_Lookup_Page SHALL be accessible from the main navigation under the Finance section
4. THE Transaction_Lookup_Page SHALL be accessible to all authenticated members (read-only)

### Requirement 5: Trích xuất tên thành viên từ mô tả giao dịch

**User Story:** As a developer, I want to parse member names from transaction descriptions, so that transactions can be attributed to specific members for lookup and reporting.

#### Acceptance Criteria

1. THE Description_Parser SHALL extract the member name from descriptions following the format "Tên thành viên - Nội dung giao dịch" by splitting on the first " - " delimiter
2. WHEN a description does not contain the " - " delimiter, THE Description_Parser SHALL return the full description as the contributor identifier
3. FOR ALL valid transaction descriptions containing the " - " delimiter, parsing then reconstructing the description SHALL preserve the original member name (round-trip property)
4. THE Description_Parser SHALL handle descriptions with multiple " - " delimiters by using only the first occurrence as the split point
