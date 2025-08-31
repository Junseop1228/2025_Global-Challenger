import React, { useEffect, useState } from "react";
import axios from "axios";
import FeatureGrid from "../components/FeatureGrid";

export default function PredictionPage() {
  const [modelList, setModelList] = useState([]);
  const [selectedModel, setSelectedModel] = useState("");
  const [userRequest, setUserRequest] = useState("");

  useEffect(() => {
    axios.get("http://localhost:8000/list-models").then((res) => {
      if (res.data.models) {
        setModelList(res.data.models);
        setSelectedModel(res.data.models[0] || "");
      }
    });
  }, []);

  const runPredict = async () => {
    if (!userRequest.trim()) return;
    const form = new FormData();
    form.append("user_request", userRequest);
    if (selectedModel) form.append("model_file", selectedModel);
    try {
      await axios.post("http://localhost:8000/predict-nl", form);
      // 예측 자체는 우측 패널에서 실행만. 좌측 그래프는 중요 변수 기준으로 항상 최신 상태를 보여줌
    } catch (e) {
      alert("❌ 예측 실패: " + (e?.response?.data?.error || e.message));
    }
  };

  return (
    <div className="max-w-[1200px] mx-auto py-8 px-4">
      {/* 헤더 */}
      <div className="text-center mb-8"></div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
        {/* 좌측: 2×2 그래프 그리드 (md: 2col span) */}
        <div className="md:col-span-2">
          <FeatureGrid modelFile={selectedModel} />
        </div>

        {/* 우측: 제어 패널 */}
        <div className="space-y-4">
          <div>
            <label className="block mb-1 text-sm text-gray-300">
              📦 모델 선택
            </label>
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
            <label className="block mb-1 text-sm text-gray-300">
              🧾 예측 요청 문장
            </label>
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
            className="w-full py-2 rounded bg-blue-600 hover:bg-blue-700 text-white font-semibold"
          >
            ✏️ 예측 실행
          </button>

          <div className="text-xs text-gray-500">
            * 좌측 그래프는 모델의 **중요 변수 Top-4**를 기준으로{" "}
            <b>PDP/분포</b>를 보여줘요.
            <br />* 데이터는 최근 전처리 결과(
            <code>results/*/preprocessed.csv</code>)를 사용합니다.
          </div>
        </div>
      </div>
    </div>
  );
}
