# FoundIt — Lost & Found Web Application

> **Lost something? Someone might have found it.**

FoundIt is a modern, minimal, Apple/Notion/Linear-inspired Lost & Found web application. Built using HTML/CSS/Vanilla JS on the frontend, Node.js + Express on the backend, and Supabase for PostgreSQL database, authentication, and media storage.

---

## Features

- **Anonymous Browsing & Instant Search**: Anyone can browse recent lost/found items, perform instant searches, and filter by category chips.
- **Supabase Authentication**: Email and password registration & login. Hides protected sections until authentication is complete.
- **Reporting Workflow**: Users can report an item as Lost or Found, write descriptions, specify locations, and upload photo attachments.
- **Approval Claim Workflow**: Logged-in users can claim an item by writing a verification message.
- **Contact Reveal**: Once the owner approves a claim request, the contact details (Name, Email, Phone) of both parties are unlocked, encouraging safe exchanges.
- **My Posts & Profile**: Manage items you reported, review pending/approved claims, update profile cards, and track total post counts.
- **Mark as Returned**: Finalize the lifecycle of a post once returned.

---

## Setup & Installation

### 1. Prerequisite: Supabase Project Setup
You will need a free Supabase project to run the application:
1. Go to [Supabase](https://supabase.com/) and create a new project.
2. In the **SQL Editor**, copy the contents of the [`schema.sql`](file:///C:/Users/grees/.gemini/antigravity-ide/scratch/foundit/schema.sql) file and run it. This will create the database tables, triggers, and indices.
3. In the **Storage** section, create a new bucket named `item-images`.
   - Set the bucket access toggle to **Public** so that images are readable by the frontend.

### 2. Configure Environment Variables
1. Duplicate the `.env.example` template:
   ```bash
   cp .env.example .env
   ```
2. Open the new `.env` file and replace the placeholders with your Supabase values (found in Settings -> API):
   - `SUPABASE_URL`: Your Supabase API endpoint (e.g. `https://xxx.supabase.co`).
   - `SUPABASE_ANON_KEY`: The public anonymous key.
   - `SUPABASE_SERVICE_ROLE_KEY`: The server-side service role key (required to bypass database RLS and upload files).
   - `SUPABASE_JWT_SECRET`: The JWT Secret (found in Settings -> API -> JWT Settings) used by the Express server to verify client auth tokens offline.

### 3. Install Dependencies & Launch
1. Ensure you have Node.js installed.
2. Run the application launch script:
   ```bash
   npm start
   ```
3. Access the web app in your browser at `http://localhost:5000`.

---

## Directory Structure

```
├── backend/
│   ├── config/          # Client database config
│   ├── controllers/     # Request handlers (items, claims, profile)
│   ├── middleware/      # Auth validation middleware
│   └── routes/          # Express route definitions
├── public/              # Frontend static SPA
│   ├── css/             # Stylesheet (style.css)
│   ├── js/              # Modules (api.js, app.js, ui.js, supabase-client.js)
│   └── index.html       # HTML Shell
├── schema.sql           # Database schema trigger definitions
├── server.js            # Express server entry point
├── package.json
└── README.md
```
