import os
import sys
import json
import joblib
import psycopg2
import numpy as np
import pandas as pd
from datetime import datetime
from sklearn.model_selection import train_test_split
from sklearn.ensemble import RandomForestClassifier
from sklearn.preprocessing import StandardScaler
from sklearn.metrics import accuracy_score

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
MODEL_PATH   = os.path.join(BASE_DIR, "model.pkl")
SCALER_PATH  = os.path.join(BASE_DIR, "scaler.pkl")
META_PATH    = os.path.join(BASE_DIR, "model_meta.json")
SLOT_MAP_PATH = os.path.join(BASE_DIR, "slot_map.json")

# DB connection string passed as first CLI arg
db_url = sys.argv[1] if len(sys.argv) > 1 else os.environ.get("DATABASE_URL", "")

try:
    conn = psycopg2.connect(db_url)
except Exception as e:
    print(json.dumps({"success": False, "error": f"DB connection failed: {str(e)}"}))
    sys.exit(1)

# ── Load activity_logs ──────────────────────────────────────────
try:
    df = pd.read_sql("""
        SELECT slot_number, new_status, timestamp
        FROM activity_logs
        WHERE new_status IS NOT NULL
        ORDER BY timestamp
    """, conn)
    conn.close()
except Exception as e:
    print(json.dumps({"success": False, "error": f"Query failed: {str(e)}"}))
    sys.exit(1)

if len(df) < 10:
    print(json.dumps({"success": False, "error": "Not enough data to retrain (need at least 10 records)"}))
    sys.exit(1)

# ── Feature Engineering ─────────────────────────────────────────
df["timestamp"] = pd.to_datetime(df["timestamp"])
df["hour"]      = df["timestamp"].dt.hour
df["day"]       = df["timestamp"].dt.day
df["month"]     = df["timestamp"].dt.month
df["weekday"]   = df["timestamp"].dt.weekday
df["is_weekend"] = (df["weekday"] >= 5).astype(int)

# Dynamic slot encoding — built from whatever slots exist in DB
unique_slots = sorted(df["slot_number"].unique().tolist())
slot_map = {slot: idx for idx, slot in enumerate(unique_slots)}
df["slot_encoded"] = df["slot_number"].map(slot_map)

df["target"] = df["new_status"].map({"occupied": 1, "free": 0})
df["previous_status"] = df["target"].shift(1).fillna(0).astype(int)
df["event_count_per_slot"] = df.groupby("slot_number").cumcount()

df = df.dropna(subset=["target"])

X = df[["hour", "day", "month", "weekday", "is_weekend",
        "slot_encoded", "previous_status", "event_count_per_slot"]]
y = df["target"].astype(int)

# Need at least 2 classes to train
if y.nunique() < 2:
    print(json.dumps({"success": False, "error": "Training data has only one class — need both occupied and free events"}))
    sys.exit(1)

# ── Scale ───────────────────────────────────────────────────────
scaler = StandardScaler()
X_scaled = scaler.fit_transform(X)

# ── Train ───────────────────────────────────────────────────────
test_size = 0.2 if len(df) >= 20 else 0.0

if test_size > 0:
    X_train, X_test, y_train, y_test = train_test_split(
        X_scaled, y, test_size=test_size, random_state=42, stratify=y
    )
else:
    X_train, X_test, y_train, y_test = X_scaled, X_scaled, y, y

model = RandomForestClassifier(
    n_estimators=200,
    max_depth=10,
    random_state=42
)
model.fit(X_train, y_train)

accuracy = round(float(accuracy_score(y_test, model.predict(X_test))) * 100, 2)

# ── Save artifacts ──────────────────────────────────────────────
joblib.dump(model, MODEL_PATH)
joblib.dump(scaler, SCALER_PATH)

with open(SLOT_MAP_PATH, "w") as f:
    json.dump(slot_map, f)

meta = {
    "accuracy": accuracy,
    "trainingRecords": len(df),
    "lastTrained": datetime.utcnow().isoformat() + "Z",
    "slots": unique_slots,
    "model": "Random Forest",
    "features": ["hour", "day", "month", "weekday", "is_weekend",
                 "slot_encoded", "previous_status", "event_count_per_slot"]
}
with open(META_PATH, "w") as f:
    json.dump(meta, f, indent=2)

print(json.dumps({"success": True, "accuracy": accuracy, "trainingRecords": len(df), "slots": unique_slots}))
