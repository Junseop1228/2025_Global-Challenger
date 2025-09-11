// ExplainPredictionPage.jsx
import { useLocation, useNavigate } from "react-router-dom";

export default function ExplainPredictionPage() {
  const { state } = useLocation();
  const navigate = useNavigate();

  const explanation = state?.explanation;
  const result = state?.result;

  if (!explanation || !result) {
    return (
      <div className="max-w-3xl mx-auto p-6">
        <p className="text-sm text-red-600 mb-4">설명 데이터가 없습니다.</p>
        <button
          onClick={() => navigate("/predict")}
          className="px-4 py-2 rounded-xl bg-indigo-600 text-white shadow"
        >
          예측 페이지로 돌아가기
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto p-6 space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold">자연어 설명</h1>
        <button
          onClick={() => navigate("/predict")}
          className="px-3 py-2 rounded-xl bg-gray-200 hover:bg-gray-300 text-sm text-black"
        >
          ← 예측으로 돌아가기
        </button>
      </div>

      {/* 설명 영역 */}
      <div className="p-4 rounded-2xl bg-white shadow text-black">
        <pre className="whitespace-pre-wrap text-sm leading-6">{explanation}</pre>
      </div>

      {/* 요약 영역 */}
      <div className="p-4 rounded-2xl bg-white shadow text-black">
        <h2 className="font-medium mb-2">예측 요약</h2>
        <div className="text-sm">
          <div className="mb-1">
            <span className="font-semibold">Prediction:</span> {result.prediction}
          </div>
          <div className="mb-1">
            <span className="font-semibold">User Request:</span> {result.user_request}
          </div>
        </div>
        <details className="mt-3">
          <summary className="cursor-pointer text-sm text-indigo-600">입력 피처 보기</summary>
          <pre className="mt-2 text-xs bg-gray-50 p-3 rounded-xl overflow-auto text-black">
{JSON.stringify(result.parsed_input, null, 2)}
          </pre>
        </details>
      </div>
    </div>
  );
}
