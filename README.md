# AgriPulse Soil Intelligence

AgriPulse is an AI-powered web application that analyzes soil nutrient data (.CSV) to provide crop suitability scores and actionable fertilizer recommendations for small-scale farmers.

## Features

- **Soil Data Parsing**: Ingests CSV files with NPK and pH levels.
- **Crop Suitability Engine**: Calculates a 0-100% score based on mandatory agricultural rules.
- **AI Insights**: Generates farmer-friendly explanations for nutrient deficiencies.
- **Field-Ready Dashboard**: Color-coded results (Green/Yellow/Red) for easy interpretation.

## Scoring Logic (The "Contract")

The application implements the following mandatory scoring rules:
1.  **Base Score**: Starts at 100%.
2.  **pH Penalty (-20 pts)**: Applied if pH is outside the crop's ideal range.
3.  **Standard Deficiency (-15 pts)**: Applied for each nutrient (N, P, K) below universal thresholds.
    -   Nitrogen < 20 mg/kg
    -   Phosphorus < 15 mg/kg
    -   Potassium < 150 mg/kg
4.  **Critical Crop Penalty (-10 pts)**: Additional penalty if the crop's key nutrient is below its high-demand threshold.

## Setup Instructions

1.  **Clone or Download** the repository.
2.  **Open** the project folder.
3.  **Run** the application by opening `index.html` in any modern web browser (Chrome, Firefox, Edge).
    -   No build step or server required.
4.  **Select a Crop** (Tomato, Wheat, Rice, Maize) or choose **Auto (Best Match)**.
5.  **Upload** a CSV file (e.g., `sample_data.csv`).
6.  **Click Analyze**.

## Project Structure

- `index.html`: Main application interface.
- `styles.css`: Styling for the dashboard and responsiveness.
- `app.js`: Core logic engine, CSV parsing, and AI explanation generation.
- `sample_data.csv`: Example dataset for testing.
