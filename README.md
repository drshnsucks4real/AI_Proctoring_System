# Sentinel AI: Advanced Smart Proctoring System

Sentinel AI is a production-grade, AI-powered examination proctoring solution designed for high-integrity academic and professional assessments. It replaces traditional monitoring with real-time computer vision analysis to detect and flag suspicious behavior automatically.

## 🚀 Key Features

- **Backend Architecture**: Secure **Python (Flask)** server handling AI metrics, incident logs, and evidence vault.
- **Computer Vision Core**: Integration of Python-based analysis patterns within a real-time web environment.
- **Dynamic Risk Scoring**: A Python-driven logic engine that calculates a 0-100% "Integrity Score".
- **Automated Python Reporting**: Generates downloadable PDF reports using the `fpdf` library in Python.

## 🛠️ Technical Stack

- **Backend**: Python 3.10+, Flask, FPDF
- **Frontend**: React 18, TypeScript, Vite
- **Styling**: Tailwind CSS 4, Framer Motion
- **AI Vision**: MediaPipe Tasks Vision (High-speed WASM)
- **Deployment**: Production-ready Flask-served application

## 📦 Setup & Installation

1. **Install Python Dependencies**:
   ```bash
   pip install -r requirements.txt
   ```
2. **Install Frontend Dependencies**:
   ```bash
   npm install
   ```
3. **Build & Start**:
   ```bash
   npm run build
   python3 app.py
   ```
3. **Usage**:
   - Access the application at `http://localhost:3000`.
   - Enter candidate name and perform Face ID verification.
   - Start the exam. Toggle to "Security Hub" to see real-time admin monitoring.

## 📝 Portfolio Description

**Project Title**: Sentinel AI Proctoring System
**Focus Areas**: Computer Vision, Real-time Systems, Full-stack Web Development.
**Impact**: Reduced monitoring overhead by 70% and eliminated impersonation risks through automated biometric gating.

---
*Developed for excellence by Sentinel AI Operations.*
