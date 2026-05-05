# Requirements Document

## Introduction

Pickleball Club Manager là ứng dụng web quản lý các hoạt động cốt lõi của câu lạc bộ Pickleball KTUD, bao gồm theo dõi thành tích người chơi qua hệ thống ELO, quản lý tài chính cơ bản, ghi nhận kết quả trận đấu, và hiển thị bảng xếp hạng. Hệ thống phục vụ hai nhóm người dùng chính: thành viên (Member) và quản trị viên (Admin).

## Glossary

- **System**: Ứng dụng Pickleball Club Manager
- **User**: Người dùng của hệ thống (bao gồm Member và Admin)
- **Member**: Thành viên câu lạc bộ, người chơi Pickleball
- **Admin**: Quản trị viên câu lạc bộ, có quyền quản lý tài chính
- **ELO_Rating**: Điểm đánh giá kỹ năng của người chơi theo hệ thống ELO
- **Match**: Trận đấu Pickleball
- **Singles_Match**: Trận đấu đơn (1 vs 1)
- **Doubles_Match**: Trận đấu đôi (2 vs 2)
- **Transaction**: Giao dịch tài chính (thu hoặc chi)
- **Leaderboard**: Bảng xếp hạng người chơi
- **Authentication_Service**: Dịch vụ xác thực người dùng
- **ELO_Calculator**: Bộ tính toán điểm ELO
- **Match_Recorder**: Bộ ghi nhận kết quả trận đấu
- **Finance_Manager**: Bộ quản lý tài chính
- **Password_Hasher**: Bộ mã hóa mật khẩu
- **Database**: Cơ sở dữ liệu lưu trữ thông tin

## Requirements

### Requirement 1: User Registration

**User Story:** As a new player, I want to register an account, so that I can join the club and track my performance.

#### Acceptance Criteria

1. WHEN a User submits registration with full name, email, and password, THE System SHALL validate that the email is unique
2. IF the email already exists in the Database, THEN THE System SHALL return an error message indicating duplicate email
3. WHEN registration data is valid, THE System SHALL hash the password using the Password_Hasher
4. WHEN the password is hashed, THE System SHALL create a new User record with role set to MEMBER and ELO_Rating set to 1200
5. WHEN the User record is created, THE System SHALL store it in the Database
6. WHEN the User is stored successfully, THE System SHALL return a success confirmation

### Requirement 2: User Authentication

**User Story:** As a registered user, I want to log in with my email and password, so that I can access my account and club features.

#### Acceptance Criteria

1. WHEN a User submits login credentials with email and password, THE System SHALL retrieve the User record from the Database by email
2. IF no User record is found, THEN THE System SHALL return an authentication error
3. WHEN a User record is found, THE Authentication_Service SHALL verify the password against the stored password hash
4. IF the password verification fails, THEN THE System SHALL return an authentication error
5. WHEN the password is verified successfully, THE System SHALL create an authenticated session for the User
6. WHEN the session is created, THE System SHALL return the User profile including id, full name, email, role, and ELO_Rating

### Requirement 3: Password Security

**User Story:** As a system administrator, I want user passwords to be securely stored, so that user accounts are protected from unauthorized access.

#### Acceptance Criteria

1. THE Password_Hasher SHALL use a cryptographically secure hashing algorithm
2. WHEN a password is provided for hashing, THE Password_Hasher SHALL generate a unique salt
3. WHEN the salt is generated, THE Password_Hasher SHALL combine the password with the salt and produce a hash
4. THE System SHALL store only the password hash in the Database
5. THE System SHALL NOT store plaintext passwords in any form

### Requirement 4: Singles Match Recording

**User Story:** As a member, I want to record the result of a singles match, so that my ELO rating is updated accurately.

#### Acceptance Criteria

1. WHEN a Member submits a Singles_Match result with two player IDs and a score, THE Match_Recorder SHALL validate that both players exist in the Database
2. WHEN players are validated, THE Match_Recorder SHALL retrieve the current ELO_Rating for both players
3. WHEN ELO ratings are retrieved, THE ELO_Calculator SHALL calculate the expected score for each player using the formula E = 1 / (1 + 10^((R_opponent - R_own) / 400))
4. WHEN expected scores are calculated, THE ELO_Calculator SHALL determine the actual score where winner receives 1 and loser receives 0
5. WHEN actual scores are determined, THE ELO_Calculator SHALL compute new ratings using the formula Rn = Ro + K * (S - E) where K equals 32
6. WHEN new ratings are computed, THE System SHALL update the ELO_Rating for both players in the Database
7. WHEN ratings are updated, THE System SHALL create a Match record with mode set to SINGLES
8. WHEN the Match record is created, THE System SHALL create Match_Players records linking both players to the Match with their respective teams and winner status

### Requirement 5: Doubles Match Recording

**User Story:** As a member, I want to record the result of a doubles match, so that all four players' ELO ratings are updated correctly.

#### Acceptance Criteria

1. WHEN a Member submits a Doubles_Match result with four player IDs (two per team) and a score, THE Match_Recorder SHALL validate that all four players exist in the Database
2. WHEN players are validated, THE Match_Recorder SHALL retrieve the current ELO_Rating for all four players
3. WHEN ELO ratings are retrieved, THE ELO_Calculator SHALL compute the average ELO_Rating for TEAM_A
4. WHEN TEAM_A average is computed, THE ELO_Calculator SHALL compute the average ELO_Rating for TEAM_B
5. WHEN team averages are computed, THE ELO_Calculator SHALL calculate expected scores using team averages with the formula E = 1 / (1 + 10^((R_opponent_team - R_own_team) / 400))
6. WHEN expected scores are calculated, THE ELO_Calculator SHALL determine actual scores where winning team receives 1 and losing team receives 0
7. WHEN actual scores are determined, THE ELO_Calculator SHALL compute ELO change using K = 32 and the formula Change = K * (S - E)
8. WHEN ELO change is computed, THE System SHALL apply the same ELO change to both players on each team
9. WHEN changes are applied, THE System SHALL update the ELO_Rating for all four players in the Database
10. WHEN ratings are updated, THE System SHALL create a Match record with mode set to DOUBLES
11. WHEN the Match record is created, THE System SHALL create Match_Players records for all four players with their respective team assignments and winner status

### Requirement 6: Leaderboard Display

**User Story:** As a member, I want to view the club leaderboard, so that I can see my ranking compared to other players.

#### Acceptance Criteria

1. WHEN a User requests the Leaderboard, THE System SHALL retrieve all User records from the Database
2. WHEN User records are retrieved, THE System SHALL sort them by ELO_Rating in descending order
3. WHEN Users are sorted, THE System SHALL assign a rank number to each User starting from 1
4. WHEN ranks are assigned, THE System SHALL return a list containing rank, full name, and ELO_Rating for each User
5. THE Leaderboard SHALL display all registered Users

### Requirement 7: User Profile Statistics

**User Story:** As a member, I want to view my profile with match statistics, so that I can track my progress and performance.

#### Acceptance Criteria

1. WHEN a User requests their profile, THE System SHALL retrieve the User record from the Database
2. WHEN the User record is retrieved, THE System SHALL query all Match_Players records where the user_id matches the User
3. WHEN Match_Players records are retrieved, THE System SHALL count the total number of matches
4. WHEN total matches are counted, THE System SHALL count the number of matches where is_winner equals true
5. WHEN wins are counted, THE System SHALL calculate the win rate as (wins / total matches) * 100
6. WHEN the win rate is calculated, THE System SHALL return the User profile including full name, current ELO_Rating, total matches, and win rate percentage
7. WHEN the profile is returned, THE System SHALL retrieve the most recent Match records for the User ordered by played_at timestamp descending

### Requirement 8: Financial Transaction Creation

**User Story:** As an admin, I want to add financial transactions, so that I can track club income and expenses.

#### Acceptance Criteria

1. WHEN an Admin submits a Transaction with description, amount, type, and transaction date, THE System SHALL verify that the User has Admin role
2. IF the User does not have Admin role, THEN THE System SHALL return an authorization error
3. WHEN the Admin role is verified, THE Finance_Manager SHALL validate that the amount is greater than zero
4. WHEN the amount is validated, THE Finance_Manager SHALL validate that the type is either INCOME or EXPENSE
5. WHEN the type is validated, THE System SHALL create a Transaction record with the provided data and the Admin's user ID as created_by
6. WHEN the Transaction record is created, THE System SHALL store it in the Database
7. WHEN the Transaction is stored, THE System SHALL return a success confirmation

### Requirement 9: Financial Dashboard Display

**User Story:** As an admin, I want to view a financial dashboard, so that I can monitor the club's financial status.

#### Acceptance Criteria

1. WHEN an Admin requests the financial dashboard, THE System SHALL verify that the User has Admin role
2. IF the User does not have Admin role, THEN THE System SHALL return an authorization error
3. WHEN the Admin role is verified, THE Finance_Manager SHALL retrieve all Transaction records from the Database
4. WHEN Transaction records are retrieved, THE Finance_Manager SHALL sum all amounts where type equals INCOME
5. WHEN income is summed, THE Finance_Manager SHALL sum all amounts where type equals EXPENSE
6. WHEN expense is summed, THE Finance_Manager SHALL calculate the current balance as total income minus total expense
7. WHEN the balance is calculated, THE System SHALL return the total income, total expense, and current balance
8. WHEN totals are returned, THE System SHALL retrieve recent Transaction records ordered by transaction_date descending

### Requirement 10: Transaction List Management

**User Story:** As an admin, I want to view and manage all transactions, so that I can maintain accurate financial records.

#### Acceptance Criteria

1. WHEN an Admin requests the transaction list, THE System SHALL verify that the User has Admin role
2. IF the User does not have Admin role, THEN THE System SHALL return an authorization error
3. WHEN the Admin role is verified, THE System SHALL retrieve all Transaction records from the Database ordered by transaction_date descending
4. WHEN Transaction records are retrieved, THE System SHALL return a list containing transaction ID, date, description, amount, type, and creator name for each Transaction
5. THE System SHALL support filtering transactions by type
6. THE System SHALL support filtering transactions by date range

### Requirement 11: Role-Based Access Control

**User Story:** As a system administrator, I want to enforce role-based access control, so that only authorized users can access admin features.

#### Acceptance Criteria

1. WHEN a User attempts to access an Admin-only endpoint, THE System SHALL verify the User's role
2. IF the User role is not ADMIN, THEN THE System SHALL return an authorization error with status code 403
3. WHEN the User role is ADMIN, THE System SHALL allow the request to proceed
4. THE System SHALL protect all financial management endpoints with Admin role verification
5. THE System SHALL allow all authenticated Users to access member endpoints

### Requirement 12: Responsive User Interface

**User Story:** As a user, I want the application to work well on both desktop and mobile devices, so that I can access it from any device.

#### Acceptance Criteria

1. THE System SHALL render the user interface correctly on desktop screens with width greater than or equal to 1024 pixels
2. THE System SHALL render the user interface correctly on tablet screens with width between 768 and 1023 pixels
3. THE System SHALL render the user interface correctly on mobile screens with width less than 768 pixels
4. WHEN the screen width changes, THE System SHALL adjust the layout to maintain usability
5. THE System SHALL ensure all interactive elements are accessible and usable on touch devices

### Requirement 13: Match Data Persistence

**User Story:** As a member, I want my match history to be permanently stored, so that I can review past matches at any time.

#### Acceptance Criteria

1. WHEN a Match is recorded, THE System SHALL store the Match record with a unique identifier and timestamp
2. WHEN the Match record is stored, THE System SHALL store associated Match_Players records with team assignments and winner status
3. THE Database SHALL maintain referential integrity between Match and Match_Players records
4. THE Database SHALL maintain referential integrity between Match_Players and User records
5. WHEN a User requests match history, THE System SHALL retrieve all Match records where the User participated
6. THE System SHALL preserve match data indefinitely unless explicitly deleted by an Admin

### Requirement 14: ELO Rating Initialization

**User Story:** As a new member, I want to start with a fair initial rating, so that I can compete appropriately with other players.

#### Acceptance Criteria

1. WHEN a new User account is created, THE System SHALL set the ELO_Rating to 1200
2. THE System SHALL apply the initial ELO_Rating before the User's first Match
3. THE System SHALL NOT allow manual modification of the initial ELO_Rating during registration

### Requirement 15: Match Score Validation

**User Story:** As a member, I want the system to validate match scores, so that only valid results are recorded.

#### Acceptance Criteria

1. WHEN a Match result is submitted, THE Match_Recorder SHALL validate that exactly one team is marked as winner
2. WHEN the winner is validated, THE Match_Recorder SHALL validate that all player IDs are distinct
3. WHEN player IDs are validated for Singles_Match, THE Match_Recorder SHALL validate that exactly two players are provided
4. WHEN player IDs are validated for Doubles_Match, THE Match_Recorder SHALL validate that exactly four players are provided
5. IF any validation fails, THEN THE System SHALL return a descriptive error message
6. WHEN all validations pass, THE System SHALL proceed with ELO calculation and Match recording
