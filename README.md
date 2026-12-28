# Academic Resource Hub

A centralized, open-access academic resource repository for college students built with React, Vite, TypeScript, Tailwind CSS, Framer Motion, Express, and Supabase (PostgreSQL + Storage).

## Features

- **No Login Required**: Publicly accessible repository for exam papers, lecture notes, assignments, practical files, and syllabus documents.
- **Department & Nested Folder System**: Unlimited arbitrary folder/subfolder nesting with breadcrumb navigation, create, rename, move, and safe Trash deletion.
- **File Upload & Management**: Drag-and-drop multi-file upload (PDF, DOC/DOCX, PPT/PPTX, XLS/XLSX, TXT, JPG/JPEG/PNG/WEBP), upload progress, integrated PDF & image preview modals, and reliable downloads preserving original filenames.
- **Global Search, Recent, Starred & Trash**: Live search across departments, folders, and documents; browser-scoped starring without accounts; full Trash restore and permanent deletion.
- **Protected Backend Architecture**: Public read-only RLS in Supabase; all uploads and destructive operations are validated and executed through the server-side Express API using `SUPABASE_SERVICE_ROLE_KEY` (never exposed to the client).

## Setup

1. **Install dependencies**:
   ```bash
   npm install
   ```

2. **Configure Supabase**:
   - Create a Supabase project.
   - Open the **SQL Editor** in Supabase and run `supabase/migrations/001_initial_schema.sql`.
   - This creates the `departments`, `folders`, `files`, `starred_items`, and `trash_items` tables, indexes, RLS policies, `academic-resources` storage bucket, and seeds the 6 initial departments.

3. **Environment Variables**:
   - Copy `.env.example` to `.env`:
     ```bash
     cp .env.example .env
     ```
   - Fill in `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `SUPABASE_URL`, and `SUPABASE_SERVICE_ROLE_KEY`.

4. **Run in Development**:
   ```bash
   npm run dev
   ```
   - Frontend: `http://localhost:5173`
   - Backend API: `http://localhost:3001`

5. **Build for Production**:
   ```bash
   npm run build
   npm run build:server
   NODE_ENV=production npm start
   ```
