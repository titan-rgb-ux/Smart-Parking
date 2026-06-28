import pandas as pd
import psycopg2
import joblib

from sklearn.model_selection import train_test_split
from sklearn.ensemble import RandomForestClassifier
from sklearn.preprocessing import StandardScaler
from sklearn.metrics import accuracy_score, classification_report

print("=" * 60)
print("ParkFlow Random Forest Model Training")
print("=" * 60)

# ==========================================
# DATABASE CONNECTION
# ==========================================

try:
    conn = psycopg2.connect(
        host="localhost",
        database="parkflow",
        user="postgres",
        password="Nafeez@2004",
        port="5432"
    )

    print("Database Connected Successfully!")

except Exception as e:
    print("Database Connection Failed!")
    print(e)
    exit()

# ==========================================
# LOAD DATA
# ==========================================

query = """
SELECT
    slot_number,
    new_status,
    timestamp
FROM activity_logs
WHERE new_status IS NOT NULL
ORDER BY timestamp;
"""

try:
    df = pd.read_sql(query, conn)

    print(f"\nTotal Records Found: {len(df)}")

except Exception as e:
    print("Error Loading Data")
    print(e)
    exit()

# ==========================================
# SAVE RAW DATASET
# ==========================================

df.to_csv("dataset.csv", index=False)

print("dataset.csv created successfully!")

# ==========================================
# FEATURE ENGINEERING
# ==========================================

print("\nPerforming Feature Engineering...")

df["timestamp"] = pd.to_datetime(df["timestamp"])

# Time Features
df["hour"] = df["timestamp"].dt.hour
df["day"] = df["timestamp"].dt.day
df["month"] = df["timestamp"].dt.month
df["weekday"] = df["timestamp"].dt.weekday

# Weekend Feature
df["is_weekend"] = (
    df["weekday"] >= 5
).astype(int)

# Slot Encoding
df["slot_encoded"] = (
    df["slot_number"]
    .astype("category")
    .cat.codes
)

# Target Variable
df["target"] = df["new_status"].map({
    "occupied": 1,
    "free": 0
})

# Previous Status
df["previous_status"] = (
    df["target"]
    .shift(1)
    .fillna(0)
)

# Number of events in each slot
df["event_count_per_slot"] = (
    df.groupby("slot_number")
    .cumcount()
)

print("Feature Engineering Completed!")

# ==========================================
# FEATURES & TARGET
# ==========================================

X = df[
    [
        "hour",
        "day",
        "month",
        "weekday",
        "is_weekend",
        "slot_encoded",
        "previous_status",
        "event_count_per_slot"
    ]
]

y = df["target"]

# ==========================================
# FEATURE SCALING
# ==========================================

scaler = StandardScaler()

X_scaled = scaler.fit_transform(X)

# Save scaler for future predictions
joblib.dump(scaler, "scaler.pkl")

print("Feature Scaling Completed!")

# ==========================================
# TRAIN TEST SPLIT
# ==========================================

X_train, X_test, y_train, y_test = train_test_split(
    X_scaled,
    y,
    test_size=0.20,
    random_state=42,
    stratify=y
)

print(f"\nTraining Records : {len(X_train)}")
print(f"Testing Records  : {len(X_test)}")

# ==========================================
# RANDOM FOREST MODEL
# ==========================================

print("\nTraining Random Forest Model...")

model = RandomForestClassifier(
    n_estimators=200,
    max_depth=10,
    random_state=42
)

model.fit(X_train, y_train)

print("Random Forest Training Completed!")

# ==========================================
# EVALUATION
# ==========================================

predictions = model.predict(X_test)

accuracy = accuracy_score(
    y_test,
    predictions
)

print("\n" + "=" * 60)
print(f"Random Forest ACCURACY : {accuracy * 100:.2f}%")
print("=" * 60)

print("\nClassification Report:")
print(classification_report(
    y_test,
    predictions
))

# ==========================================
# SAVE MODEL
# ==========================================

joblib.dump(
    model,
    "model.pkl"
)

print("\nmodel.pkl saved successfully!")
print("scaler.pkl saved successfully!")

print("\nParkFlow Random Forest Training Completed Successfully!")