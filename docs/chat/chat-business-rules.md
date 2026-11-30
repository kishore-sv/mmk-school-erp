# Parent–teacher chat business rules

## Conversation types

1. **PRIVATE** — One parent/guardian account and the current class teacher for a specific student. Uniqueness: `school_id + student_id + parent_account_id`.
2. **CLASS_GROUP** — One group per `school_id + academic_year_id + grade_id + section_id`. Title uses academic year, class (grade), and section names from the database.

## Teacher permissions

- List and open private chats only for students in sections where the teacher is the active class teacher (most recent assignment if multiple active rows exist — logged as a warning).
- Search parents/students only within those sections via `GET /chat/contacts`.
- Start or open private chat via `POST /chat/conversations/private` with `studentId` and `parentAccountId` (server validates eligibility).
- Send and receive in private chats.
- Send in class groups where the teacher is the group **admin** participant.
- Cannot contact parents outside assigned class-teacher sections.

## Parent permissions

- No new-chat control; conversations are provisioned from guardian + enrollment relationships.
- Send and receive in private class-teacher chats for each linked child.
- **Read-only** in class groups (`participant_role = read_only`); REST and Socket.IO send paths reject parent group messages.
- Multiple children: separate private and group conversations per child/section.

## Group lifecycle

- Groups reconcile when sections are created, class teachers are assigned, students are enrolled or moved, and guardian links change (hooks on student, teacher, section, and parent services).
- Teacher reassignment: previous teacher revoked; new teacher becomes admin; history preserved.
- Guardian revocation: parent membership revoked; no access to future messages.
- Completed/archived academic years: `messaging_enabled` may be false; history retained per retention rules.

## Historical access

- Messages are not deleted on promotion, transfer, or teacher change.
- Access requires **active** `chat_conversation_participants.membership_status = active`.

## Notifications

- Type `CHAT_MESSAGE_RECEIVED`; sender excluded; generic push body by default.
- Deep link `chat.conversation` with `conversationId`.