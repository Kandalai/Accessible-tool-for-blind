# Accessible Learning Assistant

An AI-powered learning assistant designed for **visually impaired students**. Upload PDFs, images, or PowerPoint `.pptx` files, get AI-generated text descriptions and visual analysis, then ask questions — all with full screen-reader support and high-contrast UI.

## Architecture

```
┌──────────────┐       ┌──────────────────┐       ┌───────────────────┐
│   React UI   │──────▶│  Spring Boot API  │──────▶│  FastAPI AI Svc   │
│  (Vite:5173) │ /api  │    (Java:8080)    │ HTTP  │  (Python:8000)    │
└──────────────┘       └──────────────────┘       └───────────────────┘
                                                        │
                                                   Gemini 3.8 Flash
```

## Prerequisites

| Tool   | Version |
|--------|---------|
| Node.js| 18+     |
| Java   | 17+     |
| Python | 3.10+   |
| Maven  | 3.9+    |

## Quick Start

### 1. Python AI Service (port 8000)

```bash
cd ai-service
python -m venv venv
# Windows
venv\Scripts\activate
# macOS/Linux
source venv/bin/activate

pip install -r requirements.txt

# To enable real AI explanations, copy .env.example to .env, then replace the
# placeholder with your Gemini API key from https://aistudio.google.com/app/apikey.
# The service also accepts GEMINI_API_KEY or GOOGLE_API_KEY.
# Keep the key in this server-side file; never put it in frontend code. Without a
# valid key the service runs in demo mode and only extracts document text.

python main.py
```

### 2. Java Backend (port 8080)

```bash
cd backend
mvn spring-boot:run
```

### 3. React Frontend (port 5173)

```bash
cd frontend
npm install
npm run dev
```

Then open **http://localhost:5173** in your browser.

## Features

- **Document Upload** — PDF/PPTX text extraction + image analysis
- **AI Visual Analysis** — Describes diagrams, graphs, and images for blind students
- **Q&A** — Ask follow-up questions about uploaded documents
- **Text-to-Speech** — Built-in TTS controls (Play, Pause, Stop, Repeat)
- **Full Accessibility** — Skip links, ARIA live regions, high-contrast UI, screen-reader announcements
- **Mock Mode** — Works without an API key for demo/development

## Project Structure

```
accessible-learning-assistant/
├── ai-service/          # FastAPI + Gemini AI (Python)
│   ├── main.py
│   ├── requirements.txt
│   └── .env
├── backend/             # Spring Boot proxy (Java)
│   ├── src/
│   ├── pom.xml
│   └── mvnw / mvnw.cmd
└── frontend/            # React + Vite (JavaScript)
    ├── src/
    ├── package.json
    └── vite.config.js
```
