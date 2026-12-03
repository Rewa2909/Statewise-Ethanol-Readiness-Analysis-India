# Statewise Ethanol Readiness Analysis - India

An interactive dashboard prototype for exploring the factors that shape ethanol-production readiness across Indian states. It brings state profiles, explainable readiness indicators, machine-learning concepts, forecasts, and policy scenarios together in one workspace.

> **Important: this is a demonstration, not an official statistical or policy tool.** State indicators, production histories, readiness scores, model-comparison values, forecasts, and scenario effects are synthetic or illustrative. They are not sourced from official state data, trained production models, or validated policy analysis. Do not use them to rank states, allocate funds, or make operational decisions.

## What the dashboard does

- **Dashboard:** summarizes the demo dataset with annual production, installed capacity, average readiness, and state coverage.
- **Explore States:** displays state and union-territory map boundaries, lets users inspect available state profiles, and compares a composite readiness index with its underlying indicators. The demo currently has data for 20 states; other map areas have no inferred values.
- **State profiles:** bring a selected state's indicators, production, capacity, and synthetic history together.
- **ML Analytics:** compares candidate production-regression models using R², RMSE, and MAE.
- **Clustering:** groups similar standardized state profiles using K-Means, average-linkage hierarchical clustering, or DBSCAN.
- **PCA:** reduces the indicator set to two principal components, shows state positions and indicator loadings, and displays cross-state correlations with production.
- **SHAP Insights:** explains how each indicator contributes to a state's readiness score relative to the demo's national baseline; also shows a global importance view.
- **Forecasting:** compares historical demo series with three illustrative trend curves.
- **Policy Scenario Lab:** lets users vary assumed impacts for capacity, feedstock, water, logistics, and processing efficiency, then compare the resulting synthetic estimates with a baseline.
- **Page Guide:** answers questions about the current page and project methodology using retrieved project documentation and synthetic demo records. A local Ollama model can generate the response.
- **Accounts:** provides sign-in, registration, and private scenario and guide history. MySQL is used for persistent storage.

## Machine-learning methods in the prototype

### Readiness index

The state readiness score is a weighted composite of 12 normalized indicators: sugarcane, grain, groundwater, rainfall, reservoirs, soil health, plant capacity, roads, railways, vehicle registrations, logistics, and a carbon-intensity indicator. The score is a hand-defined index on a 0–100 scale, not a model trained against observed readiness outcomes. The demo's weights and generated inputs are in [`server/index.js`](server/index.js).

### Regression and evaluation metrics

Ethanol production is treated as a **regression** problem because the intended outcome is a continuous quantity. The ML Analytics page presents Linear Regression, Random Forest, XGBoost, LightGBM, and CatBoost with:

- **R²:** proportion of target variance explained by a fitted model.
- **RMSE:** square-rooted mean squared prediction error, which penalizes larger errors more.
- **MAE:** mean absolute prediction error.

The page's leaderboard values are illustrative constants, not scores from fitted models, a train/test split, or cross-validation. No conclusion about which algorithm predicts production best can be drawn from them. The current state data is generated synthetically, so a meaningful production model requires authoritative observations, documented features and targets, leakage-safe validation, and error analysis.

### Clustering

The app standardizes the state indicators and offers three similarity views:

- **K-Means:** partitions all states into three groups.
- **Hierarchical:** repeatedly merges the closest groups using average-linkage Euclidean distance until three groups remain.
- **DBSCAN:** groups dense neighborhoods and labels points outside them as noise.

Clusters describe similarity in this demo dataset; they are not official categories, readiness grades, or policy recommendations.

### PCA

Principal component analysis (PCA) summarizes variation across the standardized indicators as two components. The page shows state scores, indicator loadings, and the share of variation represented by each component. It also shows correlations between individual indicators and production across the demo states. PCA and correlation are descriptive associations, not causal effects or evidence that changing an indicator will change production.

### SHAP-style explanations and importance

Readiness is a transparent weighted linear index, so the displayed local contribution for an indicator is calculated exactly as its weight multiplied by the state's deviation from the dataset mean. Contributions are expressed in **readiness points** and sum to the difference from the demo baseline. A separate permutation-style view summarizes global indicator importance for that index. These explain the constructed score; they do not explain a trained production-prediction model or establish causal policy impacts.

### Forecasting and policy scenarios

The historical series is synthetic. The ARIMA-style, Prophet-style, and LSTM-style forecast curves are simple transformations of a linear trend; they are **not outputs from fitted ARIMA, Prophet, or LSTM models**.

Scenario sliders are transparent sensitivity assumptions. Their signed percentage-point impacts are added together and bounded from -100% to +150% for the demo production calculation. The capacity slider also changes nameplate capacity, while readiness is recalculated separately from adjusted indicators. These calculations are not causal estimates, forecasts, cost-benefit analysis, or policy recommendations.

### RAG Page Guide

The Page Guide uses retrieval-augmented generation (RAG): it tokenizes a question, expands selected terms with project-defined synonyms, scores local methodology and synthetic state documents for relevance, and passes the best-matching context to a local Ollama model (default: `qwen2.5:3b`). This is lightweight lexical retrieval, not a vector database or embedding search. Retrieved context helps ground responses in the project's methodology and makes clear that demo values are synthetic; it does not independently verify current policy, official statistics, or external evidence.

## Potential value for government policy teams

With validated, current, and appropriately licensed official data, a system like this could help policy teams:

1. **Compare regional constraints:** view feedstock, water, capacity, and logistics indicators side by side rather than relying on a single national average.
2. **Target follow-up analysis:** identify gaps that merit field verification, infrastructure assessment, or coordination with state agencies.
3. **Make assumptions visible:** inspect how an index is assembled and how scenario assumptions affect a modeled result.
4. **Support transparent discussions:** use maps, profiles, and plain-language explanations to communicate differences and uncertainties.
5. **Explore alternative plans:** compare scenarios before commissioning formal engineering, economic, environmental, or policy analysis.

These are potential uses, not demonstrated impacts of this synthetic prototype. Any real deployment should involve subject-matter experts, state-level data owners, transparent governance, and independent validation. The dashboard should complement—not replace—official data, established appraisal processes, or expert judgment.

## Data, limitations, and responsible use

- The backend creates seeded synthetic examples for 20 states. Values and histories are not official measurements.
- The map covers Indian states and union territories, but the demo does not contain readiness data for every map area.
- Model-comparison scores, trend curves, and scenario effects are illustrative; see the method-specific notes above.
- Real-world ethanol outcomes depend on feedstock pathways, lifecycle emissions, water use, land and food systems, infrastructure, vehicle compatibility, and other factors not established by this demo.
- Replace the synthetic state generator with a documented, quality-checked state-year dataset and validate each analysis before making policy claims.
- Map boundary attribution: geoBoundaries / DataMeet India, CC BY 2.5 IN.

## Run locally

### Requirements

- Node.js and npm
- MySQL for persistent accounts and activity history
- Ollama is optional and is used by the local Page Guide model

### Setup

1. Install root dependencies and the client/server dependencies:

   ```sh
   npm install
   npm run install:all
   ```

2. Create a MySQL database and user. Copy the root `.env.example` to `server/.env`, then set `MYSQL_HOST`, `MYSQL_PORT`, `MYSQL_USER`, `MYSQL_PASSWORD`, and `MYSQL_DATABASE`. Keep `server/.env` private; never commit credentials.

3. Start the API and frontend:

   ```sh
   npm run dev
   ```

   The frontend is at [http://localhost:5173](http://localhost:5173), and the API is at [http://localhost:4000](http://localhost:4000). The server creates its application tables on startup.

4. To enable the Page Guide, install Ollama, download the configured model, and keep Ollama running:

   ```sh
   ollama pull qwen2.5:3b
   ```

If MySQL is unavailable after the application has valid environment configuration, the server can use an in-memory fallback for local demonstration; account and activity data in that mode is not persistent.

## Technology

- **Frontend:** React, Vite, Tailwind CSS, Recharts, React Router
- **Backend:** Node.js, Express
- **Persistence:** MySQL (`mysql2`)
- **Local assistant:** Ollama

## Project structure

```text
client/   React application, pages, and map assets
server/   Express API, generated demo data, analytics, and RAG Page Guide
```
