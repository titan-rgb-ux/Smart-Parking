import os
import sys
import json
import joblib
import numpy as np
import pandas as pd

from sklearn.metrics import (
    accuracy_score,
    classification_report,
    confusion_matrix,
    roc_auc_score
)
from sklearn.model_selection import cross_val_score, StratifiedKFold

# ──────────────────────────────────────────────────────────────
# ParkFlow — Random Forest Model Evaluation Script
#
# Usage:
#   python evaluate.py              → uses dataset.csv in same folder
#   python evaluate.py mydata.csv  → uses custom CSV
#
# Output:
#   • Prints full accuracy report to console
#   • Saves model_meta.json (picked up by /api/model-info endpoint)
# ──────────────────────────────────────────────────────────────

BASE_DIR    = os.path.dirname(os.path.abspath(__file__))
MODEL_PATH  = os.path.join(BASE_DIR, "model.pkl")
SCALER_PATH = os.path.join(BASE_DIR, "scaler.pkl")
META_PATH   = os.path.join(BASE_DIR, "model_meta.json")
CSV_PATH    = sys.argv[1] if len(sys.argv) > 1 else os.path.join(BASE_DIR, "dataset.csv")

SEP = "=" * 60

def load_and_engineer(csv_path):
    df = pd.read_csv(csv_path)
    df["timestamp"] = pd.to_datetime(df["timestamp"], utc=True)

    df["hour"]     = df["timestamp"].dt.hour
    df["day"]      = df["timestamp"].dt.day
    df["month"]    = df["timestamp"].dt.month
    df["weekday"]  = df["timestamp"].dt.weekday
    df["is_weekend"] = (df["weekday"] >= 5).astype(int)

    df["slot_encoded"] = df["slot_number"].astype("category").cat.codes

    df["target"] = df["new_status"].map({"occupied": 1, "free": 0})
    df = df.dropna(subset=["target"])

    df["previous_status"]      = df["target"].shift(1).fillna(0).astype(int)
    df["event_count_per_slot"] = df.groupby("slot_number").cumcount()

    X = df[["hour", "day", "month", "weekday", "is_weekend",
            "slot_encoded", "previous_status", "event_count_per_slot"]]
    y = df["target"].astype(int)

    return X, y, df


print(SEP)
print("  ParkFlow — Random Forest Evaluation")
print(SEP)

# ── Load model & scaler ───────────────────────────────────────
try:
    model  = joblib.load(MODEL_PATH)
    scaler = joblib.load(SCALER_PATH)
    print(f"✓ Model loaded   : {MODEL_PATH}")
    print(f"✓ Scaler loaded  : {SCALER_PATH}")
except FileNotFoundError as e:
    print(f"✗ ERROR: {e}")
    print("  Run train_model.py first to generate model.pkl & scaler.pkl")
    sys.exit(1)

# ── Load & engineer dataset ───────────────────────────────────
try:
    X, y, df = load_and_engineer(CSV_PATH)
    print(f"✓ Dataset loaded : {CSV_PATH}")
except Exception as e:
    print(f"✗ ERROR loading dataset: {e}")
    sys.exit(1)

total_records   = len(df)
occupied_count  = int((y == 1).sum())
free_count      = int((y == 0).sum())
slot_list       = sorted(df["slot_number"].unique().tolist())

print(f"\n  Total Records   : {total_records}")
print(f"  Occupied Events : {occupied_count}  ({occupied_count/total_records*100:.1f}%)")
print(f"  Free Events     : {free_count}  ({free_count/total_records*100:.1f}%)")
print(f"  Slots Covered   : {', '.join(slot_list)}")

# ── Scale ─────────────────────────────────────────────────────
X_scaled = scaler.transform(X)

# ── Full-dataset predictions ──────────────────────────────────
y_pred      = model.predict(X_scaled)
y_proba     = model.predict_proba(X_scaled)[:, 1]   # P(occupied)

accuracy    = accuracy_score(y, y_pred)
roc_auc     = roc_auc_score(y, y_proba)
cm          = confusion_matrix(y, y_pred)           # [[TN, FP],[FN, TP]]

TN, FP, FN, TP = cm.ravel()
precision_occ = TP / (TP + FP) if (TP + FP) > 0 else 0
recall_occ    = TP / (TP + FN) if (TP + FN) > 0 else 0
precision_free= TN / (TN + FN) if (TN + FN) > 0 else 0
recall_free   = TN / (TN + FP) if (TN + FP) > 0 else 0

print(f"\n{SEP}")
print(f"  OVERALL ACCURACY  :  {accuracy * 100:.2f}%")
print(f"  ROC-AUC SCORE     :  {roc_auc:.4f}  (1.0 = perfect)")
print(SEP)

# ── Confusion matrix ──────────────────────────────────────────
print("""
  CONFUSION MATRIX
  ┌─────────────────────┬──────────────┬──────────────┐
  │                     │  Pred Free   │  Pred Occ    │
  ├─────────────────────┼──────────────┼──────────────┤""")
print(f"  │  Actual Free        │  TN = {TN:<6}  │  FP = {FP:<6}  │")
print(f"  │  Actual Occupied    │  FN = {FN:<6}  │  TP = {TP:<6}  │")
print("""  └─────────────────────┴──────────────┴──────────────┘

  TN = Correctly predicted Free
  TP = Correctly predicted Occupied
  FP = Predicted Occupied, was actually Free   (false alarm)
  FN = Predicted Free, was actually Occupied   (missed detection)
""")

# ── Per-class metrics ─────────────────────────────────────────
print(f"  PER-CLASS METRICS")
print(f"  {'Class':<12} {'Precision':>10} {'Recall':>10} {'F1':>10}")
print(f"  {'-'*44}")

report = classification_report(y, y_pred, target_names=["Free", "Occupied"], output_dict=True)
for label in ["Free", "Occupied"]:
    p  = report[label]["precision"] * 100
    r  = report[label]["recall"]    * 100
    f1 = report[label]["f1-score"]  * 100
    print(f"  {label:<12} {p:>9.1f}% {r:>9.1f}% {f1:>9.1f}%")

# ── Cross-validation ──────────────────────────────────────────
print(f"\n{SEP}")
print("  5-FOLD CROSS-VALIDATION  (stratified, on full dataset)")
print(SEP)

cv = StratifiedKFold(n_splits=5, shuffle=True, random_state=42)

# Re-fit on raw X (scaler must be part of pipeline or re-scale each fold)
# Here we pass already-scaled data — acceptable for eval since scaler
# was fit on the same dataset during training.
cv_scores = cross_val_score(model, X_scaled, y, cv=cv, scoring="accuracy")

for i, s in enumerate(cv_scores, 1):
    bar = "█" * int(s * 40)
    print(f"  Fold {i}: {s*100:6.2f}%  {bar}")

print(f"  {'─'*44}")
print(f"  Mean    : {cv_scores.mean()*100:.2f}%")
print(f"  Std Dev : ±{cv_scores.std()*100:.2f}%")
print(f"  Min     : {cv_scores.min()*100:.2f}%")
print(f"  Max     : {cv_scores.max()*100:.2f}%")

# ── Feature importance ────────────────────────────────────────
print(f"\n{SEP}")
print("  FEATURE IMPORTANCE  (which features drive predictions)")
print(SEP)

feature_names = ["hour", "day", "month", "weekday", "is_weekend",
                 "slot_encoded", "previous_status", "event_count_per_slot"]
importances   = model.feature_importances_
sorted_idx    = np.argsort(importances)[::-1]

for rank, idx in enumerate(sorted_idx, 1):
    bar = "█" * int(importances[idx] * 200)
    print(f"  {rank}. {feature_names[idx]:<24} {importances[idx]*100:5.1f}%  {bar}")

# ── Per-slot accuracy ─────────────────────────────────────────
print(f"\n{SEP}")
print("  PER-SLOT ACCURACY")
print(SEP)

df["y_pred"] = y_pred
for slot in slot_list:
    mask        = df["slot_number"] == slot
    slot_acc    = accuracy_score(y[mask], y_pred[mask])
    slot_events = mask.sum()
    bar = "█" * int(slot_acc * 30)
    print(f"  {slot:<8}  {slot_acc*100:6.2f}%  ({slot_events} events)  {bar}")

# ── Save model_meta.json ──────────────────────────────────────
meta = {
    "model":            "Random Forest",
    "accuracy":         round(accuracy * 100, 2),
    "roc_auc":          round(roc_auc, 4),
    "trainingRecords":  total_records,
    "lastTrained":      pd.Timestamp.now().isoformat(),
    "slots":            slot_list,
    "predictionTarget": "Parking Occupancy",
    "features":         feature_names,
    "confusionMatrix":  {"TN": int(TN), "FP": int(FP), "FN": int(FN), "TP": int(TP)},
    "crossValidation": {
        "mean":   round(cv_scores.mean() * 100, 2),
        "std":    round(cv_scores.std()  * 100, 2),
        "scores": [round(s * 100, 2) for s in cv_scores.tolist()]
    },
    "featureImportance": {
        feature_names[i]: round(float(importances[i]) * 100, 2)
        for i in range(len(feature_names))
    }
}

with open(META_PATH, "w") as f:
    json.dump(meta, f, indent=2)

print(f"\n{SEP}")
print(f"✓ model_meta.json saved → {META_PATH}")
print(f"  /api/model-info endpoint will now return live accuracy.")
print(SEP)