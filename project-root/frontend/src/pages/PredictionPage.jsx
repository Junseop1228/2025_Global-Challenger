// src/pages/PredictionPage.jsx
import React, { useEffect, useState } from "react";
import axios from "axios";
import FeatureGrid from "../components/FeatureGrid";
import { useNavigate } from "react-router-dom";

const API = import.meta.env.VITE_API_BASE || "http://localhost:8000";

export default function PredictionPage() {
  const navigate = useNavigate();

  const [modelList, setModelList] = useState([]);
  const [selectedModel, setSelectedModel] = useState("");
  const [userRequest, setUserRequest] = useState("");

  const [predicting, setPredicting] = useState(false);
  const [result, setResult] = useState(null);

  const [explaining, setExplaining] = useState(false);

  useEffect(() => {
    axios
      .get(`${API}/list-models`)
      .then((res) => {
        if (res.data.models) {
          setModelList(res.data.models);
          setSelectedModel(res.data.models[0] || "");
        } else if (res.data.error) {
          alert("모델 목록 조회 실패: " + res.data.error);
        }
      })
      .catch((e) => {
        alert("모델 목록 조회 오류: " + (e?.response?.data?.error || e.message));
      });
  }, []);

  const runPredict = async () => {
    if (!userRequest.trim()) return;
    const form = new FormData();
    form.append("user_request", userRequest);
    if (selectedModel) form.append("model_file", selectedModel);

    try {
      setPredicting(true);
      const { data } = await axios.post(`${API}/predict-nl`, form);
      if (data?.error) {
        alert("❌ 예측 실패: " + data.error);
        return;
      }
      // 예측 결과 저장 → 설명 페이지로 전달 가능
      setResult(data); // { model_used, user_request, parsed_input, prediction }
    } catch (e) {
      alert("❌ 예측 실패: " + (e?.response?.data?.error || e.message));
    } finally {
      setPredicting(false);
    }
  };

  const handleExplain = async () => {
    if (!result) return;
    try {
      setExplaining(true);
      const form = new FormData();
      form.append("prediction_result", JSON.stringify(result));

      const res = await fetch(`${API}/explain-prediction`, {
        method: "POST",
        body: form,
      });
      const data = await res.json();
      if (data.error) {
        alert("설명 생성 실패: " + data.error);
        return;
      }
      navigate("/explain-prediction", {
        state: { explanation: data.explanation, result },
      });
    } catch (e) {
      alert("설명 생성 중 오류가 발생했습니다.");
    } finally {
      setExplaining(false);
    }
  };

  return (
    <div className="max-w-[1200px] mx-auto py-8 px-4">
      {/* 헤더 */}
      <div className="text-center mb-8" />

      <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
        {/* 좌측: 2×2 그래프 그리드 */}
        <div className="md:col-span-2">
          <FeatureGrid modelFile={selectedModel} />
        </div>

        {/* 우측: 제어 패널 */}
        <div className="space-y-4">
          <div>
            <label className="block mb-1 text-sm text-gray-300">📦 모델 선택</label>
            <select
              value={selectedModel}
              onChange={(e) => setSelectedModel(e.target.value)}
              className="w-full bg-gray-800 text-white border border-gray-700 rounded px-3 py-2"
            >
              {modelList.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block mb-1 text-sm text-gray-300">🧾 예측 요청 문장</label>
            <textarea
              rows={4}
              value={userRequest}
              onChange={(e) => setUserRequest(e.target.value)}
              placeholder="예: 2022년에 매출이 5000이면 얼마일까?"
              className="w-full bg-gray-800 text-white border border-gray-700 rounded px-3 py-2"
            />
          </div>

          <button
            onClick={runPredict}
            disabled={predicting || !userRequest.trim()}
            className={`w-full py-2 rounded text-white font-semibold ${
              predicting || !userRequest.trim()
                ? "bg-blue-400 cursor-not-allowed"
                : "bg-blue-600 hover:bg-blue-700"
            }`}
          >
            {predicting ? "⏳ 예측 중..." : "✏️ 예측 실행"}
          </button>

          {/* 예측 완료 후에만 보이는 "자연어 설명 보기" 버튼 */}
          <button
            onClick={handleExplain}
            disabled={!result || explaining}
            className={`w-full py-2 rounded-xl text-sm font-medium shadow ${
              !result || explaining
                ? "bg-gray-400 cursor-not-allowed text-white"
                : "bg-indigo-600 hover:bg-indigo-700 text-white"
            }`}
          >
            {explaining ? "⏳ 설명 생성 중..." : "📝 자연어 설명 보기"}
          </button>

          <div className="text-xs text-gray-500">
            * 좌측 그래프는 모델의 <b>중요 변수 Top-4</b>를 기준으로 <b>PDP/분포</b>를 보여줘요.
            <br />* 데이터는 최근 전처리 결과(<code>results/*/preprocessed.csv</code>)를 사용합니다.
          </div>

          {/* 간단한 예측 결과 요약(선택) */}
          {result && (
            <div className="text-xs text-gray-300 border border-gray-700 rounded p-3 mt-2">
              <div>
                <b>Prediction:</b> {result.prediction}
              </div>
              <div className="truncate">
                <b>Model:</b> {result.model_used}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
