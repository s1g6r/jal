"""
train.py — train the JalRakshak outbreak-risk model (Colab-friendly).

Reads data/generated/train.csv + test.csv (built by data/build_dataset.py), trains
a classifier that outputs a CALIBRATED outbreak probability, and saves:

    artifacts/model.joblib            (imputer + model + threshold + version)
    artifacts/metrics.json            (accuracy, precision, recall, f1, confusion matrix, ...)
    artifacts/feature_importance.png  (feature-importance chart)

DESIGN CHOICES (all tied to the problem):
  - Optimize for RECALL. Missing a real outbreak is worse than a false alarm, so:
      * the classifier uses class_weight='balanced', and
      * the operating THRESHOLD is chosen to maximize F-beta (beta=2, recall-weighted)
        on cross-validated training predictions — NOT tuned on the test set.
  - Output a CALIBRATED confidence via CalibratedClassifierCV (sigmoid), with a safe
    fallback to raw predict_proba if calibration can't fit on small data.
  - The saved threshold is reused by serve.py so scoring is identical in production.

HONESTY: the bundled sample dataset is tiny and partly synthetic. Metrics printed
here demonstrate the pipeline; they are NOT a performance guarantee. Do not overclaim.

Run (from ml/):  python train.py
Colab:           upload the repo (or just ml/), run data/build_dataset.py, then this.
"""

from __future__ import annotations

import argparse
import json
import os
from datetime import date, datetime

import numpy as np
import pandas as pd

import matplotlib
matplotlib.use("Agg")  # headless / Colab-safe
import matplotlib.pyplot as plt

import joblib
from sklearn.calibration import CalibratedClassifierCV
from sklearn.ensemble import RandomForestClassifier, GradientBoostingClassifier
from sklearn.impute import SimpleImputer
from sklearn.metrics import (
    accuracy_score,
    confusion_matrix,
    f1_score,
    fbeta_score,
    precision_recall_curve,
    precision_score,
    recall_score,
    roc_auc_score,
)
from sklearn.model_selection import cross_val_predict
from sklearn.pipeline import Pipeline

from data.schema import FEATURE_COLUMNS, TARGET_COLUMN

_HERE = os.path.dirname(__file__)
_GENERATED = os.path.join(_HERE, "data", "generated")
_ARTIFACTS = os.path.join(_HERE, "artifacts")

RECALL_BETA = 2.0  # weight recall higher than precision when picking the threshold


def _load_xy(csv_path: str):
    df = pd.read_csv(csv_path)
    X = df[FEATURE_COLUMNS].astype(float)
    y = df[TARGET_COLUMN].astype(int)
    return df, X, y


def _make_classifier(kind: str):
    if kind == "gradientboosting":
        # GB has no class_weight; recall is handled via the threshold instead.
        return GradientBoostingClassifier(random_state=42)
    if kind == "xgboost":
        try:
            from xgboost import XGBClassifier  # optional
        except ImportError as e:
            raise SystemExit(
                "xgboost not installed. `pip install xgboost` or use --model randomforest."
            ) from e
        return XGBClassifier(
            n_estimators=300, max_depth=4, learning_rate=0.1,
            subsample=0.9, eval_metric="logloss", random_state=42,
        )
    # default: random forest, recall-friendly via balanced class weights
    return RandomForestClassifier(
        n_estimators=300,
        max_depth=None,
        min_samples_leaf=2,
        class_weight="balanced",
        random_state=42,
        n_jobs=-1,
    )


def _choose_threshold(base_pipe: Pipeline, X, y) -> float:
    """Pick the probability threshold that maximizes F-beta (recall-weighted) on
    CROSS-VALIDATED training predictions, so we don't peek at the test set."""
    n_pos = int(y.sum())
    if n_pos < 2 or (len(y) - n_pos) < 2:
        return 0.5  # too few of a class to tune reliably
    cv = min(3, n_pos)
    try:
        proba = cross_val_predict(
            base_pipe, X, y, cv=cv, method="predict_proba", n_jobs=-1
        )[:, 1]
    except ValueError:
        return 0.5
    prec, rec, thr = precision_recall_curve(y, proba)
    # precision_recall_curve returns len(thr) = len(prec) - 1
    prec, rec = prec[:-1], rec[:-1]
    beta2 = RECALL_BETA ** 2
    denom = (beta2 * prec) + rec
    fbeta = np.where(denom > 0, (1 + beta2) * prec * rec / denom, 0.0)
    if len(thr) == 0 or not np.any(fbeta > 0):
        return 0.5
    return float(thr[int(np.argmax(fbeta))])


def _plot_feature_importance(importances: dict, out_path: str) -> None:
    items = sorted(importances.items(), key=lambda kv: kv[1])
    names = [k for k, _ in items]
    vals = [v for _, v in items]
    plt.figure(figsize=(8, max(3, 0.35 * len(names))))
    plt.barh(names, vals, color="#2b7a78")
    plt.xlabel("Importance")
    plt.title("JalRakshak — feature importance (advisory model)")
    plt.tight_layout()
    plt.savefig(out_path, dpi=120)
    plt.close()


def train(train_csv: str, test_csv: str, artifacts_dir: str, model_kind: str) -> dict:
    os.makedirs(artifacts_dir, exist_ok=True)
    _, X_train, y_train = _load_xy(train_csv)
    test_df, X_test, y_test = _load_xy(test_csv)

    print(f"Training [{model_kind}] on {len(X_train)} rows "
          f"(positives={int(y_train.sum())}); testing on {len(X_test)} "
          f"real-only rows (positives={int(y_test.sum())}).")

    base_pipe = Pipeline([
        ("imputer", SimpleImputer(strategy="median")),
        ("clf", _make_classifier(model_kind)),
    ])

    # 1) Fit base pipeline (used for feature importances + as calibration base).
    base_pipe.fit(X_train, y_train)

    # 2) Recall-weighted operating threshold from CV predictions (no test peeking).
    threshold = _choose_threshold(base_pipe, X_train, y_train)

    # 3) Calibrated probabilities, with a safe fallback for tiny data.
    is_calibrated = False
    model = base_pipe
    n_pos = int(y_train.sum())
    if n_pos >= 4 and (len(y_train) - n_pos) >= 4:
        try:
            cv = min(3, n_pos)
            calibrated = CalibratedClassifierCV(base_pipe, method="sigmoid", cv=cv)
            calibrated.fit(X_train, y_train)
            model = calibrated
            is_calibrated = True
        except (ValueError, RuntimeError) as e:
            print(f"  calibration skipped ({e}); using raw probabilities.")

    # 4) Evaluate on the real-only test set at the chosen threshold.
    proba_test = model.predict_proba(X_test)[:, 1]
    y_pred = (proba_test >= threshold).astype(int)

    metrics = {
        "model_kind": model_kind,
        "is_calibrated": is_calibrated,
        "threshold": round(threshold, 4),
        "n_train": int(len(X_train)),
        "n_train_positives": n_pos,
        "n_test": int(len(X_test)),
        "n_test_positives": int(y_test.sum()),
        "accuracy": round(accuracy_score(y_test, y_pred), 4),
        "precision": round(precision_score(y_test, y_pred, zero_division=0), 4),
        "recall": round(recall_score(y_test, y_pred, zero_division=0), 4),
        "f1": round(f1_score(y_test, y_pred, zero_division=0), 4),
        "fbeta2_recall_weighted": round(
            fbeta_score(y_test, y_pred, beta=RECALL_BETA, zero_division=0), 4
        ),
        "confusion_matrix": confusion_matrix(y_test, y_pred, labels=[0, 1]).tolist(),
    }
    try:
        metrics["roc_auc"] = round(roc_auc_score(y_test, proba_test), 4)
    except ValueError:
        metrics["roc_auc"] = None  # undefined if test has a single class

    # 5) Feature importances (from the base tree model) + chart.
    clf = base_pipe.named_steps["clf"]
    if hasattr(clf, "feature_importances_"):
        importances = {
            f: round(float(v), 4)
            for f, v in zip(FEATURE_COLUMNS, clf.feature_importances_)
        }
    else:
        importances = {f: 0.0 for f in FEATURE_COLUMNS}
    metrics["feature_importances"] = dict(
        sorted(importances.items(), key=lambda kv: kv[1], reverse=True)
    )
    fi_path = os.path.join(artifacts_dir, "feature_importance.png")
    _plot_feature_importance(importances, fi_path)

    model_version = f"{ 'rf' if model_kind=='randomforest' else model_kind }-{date.today().isoformat()}"
    metrics["model_version"] = model_version
    metrics["trained_at"] = datetime.now().isoformat(timespec="seconds")
    metrics["disclaimer"] = (
        "Advisory early-warning model. Trained on a small, partly-synthetic sample; "
        "metrics demonstrate the pipeline and are not a performance guarantee."
    )

    # 6) Persist model bundle + metrics.
    bundle = {
        "model": model,
        "feature_columns": FEATURE_COLUMNS,
        "threshold": threshold,
        "model_version": model_version,
        "is_calibrated": is_calibrated,
        "trained_at": metrics["trained_at"],
    }
    model_path = os.path.join(artifacts_dir, "model.joblib")
    joblib.dump(bundle, model_path)
    metrics_path = os.path.join(artifacts_dir, "metrics.json")
    with open(metrics_path, "w", encoding="utf-8") as f:
        json.dump(metrics, f, indent=2)

    _print_report(metrics, model_path, metrics_path, fi_path)
    return metrics


def _print_report(metrics, model_path, metrics_path, fi_path) -> None:
    cm = metrics["confusion_matrix"]
    print("\n================ HONEST METRICS (real-only test set) ================")
    print(f"  model             : {metrics['model_kind']} "
          f"(calibrated={metrics['is_calibrated']}, thr={metrics['threshold']})")
    print(f"  test rows         : {metrics['n_test']} "
          f"(positives={metrics['n_test_positives']})")
    print(f"  accuracy          : {metrics['accuracy']}")
    print(f"  precision         : {metrics['precision']}")
    print(f"  recall            : {metrics['recall']}   <- optimized for this")
    print(f"  f1                : {metrics['f1']}")
    print(f"  F-beta2 (recall)  : {metrics['fbeta2_recall_weighted']}")
    print(f"  roc_auc           : {metrics['roc_auc']}")
    print(f"  confusion matrix  : [[TN={cm[0][0]}, FP={cm[0][1]}], "
          f"[FN={cm[1][0]}, TP={cm[1][1]}]]")
    print("  top features      :")
    for i, (f, v) in enumerate(metrics["feature_importances"].items()):
        if i >= 6:
            break
        print(f"      {f:<20} {v}")
    print("  NOTE: tiny, partly-synthetic sample - metrics are illustrative, not a")
    print("        performance claim. This model ASSISTS officials; it does not decide.")
    print("=====================================================================")
    print(f"  saved: {model_path}")
    print(f"  saved: {metrics_path}")
    print(f"  saved: {fi_path}")


def main() -> None:
    p = argparse.ArgumentParser(description="Train the JalRakshak outbreak-risk model.")
    p.add_argument("--train", default=os.path.join(_GENERATED, "train.csv"))
    p.add_argument("--test", default=os.path.join(_GENERATED, "test.csv"))
    p.add_argument("--artifacts", default=_ARTIFACTS)
    p.add_argument("--model", default="randomforest",
                   choices=["randomforest", "gradientboosting", "xgboost"])
    args = p.parse_args()

    if not os.path.exists(args.train):
        raise SystemExit(
            f"Missing {args.train}. Run `python -m data.build_dataset` first."
        )
    train(args.train, args.test, args.artifacts, args.model)


if __name__ == "__main__":
    main()
