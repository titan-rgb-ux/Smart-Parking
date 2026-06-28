import os
import joblib
import numpy as np
import sys
import json

BASE_DIR = os.path.dirname(os.path.abspath(__file__))

MODEL_PATH = os.path.join(BASE_DIR, "model.pkl")
SCALER_PATH = os.path.join(BASE_DIR, "scaler.pkl")

model = joblib.load(MODEL_PATH)
scaler = joblib.load(SCALER_PATH)

# Receive values from command line
hour = int(sys.argv[1])
day = int(sys.argv[2])
month = int(sys.argv[3])
weekday = int(sys.argv[4])
is_weekend = int(sys.argv[5])
slot_encoded = int(sys.argv[6])
previous_status = int(sys.argv[7])
event_count_per_slot = int(sys.argv[8])

# Create feature array
features = np.array([[
    hour,
    day,
    month,
    weekday,
    is_weekend,
    slot_encoded,
    previous_status,
    event_count_per_slot
]])

# Scale
features_scaled = scaler.transform(features)

# Predict
prediction = model.predict(features_scaled)[0]

# Probability
probability = model.predict_proba(features_scaled)[0]

result = {
    "prediction": "Occupied" if prediction == 1 else "Free",
    "occupied_probability": round(float(probability[0] * 100), 2),
    "free_probability": round(float(probability[1] * 100), 2)
}

print(json.dumps(result))