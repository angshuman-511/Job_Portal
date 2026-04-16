# Manas Hire

<figure align="center">
   <img src="./src/assets/usecase.png" alt="Manas Hire logo" width="220" />
   <figcaption>UseCase Diagram</figcaption>
</figure>

<figure align="center">
   <img src="./src/assets/SIG.png" alt="Vite logo" width="220" />
   <figcaption>SIG Diagram</figcaption>
</figure>

<figure align="center">
   <img src="./src/assets/dfd.png" alt="React logo" width="220" />
   <figcaption>DFD</figcaption>
</figure>

<figure align="center">
   <img src="./src/assets/erdiagram.png" alt="React logo" width="220" />
   <figcaption>Er Diagram</figcaption>
</figure>

<figure align="center">
   <img src="./src/assets/activity.png" alt="React logo" width="220" />
   <figcaption>Activity Diagram</figcaption>
</figure>
This project is built with React + Vite and includes hiring workflows for candidates, companies, and admins.

## Screenshots

Add app screenshots here to showcase the main user flows.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Babel](https://babeljs.io/) (or [oxc](https://oxc.rs) when used in [rolldown-vite](https://vite.dev/guide/rolldown)) for Fast Refresh
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/) for Fast Refresh

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the ESLint configuration

If you are developing a production application, we recommend using TypeScript with type-aware lint rules enabled. Check out the [TS template](https://github.com/vitejs/vite/tree/main/packages/create-vite/template-react-ts) for information on how to integrate TypeScript and [`typescript-eslint`](https://typescript-eslint.io) in your project.

## Supabase resume upload setup

Resume files are uploaded to Supabase Storage, and the returned Supabase file URL is saved in Firestore inside the `applications` collection.

1. Create a Supabase project.
2. Create a Storage bucket (for example `resumes`).
3. Make the bucket public, or adjust code to use signed URLs.
4. Add these variables to your `.env` file:

```bash
VITE_SUPABASE_URL=your_supabase_project_url
VITE_SUPABASE_ANON_KEY=your_supabase_anon_key
VITE_SUPABASE_RESUME_BUCKET=resumes
VITE_SUPABASE_ASSETS_BUCKET=resumes
```

`VITE_SUPABASE_ASSETS_BUCKET` is optional. If omitted, profile images, company logos, and placement-story images upload into the resume bucket under separate folders.

New application documents include:

- `resumeUrl` (Supabase URL)
- `resumeProvider` (`supabase`)
- `resumeBucket`
- `resumePath`
- full applicant details (`applicantName`, `applicantEmail`, `phone`, `qualification`, `experience`, `coverLetter`)

---

## Email notifications (company registration + verification)

This project includes a Firebase Cloud Function that sends emails when:

- A company registers (welcome email)
- An admin verifies a company (verification email)
- An admin rejects a company (rejection email)
- An admin terminates a company (termination email)

### Setup (Firebase Functions)

1. Install dependencies:
   ```bash
   cd functions
   npm install
   ```
2. Configure SMTP credentials (example using Gmail SMTP):
   - Set environment variables locally (e.g. in a `.env` file for your own tooling), or
   - Use Firebase config (recommended):
     ```bash
     firebase functions:config:set smtp.user="your-smtp-username" smtp.pass="your-smtp-password" smtp.host="smtp.gmail.com" smtp.port="587" smtp.secure="false"
     ```
3. Deploy functions:
   ```bash
   firebase deploy --only functions
   ```

> 🔧 The function code is in `functions/index.js` and triggers automatically on Firestore writes to the `companies` collection.
