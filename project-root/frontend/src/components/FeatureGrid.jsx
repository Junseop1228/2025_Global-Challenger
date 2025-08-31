import React, { useEffect, useState } from "react";
import axios from "axios";
import { Line, Bar } from "react-chartjs-2";
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  Tooltip,
  Legend,
} from "chart.js";

ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  Tooltip,
  Legend
);

function FeatureCard({ name, score, modelFile }) {
  const [view, setView] = useState("pdp"); // "pdp" | "dist"
  const [loading, setLoading] = useState(false);
  const [dist, setDist] = useState(null);
  const [pdp, setPdp] = useState(null);
  const [error, setError] = useState("");

  const load = async () => {
    try {
      setLoading(true);
      setError("");
      const form = new FormData();
      form.append("feature_name", name);
      if (modelFile) form.append("model_file", modelFile);
      const { data } = await axios.post(
        "http://localhost:8000/viz/analyze-feature",
        form
      );

      const d = data?.distribution;
      const p = data?.pdp;

      if (d?.kind === "hist") {
        setDist({
          type: "hist",
          data: {
            labels: (d.x || []).map(String),
            datasets: [{ label: "Count", data: d.y || [] }],
          },
        });
      } else if (d?.kind === "bar") {
        setDist({
          type: "bar",
          data: {
            labels: d.x || [],
            datasets: [{ label: "Frequency", data: d.y || [] }],
          },
        });
      } else {
        setDist(null);
      }

      if (p?.x?.length) {
        setPdp({
          labels: p.x.map(String),
          datasets: [{ label: "Partial Dependence", data: p.y || [] }],
        });
      } else {
        setPdp(null);
      }
    } catch (e) {
      setError(e?.response?.data?.error || e.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [name, modelFile]);

  return (
    <div className="bg-[#0f1a2a] border border-black/60 rounded-xl p-3 h-[240px] flex flex-col">
      <div className="flex items-center justify-between mb-2">
        <div className="text-sm text-gray-300">
          <span className="font-semibold text-white">{name}</span>
          <span className="ml-2 text-xs text-gray-400">
            imp: {score.toFixed(3)}
          </span>
        </div>
        <div className="space-x-1">
          <button
            onClick={() => setView("pdp")}
            className={`px-2 py-1 rounded text-xs ${
              view === "pdp"
                ? "bg-blue-600 text-white"
                : "bg-gray-700 text-gray-200"
            }`}
          >
            PDP
          </button>
          <button
            onClick={() => setView("dist")}
            className={`px-2 py-1 rounded text-xs ${
              view === "dist"
                ? "bg-blue-600 text-white"
                : "bg-gray-700 text-gray-200"
            }`}
          >
            분포
          </button>
        </div>
      </div>

      <div className="flex-1 min-h-0">
        {loading ? (
          <div className="h-full grid place-items-center text-gray-400">
            로딩...
          </div>
        ) : error ? (
          <div className="h-full grid place-items-center text-rose-400 text-xs">
            {error}
          </div>
        ) : view === "pdp" ? (
          pdp ? (
            <Line
              data={pdp}
              options={{
                responsive: true,
                maintainAspectRatio: false,
                plugins: { legend: { display: false } },
              }}
            />
          ) : (
            <div className="h-full grid place-items-center text-gray-400 text-sm">
              PDP 데이터 없음
            </div>
          )
        ) : dist ? (
          <Bar
            data={dist.data}
            options={{
              responsive: true,
              maintainAspectRatio: false,
              plugins: { legend: { display: false } },
            }}
          />
        ) : (
          <div className="h-full grid place-items-center text-gray-400 text-sm">
            분포 데이터 없음
          </div>
        )}
      </div>
    </div>
  );
}

export default function FeatureGrid({ modelFile }) {
  const [top, setTop] = useState([]);
  const [err, setErr] = useState("");

  const loadTop = async () => {
    try {
      setErr("");
      const { data } = await axios.get("http://localhost:8000/viz/importance", {
        params: { model_file: modelFile || undefined, top_k: 4 },
      });
      setTop(data.features || []);
    } catch (e) {
      setErr(e?.response?.data?.error || e.message);
    }
  };

  useEffect(() => {
    loadTop();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [modelFile]);

  return (
    <div className="w-full">
      {err && <div className="text-rose-400 text-sm mb-2">{err}</div>}
      <div className="grid grid-cols-2 gap-8">
        {top.length === 0 ? (
          <>
            <div className="bg-[#0f1a2a] border border-black/60 rounded-xl h-[240px] grid place-items-center text-gray-400">
              그래프
            </div>
            <div className="bg-[#0f1a2a] border border-black/60 rounded-xl h-[240px] grid place-items-center text-gray-400">
              그래프
            </div>
            <div className="bg-[#0f1a2a] border border-black/60 rounded-xl h-[240px] grid place-items-center text-gray-400">
              그래프
            </div>
            <div className="bg-[#0f1a2a] border border-black/60 rounded-xl h-[240px] grid place-items-center text-gray-400">
              그래프
            </div>
          </>
        ) : (
          top.map((f) => (
            <FeatureCard
              key={f.name}
              name={f.name}
              score={f.score}
              modelFile={modelFile}
            />
          ))
        )}
      </div>
    </div>
  );
}
