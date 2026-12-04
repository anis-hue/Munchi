# Munchi

**A Location-Based Campus Surplus Food Discovery & AI Recipe Application**

Munchi connects university students with campus cafes, co-op marts, and nearby convenience stores offering discounted surplus and near-expiry food deals—complete with dynamic pricing, real-time stock tracking, GPS store discovery, and AI-powered dorm recipe suggestions.

---

## Tech Stack

- **Mobile Frontend:** React Native (Expo)
- **Backend API:** Python (FastAPI)
- **Database:** Supabase (PostgreSQL)
- **AI Integration:** Google Gemini API

---

## Project Folder Structure

```text
Munchi/
├── backend/
│   └── routers/          # FastAPI route modules (deals, users, discovery, recipes)
├── frontend/
│   └── src/
│       └── screens/      # Mobile application screens
├── .env                  # Local secret API keys (NEVER commit to GitHub)
├── .env.example          # Environment variable template
├── .gitignore            # Excludes .env, venv, and node_modules from Git
└── README.md             # Project documentation, work breakdown, and setup guide