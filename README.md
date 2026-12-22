> [!NOTE]
> **About this fork — Junseop Kim's contribution**
>
> **Gold award, ITM Global Challenger 2025 (SeoulTech ITM program)** · Team of 3 · **Role: Backend**
>
> An LLM-assisted data analysis platform: upload a CSV or Excel file, and it runs preprocessing, exploratory analysis, model training, prediction and plain-language explanation in one flow. Built with FastAPI, React and Gemini.
>
> - Built the backend: the LLM API endpoints and the service workflow that chains preprocessing, training and prediction.
> - The code was uploaded to this repository by a teammate, so the commit history does not show individual contributions.
>
> The original team documentation (Korean) follows below.

---

# 📊 2025 Global-Challenger: Data Insight Platform

LLM 기반 자동 전처리 · EDA · 머신러닝 학습 · 시각화를 통합한 데이터 분석 파이프라인입니다.  
사용자는 CSV/XLSX 데이터를 업로드하면 **자동 전처리 → 탐색적 분석 → 모델 학습 → 예측 → 설명/시각화**까지 한 번에 수행할 수 있습니다.

---

## 🚀 주요 기능

### 🔹 데이터 업로드 & 자동 전처리
- CSV/XLSX 업로드 지원
- Gemini LLM을 활용한:
  - 컬럼명 표준화
  - 결측치/이상치 처리 전략 제안
  - 불필요 컬럼 제거 추천
  - 파생 변수 자동 생성
  - 타겟 변수 자동 지정
- 전처리 결과(`preprocessed.csv`) 및 전문가 보고서(`report.txt`) 자동 생성

### 🔹 탐색적 데이터 분석 (EDA)
- 수치형 변수 상관관계 Heatmap (`correlation_heatmap.png`)
- 결측치 개요, 범주형 변수 빈도 분석, 주요 상관관계 보고 (`eda_report.txt`)

### 🔹 모델 학습
- 지원 모델:  
  - `RandomForestRegressor`  
  - `GradientBoostingRegressor`
- 자동 원핫 인코딩
- 교차검증 기반 성능 평가 (RMSE, MAE, R², CV R²)
- 학습된 모델은 `models/{timestamp}.pkl`로 저장
- Feature Importance 저장 (`*_feature_importance.json`)

### 🔹 예측 기능
- **JSON 입력 기반 예측** (`/predict`)
- **자연어 요청 기반 예측** (`/predict-nl`)
  - 예: `"2022년에 평균 매출이 5000이면 예측 결과는?"`
- LLM 기반 자연어 설명 (`/explain-prediction`)

### 🔹 시각화 기능
- **중요 변수 Top-K 그래프** (분포 / PDP)
- Feature별 분포 히스토그램 / 상위 카테고리 Bar plot
- Partial Dependence Plot (수치형/범주형)

---

## 🗂 프로젝트 구조

```
2025_Global-Challenger/
│
├── app/
│   ├── EDA.py                       # 기본 EDA 함수
│   ├── main.py                      # FastAPI 서버 (엔드포인트 정의)
│   ├── train.py                     # 모델 학습 모듈
│   ├── preprocess.py                # LLM 기반 전처리 모듈
│   ├── llm_handler.py               # Gemini API 호출 및 JSON 파서
│   ├── viz/
│   │   └── routes.py                # 시각화 라우터
│   ├── prompt_templates/
│   │   ├── prompt_template.txt      # 전처리 프롬프트 템플릿
│   │   └── prediction_explanation_template.txt
│   └── results/                     # 전처리/EDA/모델 산출물 저장
│
├── frontend/
│   ├── src/
│   │   ├── App.jsx
│   │   ├── main.jsx
│   │   ├── index.css
│   │   ├── pages/
│   │   │   ├── UploadPage.jsx       # 업로드 및 전처리/학습 UI
│   │   │   └── PredictionPage.jsx   # 예측 및 시각화 UI
│   │   └── components/
│   │       ├── FeatureGrid.jsx      # 중요 변수 시각화 그리드
│   │       └── ...
│   └── ...
│
├── models/                          # 학습된 모델 및 feature_importance
├── requirements.txt                 # Python 패키지
├── package.json                     # Frontend 패키지
└── README.md
```

---

## ⚡ 설치 및 실행

### 1) Backend (FastAPI)
```bash
conda create -n global-challenger python=3.10
conda activate global-challenger

pip install -r requirements.txt
uvicorn main:app --reload
```

실행 후 [http://localhost:8000/docs](http://localhost:8000/docs) 에서 API 확인 가능.

---

### 2) Frontend (React + Vite + TailwindCSS)
```bash
cd frontend
npm install
npm run dev
```

실행 후 [http://localhost:5173](http://localhost:5173) 접속.

---

## 🛠 주요 API 엔드포인트

| Method | Endpoint                | 설명 |
|--------|--------------------------|------|
| POST   | `/process`              | 데이터 업로드 → 전처리/EDA/학습 |
| POST   | `/predict`              | JSON 입력 기반 예측 |
| POST   | `/predict-nl`           | 자연어 입력 기반 예측 |
| POST   | `/explain-prediction`   | 예측 결과 자연어 설명 |
| GET    | `/list-models`          | 저장된 모델 목록 조회 |
| GET    | `/download/{id}/{type}` | 산출물 다운로드 (csv, report, eda, eda_report) |
| GET    | `/viz/importance`       | Feature 중요도 Top-K |
| GET    | `/viz/feature-list`     | Feature 목록 및 dtype |
| POST   | `/viz/analyze-feature`  | 단일 Feature 분석 (분포 + PDP) |

---

## 📊 샘플 결과

- **EDA Report**: [`results/.../eda_report.txt`](results)
- **Correlation Heatmap**: `correlation_heatmap.png`
- **전처리 보고서**: `report.txt`
- **Feature Importance**: `*_feature_importance.json`

---

## ✅ 향후 확장 방향
- 분류(Classification) 모델 추가
- 모델 성능 비교 자동화 (AutoML 방식)
- LLM 프롬프트 최적화 및 다국어 지원
- Docker 기반 배포
- 클라우드 스토리지/DB 연동

---

## 📄 License
본 프로젝트는 연구 및 학습 목적을 위한 공개 저장소입니다.
