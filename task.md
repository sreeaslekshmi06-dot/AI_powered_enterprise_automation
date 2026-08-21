# Task List - Natural Language SQL Dashboard & Voice Assistant

- [x] Create/Update Database Layer
  - [x] Create `backend/services/firebase_service.py` to handle Firestore/Local JSON operations
  - [x] Modify `backend/services/db_executor.py` to run SQL queries using in-memory SQLite on Firestore data
  - [x] Update backend API routes in `backend/routes/query.py` to add CRUD endpoints for Database Manager
- [x] Implement Front-End Components
  - [x] Create `frontend/src/components/ChatbotView.jsx` with chat history and voice assistant
  - [x] Create `frontend/src/pages/DatabaseManager.jsx` simple interface for database editing
  - [x] Modify `frontend/src/pages/Dashboard.jsx` to use multi-tab layout and integrate chatbot & database manager
  - [x] Modify `frontend/src/components/Sidebar.jsx` with tab-based navigation (tab layout integrated via Navbar)
- [x] Verify Implementation
  - [x] Seed dummy database records in local mock/Firestore
  - [x] Test SQL execution, Chatbot UI, Voice Assistant (mic & speaking), and Database Manager CRUD
  - [x] Create walkthrough report
