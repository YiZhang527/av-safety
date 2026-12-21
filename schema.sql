-- AV Safety Database schema (PostgreSQL)

CREATE TABLE manufacturer (
    manufacturer_id    INT           PRIMARY KEY,
    manufacturer_name  VARCHAR(100)  NOT NULL UNIQUE
);

CREATE TABLE permit (
    permit_number    VARCHAR(10)  PRIMARY KEY,
    manufacturer_id  INT          NOT NULL REFERENCES manufacturer (manufacturer_id),
    permit_type      VARCHAR(30)  NOT NULL
        CHECK (permit_type IN ('AV Testing', 'AV Driverless Testing'))
);

CREATE TABLE annual_test_report (
    report_id                    INT          PRIMARY KEY,
    vehicle_id                   VARCHAR(10)  NOT NULL,
    permit_number                VARCHAR(10)  NOT NULL REFERENCES permit (permit_number),
    reporting_period             VARCHAR(25)  NOT NULL,
    annual_total_disengagements  INT          NOT NULL
        CHECK (annual_total_disengagements >= 0)
);

CREATE TABLE monthly_mileage (
    report_id     INT            NOT NULL REFERENCES annual_test_report (report_id) ON DELETE CASCADE,
    month_number  SMALLINT       NOT NULL CHECK (month_number BETWEEN 1 AND 12),
    miles         DECIMAL(10,2)  NOT NULL CHECK (miles >= 0),
    PRIMARY KEY (report_id, month_number)
);

CREATE TABLE county (
    county_id    INT          PRIMARY KEY,
    county_name  VARCHAR(50)  NOT NULL UNIQUE
);

CREATE TABLE city (
    city_id    INT          PRIMARY KEY,
    county_id  INT          NOT NULL REFERENCES county (county_id),
    city_name  VARCHAR(50)  NOT NULL UNIQUE
);

CREATE TABLE incident (
    incident_id               INT          PRIMARY KEY,
    permit_number             VARCHAR(10)  NOT NULL REFERENCES permit (permit_number),
    city_id                   INT          NOT NULL REFERENCES city (city_id),
    collision_date            DATE         NOT NULL,
    collision_time            TIME(0),
    av_mode                   VARCHAR(15)
        CHECK (av_mode IN ('Autonomous', 'Conventional')),
    lighting_condition        VARCHAR(30)
        CHECK (lighting_condition IN ('Daylight', 'Dusk/Dawn', 'Dark - Street Lights', 'Dark - No Street Lights')),
    road_surface              VARCHAR(10)
        CHECK (road_surface IN ('Dry', 'Wet', 'Snowy/Icy')),
    injury_reported           BOOLEAN      NOT NULL,
    property_damage_reported  BOOLEAN      NOT NULL,
    at_intersection           BOOLEAN      NOT NULL,
    first_street_name         VARCHAR(50),
    first_street_suffix       VARCHAR(20),
    second_street_name        VARCHAR(50),
    second_street_suffix      VARCHAR(20),
    zip_code                  CHAR(5)      NOT NULL CHECK (zip_code ~ '^[0-9]{5}$'),
    summary                   TEXT         NOT NULL
);

CREATE TABLE weather_condition (
    weather_id    INT          PRIMARY KEY,
    weather_name  VARCHAR(30)  NOT NULL UNIQUE
);

CREATE TABLE incident_weather (
    incident_id  INT  NOT NULL REFERENCES incident (incident_id) ON DELETE CASCADE,
    weather_id   INT  NOT NULL REFERENCES weather_condition (weather_id),
    PRIMARY KEY (incident_id, weather_id)
);

CREATE TABLE collision_type (
    collision_type_id    INT          PRIMARY KEY,
    collision_type_name  VARCHAR(30)  NOT NULL UNIQUE
);

CREATE TABLE incident_collision_type (
    incident_id        INT  NOT NULL REFERENCES incident (incident_id) ON DELETE CASCADE,
    collision_type_id  INT  NOT NULL REFERENCES collision_type (collision_type_id),
    PRIMARY KEY (incident_id, collision_type_id)
);

CREATE TABLE road_condition (
    road_condition_id    INT          PRIMARY KEY,
    road_condition_name  VARCHAR(30)  NOT NULL UNIQUE
);

CREATE TABLE incident_road_condition (
    incident_id        INT  NOT NULL REFERENCES incident (incident_id) ON DELETE CASCADE,
    road_condition_id  INT  NOT NULL REFERENCES road_condition (road_condition_id),
    PRIMARY KEY (incident_id, road_condition_id)
);

CREATE TABLE incident_party (
    incident_id      INT          NOT NULL REFERENCES incident (incident_id) ON DELETE CASCADE,
    party_number     SMALLINT     NOT NULL CHECK (party_number >= 1),
    party_type       VARCHAR(20)  NOT NULL
        CHECK (party_type IN ('AV Test Vehicle', 'Other Vehicle', 'Motorcycle',
                              'Bicyclist', 'Pedestrian', 'Scooterist', 'Skateboarder')),
    vehicle_make     VARCHAR(30),
    vehicle_model    VARCHAR(30),
    vehicle_year     SMALLINT,
    damage_severity  VARCHAR(10)
        CHECK (damage_severity IN ('None', 'Minor', 'Moderate', 'Severe')),
    PRIMARY KEY (incident_id, party_number)
);

CREATE TABLE movement_type (
    movement_type_id  INT          PRIMARY KEY,
    movement_name     VARCHAR(30)  NOT NULL UNIQUE
);

CREATE TABLE party_movement (
    incident_id       INT       NOT NULL,
    party_number      SMALLINT  NOT NULL,
    movement_type_id  INT       NOT NULL REFERENCES movement_type (movement_type_id),
    PRIMARY KEY (incident_id, party_number, movement_type_id),
    FOREIGN KEY (incident_id, party_number)
        REFERENCES incident_party (incident_id, party_number) ON DELETE CASCADE
);

-- Views

CREATE VIEW vw_report_mileage AS
SELECT
    atr.report_id,
    atr.permit_number,
    atr.reporting_period,
    atr.annual_total_disengagements,
    COALESCE(SUM(mm.miles), 0) AS total_miles,
    ROUND(COALESCE(SUM(mm.miles), 0) / NULLIF(atr.annual_total_disengagements, 0), 2) AS miles_per_disengagement
FROM annual_test_report atr
LEFT JOIN monthly_mileage mm ON mm.report_id = atr.report_id
GROUP BY atr.report_id;

CREATE VIEW vw_manufacturer_safety_summary AS
SELECT
    m.manufacturer_name,
    COUNT(r.report_id) AS total_reports,
    SUM(r.annual_total_disengagements) AS total_disengagements,
    SUM(r.total_miles) AS total_miles,
    ROUND(SUM(r.total_miles) / NULLIF(SUM(r.annual_total_disengagements), 0), 2) AS miles_per_disengagement
FROM manufacturer m
LEFT JOIN permit p ON p.manufacturer_id = m.manufacturer_id
LEFT JOIN vw_report_mileage r ON r.permit_number = p.permit_number
GROUP BY m.manufacturer_id, m.manufacturer_name;

CREATE VIEW vw_incident_by_road_condition AS
SELECT
    rc.road_condition_name,
    COUNT(DISTINCT irc.incident_id) AS incident_count
FROM road_condition rc
LEFT JOIN incident_road_condition irc ON irc.road_condition_id = rc.road_condition_id
GROUP BY rc.road_condition_name;

CREATE VIEW vw_party_movement_by_role AS
SELECT
    ip.party_type,
    mt.movement_name,
    COUNT(*) AS occurrence_count
FROM incident_party ip
JOIN party_movement pm
    ON pm.incident_id = ip.incident_id AND pm.party_number = ip.party_number
JOIN movement_type mt ON mt.movement_type_id = pm.movement_type_id
WHERE ip.party_type IN ('AV Test Vehicle', 'Other Vehicle')
GROUP BY ip.party_type, mt.movement_name;
