import { useEffect, useState } from "react";

function PredictionCard() {
  const [prediction, setPrediction] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  const fetchPrediction = () => {
    setLoading(true);
    setError(false);
    fetch("/api/predict")
      .then((res) => {
        if (!res.ok) throw new Error("Failed");
        return res.json();
      })
      .then((data) => { setPrediction(data); setLoading(false); })
      .catch(() => { setError(true); setLoading(false); });
  };

  useEffect(() => {
    fetchPrediction();
    const interval = setInterval(fetchPrediction, 15000);
    return () => clearInterval(interval);
  }, []);

  const isOccupied = (prediction?.occupied_probability ?? 0) > (prediction?.free_probability ?? 0);
  const liveOccupied = prediction?.currentStatus === "occupied";

  return (
    <div className="bg-card/50 border border-border rounded-lg p-5">
      <div className="flex items-center justify-between mb-4">
        <div>
          <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-1">
            ML Prediction
          </p>
          <p className="text-[10px] text-muted-foreground/60 font-mono">
            Random Forest · Auto-Retraining
          </p>
        </div>
        <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-1 rounded border border-border bg-card/50 text-muted-foreground">
          AI
        </span>
      </div>

      {loading && (
        <p className="text-sm text-muted-foreground animate-pulse">Running prediction...</p>
      )}

      {error && (
        <p className="text-sm text-red-400">Prediction unavailable</p>
      )}

      {prediction && !loading && (
        <div className="space-y-4">

          {/* Slot badge + live status */}
          {prediction.slot && (
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-[10px] uppercase tracking-wider text-muted-foreground">Most Active Slot</span>
              <span className="font-mono text-xs font-bold text-blue-400 px-2 py-0.5 rounded border border-blue-500/20 bg-blue-500/10">
                {prediction.slot}
              </span>
              <span className="text-[10px] text-muted-foreground">
                ({prediction.eventCount} events)
              </span>
              {/* Live current status badge */}
              {prediction.currentStatus && (
                <span className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded border ${
                  liveOccupied
                    ? "border-red-500/30 bg-red-500/10 text-red-400"
                    : "border-green-500/30 bg-green-500/10 text-green-400"
                }`}>
                  Now: {prediction.currentStatus}
                </span>
              )}
            </div>
          )}

          {/* Next-state prediction badge */}
          <div>
            <p className="text-[10px] uppercase tracking-wider text-muted-foreground mb-1">
              Next State Prediction
            </p>
            <div className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg border font-bold text-sm ${
              isOccupied
                ? "bg-red-500/10 border-red-500/30 text-red-400"
                : "bg-green-500/10 border-green-500/30 text-green-400"
            }`}>
              <span className={`w-2 h-2 rounded-full animate-pulse ${
                isOccupied ? "bg-red-400" : "bg-green-400"
              }`} />
              {isOccupied ? "Occupied" : "Free"}
            </div>
          </div>

          {/* Occupied bar */}
          <div>
            <div className="flex justify-between text-xs mb-1">
              <span>Occupied Probability</span>
              <span className="font-bold text-red-400">
                {prediction.occupied_probability.toFixed(1)}%
              </span>
            </div>
            <div className="h-2 bg-muted rounded-full overflow-hidden">
              <div
                className="h-full bg-red-500 transition-all duration-700"
                style={{ width: `${prediction.occupied_probability}%` }}
              />
            </div>
          </div>

          {/* Free bar */}
          <div>
            <div className="flex justify-between text-xs mb-1">
              <span>Free Probability</span>
              <span className="font-bold text-green-400">
                {prediction.free_probability.toFixed(1)}%
              </span>
            </div>
            <div className="h-2 bg-muted rounded-full overflow-hidden">
              <div
                className="h-full bg-green-500 transition-all duration-700"
                style={{ width: `${prediction.free_probability}%` }}
              />
            </div>
          </div>

        </div>
      )}
    </div>
  );
}

export default PredictionCard;
