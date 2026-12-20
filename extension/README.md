# JobPilot AI - Chrome Extension for Autofill & Tracking

This extension connects to your local JobPilot AI web app (`http://localhost:3000`), autofills job application forms on ATS portals (Greenhouse, Lever, Ashby, Workday, LinkedIn, etc.), and **automatically tracks every filled/submitted job into your JobPilot AI Kanban board**.

## How to Install in Chrome / Brave / Edge:

1. Open your browser and go to `chrome://extensions/`
2. Turn on **"Developer mode"** in the top right corner.
3. Click **"Load unpacked"**.
4. Select the directory:
   `/Users/ankitkaushal/Desktop/GitHub Personal/JobPilot AI/extension`
5. Pin the **JobPilot AI** extension icon in your toolbar.

## How to Use:

1. Open **Edit Profile & Resume** in the extension popup (or Settings in JobPilot AI) to fill in your contact details, links, address, work history, education, employer answers, salary (INR/LPA), optional details, custom answers, and resume PDF/DOCX.
2. When you open any job application page and click:
   - **"🚀 Autofill Form"**: fills all fields, attaches your resume, and tracks the job to your Kanban board (`Saved / Ready`), then upgrades it to `Applied` automatically when you submit the form on the page.
   - **"📌 Mark Applied in Kanban"**: logs the current job page under **Applied** with your optional comment.
3. Open **📋 Open Kanban Board** to move cards across **Applied → Shortlisted → Interviewing → Offer / Rejected** and add comments on any step.
