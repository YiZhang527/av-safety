import { useEffect, useState } from "react";
import {
  BarChart,
  Bar,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
  CartesianGrid,
  LabelList,
  ResponsiveContainer,
} from "recharts";

const API_URL = import.meta.env.VITE_API_URL;
const DMV_URL = "https://www.dmv.ca.gov/portal/vehicle-industry-services/autonomous-vehicles/";
const GITHUB_URL = "https://github.com/YiZhang527/av-safety";

type Manufacturer = {
  manufacturer_name: string;
  total_reports: number;
  total_disengagements: number;
  total_miles: number;
  miles_per_disengagement: number;
};

type CategoryCount = {
  category: string;
  incident_count: number;
};

type YearCount = {
  year: number;
  incident_count: number;
};

type MovementCount = {
  movement: string;
  av_vehicle: number;
  other_vehicle: number;
};

const MILE_OPTIONS = [0, 100000, 1000000];
const TICK = { fontSize: 11 };
const CURSOR = { fill: "#f3f4f6" };
const compact = new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 });

function formatWhole(value: unknown) {
  return Math.round(Number(value)).toLocaleString();
}

function formatCompact(value: unknown) {
  return compact.format(Number(value));
}

function useApi<T>(path: string) {
  const [data, setData] = useState<T[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    setLoading(true);
    setError(false);
    fetch(`${API_URL}${path}`)
      .then((res) => {
        if (!res.ok) throw new Error(`Request failed: ${res.status}`);
        return res.json();
      })
      .then((json) => setData(json))
      .catch(() => setError(true))
      .finally(() => setLoading(false));
  }, [path]);

  return { data, loading, error };
}

function Kpi({ label, value }: { label: string; value: string }) {
  return (
    <div className="kpi">
      <span className="kpi-value">{value}</span>
      <span className="kpi-label">{label}</span>
    </div>
  );
}

function Status({ loading, error }: { loading: boolean; error: boolean }) {
  if (loading) return <p className="status">Loading data... the server may take up to a minute to wake up.</p>;
  if (error) return <p className="status">Could not load data. Please refresh the page.</p>;
  return null;
}

function CategoryChart({
  title,
  path,
  note,
  showPercent = false,
}: {
  title: string;
  path: string;
  note: string;
  showPercent?: boolean;
}) {
  const { data, loading, error } = useApi<CategoryCount>(path);
  const rows = data.filter((d) => d.incident_count > 0);
  const total = rows.reduce((sum, d) => sum + d.incident_count, 0);

  function formatLabel(value: unknown) {
    const count = Number(value);
    if (!showPercent || total === 0) return formatWhole(count);
    return `${formatWhole(count)} (${Math.round((count / total) * 100)}%)`;
  }

  return (
    <section className="card">
      <div className="card-header">
        <h2>{title}</h2>
      </div>
      <Status loading={loading} error={error} />
      {!loading && !error && (
        <>
          <div className="chart">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={rows} layout="vertical" margin={{ right: showPercent ? 96 : 32 }}>
                <XAxis type="number" tick={TICK} tickFormatter={formatCompact} />
                <YAxis type="category" dataKey="category" width={100} tick={TICK} interval={0} />
                <Tooltip formatter={formatWhole} cursor={CURSOR} />
                <Bar dataKey="incident_count" name="Collisions" fill="#0ea5e9">
                  <LabelList dataKey="incident_count" position="right" fontSize={11} formatter={formatLabel} />
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
          <p className="note">{note}</p>
        </>
      )}
    </section>
  );
}

function MovementChart() {
  const { data, loading, error } = useApi<MovementCount>("/incidents/party-movement");
  const rows = [...data].sort((a, b) => b.av_vehicle - a.av_vehicle);

  return (
    <section className="card">
      <div className="card-header">
        <h2>What Each Vehicle Was Doing</h2>
      </div>
      <Status loading={loading} error={error} />
      {!loading && !error && (
        <>
          <div className="chart">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={rows} layout="vertical" margin={{ right: 32 }}>
                <XAxis type="number" tick={TICK} tickFormatter={formatCompact} />
                <YAxis type="category" dataKey="movement" width={100} tick={TICK} interval={0} />
                <Tooltip formatter={formatWhole} cursor={CURSOR} />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Bar dataKey="av_vehicle" name="AV test vehicle" fill="#4f46e5" />
                <Bar dataKey="other_vehicle" name="Other vehicle" fill="#f97316" />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <p className="note">Movement at the moment of collision. The data does not assign fault.</p>
        </>
      )}
    </section>
  );
}

function App() {
  const [minMiles, setMinMiles] = useState(100000);
  const manufacturers = useApi<Manufacturer>(`/manufacturers?min_miles=${minMiles}`);
  const byYear = useApi<YearCount>("/incidents/by-year");
  const allManufacturers = useApi<Manufacturer>("/manufacturers");

  const totalMiles = allManufacturers.data.reduce((sum, m) => sum + m.total_miles, 0);
  const totalDisengagements = allManufacturers.data.reduce((sum, m) => sum + m.total_disengagements, 0);
  const totalCollisions = byYear.data.reduce((sum, y) => sum + y.incident_count, 0);
  const kpisReady = !allManufacturers.loading && !byYear.loading;
  const latestYear = byYear.data.length > 0 ? byYear.data[byYear.data.length - 1].year : null;

  return (
    <main className="dashboard">
      <header>
        <div>
          <h1>AV Safety Dashboard</h1>
          <p>California DMV autonomous vehicle testing and collision data</p>
        </div>
        <nav className="links">
          <a href={DMV_URL} target="_blank" rel="noreferrer">
            Data source: California DMV
          </a>
          <a href={GITHUB_URL} target="_blank" rel="noreferrer">
            View on GitHub
          </a>
        </nav>
      </header>

      <div className="kpis">
        <Kpi label="Total test miles" value={kpisReady ? compact.format(totalMiles) : "—"} />
        <Kpi label="Disengagements" value={kpisReady ? compact.format(totalDisengagements) : "—"} />
        <Kpi label="Collisions reported" value={kpisReady ? totalCollisions.toLocaleString() : "—"} />
        <Kpi label="Manufacturers with test data" value={kpisReady ? String(allManufacturers.data.length) : "—"} />
      </div>

      <div className="grid">
        <section className="card wide">
          <div className="card-header">
            <h2>Miles per Disengagement by Manufacturer</h2>
            <label>
              Minimum total miles
              <select value={minMiles} onChange={(e) => setMinMiles(Number(e.target.value))}>
                {MILE_OPTIONS.map((miles) => (
                  <option key={miles} value={miles}>
                    {miles.toLocaleString()}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <Status loading={manufacturers.loading} error={manufacturers.error} />
          {!manufacturers.loading && !manufacturers.error && (
            <div className="chart">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={manufacturers.data} layout="vertical" margin={{ right: 56 }}>
                  <XAxis type="number" tick={TICK} tickFormatter={formatCompact} />
                  <YAxis type="category" dataKey="manufacturer_name" width={140} tick={TICK} interval={0} />
                  <Tooltip formatter={formatWhole} cursor={CURSOR} />
                  <Bar dataKey="miles_per_disengagement" name="Miles per disengagement" fill="#4f46e5">
                    <LabelList
                      dataKey="miles_per_disengagement"
                      position="right"
                      fontSize={11}
                      formatter={formatWhole}
                    />
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>

        <section className="card">
          <div className="card-header">
            <h2>Collisions per Year</h2>
          </div>
          <Status loading={byYear.loading} error={byYear.error} />
          {!byYear.loading && !byYear.error && (
            <>
              <div className="chart">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={byYear.data} margin={{ right: 16 }}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="year" tick={TICK} />
                    <YAxis tick={TICK} width={32} />
                    <Tooltip formatter={formatWhole} />
                    <Line type="linear" dataKey="incident_count" name="Collisions" stroke="#f97316" />
                  </LineChart>
                </ResponsiveContainer>
              </div>
              <p className="note">
                {latestYear} includes partial-year data. The 2020 dip may reflect reduced testing during the pandemic.
              </p>
            </>
          )}
        </section>

        <CategoryChart
          title="Collisions by Driving Mode"
          path="/incidents/by-av-mode"
          note="Whether the AV's self-driving system or the safety driver was in control."
          showPercent
        />
        <MovementChart />
        <CategoryChart
          title="Collisions by Collision Type"
          path="/incidents/by-collision-type"
          note="Rear-end collisions are the most common type."
        />
      </div>
    </main>
  );
}

export default App;