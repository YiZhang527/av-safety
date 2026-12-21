import os
import psycopg
from dotenv import load_dotenv

load_dotenv()

TABLES = [
    ("manufacturer", "01_manufacturer.csv"),
    ("permit", "02_permit.csv"),
    ("annual_test_report", "03_annual_test_report.csv"),
    ("monthly_mileage", "04_monthly_mileage.csv"),
    ("county", "05_county.csv"),
    ("city", "06_city.csv"),
    ("incident", "07_incident.csv"),
    ("weather_condition", "08_weather_condition.csv"),
    ("incident_weather", "09_incident_weather.csv"),
    ("collision_type", "10_collision_type.csv"),
    ("incident_collision_type", "11_incident_collision_type.csv"),
    ("road_condition", "12_road_condition.csv"),
    ("incident_road_condition", "13_incident_road_condition.csv"),
    ("incident_party", "14_incident_party.csv"),
    ("movement_type", "15_movement_type.csv"),
    ("party_movement", "16_party_movement.csv"),
]

def load_table(conn, table, csv_path):
    with open(csv_path, encoding="utf-8-sig") as f:
        with conn.cursor().copy(f"COPY {table} FROM STDIN WITH (FORMAT csv, HEADER true)") as copy:
            copy.write(f.read())
    print(f"Loaded {table}")

with psycopg.connect(os.environ["DATABASE_URL"]) as conn:
    table_names = ", ".join(table for table, _ in TABLES)
    conn.execute(f"TRUNCATE {table_names}")
    for table, file in TABLES:
        load_table(conn, table, f"data/{file}")