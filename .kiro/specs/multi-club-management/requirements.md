# Requirements Document

## Introduction

Tính năng Quản lý Đa Câu lạc bộ mở rộng hệ thống KTUD Pickleball từ mô hình đơn câu lạc bộ sang hỗ trợ nhiều câu lạc bộ. Mỗi câu lạc bộ hoạt động độc lập với ELO riêng, trận đấu riêng, tài chính riêng, và bảng xếp hạng riêng. Thành viên có thể tham gia nhiều câu lạc bộ đồng thời, với vai trò (MEMBER/ADMIN) được xác định riêng cho từng câu lạc bộ. Hệ thống hỗ trợ quy trình xin gia nhập, mời thành viên, duyệt yêu cầu, và rời câu lạc bộ.

## Glossary

- **System**: Ứng dụng KTUD Pickleball
- **Club**: Câu lạc bộ Pickleball — đơn vị tổ chức chính, chứa thành viên, trận đấu, và tài chính riêng
- **Club_Admin**: Quản trị viên của một câu lạc bộ cụ thể, có quyền quản lý thành viên và tài chính trong phạm vi câu lạc bộ đó
- **Club_Member**: Thành viên của một câu lạc bộ cụ thể, có quyền ghi nhận trận đấu và xem thông tin trong phạm vi câu lạc bộ đó
- **Membership**: Bản ghi liên kết giữa User và Club, bao gồm vai trò và trạng thái
- **Membership_Status**: Trạng thái tư cách thành viên (ACTIVE, PENDING, INVITED)
- **Join_Request**: Yêu cầu gia nhập câu lạc bộ do User gửi, chờ Club_Admin duyệt
- **Invitation**: Lời mời gia nhập câu lạc bộ do Club_Admin gửi cho User
- **Club_ELO**: Điểm ELO của một thành viên trong phạm vi một câu lạc bộ cụ thể
- **Active_Club**: Câu lạc bộ đang được chọn hiển thị trong giao diện người dùng
- **Club_Selector**: Thành phần UI cho phép chuyển đổi giữa các câu lạc bộ
- **Membership_Manager**: Bộ quản lý tư cách thành viên câu lạc bộ

## Requirements

### Requirement 1: Club Creation

**User Story:** As a user, I want to create a new club, so that I can organize a pickleball community with its own members and activities.

#### Acceptance Criteria

1. WHEN a User submits a club creation form with club name, THE System SHALL create a new Club record in the Database
2. WHEN the Club is created, THE System SHALL automatically create a Membership record linking the creator to the Club with role ADMIN and status ACTIVE
3. WHEN the Club is created, THE System SHALL assign a unique identifier to the Club
4. IF a User submits a club name that is empty or exceeds 100 characters, THEN THE System SHALL return a validation error
5. WHEN the Club is created successfully, THE System SHALL set the new Club as the Active_Club for the creator

### Requirement 2: Club Listing and Selection

**User Story:** As a member of multiple clubs, I want to see all my clubs and switch between them, so that I can manage my activities in each club separately.

#### Acceptance Criteria

1. WHEN a User opens the application, THE System SHALL retrieve all Clubs where the User has an ACTIVE Membership
2. WHEN the Club list is retrieved, THE Club_Selector SHALL display the list of Clubs with their names
3. WHEN a User selects a Club from the Club_Selector, THE System SHALL set that Club as the Active_Club
4. WHEN the Active_Club changes, THE System SHALL reload all scoped data (Leaderboard, matches, transactions) for the selected Club
5. WHILE an Active_Club is set, THE System SHALL display the Club name in the navigation area
6. IF a User has no ACTIVE Memberships, THEN THE System SHALL display a prompt to create or join a Club

### Requirement 3: Join Request Submission

**User Story:** As a user, I want to request to join a club, so that I can participate in that club's activities.

#### Acceptance Criteria

1. WHEN a User submits a Join_Request for a Club, THE System SHALL create a Membership record with status PENDING and role MEMBER
2. IF the User already has an ACTIVE or PENDING Membership in the target Club, THEN THE System SHALL return an error indicating existing membership
3. WHEN the Join_Request is created, THE System SHALL notify all Club_Admins of the target Club about the pending request
4. WHEN the Join_Request is created, THE System SHALL return a confirmation to the requesting User
5. WHILE a Join_Request has status PENDING, THE System SHALL display the pending status to the requesting User

### Requirement 4: Join Request Approval and Rejection

**User Story:** As a club admin, I want to approve or reject join requests, so that I can control who becomes a member of my club.

#### Acceptance Criteria

1. WHEN a Club_Admin requests the list of pending Join_Requests, THE Membership_Manager SHALL retrieve all Memberships with status PENDING for that Club
2. WHEN a Club_Admin approves a Join_Request, THE Membership_Manager SHALL update the Membership status from PENDING to ACTIVE
3. WHEN a Membership status changes to ACTIVE, THE System SHALL initialize the Club_ELO for that member to 1200
4. WHEN a Club_Admin rejects a Join_Request, THE Membership_Manager SHALL delete the Membership record
5. IF a non-Admin User attempts to approve or reject a Join_Request, THEN THE System SHALL return an authorization error

### Requirement 5: Member Invitation

**User Story:** As a club admin, I want to invite users to my club, so that I can grow the club membership proactively.

#### Acceptance Criteria

1. WHEN a Club_Admin submits an Invitation with a target User email, THE Membership_Manager SHALL create a Membership record with status INVITED and role MEMBER
2. IF the target User already has an ACTIVE, PENDING, or INVITED Membership in the Club, THEN THE System SHALL return an error indicating existing membership
3. IF the target User email does not exist in the Database, THEN THE System SHALL return an error indicating user not found
4. WHEN the Invitation is created, THE System SHALL notify the target User about the invitation
5. WHEN an invited User accepts the Invitation, THE Membership_Manager SHALL update the Membership status from INVITED to ACTIVE
6. WHEN the Membership status changes to ACTIVE via invitation acceptance, THE System SHALL initialize the Club_ELO for that member to 1200
7. WHEN an invited User declines the Invitation, THE Membership_Manager SHALL delete the Membership record
8. IF a non-Admin User attempts to send an Invitation, THEN THE System SHALL return an authorization error

### Requirement 6: Member Removal

**User Story:** As a club admin, I want to remove members from my club, so that I can manage the club roster effectively.

#### Acceptance Criteria

1. WHEN a Club_Admin requests to remove a Club_Member, THE Membership_Manager SHALL delete the Membership record for that member in the Club
2. WHEN a Membership is deleted, THE System SHALL retain the member's historical match data within the Club
3. IF a Club_Admin attempts to remove the last remaining Club_Admin, THEN THE System SHALL return an error indicating at least one admin is required
4. IF a non-Admin User attempts to remove a member, THEN THE System SHALL return an authorization error
5. WHEN a member is removed, THE System SHALL revoke access to the Club's data for that member

### Requirement 7: Voluntary Club Departure

**User Story:** As a club member, I want to leave a club voluntarily, so that I can manage my club memberships freely.

#### Acceptance Criteria

1. WHEN a Club_Member requests to leave a Club, THE Membership_Manager SHALL delete the Membership record for that member
2. WHEN a Membership is deleted via voluntary departure, THE System SHALL retain the member's historical match data within the Club
3. IF the departing member is the last remaining Club_Admin, THEN THE System SHALL return an error indicating at least one admin is required
4. WHEN the member leaves successfully, THE System SHALL remove the Club from the member's Club list
5. IF the departed Club was the Active_Club, THEN THE System SHALL switch the Active_Club to the next available Club or display the no-club prompt

### Requirement 8: Club-Scoped ELO Rating

**User Story:** As a member of multiple clubs, I want separate ELO ratings per club, so that my skill level is tracked independently in each community.

#### Acceptance Criteria

1. WHEN a new Membership becomes ACTIVE, THE System SHALL initialize a Club_ELO of 1200 for that member in that Club
2. WHEN a match is recorded within a Club, THE System SHALL update only the Club_ELO values for the participating members within that Club
3. THE System SHALL NOT modify Club_ELO values in other Clubs when a match is recorded
4. WHEN a User views the Leaderboard, THE System SHALL display Club_ELO values scoped to the Active_Club
5. WHEN a User views their profile, THE System SHALL display the Club_ELO for the Active_Club

### Requirement 9: Club-Scoped Match Recording

**User Story:** As a club member, I want matches to be recorded within a specific club, so that match results only affect that club's ratings and history.

#### Acceptance Criteria

1. WHEN a Club_Member records a match, THE System SHALL associate the match with the Active_Club
2. WHEN a match is recorded, THE System SHALL validate that all participating players have ACTIVE Memberships in the Active_Club
3. IF any participating player does not have an ACTIVE Membership in the Active_Club, THEN THE System SHALL return an error indicating invalid player selection
4. WHEN a match is recorded, THE System SHALL use the players' Club_ELO values from the Active_Club for ELO calculation
5. WHEN a User views match history, THE System SHALL display only matches associated with the Active_Club

### Requirement 10: Club-Scoped Financial Management

**User Story:** As a club admin, I want financial transactions to be tracked per club, so that each club's finances are managed independently.

#### Acceptance Criteria

1. WHEN a Club_Admin creates a Transaction, THE System SHALL associate the Transaction with the Active_Club
2. WHEN a User views the financial dashboard, THE System SHALL display only Transactions associated with the Active_Club
3. WHEN the financial summary is calculated, THE System SHALL compute totals using only Transactions from the Active_Club
4. IF a non-Admin member of the Active_Club attempts to create a Transaction, THEN THE System SHALL return an authorization error
5. THE System SHALL enforce that Club_Admin role is verified against the Active_Club, not globally

### Requirement 11: Club-Scoped Leaderboard

**User Story:** As a club member, I want the leaderboard to show rankings within my current club, so that I can compare my performance with fellow club members.

#### Acceptance Criteria

1. WHEN a User requests the Leaderboard, THE System SHALL retrieve only members with ACTIVE Memberships in the Active_Club
2. WHEN members are retrieved, THE System SHALL sort them by Club_ELO in descending order
3. WHEN members are sorted, THE System SHALL assign rank numbers starting from 1
4. THE Leaderboard SHALL display only members of the Active_Club with their Club_ELO values
5. WHEN a member's Club_ELO changes due to a match, THE System SHALL update the Leaderboard ranking for the Active_Club

### Requirement 12: Role Management Within Club

**User Story:** As a club admin, I want to promote members to admin or demote admins to members, so that I can delegate club management responsibilities.

#### Acceptance Criteria

1. WHEN a Club_Admin changes a Club_Member's role to ADMIN, THE Membership_Manager SHALL update the Membership role to ADMIN
2. WHEN a Club_Admin changes a Club_Admin's role to MEMBER, THE Membership_Manager SHALL update the Membership role to MEMBER
3. IF demoting the target would leave the Club with zero Club_Admins, THEN THE System SHALL return an error indicating at least one admin is required
4. IF a non-Admin User attempts to change roles, THEN THE System SHALL return an authorization error
5. WHEN a role change is successful, THE System SHALL reflect the new role immediately in the UI

### Requirement 13: Club Discovery

**User Story:** As a user, I want to browse available clubs, so that I can find and join clubs that interest me.

#### Acceptance Criteria

1. WHEN a User requests the club discovery list, THE System SHALL retrieve all Clubs in the Database
2. WHEN Clubs are retrieved, THE System SHALL display each Club's name and member count
3. WHEN a User selects a Club from the discovery list, THE System SHALL display a detail view with the Club name, member count, and a join button
4. IF the User already has an ACTIVE or PENDING Membership in a Club, THEN THE System SHALL display the current membership status instead of the join button
5. WHEN a User clicks the join button, THE System SHALL initiate the Join_Request flow as defined in Requirement 3

### Requirement 14: Data Isolation Between Clubs

**User Story:** As a system administrator, I want club data to be properly isolated, so that members of one club cannot access another club's private data.

#### Acceptance Criteria

1. THE System SHALL enforce that match data is accessible only to members with ACTIVE Memberships in the associated Club
2. THE System SHALL enforce that financial data is accessible only to Club_Admins of the associated Club
3. THE System SHALL enforce that membership management actions are restricted to Club_Admins of the target Club
4. WHEN a User's Membership is deleted or not ACTIVE, THE System SHALL deny access to that Club's scoped data
5. THE System SHALL implement data isolation at the database level using Row Level Security policies

### Requirement 15: Migration from Single-Club to Multi-Club

**User Story:** As an existing user, I want my current data to be preserved when the system migrates to multi-club, so that I do not lose any match history or ELO progress.

#### Acceptance Criteria

1. WHEN the migration is executed, THE System SHALL create a default Club representing the existing single-club data
2. WHEN the default Club is created, THE System SHALL create ACTIVE Memberships for all existing Users in the default Club
3. WHEN Memberships are created, THE System SHALL preserve each User's existing role (MEMBER or ADMIN) as their role in the default Club
4. WHEN Memberships are created, THE System SHALL copy each User's current ELO_Rating as their Club_ELO in the default Club
5. WHEN the migration is complete, THE System SHALL associate all existing matches with the default Club
6. WHEN the migration is complete, THE System SHALL associate all existing transactions with the default Club
7. THE System SHALL execute the migration without data loss or downtime for existing users
