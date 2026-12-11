# Google Apps Script + Google Sheet Setup Guide

## 1. Open Google Apps Script
1. Open your connected Google Sheet, or go to [script.google.com](https://script.google.com) and create a **New Project**.
2. Paste the contents of [`Code.gs`](./Code.gs) into the editor and save.

## 2. Store Jira Email & API Token Securely
1. In Apps Script, open **Project Settings** (gear icon) → **Script Properties** → **Add script property**.
2. Add these properties:
   - `JIRA_BASE_URL`: `https://kolbiss.jira.com`
   - `JIRA_EMAIL`: *(your Jira account email)*
   - `JIRA_API_TOKEN`: *(your Jira API token)*
   - `SPREADSHEET_ID`: `<YOUR_GOOGLE_SHEET_ID>` *(or leave blank if bound to the Sheet)*
   - `SHEET_NAME`: `Jira_Tasks`
   - `APP_PIN`: A long, unique dashboard password. This is required; requests fail closed if it is missing.

   Keep the Google Sheet restricted to your account. The public web app runs as you, so its password protects the data returned by the app; it does not grant visitors access to the Sheet itself. Do not put `APP_PIN` or `JIRA_API_TOKEN` in this repository.

## 3. Deploy as Web App
1. Click **Deploy** → **New deployment**.
2. Select type: **Web app**.
3. Set:
   - **Execute as:** `Me`
   - **Who has access:** `Anyone`
4. Click **Deploy**, authorize the script when prompted, and copy the **Web app URL** (`https://script.google.com/macros/s/.../exec`).

## 4. Connect the Material 3 Website
1. Open the website (`docs/index.html` locally or via GitHub Pages).
2. Click **Settings** in the top bar, paste your **Web app URL** and `APP_PIN`, and click **Save & Load**.
3. Click **Sync Jira** in the top bar anytime to fetch fresh Jira tasks into your Google Sheet and refresh the dashboard.
4. *(Optional)* In the Apps Script editor, run `installHourlySyncTrigger()` once to auto-sync the last 30 days every hour in the background.
