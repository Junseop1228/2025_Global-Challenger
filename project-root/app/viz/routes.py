# app/viz/routes.py
from fastapi import APIRouter, Form, Query
from typing import Optional, Tuple, List, Dict, Any
import os, glob, json
import joblib
import pandas as pd
import numpy as np

router = APIRouter(prefix="/viz", tags=["viz"])


# ---------------------------
# 내부 헬퍼
# ---------------------------
def _find_latest(path_globs: List[str]) -> str:
    candidates: List[str] = []
    for g in path_globs:
        candidates += glob.glob(g)
    candidates = [p for p in candidates if os.path.isfile(p)]
    if not candidates:
        raise FileNotFoundError("모델 파일을 찾을 수 없습니다.")
    return sorted(candidates, key=os.path.getmtime, reverse=True)[0]


def _resolve_model_path(model_file: Optional[str]) -> str:
    # 지정 파일이 있으면 우선
    if model_file:
        # models/ 또는 app/models/ 밑을 먼저 탐색
        for base in ["models", "app/models", "."]:
            p = os.path.join(base, model_file)
            if os.path.exists(p):
                return p
        # 절대경로로 전달된 경우도 허용
        if os.path.exists(model_file):
            return model_file
        raise FileNotFoundError(f"지정한 모델 파일을 찾을 수 없습니다: {model_file}")

    # 미지정: 최신 pkl 탐색
    return _find_latest(["models/*.pkl", "app/models/*.pkl", "*.pkl"])


def _load_model_bundle(
    model_file: Optional[str],
) -> Tuple[Any, List[str], Optional[str], str]:
    """
    joblib bundle을 로드해 (model, features, target, path)를 반환.
    - 신/구 포맷 모두 안전 처리: dict({model,features,target?}) 또는 모델 객체 단독.
    """
    path = _resolve_model_path(model_file)
    obj = joblib.load(path)
    model = obj["model"] if isinstance(obj, dict) and "model" in obj else obj
    features = obj.get("features", None) if isinstance(obj, dict) else None
    target = obj.get("target", None) if isinstance(obj, dict) else None

    # features가 없으면 모델에서 추론 시도(대부분 불가) → 에러 안내
    if not features:
        raise ValueError(
            "모델 번들에 features 리스트가 없습니다. train 시 저장하도록 수정하세요."
        )
    return model, list(features), target, path


def _latest_results_dir() -> str:
    dirs = [d for d in glob.glob("results/*") if os.path.isdir(d)]
    if not dirs:
        raise FileNotFoundError(
            "results 폴더가 비어 있습니다. 먼저 /process 를 실행해 주세요."
        )
    return sorted(dirs, key=os.path.getmtime, reverse=True)[0]


def _load_preprocessed(results_id: Optional[str] = None) -> pd.DataFrame:
    base = os.path.join("results", results_id) if results_id else _latest_results_dir()
    path = os.path.join(base, "preprocessed.csv")
    if not os.path.exists(path):
        raise FileNotFoundError(f"preprocessed.csv 없음: {path}")
    return pd.read_csv(path)


def _is_numeric(s: pd.Series) -> bool:
    return pd.api.types.is_numeric_dtype(s)


# ---------------------------
# 1) 특징 목록 + dtype
# ---------------------------
@router.get("/feature-list")
def feature_list(
    model_file: Optional[str] = Query(default=None),
    results_id: Optional[str] = Query(default=None),
):
    try:
        _, features, _, _ = _load_model_bundle(model_file)
        try:
            df = _load_preprocessed(results_id)
        except Exception:
            df = None

        items = []
        for f in features:
            if df is not None and f in df.columns:
                dtype = "numeric" if _is_numeric(df[f]) else "categorical"
            else:
                dtype = "unknown"
            items.append({"name": f, "dtype": dtype})
        return {"features": items}
    except Exception as e:
        return {"error": f"{type(e).__name__}: {e}"}


# ---------------------------
# 2) 중요도 Top-K
# ---------------------------
@router.get("/importance")
def importance(
    model_file: Optional[str] = Query(default=None),
    top_k: int = Query(default=4, ge=1, le=50),
):
    try:
        model, features, _, path = _load_model_bundle(model_file)

        # 우선 저장된 importance json 사용
        imp_json = path.replace(".pkl", "_feature_importance.json")
        importances: Dict[str, float] = {}
        if os.path.exists(imp_json):
            with open(imp_json, "r", encoding="utf-8") as f:
                raw = json.load(f)
                importances = {str(k): float(v) for k, v in raw.items()}

        # 없으면 model.feature_importances_ 사용
        if not importances and hasattr(model, "feature_importances_"):
            importances = dict(
                zip(features, list(map(float, model.feature_importances_)))
            )

        if not importances:
            return {"features": []}

        items = sorted(importances.items(), key=lambda x: x[1], reverse=True)[:top_k]
        return {"features": [{"name": k, "score": float(v)} for k, v in items]}
    except Exception as e:
        return {"error": f"{type(e).__name__}: {e}"}


# ---------------------------
# 3) 단일 특징 분석(분포 + PDP)
# ---------------------------
@router.post("/analyze-feature")
def analyze_feature(
    feature_name: str = Form(...),
    model_file: Optional[str] = Form(default=None),
    results_id: Optional[str] = Form(default=None),
    pdp_points: int = Form(default=20),
):
    """
    - 분포: 수치형은 histogram(30), 범주형은 상위 30개 value_counts
    - PDP: 선택 특징만 값을 스윕(수치형: 1~99% 구간 linspace, 범주형: 상위 10개),
           나머지 피처는 중앙값/최빈값으로 고정 후 평균 예측
    """
    try:
        model, features, _, _ = _load_model_bundle(model_file)
        if feature_name not in features:
            return {"error": f"'{feature_name}' not in model features."}

        df = _load_preprocessed(results_id)
        X = df.reindex(columns=features).copy()

        # 결측 보정
        num_cols = X.select_dtypes(include="number").columns
        if len(num_cols):
            X[num_cols] = X[num_cols].fillna(X[num_cols].mean())
        obj_cols = X.select_dtypes(exclude="number").columns
        if len(obj_cols):
            X[obj_cols] = X[obj_cols].fillna("missing")

        # --- 분포 ---
        distrib = {"kind": None, "x": [], "y": []}
        if feature_name in X.columns and _is_numeric(X[feature_name]):
            vals = X[feature_name].dropna().to_numpy()
            if len(vals) == 0:
                counts, edges = np.array([]), np.array([0, 1])
            else:
                counts, edges = np.histogram(vals, bins=30)
            centers = [
                (float(edges[i] + edges[i + 1]) / 2.0) for i in range(len(edges) - 1)
            ]
            distrib = {"kind": "hist", "x": centers, "y": counts.astype(float).tolist()}
        else:
            vc = X[feature_name].astype(str).value_counts().head(30)
            distrib = {
                "kind": "bar",
                "x": vc.index.tolist(),
                "y": vc.values.astype(float).tolist(),
            }

        # --- PDP ---
        base: Dict[str, Any] = {}
        for c in X.columns:
            if _is_numeric(X[c]):
                base[c] = float(X[c].median())
            else:
                mode = X[c].mode()
                base[c] = mode.iloc[0] if not mode.empty else "missing"

        pdp = {"x": [], "y": []}
        if _is_numeric(X[feature_name]):
            s = X[feature_name].dropna()
            grid: List[float] = []
            if not s.empty:
                q1, q99 = float(s.quantile(0.01)), float(s.quantile(0.99))
                grid = (
                    [q1]
                    if q1 == q99
                    else list(np.linspace(q1, q99, int(max(2, pdp_points))))
                )
            for v in grid:
                row = base.copy()
                row[feature_name] = float(v)
                M = pd.DataFrame([row] * 200, columns=features)
                yhat = float(model.predict(M).mean())
                pdp["x"].append(float(v))
                pdp["y"].append(yhat)
        else:
            cats = X[feature_name].astype(str).value_counts().head(10).index.tolist()
            for cat in cats:
                row = base.copy()
                row[feature_name] = cat
                M = pd.DataFrame([row] * 200, columns=features)
                yhat = float(model.predict(M).mean())
                pdp["x"].append(str(cat))
                pdp["y"].append(yhat)

        return {"feature": feature_name, "distribution": distrib, "pdp": pdp}
    except Exception as e:
        return {"error": f"{type(e).__name__}: {e}"}
