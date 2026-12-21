import os
import psycopg
from psycopg.rows import dict_row
from dotenv import load_dotenv
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

load_dotenv()
DATABASE_URL = os.environ["DATABASE_URL"]

app = FastAPI(
    title="AV Safety API",
    description="California DMV autonomous vehicle testing and collision data",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["GET"],
)

def fetch_all(sql, params=()):
    with psycopg.connect(DATABASE_URL, row_factory=dict_row) as conn:
        return conn.execute(sql, params).fetchall()

@app.get("/")
def home():
    return {"message": "AV Safety API is running"}

@app.get("/manufacturers")
def manufacturers(min_miles: float = 0):
    return fetch_all(
        """
        SELECT * FROM vw_manufacturer_safety_summary
        WHERE total_miles >= %s
        ORDER BY miles_per_disengagement DESC NULLS LAST
        """,
        (min_miles,),
    )

@app.get("/incidents/by-weather")
def incidents_by_weather():
    return fetch_all(
        """
        SELECT wc.weather_name AS category, COUNT(iw.incident_id) AS incident_count
        FROM weather_condition wc
        LEFT JOIN incident_weather iw ON iw.weather_id = wc.weather_id
        GROUP BY wc.weather_name
        ORDER BY incident_count DESC
        """
    )

@app.get("/incidents/by-road-condition")
def incidents_by_road_condition():
    return fetch_all(
        """
        SELECT road_condition_name AS category, incident_count
        FROM vw_incident_by_road_condition
        ORDER BY incident_count DESC
        """
    )

@app.get("/incidents/by-collision-type")
def incidents_by_collision_type():
    return fetch_all(
        """
        SELECT ct.collision_type_name AS category, COUNT(ict.incident_id) AS incident_count
        FROM collision_type ct
        LEFT JOIN incident_collision_type ict ON ict.collision_type_id = ct.collision_type_id
        GROUP BY ct.collision_type_name
        ORDER BY incident_count DESC
        """
    )

@app.get("/incidents/by-year")
def incidents_by_year():
    return fetch_all(
        """
        SELECT EXTRACT(YEAR FROM collision_date)::INT AS year, COUNT(*) AS incident_count
        FROM incident
        GROUP BY year
        ORDER BY year
        """
    )