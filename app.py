import os
import json
import base64
import cv2
import numpy as np
from datetime import datetime
from flask import Flask, request, jsonify, send_from_directory
from flask_cors import CORS
from fpdf import FPDF
from ultralytics import YOLO

app = Flask(__name__, static_folder="dist")
CORS(app)

PORT = 3000

# -----------------------------
# Paths
# -----------------------------
BASE_DIR = os.getcwd()
STORAGE_DIR = os.path.join(BASE_DIR, "storage")
LOGS_FILE = os.path.join(STORAGE_DIR, "logs.json")
EVIDENCE_DIR = os.path.join(STORAGE_DIR, "evidence")
REPORTS_DIR = os.path.join(STORAGE_DIR, "reports")

os.makedirs(STORAGE_DIR, exist_ok=True)
os.makedirs(EVIDENCE_DIR, exist_ok=True)
os.makedirs(REPORTS_DIR, exist_ok=True)

if not os.path.exists(LOGS_FILE):
    with open(LOGS_FILE, "w", encoding="utf-8") as f:
        json.dump([], f)

# -----------------------------
# Load YOLO
# -----------------------------
print("Loading YOLO...")
model = YOLO("yolov8n.pt")
print("YOLO Ready")

PHONE_CLASS = 67
PERSON_CLASS = 0


# -----------------------------
# Helpers
# -----------------------------
def read_logs():
    try:
        with open(LOGS_FILE, "r", encoding="utf-8") as f:
            return json.load(f)
    except:
        return []


def write_logs(data):
    with open(LOGS_FILE, "w", encoding="utf-8") as f:
        json.dump(data, f, indent=4)


def add_log(entry):
    logs = read_logs()
    logs.append(entry)
    write_logs(logs)


# -----------------------------
# Logs API
# -----------------------------
@app.route("/api/logs", methods=["GET"])
def get_logs():
    return jsonify(read_logs())


@app.route("/api/logs", methods=["POST"])
def create_log():
    try:
        data = request.get_json()

        log = {
            "id": str(int(datetime.now().timestamp() * 1000)),
            "timestamp": datetime.now().isoformat(),
            "candidateName": data.get("candidateName", "Unknown"),
            "type": data.get("type", "EVENT"),
            "description": data.get("description", ""),
            "riskScore": data.get("riskScore", 0),
            "screenshot": data.get("screenshot", None)
        }

        add_log(log)
        return jsonify(log)

    except Exception as e:
        return jsonify({"error": str(e)}), 500


# -----------------------------
# YOLO Detection
# -----------------------------
@app.route("/api/detect", methods=["POST"])
def detect():
    try:
        data = request.get_json()
        image_data = data.get("image")

        if not image_data:
            return jsonify({"error": "No image"}), 400

        if "," in image_data:
            image_data = image_data.split(",", 1)[1]

        img_bytes = base64.b64decode(image_data)
        img_array = np.frombuffer(img_bytes, np.uint8)
        frame = cv2.imdecode(img_array, cv2.IMREAD_COLOR)

        results = model(frame, imgsz=640, verbose=False)[0]

        phones = 0
        persons = 0

        for box in results.boxes:
            cls = int(box.cls[0])
            conf = float(box.conf[0])

            # Lower threshold for phone detection
            if conf < 0.30:
                continue

            if cls == PHONE_CLASS:
                phones += 1

            if cls == PERSON_CLASS:
                persons += 1

        return jsonify({
            "phone": phones > 0,
            "phoneCount": phones,
            "personCount": persons,
            "multiplePersons": persons > 1
        })

    except Exception as e:
        return jsonify({"error": str(e)}), 500


# -----------------------------
# Save Evidence
# -----------------------------
@app.route("/api/evidence", methods=["POST"])
def save_evidence():
    try:
        data = request.get_json()

        image_data = data.get("image")
        name = data.get("name", "candidate").replace(" ", "_")

        if not image_data:
            return jsonify({"error": "No image"}), 400

        if "," in image_data:
            image_data = image_data.split(",", 1)[1]

        file_name = f"{int(datetime.now().timestamp()*1000)}_{name}.png"
        file_path = os.path.join(EVIDENCE_DIR, file_name)

        with open(file_path, "wb") as f:
            f.write(base64.b64decode(image_data))

        return jsonify({
            "success": True,
            "fileName": file_name
        })

    except Exception as e:
        return jsonify({"error": str(e)}), 500


# -----------------------------
# Report
# -----------------------------
@app.route("/api/report", methods=["POST"])
def generate_report():
    try:
        data = request.get_json()

        candidate = data.get("candidateName", "Candidate")
        risk = data.get("currentRiskScore", 0)
        logs = data.get("logs", [])

        pdf = FPDF()
        pdf.add_page()

        pdf.set_font("Arial", "B", 20)
        pdf.cell(190, 12, "Sentinel AI Proctor Report", ln=True, align="C")

        pdf.ln(5)
        pdf.set_font("Arial", "", 12)
        pdf.cell(190, 8, f"Candidate: {candidate}", ln=True)
        pdf.cell(190, 8, f"Risk Score: {risk}%", ln=True)
        pdf.cell(
            190,
            8,
            f"Date: {datetime.now().strftime('%Y-%m-%d %H:%M:%S')}",
            ln=True
        )

        pdf.ln(6)
        pdf.set_font("Arial", "B", 14)
        pdf.cell(190, 10, "Incident Timeline", ln=True)

        pdf.set_font("Arial", "", 10)

        for log in logs[:25]:
            line = f"{log['timestamp'][:19]} | {log['type']} | {log['description']}"
            pdf.multi_cell(190, 6, line)

        file_name = f"Report_{candidate}_{int(datetime.now().timestamp())}.pdf"
        file_path = os.path.join(REPORTS_DIR, file_name)
        pdf.output(file_path)

        return jsonify({
            "success": True,
            "reportUrl": f"/api/reports/{file_name}"
        })

    except Exception as e:
        return jsonify({"error": str(e)}), 500


@app.route("/api/reports/<path:filename>")
def get_report(filename):
    return send_from_directory(REPORTS_DIR, filename, as_attachment=True)


# -----------------------------
# Frontend
# -----------------------------
@app.route("/", defaults={"path": ""})
@app.route("/<path:path>")
def serve_frontend(path):
    full_path = os.path.join(app.static_folder, path)

    if path and os.path.exists(full_path):
        return send_from_directory(app.static_folder, path)

    return send_from_directory(app.static_folder, "index.html")


# -----------------------------
# Run
# -----------------------------
if __name__ == "__main__":
    app.run(host="0.0.0.0", port=PORT, debug=True)